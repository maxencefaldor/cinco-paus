//! Compact, zero-allocation (`Copy`) `GameState` and zero-cost `Trace` hooks
//! for *Cinco Paus* v1.10 (`1.91`).
//!
//! All field and type names follow the strict one-name-per-concept glossary in `AGENTS.md`.

use crate::{
    Animal, AnimalUpgrade, Artifact, Direction, Door, Effect, Item, MonkeyRng, Outcome, Position,
    TILE_COUNT, WallKind,
};

/// Maximum concurrent actors on a 5×5 `Zone` (1 `Wizard` + up to 24 `Animal`s).
pub const MAX_ACTORS: usize = TILE_COUNT;

/// Maximum concurrent floor `Item`s on a 5×5 `Zone`.
pub const MAX_ITEMS: usize = TILE_COUNT;

/// Maximum `Health` of the `Wizard`.
pub const WIZARD_MAX_HEALTH: u8 = 5;

/// Maximum extra `Treasure`s that may be spawned within a single `Zone` (`header_15_19[3]`).
pub const MAX_EXTRA_TREASURES: u8 = 10;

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

/// Actor archetype (`Wizard`, one of the 5 `Animal`s, or `Scarecrow` fake `Wizard`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ActorKind {
    Wizard,
    Animal(Animal),
    /// `kind = 5` (*Espantalho* — friendly decoy spawned by `Artifact::Scarecrow`).
    Scarecrow,
}

impl ActorKind {
    /// Maximum `Health` for this actor archetype.
    #[must_use]
    #[inline]
    pub const fn max_health(self) -> u8 {
        match self {
            Self::Wizard | Self::Scarecrow => WIZARD_MAX_HEALTH,
            Self::Animal(a) => a.max_health(),
        }
    }
}

/// Live entity on the `Zone` board (`Wizard` at index `0`, `Animal`s / `Scarecrow` at `1..actor_len`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[allow(clippy::struct_excessive_bools)]
pub struct Actor {
    pub kind: ActorKind,
    pub position: Position,
    pub health: u8,
    /// `extra[0] != 0` (*Dormir* / Sleep).
    pub asleep: bool,
    /// `extra[1] >= 0` (*O Tóxico* / Toxic).
    pub poisoned: bool,
    /// `extra[1]`: `-1` when not poisoned, `0..=5` when poisoned by a `Wand`, `6..=10` (`6 + owned_slot`)
    /// by an `Artifact` (`26, 50`), or `50..=54` by an `Animal`.
    pub poison_wand: i8,
    /// `extra[2]` (`0..=4` on `Animal`s, `0..=9` on `Wizard`).
    pub toxic_counter: u8,
    /// `extra[3] == 1` (*Máscara* / *Estátua de Sapo* / *Espantalho* friendly faction).
    pub friendly: bool,
    /// `extra[4] != 0`: species `Wand` upgrade (`0..=9`) expended or drained by `Effect::Drain`.
    pub wand_drained: bool,
    /// `extra[5] != 0`: species `Trait` upgrade (`10..=19`) expended (`FirstStrikeDouble` /
    /// `ExtraWandCharge`) or drained by `Effect::Drain`.
    pub trait_drained: bool,
    /// `true` when an anti-stall reinforcement Frog is standing in `entrance` off-board,
    /// waiting to step onto `position = entrance.tile()` on the next turn.
    pub entering: bool,
    /// `extra[6]` on `Wizard`: `-1` when free, or `0..=4` / `50..=54` when rooted (*Raiz Esquerda* / Animal Root).
    pub rooted_wand: i8,
}

impl Actor {
    /// Construct a fresh `Wizard` at `position` with `health`.
    #[must_use]
    #[inline]
    pub const fn wizard(position: Position, health: u8) -> Self {
        Self {
            kind: ActorKind::Wizard,
            position,
            health,
            asleep: false,
            poisoned: false,
            poison_wand: -1,
            toxic_counter: 0,
            friendly: false,
            wand_drained: false,
            trait_drained: false,
            entering: false,
            rooted_wand: -1,
        }
    }

    /// Construct a fresh `Animal` at `position` with full base `Health`.
    #[must_use]
    #[inline]
    pub const fn animal(kind: Animal, position: Position) -> Self {
        Self {
            kind: ActorKind::Animal(kind),
            position,
            health: kind.max_health(),
            asleep: false,
            poisoned: false,
            poison_wand: -1,
            toxic_counter: 0,
            friendly: false,
            wand_drained: false,
            trait_drained: false,
            entering: false,
            rooted_wand: -1,
        }
    }

    /// Construct a fresh friendly `Scarecrow` decoy at `position` (`5` Health, `friendly = true`).
    #[must_use]
    #[inline]
    pub const fn scarecrow(position: Position) -> Self {
        Self {
            kind: ActorKind::Scarecrow,
            position,
            health: WIZARD_MAX_HEALTH,
            asleep: false,
            poisoned: false,
            poison_wand: -1,
            toxic_counter: 0,
            friendly: true,
            wand_drained: false,
            trait_drained: false,
            entering: false,
            rooted_wand: -1,
        }
    }

    /// True if this actor is a hostile foe (`Animal` with `friendly == false`).
    #[must_use]
    #[inline]
    pub const fn is_foe(&self) -> bool {
        matches!(self.kind, ActorKind::Animal(_)) && !self.friendly
    }
}

/// Floor pickup `Item` on a board tile.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FloorItem {
    pub kind: Item,
    pub position: Position,
}

/// Per-tile surface hazards and stains (`tiles[pos.index()]`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Tile {
    /// `-1` = clean, `0..=5` = `Wand` index that placed *Os Espinhos* (`Effect 33`, `save.0`).
    pub thorns_wand: i8,
    /// `0` = clean, `1..=8` = bloodstain sprite (`save.1`).
    pub blood: u8,
}

impl Default for Tile {
    #[inline]
    fn default() -> Self {
        Self {
            thorns_wand: -1,
            blood: 0,
        }
    }
}

impl Tile {
    /// True when *Os Espinhos* (`Effect 33`) covers this tile.
    #[must_use]
    #[inline]
    pub const fn has_thorns(self) -> bool {
        self.thorns_wand >= 0
    }
}

/// One owned `Artifact` slot (Section 5: `Artifact` ID + up to 4 upgrade IDs in `0..=79`).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct OwnedArtifact {
    pub kind: Option<Artifact>,
    pub upgrades: [Option<u8>; 4],
}

impl OwnedArtifact {
    /// Check whether this owned `Artifact` carries upgrade `upgrade_id` (`0..=79`).
    #[must_use]
    #[inline]
    pub fn has_upgrade(&self, upgrade_id: u8) -> bool {
        self.upgrades.contains(&Some(upgrade_id))
    }

    /// Count how many upgrades have been applied to this `Artifact` (`0..=4`).
    #[must_use]
    #[inline]
    pub fn upgrade_count(&self) -> usize {
        self.upgrades.iter().filter(|u| u.is_some()).count()
    }

    /// Append an upgrade ID if a free slot remains (`< 4`).
    pub fn add_upgrade(&mut self, upgrade_id: u8) -> bool {
        for slot in &mut self.upgrades {
            if slot.is_none() {
                *slot = Some(upgrade_id);
                return true;
            }
        }
        false
    }
}

/// Complete Milestone-2 `Artifact` & modal state (zero-allocation, `Copy`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ArtifactState {
    /// Section 5: up to 5 owned `Artifact`s and their Secret Room upgrades.
    pub owned: [OwnedArtifact; 5],
    /// Section 7[0]: number of owned `Artifact`s (`0..=5`).
    pub owned_count: u8,
    /// Section 7[2..12]: shuffled 10-`Artifact` offer deck.
    pub deck: [u8; 10],
    /// Active (unused in this `Game`) Section-5 slot indices in HUD queue order.
    pub active: [u8; 5],
    /// Number of valid entries in `active` (`0..=5`).
    pub active_len: u8,
    /// Pending modal parameters `[offer_a, offer_b, upgrade_slot, modal_type]`.
    /// `[-1, -1, -1, 0]` = closed.
    pub modal: [i8; 4],
    /// `true` when the currently open modal was opened by entering the `SecretZone`
    /// (decrements `action_counter` `25 -> 24` on completion, unlike 5-`Gem` modals).
    pub secret_room_modal: bool,
    /// Cached 5-`Gem` `Artifact` offer (`Some((a, b))` when `modal = [a, b, -1, 0]` with `a < 10`).
    pub pending_offer: Option<(Artifact, Artifact)>,
    /// Bitmask of `Artifact` upgrade IDs (`0..=79`) already offered in the current `Streak`
    /// (serialized in `.monkeystate` Section 8; both chosen and declined offers are excluded
    /// from subsequent upgrade modals for non-`PersonalWand` `Artifact`s).
    pub offered_upgrades: u128,
}

impl Default for ArtifactState {
    fn default() -> Self {
        Self {
            owned: [OwnedArtifact::default(); 5],
            owned_count: 0,
            deck: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
            active: [0; 5],
            active_len: 0,
            modal: [-1, -1, -1, 0],
            secret_room_modal: false,
            pending_offer: None,
            offered_upgrades: 0,
        }
    }
}

impl ArtifactState {
    /// Active (unused) Section-5 slot indices slice.
    #[must_use]
    #[inline]
    pub fn active_slots(&self) -> &[u8] {
        &self.active[..self.active_len as usize]
    }

    /// Front active `Artifact` slot index and [`OwnedArtifact`], if any remain.
    #[must_use]
    #[inline]
    pub fn front(&self) -> Option<(u8, OwnedArtifact)> {
        if self.active_len == 0 {
            return None;
        }
        let slot = self.active[0];
        Some((slot, self.owned[slot as usize]))
    }

    /// True if any modal dialog is currently open.
    #[must_use]
    #[inline]
    pub const fn modal_open(&self) -> bool {
        self.modal[0] >= 0
    }

    /// Remove the front active `Artifact` (`active[0]`), shifting remaining slots forward.
    #[inline]
    pub fn pop_front(&mut self) -> Option<u8> {
        if self.active_len == 0 {
            return None;
        }
        let front = self.active[0];
        let len = self.active_len as usize;
        for i in 0..len - 1 {
            self.active[i] = self.active[i + 1];
        }
        self.active_len -= 1;
        Some(front)
    }

    /// Check whether owned slot `slot` carries `upgrade_id`.
    #[must_use]
    #[inline]
    pub fn slot_has_upgrade(&self, slot: u8, upgrade_id: u8) -> bool {
        (slot as usize) < 5 && self.owned[slot as usize].has_upgrade(upgrade_id)
    }

    /// Find the first owned slot index matching `kind`.
    #[must_use]
    #[inline]
    pub fn find_owned(&self, kind: Artifact) -> Option<u8> {
        for (i, slot) in self.owned.iter().enumerate().take(self.owned_count as usize) {
            if slot.kind == Some(kind) {
                return Some(i as u8);
            }
        }
        None
    }
}

/// Zero-cost event trace sink for executable pseudocode & debugging.
///
/// Use [`DiscardTrace`] in high-throughput rollouts so every trace call compiles away completely.
pub trait Trace {
    fn on_event(&mut self, event: TraceEvent);
}

/// Zero-overhead trace sink that discards all events for high-throughput training.
#[derive(Debug, Default, Clone, Copy)]
pub struct DiscardTrace;

impl Trace for DiscardTrace {
    #[inline]
    fn on_event(&mut self, _event: TraceEvent) {}
}

/// Structured trace events emitted during `step(...)`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TraceEvent {
    WizardMoved { from: Position, to: Position },
    WizardMelee { target: Position, damage: u8, killed: bool },
    ItemCollected { kind: Item, position: Position },
    LocksOpened,
    WandCast { wand: u8, direction: Direction, beam_length: u8 },
    EffectTriggered { slot: u8, effect: Effect },
    AnimalDamaged { position: Position, damage: u8, killed: bool },
    AnimalMoved { from: Position, to: Position },
    AnimalAttacked { from: Position, reflected: bool },
    AnimalWandCast { from: Position, upgrade: AnimalUpgrade },
    ArtifactUsed { artifact: Artifact },
    SecretDoorEntered,
    ModalResolved { choice: u8 },
    ReinforcementSpawned { position: Position },
    ZoneEntered { zone: u8 },
}

/// Complete, zero-allocation (`Copy`) simulation state for one *Cinco Paus* `Game`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct GameState {
    pub rng: MonkeyRng,
    /// Persistent in-place shuffled direction array (`[W, N, E, S]` on fresh launch).
    pub ai_dirs: [Direction; 4],
    /// Current `Zone` index (`0..=4`).
    pub zone: u8,
    pub score: u16,
    pub gems: u8,
    pub keys: u8,
    pub entrance: Door,
    pub exit: Door,
    pub secret_door: Option<Door>,
    /// Coordinates of the current `Zone`'s locked `Treasure` (`None` once unlocked).
    pub locked_treasure: Option<Position>,
    pub action_counter: u8,
    /// `header_15_19[0]`: number of anti-stall Frog reinforcements spawned in this `Zone`.
    pub reinforcements_spawned: u8,
    /// `header_15_19[1]`: `-1` when inactive, `0..=5` wand index (*Braço Direito Forte*),
    /// or `6..=10` (`6 + owned_slot`) when granted by an `Artifact` *Braço Forte* upgrade (`14, 21, 30, 32, 63, 76`).
    pub strong_right_arm_wand: i8,
    /// `header_15_19[2]`: `-1` when inactive, or `0..=5` wand index (*Proteger* armed across `Instant`).
    pub protect_wand: i8,
    /// `header_15_19[3]`: extra `Treasure`s created counter (capped at `MAX_EXTRA_TREASURES = 10` per `Zone`).
    pub extra_treasures_spawned: u8,
    /// `header_15_19[4] != 0`: `true` while inside the Secret Room (`SecretZone`).
    pub in_secret_room: bool,
    pub h_walls: [WallKind; 30],
    pub v_walls: [WallKind; 30],
    pub tiles: [Tile; TILE_COUNT],
    pub wands: [Wand; 6],
    pub actors: [Actor; MAX_ACTORS],
    pub actor_len: u8,
    /// Logical index (`0..actor_len`) of `Wizard` (`actors[0]`) in Monkey X's serialized
    /// `actors` list (`0` at Zone start; updated when `Teleport`, `WandTeleport`, or
    /// `PermutationSphere` re-appends the `Wizard` to the back of the list).
    pub wizard_slot: u8,
    pub warped_actors: [Actor; MAX_ACTORS],
    pub warped_actor_len: u8,
    pub items: [FloorItem; MAX_ITEMS],
    pub item_len: u8,
    pub warped_items: [FloorItem; MAX_ITEMS],
    pub warped_item_len: u8,
    /// Number of cold-loaded `warped_items` whose visual shimmer float was not serialized in
    /// `.monkeystate` and will initialize lazily on Frame 1 of the next Zone (`0` in live play).
    pub cold_warped_items: u8,
    /// Extra / Rooster / Wand `Treasure` bag (`deck_a`), popped from front (`index 0`).
    pub extra_deck: [Item; 5],
    pub extra_deck_len: u8,
    /// Per-`Zone` locked `Treasure` bag (`remaining_themes`), popped from front (`index 0`).
    pub zone_deck: [Item; 5],
    pub zone_deck_len: u8,
    /// Which `Zone` (`0..=4`) carries the `SecretDoor` (`tail`).
    pub secret_zone: u8,
    /// Milestone-2 Streak win count (`meta[2]`: active animal upgrades = `((streak + 1) / 5).min(10)`).
    pub streak: u16,
    /// Milestone-2 cumulative `Score` across won `Game`s in the current `Streak` (`meta[1]`).
    pub streak_score: u32,
    /// Milestone-2 Section 6: 10 encoded `Streak` `Animal` upgrades (`kind * 5 + species`, `0..=99`).
    pub animal_upgrades: [u8; 10],
    /// Milestone-2 Streak flag (`true` unlocks `Effect::Drain` in wand sampling).
    pub has_upgraded_animals: bool,
    /// Milestone-2 `Artifact` & modal state.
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

    /// Heal actor `index` (`Wizard`, `Animal`, or `Scarecrow`) by `amount` (capped at its max
    /// `Health`) and cure `Toxic` (`[VERIFIED: m2_oracle_batch a2d/a2e, rt_stk_05/17/27, rt_art_18]`).
    #[inline]
    pub fn heal_actor(&mut self, index: usize, amount: u8) {
        let actor = &mut self.actors[index];
        actor.health = actor.health.saturating_add(amount).min(actor.kind.max_health());
        actor.poisoned = false;
        actor.poison_wand = -1;
        actor.toxic_counter = 0;
    }

    /// Heal the `Wizard` by `amount` (capped at `WIZARD_MAX_HEALTH`) and cure Wizard `Toxic`
    /// (`[VERIFIED: m2_oracle_batch a2d, a2e]`).
    #[inline]
    pub fn heal_wizard(&mut self, amount: u8) {
        self.heal_actor(0, amount);
    }

    /// True if healing the `Wizard` would have an effect (below max `Health` or currently `Toxic`,
    /// `[VERIFIED: w2_beam_34]`).
    #[must_use]
    #[inline]
    pub fn wizard_can_heal(&self) -> bool {
        self.actors[0].health < WIZARD_MAX_HEALTH || self.actors[0].poisoned
    }

    /// Bitmask of tiles occupied by any on-board living `Animal` (excludes `Wizard` and entering Frogs).
    #[must_use]
    #[inline]
    pub fn animal_mask(&self) -> u32 {
        let mut mask = 0u32;
        for actor in &self.actors[1..self.actor_len as usize] {
            if !actor.entering {
                mask |= 1u32 << actor.position.index();
            }
        }
        mask
    }

    /// Index of the on-board living actor at `position`, if any.
    #[must_use]
    #[inline]
    pub fn actor_at(&self, position: Position) -> Option<usize> {
        self.actors()
            .iter()
            .position(|actor| !actor.entering && actor.position == position)
    }

    /// Index of the floor `Item` at `position`, if any.
    #[must_use]
    #[inline]
    pub fn item_at(&self, position: Position) -> Option<usize> {
        self.items()
            .iter()
            .position(|item| item.position == position)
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
        if idx > 0 && idx <= self.wizard_slot as usize {
            self.wizard_slot -= 1;
        }
        removed
    }

    /// Re-append `Wizard` (`actors[0]`) to the back of Monkey X's logical `actors` list.
    #[inline]
    pub fn reappend_wizard(&mut self) {
        self.wizard_slot = self.actor_len.saturating_sub(1);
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

    /// Prepend a floor `Item` at index `0` (`List.AddFirst` order in *Cinco Paus*) if space remains.
    #[inline]
    pub fn prepend_item(&mut self, item: FloorItem) -> bool {
        let len = self.item_len as usize;
        if len >= MAX_ITEMS {
            return false;
        }
        for i in (0..len).rev() {
            self.items[i + 1] = self.items[i];
        }
        self.items[0] = item;
        self.item_len += 1;
        true
    }

    /// Active `Streak` `Animal` upgrade count: `((streak + 1) / 5).min(10)` (`[VERIFIED: oracle #063b]`).
    #[must_use]
    #[inline]
    pub const fn active_animal_upgrade_count(&self) -> usize {
        let n = (self.streak as usize + 1) / 5;
        if n > 10 { 10 } else { n }
    }

    /// Return the active `Wand` upgrade (`0..=9`) for `species`, if any.
    #[must_use]
    #[inline]
    pub fn species_wand_upgrade(&self, species: Animal) -> Option<AnimalUpgrade> {
        let count = self.active_animal_upgrade_count();
        for &raw in &self.animal_upgrades[..count] {
            if let Some((sp, kind)) = AnimalUpgrade::decode(raw)
                && sp == species
                && kind.is_wand()
            {
                return Some(kind);
            }
        }
        None
    }

    /// Return the active passive/trait upgrade (`10..=19`) for `species`, if any.
    #[must_use]
    #[inline]
    pub fn species_trait_upgrade(&self, species: Animal) -> Option<AnimalUpgrade> {
        let count = self.active_animal_upgrade_count();
        for &raw in &self.animal_upgrades[..count] {
            if let Some((sp, kind)) = AnimalUpgrade::decode(raw)
                && sp == species
                && !kind.is_wand()
            {
                return Some(kind);
            }
        }
        None
    }

    /// Check whether living actor `actor` currently has active trait `trait_kind` (`extra[5] == 0`).
    #[must_use]
    #[inline]
    pub fn actor_has_trait(&self, actor: &Actor, trait_kind: AnimalUpgrade) -> bool {
        if actor.trait_drained {
            return false;
        }
        let ActorKind::Animal(species) = actor.kind else {
            return false;
        };
        self.species_trait_upgrade(species) == Some(trait_kind)
    }

    /// Check whether `actor` currently carries any undrained `Streak` `Wand` or `Trait` upgrade.
    #[must_use]
    #[inline]
    pub fn actor_has_any_upgrade(&self, actor: &Actor) -> bool {
        let ActorKind::Animal(species) = actor.kind else {
            return false;
        };
        (!actor.wand_drained && self.species_wand_upgrade(species).is_some())
            || (!actor.trait_drained && self.species_trait_upgrade(species).is_some())
    }

    /// Bitmask of tiles occupied by a non-drained `Animal` with Trait `13` (`StopBeams`).
    #[must_use]
    #[inline]
    pub fn beam_stop_mask(&self) -> u32 {
        if self.active_animal_upgrade_count() == 0 {
            return 0;
        }
        let mut mask = 0u32;
        for actor in &self.actors[1..self.actor_len as usize] {
            if !actor.entering && self.actor_has_trait(actor, AnimalUpgrade::StopBeams) {
                mask |= 1u32 << actor.position.index();
            }
        }
        mask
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
