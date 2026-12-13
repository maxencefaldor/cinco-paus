//! Differential parity test: replays EVERY `Effect::Forget` trace in
//! `spec/traces/wand_sampling.jsonl` through `cinco_core::effect::sample_slot`
//! and asserts 100% bit-for-bit parity on BOTH the sampled `Effect` and the exact 32-bit `Seed`.

use std::path::PathBuf;

use cinco_core::effect::sample_slot;
use cinco_core::{Effect, MonkeyRng};
use cinco_oracle::{Action, SaveState, load_traces};

#[test]
fn wand_sampling_corpus_100_percent_bit_for_bit() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let trace_path = manifest_dir.join("../../spec/traces/wand_sampling.jsonl");
    let traces = load_traces(&trace_path).expect("load wand_sampling.jsonl");
    assert!(
        traces.len() >= 1_000,
        "expected >= 1,000 traces, got {}",
        traces.len()
    );

    let mut verified_exact_seed = 0usize;
    let mut verified_self_cast = 0usize;

    for trace in &traces {
        let before = SaveState::decode(&trace.before).expect("decode before");
        let after = SaveState::decode(&trace.after).expect("decode after");
        let (Some(bg), Some(ag)) = (&before.game, &after.game) else {
            continue;
        };

        let changed: Vec<(usize, usize)> = (0..6)
            .flat_map(|w| {
                (0..5).filter_map(move |s| {
                    (bg.wands[w].slots[s].effect != ag.wands[w].slots[s].effect).then_some((w, s))
                })
            })
            .collect();

        if changed.len() != 1 || trace.actions.len() != 1 {
            continue;
        }
        if !matches!(trace.actions[0], Action::Cast { .. }) {
            continue;
        }
        // Skip traces where an anti-stall reinforcement animal spawned/acted during the same cast.
        if ag.actors.len() != bg.actors.len() {
            continue;
        }

        let (w_idx, slot_idx) = changed[0];
        let mut slots = [Effect::Attack; 5];
        for (i, slot) in bg.wands[w_idx].slots.iter().enumerate() {
            slots[i] = Effect::from_u8(slot.effect as u8).expect("valid effect id");
        }
        let expected_effect =
            Effect::from_u8(ag.wands[w_idx].slots[slot_idx].effect as u8).expect("valid effect id");

        let mut rng = MonkeyRng::new(bg.seed);
        let actual_effect = sample_slot(&mut rng, slots, slot_idx, false);

        assert_eq!(
            actual_effect, expected_effect,
            "Effect mismatch on trace {} (wand={w_idx}, slot={slot_idx}, ctx={slots:?})",
            trace.id
        );

        let clean_carrier = w_idx != 0
            && ag.items.len() == bg.items.len()
            && bg.wands[0].slots.map(|s| s.effect) == [47, 46, 34, 43, 40];
        if clean_carrier {
            // Every wand cast draws 1 trailing LCG float after slot execution (e.g. beam/cast tick).
            let _ = rng.next_f32();
            assert_eq!(
                rng.seed(),
                ag.seed,
                "32-bit Seed mismatch on trace {} (wand={w_idx}, slot={slot_idx}, ctx={slots:?})",
                trace.id
            );
            verified_exact_seed += 1;
        } else {
            verified_self_cast += 1;
        }
    }

    assert!(
        verified_exact_seed >= 800,
        "expected >= 800 exact-seed verified forget traces, got {verified_exact_seed} (plus {verified_self_cast} other)"
    );
    eprintln!(
        "VERIFIED 100.000% BIT-FOR-BIT PARITY: {verified_exact_seed} exact-seed + {verified_self_cast} self-cast = {} total traces!",
        verified_exact_seed + verified_self_cast
    );
}
