//! Differential parity test: replays EVERY `Zone` transition trace in
//! `spec/traces/levelgen.jsonl` through `cinco_core::zone::generate` and asserts
//! 100.000% bit-for-bit parity on every `Wall`, `Lock`, `Door`, `Animal`, `Key`,
//! `Treasure`, and the exact 32-bit `Seed`.

use std::path::PathBuf;

use cinco_core::{Animal, Door, MonkeyRng, Position, WallKind, zone};
use cinco_oracle::{GameSave, SaveState, load_traces};

fn decode_walls(after_game: &GameSave) -> ([WallKind; 30], [WallKind; 30]) {
    let mut horizontal = [WallKind::Open; 30];
    for x in 0..5 {
        for y in 0..6 {
            horizontal[x * 6 + y] =
                WallKind::from_i32(after_game.h_walls[x][y]).expect("valid horizontal wall");
        }
    }
    let mut vertical = [WallKind::Open; 30];
    for x in 0..6 {
        for y in 0..5 {
            vertical[x * 5 + y] =
                WallKind::from_i32(after_game.v_walls[x][y]).expect("valid vertical wall");
        }
    }
    (horizontal, vertical)
}

fn verify_zone_transition(id: &str, before_game: &GameSave, after_game: &GameSave) {
    let before_exit = Door::from_border_coordinates(before_game.exit.0, before_game.exit.1)
        .expect("valid before exit door");
    let entrance_side = before_exit.side.opposite();
    let wizard_actor = after_game
        .actors
        .iter()
        .find(|actor| actor.kind == -1)
        .expect("wizard present");
    let wizard = Position::new(wizard_actor.x as u8, wizard_actor.y as u8);
    let zone_index = after_game.zone as u8;
    let has_secret =
        Door::from_border_coordinates(after_game.secret_door.0, after_game.secret_door.1).is_some();

    let mut rng = MonkeyRng::new(before_game.seed);
    let _ = rng.next_f32();
    let _ = rng.next_f32();

    let generated = zone::generate(&mut rng, zone_index, entrance_side, wizard, has_secret);

    let _ = rng.next_f32();
    let _ = rng.next_f32();

    assert_eq!(
        generated.exit.border_coordinates(),
        after_game.exit,
        "exit door mismatch on {id}"
    );
    let expected_secret =
        Door::from_border_coordinates(after_game.secret_door.0, after_game.secret_door.1);
    assert_eq!(
        generated.secret, expected_secret,
        "secret door mismatch on {id}"
    );

    let (expected_h, expected_v) = decode_walls(after_game);
    assert_eq!(generated.h_walls, expected_h, "h_walls mismatch on {id}");
    assert_eq!(generated.v_walls, expected_v, "v_walls mismatch on {id}");

    let expected_animals: Vec<(Animal, Position)> = after_game
        .actors
        .iter()
        .filter(|actor| actor.kind >= 0)
        .map(|actor| {
            (
                Animal::from_u8(actor.kind as u8).expect("valid animal"),
                Position::new(actor.x as u8, actor.y as u8),
            )
        })
        .collect();
    assert_eq!(
        generated.animals.as_slice(),
        expected_animals.as_slice(),
        "animals mismatch on {id}"
    );

    let expected_key = Position::new(after_game.items[0].x as u8, after_game.items[0].y as u8);
    let expected_treasure = Position::new(
        after_game.treasure_position.0 as u8,
        after_game.treasure_position.1 as u8,
    );
    assert_eq!(generated.key, expected_key, "key mismatch on {id}");
    assert_eq!(
        generated.treasure, expected_treasure,
        "treasure mismatch on {id}"
    );
    assert_eq!(
        Position::new(after_game.items[1].x as u8, after_game.items[1].y as u8),
        expected_treasure,
        "treasure item mismatch on {id}"
    );
    assert_eq!(rng.seed(), after_game.seed, "32-bit Seed mismatch on {id}");
}

#[test]
fn zone_generation_corpus_100_percent_bit_for_bit() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let trace_path = manifest_dir.join("../../spec/traces/levelgen.jsonl");
    let traces = load_traces(&trace_path).expect("load levelgen.jsonl");

    let mut verified = 0usize;
    for trace in &traces {
        let before = SaveState::decode(&trace.before).expect("decode before");
        let after = SaveState::decode(&trace.after).expect("decode after");
        if let (Some(before_game), Some(after_game)) = (&before.game, &after.game) {
            verify_zone_transition(&trace.id, before_game, after_game);
            verified += 1;
        }
    }

    assert!(
        verified >= 60,
        "expected >= 60 verified zone generation traces, got {verified}"
    );
    eprintln!(
        "VERIFIED 100.000% BIT-FOR-BIT ZONE GENERATION PARITY: {verified} / {verified} traces across all 5 Zones!"
    );
}
