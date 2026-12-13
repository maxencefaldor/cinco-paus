//! Compact, zero-allocation (`Copy`) `GameState` and zero-cost `Trace` hooks
//! for *Cinco Paus* v1.10 (`1.91`).
//!
//! All field and type names follow the strict one-name-per-concept glossary in `AGENTS.md`.

use crate::{Animal, Artifact, Dir, Door, Effect, Item, MonkeyRng, Outcome, Pos, TILE_COUNT, WallKind};

/// Maximum concurrent actors on a 5×5 `Zone` (1 `Wizard` + up to 24 `Animal`s).
pub const MAX_ACTORS: usize = TILE_COUNT;

/// Maximum concurrent floor `Item`s on a 5×5 `Zone`.
pub const MAX_ITEMS: usize = TILE_COUNT;

/// Maximum `Health` of the `Wizard`.
pub const WIZARD_MAX_HP: u8 = 5;

/// Single `Wand` `Effect` slot with its player-visibility flag.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WandSlot {
    pub effect: Effect,
    pub revealed: bool,
}

/// One `Wand` (`0..=4` active, plus `5` reserved for *Varinha Pessoal*).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Wand {
    pub slots: [WandSlot; 5],
    pub charges: u8,
}

impl Wand {
    /// Check whether this `Wand` contains `effect` in any of its 5 slots.
    #[must_use]
    #[inline]
    pub fn has_effect(&self, effect: Effect) -> bool {
        self.slots.iter().any(|s| s.effect == effect)
    }

    /// Reveal the slot carrying `effect`, if present.
    #[inline]
    pub fn reveal(&mut self, effect: Effect) {
        for slot in &mut self.slots {
            if slot.effect == effect {
                slot.revealed = true;
            }
        }
    }
}

/// Actor archetype (`Wizard` or one of the 5 `Animal`s).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ActorKind {
    Wizard,
    Animal(Animal),
}

impl ActorKind {
    /// Maximum `Health` for this actor archetype.
    #[must_use]
    #[inline]
    pub const fn max_hp(self) -> u8 {
        match self {
            Self::Wizard => WIZARD_MAX_HP,
            Self::Animal(a) => a.max_hp(),
        }
    }
}

/// Live entity on the `Zone` board (`Wizard` at index `0`, `Animal`s at `1..actor_len`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[allow(clippy::struct_excessive_bools)]
pub struct Actor {
    pub kind: ActorKind,
    pub pos: Pos,
    pub hp: u8,
    /// `extra[0] == 1` (*Dormir* / Sleep).
    pub asleep: bool,
    /// `extra[1] == 0` (*O Tóxico* / Toxic).
    pub poisoned: bool,
    /// `extra[2]` (`0..=4`, ticks damage and skips turn on `4 -> 0`).
    pub toxic_counter: u8,
    /// `extra[3] == 1` (*Máscara* / friendly Ghost).
    pub friendly: bool,
    /// `true` when an anti-stall reinforcement Frog is standing in `entrance` off-board,
    /// waiting to step onto `pos = entrance.tile()` on the next turn.
    pub entering: bool,
    /// `extra[6]` on `Wizard`: `-1` when free, or `0..=4` wand index when rooted (*Raiz Esquerda*).
    pub rooted_wand: i8,
}

impl Actor {
    /// Construct a fresh `Wizard` at `pos` with `hp`.
    #[must_use]
    #[inline]
    pub const fn wizard(pos: Pos, hp: u8) -> Self {
        Self {
            kind: ActorKind::Wizard,
            pos,
            hp,
            asleep: false,
            poisoned: false,
            toxic_counter: 0,
            friendly: false,
            entering: false,
            rooted_wand: -1,
        }
    }

    /// Construct a fresh `Animal` at `pos` with full base `Health`.
    #[must_use]
    #[inline]
    pub const fn animal(kind: Animal, pos: Pos) -> Self {
        Self {
            kind: ActorKind::Animal(kind),
            pos,
            hp: kind.max_hp(),
            asleep: false,
            poisoned: false,
            toxic_counter: 0,
            friendly: false,
            entering: false,
            rooted_wand: -1,
        }
    }

    /// True if this actor is a hostile `Enemy` (an `Animal` that is not friendly).
    #[must_use]
    #[inline]
    pub const fn is_enemy(&self) -> bool {
        matches!(self.kind, ActorKind::Animal(_)) && !self.friendly
    }
}

/// Floor pickup `Item` on a board tile.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FloorItem {
    pub kind: Item,
    pub pos: Pos,
}

/// Per-tile surface hazards and stains (`tiles[pos.index()]`).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Tile {
    /// `true` when *Os Espinhos* (`Effect 33`) covers this tile (`save.0 == 0`).
    pub thorns: bool,
    /// `0` = clean, `1..=8` = bloodstain sprite (`save.1`).
    pub blood: u8,
}

/// Reserved Milestone-2 `Artifact` state (lazy hooks wired into `GameState` from Day 1).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ArtifactState {
    pub owned: [Option<Artifact>; 5],
    pub deck: [u8; 10],
    pub pending_offer: Option<(Artifact, Artifact)>,
}

/// Zero-cost event trace sink for executable pseudocode & debugging.
///
/// Use [`NoopTrace`] in RL rollouts so every trace call compiles away completely.
pub trait Trace {
    fn on_event(&mut self, event: TraceEvent);
}

/// Zero-overhead no-op trace sink for RL training.
#[derive(Debug, Default, Clone, Copy)]
pub struct NoopTrace;

impl Trace for NoopTrace {
    #[inline]
    fn on_event(&mut self, _event: TraceEvent) {}
}

/// Structured trace events emitted during `step(...)`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TraceEvent {
    WizardMoved { from: Pos, to: Pos },
    WizardMelee { target: Pos, damage: u8, killed: bool },
    ItemCollected { kind: Item, pos: Pos },
    LocksOpened,
    WandCast { wand: u8, dir: Dir, beam_len: u8 },
    EffectTriggered { slot: u8, effect: Effect },
    AnimalDamaged { pos: Pos, damage: u8, killed: bool },
    AnimalMoved { from: Pos, to: Pos },
    AnimalAttacked { from: Pos, reflected: bool },
    ReinforcementSpawned { pos: Pos },
    ZoneEntered { zone: u8 },
}

/// Complete, zero-allocation (`Copy`) simulation state for one *Cinco Paus* `Game`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct GameState {
    pub rng: MonkeyRng,
    /// Persistent in-place shuffled direction array (`[W, N, E, S]` on fresh launch).
    pub ai_dirs: [Dir; 4],
    /// Current `Zone` index (`0..=4`).
    pub zone: u8,
    pub score: u16,
    pub gems: u8,
    pub keys: u8,
    pub entrance: Door,
    pub exit: Door,
    pub secret_door: Option<Door>,
    /// Coordinates of the current `Zone`'s locked `Treasure` (`None` once unlocked).
    pub locked_treasure: Option<Pos>,
    pub action_counter: u8,
    /// `header_15_19[0]`: number of anti-stall Frog reinforcements spawned in this `Zone`.
    pub reinforcements_spawned: u8,
    /// `header_15_19[1]`: `-1` when inactive, or `0..=4` wand index (*Braço Direito Forte*).
    pub strong_right_arm_wand: i8,
    /// `header_15_19[3]`: extra `Treasure`s created counter.
    pub extra_treasures_spawned: u8,
    pub h_walls: [WallKind; 30],
    pub v_walls: [WallKind; 30],
    pub tiles: [Tile; TILE_COUNT],
    pub wands: [Wand; 6],
    pub actors: [Actor; MAX_ACTORS],
    pub actor_len: u8,
    pub warped_actors: [Actor; MAX_ACTORS],
    pub warped_actor_len: u8,
    pub items: [FloorItem; MAX_ITEMS],
    pub item_len: u8,
    pub warped_items: [FloorItem; MAX_ITEMS],
    pub warped_item_len: u8,
    /// Extra / Rooster / Wand `Treasure` bag (`deck_a`), popped from front (`index 0`).
    pub extra_deck: [Item; 5],
    pub extra_deck_len: u8,
    /// Per-`Zone` locked `Treasure` bag (`remaining_themes`), popped from front (`index 0`).
    pub zone_deck: [Item; 5],
    pub zone_deck_len: u8,
    /// Which `Zone` (`0..=4`) carries the `SecretDoor` (`tail`).
    pub secret_zone: u8,
    /// Milestone-2 Streak flag (`true` unlocks `Effect::Drain`).
    pub has_upgraded_animals: bool,
    /// Milestone-2 lazy `Artifact` state.
    pub artifacts: ArtifactState,
    pub outcome: Outcome,
}

impl GameState {
    /// Active actors slice (`actors[0]` is always the `Wizard`).
    #[must_use]
    #[inline]
    pub fn actors(&self) -> &[Actor] {
        &self.actors[..self.actor_len as usize]
    }

    /// Active floor `Item`s slice.
    #[must_use]
    #[inline]
    pub fn items(&self) -> &[FloorItem] {
        &self.items[..self.item_len as usize]
    }

    /// Current `Wizard` actor (`actors[0]`).
    #[must_use]
    #[inline]
    pub fn wizard(&self) -> &Actor {
        debug_assert!(self.actor_len > 0 && self.actors[0].kind == ActorKind::Wizard);
        &self.actors[0]
    }

    /// Mutable reference to the `Wizard` actor (`actors[0]`).
    #[inline]
    pub fn wizard_mut(&mut self) -> &mut Actor {
        debug_assert!(self.actor_len > 0 && self.actors[0].kind == ActorKind::Wizard);
        &mut self.actors[0]
    }

    /// Bitmask of tiles occupied by any on-board living `Animal` (excludes `Wizard` and entering Frogs).
    #[must_use]
    #[inline]
    pub fn animal_mask(&self) -> u32 {
        let mut m = 0u32;
        for a in &self.actors[1..self.actor_len as usize] {
            if !a.entering {
                m |= 1u32 << a.pos.index();
            }
        }
        m
    }

    /// Index of the on-board living actor at `pos`, if any.
    #[must_use]
    #[inline]
    pub fn actor_at(&self, pos: Pos) -> Option<usize> {
        self.actors().iter().position(|a| !a.entering && a.pos == pos)
    }

    /// Index of the floor `Item` at `pos`, if any.
    #[must_use]
    #[inline]
    pub fn item_at(&self, pos: Pos) -> Option<usize> {
        self.items().iter().position(|i| i.pos == pos)
    }

    /// Remove actor at `idx` preserving relative order of remaining actors.
    #[inline]
    pub fn remove_actor(&mut self, idx: usize) -> Actor {
        let len = self.actor_len as usize;
        debug_assert!(idx < len);
        let removed = self.actors[idx];
        for i in idx..len - 1 {
            self.actors[i] = self.actors[i + 1];
        }
        self.actor_len -= 1;
        removed
    }

    /// Remove floor `Item` at `idx` preserving relative order of remaining items.
    #[inline]
    pub fn remove_item(&mut self, idx: usize) -> FloorItem {
        let len = self.item_len as usize;
        debug_assert!(idx < len);
        let removed = self.items[idx];
        for i in idx..len - 1 {
            self.items[i] = self.items[i + 1];
        }
        self.item_len -= 1;
        removed
    }

    /// Push an actor if space remains (`len < MAX_ACTORS`).
    #[inline]
    pub fn push_actor(&mut self, actor: Actor) -> bool {
        let len = self.actor_len as usize;
        if len >= MAX_ACTORS {
            return false;
        }
        self.actors[len] = actor;
        self.actor_len += 1;
        true
    }

    /// Push a floor `Item` if space remains (`len < MAX_ITEMS`).
    #[inline]
    pub fn push_item(&mut self, item: FloorItem) -> bool {
        let len = self.item_len as usize;
        if len >= MAX_ITEMS {
            return false;
        }
        self.items[len] = item;
        self.item_len += 1;
        true
    }

    /// Pop the next `Treasure` from `extra_deck` (`deck_a`), refilling via
    /// `[1 + Int(Rnd() * 4), 1, 2, 3, 4]` + `Shuffle` when empty (`[VERIFIED: oracle #043b]`).
    pub fn pop_extra_treasure(&mut self) -> Item {
        if self.extra_deck_len == 0 {
            let extra = Item::from_u8(1 + self.rng.next_index(4) as u8).unwrap_or(Item::Gem);
            let mut bag = [extra, Item::Gem, Item::Potion, Item::Book, Item::Chest];
            self.rng.shuffle(&mut bag);
            self.extra_deck = bag;
            self.extra_deck_len = 5;
        }
        let item = self.extra_deck[0];
        let len = self.extra_deck_len as usize;
        for i in 0..len - 1 {
            self.extra_deck[i] = self.extra_deck[i + 1];
        }
        self.extra_deck_len -= 1;
        item
    }
}
