//! Conversion between lossless `.monkeystate` [`SaveState`] records and [`cinco_core::GameState`].

use cinco_core::{
    Actor, ActorKind, Animal, Artifact, ArtifactState, Dir, Door, Effect, FloorItem, GameState,
    Item, MonkeyRng, Outcome, OwnedArtifact, Pos, TILE_COUNT, Tile, WallKind, Wand, WandSlot,
};

use crate::{ActorSave, GameSave, SaveState};

fn decode_actor(a: &ActorSave, entrance: Door) -> Actor {
    let kind = if a.kind == -1 {
        ActorKind::Wizard
    } else if a.kind == 5 {
        ActorKind::Scarecrow
    } else {
        ActorKind::Animal(Animal::from_u8(a.kind as u8).unwrap_or(Animal::Shrimp))
    };
    let (pos, entering) = if a.x < 0 || a.x >= 5 || a.y < 0 || a.y >= 5 {
        (entrance.tile(), true)
    } else {
        (Pos::new(a.x as u8, a.y as u8), false)
    };
    Actor {
        kind,
        pos,
        hp: a.hp.max(0) as u8,
        asleep: a.extra[0] != 0,
        poisoned: a.extra[1] >= 0,
        poison_wand: a.extra[1] as i8,
        toxic_counter: a.extra[2].max(0) as u8,
        friendly: a.extra[3] == 1,
        wand_drained: a.extra[4] != 0,
        trait_drained: a.extra[5] != 0,
        entering,
        rooted_wand: a.extra[6] as i8,
    }
}

/// Convert a decoded `.monkeystate` [`SaveState`] + active [`GameSave`] into a simulation [`GameState`].
///
/// Maintains the `cinco-core` invariant that `actors[0]` is always the `Wizard`
/// (normalizing saves written immediately after `Artifact::PermutationSphere` swapped grid order).
#[must_use]
#[allow(clippy::too_many_lines)]
pub fn save_to_game_state(s: &SaveState, g: &GameSave, ai_dirs: [Dir; 4]) -> GameState {
    let entrance = Door::from_coord(g.entrance.0, g.entrance.1).unwrap_or(Door::new(Dir::West, 0));
    let exit = Door::from_coord(g.exit.0, g.exit.1).unwrap_or(Door::new(Dir::East, 0));
    let secret_door = Door::from_coord(g.secret_door.0, g.secret_door.1);
    let locked_treasure = if g.treasure_pos.0 >= 0 && g.treasure_pos.1 >= 0 {
        Some(Pos::new(g.treasure_pos.0 as u8, g.treasure_pos.1 as u8))
    } else {
        None
    };

    let mut h_walls = [WallKind::Open; 30];
    for x in 0..5 {
        for y in 0..6 {
            h_walls[x * 6 + y] = WallKind::from_i32(g.h_walls[x][y]).unwrap_or(WallKind::Open);
        }
    }
    let mut v_walls = [WallKind::Open; 30];
    for x in 0..6 {
        for y in 0..5 {
            v_walls[x * 5 + y] = WallKind::from_i32(g.v_walls[x][y]).unwrap_or(WallKind::Open);
        }
    }

    let mut tiles = [Tile::default(); TILE_COUNT];
    for x in 0..5 {
        for y in 0..5 {
            let (thorns_wand, blood) = g.tiles[x][y];
            tiles[Pos::new(x as u8, y as u8).index()] = Tile {
                thorns_wand: thorns_wand as i8,
                blood: blood.max(0) as u8,
            };
        }
    }

    let mut wands = [Wand {
        slots: [WandSlot {
            effect: Effect::Attack,
            revealed: false,
        }; 5],
        charges: 0,
    }; 6];
    for (wi, ws) in g.wands.iter().enumerate() {
        for (si, slot) in ws.slots.iter().enumerate() {
            wands[wi].slots[si] = WandSlot {
                effect: Effect::from_u8(slot.effect as u8).unwrap_or(Effect::Attack),
                revealed: slot.revealed != 0,
            };
        }
        wands[wi].charges = ws.charges.max(0) as u8;
    }

    let mut actors = [Actor::wizard(Pos::new(0, 0), 5); TILE_COUNT];
    let actor_len = g.actors.len().min(TILE_COUNT);
    for (i, a) in g.actors.iter().take(actor_len).enumerate() {
        actors[i] = decode_actor(a, entrance);
    }
    // Keep Wizard at index 0 while preserving Monkey X's logical `wizard_slot` and relative Animal
    // order when PermutationSphere, WandTeleport, or Teleport appends Wizard to the back.
    let mut wizard_slot = 0u8;
    if let Some(wiz_idx) = actors[..actor_len]
        .iter()
        .position(|a| a.kind == ActorKind::Wizard)
        && wiz_idx > 0
    {
        actors[..=wiz_idx].rotate_right(1);
        wizard_slot = wiz_idx as u8;
    }

    let mut warped_actors = [Actor::wizard(Pos::new(0, 0), 5); TILE_COUNT];
    for (i, a) in g.warped_actors.iter().take(TILE_COUNT).enumerate() {
        warped_actors[i] = decode_actor(a, entrance);
    }

    let mut items = [FloorItem {
        kind: Item::Key,
        pos: Pos::new(0, 0),
    }; TILE_COUNT];
    for (i, it) in g.items.iter().take(TILE_COUNT).enumerate() {
        items[i] = FloorItem {
            kind: Item::from_u8(it.kind as u8).unwrap_or(Item::Gem),
            pos: Pos::new(it.x as u8, it.y as u8),
        };
    }
    let mut warped_items = [FloorItem {
        kind: Item::Key,
        pos: Pos::new(0, 0),
    }; TILE_COUNT];
    for (i, it) in g.warped_items.iter().take(TILE_COUNT).enumerate() {
        warped_items[i] = FloorItem {
            kind: Item::from_u8(it.kind as u8).unwrap_or(Item::Gem),
            pos: Pos::new(it.x as u8, it.y as u8),
        };
    }

    let mut extra_deck = [Item::Gem; 5];
    for (i, &k) in g.deck_a.iter().take(5).enumerate() {
        extra_deck[i] = Item::from_u8(k as u8).unwrap_or(Item::Gem);
    }
    let mut zone_deck = [Item::Gem; 5];
    for (i, &k) in g.remaining_themes.iter().take(5).enumerate() {
        zone_deck[i] = Item::from_u8(k as u8).unwrap_or(Item::Chest);
    }

    let mut art_deck = [0u8; 10];
    for (i, &v) in s.artifact_deck[2..12].iter().enumerate() {
        art_deck[i] = v.max(0) as u8;
    }
    let mut owned = [OwnedArtifact::default(); 5];
    for (i, slot) in s.artifacts.iter().enumerate() {
        owned[i].kind = if slot.fields[0] >= 0 {
            Artifact::from_u8(slot.fields[0] as u8)
        } else {
            None
        };
        for u in 0..4 {
            owned[i].upgrades[u] = (slot.fields[1 + u] >= 0).then_some(slot.fields[1 + u] as u8);
        }
    }
    let mut active = [0u8; 5];
    for (i, &slot) in g.active_artifacts.iter().take(5).enumerate() {
        active[i] = slot.max(0) as u8;
    }
    let modal = [
        g.modal[0] as i8,
        g.modal[1] as i8,
        g.modal[2] as i8,
        g.modal[3] as i8,
    ];
    let pending_offer = if g.modal[3] == 0 && g.modal[0] >= 0 && g.modal[0] < 10 && g.modal[1] >= 0
    {
        Artifact::from_u8(g.modal[0] as u8)
            .zip(Artifact::from_u8(g.modal[1] as u8))
    } else {
        None
    };
    let streak_score = s.meta.get(1).copied().unwrap_or(0).max(0) as u32;
    let streak = s.meta.get(2).copied().unwrap_or(0).max(0) as u16;
    let mut animal_upgrades = [0u8; 10];
    for (i, &v) in s.extra_6.iter().enumerate() {
        animal_upgrades[i] = v.clamp(0, 99) as u8;
    }

    let mut offered_upgrades = 0u128;
    if let Some(&count) = s.extra_8.first() {
        for &id in s.extra_8.iter().skip(1).take(count.max(0) as usize) {
            if (0..128).contains(&id) {
                offered_upgrades |= 1u128 << (id as u32);
            }
        }
    }

    GameState {
        rng: MonkeyRng::new(g.seed),
        ai_dirs,
        zone: g.zone.max(0) as u8,
        score: g.score.max(0) as u16,
        gems: g.gems.max(0) as u8,
        keys: g.keys.max(0) as u8,
        entrance,
        exit,
        secret_door,
        locked_treasure,
        action_counter: g.action_counter.max(0) as u8,
        reinforcements_spawned: g.header_15_19[0].max(0) as u8,
        strong_right_arm_wand: g.header_15_19[1] as i8,
        protect_wand: g.header_15_19[2] as i8,
        extra_treasures_spawned: g.header_15_19[3].max(0) as u8,
        in_secret_room: g.header_15_19[4] != 0,
        h_walls,
        v_walls,
        tiles,
        wands,
        actors,
        actor_len: actor_len as u8,
        wizard_slot,
        warped_actors,
        warped_actor_len: g.warped_actors.len().min(TILE_COUNT) as u8,
        items,
        item_len: g.items.len().min(TILE_COUNT) as u8,
        warped_items,
        warped_item_len: g.warped_items.len().min(TILE_COUNT) as u8,
        extra_deck,
        extra_deck_len: g.deck_a.len().min(5) as u8,
        zone_deck,
        zone_deck_len: g.remaining_themes.len().min(5) as u8,
        secret_zone: g.tail.max(0) as u8,
        streak,
        streak_score,
        animal_upgrades,
        has_upgraded_animals: ((streak as usize + 1) / 5) > 0,
        artifacts: ArtifactState {
            owned,
            owned_count: s.artifact_deck[0].max(0) as u8,
            deck: art_deck,
            active,
            active_len: g.active_artifacts.len().min(5) as u8,
            modal,
            secret_room_modal: g.header_15_19[4] != 0
                && g.action_counter == 25
                && g.modal[0] >= 0,
            pending_offer,
            offered_upgrades,
        },
        outcome: Outcome::Playing,
    }
}
