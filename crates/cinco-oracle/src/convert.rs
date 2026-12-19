//! Conversion between lossless `.monkeystate` [`SaveState`] records and [`cinco_core::GameState`].

use cinco_core::{
    Actor, ActorKind, Animal, Artifact, ArtifactState, Direction, Door, Effect, FloorItem,
    GameState, Item, MonkeyRng, Outcome, OwnedArtifact, Position, TILE_COUNT, Tile, WallKind, Wand,
    WandSlot,
};

use crate::{ActorSave, GameSave, SaveState};

fn decode_actor(actor: &ActorSave, entrance: Door, exit: Door) -> Actor {
    let kind = if actor.kind == -1 {
        ActorKind::Wizard
    } else if actor.kind == 5 {
        ActorKind::Scarecrow
    } else {
        ActorKind::Animal(Animal::from_u8(actor.kind as u8).unwrap_or(Animal::Shrimp))
    };
    let (position, entering) = if actor.x < 0 || actor.x >= 5 || actor.y < 0 || actor.y >= 5 {
        let door_tile = if (actor.x, actor.y) == exit.border_coordinates() {
            exit.tile()
        } else {
            entrance.tile()
        };
        (door_tile, true)
    } else {
        (Position::new(actor.x as u8, actor.y as u8), false)
    };
    Actor {
        kind,
        position,
        health: actor.health.max(0) as u8,
        asleep: actor.extra[0] != 0,
        poisoned: actor.extra[1] >= 0,
        poison_wand: actor.extra[1] as i8,
        toxic_counter: actor.extra[2].max(0) as u8,
        friendly: actor.extra[3] == 1,
        wand_drained: actor.extra[4] != 0,
        trait_drained: actor.extra[5] != 0,
        entering,
        rooted_wand: actor.extra[6] as i8,
    }
}

/// Convert a decoded `.monkeystate` [`SaveState`] + active [`GameSave`] into a simulation [`GameState`].
///
/// Maintains the `cinco-core` invariant that `actors[0]` is always the `Wizard`
/// (normalizing saves written immediately after `Artifact::PermutationSphere` swapped grid order).
#[must_use]
#[allow(clippy::too_many_lines)]
pub fn save_to_game_state(
    save: &SaveState,
    game: &GameSave,
    ai_dirs: [Direction; 4],
) -> GameState {
    let entrance = Door::from_border_coordinates(game.entrance.0, game.entrance.1)
        .unwrap_or(Door::new(Direction::West, 0));
    let exit = Door::from_border_coordinates(game.exit.0, game.exit.1)
        .unwrap_or(Door::new(Direction::East, 0));
    let secret_door = Door::from_border_coordinates(game.secret_door.0, game.secret_door.1);
    let locked_treasure = if game.treasure_position.0 >= 0 && game.treasure_position.1 >= 0 {
        Some(Position::new(
            game.treasure_position.0 as u8,
            game.treasure_position.1 as u8,
        ))
    } else {
        None
    };

    let mut h_walls = [WallKind::Open; 30];
    for x in 0..5 {
        for y in 0..6 {
            h_walls[x * 6 + y] = WallKind::from_i32(game.h_walls[x][y]).unwrap_or(WallKind::Open);
        }
    }
    let mut v_walls = [WallKind::Open; 30];
    for x in 0..6 {
        for y in 0..5 {
            v_walls[x * 5 + y] = WallKind::from_i32(game.v_walls[x][y]).unwrap_or(WallKind::Open);
        }
    }

    let mut tiles = [Tile::default(); TILE_COUNT];
    for x in 0..5 {
        for y in 0..5 {
            let (thorns_wand, blood) = game.tiles[x][y];
            tiles[Position::new(x as u8, y as u8).index()] = Tile {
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
    for (wand_index, wand_save) in game.wands.iter().enumerate() {
        for (slot_index, slot) in wand_save.slots.iter().enumerate() {
            wands[wand_index].slots[slot_index] = WandSlot {
                effect: Effect::from_u8(slot.effect as u8).unwrap_or(Effect::Attack),
                revealed: slot.revealed != 0,
            };
        }
        wands[wand_index].charges = wand_save.charges.max(0) as u8;
    }

    let mut actors = [Actor::wizard(Position::new(0, 0), 5); TILE_COUNT];
    let actor_len = game.actors.len().min(TILE_COUNT);
    for (index, actor) in game.actors.iter().take(actor_len).enumerate() {
        actors[index] = decode_actor(actor, entrance, exit);
    }
    // Keep Wizard at index 0 while preserving Monkey X's logical `wizard_slot` and relative Animal
    // order when PermutationSphere, WandTeleport, or Teleport appends Wizard to the back.
    let mut wizard_slot = 0u8;
    if let Some(wizard_index) = actors[..actor_len]
        .iter()
        .position(|actor| actor.kind == ActorKind::Wizard)
        && wizard_index > 0
    {
        actors[..=wizard_index].rotate_right(1);
        wizard_slot = wizard_index as u8;
    }

    let mut warped_actors = [Actor::wizard(Position::new(0, 0), 5); TILE_COUNT];
    for (index, actor) in game.warped_actors.iter().take(TILE_COUNT).enumerate() {
        warped_actors[index] = decode_actor(actor, entrance, exit);
    }

    let mut items = [FloorItem {
        kind: Item::Key,
        position: Position::new(0, 0),
    }; TILE_COUNT];
    for (index, item) in game.items.iter().take(TILE_COUNT).enumerate() {
        items[index] = FloorItem {
            kind: Item::from_u8(item.kind as u8).unwrap_or(Item::Gem),
            position: Position::new(item.x as u8, item.y as u8),
        };
    }
    let mut warped_items = [FloorItem {
        kind: Item::Key,
        position: Position::new(0, 0),
    }; TILE_COUNT];
    for (index, item) in game.warped_items.iter().take(TILE_COUNT).enumerate() {
        warped_items[index] = FloorItem {
            kind: Item::from_u8(item.kind as u8).unwrap_or(Item::Gem),
            position: Position::new(item.x as u8, item.y as u8),
        };
    }

    let mut extra_deck = [Item::Gem; 5];
    for (index, &kind) in game.deck_a.iter().take(5).enumerate() {
        extra_deck[index] = Item::from_u8(kind as u8).unwrap_or(Item::Gem);
    }
    let mut zone_deck = [Item::Gem; 5];
    for (index, &kind) in game.remaining_themes.iter().take(5).enumerate() {
        zone_deck[index] = Item::from_u8(kind as u8).unwrap_or(Item::Chest);
    }

    let mut artifact_deck = [0u8; 10];
    for (index, &value) in save.artifact_deck[2..12].iter().enumerate() {
        artifact_deck[index] = value.max(0) as u8;
    }
    let mut owned = [OwnedArtifact::default(); 5];
    for (index, slot) in save.artifacts.iter().enumerate() {
        owned[index].kind = if slot.fields[0] >= 0 {
            Artifact::from_u8(slot.fields[0] as u8)
        } else {
            None
        };
        for upgrade_slot in 0..4 {
            owned[index].upgrades[upgrade_slot] = (slot.fields[1 + upgrade_slot] >= 0)
                .then_some(slot.fields[1 + upgrade_slot] as u8);
        }
    }
    let mut active = [0u8; 5];
    for (index, &slot) in game.active_artifacts.iter().take(5).enumerate() {
        active[index] = slot.max(0) as u8;
    }
    let modal = [
        game.modal[0] as i8,
        game.modal[1] as i8,
        game.modal[2] as i8,
        game.modal[3] as i8,
    ];
    let pending_offer =
        if game.modal[3] == 0 && game.modal[0] >= 0 && game.modal[0] < 10 && game.modal[1] >= 0 {
            Artifact::from_u8(game.modal[0] as u8).zip(Artifact::from_u8(game.modal[1] as u8))
        } else {
            None
        };
    let streak_score = save.meta.get(1).copied().unwrap_or(0).max(0) as u32;
    let streak = save.meta.get(2).copied().unwrap_or(0).max(0) as u16;
    let mut animal_upgrades = [0u8; 10];
    for (index, &value) in save.extra_6.iter().enumerate() {
        animal_upgrades[index] = value.clamp(0, 99) as u8;
    }

    let mut offered_upgrades = 0u128;
    if let Some(&count) = save.extra_8.first() {
        for &id in save.extra_8.iter().skip(1).take(count.max(0) as usize) {
            if (0..128).contains(&id) {
                offered_upgrades |= 1u128 << (id as u32);
            }
        }
    }

    GameState {
        rng: MonkeyRng::new(game.seed),
        ai_dirs,
        zone: game.zone.max(0) as u8,
        score: game.score.max(0) as u16,
        gems: game.gems.max(0) as u8,
        keys: game.keys.max(0) as u8,
        entrance,
        exit,
        secret_door,
        locked_treasure,
        action_counter: game.action_counter.max(0) as u8,
        reinforcements_spawned: game.header_15_19[0].max(0) as u8,
        strong_right_arm_wand: game.header_15_19[1] as i8,
        protect_wand: game.header_15_19[2] as i8,
        extra_treasures_spawned: game.header_15_19[3].max(0) as u8,
        in_secret_room: game.header_15_19[4] != 0,
        h_walls,
        v_walls,
        tiles,
        wands,
        actors,
        actor_len: actor_len as u8,
        wizard_slot,
        warped_actors,
        warped_actor_len: game.warped_actors.len().min(TILE_COUNT) as u8,
        items,
        item_len: game.items.len().min(TILE_COUNT) as u8,
        warped_items,
        warped_item_len: game.warped_items.len().min(TILE_COUNT) as u8,
        cold_warped_items: 0,
        extra_deck,
        extra_deck_len: game.deck_a.len().min(5) as u8,
        zone_deck,
        zone_deck_len: game.remaining_themes.len().min(5) as u8,
        secret_zone: game.tail.max(0) as u8,
        streak,
        streak_score,
        animal_upgrades,
        has_upgraded_animals: ((streak as usize + 1) / 5) > 0,
        artifacts: ArtifactState {
            owned,
            owned_count: save.artifact_deck[0].max(0) as u8,
            deck: artifact_deck,
            active,
            active_len: game.active_artifacts.len().min(5) as u8,
            modal,
            secret_room_modal: game.header_15_19[4] != 0
                && game.action_counter == 25
                && game.modal[0] >= 0,
            pending_offer,
            offered_upgrades,
        },
        outcome: Outcome::Playing,
    }
}
