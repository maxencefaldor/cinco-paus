//! Verification suite and 200-game realistic POMDP benchmark for `cinco_core::solver`.

use std::time::Instant;

use cinco_core::{
    Action, Actor, Animal, Artifact, Direction, Door, Effect, FloorItem, GameState, Item, MonkeyRng,
    DiscardTrace, Outcome, OwnedArtifact, Position, SolverConfig, Tile, TILE_COUNT, WallKind, Wand,
    WandBelief, WandSlot, choose_action, legal_actions, legal_actions_mask, sample_world, step,
};

fn blank_open_zone(zone: u8, wiz_pos: Position, wiz_hp: u8, exit: Door) -> GameState {
    let mut state = GameState::new(1);
    state.zone = zone;
    state.entrance = Door::new(Direction::West, 0);
    state.exit = exit;
    state.secret_door = None;
    state.locked_treasure = None;
    state.action_counter = 24;
    state.reinforcements_spawned = 0;
    state.strong_right_arm_wand = -1;
    state.protect_wand = -1;
    state.extra_treasures_spawned = 0;
    state.in_secret_room = false;
    state.score = 0;
    state.gems = 0;
    state.keys = 0;
    state.outcome = Outcome::Playing;
    state.tiles = [Tile::default(); TILE_COUNT];

    // Open interior, solid outer borders.
    state.h_walls = [WallKind::Open; 30];
    state.v_walls = [WallKind::Open; 30];
    for x in 0..5 {
        state.h_walls[x * 6] = WallKind::Wall;
        state.h_walls[x * 6 + 5] = WallKind::Wall;
    }
    for y in 0..5 {
        state.v_walls[y] = WallKind::Wall;
        state.v_walls[25 + y] = WallKind::Wall;
    }

    state.actor_len = 0;
    state.push_actor(Actor::wizard(wiz_pos, wiz_hp));
    state.item_len = 0;
    state
}

fn fill_wand(effects: [Effect; 5], revealed: [bool; 5], charges: u8) -> Wand {
    let mut slots = [WandSlot {
        effect: Effect::Attack,
        revealed: false,
    }; 5];
    for i in 0..5 {
        slots[i] = WandSlot {
            effect: effects[i],
            revealed: revealed[i],
        };
    }
    Wand { slots, charges }
}

#[test]
fn zero_cheating_proof_identical_observable_state_produces_exact_same_action() {
    let cfg = SolverConfig::default();

    for seed in 1..=20i32 {
        let mut s1 = GameState::new(seed);
        let mut belief = WandBelief::new();

        // Advance a few turns so we test both fresh and partially observed mid-game beliefs.
        let mut step_rng = MonkeyRng::new(seed.wrapping_mul(31).wrapping_add(7));
        for _ in 0..4 {
            if s1.outcome != Outcome::Playing {
                break;
            }
            let mask = legal_actions_mask(&s1);
            let legal: Vec<usize> = (0..Action::COUNT)
                .filter(|&i| (mask & (1u32 << i)) != 0)
                .collect();
            let act = Action::from_index(legal[step_rng.next_index(legal.len())]).unwrap();
            let pre = s1;
            assert!(step(&mut s1, act, &mut DiscardTrace));
            belief.observe_step(&pre, act, &s1);
        }
        if s1.outcome != Outcome::Playing {
            continue;
        }

        // Construct `s2` with IDENTICAL observable fields + IDENTICAL `belief`,
        // but completely scrambled hidden unrevealed wand slots, hidden RNG, hidden decks, and `ai_dirs`!
        let mut s2 = s1;
        s2.rng = MonkeyRng::new(seed.wrapping_mul(999_983) ^ 0x5A5A_5A5A);
        s2.ai_dirs = [Direction::South, Direction::East, Direction::North, Direction::West];
        s2.extra_deck = [Item::Chest, Item::Chest, Item::Chest, Item::Chest, Item::Chest];
        s2.zone_deck = [Item::Potion, Item::Potion, Item::Potion, Item::Potion, Item::Potion];
        s2.secret_zone = (s1.secret_zone + 2) % 5;

        let alt_pool = [
            Effect::TheEarthquake,
            Effect::Explosion,
            Effect::Teleport,
            Effect::Demolition,
            Effect::EarthHeal,
            Effect::StrongRightArm,
            Effect::Attack,
            Effect::Sleep,
            Effect::Toxic,
            Effect::Instant,
        ];
        for w in 0..6 {
            for s in 0..5 {
                if !s2.wands[w].slots[s].revealed {
                    s2.wands[w].slots[s].effect = alt_pool[(w * 5 + s) % alt_pool.len()];
                }
            }
        }

        let r1 = choose_action(&s1, &belief, cfg).expect("playing state must return action");
        let r2 = choose_action(&s2, &belief, cfg).expect("playing state must return action");

        assert_eq!(
            r1.action, r2.action,
            "seed={seed}: solver peeked at hidden state! r1={r1:?} vs r2={r2:?}"
        );
        assert_eq!(r1.legal_count, r2.legal_count);
        assert!(
            (r1.value - r2.value).abs() < 1e-6,
            "seed={seed}: value diverged across hidden states: {} vs {}",
            r1.value,
            r2.value
        );

        // Also verify `sample_world` itself produces bit-for-bit identical worlds.
        let mut rng1 = MonkeyRng::new(42);
        let mut rng2 = MonkeyRng::new(42);
        assert_eq!(
            sample_world(&s1, &belief, &mut rng1),
            sample_world(&s2, &belief, &mut rng2),
            "seed={seed}: sample_world leaked hidden state!"
        );
    }
}

#[test]
fn tactical_melees_adjacent_shrimp_instead_of_blind_firing() {
    let mut state = blank_open_zone(0, Position::new(2, 2), 5, Door::new(Direction::East, 2));
    state.push_actor(Actor::animal(Animal::Shrimp, Position::new(3, 2)));
    let belief = WandBelief::new();

    let res = choose_action(&state, &belief, SolverConfig::default()).expect("legal action");
    assert_eq!(
        res.action,
        Action::Move(Direction::East),
        "should melee-kill adjacent 1-HP Shrimp instead of blind-firing, got {res:?}"
    );
}

#[test]
fn tactical_flips_even_parity_against_lizard_at_distance_two() {
    // Narrow horizontal corridor on row y = 2: Wizard at (1, 2), Lizard (2 HP) at (3, 2), Exit East (4, 2).
    // Wall off north/south of row 2 so Wizard must confront Lizard in 1-on-1 corridor!
    let mut state = blank_open_zone(0, Position::new(1, 2), 5, Door::new(Direction::East, 2));
    for x in 0..5 {
        state.h_walls[x * 6 + 2] = WallKind::Wall;
        state.h_walls[x * 6 + 3] = WallKind::Wall;
    }
    // Wall behind Wizard at (0, 2) | (1, 2) so West is also walled — pure 1-on-1 choice:
    // Move(East) into even-parity Lizard (loses 2 HP!) vs Cast(wand, East) to flip parity (loses <= 1 HP!).
    state.v_walls[5 + 2] = WallKind::Wall;
    state.push_actor(Actor::animal(Animal::Lizard, Position::new(3, 2)));
    // Make wand 0 a revealed non-damaging benign wand so parity flip is deterministic and clean!
    let benign = fill_wand(
        [
            Effect::Savings,
            Effect::Drain,
            Effect::HiddenTreasure,
            Effect::ThePillar,
            Effect::LostTreasure,
        ],
        [true; 5],
        1,
    );
    state.wands[0] = benign;
    for w in &mut state.wands[1..5] {
        w.charges = 0;
    }

    let belief = WandBelief::new();
    let res = choose_action(&state, &belief, SolverConfig::default()).expect("legal action");
    assert!(
        matches!(res.action, Action::Cast { wand: 0, direction: Direction::East }),
        "should burn 1 dud Charge to flip even parity on d=2 Lizard instead of walking into 2-HP melee, got {res:?}"
    );
}

#[test]
fn tactical_steps_through_zone_5_exit_for_immediate_victory() {
    let mut state = blank_open_zone(4, Position::new(4, 2), 4, Door::new(Direction::East, 2));
    state.push_actor(Actor::animal(Animal::Frog, Position::new(2, 2)));
    state.push_item(FloorItem {
        kind: Item::Chest,
        position: Position::new(0, 0),
    });
    let belief = WandBelief::new();

    let res = choose_action(&state, &belief, SolverConfig::default()).expect("legal action");
    assert_eq!(
        res.action,
        Action::Move(Direction::East),
        "should immediately step through Zone 5 Exit for Victory, got {res:?}"
    );
    assert!(res.value > 9_000.0, "expected Victory value, got {}", res.value);
}

#[test]
fn tactical_picks_up_potion_when_wounded_at_two_hp() {
    let mut state = blank_open_zone(1, Position::new(2, 2), 2, Door::new(Direction::West, 0));
    state.push_item(FloorItem {
        kind: Item::Potion,
        position: Position::new(3, 2),
    });
    // Zero charges so choice is clean movement.
    for w in &mut state.wands[..5] {
        w.charges = 0;
    }
    let belief = WandBelief::new();

    let res = choose_action(&state, &belief, SolverConfig::default()).expect("legal action");
    assert_eq!(
        res.action,
        Action::Move(Direction::East),
        "should step onto adjacent Potion at 2 HP, got {res:?}"
    );
}

#[test]
fn handles_modals_and_active_artifacts_cleanly() {
    let belief = WandBelief::new();
    let cfg = SolverConfig::default();

    // 1. Open Treasure Choice modal when wounded at 1 HP -> should choose option 0 (+2 HP)!
    let mut s_modal = blank_open_zone(2, Position::new(2, 2), 1, Door::new(Direction::East, 2));
    s_modal.artifacts.modal = [25, -1, -1, 0];
    let r_modal = choose_action(&s_modal, &belief, cfg).expect("modal choice");
    assert_eq!(r_modal.action, Action::ChooseModal(0));
    assert_eq!(r_modal.legal_count, 3);
    assert!(step(&mut s_modal, r_modal.action, &mut DiscardTrace));
    assert_eq!(s_modal.wizard().health, 3);

    // 2. Open 5-Gem Artifact Choice modal -> picks a legal choice 0 or 1 cleanly.
    let mut s_art = blank_open_zone(1, Position::new(2, 2), 5, Door::new(Direction::East, 2));
    s_art.artifacts.modal = [Artifact::TrashRod as i8, Artifact::LongHand as i8, -1, 0];
    s_art.artifacts.pending_offer = Some((Artifact::TrashRod, Artifact::LongHand));
    let r_art = choose_action(&s_art, &belief, cfg).expect("artifact modal choice");
    assert_eq!(
        r_art.action,
        Action::ChooseModal(1),
        "should prefer LongHand over TrashRod when 0 artifacts owned, got {r_art:?}"
    );
    assert!(step(&mut s_art, r_art.action, &mut DiscardTrace));
    assert_eq!(s_art.artifacts.owned_count, 1);

    // 3. Active LongHand with a locked Chest across the room -> steals locked Chest cleanly!
    let mut s_lh = blank_open_zone(1, Position::new(0, 0), 5, Door::new(Direction::South, 4));
    for w in &mut s_lh.wands[..5] {
        w.charges = 0;
    }
    s_lh.artifacts.owned[0] = OwnedArtifact {
        kind: Some(Artifact::LongHand),
        upgrades: [None; 4],
    };
    s_lh.artifacts.owned_count = 1;
    s_lh.artifacts.active[0] = 0;
    s_lh.artifacts.active_len = 1;
    let chest_pos = Position::new(4, 0);
    s_lh.locked_treasure = Some(chest_pos);
    s_lh.v_walls[4 * 5] = WallKind::Lock;
    s_lh.h_walls[4 * 6 + 1] = WallKind::Lock;
    s_lh.push_item(FloorItem {
        kind: Item::Chest,
        position: chest_pos,
    });
    let r_lh = choose_action(&s_lh, &belief, cfg).expect("longhand action");
    assert_eq!(
        r_lh.action,
        Action::UseArtifactTile(chest_pos),
        "should use LongHand to steal locked Chest, got {r_lh:?}"
    );
    assert!(step(&mut s_lh, r_lh.action, &mut DiscardTrace));
    assert_eq!(s_lh.score, 5);

    // 4. Active Haruspex, Mushrooms, Scarecrow all produce legal executable actions without panic.
    for (kind, setup) in [
        (Artifact::Haruspex, false),
        (Artifact::Mushrooms, true),
        (Artifact::Scarecrow, true),
    ] {
        let mut st = blank_open_zone(1, Position::new(2, 2), 4, Door::new(Direction::East, 2));
        st.artifacts.owned[0] = OwnedArtifact {
            kind: Some(kind),
            upgrades: [None; 4],
        };
        st.artifacts.owned_count = 1;
        st.artifacts.active[0] = 0;
        st.artifacts.active_len = 1;
        if setup {
            st.push_actor(Actor::animal(Animal::Frog, Position::new(3, 2)));
            st.push_actor(Actor::animal(Animal::Lizard, Position::new(3, 3)));
            st.push_actor(Actor::animal(Animal::Shrimp, Position::new(4, 2)));
        }
        let mut buf = [Action::Move(Direction::West); 64];
        let n = legal_actions(&st, &mut buf);
        assert!(n > 0);
        let res = choose_action(&st, &belief, cfg).expect("artifact state action");
        assert!(step(&mut st, res.action, &mut DiscardTrace));
    }

    // 5. Finished games return None cleanly.
    let mut done = blank_open_zone(4, Position::new(4, 2), 5, Door::new(Direction::East, 2));
    done.outcome = Outcome::Won;
    assert!(choose_action(&done, &belief, cfg).is_none());
}

#[test]
fn realistic_pomdp_200_game_benchmark_vs_random() {
    const NUM_GAMES: i32 = 200;
    const MAX_TURNS: usize = 250;

    // 1. Random baseline over 200 games.
    let mut rand_rng = MonkeyRng::new(2025);
    let mut rand_wins = 0usize;
    let mut rand_zone_sum = 0usize;
    let mut rand_score_sum = 0usize;
    let mut rand_turns_sum = 0usize;

    for seed in 1..=NUM_GAMES {
        let mut state = GameState::new(seed);
        let mut turns = 0usize;
        while state.outcome == Outcome::Playing && turns < MAX_TURNS {
            let mut buf = [Action::Move(Direction::West); 64];
            let n = legal_actions(&state, &mut buf);
            if n == 0 {
                break;
            }
            let act = buf[rand_rng.next_index(n)];
            assert!(step(&mut state, act, &mut DiscardTrace));
            turns += 1;
        }
        if state.outcome == Outcome::Won {
            rand_wins += 1;
        }
        rand_zone_sum += usize::from(state.zone) + 1;
        rand_score_sum += usize::from(state.score);
        rand_turns_sum += turns;
    }

    // 2. Belief-aware solver (`SolverConfig::default()`) over the EXACT SAME 200 seeds in strict POMDP mode.
    let cfg = SolverConfig::default();
    let mut solv_wins = 0usize;
    let mut solv_zone_sum = 0usize;
    let mut solv_score_sum = 0usize;
    let mut solv_turns_sum = 0usize;
    let mut loss_by_zone = [0usize; 5];
    let mut rev_at_end = 0usize;
    let t0 = Instant::now();

    for seed in 1..=NUM_GAMES {
        let mut state = GameState::new(seed);
        let mut belief = WandBelief::new();
        let mut turns = 0usize;

        while state.outcome == Outcome::Playing && turns < MAX_TURNS {
            let res = choose_action(&state, &belief, cfg).expect("legal action while playing");
            let pre = state;
            assert!(
                step(&mut state, res.action, &mut DiscardTrace),
                "solver returned illegal action {:?} on seed={seed} turn={turns}",
                res.action
            );
            belief.observe_step(&pre, res.action, &state);
            turns += 1;
        }
        if state.outcome == Outcome::Won {
            solv_wins += 1;
        } else {
            loss_by_zone[usize::from(state.zone.min(4))] += 1;
        }
        rev_at_end += state.wands[..5]
            .iter()
            .flat_map(|w| w.slots.iter())
            .filter(|s| s.revealed)
            .count();
        solv_zone_sum += usize::from(state.zone) + 1;
        solv_score_sum += usize::from(state.score);
        solv_turns_sum += turns;
    }
    let elapsed_ms = t0.elapsed().as_secs_f64() * 1000.0;

    let n = f64::from(NUM_GAMES);
    let rand_wr = 100.0 * (rand_wins as f64) / n;
    let rand_zone = (rand_zone_sum as f64) / n;
    let rand_score = (rand_score_sum as f64) / n;
    let rand_turns = (rand_turns_sum as f64) / n;

    let solv_wr = 100.0 * (solv_wins as f64) / n;
    let solv_zone = (solv_zone_sum as f64) / n;
    let solv_score = (solv_score_sum as f64) / n;
    let solv_turns = (solv_turns_sum as f64) / n;
    let ms_per_action = elapsed_ms / (solv_turns_sum.max(1) as f64);

    eprintln!(
        "\n=== 200-Game Realistic POMDP Benchmark (seeds 1..={NUM_GAMES}) ===\n\
         Random  : Win Rate = {rand_wr:5.1}% ({rand_wins:3}/{NUM_GAMES}) | Mean Zone = {rand_zone:.2} | Mean Score = {rand_score:5.2} | Mean Turns = {rand_turns:5.1}\n\
         Default : Win Rate = {solv_wr:5.1}% ({solv_wins:3}/{NUM_GAMES}) | Mean Zone = {solv_zone:.2} | Mean Score = {solv_score:5.2} | Mean Turns = {solv_turns:5.1} | {ms_per_action:.3} ms/action | LossZ={loss_by_zone:?} | MeanRev={:.1}/25\n",
        (rev_at_end as f64) / n,
    );

    assert!(
        solv_zone > rand_zone + 2.0,
        "solver mean zone {solv_zone:.2} should dramatically beat random {rand_zone:.2}"
    );
    assert!(
        solv_wr > rand_wr + 35.0,
        "solver win rate {solv_wr:.1}% should dramatically beat random {rand_wr:.1}%"
    );
    assert!(
        solv_score > rand_score + 2.5,
        "solver mean score {solv_score:.2} should dramatically beat random {rand_score:.2}"
    );
    assert!(
        ms_per_action < 15.0,
        "solver too slow: {ms_per_action:.3} ms/action (budget < 15 ms/action)"
    );
}

#[test]
#[ignore = "deep 200-game strong() preset benchmark (~2 min)"]
fn realistic_pomdp_200_game_benchmark_strong_preset() {
    const NUM_GAMES: i32 = 200;
    const MAX_TURNS: usize = 250;

    let cfg = SolverConfig::strong();
    let mut wins = 0usize;
    let mut zone_sum = 0usize;
    let mut score_sum = 0usize;
    let mut turns_sum = 0usize;
    let mut loss_by_zone = [0usize; 5];
    let t0 = Instant::now();

    for seed in 1..=NUM_GAMES {
        let mut state = GameState::new(seed);
        let mut belief = WandBelief::new();
        let mut turns = 0usize;
        while state.outcome == Outcome::Playing && turns < MAX_TURNS {
            let res = choose_action(&state, &belief, cfg).expect("legal action while playing");
            let pre = state;
            assert!(step(&mut state, res.action, &mut DiscardTrace));
            belief.observe_step(&pre, res.action, &state);
            turns += 1;
        }
        if state.outcome == Outcome::Won {
            wins += 1;
        } else {
            loss_by_zone[usize::from(state.zone.min(4))] += 1;
        }
        zone_sum += usize::from(state.zone) + 1;
        score_sum += usize::from(state.score);
        turns_sum += turns;
    }
    let elapsed_ms = t0.elapsed().as_secs_f64() * 1000.0;
    let n = f64::from(NUM_GAMES);
    let wr = 100.0 * (wins as f64) / n;
    let mz = (zone_sum as f64) / n;
    let ms = (score_sum as f64) / n;
    let mt = (turns_sum as f64) / n;
    let mpa = elapsed_ms / (turns_sum.max(1) as f64);

    eprintln!(
        "\n=== 200-Game Realistic POMDP Strong Preset (seeds 1..={NUM_GAMES}) ===\n\
         Strong  : Win Rate = {wr:5.1}% ({wins:3}/{NUM_GAMES}) | Mean Zone = {mz:.2} | Mean Score = {ms:5.2} | Mean Turns = {mt:5.1} | {mpa:.3} ms/action | LossZ={loss_by_zone:?}\n"
    );
    assert!(wr > 50.0, "strong preset win rate {wr:.1}% too low");
    assert!(mpa < 20.0, "strong preset too slow: {mpa:.3} ms/action");
}
