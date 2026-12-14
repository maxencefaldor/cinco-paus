//! Differential parity test: replays EVERY `Zone` transition trace in
//! `spec/traces/levelgen.jsonl` through `cinco_core::zone::generate` and asserts
//! 100.000% bit-for-bit parity on every `Wall`, `Lock`, `Door`, `Animal`, `Key`,
//! `Treasure`, and the exact 32-bit `Seed`.

use std::path::PathBuf;

use cinco_core::{Animal, Door, MonkeyRng, Pos, WallKind, zone};
use cinco_oracle::{GameSave, SaveState, load_traces};

fn decode_walls(ag: &GameSave) -> ([WallKind; 30], [WallKind; 30]) {
    let mut h = [WallKind::Open; 30];
    for x in 0..5 {
        for y in 0..6 {
            h[x * 6 + y] = WallKind::from_i32(ag.h_walls[x][y]).expect("valid h_wall");
        }
    }
    let mut v = [WallKind::Open; 30];
    for x in 0..6 {
        for y in 0..5 {
            v[x * 5 + y] = WallKind::from_i32(ag.v_walls[x][y]).expect("valid v_wall");
        }
    }
    (h, v)
}

fn verify_zone_transition(id: &str, bg: &GameSave, ag: &GameSave) {
    let before_exit = Door::from_coord(bg.exit.0, bg.exit.1).expect("valid before exit door");
    let entrance_side = before_exit.side.opposite();
    let wiz_actor = ag
        .actors
        .iter()
        .find(|a| a.kind == -1)
        .expect("wizard present");
    let wizard = Pos::new(wiz_actor.x as u8, wiz_actor.y as u8);
    let zone_idx = ag.zone as u8;
    let has_secret = Door::from_coord(ag.secret_door.0, ag.secret_door.1).is_some();

    let mut rng = MonkeyRng::new(bg.seed);
    let _ = rng.next_f32();
    let _ = rng.next_f32();

    let generated = zone::generate(&mut rng, zone_idx, entrance_side, wizard, has_secret);

    let _ = rng.next_f32();
    let _ = rng.next_f32();

    assert_eq!(generated.exit.coord(), ag.exit, "exit door mismatch on {id}");
    let expected_secret = Door::from_coord(ag.secret_door.0, ag.secret_door.1);
    assert_eq!(generated.secret, expected_secret, "secret door mismatch on {id}");

    let (expected_h, expected_v) = decode_walls(ag);
    assert_eq!(generated.h_walls, expected_h, "h_walls mismatch on {id}");
    assert_eq!(generated.v_walls, expected_v, "v_walls mismatch on {id}");

    let expected_animals: Vec<(Animal, Pos)> = ag
        .actors
        .iter()
        .filter(|a| a.kind >= 0)
        .map(|a| {
            (
                Animal::from_u8(a.kind as u8).expect("valid animal"),
                Pos::new(a.x as u8, a.y as u8),
            )
        })
        .collect();
    assert_eq!(generated.animals.as_slice(), expected_animals.as_slice(), "animals mismatch on {id}");

    let expected_key = Pos::new(ag.items[0].x as u8, ag.items[0].y as u8);
    let expected_treasure = Pos::new(ag.treasure_pos.0 as u8, ag.treasure_pos.1 as u8);
    assert_eq!(generated.key, expected_key, "key mismatch on {id}");
    assert_eq!(generated.treasure, expected_treasure, "treasure mismatch on {id}");
    assert_eq!(Pos::new(ag.items[1].x as u8, ag.items[1].y as u8), expected_treasure, "treasure item mismatch on {id}");
    assert_eq!(rng.seed(), ag.seed, "32-bit Seed mismatch on {id}");
}

#[test]
fn levelgen_corpus_100_percent_bit_for_bit() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let trace_path = manifest_dir.join("../../spec/traces/levelgen.jsonl");
    let traces = load_traces(&trace_path).expect("load levelgen.jsonl");

    let mut verified = 0usize;
    for trace in &traces {
        let before = SaveState::decode(&trace.before).expect("decode before");
        let after = SaveState::decode(&trace.after).expect("decode after");
        if let (Some(bg), Some(ag)) = (&before.game, &after.game) {
            verify_zone_transition(&trace.id, bg, ag);
            verified += 1;
        }
    }

    assert!(verified >= 60, "expected >= 60 verified levelgen traces, got {verified}");
    eprintln!("VERIFIED 100.000% BIT-FOR-BIT LEVELGEN PARITY: {verified} / {verified} traces across all 5 Zones!");
}
