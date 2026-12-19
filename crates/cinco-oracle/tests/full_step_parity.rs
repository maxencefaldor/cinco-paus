//! Full differential parity test: replays EVERY trace in `turn_basics.jsonl`,
//! `animal_ai.jsonl`, `beam.jsonl`, and `effects.jsonl` through `cinco_core::step`
//! and asserts 100.000% bit-for-bit parity on every gameplay field and the 32-bit `Seed`.

use std::path::PathBuf;

use cinco_core::{
    Action as CoreAction, ActorKind, Direction as CoreDirection, DiscardTrace, GameState, Outcome,
    Position, step,
};
use cinco_oracle::{
    Action as OracleAction, Direction as OracleDirection, SaveState, load_traces,
    save_to_game_state,
};

fn to_core_direction(direction: OracleDirection) -> CoreDirection {
    match direction {
        OracleDirection::West => CoreDirection::West,
        OracleDirection::North => CoreDirection::North,
        OracleDirection::East => CoreDirection::East,
        OracleDirection::South => CoreDirection::South,
    }
}

fn to_core_action(action: OracleAction) -> CoreAction {
    match action {
        OracleAction::Move { direction } => CoreAction::Move(to_core_direction(direction)),
        OracleAction::Cast { wand, direction } => CoreAction::Cast {
            wand,
            direction: to_core_direction(direction),
        },
        OracleAction::UseArtifactTile { x, y } => CoreAction::UseArtifactTile(Position::new(x, y)),
        OracleAction::UseArtifactWand { wand } => CoreAction::UseArtifactWand(wand),
        OracleAction::UseArtifactSlot { slot } => CoreAction::UseArtifactSlot(slot),
        OracleAction::CastPersonalWand { direction } => {
            CoreAction::CastPersonalWand(to_core_direction(direction))
        }
        OracleAction::ChooseModal { choice } => CoreAction::ChooseModal(choice),
    }
}

#[allow(clippy::too_many_lines)]
fn diff_state(actual: &GameState, expected: &GameState) -> Vec<String> {
    let mut diffs = Vec::new();
    if actual.rng.seed() != expected.rng.seed() {
        diffs.push(format!("seed {} != {}", actual.rng.seed(), expected.rng.seed()));
    }
    if actual.zone != expected.zone {
        diffs.push(format!("zone {} != {}", actual.zone, expected.zone));
    }
    if actual.score != expected.score {
        diffs.push(format!("score {} != {}", actual.score, expected.score));
    }
    if actual.gems != expected.gems {
        diffs.push(format!("gems {} != {}", actual.gems, expected.gems));
    }
    if actual.keys != expected.keys {
        diffs.push(format!("keys {} != {}", actual.keys, expected.keys));
    }
    if actual.exit != expected.exit {
        diffs.push(format!("exit {:?} != {:?}", actual.exit, expected.exit));
    }
    if actual.locked_treasure != expected.locked_treasure {
        diffs.push(format!(
            "locked_treasure {:?} != {:?}",
            actual.locked_treasure, expected.locked_treasure
        ));
    }
    if actual.action_counter != expected.action_counter {
        diffs.push(format!(
            "action_counter {} != {}",
            actual.action_counter, expected.action_counter
        ));
    }
    if actual.reinforcements_spawned != expected.reinforcements_spawned {
        diffs.push(format!(
            "reinf {} != {}",
            actual.reinforcements_spawned, expected.reinforcements_spawned
        ));
    }
    if actual.strong_right_arm_wand != expected.strong_right_arm_wand {
        diffs.push(format!(
            "right_arm {} != {}",
            actual.strong_right_arm_wand, expected.strong_right_arm_wand
        ));
    }
    if actual.protect_wand != expected.protect_wand {
        diffs.push(format!(
            "protect_wand {} != {}",
            actual.protect_wand, expected.protect_wand
        ));
    }
    if actual.extra_treasures_spawned != expected.extra_treasures_spawned {
        diffs.push(format!(
            "extra_treasures {} != {}",
            actual.extra_treasures_spawned, expected.extra_treasures_spawned
        ));
    }
    if actual.in_secret_room != expected.in_secret_room {
        diffs.push(format!(
            "in_secret_room {} != {}",
            actual.in_secret_room, expected.in_secret_room
        ));
    }
    if actual.h_walls != expected.h_walls || actual.v_walls != expected.v_walls {
        diffs.push("walls mismatch".to_string());
    }
    if actual.tiles != expected.tiles {
        diffs.push("tiles mismatch".to_string());
    }
    if actual.wands != expected.wands {
        for i in 0..6 {
            if actual.wands[i] != expected.wands[i] {
                diffs.push(format!("wand[{i}] {:?} != {:?}", actual.wands[i], expected.wands[i]));
            }
        }
    }
    if actual.actors() != expected.actors() {
        diffs.push(format!(
            "actors {:?} != {:?}",
            actual.actors(),
            expected.actors()
        ));
    }
    if actual.warped_actors[..actual.warped_actor_len as usize]
        != expected.warped_actors[..expected.warped_actor_len as usize]
    {
        diffs.push("warped_actors mismatch".to_string());
    }
    if actual.items() != expected.items() {
        diffs.push(format!("items {:?} != {:?}", actual.items(), expected.items()));
    }
    if actual.warped_items[..actual.warped_item_len as usize]
        != expected.warped_items[..expected.warped_item_len as usize]
    {
        diffs.push("warped_items mismatch".to_string());
    }
    if actual.extra_deck[..actual.extra_deck_len as usize]
        != expected.extra_deck[..expected.extra_deck_len as usize]
    {
        diffs.push(format!(
            "extra_deck {:?} != {:?}",
            &actual.extra_deck[..actual.extra_deck_len as usize],
            &expected.extra_deck[..expected.extra_deck_len as usize]
        ));
    }
    if actual.zone_deck[..actual.zone_deck_len as usize]
        != expected.zone_deck[..expected.zone_deck_len as usize]
    {
        diffs.push("zone_deck mismatch".to_string());
    }
    if actual.artifacts.active_slots() != expected.artifacts.active_slots() {
        diffs.push(format!(
            "active_artifacts {:?} != {:?}",
            actual.artifacts.active_slots(),
            expected.artifacts.active_slots()
        ));
    }
    if actual.artifacts.modal != expected.artifacts.modal {
        diffs.push(format!(
            "modal {:?} != {:?}",
            actual.artifacts.modal, expected.artifacts.modal
        ));
    }
    if actual.artifacts.owned != expected.artifacts.owned
        || actual.artifacts.owned_count != expected.artifacts.owned_count
    {
        diffs.push(format!(
            "owned_artifacts ({}, {:?}) != ({}, {:?})",
            actual.artifacts.owned_count,
            actual.artifacts.owned,
            expected.artifacts.owned_count,
            expected.artifacts.owned
        ));
    }
    if actual.artifacts.offered_upgrades != expected.artifacts.offered_upgrades {
        diffs.push(format!(
            "offered_upgrades {:#x} != {:#x}",
            actual.artifacts.offered_upgrades, expected.artifacts.offered_upgrades
        ));
    }
    diffs
}

fn diff_terminal(actual: &GameState, expected: &SaveState) -> Vec<String> {
    let mut diffs = Vec::new();
    if actual.outcome == Outcome::Lost {
        if expected.meta.len() >= 3 && expected.meta[2] != 0 {
            diffs.push(format!("expected streak 0 on death, got {}", expected.meta[2]));
        }
        return diffs;
    }
    if actual.outcome != Outcome::Won {
        diffs.push(format!("outcome {:?} != Won", actual.outcome));
    }
    if expected.meta.len() >= 19 {
        if actual.streak_score as i32 != expected.meta[1] {
            diffs.push(format!(
                "streak_score {} != {}",
                actual.streak_score, expected.meta[1]
            ));
        }
        if i32::from(actual.streak) != expected.meta[2] {
            diffs.push(format!("streak {} != {}", actual.streak, expected.meta[2]));
        }
        if i32::from(actual.gems) != expected.meta[12] {
            diffs.push(format!("gems {} != {}", actual.gems, expected.meta[12]));
        }
        if i32::from(actual.keys) != expected.meta[13] {
            diffs.push(format!("keys {} != {}", actual.keys, expected.meta[13]));
        }
        let expected_exit = (expected.meta[17], expected.meta[18]);
        if actual.exit.border_coordinates() != expected_exit {
            diffs.push(format!(
                "exit {:?} != {expected_exit:?}",
                actual.exit.border_coordinates()
            ));
        }
    }
    let mut actual_section_2 = Vec::with_capacity(1 + actual.warped_actor_len as usize * 10);
    actual_section_2.push(i32::from(actual.warped_actor_len));
    for actor in &actual.warped_actors[..actual.warped_actor_len as usize] {
        let kind = match actor.kind {
            ActorKind::Wizard => -1,
            ActorKind::Scarecrow => 5,
            ActorKind::Animal(k) => k as i32,
        };
        actual_section_2.extend_from_slice(&[
            kind,
            i32::from(actor.position.x),
            i32::from(actor.position.y),
            i32::from(actor.health),
            i32::from(actor.asleep),
            i32::from(actor.poison_wand),
            i32::from(actor.toxic_counter),
            i32::from(actor.friendly),
            i32::from(actor.wand_drained),
            i32::from(actor.rooted_wand),
        ]);
    }
    if actual_section_2 != expected.extra_2 {
        diffs.push(format!(
            "section 2 {actual_section_2:?} != {:?}",
            expected.extra_2
        ));
    }
    let mut actual_section_3 = Vec::with_capacity(1 + actual.warped_item_len as usize * 3);
    actual_section_3.push(i32::from(actual.warped_item_len));
    for item in &actual.warped_items[..actual.warped_item_len as usize] {
        actual_section_3.extend_from_slice(&[
            item.kind as i32,
            i32::from(item.position.x),
            i32::from(item.position.y),
        ]);
    }
    if actual_section_3 != expected.extra_3 {
        diffs.push(format!(
            "section 3 {actual_section_3:?} != {:?}",
            expected.extra_3
        ));
    }
    diffs
}

const TRACE_FILES: &[&str] = &[
    "turn_basics.jsonl",
    "beam.jsonl",
    "animal_ai.jsonl",
    "effects.jsonl",
    "milestone2.jsonl",
    "m2_oracle_batch.jsonl",
    "fan_quirks.jsonl",
    "artifact_upgrades.jsonl",
    "full_game_replay.jsonl",
    "fuzz_adversarial.jsonl",
    "fuzz_live_games.jsonl",
    "pillar_hidden_terrain.jsonl",
    "weird_effect_combos.jsonl",
    "redteam_wave2.jsonl",
    "engine_controls.jsonl",
    "high_streak_terrain.jsonl",
];

#[test]
fn full_step_parity_audit() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));

    let mut total = 0usize;
    let mut passed = 0usize;
    let mut failures = Vec::new();

    for file in TRACE_FILES {
        let traces = load_traces(&manifest_dir.join("../../spec/traces").join(file))
            .expect("load trace file");
        let mut prev_after: Option<String> = None;
        let mut session_loaded = false;
        let mut carried_directions = CoreDirection::ALL;
        let mut carried_cold_warped_items = 0u8;

        for tr in &traces {
            // Skip 2 known Swift-driver UI misfires:
            // - `beam_o51_41_adj_border`: drag clamped onto Wizard's own tile `(4,2)` (cast North instead of East).
            // - `ai_o52_fghost_vs_sleep_0`: missed UI drag on launch (`lcg = 0`, succeeded on `_1`).
            if matches!(
                tr.id.as_str(),
                "beam_o51_41_adj_border" | "ai_o52_fghost_vs_sleep_0"
            ) {
                prev_after = None;
                session_loaded = false;
                carried_cold_warped_items = 0;
                continue;
            }
            let sb = SaveState::decode(&tr.before).expect("decode before");
            let sa = SaveState::decode(&tr.after).expect("decode after");
            let Some(gb) = &sb.game else {
                prev_after = None;
                session_loaded = false;
                carried_cold_warped_items = 0;
                continue;
            };

            let continued = prev_after.as_deref() == Some(tr.before.trim());
            if !continued {
                session_loaded = false;
                carried_cold_warped_items = 0;
            }
            let initial_directions = if continued {
                carried_directions
            } else {
                CoreDirection::ALL
            };

            let mut state = save_to_game_state(&sb, gb, initial_directions);
            let is_noop = tr.before.trim() == tr.after.trim();
            if !session_loaded && !is_noop {
                // CincoPaus.app initializes each on-screen floor Item's lazy shimmer float on
                // Frame 1 after Load(); persists across initial no-ops until the first save.
                // Cold-loaded `warped_items` are off-screen until materialized in the next Zone,
                // where their shimmer draws run right alongside the new Zone's Key + Treasure
                // shimmers before `check_five_gem_offer`.
                for _ in 0..gb.items.len() {
                    let _ = state.rng.next_f32();
                }
                carried_cold_warped_items = gb.warped_items.len().min(cinco_core::TILE_COUNT) as u8;
                session_loaded = true;
            }
            state.cold_warped_items = carried_cold_warped_items;

            for &act in &tr.actions {
                let _ = step(&mut state, to_core_action(act), &mut DiscardTrace);
            }

            let diffs = if let Some(ga) = &sa.game {
                let expected = save_to_game_state(&sa, ga, state.ai_dirs);
                diff_state(&state, &expected)
            } else {
                diff_terminal(&state, &sa)
            };
            total += 1;
            if diffs.is_empty() {
                passed += 1;
            } else {
                failures.push(format!("[{file}] {}: {}", tr.id, diffs.join(" | ")));
            }

            carried_directions = state.ai_dirs;
            carried_cold_warped_items = state.cold_warped_items;
            prev_after = if sa.game.is_some() {
                Some(tr.after.trim().to_string())
            } else {
                session_loaded = false;
                carried_cold_warped_items = 0;
                None
            };
        }
    }

    eprintln!("=== FULL STEP PARITY: {passed} / {total} PASSED ===");
    for f in &failures {
        eprintln!("  FAIL: {f}");
    }
    assert!(
        failures.is_empty(),
        "{} / {total} traces diverged (see stderr above)",
        failures.len()
    );
}

#[test]
fn full_game_replay_all_5_zones_unsynced() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let traces = load_traces(&manifest_dir.join("../../spec/traces/full_game_replay.jsonl"))
        .expect("load full_game_replay.jsonl");
    let tr = traces
        .iter()
        .find(|t| t.id == "full_game_unsynced_run1")
        .expect("full_game_unsynced_run1");
    let sb = SaveState::decode(&tr.before).expect("decode before");
    let sa = SaveState::decode(&tr.after).expect("decode after");
    let gb = sb.game.as_ref().expect("game before");
    let mut state = save_to_game_state(&sb, gb, CoreDirection::ALL);
    for _ in 0..gb.items.len() {
        let _ = state.rng.next_f32();
    }
    for &act in &tr.actions {
        let _ = step(&mut state, to_core_action(act), &mut DiscardTrace);
    }
    let diffs = diff_terminal(&state, &sa);
    assert!(
        diffs.is_empty(),
        "full_game_unsynced_run1 diverged: {}",
        diffs.join(" | ")
    );
}
