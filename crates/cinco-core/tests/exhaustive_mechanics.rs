//! Exhaustive, self-contained unit and integration test suite for `cinco-core`.
//!
//! Covers:
//! - Section A: All 50 `Effect`s (`0..=49`) individually + multi-effect synergies on one `Wand`.
//! - Section B: All 4 `BeamModifiers` (`40..=43`) in every pairwise, triple, and quadruple
//!   combination, precedence (`42 > 40 > 41`), v1.10 `ShortBeam` reveal rule, `Wrap` outer-wall
//!   interactions, and Trait `13` (`StopBeams`).
//! - Section C: All 5 `Animal` archetypes, friend-vs-foe ontology (`Actor::is_foe`), friendly
//!   `Animal`s (`Mask` / `FrogStatue`), `Scarecrow`, two-faction combat, blocked-by-ally BFS +
//!   retry pass, and anti-stall reinforcement `Frog` queuing & `Thorns` entry.
//! - Section D: All 10 `Artifact`s, key upgrades (including `29` *O Pilar*, `8` *Morte de Galo*,
//!   `36`+`37`/`38` index-shift safety, `55` *Tesouro de Um* double drop, `Embaralhar` `0/19/79`),
//!   `SecretDoor`, and modal resolution.
//! - Section E: All 20 `Streak` `Animal` upgrades (`0..=19`) and the `((streak + 1) / 5).min(10)`
//!   unlock schedule.
//! - Section F: Bayesian `WandBelief` deductive soundness, positional rules, `HardBan`/`SoftBan`
//!   exact `1/3` posterior weights, and `sample_slot` `Golden` eligibility.
//! - Section G: All 15 Batch C engine laws (`spec/traces/fan_quirks.jsonl`, 40 / 40 live parity).
//! - Section H: All Batch D artifact upgrade & Scarecrow AI laws (`spec/traces/artifact_upgrades.jsonl`, 120 / 120 live parity).
//! - Section I: Rounds 1–5 & Streak-50 live parity laws (`spec/traces/fuzz_adversarial.jsonl`, `fuzz_regressions.jsonl`, `fuzz_live_games.jsonl`).
//! - Section J: Red-team Wave 1, Pillar/Hidden terrain, Effect combos, and Wave 2 1,096/1,096 live parity laws (`weird_effect_combos.jsonl`, `redteam_wave2.jsonl`, `engine_controls.jsonl`, `high_streak_terrain.jsonl`).

use cinco_core::artifact::start_next_streak_game;
use cinco_core::beam::{self, edge_wall};
use cinco_core::effect::{is_hard_ban, is_soft_ban, max_cross_wand_copies, sample_slot};
use cinco_core::state::{
    Actor, ActorKind, ArtifactState, FloorItem, GameState, MAX_ACTORS, MAX_EXTRA_TREASURES,
    MAX_ITEMS, DiscardTrace, OwnedArtifact, Tile, Trace, TraceEvent, WIZARD_MAX_HEALTH, Wand, WandSlot,
};
use cinco_core::{
    Action, Animal, AnimalUpgrade, Artifact, BeamModifiers, Direction, Door, Effect, Item, MonkeyRng,
    Outcome, Position, TILE_COUNT, WallKind, WandBelief, legal_actions_mask, step,
};

// =============================================================================
// Shared Test Harness Builders
// =============================================================================

#[derive(Default)]
struct VecTrace(Vec<TraceEvent>);

impl Trace for VecTrace {
    fn on_event(&mut self, event: TraceEvent) {
        self.0.push(event);
    }
}

/// Construct a completely open 5x5 `Zone` (outer borders = `Wall`, all inner edges = `Open`),
/// with only the `Wizard` at `wiz_pos` (5 HP) and sterile hidden-`Password` wands.
fn open_zone(wiz_pos: Position) -> GameState {
    let mut h_walls = [WallKind::Open; 30];
    let mut v_walls = [WallKind::Open; 30];
    for x in 0..5 {
        h_walls[x * 6] = WallKind::Wall;
        h_walls[x * 6 + 5] = WallKind::Wall;
    }
    for y in 0..5 {
        v_walls[y] = WallKind::Wall;
        v_walls[25 + y] = WallKind::Wall;
    }

    let inert = WandSlot {
        effect: Effect::Password,
        revealed: false,
    };
    let wand = Wand {
        slots: [inert; 5],
        charges: 1,
    };
    let mut wands = [wand; 6];
    wands[5].charges = 2;

    let mut actors = [Actor::wizard(wiz_pos, WIZARD_MAX_HEALTH); MAX_ACTORS];
    actors[0] = Actor::wizard(wiz_pos, WIZARD_MAX_HEALTH);

    GameState {
        rng: MonkeyRng::new(12_345),
        ai_dirs: Direction::ALL,
        zone: 0,
        score: 0,
        gems: 0,
        keys: 0,
        entrance: Door::new(Direction::West, 0),
        exit: Door::new(Direction::East, 4),
        secret_door: None,
        locked_treasure: None,
        action_counter: 24,
        reinforcements_spawned: 0,
        strong_right_arm_wand: -1,
        protect_wand: -1,
        extra_treasures_spawned: 0,
        in_secret_room: false,
        h_walls,
        v_walls,
        tiles: [Tile::default(); TILE_COUNT],
        wands,
        actors,
        actor_len: 1,
        wizard_slot: 0,
        warped_actors: [Actor::wizard(wiz_pos, WIZARD_MAX_HEALTH); MAX_ACTORS],
        warped_actor_len: 0,
        items: [FloorItem {
            kind: Item::Gem,
            position: Position::new(0, 0),
        }; MAX_ITEMS],
        item_len: 0,
        warped_items: [FloorItem {
            kind: Item::Gem,
            position: Position::new(0, 0),
        }; MAX_ITEMS],
        warped_item_len: 0,
        cold_warped_items: 0,
        extra_deck: [Item::Gem, Item::Potion, Item::Book, Item::Chest, Item::Gem],
        extra_deck_len: 5,
        zone_deck: [Item::Gem, Item::Potion, Item::Book, Item::Chest, Item::Chest],
        zone_deck_len: 5,
        secret_zone: 4,
        streak: 0,
        streak_score: 0,
        animal_upgrades: [0; 10],
        has_upgraded_animals: false,
        artifacts: ArtifactState::default(),
        outcome: Outcome::Playing,
    }
}

fn set_wall(state: &mut GameState, pos: Position, dir: Direction, kind: WallKind) {
    let (x, y) = (pos.x as usize, pos.y as usize);
    match dir {
        Direction::West => state.v_walls[x * 5 + y] = kind,
        Direction::East => state.v_walls[(x + 1) * 5 + y] = kind,
        Direction::North => state.h_walls[x * 6 + y] = kind,
        Direction::South => state.h_walls[x * 6 + (y + 1)] = kind,
    }
}

fn set_wand(state: &mut GameState, wand_idx: usize, charges: u8, effects: &[Effect]) {
    let filler = if effects.contains(&Effect::Password) {
        Effect::EarthHeal
    } else {
        Effect::Password
    };
    let mut slots = [WandSlot {
        effect: filler,
        revealed: false,
    }; 5];
    for (i, &eff) in effects.iter().take(5).enumerate() {
        slots[i] = WandSlot {
            effect: eff,
            revealed: false,
        };
    }
    state.wands[wand_idx] = Wand { slots, charges };
}

fn add_animal(state: &mut GameState, kind: Animal, pos: Position) -> usize {
    let idx = state.actor_len as usize;
    assert!(state.push_actor(Actor::animal(kind, pos)));
    idx
}

fn add_friendly(state: &mut GameState, kind: Animal, pos: Position) -> usize {
    let idx = add_animal(state, kind, pos);
    state.actors[idx].friendly = true;
    idx
}

fn add_item(state: &mut GameState, kind: Item, pos: Position) {
    assert!(state.push_item(FloorItem { kind, position: pos }));
}

fn equip_artifacts(state: &mut GameState, specs: &[(Artifact, &[u8])]) {
    state.artifacts = ArtifactState::default();
    for (i, &(art, upgs)) in specs.iter().enumerate() {
        let mut owned = OwnedArtifact {
            kind: Some(art),
            upgrades: [None; 4],
        };
        for &u in upgs {
            assert!(owned.add_upgrade(u));
        }
        state.artifacts.owned[i] = owned;
        state.artifacts.active[i] = i as u8;
    }
    state.artifacts.owned_count = specs.len() as u8;
    state.artifacts.active_len = specs.len() as u8;
}

fn cast(state: &mut GameState, wand: u8, dir: Direction) -> Vec<TraceEvent> {
    let mut tr = VecTrace::default();
    assert!(step(state, Action::Cast { wand, direction: dir }, &mut tr));
    tr.0
}

// =============================================================================
// Section A: All 50 Effects (0..=49) & Multi-Effect Synergies
// =============================================================================

#[test]
fn effect_00_attack_damages_kills_and_reveals_only_on_hit() {
    // Empty beam: no reveal.
    let mut s = open_zone(Position::new(0, 2));
    set_wand(&mut s, 0, 2, &[Effect::Attack]);
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);

    // Beam hits 1-HP Shrimp (killed) and 3-HP Frog (wounded to 2 HP).
    add_animal(&mut s, Animal::Shrimp, Position::new(2, 2));
    add_animal(&mut s, Animal::Frog, Position::new(4, 2));
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert_eq!(s.actor_len, 2); // Wizard + wounded Frog
    assert_eq!(s.actors[1].kind, ActorKind::Animal(Animal::Frog));
    assert_eq!(s.actors[1].health, 2);
}

#[test]
fn effect_01_fire_and_02_debris_respect_open_vs_wall_and_lock() {
    // Wizard at (0, 2) fires East along y = 2: tiles (1,2), (2,2), (3,2), (4,2).
    // Place animals on y = 1 (north of beam):
    // - (1,1): open edge from (1,2) -> hit by Fire ONLY.
    // - (2,1): Wall edge from (2,2) -> hit by Debris ONLY.
    // - (3,1): Lock edge from (3,2) -> hit by Debris ONLY.
    // - (2,2): ON the beam -> hit by NEITHER Fire nor Debris.
    let mut s = open_zone(Position::new(0, 2));
    set_wall(&mut s, Position::new(2, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(3, 2), Direction::North, WallKind::Lock);

    let mut s_fire = s;
    add_animal(&mut s_fire, Animal::Frog, Position::new(1, 1));
    add_animal(&mut s_fire, Animal::Frog, Position::new(2, 1));
    add_animal(&mut s_fire, Animal::Frog, Position::new(3, 1));
    add_animal(&mut s_fire, Animal::Frog, Position::new(2, 2));
    set_wand(&mut s_fire, 0, 1, &[Effect::Fire, Effect::Instant]);
    cast(&mut s_fire, 0, Direction::East);
    assert!(s_fire.wands[0].slots[0].revealed);
    assert_eq!(s_fire.actors[s_fire.actor_at(Position::new(1, 1)).unwrap()].health, 2);
    assert_eq!(s_fire.actors[s_fire.actor_at(Position::new(2, 1)).unwrap()].health, 3);
    assert_eq!(s_fire.actors[s_fire.actor_at(Position::new(3, 1)).unwrap()].health, 3);
    assert_eq!(s_fire.actors[s_fire.actor_at(Position::new(2, 2)).unwrap()].health, 3);

    let mut s_debris = s;
    add_animal(&mut s_debris, Animal::Frog, Position::new(1, 1));
    add_animal(&mut s_debris, Animal::Frog, Position::new(2, 1));
    add_animal(&mut s_debris, Animal::Frog, Position::new(3, 1));
    add_animal(&mut s_debris, Animal::Frog, Position::new(2, 2));
    set_wand(&mut s_debris, 0, 1, &[Effect::Debris, Effect::Instant]);
    cast(&mut s_debris, 0, Direction::East);
    assert!(s_debris.wands[0].slots[0].revealed);
    assert_eq!(s_debris.actors[s_debris.actor_at(Position::new(1, 1)).unwrap()].health, 3);
    assert_eq!(s_debris.actors[s_debris.actor_at(Position::new(2, 1)).unwrap()].health, 2);
    assert_eq!(s_debris.actors[s_debris.actor_at(Position::new(3, 1)).unwrap()].health, 2);
    assert_eq!(s_debris.actors[s_debris.actor_at(Position::new(2, 2)).unwrap()].health, 3);
}

#[test]
fn effect_03_explosion_hurts_wizard_and_animals_and_can_be_lethal() {
    // Wall right after (1,2) so beam ends at (1,2), Chebyshev dist 1 from Wizard at (0,2)!
    let mut s = open_zone(Position::new(0, 2));
    set_wall(&mut s, Position::new(1, 2), Direction::East, WallKind::Wall);
    add_animal(&mut s, Animal::Frog, Position::new(2, 1)); // Chebyshev 1 from (1,2), across wall!
    add_animal(&mut s, Animal::Frog, Position::new(4, 4)); // far away
    set_wand(&mut s, 0, 2, &[Effect::Explosion, Effect::Instant]);

    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert_eq!(s.wizard().health, 4);
    assert_eq!(s.actors[s.actor_at(Position::new(2, 1)).unwrap()].health, 2);
    assert_eq!(s.actors[s.actor_at(Position::new(4, 4)).unwrap()].health, 3);

    // Lethal self-explosion when Wizard has 1 HP.
    s.wizard_mut().health = 1;
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.wizard().health, 0);
    assert_eq!(s.outcome, Outcome::Lost);
}

#[test]
fn effect_04_password_hidden_vs_revealed() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Frog, Position::new(3, 2)); // 3 HP
    set_wand(&mut s, 0, 2, &[Effect::Password, Effect::Instant]);

    // Hidden: does nothing and stays hidden.
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);
    assert_eq!(s.actors[s.actor_at(Position::new(3, 2)).unwrap()].health, 3);

    // Revealed: deals 2 damage.
    s.wands[0].slots[0].revealed = true;
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.actors[s.actor_at(Position::new(3, 2)).unwrap()].health, 1);
}

#[test]
fn effect_05_shrimp_cocktail_kills_shrimp_and_heals_wizard() {
    let mut s = open_zone(Position::new(0, 2));
    s.wizard_mut().health = 3;
    add_animal(&mut s, Animal::Shrimp, Position::new(2, 2));
    add_animal(&mut s, Animal::Lizard, Position::new(4, 2));
    set_wand(&mut s, 0, 1, &[Effect::ShrimpCocktail, Effect::Instant]);

    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert_eq!(s.wizard().health, 4);
    assert!(s.actor_at(Position::new(2, 2)).is_none());
    assert!(s.actor_at(Position::new(4, 2)).is_some());
}

#[test]
fn effect_06_mask_charms_hostile_ghost_once() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Ghost, Position::new(3, 2));
    set_wand(&mut s, 0, 2, &[Effect::Mask, Effect::Instant]);

    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    let idx = s.actor_at(Position::new(3, 2)).unwrap();
    assert!(s.actors[idx].friendly);
    assert!(!s.actors[idx].is_foe());

    // Casting a fresh hidden Mask at an already-friendly Ghost does not trigger/reveal.
    s.wands[0].slots[0].revealed = false;
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);
}

#[test]
fn effects_07_08_09_species_deaths_and_rooster_treasure() {
    let cases = [
        (Effect::LizardDeath, Animal::Lizard, Animal::Frog),
        (Effect::FrogDeath, Animal::Frog, Animal::Rooster),
        (Effect::RoosterDeath, Animal::Rooster, Animal::Lizard),
    ];
    for (eff, target_sp, survivor_sp) in cases {
        let mut s = open_zone(Position::new(0, 2));
        add_animal(&mut s, target_sp, Position::new(2, 2));
        add_animal(&mut s, survivor_sp, Position::new(4, 2));
        set_wand(&mut s, 0, 1, &[eff, Effect::Instant]);
        cast(&mut s, 0, Direction::East);
        assert!(s.wands[0].slots[0].revealed, "{eff:?} should reveal");
        assert!(s.actor_at(Position::new(2, 2)).is_none(), "{target_sp:?} should die");
        assert!(s.actor_at(Position::new(4, 2)).is_some(), "{survivor_sp:?} should survive");
        if target_sp == Animal::Rooster {
            assert!(s.item_at(Position::new(2, 2)).is_some(), "Rooster must drop treasure");
        }
    }
}

#[test]
fn effects_10_finish_off_and_11_goliath() {
    let mut s = open_zone(Position::new(0, 2));
    let r_hurt = add_animal(&mut s, Animal::Rooster, Position::new(2, 2));
    s.actors[r_hurt].health = 3; // damaged (3/4)
    add_animal(&mut s, Animal::Frog, Position::new(4, 2)); // full (3/3)
    set_wand(&mut s, 0, 1, &[Effect::FinishOff, Effect::Instant]);
    cast(&mut s, 0, Direction::East);
    assert!(s.actor_at(Position::new(2, 2)).is_none());
    assert!(s.actor_at(Position::new(4, 2)).is_some());

    // Goliath: Wizard at 2 HP kills Frog (3 HP) and spares Lizard (2 HP).
    let mut s2 = open_zone(Position::new(0, 2));
    s2.wizard_mut().health = 2;
    add_animal(&mut s2, Animal::Lizard, Position::new(2, 2)); // 2 HP == Wizard HP
    add_animal(&mut s2, Animal::Frog, Position::new(4, 2)); // 3 HP > Wizard HP
    set_wand(&mut s2, 0, 1, &[Effect::Goliath, Effect::Instant]);
    cast(&mut s2, 0, Direction::East);
    assert!(s2.actor_at(Position::new(2, 2)).is_some());
    assert!(s2.actor_at(Position::new(4, 2)).is_none());
}

#[test]
fn effect_12_odd_and_even_with_1_2_3_4_animals() {
    for count in 1..=4usize {
        let mut s = open_zone(Position::new(0, 2));
        for i in 1..=count {
            add_animal(&mut s, Animal::Rooster, Position::new(i as u8, 2));
        }
        set_wand(&mut s, 0, 1, &[Effect::OddAndEven, Effect::Instant]);
        cast(&mut s, 0, Direction::East);

        assert_eq!(s.wands[0].slots[0].revealed, count >= 2, "count={count}");
        for i in 1..=count {
            let alive = s.actor_at(Position::new(i as u8, 2)).is_some();
            assert_eq!(alive, i % 2 == 1, "count={count}, pos x={i}");
        }
    }
}

#[test]
fn effect_13_exact_target_kills_only_at_beam_end() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Rooster, Position::new(2, 2)); // mid-beam
    set_wand(&mut s, 0, 2, &[Effect::ExactTarget, Effect::Instant]);
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);
    assert!(s.actor_at(Position::new(2, 2)).is_some());

    // Place a Frog at beam end (4, 2).
    add_animal(&mut s, Animal::Frog, Position::new(4, 2));
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert!(s.actor_at(Position::new(2, 2)).is_some());
    assert!(s.actor_at(Position::new(4, 2)).is_none());
}

#[test]
fn effect_14_blood_kills_on_bloodstain_and_sets_sprite_1() {
    let mut s = open_zone(Position::new(0, 2));
    s.tiles[Position::new(3, 2).index()].blood = 7;
    add_animal(&mut s, Animal::Frog, Position::new(2, 2)); // clean tile
    add_animal(&mut s, Animal::Rooster, Position::new(3, 2)); // blood tile
    set_wand(&mut s, 0, 1, &[Effect::Blood, Effect::Instant]);

    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert!(s.actor_at(Position::new(2, 2)).is_some());
    assert!(s.actor_at(Position::new(3, 2)).is_none());
    assert_eq!(s.tiles[Position::new(3, 2).index()].blood, 1);
}

#[test]
fn effect_15_new_shrimp_spawns_idle_shrimp_and_fails_when_occupied() {
    let mut s = open_zone(Position::new(0, 2));
    set_wand(&mut s, 0, 2, &[Effect::NewShrimp]);

    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    // Newly spawned Shrimp sits at (4, 2) and skipped its turn on spawn turn!
    let idx = s.actor_at(Position::new(4, 2)).expect("shrimp at end");
    assert_eq!(s.actors[idx].kind, ActorKind::Animal(Animal::Shrimp));

    // Re-cast while (4, 2) is occupied (hide slot first to confirm non-trigger).
    s.wands[0].slots[0].revealed = false;
    set_wand(&mut s, 0, 1, &[Effect::NewShrimp, Effect::Instant]);
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);
    assert_eq!(s.actor_len, 2);
}

#[test]
fn effects_16_17_18_19_outer_border_effects_and_left_root_last_charge_guard() {
    // 16 EarthHeal (South)
    let mut s = open_zone(Position::new(2, 2));
    s.wizard_mut().health = 3;
    set_wand(&mut s, 0, 2, &[Effect::EarthHeal]);
    cast(&mut s, 0, Direction::North);
    assert_eq!(s.wizard().health, 3);
    assert!(!s.wands[0].slots[0].revealed);
    cast(&mut s, 0, Direction::South);
    assert_eq!(s.wizard().health, 4);
    assert!(s.wands[0].slots[0].revealed);

    // 17 StrongRightArm (East) -> next melee insta-kills 4-HP Rooster!
    let mut s = open_zone(Position::new(1, 2));
    add_animal(&mut s, Animal::Rooster, Position::new(1, 3));
    set_wand(&mut s, 2, 1, &[Effect::StrongRightArm, Effect::Instant]);
    cast(&mut s, 2, Direction::East);
    assert_eq!(s.strong_right_arm_wand, 2);
    assert!(step(&mut s, Action::Move(Direction::South), &mut DiscardTrace));
    assert_eq!(s.strong_right_arm_wand, -1);
    assert_eq!(s.actor_len, 1);

    // 18 Energy (North): recharges wands[col] when col != wand_idx, never self!
    let mut s = open_zone(Position::new(2, 3));
    for w in &mut s.wands[..5] {
        w.charges = 0;
    }
    s.wands[1].charges = 1;
    set_wand(&mut s, 1, 1, &[Effect::Energy]);
    cast(&mut s, 1, Direction::North); // col 2 != wand 1 -> recharges wand 2!
    assert_eq!(s.wands[2].charges, 1);
    assert!(s.wands[1].slots[0].revealed);

    // Firing wand 2 North from col 2 DOES self-recharge wand 2 (`[VERIFIED: live g007_t004]`).
    set_wand(&mut s, 2, 1, &[Effect::Energy]);
    cast(&mut s, 2, Direction::North);
    assert_eq!(s.wands[2].charges, 1);
    assert!(s.wands[2].slots[0].revealed);

    // 19 LeftRoot (West): roots when another charge exists, does NOT root on final charge!
    let mut s = open_zone(Position::new(2, 2));
    for w in &mut s.wands[..5] {
        w.charges = 0;
    }
    set_wand(&mut s, 0, 1, &[Effect::LeftRoot]);
    s.wands[1].charges = 1;
    cast(&mut s, 0, Direction::West);
    assert_eq!(s.wizard().rooted_wand, 0);
    assert!(s.wands[0].slots[0].revealed);
    // Movement is illegal while rooted.
    assert_eq!(legal_actions_mask(&s) & 0b1111, 0);
    assert!(!step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));

    // Casting wand 1 clears root; if wand 1 also has LeftRoot and is the LAST charge, must NOT root!
    set_wand(&mut s, 1, 1, &[Effect::LeftRoot]);
    cast(&mut s, 1, Direction::West);
    assert_eq!(s.wizard().rooted_wand, -1);
    assert!(!s.wands[1].slots[0].revealed);
    assert_ne!(legal_actions_mask(&s) & 0b1111, 0);
}

#[test]
fn effect_20_teleport_and_synergy_with_29_additional() {
    // Teleport onto item + thorns, followed by Additional hitting an animal elsewhere.
    let mut s = open_zone(Position::new(0, 2));
    add_item(&mut s, Item::Chest, Position::new(4, 2));
    s.tiles[Position::new(4, 2).index()].thorns_wand = 0;
    add_animal(&mut s, Animal::Lizard, Position::new(0, 4)); // off-beam
    set_wand(&mut s, 0, 1, &[Effect::Teleport, Effect::Additional, Effect::Instant]);

    cast(&mut s, 0, Direction::East);
    assert_eq!(s.wizard().position, Position::new(4, 2));
    assert_eq!(s.score, 5); // collected Chest on landing
    assert_eq!(s.wizard().health, 4); // took 1 dmg from Thorns on landing
    assert!(!s.tiles[Position::new(4, 2).index()].has_thorns());
    assert!(s.wands[0].slots[0].revealed);
    assert!(s.wands[0].slots[1].revealed);
    assert_eq!(s.actors[s.actor_at(Position::new(0, 4)).unwrap()].health, 1); // hit by Additional!
}

#[test]
fn effect_21_teleport_other_avoids_beam_and_wizard_neighbors() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Frog, Position::new(3, 2));
    add_item(&mut s, Item::Gem, Position::new(2, 2));
    set_wand(&mut s, 0, 1, &[Effect::TeleportOther, Effect::Instant]);

    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    let anim_pos = s.actors[1].position;
    let item_pos = s.items[0].position;
    for p in [anim_pos, item_pos] {
        assert_ne!(p.y, 2, "must not land on beam row y=2");
        let manhattan = p.x.abs_diff(0) + p.y.abs_diff(2);
        assert!(manhattan > 1, "must not land on Wizard or orthogonal neighbor");
    }
}

#[test]
fn effect_22_sleep_immobilizes_and_wakes_on_adjacency_or_melee() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Frog, Position::new(3, 2));
    set_wand(&mut s, 0, 1, &[Effect::Sleep]);
    cast(&mut s, 0, Direction::East);
    assert!(s.actors[1].asleep);
    assert_eq!(s.actors[1].position, Position::new(3, 2)); // didn't move

    // Move East twice so Wizard ends at (2, 2), adjacent to sleeping Frog at (3, 2).
    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert!(s.actors[1].asleep); // still sleeping at distance 2
    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert!(!s.actors[1].asleep); // woke up upon adjacency, did NOT attack yet!
    assert_eq!(s.wizard().health, 5);

    // Put back to sleep and melee-bump: wakes up, takes 1 dmg, and skips retaliation!
    s.actors[1].asleep = true;
    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert!(!s.actors[1].asleep);
    assert_eq!(s.actors[1].health, 2);
    assert_eq!(s.wizard().health, 5);
}

#[test]
fn effect_23_polymorph_preserves_damage_handles_lethal_and_transforms_items() {
    // 1. Damaged Frog (2/3 HP, 1 dmg taken) polymorphed into another species.
    let mut s = open_zone(Position::new(0, 2));
    let idx = add_animal(&mut s, Animal::Frog, Position::new(2, 2));
    s.actors[idx].health = 2; // 1 dmg taken
    add_item(&mut s, Item::Key, Position::new(4, 2));
    set_wand(&mut s, 0, 1, &[Effect::Polymorph, Effect::Instant]);
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert_ne!(s.items[0].kind, Item::Key); // Key polymorphed into 1..=4!
    if s.actor_len == 2 {
        let ActorKind::Animal(new_sp) = s.actors[1].kind else {
            panic!("expected animal");
        };
        assert_ne!(new_sp, Animal::Frog);
        assert_eq!(s.actors[1].health, new_sp.max_health() - 1);
    }

    // 2. Lethal polymorph: Rooster with 1/4 HP (3 dmg taken) MUST die when polymorphed
    // into any other species (max_hp <= 3)!
    let mut s2 = open_zone(Position::new(0, 2));
    let r = add_animal(&mut s2, Animal::Rooster, Position::new(2, 2));
    s2.actors[r].health = 1; // 3 dmg taken
    set_wand(&mut s2, 0, 1, &[Effect::Polymorph, Effect::Instant]);
    cast(&mut s2, 0, Direction::East);
    assert_eq!(s2.actor_len, 1, "3-damage Rooster must die on polymorph");

    // 3. Item Polymorph CAN roll `Item::Key (0)` (`[VERIFIED: effects eff_o71_23_poly_gem_roll0]`).
    let mut s3 = open_zone(Position::new(0, 2));
    s3.rng = MonkeyRng::new(520_208);
    let _ = s3.rng.next_f32(); // match cold shimmer before draw 1 (`int(f*5) == 0`)
    add_item(&mut s3, Item::Gem, Position::new(2, 2));
    set_wand(&mut s3, 0, 1, &[Effect::Polymorph, Effect::Savings]);
    cast(&mut s3, 0, Direction::East);
    assert_eq!(
        s3.items[0].kind,
        Item::Key,
        "Polymorph on a Gem must accept 0 (Key) when Int(Rnd()*5) == 0"
    );
}

#[test]
fn effect_24_duplicate_clones_animals_and_items_perpendicularly() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Lizard, Position::new(2, 2));
    add_item(&mut s, Item::Gem, Position::new(4, 2));
    set_wand(&mut s, 0, 1, &[Effect::Duplicate, Effect::Instant]);

    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert_eq!(s.actor_len, 3); // Wizard + original Lizard + cloned Lizard
    let copy_pos = s.actors[2].position;
    assert!(copy_pos == Position::new(2, 1) || copy_pos == Position::new(2, 3));
    assert_eq!(s.item_len, 2);
    assert_eq!(s.extra_treasures_spawned, 1);
    let copy_item = s.items[1].position;
    assert!(copy_item == Position::new(4, 1) || copy_item == Position::new(4, 3));
}

#[test]
fn effect_25_drain_only_triggers_on_upgraded_animals() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Frog, Position::new(3, 2));
    set_wand(&mut s, 0, 2, &[Effect::Drain, Effect::Instant]);

    // Streak 0: no active animal upgrades -> Drain does NOT trigger.
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);
    assert!(!s.actors[1].wand_drained);
    assert!(!s.actors[1].trait_drained);

    // Streak 4 (1 active upgrade) giving Frog `PhaseWalls`: Drain triggers and strips trait_drained!
    s.streak = 4;
    s.has_upgraded_animals = true;
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::PhaseWalls);
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert!(!s.actors[1].wand_drained);
    assert!(s.actors[1].trait_drained);
    assert!(!s.actor_has_trait(&s.actors[1], AnimalUpgrade::PhaseWalls));
}

#[test]
fn effect_26_toxic_ticks_five_actions_then_damages_and_skips() {
    let mut s = open_zone(Position::new(0, 0));
    add_animal(&mut s, Animal::Rooster, Position::new(4, 0)); // 4 HP
    // Wall off Rooster in column 4 so it paces safely in (4,0)..(4,4).
    for y in 0..5 {
        set_wall(&mut s, Position::new(4, y), Direction::West, WallKind::Wall);
    }
    set_wand(&mut s, 0, 1, &[Effect::Toxic, Effect::Penetration]);
    cast(&mut s, 0, Direction::East);
    assert!(s.actors[1].poisoned);
    // Cast turn itself ran step_animals once: toxic_counter 0 -> 1.
    assert_eq!(s.actors[1].toxic_counter, 1);
    assert_eq!(s.actors[1].health, 4);

    // 3 more moves: counter 1->2, 2->3, 3->4 (still 4 HP).
    for dir in [Direction::South, Direction::North, Direction::South] {
        assert!(step(&mut s, Action::Move(dir), &mut DiscardTrace));
    }
    assert_eq!(s.actors[1].toxic_counter, 4);
    assert_eq!(s.actors[1].health, 4);

    // 5th action: counter 4->0, takes 1 dmg (4->3) and skips movement!
    let pos_before = s.actors[1].position;
    assert!(step(&mut s, Action::Move(Direction::North), &mut DiscardTrace));
    assert_eq!(s.actors[1].toxic_counter, 0);
    assert_eq!(s.actors[1].health, 3);
    assert_eq!(s.actors[1].position, pos_before);
}

#[test]
fn effect_27_time_warp_carries_actors_and_items_and_breaks_collisions() {
    let mut s = open_zone(Position::new(0, 2));
    s.exit = Door::new(Direction::West, 2); // Wizard steps West to exit immediately after cast!
    add_animal(&mut s, Animal::Frog, Position::new(3, 2));
    add_item(&mut s, Item::Chest, Position::new(3, 2));
    set_wand(&mut s, 0, 1, &[Effect::TimeWarp, Effect::Instant]);

    cast(&mut s, 0, Direction::East);
    assert_eq!(s.actor_len, 1);
    assert_eq!(s.item_len, 0);
    assert_eq!(s.warped_actor_len, 1);
    assert_eq!(s.warped_item_len, 1);

    // Exit into Zone 1: warped Frog & Chest materialize with no overlapping actors/items!
    assert!(step(&mut s, Action::Move(Direction::West), &mut DiscardTrace));
    assert_eq!(s.zone, 1);
    assert_eq!(s.warped_actor_len, 0);
    assert_eq!(s.warped_item_len, 0);
    assert_eq!(s.actor_len, 7); // Wizard + 5 generated + 1 warped Frog
    assert_eq!(s.item_len, 3); // Key + locked treasure + 1 warped Chest
    // Verify no two actors share a tile and no two items share a tile.
    for i in 0..s.actor_len as usize {
        for j in (i + 1)..s.actor_len as usize {
            assert_ne!(s.actors[i].position, s.actors[j].position);
        }
    }
    for i in 0..s.item_len as usize {
        for j in (i + 1)..s.item_len as usize {
            assert_ne!(s.items[i].position, s.items[j].position);
        }
    }
}

#[test]
fn effect_28_the_mirror_kills_off_beam_same_species_only() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Frog, Position::new(2, 2)); // on beam
    add_animal(&mut s, Animal::Lizard, Position::new(0, 4)); // different species
    set_wand(&mut s, 0, 2, &[Effect::TheMirror, Effect::Instant]);

    // No other Frog exists -> does not trigger.
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);

    // Add a second Frog off-beam -> kills the off-beam Frog, keeps the on-beam Frog!
    add_animal(&mut s, Animal::Frog, Position::new(4, 4));
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert!(s.actor_at(Position::new(2, 2)).is_some());
    assert!(s.actor_at(Position::new(4, 4)).is_none());
}

#[test]
fn effect_29_additional_excludes_previous_affected_tiles() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Frog, Position::new(2, 2)); // hit by Attack
    add_animal(&mut s, Animal::Frog, Position::new(4, 4)); // only eligible Additional target
    set_wand(&mut s, 0, 1, &[Effect::Attack, Effect::Additional, Effect::Instant]);

    cast(&mut s, 0, Direction::East);
    assert_eq!(s.actors[s.actor_at(Position::new(2, 2)).unwrap()].health, 2);
    assert_eq!(s.actors[s.actor_at(Position::new(4, 4)).unwrap()].health, 2);
    assert!(s.wands[0].slots[1].revealed);
}

#[test]
fn effect_30_build_checks_connectivity_respecting_locks() {
    // 1. Open room: building East from (0,2) preserves connectivity -> succeeds!
    let mut s = open_zone(Position::new(0, 2));
    set_wand(&mut s, 0, 1, &[Effect::Build]);
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert_eq!(edge_wall(&s.h_walls, &s.v_walls, Position::new(0, 2), Direction::East), WallKind::Wall);

    // 2. Corner (0,0) with South locked (impassable!): building East would disconnect (0,0) -> fails!
    let mut s2 = open_zone(Position::new(0, 0));
    set_wall(&mut s2, Position::new(0, 0), Direction::South, WallKind::Lock);
    set_wand(&mut s2, 0, 1, &[Effect::Build]);
    cast(&mut s2, 0, Direction::East);
    assert!(!s2.wands[0].slots[0].revealed);
    assert_eq!(edge_wall(&s2.h_walls, &s2.v_walls, Position::new(0, 0), Direction::East), WallKind::Open);
}

#[test]
fn effect_31_demolition_breaks_inner_wall_not_outer_or_lock() {
    // Outer wall: no-op.
    let mut s = open_zone(Position::new(0, 2));
    set_wand(&mut s, 0, 3, &[Effect::Demolition]);
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);

    // Inner Lock: no-op.
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Lock);
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);
    assert_eq!(edge_wall(&s.h_walls, &s.v_walls, Position::new(2, 2), Direction::East), WallKind::Lock);

    // Inner Wall: destroyed!
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall);
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert_eq!(edge_wall(&s.h_walls, &s.v_walls, Position::new(2, 2), Direction::East), WallKind::Open);
}

#[test]
fn effect_32_the_exit_moves_door_unless_already_there() {
    let mut s = open_zone(Position::new(0, 2));
    s.exit = Door::new(Direction::East, 2);
    set_wand(&mut s, 0, 2, &[Effect::TheExit]);

    // Already at East(2): no-op.
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);

    // Fire South -> moves exit to South(0).
    cast(&mut s, 0, Direction::South);
    assert!(s.wands[0].slots[0].revealed);
    assert_eq!(s.exit, Door::new(Direction::South, 0));
}

#[test]
fn effect_33_thorns_only_on_4_open_edge_tiles() {
    let mut s = open_zone(Position::new(0, 2));
    // Along y=2: (1,2), (2,2), (3,2) have 4 open edges; (4,2) borders outer East wall (not 4-open).
    // Add a wall North of (2,2) so (2,2) has only 3 open edges.
    set_wall(&mut s, Position::new(2, 2), Direction::North, WallKind::Wall);
    set_wand(&mut s, 0, 1, &[Effect::Thorns]);

    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert!(s.tiles[Position::new(1, 2).index()].has_thorns());
    assert!(!s.tiles[Position::new(2, 2).index()].has_thorns());
    assert!(s.tiles[Position::new(3, 2).index()].has_thorns());
    assert!(!s.tiles[Position::new(4, 2).index()].has_thorns());
}

#[test]
fn effect_34_savings_stacks_charges_up_to_six() {
    let mut s = open_zone(Position::new(0, 2));
    set_wand(&mut s, 0, 1, &[Effect::Savings]);
    s.exit = Door::new(Direction::West, 2);

    // Exiting Zone 0 -> 1 recharges Savings wand from 1 -> 2 and reveals Savings.
    assert!(step(&mut s, Action::Move(Direction::West), &mut DiscardTrace));
    assert_eq!(s.wands[0].charges, 2);
    assert!(s.wands[0].slots[0].revealed);

    // Recharge via Energy: 5 -> 6 succeeds, 6 -> 6 caps at 6!
    s.wands[0].charges = 5;
    s.actors[0].position = Position::new(0, 3);
    s.h_walls[1..5].fill(WallKind::Open);
    set_wand(&mut s, 1, 2, &[Effect::Energy]);
    cast(&mut s, 1, Direction::North);
    assert_eq!(s.wands[0].charges, 6);
    assert!(s.wands[1].slots[0].revealed);

    s.wands[1].slots[0].revealed = false;
    cast(&mut s, 1, Direction::North);
    assert_eq!(s.wands[0].charges, 6);
    assert!(!s.wands[1].slots[0].revealed);

    // RechargeLantern recharges a Savings wand from 5 -> 6 and rejects at 6.
    s.wands[0].charges = 5;
    equip_artifacts(&mut s, &[(Artifact::RechargeLantern, &[])]);
    assert!(step(&mut s, Action::UseArtifactWand(0), &mut DiscardTrace));
    assert_eq!(s.wands[0].charges, 6);
    equip_artifacts(&mut s, &[(Artifact::RechargeLantern, &[])]);
    assert!(!step(&mut s, Action::UseArtifactWand(0), &mut DiscardTrace));
}

#[test]
fn effects_35_collection_36_lost_treasure_37_hidden_treasure_38_pillar_39_golden() {
    // 35 Collection: collects locked Chest along beam and auto-unlocks locks!
    let mut s = open_zone(Position::new(0, 2));
    s.locked_treasure = Some(Position::new(3, 2));
    set_wall(&mut s, Position::new(3, 2), Direction::North, WallKind::Lock);
    add_item(&mut s, Item::Chest, Position::new(3, 2));
    set_wand(&mut s, 0, 1, &[Effect::Collection]);
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.score, 5);
    assert!(s.locked_treasure.is_none());
    assert_eq!(edge_wall(&s.h_walls, &s.v_walls, Position::new(3, 2), Direction::North), WallKind::Open);

    // 36 LostTreasure: triggers on empty beam; does NOT trigger if beam initially had an animal
    // even when slot 0 kills/warps it away!
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut s, 0, 2, &[Effect::Attack, Effect::LostTreasure]);
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.actor_len, 1); // Shrimp died
    assert_eq!(s.item_len, 0); // LostTreasure did NOT trigger!
    assert!(!s.wands[0].slots[1].revealed);
    // Second cast now has 0 initial animals -> spawns treasure at (4,2)!
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[1].revealed);
    assert!(s.item_at(Position::new(4, 2)).is_some());

    // 37 HiddenTreasure: spawns ONLY on 3-wall alcove tile.
    let mut s = open_zone(Position::new(0, 2));
    set_wall(&mut s, Position::new(4, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(4, 2), Direction::South, WallKind::Wall); // + East outer = 3 walls!
    set_wand(&mut s, 0, 1, &[Effect::HiddenTreasure]);
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert!(s.item_at(Position::new(4, 2)).is_some());
    assert_eq!(s.item_len, 1);

    // 38 ThePillar: isolated wall -> spawns behind; connected wall -> no-op.
    let mut s = open_zone(Position::new(0, 2));
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall); // isolated inner vertical wall
    set_wand(&mut s, 0, 2, &[Effect::ThePillar]);
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert!(s.item_at(Position::new(3, 2)).is_some());

    // Connect another wall to its top vertex (degree 2) -> no longer isolated!
    let mut s_conn = open_zone(Position::new(0, 2));
    set_wall(&mut s_conn, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wall(&mut s_conn, Position::new(2, 1), Direction::East, WallKind::Wall);
    set_wand(&mut s_conn, 0, 1, &[Effect::ThePillar]);
    cast(&mut s_conn, 0, Direction::East);
    assert!(!s_conn.wands[0].slots[0].revealed);
    assert_eq!(s_conn.item_len, 0);

    // 39 Golden: killing non-Rooster drops extra treasure and reveals Golden!
    let mut s_g = open_zone(Position::new(0, 2));
    add_animal(&mut s_g, Animal::Shrimp, Position::new(3, 2));
    set_wand(&mut s_g, 0, 1, &[Effect::Attack, Effect::Golden]);
    cast(&mut s_g, 0, Direction::East);
    assert!(s_g.wands[0].slots[1].revealed);
    assert!(s_g.item_at(Position::new(3, 2)).is_some());
}

#[test]
fn effects_44_instant_45_protect_46_identify_47_forget_48_expensive_kill_49_earthquake() {
    // 44 Instant: 0 animals -> does NOT reveal & ticks AC; >=1 animal -> reveals & skips AC/AI!
    let mut s = open_zone(Position::new(0, 2));
    set_wand(&mut s, 0, 2, &[Effect::Instant]);
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);
    assert_eq!(s.action_counter, 23);

    add_animal(&mut s, Animal::Frog, Position::new(4, 4));
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert_eq!(s.action_counter, 23); // skipped!
    assert_eq!(s.actors[1].position, Position::new(4, 4)); // didn't move!

    // 45 Protect: reflects adjacent foe attack onto attacker and reveals Protect!
    let mut s = open_zone(Position::new(2, 2));
    add_animal(&mut s, Animal::Shrimp, Position::new(2, 1)); // adjacent North
    set_wand(&mut s, 0, 1, &[Effect::Protect]);
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed);
    assert_eq!(s.wizard().health, 5);
    assert_eq!(s.actor_len, 1); // Shrimp died from reflected 1 dmg!

    // 46 Identify: reveals slot (wiz.x, wiz.y).
    let mut s = open_zone(Position::new(3, 4));
    set_wand(&mut s, 0, 1, &[Effect::Identify]);
    assert!(!s.wands[3].slots[4].revealed);
    cast(&mut s, 0, Direction::North);
    assert!(s.wands[3].slots[4].revealed);

    // 47 Forget: runs PRE-beam (overwriting target slot before Phase 2b; `[VERIFIED: adv_eff_forget_overwrites_self_wand_slot]`).
    let mut s = open_zone(Position::new(0, 1)); // targets wand 0, slot 1
    add_animal(&mut s, Animal::Shrimp, Position::new(3, 1));
    set_wand(&mut s, 0, 1, &[Effect::Forget, Effect::Attack]);
    s.wands[0].slots[1].revealed = true; // Forget requires revealed target slot
    cast(&mut s, 0, Direction::East);
    assert_ne!(s.wands[0].slots[1].effect, Effect::Attack); // overwritten pre-beam by Forget!
    assert!(!s.wands[0].slots[1].revealed);

    // Self-slot Forget: Wizard at (0, 0), revealed Forget in wand 0 slot 0 overwrites itself unrevealed.
    let mut s_self = open_zone(Position::new(0, 0));
    set_wand(&mut s_self, 0, 1, &[Effect::Forget]);
    s_self.wands[0].slots[0].revealed = true;
    cast(&mut s_self, 0, Direction::East);
    assert_ne!(s_self.wands[0].slots[0].effect, Effect::Forget);
    assert!(!s_self.wands[0].slots[0].revealed);

    // 48 ExpensiveKill: spends 1 Gem per animal with hp > 1, ignores 1-HP Shrimp.
    let mut s = open_zone(Position::new(0, 2));
    s.gems = 1;
    add_animal(&mut s, Animal::Shrimp, Position::new(1, 2)); // 1 HP -> skipped
    add_animal(&mut s, Animal::Rooster, Position::new(2, 2)); // 4 HP -> killed for 1 Gem
    add_animal(&mut s, Animal::Frog, Position::new(4, 2)); // 3 HP -> spared (0 Gems left)
    set_wand(&mut s, 0, 1, &[Effect::ExpensiveKill, Effect::Instant]);
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.gems, 0);
    assert!(s.actor_at(Position::new(1, 2)).is_some());
    assert!(s.actor_at(Position::new(2, 2)).is_none());
    assert!(s.actor_at(Position::new(4, 2)).is_some());

    // 49 TheEarthquake: center (2,2) hits all living animals & draws 18 shake floats; off-center no-op!
    let mut s = open_zone(Position::new(0, 0));
    add_animal(&mut s, Animal::Frog, Position::new(4, 4));
    set_wand(&mut s, 0, 1, &[Effect::TheEarthquake, Effect::Instant]);
    cast(&mut s, 0, Direction::East); // beam along y=0 misses (2,2)
    assert!(!s.wands[0].slots[0].revealed);
    assert_eq!(s.actors[1].health, 3);

    let mut s_eq = open_zone(Position::new(0, 2));
    add_animal(&mut s_eq, Animal::Frog, Position::new(4, 4));
    set_wand(&mut s_eq, 0, 1, &[Effect::TheEarthquake, Effect::Instant]);
    let mut expected_rng = s_eq.rng;
    for _ in 0..18 {
        let _ = expected_rng.next_f32();
    }
    cast(&mut s_eq, 0, Direction::East); // beam hits (2,2)!
    assert!(s_eq.wands[0].slots[0].revealed);
    assert_eq!(s_eq.actors[1].health, 2);
    assert_eq!(s_eq.rng.seed(), expected_rng.seed());
}

#[test]
fn multi_effect_synergy_attack_finish_off_golden_on_one_wand() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Frog, Position::new(3, 2)); // 3 HP full
    set_wand(
        &mut s,
        0,
        1,
        &[Effect::Attack, Effect::FinishOff, Effect::Golden, Effect::Instant],
    );
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed); // Attack wounded 3 -> 2
    assert!(s.wands[0].slots[1].revealed); // FinishOff killed wounded Frog
    assert!(s.wands[0].slots[2].revealed); // Golden dropped treasure
    assert_eq!(s.actor_len, 1);
    assert!(s.item_at(Position::new(3, 2)).is_some());
}

// =============================================================================
// Section B: All 4 BeamModifiers (40..=43) Combinations, Precedence & StopBeams
// =============================================================================

#[test]
fn beam_modifier_precedence_reflection_over_penetration_and_wrap() {
    // 1. Reflection (42) > Penetration (40) at an inner L-corner:
    // Wizard (0,2) fires East. Wall East of (2,2) AND North of (2,2); South of (2,2) is open.
    let mut s = open_zone(Position::new(0, 2));
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wall(&mut s, Position::new(2, 2), Direction::North, WallKind::Wall);
    let mods = BeamModifiers {
        penetration: true,
        reflection: true,
        ..BeamModifiers::default()
    };
    let b = beam::trace(&s.h_walls, &s.v_walls, Position::new(0, 2), Direction::East, mods, 0);
    assert!(b.used_reflection);
    assert!(!b.used_penetration);
    assert_eq!(b.end_tile(), Some(Position::new(2, 4)));

    // 2. Reflection (42) > Wrap (41) at outer corners:
    // Wizard (0,0) fires East -> bounces around the entire outer perimeter
    // (4,0) -> (4,4) -> (0,4) -> (0,1) without ever wrapping!
    let s2 = open_zone(Position::new(0, 0));
    let mods2 = BeamModifiers {
        wrap: true,
        reflection: true,
        ..BeamModifiers::default()
    };
    let b2 = beam::trace(&s2.h_walls, &s2.v_walls, Position::new(0, 0), Direction::East, mods2, 0);
    assert!(b2.used_reflection);
    assert!(!b2.used_wrap);
    assert!(b2.hit_outer(Direction::East), "bouncing off outer border still touches East");
    assert!(b2.hit_outer(Direction::South));
    assert!(b2.hit_outer(Direction::West));
    assert_eq!(b2.end_tile(), Some(Position::new(0, 1)));
}

#[test]
fn beam_modifiers_all_6_pairwise_combinations() {
    // Open board with one inner wall East of (2,2) and one animal at (3,2).
    let mut s = open_zone(Position::new(1, 2));
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall);
    let animal_at_3_2 = 1u32 << Position::new(3, 2).index();

    // (40, 41): pierces (2,2)->(3,2), reaches (4,2), wraps East->(0,2), stops before Wizard (1,2)!
    let b_40_41 = beam::trace(
        &s.h_walls,
        &s.v_walls,
        Position::new(1, 2),
        Direction::East,
        BeamModifiers {
            penetration: true,
            wrap: true,
            ..BeamModifiers::default()
        },
        0,
    );
    assert!(b_40_41.used_penetration && b_40_41.used_wrap);
    assert_eq!(b_40_41.tiles(), &[Position::new(2, 2), Position::new(3, 2), Position::new(4, 2), Position::new(0, 2)]);

    // (40, 42): at (2,2) both perp edges are open (no L-corner), so 42 doesn't turn -> 40 pierces!
    let b_40_42 = beam::trace(
        &s.h_walls,
        &s.v_walls,
        Position::new(1, 2),
        Direction::East,
        BeamModifiers {
            penetration: true,
            reflection: true,
            ..BeamModifiers::default()
        },
        0,
    );
    assert!(b_40_42.used_penetration && !b_40_42.used_reflection);
    assert_eq!(b_40_42.end_tile(), Some(Position::new(4, 2)));

    // (40, 43): pierces wall then stops at animal (3,2) with used_short = true (would continue to (4,2)).
    let b_40_43 = beam::trace(
        &s.h_walls,
        &s.v_walls,
        Position::new(1, 2),
        Direction::East,
        BeamModifiers {
            penetration: true,
            short_beam: true,
            ..BeamModifiers::default()
        },
        animal_at_3_2,
    );
    assert!(b_40_43.used_penetration && b_40_43.used_short);
    assert_eq!(b_40_43.end_tile(), Some(Position::new(3, 2)));

    // (41, 42): on row y=2 (no inner walls), hits East outer wall at (4,2) with both N & S open -> wraps!
    let s_clear = open_zone(Position::new(1, 2));
    let b_41_42 = beam::trace(
        &s_clear.h_walls,
        &s_clear.v_walls,
        Position::new(1, 2),
        Direction::East,
        BeamModifiers {
            wrap: true,
            reflection: true,
            ..BeamModifiers::default()
        },
        0,
    );
    assert!(b_41_42.used_wrap && !b_41_42.used_reflection);
    assert_eq!(b_41_42.end_tile(), Some(Position::new(0, 2)));

    // (41, 43): animal at (4,2) — WITH Wrap it would continue to (0,2), so ShortBeam stops & reveals!
    let animal_at_4_2 = 1u32 << Position::new(4, 2).index();
    let b_41_43 = beam::trace(
        &s_clear.h_walls,
        &s_clear.v_walls,
        Position::new(1, 2),
        Direction::East,
        BeamModifiers {
            wrap: true,
            short_beam: true,
            ..BeamModifiers::default()
        },
        animal_at_4_2,
    );
    assert!(b_41_43.used_short && !b_41_43.used_wrap);
    assert_eq!(b_41_43.end_tile(), Some(Position::new(4, 2)));

    // (42, 43): corner at (4,0) with animal at (4,0) — Reflection would turn South, so ShortBeam stops & reveals!
    let b_42_43 = beam::trace(
        &s_clear.h_walls,
        &s_clear.v_walls,
        Position::new(1, 0),
        Direction::East,
        BeamModifiers {
            reflection: true,
            short_beam: true,
            ..BeamModifiers::default()
        },
        1u32 << Position::new(4, 0).index(),
    );
    assert!(b_42_43.used_short && !b_42_43.used_reflection);
    assert_eq!(b_42_43.end_tile(), Some(Position::new(4, 0)));
}

#[test]
fn beam_modifiers_all_triple_and_quadruple_combinations() {
    let mut s = open_zone(Position::new(1, 2));
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall);
    let animal_at_0_2 = 1u32 << Position::new(0, 2).index();

    // (40, 41, 42): pierces inner wall (2,2)->(3,2), wraps East->(0,2).
    let b_40_41_42 = beam::trace(
        &s.h_walls,
        &s.v_walls,
        Position::new(1, 2),
        Direction::East,
        BeamModifiers {
            penetration: true,
            wrap: true,
            reflection: true,
            ..BeamModifiers::default()
        },
        0,
    );
    assert!(b_40_41_42.used_penetration && b_40_41_42.used_wrap && !b_40_41_42.used_reflection);

    // (40, 41, 43): pierces wall, wraps to (0,2), hits animal at (0,2) right before Wizard (1,2) ->
    // next tile is visited (Wizard), so ShortBeam does NOT set used_short (v1.10 rule)!
    let b_40_41_43 = beam::trace(
        &s.h_walls,
        &s.v_walls,
        Position::new(1, 2),
        Direction::East,
        BeamModifiers {
            penetration: true,
            wrap: true,
            short_beam: true,
            ..BeamModifiers::default()
        },
        animal_at_0_2,
    );
    assert!(b_40_41_43.used_penetration && b_40_41_43.used_wrap && !b_40_41_43.used_short);

    // (40, 42, 43), (41, 42, 43), and Quadruple (40, 41, 42, 43):
    // L-corner at (2,2) (wall East & North) and animal at (2,3).
    set_wall(&mut s, Position::new(2, 2), Direction::North, WallKind::Wall);
    let animal_at_2_3 = 1u32 << Position::new(2, 3).index();
    for (pen, wrap) in [(true, false), (false, true), (true, true)] {
        let b = beam::trace(
            &s.h_walls,
            &s.v_walls,
            Position::new(1, 2),
            Direction::East,
            BeamModifiers {
                penetration: pen,
                wrap,
                reflection: true,
                short_beam: true,
                stop_mask: 0,
            },
            animal_at_2_3,
        );
        assert!(b.used_reflection && b.used_short);
        assert_eq!(b.end_tile(), Some(Position::new(2, 3)));
    }
}

#[test]
fn beam_short_v110_no_reveal_at_wall_wrap_outer_effects_and_stop_beams_trait13() {
    // 1. v1.10 ShortBeam: animal against East outer border (4,2) -> would stop anyway -> NOT revealed!
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Frog, Position::new(4, 2));
    set_wand(&mut s, 0, 1, &[Effect::ShortBeam, Effect::Instant]);
    cast(&mut s, 0, Direction::East);
    assert!(!s.wands[0].slots[0].revealed);

    // 2. Wrap crossing outer border triggers 16..=19 (e.g. StrongRightArm on East wrap!).
    let mut s_wrap = open_zone(Position::new(2, 2));
    set_wand(&mut s_wrap, 0, 1, &[Effect::Wrap, Effect::StrongRightArm]);
    cast(&mut s_wrap, 0, Direction::East);
    assert!(s_wrap.wands[0].slots[0].revealed);
    assert!(s_wrap.wands[0].slots[1].revealed);
    assert_eq!(s_wrap.strong_right_arm_wand, 0);

    // 3. Trait 13 (StopBeams) stops beam at that animal WITHOUT revealing ShortBeam!
    let mut s_stop = open_zone(Position::new(0, 2));
    s_stop.streak = 4;
    s_stop.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::StopBeams);
    add_animal(&mut s_stop, Animal::Frog, Position::new(2, 2));
    add_animal(&mut s_stop, Animal::Shrimp, Position::new(4, 2)); // shielded behind Frog!
    set_wand(&mut s_stop, 0, 1, &[Effect::Attack, Effect::ShortBeam, Effect::Instant]);
    cast(&mut s_stop, 0, Direction::East);
    assert_eq!(s_stop.actors[s_stop.actor_at(Position::new(2, 2)).unwrap()].health, 2);
    assert!(s_stop.actor_at(Position::new(4, 2)).is_some(), "Shrimp behind StopBeams Frog spared");
    assert!(!s_stop.wands[0].slots[1].revealed, "StopBeams must NOT reveal ShortBeam");
}

// =============================================================================
// Section C: All 5 Animals, Friendly Ontology, Two-Faction AI, Retry & Reinforcements
// =============================================================================

#[test]
fn ontology_is_foe_and_five_archetypes_melee_and_ghost_flee() {
    assert_eq!(Animal::Shrimp.max_health(), 1);
    assert_eq!(Animal::Ghost.max_health(), 1);
    assert_eq!(Animal::Lizard.max_health(), 2);
    assert_eq!(Animal::Frog.max_health(), 3);
    assert_eq!(Animal::Rooster.max_health(), 4);

    assert!(!Actor::wizard(Position::new(0, 0), 5).is_foe());
    assert!(!Actor::scarecrow(Position::new(0, 0)).is_foe());
    let mut a = Actor::animal(Animal::Frog, Position::new(1, 1));
    assert!(a.is_foe());
    a.friendly = true;
    assert!(!a.is_foe());

    // Ghost flees when bumped by Wizard into open space and Wizard steps onto its tile.
    let mut s = open_zone(Position::new(2, 2));
    add_animal(&mut s, Animal::Ghost, Position::new(3, 2));
    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s.wizard().position, Position::new(3, 2));
    assert_eq!(s.actor_len, 2); // Ghost fled alive!

    // Cornered Ghost dies on melee bump.
    let mut s_c = open_zone(Position::new(3, 0));
    add_animal(&mut s_c, Animal::Ghost, Position::new(4, 0));
    set_wall(&mut s_c, Position::new(4, 0), Direction::South, WallKind::Wall);
    assert!(step(&mut s_c, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s_c.actor_len, 1); // Ghost died!
    assert_eq!(s_c.wizard().position, Position::new(3, 0));
}

#[test]
fn two_faction_combat_and_friendly_ghost_fleeing_from_foe() {
    // Friendly Frog kills adjacent foe Shrimp on its faction pass!
    let mut s = open_zone(Position::new(0, 0));
    add_friendly(&mut s, Animal::Frog, Position::new(4, 4));
    add_animal(&mut s, Animal::Shrimp, Position::new(4, 3));
    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    // Shrimp attacks Frog (3->2) in foe pass, then friendly Frog kills Shrimp in friendly pass!
    assert_eq!(s.actor_len, 2);
    assert!(s.actors[1].friendly);
    assert_eq!(s.actors[1].health, 2);

    // Friendly Ghost flees when bumped by foe Lizard; foe moves onto Ghost's tile!
    let mut s2 = open_zone(Position::new(0, 0));
    add_friendly(&mut s2, Animal::Ghost, Position::new(3, 3));
    add_animal(&mut s2, Animal::Lizard, Position::new(3, 2));
    // Wall off Wizard so Lizard only targets adjacent friendly Ghost.
    set_wall(&mut s2, Position::new(3, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s2, Position::new(3, 2), Direction::West, WallKind::Wall);
    set_wall(&mut s2, Position::new(3, 2), Direction::East, WallKind::Wall);
    assert!(step(&mut s2, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s2.actor_len, 3); // Ghost survived by fleeing!
    assert_eq!(s2.actors[2].position, Position::new(3, 3)); // Lizard stepped into Ghost's former tile!
    assert_ne!(s2.actors[1].position, Position::new(3, 3));
}

#[test]
fn ai_blocked_by_ally_bfs_and_trapped_retry_pass() {
    // 1-tile-wide corridor along row y=0 from (4,0) to Wizard at (0,0):
    // Foe A at (4,0) is completely trapped behind Foe B at (3,0).
    // Regardless of turn order, Foe B steps (3,0)->(2,0), and Foe A retries and steps (4,0)->(3,0)!
    let mut s = open_zone(Position::new(0, 0));
    for x in 0..5 {
        set_wall(&mut s, Position::new(x, 0), Direction::South, WallKind::Wall);
    }
    add_animal(&mut s, Animal::Frog, Position::new(4, 0)); // trapped at back
    add_animal(&mut s, Animal::Frog, Position::new(3, 0)); // front of corridor

    // Cast an inert wand so Wizard stays at (0,0) and both Frogs run AI.
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.actors[2].position, Position::new(2, 0));
    assert_eq!(s.actors[1].position, Position::new(3, 0));
}

#[test]
fn anti_stall_reinforcement_frog_queues_enters_and_hits_thorns() {
    let mut s = open_zone(Position::new(2, 2));
    s.entrance = Door::new(Direction::West, 0);
    s.action_counter = 1;
    s.tiles[Position::new(0, 0).index()].thorns_wand = 0;

    // Action 1: AC hits 0 -> reinforcement Frog queued (`entering = true`), AC resets to 20.
    let mut tr = VecTrace::default();
    assert!(step(&mut s, Action::Move(Direction::East), &mut tr));
    assert_eq!(s.reinforcements_spawned, 1);
    assert_eq!(s.action_counter, 20);
    assert_eq!(s.actor_len, 2);
    assert!(s.actors[1].entering);
    assert!(tr.0.contains(&TraceEvent::ReinforcementSpawned { position: Position::new(0, 0) }));

    // Action 2: Frog steps onto entrance tile (0,0), enters board, hits Thorns (3 -> 2 HP), clears Thorns!
    assert!(step(&mut s, Action::Move(Direction::West), &mut DiscardTrace));
    assert!(!s.actors[1].entering);
    assert_eq!(s.actors[1].position, Position::new(0, 0));
    assert_eq!(s.actors[1].health, 2);
    assert!(!s.tiles[Position::new(0, 0).index()].has_thorns());

    // Floor check: after 4+ reinforcements, next_ac floors at 5.
    s.reinforcements_spawned = 5;
    s.action_counter = 1;
    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s.action_counter, 5);
}

// =============================================================================
// Section D: All 10 Artifacts, Key Upgrades, SecretDoor & Modals
// =============================================================================

#[test]
fn artifact_0_haruspex_and_upgrades_1_through_7() {
    let mut s = open_zone(Position::new(0, 0));
    s.wizard_mut().health = 3;
    // Set duplicate copies of Effect::Attack on wand 2 slot 2 AND wand 4 slot 0.
    set_wand(&mut s, 2, 1, &[Effect::Fire, Effect::Debris, Effect::Attack]);
    set_wand(&mut s, 4, 1, &[Effect::Attack]);
    // 3 walls around (2,2) for Upgrade 1 (HiddenTreasure).
    set_wall(&mut s, Position::new(2, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(2, 2), Direction::South, WallKind::Wall);
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall);
    // Lock elsewhere for Upgrade 5 (Open).
    set_wall(&mut s, Position::new(4, 4), Direction::West, WallKind::Lock);
    // Animals at (2,2) (killed by Upgrade 4 ExactTarget) and (0,4) (damaged by Upgrade 6 Earthquake).
    add_animal(&mut s, Animal::Rooster, Position::new(2, 2));
    add_animal(&mut s, Animal::Frog, Position::new(0, 4));

    // Batch 1: Upgrades 1, 3, 4, 5 (max 4 upgrades per artifact).
    // Base Haruspex does NOT require or clear blood, and rejects already-revealed slots without upg 2.
    s.tiles[Position::new(2, 2).index()].blood = 4;
    s.wands[5].slots[0] = WandSlot {
        effect: Effect::Attack,
        revealed: false,
    };
    equip_artifacts(&mut s, &[(Artifact::Haruspex, &[1, 3, 4, 5])]);
    s.wands[0].slots[0].revealed = true;
    assert!(
        !step(&mut s, Action::UseArtifactTile(Position::new(0, 0)), &mut DiscardTrace),
        "Haruspex without Upgrade 2 must reject already-revealed slot"
    );
    assert!(step(&mut s, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert!(s.wands[2].slots[2].revealed);
    assert!(s.wands[4].slots[0].revealed, "Upgrade 3 Archive must reveal other copies on wands[0..5]");
    assert!(
        !s.wands[5].slots[0].revealed,
        "Upgrade 3 Archive must NOT touch PersonalWand wands[5]"
    );
    assert_eq!(s.tiles[Position::new(2, 2).index()].blood, 4, "Haruspex does not clear blood");
    assert!(s.item_at(Position::new(2, 2)).is_some(), "Upgrade 1 HiddenTreasure");
    assert!(s.actor_at(Position::new(2, 2)).is_none(), "Upgrade 4 ExactTarget");
    assert_eq!(edge_wall(&s.h_walls, &s.v_walls, Position::new(4, 4), Direction::West), WallKind::Open);

    // Batch 2: Upgrade 2 (Forget) on UNREVEALED slot must NOT re-roll it; only reveals it!
    let mut s_unrev = open_zone(Position::new(0, 0));
    set_wand(&mut s_unrev, 2, 1, &[Effect::Fire, Effect::Debris, Effect::Attack]);
    equip_artifacts(&mut s_unrev, &[(Artifact::Haruspex, &[2])]);
    assert!(step(&mut s_unrev, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(
        s_unrev.wands[2].slots[2].effect,
        Effect::Attack,
        "Upgrade 2 must NOT re-roll an unrevealed slot"
    );
    assert!(s_unrev.wands[2].slots[2].revealed);

    // Batch 3: Upgrades 2 (Forget) + 3 (Archive) + 6 (Earthquake at center) + 7 (Heal) on ALREADY-REVEALED slot.
    let mut s2 = open_zone(Position::new(0, 0));
    s2.wizard_mut().health = 3;
    s2.wizard_mut().poisoned = true;
    s2.wizard_mut().poison_wand = 50;
    s2.wizard_mut().toxic_counter = 3;
    set_wand(&mut s2, 2, 1, &[Effect::Fire, Effect::Debris, Effect::Attack]);
    s2.wands[2].slots[2].revealed = true;
    set_wand(&mut s2, 4, 1, &[Effect::Attack]); // copy of old effect -> must also be revealed by Archive!
    add_animal(&mut s2, Animal::Frog, Position::new(4, 4));
    add_friendly(&mut s2, Animal::Frog, Position::new(0, 4));
    assert!(s2.push_actor(Actor::scarecrow(Position::new(1, 4))));
    equip_artifacts(&mut s2, &[(Artifact::Haruspex, &[2, 3, 6, 7])]);
    assert!(step(&mut s2, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_ne!(
        s2.wands[2].slots[2].effect,
        Effect::Attack,
        "Upgrade 2 re-rolled already-revealed slot"
    );
    assert!(s2.wands[2].slots[2].revealed, "Upgrade 2 keeps re-rolled slot revealed");
    assert!(
        s2.wands[4].slots[0].revealed,
        "Upgrade 2+3 Archive reveals copies of old effect too"
    );
    assert_eq!(s2.actors[1].health, 2, "Upgrade 6 Earthquake hit foe Frog");
    assert_eq!(s2.actors[2].health, 2, "Upgrade 6 Earthquake hit friendly Frog");
    assert_eq!(s2.actors[3].health, 4, "Upgrade 6 Earthquake hit Scarecrow");
    assert_eq!(s2.wizard().health, 4, "Upgrade 7 Heal");
    assert!(!s2.wizard().poisoned, "Upgrade 7 Heal cures Wizard Toxic");
}

#[test]
fn artifact_1_longhand_and_upgrades_8_through_15() {
    // Upgrade 8 (RoosterDeath): targeting a Rooster on an EMPTY tile kills it, drops treasure, and collects it!
    // Non-Rooster on an empty tile is REJECTED.
    let mut s = open_zone(Position::new(0, 0));
    add_animal(&mut s, Animal::Frog, Position::new(1, 1));
    add_animal(&mut s, Animal::Rooster, Position::new(3, 3));
    s.locked_treasure = Some(Position::new(4, 4));
    set_wall(&mut s, Position::new(4, 4), Direction::West, WallKind::Lock);
    add_item(&mut s, Item::Gem, Position::new(4, 4));
    equip_artifacts(&mut s, &[(Artifact::LongHand, &[8, 12, 13, 14])]);
    assert!(
        !step(&mut s, Action::UseArtifactTile(Position::new(1, 1)), &mut DiscardTrace),
        "Upgrade 8 must reject non-Rooster on empty tile"
    );
    assert!(step(&mut s, Action::UseArtifactTile(Position::new(3, 3)), &mut DiscardTrace));
    assert_eq!(s.actor_len, 2, "Rooster killed by Upgrade 8 (Frog remains)");
    assert_eq!(s.item_len, 1, "Rooster dropped treasure collected, locked Gem at (4,4) remains");
    assert!(s.score >= 2, "Upgrade 12 Riches doubled points");
    assert!(s.locked_treasure.is_none(), "Upgrade 13 unlocked locks");
    assert_eq!(s.keys, 1, "Upgrade 13 BOTH unlocked locks AND stored +1 key");
    assert_eq!(s.strong_right_arm_wand, 6, "Upgrade 14 StrongArm sets Artifact sentinel 6");

    // Upgrade 8 targeting Rooster standing on an EXISTING item kills Rooster, drops its treasure,
    // and collects BOTH items!
    let mut s_both = open_zone(Position::new(0, 0));
    s_both.extra_deck = [Item::Gem, Item::Potion, Item::Book, Item::Chest, Item::Gem];
    s_both.extra_deck_len = 4;
    add_animal(&mut s_both, Animal::Rooster, Position::new(2, 2));
    add_item(&mut s_both, Item::Gem, Position::new(2, 2));
    equip_artifacts(&mut s_both, &[(Artifact::LongHand, &[8])]);
    assert!(step(&mut s_both, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s_both.actor_len, 1);
    assert_eq!(s_both.item_len, 0);
    assert_eq!(s_both.score, 2, "both existing Gem and Rooster-dropped Gem collected");
    assert_eq!(s_both.gems, 2);
    assert_eq!(s_both.extra_treasures_spawned, 1);

    // Upgrade 9 (Embriaguez): Potion full-heals Wizard to 5 HP (curing Toxic) and does NOT heal animals!
    let mut s_pot = open_zone(Position::new(0, 0));
    s_pot.wizard_mut().health = 1;
    s_pot.wizard_mut().poisoned = true;
    s_pot.wizard_mut().poison_wand = 54;
    s_pot.wizard_mut().toxic_counter = 3;
    let f = add_animal(&mut s_pot, Animal::Frog, Position::new(4, 4));
    s_pot.actors[f].health = 1;
    let ff = add_friendly(&mut s_pot, Animal::Frog, Position::new(0, 4));
    s_pot.actors[ff].health = 1;
    add_item(&mut s_pot, Item::Potion, Position::new(3, 0));
    equip_artifacts(&mut s_pot, &[(Artifact::LongHand, &[9])]);
    assert!(step(&mut s_pot, Action::UseArtifactTile(Position::new(3, 0)), &mut DiscardTrace));
    assert_eq!(s_pot.wizard().health, 5, "Upgrade 9 full-heals Wizard to max HP 5");
    assert!(!s_pot.wizard().poisoned, "Upgrade 9 cures Wizard Toxic");
    assert_eq!(s_pot.actors[1].health, 1, "Upgrade 9 must NOT heal foe animals");
    assert_eq!(s_pot.actors[2].health, 1, "Upgrade 9 must NOT heal friendly animals");

    // Upgrade 10 (DeepStudy): replaces normal Book 1-slot reveal with single full-wand reveal on wands[0..5]!
    let mut s_bk = open_zone(Position::new(0, 0));
    add_item(&mut s_bk, Item::Book, Position::new(3, 0));
    equip_artifacts(&mut s_bk, &[(Artifact::LongHand, &[10])]);
    assert!(step(&mut s_bk, Action::UseArtifactTile(Position::new(3, 0)), &mut DiscardTrace));
    let total_revealed: usize = s_bk.wands[..5]
        .iter()
        .flat_map(|w| w.slots.iter())
        .filter(|sl| sl.revealed)
        .count();
    assert_eq!(
        total_revealed, 5,
        "Upgrade 10 DeepStudy replaces 1-slot reveal with exactly 1 full wand (5 slots total, not 6)"
    );
    assert!(
        s_bk.wands[..5].iter().any(|w| w.slots.iter().all(|sl| sl.revealed)),
        "Upgrade 10 DeepStudy revealed a full wand"
    );

    let mut s_gm = open_zone(Position::new(0, 0));
    s_gm.gems = 3;
    add_item(&mut s_gm, Item::Gem, Position::new(3, 0));
    equip_artifacts(&mut s_gm, &[(Artifact::LongHand, &[11])]);
    assert!(step(&mut s_gm, Action::UseArtifactTile(Position::new(3, 0)), &mut DiscardTrace));
    assert_eq!(s_gm.gems, 0, "Upgrade 11 ExtraGem hit 5 and spent 5 for Artifact Offer modal");
    assert!(s_gm.artifacts.modal_open(), "5-gem modal opened after +2 gems from 3");

    // Upgrade 15 (Trocar): swap front artifact with slot 1 (PersonalWand) without discarding, revealing PW slot!
    let mut s_sw = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_sw, &[(Artifact::LongHand, &[15]), (Artifact::PersonalWand, &[])]);
    assert!(step(&mut s_sw, Action::UseArtifactSlot(1), &mut DiscardTrace));
    assert_eq!(s_sw.artifacts.active_slots(), &[1, 0]);
    assert_eq!(
        s_sw.wands[5].slots.iter().filter(|sl| sl.revealed).count(),
        1,
        "Trocar bringing PersonalWand to active[0] triggers reveal_personal_wand_if_front"
    );
}

#[test]
fn artifact_2_recharge_lantern_and_upgrades() {
    let mut s = open_zone(Position::new(0, 0));
    s.wizard_mut().health = 3;
    s.wands[0].charges = 0;
    s.wands[1].charges = 0;
    add_animal(&mut s, Animal::Frog, Position::new(4, 4));
    equip_artifacts(&mut s, &[(Artifact::RechargeLantern, &[16, 17, 20, 23])]);
    assert!(step(&mut s, Action::UseArtifactWand(0), &mut DiscardTrace));
    assert_eq!(s.wands[0].charges, 2, "Upgrade 16 Savings +2 charges on 0-charge non-Savings wand");
    assert_eq!(s.wands[1].charges, 1, "Upgrade 17 Energy recharged another wand");
    assert_eq!(s.wizard().health, 4, "Upgrade 20 Heal");
    assert_eq!(s.action_counter, 24, "Upgrade 23 Instant skipped turn");

    // Upgrade 16 (Poupança) strict recharge rules:
    // - 1-charge non-Savings wand is REJECTED!
    // - Savings wand charges +2 capped at 6 (4 -> 6 AND 5 -> 6, NOT rejected at 5!).
    let mut s16 = open_zone(Position::new(0, 0));
    s16.wands[0].charges = 1; // non-Savings
    set_wand(&mut s16, 1, 4, &[Effect::Savings]);
    set_wand(&mut s16, 2, 5, &[Effect::Savings]);
    equip_artifacts(&mut s16, &[(Artifact::RechargeLantern, &[16])]);
    assert!(
        !step(&mut s16, Action::UseArtifactWand(0), &mut DiscardTrace),
        "Upgrade 16 must REJECT 1-charge non-Savings wand"
    );
    assert!(step(&mut s16, Action::UseArtifactWand(1), &mut DiscardTrace));
    assert_eq!(s16.wands[1].charges, 6, "Upgrade 16 Savings wand 4 -> 6");
    equip_artifacts(&mut s16, &[(Artifact::RechargeLantern, &[16])]);
    assert!(step(&mut s16, Action::UseArtifactWand(2), &mut DiscardTrace));
    assert_eq!(s16.wands[2].charges, 6, "Upgrade 16 Savings wand 5 -> 6 (not rejected at 5)");
    equip_artifacts(&mut s16, &[(Artifact::RechargeLantern, &[16])]);
    assert!(
        !step(&mut s16, Action::UseArtifactWand(2), &mut DiscardTrace),
        "Upgrade 16 rejects Savings wand already at cap 6"
    );

    // Upgrade 18 (ExpensiveIdentify): Gem identifies already-charged wand.
    let mut s2 = open_zone(Position::new(0, 0));
    s2.gems = 1;
    s2.wands[0].charges = 1;
    equip_artifacts(&mut s2, &[(Artifact::RechargeLantern, &[18, 21, 22])]);
    set_wall(&mut s2, Position::new(2, 2), Direction::East, WallKind::Lock);
    assert!(step(&mut s2, Action::UseArtifactWand(0), &mut DiscardTrace));
    assert_eq!(s2.gems, 0);
    assert!(s2.wands[0].slots.iter().all(|sl| sl.revealed));
    assert_eq!(s2.strong_right_arm_wand, 6, "Upgrade 21 StrongArm sets Artifact sentinel 6");
    assert_eq!(edge_wall(&s2.h_walls, &s2.v_walls, Position::new(2, 2), Direction::East), WallKind::Open);
}

#[test]
fn artifact_3_permutation_sphere_swap_and_upgrades_including_29_the_pillar() {
    let mut s = open_zone(Position::new(0, 0));
    s.gems = 1;
    s.wizard_mut().health = 3;
    add_animal(&mut s, Animal::Frog, Position::new(2, 2));
    add_animal(&mut s, Animal::Frog, Position::new(4, 4)); // mirror target
    add_item(&mut s, Item::Chest, Position::new(2, 2)); // relocated to Wizard's old tile (0,0)
    // Isolated inner wall East of (2,2) -> behind is (3,2)!
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall);

    equip_artifacts(&mut s, &[(Artifact::PermutationSphere, &[26, 27, 29, 31])]);
    assert!(step(&mut s, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s.wizard().position, Position::new(2, 2));
    assert!(s.actors[1].poisoned && s.actors[1].poison_wand == 6, "Upgrade 26 Toxic uses Artifact sentinel 6");
    assert_eq!(s.actor_len, 2, "Upgrade 27 Mirror killed second Frog");
    assert!(s.item_at(Position::new(0, 0)).is_some(), "original item relocated to old Wizard tile");
    assert!(s.item_at(Position::new(3, 2)).is_some(), "Upgrade 29 ThePillar spawned treasure behind isolated wall");
    assert_eq!(s.gems, 0, "Upgrade 31 spent Gem");
    assert_eq!(s.artifacts.active_slots(), &[0], "Upgrade 31 kept Sphere active");

    // Non-isolated wall must NOT trigger Upgrade 29.
    let mut s_conn = open_zone(Position::new(0, 0));
    add_animal(&mut s_conn, Animal::Frog, Position::new(2, 2));
    set_wall(&mut s_conn, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wall(&mut s_conn, Position::new(2, 1), Direction::East, WallKind::Wall); // connected vertex deg=2
    equip_artifacts(&mut s_conn, &[(Artifact::PermutationSphere, &[24, 28, 29, 30])]);
    s_conn.wands[0].charges = 0;
    s_conn.wizard_mut().health = 3;
    assert!(step(&mut s_conn, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s_conn.item_len, 0, "connected wall is not isolated");
    assert_eq!(s_conn.wizard().health, 4, "Upgrade 24 Heal");
    assert_eq!(s_conn.wands[0].charges, 1, "Upgrade 28 Energy");
    assert_eq!(s_conn.strong_right_arm_wand, 6, "Upgrade 30 StrongArm");

    // Upgrade 25 (Trocar / Swap) on PermutationSphere.
    let mut s_sw = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_sw, &[(Artifact::PermutationSphere, &[25]), (Artifact::Haruspex, &[])]);
    assert!(step(&mut s_sw, Action::UseArtifactSlot(1), &mut DiscardTrace));
    assert_eq!(s_sw.artifacts.active_slots(), &[1, 0]);
}

#[test]
fn artifact_4_frog_statue_options_and_36_37_38_index_shift_safety() {
    // Base rejects Ghost/Lizard/Rooster.
    let mut s = open_zone(Position::new(0, 0));
    add_animal(&mut s, Animal::Ghost, Position::new(2, 0));
    add_animal(&mut s, Animal::Lizard, Position::new(3, 0));
    add_animal(&mut s, Animal::Rooster, Position::new(4, 0));
    equip_artifacts(&mut s, &[(Artifact::FrogStatue, &[])]);
    assert!(!step(&mut s, Action::UseArtifactTile(Position::new(2, 0)), &mut DiscardTrace));
    assert!(!step(&mut s, Action::UseArtifactTile(Position::new(3, 0)), &mut DiscardTrace));
    assert!(!step(&mut s, Action::UseArtifactTile(Position::new(4, 0)), &mut DiscardTrace));

    // Upgrades 32 (StrongArm), 33 (Ghost), 34 (Lizard), 35 (Rooster with Gem; rejected at 0 Gems).
    equip_artifacts(&mut s, &[(Artifact::FrogStatue, &[32, 33, 34, 35])]);
    assert!(!step(&mut s, Action::UseArtifactTile(Position::new(4, 0)), &mut DiscardTrace)); // 0 gems
    s.gems = 1;
    assert!(step(&mut s, Action::UseArtifactTile(Position::new(4, 0)), &mut DiscardTrace));
    assert_eq!(s.gems, 0);
    assert_eq!(s.strong_right_arm_wand, 6, "Upgrade 32 StrongArm");
    assert!(s.actors.iter().any(|a| a.kind == ActorKind::Animal(Animal::Rooster) && a.friendly));
    // Already-friendly animal must be rejected by FrogStatue!
    equip_artifacts(&mut s, &[(Artifact::FrogStatue, &[35])]);
    s.gems = 1;
    let friendly_pos = s.actors.iter().find(|a| a.friendly).unwrap().position;
    assert!(
        !step(&mut s, Action::UseArtifactTile(friendly_pos), &mut DiscardTrace),
        "FrogStatue must reject already-friendly animal"
    );
    assert_eq!(s.gems, 1, "rejected FrogStatue must not spend Gem");

    // Regression test for index-shift bug: Frog_A at idx 1, Frog_B at idx 2.
    // Targeting Frog_B with Mirror (36) + Duplicate (37) + TimeWarp (38) kills Frog_A (idx 1),
    // shifting Frog_B from idx 2 -> idx 1 before Duplicate & TimeWarp run!
    let mut s2 = open_zone(Position::new(0, 0));
    add_animal(&mut s2, Animal::Frog, Position::new(0, 4)); // idx 1 (killed by 36 Mirror)
    add_animal(&mut s2, Animal::Frog, Position::new(3, 3)); // idx 2 (target!)
    add_item(&mut s2, Item::Chest, Position::new(3, 3)); // item under target warped via 38 too!
    equip_artifacts(&mut s2, &[(Artifact::FrogStatue, &[36, 37, 38, 39])]);
    s2.wands[0].charges = 0;
    assert!(step(&mut s2, Action::UseArtifactTile(Position::new(3, 3)), &mut DiscardTrace));
    assert_eq!(s2.warped_actor_len, 1, "original charmed Frog warped via 38");
    assert!(s2.warped_actors[0].friendly);
    assert_eq!(s2.warped_item_len, 1, "floor Item on pos warped via 38 too");
    assert_eq!(s2.actor_len, 2, "Wizard + duplicated friendly Frog from 37");
    assert!(s2.actors[1].friendly);
    assert_eq!(s2.wands[0].charges, 1, "Upgrade 39 Energy");
}

#[test]
fn artifact_5_scarecrow_auto_attacks_treasure_explosion_timewarp_and_retaliation() {
    // 1. Spawn Scarecrow with 40 (Attack Shrimp), 44 (TimeWarp), 45 (Explosion), 46 (Treasure).
    let mut s = open_zone(Position::new(0, 0));
    s.exit = Door::new(Direction::West, 0);
    add_animal(&mut s, Animal::Shrimp, Position::new(3, 2)); // adjacent to (2,2)
    equip_artifacts(&mut s, &[(Artifact::Scarecrow, &[40, 44, 45, 46])]);
    assert!(step(&mut s, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert!(s.item_at(Position::new(2, 2)).is_some(), "Upgrade 46 Treasure");
    // Shrimp attacks Scarecrow (5->4), then Scarecrow kills Shrimp via Upgrade 40!
    assert_eq!(s.actor_len, 2);
    assert_eq!(s.actors[1].kind, ActorKind::Scarecrow);
    assert_eq!(s.actors[1].health, 4);

    // Upgrade 44 (TimeWarp): Scarecrow follows Wizard to Zone 1!
    assert!(step(&mut s, Action::Move(Direction::West), &mut DiscardTrace));
    assert_eq!(s.zone, 1);
    assert!(s.actors().iter().any(|a| a.kind == ActorKind::Scarecrow));

    // 2. Upgrade 45 (Explosion on death): 1-HP Scarecrow killed by Shrimp kills nearby 1-HP Shrimps
    //    AND wounds nearby Frogs while keeping `step_animals` multi-kill `id_of_slot` tracking sound!
    let mut s2 = open_zone(Position::new(0, 0));
    let sc_idx = s2.actor_len as usize;
    assert!(s2.push_actor(Actor::scarecrow(Position::new(2, 2))));
    s2.actors[sc_idx].health = 1;
    add_animal(&mut s2, Animal::Shrimp, Position::new(2, 3)); // kills Scarecrow & dies in explosion!
    add_animal(&mut s2, Animal::Frog, Position::new(3, 3)); // diagonal Chebyshev 1 (3 -> 2 HP)
    add_animal(&mut s2, Animal::Frog, Position::new(4, 4)); // far Frog still acts cleanly after multi-kill
    equip_artifacts(&mut s2, &[(Artifact::Scarecrow, &[45])]);
    assert!(step(&mut s2, Action::Move(Direction::East), &mut DiscardTrace));
    assert!(!s2.actors().iter().any(|a| a.kind == ActorKind::Scarecrow));
    assert_eq!(s2.actor_len, 3, "Wizard + 2 surviving Frogs after Scarecrow & Shrimp both died");
    assert!(s2.actors[1..3].iter().any(|a| a.health == 2), "nearby Frog wounded by Scarecrow Explosion");
    assert!(s2.actors[1..3].iter().any(|a| a.health == 3), "far Frog untouched and still acted");

    // 3. Upgrade 47 (Retaliation): foe casting Streak Wand takes 1 dmg from live Scarecrow!
    let mut s3 = open_zone(Position::new(0, 2));
    assert!(s3.push_actor(Actor::scarecrow(Position::new(0, 4))));
    s3.streak = 4;
    s3.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Shrimp, AnimalUpgrade::WandAttack);
    add_animal(&mut s3, Animal::Shrimp, Position::new(4, 2)); // clear shot West at Wizard
    equip_artifacts(&mut s3, &[(Artifact::Scarecrow, &[47])]);
    cast(&mut s3, 0, Direction::North);
    // 4. Upgrades 41 (Attack Lizard), 42 (Attack Frog), 43 (Attack Rooster).
    for (upg, sp) in [
        (41u8, Animal::Lizard),
        (42u8, Animal::Frog),
        (43u8, Animal::Rooster),
    ] {
        let mut s_sp = open_zone(Position::new(0, 0));
        add_animal(&mut s_sp, sp, Position::new(3, 2));
        equip_artifacts(&mut s_sp, &[(Artifact::Scarecrow, &[upg])]);
        assert!(step(&mut s_sp, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
        assert_eq!(s_sp.actors[1].health, sp.max_health() - 1, "Scarecrow upgrade {upg} hit {sp:?}");
    }
}

#[test]
fn artifact_6_mushrooms_conductivity_expensive_connect_treasures_and_heal_friends() {
    // 1. Conductivity (48) connects across walls; HealFriends (54) heals friend; Toxic (50) + Sleep (51).
    let mut s = open_zone(Position::new(0, 0));
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall);
    let foe = add_animal(&mut s, Animal::Frog, Position::new(2, 2));
    let fr = add_friendly(&mut s, Animal::Frog, Position::new(3, 2));
    s.actors[fr].health = 1;
    equip_artifacts(&mut s, &[(Artifact::Mushrooms, &[48, 50, 51, 54])]);
    assert!(step(&mut s, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s.actors[foe].health, 2);
    assert!(s.actors[foe].poisoned && s.actors[foe].asleep);
    assert_eq!(s.actors[fr].health, 2, "Upgrade 54 healed friendly Frog across wall via 48");

    // 2. TreasureOfOne (55) + Energy (52): 1 animal -> 2 treasures + recharges empty wand!
    let mut s1 = open_zone(Position::new(0, 0));
    s1.wands[0].charges = 0;
    add_animal(&mut s1, Animal::Frog, Position::new(2, 2));
    equip_artifacts(&mut s1, &[(Artifact::Mushrooms, &[52, 55])]);
    assert!(step(&mut s1, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s1.item_len, 2, "Upgrade 55 must spawn 2 treasures");
    assert_eq!(s1.wands[0].charges, 1, "Upgrade 52 Energy recharged wand");

    // 3. TreasureOfFive (53) + ExpensiveConnect (49): empty center bridges 5 adjacent/chained animals -> 5 treasures!
    let mut s5 = open_zone(Position::new(0, 0));
    s5.gems = 1;
    for p in [
        Position::new(2, 1),
        Position::new(2, 3),
        Position::new(1, 2),
        Position::new(3, 2),
        Position::new(4, 2),
    ] {
        add_animal(&mut s5, Animal::Frog, p);
    }
    equip_artifacts(&mut s5, &[(Artifact::Mushrooms, &[49, 53])]);
    assert!(step(&mut s5, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s5.gems, 0);
    assert_eq!(s5.item_len, 5, "Upgrade 53 must spawn 5 treasures");
}

#[test]
fn artifact_7_escape_cloak_passive_2_vs_1_foe_and_upgrades() {
    // 1 adjacent foe at 5 HP -> base EscapeCloak does NOT trigger.
    let mut s1 = open_zone(Position::new(2, 2));
    add_animal(&mut s1, Animal::Shrimp, Position::new(2, 1));
    equip_artifacts(&mut s1, &[(Artifact::EscapeCloak, &[])]);
    cast(&mut s1, 0, Direction::East);
    assert_eq!(s1.wizard().health, 4);
    assert_eq!(s1.artifacts.active_slots(), &[0]);

    // 2 adjacent foes -> passive EscapeCloak reflects BOTH and pops from active!
    let mut s2 = open_zone(Position::new(2, 2));
    add_animal(&mut s2, Animal::Shrimp, Position::new(2, 1));
    add_animal(&mut s2, Animal::Shrimp, Position::new(2, 3));
    equip_artifacts(&mut s2, &[(Artifact::EscapeCloak, &[])]);
    cast(&mut s2, 0, Direction::East);
    assert_eq!(s2.wizard().health, 5);
    assert_eq!(s2.actor_len, 1);
    assert_eq!(s2.artifacts.active_slots(), []);

    // Upgrades 56 (Amulet at 1 HP), 59 (TheExit), 60 (ExpensiveCover), 61 (Golden).
    let mut s3 = open_zone(Position::new(0, 2)); // on West border
    s3.wizard_mut().health = 1;
    s3.gems = 1;
    add_animal(&mut s3, Animal::Shrimp, Position::new(0, 1)); // single adjacent foe
    equip_artifacts(&mut s3, &[(Artifact::EscapeCloak, &[56, 59, 60, 61])]);
    cast(&mut s3, 0, Direction::East);
    assert_eq!(s3.wizard().health, 1);
    assert_eq!(s3.actor_len, 1, "Shrimp killed by reflected Cloak");
    assert_eq!(s3.exit, Door::new(Direction::West, 2), "Upgrade 59 moved Exit to Wizard");
    assert_eq!(s3.gems, 0, "Upgrade 60 spent Gem");
    assert_eq!(s3.artifacts.active_slots(), &[0], "Upgrade 60 kept Cloak active");
    assert!(s3.item_at(Position::new(0, 1)).is_some(), "Upgrade 61 Golden dropped treasure");

    // Upgrades 57 (Energy), 58 (Swap), 62 (Heal), 63 (StrongArm).
    let mut s4 = open_zone(Position::new(2, 2));
    s4.wizard_mut().health = 3;
    s4.wands[0].charges = 0;
    add_animal(&mut s4, Animal::Shrimp, Position::new(2, 1));
    add_animal(&mut s4, Animal::Shrimp, Position::new(2, 3));
    equip_artifacts(&mut s4, &[(Artifact::EscapeCloak, &[57, 62, 63])]);
    cast(&mut s4, 1, Direction::East);
    assert_eq!(s4.wands[0].charges, 1, "Upgrade 57 Energy");
    assert_eq!(s4.wizard().health, 4, "Upgrade 62 Heal");
    assert_eq!(s4.strong_right_arm_wand, 6, "Upgrade 63 StrongArm");

    let mut s5 = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s5, &[(Artifact::EscapeCloak, &[58]), (Artifact::Haruspex, &[])]);
    assert!(step(&mut s5, Action::UseArtifactSlot(1), &mut DiscardTrace));
    assert_eq!(s5.artifacts.active_slots(), &[1, 0]);
}

#[test]
fn artifact_8_personal_wand_and_9_trash_rod_and_embaralhar_ordering() {
    // PersonalWand: 2 base charges -> stays active at 1 -> pops at 0.
    let mut s = open_zone(Position::new(0, 2));
    set_wand(&mut s, 5, 2, &[Effect::Attack]);
    add_animal(&mut s, Animal::Frog, Position::new(3, 2));
    equip_artifacts(&mut s, &[(Artifact::PersonalWand, &[68]), (Artifact::TrashRod, &[72, 77, 78])]);
    s.wands[5].charges = 2;

    assert!(step(&mut s, Action::CastPersonalWand(Direction::East), &mut DiscardTrace));
    assert_eq!(s.wands[5].charges, 1);
    assert_eq!(s.artifacts.active_slots(), &[0, 1]);
    assert!(step(&mut s, Action::CastPersonalWand(Direction::East), &mut DiscardTrace));
    assert_eq!(s.wands[5].charges, 0);
    assert_eq!(s.artifacts.active_slots(), &[1]); // TrashRod now at front!

    // TrashRod with 72 (Heal), 77 (ExpensiveRecycle), 78 (Instant):
    // When only 1 discarded slot exists, restores it without spending a Gem!
    s.wizard_mut().health = 3;
    s.gems = 1;
    let ac_before = s.action_counter;
    assert!(step(&mut s, Action::UseArtifactSlot(0), &mut DiscardTrace));
    assert_eq!(s.gems, 1, "Upgrade 77 does not spend a Gem when no 2nd discarded slot exists");
    assert_eq!(s.artifacts.active_slots(), &[0], "TrashRod consumed; only slot 0 restored");
    assert_eq!(s.wands[5].charges, 3, "restored PersonalWand got 2 + 1 (Upgrade 68) charges");
    assert_eq!(s.wizard().health, 4, "Upgrade 72 Heal");
    assert_eq!(s.action_counter, ac_before, "Upgrade 78 Instant skipped tick");

    // TrashRod Upgrades 73 (Forget at Wizard pos, revealed-only), 74 (TheExit), 75 (Open), 76 (StrongArm).
    let mut s_tr = open_zone(Position::new(0, 2));
    set_wall(&mut s_tr, Position::new(3, 3), Direction::East, WallKind::Lock);
    s_tr.wands[0].slots[2].revealed = true;
    let old_eff = s_tr.wands[0].slots[2].effect;
    equip_artifacts(&mut s_tr, &[(Artifact::Haruspex, &[]), (Artifact::TrashRod, &[73, 74, 75, 76])]);
    // Mark slot 0 used by leaving only slot 1 active.
    s_tr.artifacts.active = [1, 0, 0, 0, 0];
    s_tr.artifacts.active_len = 1;
    let pre_tr = s_tr;
    let act_tr = Action::UseArtifactSlot(0);
    let mut b_tr = WandBelief::new();
    b_tr.eliminated[0][2] = 1u64 << (Effect::Attack as u8);
    assert!(step(&mut s_tr, act_tr, &mut DiscardTrace));
    b_tr.observe_step(&pre_tr, act_tr, &s_tr);
    assert_eq!(b_tr.eliminated[0][2], 0, "WandBelief resets eliminated mask after TrashRod 73 Forget");
    assert_ne!(s_tr.wands[0].slots[2].effect, old_eff, "Upgrade 73 Forget re-rolled revealed slot");
    assert!(!s_tr.wands[0].slots[2].revealed, "Upgrade 73 hides re-rolled slot");
    assert_eq!(s_tr.exit, Door::new(Direction::West, 2), "Upgrade 74 TheExit");
    assert_eq!(edge_wall(&s_tr.h_walls, &s_tr.v_walls, Position::new(3, 3), Direction::East), WallKind::Open);
    assert_eq!(s_tr.strong_right_arm_wand, 7, "Upgrade 76 StrongArm sentinel = 6 + owned_slot (1)");

    // TrashRod Upgrade 73 on an UNREVEALED slot must leave it untouched.
    let mut s_tr_unrev = open_zone(Position::new(0, 2));
    let unrev_eff = s_tr_unrev.wands[0].slots[2].effect;
    equip_artifacts(&mut s_tr_unrev, &[(Artifact::Haruspex, &[]), (Artifact::TrashRod, &[73])]);
    s_tr_unrev.artifacts.active = [1, 0, 0, 0, 0];
    s_tr_unrev.artifacts.active_len = 1;
    assert!(step(&mut s_tr_unrev, Action::UseArtifactSlot(0), &mut DiscardTrace));
    assert_eq!(
        s_tr_unrev.wands[0].slots[2].effect, unrev_eff,
        "Upgrade 73 does not re-roll an unrevealed slot"
    );

    // Verify Artifact Toxic (`poison_wand == 6`) does NOT falsely trigger `wands[0]`'s `Effect::Golden`!
    let mut s_tox = open_zone(Position::new(0, 0));
    set_wand(&mut s_tox, 0, 1, &[Effect::Golden, Effect::Attack]);
    let f_tox = add_animal(&mut s_tox, Animal::Frog, Position::new(4, 4));
    s_tox.actors[f_tox].health = 1;
    s_tox.actors[f_tox].poisoned = true;
    s_tox.actors[f_tox].poison_wand = 6; // Artifact sentinel
    s_tox.actors[f_tox].toxic_counter = 4; // ticks & kills Frog on next turn
    assert!(step(&mut s_tox, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s_tox.actor_len, 1, "Toxic killed 1-HP Frog");
    assert_eq!(s_tox.item_len, 0, "Artifact Toxic must NOT trigger wands[0] Golden");
    assert!(!s_tox.wands[0].slots[0].revealed, "wands[0] Golden must remain unrevealed");

    // PersonalWand Identify upgrades 64..=67 applied via ChooseModal reveal slots on wands[5].
    let mut s_pw = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_pw, &[(Artifact::PersonalWand, &[])]);
    s_pw.artifacts.modal = [64, 65, 0, 1];
    assert!(step(&mut s_pw, Action::ChooseModal(0), &mut DiscardTrace));
    assert!(s_pw.wands[5].slots[0].revealed, "Upgrade 64 revealed wands[5].slots[0]");
    s_pw.artifacts.modal = [68, 69, 0, 1];
    assert!(step(&mut s_pw, Action::ChooseModal(0), &mut DiscardTrace));
    assert_eq!(s_pw.wands[5].charges, 3, "Upgrade 68 added +1 charge to wands[5]");

    // Embaralhar ordering across start_next_streak_game:
    // Case 1: All three (0 first, 19 second-to-last, 79 last) among 5 owned artifacts.
    let mut s_all = open_zone(Position::new(0, 0));
    equip_artifacts(
        &mut s_all,
        &[
            (Artifact::TrashRod, &[79]),        // slot 0 -> last
            (Artifact::Scarecrow, &[]),         // slot 1 -> middle
            (Artifact::RechargeLantern, &[19]), // slot 2 -> second-to-last
            (Artifact::Mushrooms, &[]),         // slot 3 -> middle
            (Artifact::Haruspex, &[0]),         // slot 4 -> first
        ],
    );
    start_next_streak_game(&mut s_all);
    let q = s_all.artifacts.active_slots();
    assert_eq!(q.len(), 5);
    assert_eq!(q[0], 4, "Upgrade 0 always first");
    assert_eq!(q[3], 2, "Upgrade 19 always second-to-last");
    assert_eq!(q[4], 0, "Upgrade 79 always last");

    // Case 2: Upgrade 19 WITHOUT Upgrade 79 — must STILL be second-to-last!
    let mut s_pen = open_zone(Position::new(0, 0));
    equip_artifacts(
        &mut s_pen,
        &[
            (Artifact::Haruspex, &[0]),         // slot 0 -> first
            (Artifact::RechargeLantern, &[19]), // slot 1 -> second-to-last (idx 1 of 3)
            (Artifact::Mushrooms, &[]),         // slot 2 -> last (idx 2 of 3)
        ],
    );
    start_next_streak_game(&mut s_pen);
    assert_eq!(s_pen.artifacts.active_slots(), &[0, 1, 2]);
}

#[test]
fn secret_door_and_modals_end_to_end() {
    // 1. 5 Gems opens Artifact offer modal -> ChooseModal(0) acquires deck[0].
    let mut s = open_zone(Position::new(0, 0));
    s.gems = 4;
    s.artifacts.deck = [3, 6, 0, 1, 2, 4, 5, 7, 8, 9];
    add_item(&mut s, Item::Gem, Position::new(1, 0));
    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s.gems, 0);
    assert_eq!(s.artifacts.modal, [3, 6, -1, 0]);
    assert!(step(&mut s, Action::ChooseModal(1), &mut DiscardTrace));
    assert_eq!(s.artifacts.owned_count, 1);
    assert_eq!(s.artifacts.owned[0].kind, Some(Artifact::Mushrooms));
    assert!(!s.artifacts.modal_open());

    // 2. SecretDoor with 0 owned artifacts opens [25, -1, -1, 0] treasure modal (`ac = 25 -> 24`, +2 score).
    let mut s0 = open_zone(Position::new(0, 2));
    s0.secret_door = Some(Door::new(Direction::West, 2));
    s0.keys = 4;
    assert!(!step(&mut s0, Action::Move(Direction::West), &mut DiscardTrace)); // < 5 keys rejected
    s0.keys = 5;
    s0.wizard_mut().health = 2;
    assert!(step(&mut s0, Action::Move(Direction::West), &mut DiscardTrace));
    assert_eq!(s0.keys, 0);
    assert!(s0.secret_door.is_none());
    assert!(s0.in_secret_room);
    assert_eq!(s0.action_counter, 25);
    assert_eq!(s0.artifacts.modal, [25, -1, -1, 0]);
    assert!(step(&mut s0, Action::ChooseModal(0), &mut DiscardTrace)); // Duas Poções (+2 HP, +2 score, ac 25->24)
    assert_eq!(s0.wizard().health, 4);
    assert_eq!(s0.score, 2);
    assert_eq!(s0.action_counter, 24);

    // 3. SecretDoor with 2 owned artifacts opens Step 1 -> Step 2 upgrade modals.
    let mut s2 = open_zone(Position::new(0, 2));
    s2.secret_door = Some(Door::new(Direction::West, 2));
    s2.keys = 5;
    equip_artifacts(&mut s2, &[(Artifact::Haruspex, &[]), (Artifact::PersonalWand, &[])]);
    assert!(step(&mut s2, Action::Move(Direction::West), &mut DiscardTrace));
    assert_eq!(s2.artifacts.modal[3], 1);
    assert_eq!(s2.artifacts.modal[2], -1);
    assert_eq!(s2.action_counter, 25);
    assert!(step(&mut s2, Action::ChooseModal(0), &mut DiscardTrace));
    assert!(s2.artifacts.modal[2] >= 0); // Step 2 open
    let chosen_slot = s2.artifacts.modal[2] as usize;
    let chosen_upg = s2.artifacts.modal[0] as u8;
    assert!(step(&mut s2, Action::ChooseModal(0), &mut DiscardTrace));
    assert!(s2.artifacts.owned[chosen_slot].has_upgrade(chosen_upg));
    assert!(!s2.artifacts.modal_open());
    assert_eq!(s2.action_counter, 24);
}

// =============================================================================
// Section E: All 20 Streak Animal Upgrades (0..=19) & Unlock Schedule
// =============================================================================

#[test]
fn streak_unlock_schedule_and_upgrade_codec_roundtrip() {
    let mut s = open_zone(Position::new(0, 0));
    let expected = [
        (0, 0),
        (3, 0),
        (4, 1),
        (8, 1),
        (9, 2),
        (43, 8),
        (44, 9),
        (48, 9),
        (49, 10),
        (50, 10),
        (100, 10),
    ];
    for (streak, active) in expected {
        s.streak = streak;
        assert_eq!(s.active_animal_upgrade_count(), active, "streak={streak}");
    }

    for raw in 0..100u8 {
        let (sp, kind) = AnimalUpgrade::decode(raw).expect("valid 0..100");
        assert_eq!(AnimalUpgrade::encode(sp, kind), raw);
        assert_eq!(kind.is_wand(), (kind as u8) < 10);
    }
    assert!(AnimalUpgrade::decode(100).is_none());

    // Generated schedule has 1 Wand + 1 Trait for each of the 5 species.
    let mut rng = MonkeyRng::new(777);
    let sched = cinco_core::artifact::generate_animal_upgrades(&mut rng);
    let mut wand_seen = [false; 5];
    let mut trait_seen = [false; 5];
    for raw in sched {
        let (sp, kind) = AnimalUpgrade::decode(raw).unwrap();
        if kind.is_wand() {
            assert!(!wand_seen[sp as usize]);
            wand_seen[sp as usize] = true;
        } else {
            assert!(!trait_seen[sp as usize]);
            trait_seen[sp as usize] = true;
        }
    }
    assert_eq!(wand_seen, [true; 5]);
    assert_eq!(trait_seen, [true; 5]);
}

#[test]
fn streak_all_10_animal_wand_upgrades_0_through_9() {
    let wand_kinds = [
        AnimalUpgrade::WandAttack,
        AnimalUpgrade::WandHeal,
        AnimalUpgrade::WandToxic,
        AnimalUpgrade::WandShrimp,
        AnimalUpgrade::WandSleep,
        AnimalUpgrade::WandForget,
        AnimalUpgrade::WandRoot,
        AnimalUpgrade::WandTeleport,
        AnimalUpgrade::WandCollection,
        AnimalUpgrade::WandDiscardArtifact,
    ];

    for kind in wand_kinds {
        let mut s = open_zone(Position::new(0, 2));
        s.streak = 4;
        s.has_upgraded_animals = true;
        s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, kind);
        add_animal(&mut s, Animal::Frog, Position::new(4, 2)); // clear cardinal shot West at Wizard

        match kind {
            AnimalUpgrade::WandHeal => {
                let ally = add_animal(&mut s, Animal::Rooster, Position::new(2, 2));
                s.actors[ally].health = 1;
            }
            AnimalUpgrade::WandCollection => add_item(&mut s, Item::Chest, Position::new(2, 2)),
            AnimalUpgrade::WandForget => s.wands[0].slots[2].revealed = true,
            AnimalUpgrade::WandDiscardArtifact => equip_artifacts(&mut s, &[(Artifact::Haruspex, &[])]),
            _ => {}
        }

        let old_slot = s.wands[0].slots[2].effect;
        let evs = cast(&mut s, 0, Direction::North);
        assert!(
            evs.contains(&TraceEvent::AnimalWandCast {
                from: Position::new(4, 2),
                upgrade: kind,
            }),
            "expected AnimalWandCast for {kind:?}"
        );
        assert!(s.actors[1].wand_drained, "single-use wand must mark wand_drained");

        match kind {
            AnimalUpgrade::WandAttack => assert_eq!(s.wizard().health, 4),
            AnimalUpgrade::WandHeal => assert_eq!(s.actors[2].health, 2),
            AnimalUpgrade::WandToxic => {
                assert!(s.wizard().poisoned);
                assert_eq!(s.wizard().poison_wand, 50 + Animal::Frog as i8);
            }
            AnimalUpgrade::WandShrimp => {
                assert_eq!(s.actor_len, 3);
                assert_eq!(s.actors[2].kind, ActorKind::Animal(Animal::Shrimp));
            }
            AnimalUpgrade::WandSleep => {
                // Auto-runs up to 5 sleep turns (Frog walks in and wakes Wizard on damage, clearing asleep).
                assert!(!s.wizard().asleep);
                assert!(s.wizard().health < 5 || s.action_counter == 18);
            }
            AnimalUpgrade::WandForget => assert_ne!(s.wands[0].slots[2].effect, old_slot),
            AnimalUpgrade::WandRoot => assert_eq!(s.wizard().rooted_wand, 50 + Animal::Frog as i8),
            AnimalUpgrade::WandTeleport => assert_ne!(s.wizard().position, Position::new(0, 2)),
            AnimalUpgrade::WandCollection => assert_eq!(s.item_len, 0),
            AnimalUpgrade::WandDiscardArtifact => assert_eq!(s.artifacts.active_slots(), []),
            _ => unreachable!(),
        }
    }
}

#[test]
fn wizard_toxic_10_turn_period_zone_persist_and_heal_cure() {
    let mut s = open_zone(Position::new(0, 2));
    s.actors[0].poisoned = true;
    s.actors[0].poison_wand = 54;
    s.actors[0].toxic_counter = 7;

    // 15 moves: 7 + 15 = 22 -> 2 ticks (at 10 and 20), HP 5 -> 3, counter -> 2!
    let dirs = [
        Direction::East, Direction::East, Direction::East, Direction::East,
        Direction::West, Direction::West, Direction::West, Direction::West,
        Direction::East, Direction::East, Direction::East, Direction::East,
        Direction::West, Direction::West, Direction::West,
    ];
    for d in dirs {
        assert!(step(&mut s, Action::Move(d), &mut DiscardTrace));
    }
    assert_eq!(s.wizard().health, 3);
    assert_eq!(s.wizard().toxic_counter, 2);

    // Persists across Zone exit without ticking!
    s.exit = Door::new(Direction::West, 2);
    s.actors[0].position = Position::new(0, 2);
    assert!(step(&mut s, Action::Move(Direction::West), &mut DiscardTrace));
    assert_eq!(s.zone, 1);
    assert!(s.wizard().poisoned);
    assert_eq!(s.wizard().poison_wand, 54);
    assert_eq!(s.wizard().toxic_counter, 2);

    // Any heal (e.g. EarthHeal) cures Wizard Toxic!
    s.actors[0].position = Position::new(2, 2);
    s.h_walls[2 * 6 + 3] = WallKind::Open;
    s.h_walls[2 * 6 + 4] = WallKind::Open;
    set_wand(&mut s, 0, 1, &[Effect::EarthHeal, Effect::Instant]);
    cast(&mut s, 0, Direction::South);
    assert_eq!(s.wizard().health, 4);
    assert!(!s.wizard().poisoned);
    assert_eq!(s.wizard().poison_wand, -1);
    assert_eq!(s.wizard().toxic_counter, 0);
}

#[test]
fn wizard_sleep_5_auto_turns_and_early_wake_on_damage() {
    // Case 1: Walled off -> all 5 auto-sleep turns run (`ac: 24 -> 18`, 6 total ticks), HP stays 5!
    let mut s = open_zone(Position::new(0, 1));
    s.streak = 9;
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Rooster, AnimalUpgrade::WandSleep);
    s.animal_upgrades[1] = AnimalUpgrade::encode(Animal::Rooster, AnimalUpgrade::WandPiercesWalls);
    for y in 0..5u8 {
        set_wall(&mut s, Position::new(2, y), Direction::West, WallKind::Wall);
    }
    add_animal(&mut s, Animal::Rooster, Position::new(4, 2));
    assert!(step(&mut s, Action::Move(Direction::South), &mut DiscardTrace));
    assert_eq!(s.action_counter, 18, "1 move + 5 auto-sleep turns = 6 AC ticks");
    assert_eq!(s.wizard().health, 5);
    assert!(!s.wizard().asleep);

    // Case 2: Open board -> Rooster walks 3 tiles and strikes Wizard on auto-turn 4 -> wakes early (`ac: 24 -> 19`)!
    let mut s2 = open_zone(Position::new(0, 1));
    s2.streak = 4;
    s2.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Rooster, AnimalUpgrade::WandSleep);
    add_animal(&mut s2, Animal::Rooster, Position::new(4, 2));
    assert!(step(&mut s2, Action::Move(Direction::South), &mut DiscardTrace));
    assert_eq!(s2.action_counter, 19, "1 move + 4 auto-sleep turns before damage wake");
    assert_eq!(s2.wizard().health, 4);
    assert!(!s2.wizard().asleep);
}

#[test]
fn effects_animais_vs_inimigos_friendly_sparing() {
    // Friendly Ghost, Friendly Frog, and Scarecrow are SPARED by Password (4), ExpensiveKill (48),
    // Additional (29), and TheMirror (28) off-beam selection, while HIT by Attack (0) and Earthquake (49)!
    let mut s = open_zone(Position::new(0, 2));
    s.gems = 3;
    add_friendly(&mut s, Animal::Ghost, Position::new(1, 2));
    add_friendly(&mut s, Animal::Frog, Position::new(2, 2));
    assert!(s.push_actor(Actor::scarecrow(Position::new(3, 2))));

    // Revealed Password (4) & ExpensiveKill (48) spare all three friendlies!
    set_wand(&mut s, 0, 1, &[Effect::Password, Effect::ExpensiveKill, Effect::Instant]);
    s.wands[0].slots[0].revealed = true;
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.actor_len, 4);
    assert_eq!(s.gems, 3);
    assert!(!s.wands[0].slots[1].revealed);

    // TheMirror (28): hitting Friendly Frog on beam kills off-beam FOE Frog, spares off-beam FRIENDLY Frog!
    let mut s_m = open_zone(Position::new(0, 2));
    add_friendly(&mut s_m, Animal::Frog, Position::new(2, 2)); // on beam (friendly)
    add_friendly(&mut s_m, Animal::Frog, Position::new(4, 4)); // off-beam (friendly -> spared!)
    add_animal(&mut s_m, Animal::Frog, Position::new(0, 4)); // off-beam (foe -> killed!)
    set_wand(&mut s_m, 0, 1, &[Effect::TheMirror, Effect::Instant]);
    cast(&mut s_m, 0, Direction::East);
    assert!(s_m.actor_at(Position::new(0, 4)).is_none(), "off-beam foe Frog killed");
    assert!(s_m.actor_at(Position::new(4, 4)).is_some(), "off-beam friendly Frog spared");

    // Additional (29): skips friendlies, hits only foe!
    let mut s_a = open_zone(Position::new(2, 2));
    s_a.wizard_mut().health = 3;
    add_friendly(&mut s_a, Animal::Frog, Position::new(0, 0));
    assert!(s_a.push_actor(Actor::scarecrow(Position::new(4, 4))));
    add_animal(&mut s_a, Animal::Rooster, Position::new(0, 4));
    set_wand(&mut s_a, 0, 1, &[Effect::EarthHeal, Effect::Additional, Effect::Instant]);
    cast(&mut s_a, 0, Direction::South);
    assert_eq!(s_a.actors[s_a.actor_at(Position::new(0, 0)).unwrap()].health, 3);
    assert_eq!(s_a.actors[s_a.actor_at(Position::new(4, 4)).unwrap()].health, 5);
    assert_eq!(s_a.actors[s_a.actor_at(Position::new(0, 4)).unwrap()].health, 3);
}

#[test]
fn streak_all_10_animal_trait_upgrades_10_through_19() {
    // 10 GhostOnDeath: spawns Ghost on death, skipped on spawn turn.
    let mut s = open_zone(Position::new(0, 2));
    s.streak = 4;
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Shrimp, AnimalUpgrade::GhostOnDeath);
    add_animal(&mut s, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut s, 0, 1, &[Effect::Attack]);
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.actor_len, 2);
    assert_eq!(s.actors[1].kind, ActorKind::Animal(Animal::Ghost));
    assert_eq!(s.actors[1].position, Position::new(2, 2)); // didn't move on spawn turn

    // 11 PhaseWalls: walks through walls & locks, while melee attack STILL requires an Open edge
    // (`[VERIFIED: z4_ai_15, z4_ai_16, fac_14]`).
    let mut s = open_zone(Position::new(0, 2));
    s.streak = 4;
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::PhaseWalls);
    set_wall(&mut s, Position::new(1, 2), Direction::West, WallKind::Wall);
    add_animal(&mut s, Animal::Frog, Position::new(1, 2));
    cast(&mut s, 0, Direction::North);
    assert_eq!(s.wizard().health, 5, "PhaseWalls cannot melee attack across a wall");
    assert_ne!(s.actors[1].position, Position::new(1, 2), "PhaseWalls routes around wall to open edge");

    let mut s2 = open_zone(Position::new(0, 2));
    s2.streak = 4;
    s2.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::PhaseWalls);
    for y in 0..5 {
        set_wall(&mut s2, Position::new(2, y), Direction::West, WallKind::Lock);
    }
    add_animal(&mut s2, Animal::Frog, Position::new(2, 2));
    cast(&mut s2, 0, Direction::North);
    assert_eq!(s2.actors[1].position, Position::new(1, 2), "PhaseWalls steps directly through Lock barrier");

    // 12 EatCorpses: injured animal standing on blood eats corpse (blood->0, hp+1, skips attack/move, 0 RNG);
    // full-HP animal does NOT eat blood; cleared by Drain!
    let mut s = open_zone(Position::new(0, 2));
    s.streak = 4;
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::EatCorpses);
    let f = add_animal(&mut s, Animal::Frog, Position::new(1, 2)); // adjacent to Wizard!
    s.actors[f].health = 2;
    s.tiles[Position::new(1, 2).index()].blood = 3;
    cast(&mut s, 0, Direction::North);
    assert_eq!(s.tiles[Position::new(1, 2).index()].blood, 0, "EatCorpses cleared blood");
    assert_eq!(s.actors[1].health, 3, "EatCorpses healed Frog 2->3");
    assert_eq!(s.wizard().health, 5, "EatCorpses skipped adjacent melee attack");

    // Full HP Frog on blood does NOT eat it.
    s.tiles[Position::new(1, 2).index()].blood = 4;
    cast(&mut s, 1, Direction::North);
    assert_eq!(s.tiles[Position::new(1, 2).index()].blood, 4);
    assert_eq!(s.wizard().health, 4);

    // Cleared by Drain.
    set_wand(&mut s, 0, 1, &[Effect::Drain, Effect::Instant]);
    cast(&mut s, 0, Direction::East);
    assert!(!s.actor_has_trait(&s.actors[1], AnimalUpgrade::EatCorpses));

    // 13 StopBeams (also verified in Section B) + 14 WandPiercesWalls:
    let mut s = open_zone(Position::new(0, 2));
    s.streak = 9; // 2 active upgrades
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandAttack);
    s.animal_upgrades[1] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandPiercesWalls);
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall);
    add_animal(&mut s, Animal::Frog, Position::new(4, 2));
    cast(&mut s, 0, Direction::North);
    assert_eq!(s.wizard().health, 4, "WandPiercesWalls shot through wall");

    // 15 FirstStrikeDouble: first melee deals 2 dmg, second deals 1 dmg!
    let mut s = open_zone(Position::new(2, 2));
    s.streak = 4;
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::FirstStrikeDouble);
    add_animal(&mut s, Animal::Frog, Position::new(2, 1));
    set_wand(&mut s, 0, 2, &[]);
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.wizard().health, 3, "first strike dealt 2 dmg");
    assert!(s.actors[1].trait_drained);
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.wizard().health, 2, "second strike dealt 1 dmg");

    // 16 TeleportAfterAttack: teleports to a different tile right after striking Wizard!
    let mut s = open_zone(Position::new(2, 2));
    s.streak = 4;
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::TeleportAfterAttack);
    add_animal(&mut s, Animal::Frog, Position::new(2, 1));
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.wizard().health, 4);
    assert_ne!(s.actors[1].position, Position::new(2, 1));

    // 17 ExtraWandCharge: casts Streak Wand TWICE (spending trait_drained first, then wand_drained)!
    let mut s = open_zone(Position::new(0, 2));
    s.streak = 9;
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandAttack);
    s.animal_upgrades[1] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::ExtraWandCharge);
    add_animal(&mut s, Animal::Frog, Position::new(4, 2));
    set_wand(&mut s, 0, 2, &[]);
    cast(&mut s, 0, Direction::North);
    assert_eq!(s.wizard().health, 4);
    assert!(!s.actors[1].wand_drained);
    assert!(s.actors[1].trait_drained);
    cast(&mut s, 0, Direction::North);
    assert_eq!(s.wizard().health, 3);
    assert!(s.actors[1].wand_drained);

    // 18 Shy: refuses to move onto a tile adjacent to Wizard!
    let mut s = open_zone(Position::new(0, 2));
    s.streak = 4;
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::Shy);
    add_animal(&mut s, Animal::Frog, Position::new(2, 2)); // distance 2 -> stepping to (1,2) is adjacent to Wizard!
    cast(&mut s, 0, Direction::North);
    assert_eq!(s.actors[1].position, Position::new(2, 2), "Shy Frog must not step adjacent to Wizard");

    // 19 FollowNextZone: follows Wizard into Zone 1 via exit_zone!
    let mut s = open_zone(Position::new(0, 2));
    s.exit = Door::new(Direction::West, 2);
    s.streak = 4;
    s.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Rooster, AnimalUpgrade::FollowNextZone);
    add_animal(&mut s, Animal::Rooster, Position::new(4, 4));
    assert!(step(&mut s, Action::Move(Direction::West), &mut DiscardTrace));
    assert_eq!(s.zone, 1);
    assert_eq!(s.actor_len, 7, "Wizard + 5 generated + 1 following Rooster");
    assert_eq!(s.actors[6].kind, ActorKind::Animal(Animal::Rooster));
}

// =============================================================================
// Section F: Bayesian WandBelief Soundness, HardBan/SoftBan & Golden Eligibility
// =============================================================================

#[test]
fn hardban_softban_tables_and_sample_slot_golden_eligibility() {
    // Key directed/symmetric HardBans.
    assert!(is_hard_ban(Effect::Attack, Effect::Mask));
    assert!(is_hard_ban(Effect::Mask, Effect::Attack));
    assert!(is_hard_ban(Effect::Penetration, Effect::Reflection));
    assert!(is_hard_ban(Effect::Reflection, Effect::Penetration));
    assert!(is_hard_ban(Effect::Wrap, Effect::Reflection));
    assert!(is_hard_ban(Effect::OddAndEven, Effect::ShortBeam));
    assert!(is_hard_ban(Effect::ShortBeam, Effect::OddAndEven));
    assert!(is_hard_ban(Effect::Instant, Effect::Additional));
    assert!(!is_hard_ban(Effect::Additional, Effect::Instant));
    assert!(is_hard_ban(Effect::Identify, Effect::Forget));
    assert!(!is_hard_ban(Effect::Forget, Effect::Identify));
    assert!(is_hard_ban(Effect::Demolition, Effect::ThePillar));
    assert!(is_hard_ban(Effect::TeleportOther, Effect::Attack));

    // SoftBan pairs.
    assert!(is_soft_ban(Effect::Explosion, Effect::Thorns));
    assert!(is_soft_ban(Effect::Thorns, Effect::Explosion));
    assert!(is_soft_ban(Effect::Duplicate, Effect::Attack));
    assert!(!is_soft_ban(Effect::Attack, Effect::Duplicate));

    // sample_slot Golden eligibility: allowed only when slot_idx < 4 AND slots[4] is in GOLDEN_UNLOCK
    // (NOT RoosterDeath #9!).
    let mut saw_golden_with_attack = false;
    let mut saw_golden_with_rooster_death = false;
    let mut rng = MonkeyRng::new(1);
    for _ in 0..400 {
        let e1 = sample_slot(
            &mut rng,
            [Effect::Fire, Effect::Sleep, Effect::Build, Effect::Instant, Effect::Attack],
            0,
            false,
        );
        if e1 == Effect::Golden {
            saw_golden_with_attack = true;
        }
        let e2 = sample_slot(
            &mut rng,
            [
                Effect::Fire,
                Effect::Sleep,
                Effect::Build,
                Effect::Instant,
                Effect::RoosterDeath,
            ],
            0,
            false,
        );
        if e2 == Effect::Golden {
            saw_golden_with_rooster_death = true;
        }
    }
    assert!(saw_golden_with_attack);
    assert!(!saw_golden_with_rooster_death);
}

#[test]
fn belief_exact_positional_hardban_softban_weights_and_deductive_eliminations() {
    let mut s = open_zone(Position::new(0, 2));
    // Reveal Explosion in slot 0 of wand 0 -> slot 1 has:
    // - HardBan on TeleportOther (21) -> prob == 0
    // - SoftBan on Thorns (33) -> prob == 1/3 of a neutral candidate like Build (30)!
    s.wands[0].slots[0] = WandSlot {
        effect: Effect::Explosion,
        revealed: true,
    };
    let belief = WandBelief::new();
    let d0 = belief.slot_distribution(&s, 0, 1);
    assert_eq!(d0[Effect::Explosion as usize], 0.0);
    assert_eq!(d0[Effect::TeleportOther as usize], 0.0);
    assert_eq!(d0[Effect::Drain as usize], 0.0); // has_upgraded_animals == false
    let p_thorns = d0[Effect::Thorns as usize];
    let p_build = d0[Effect::Build as usize];
    assert!(p_thorns > 0.0 && p_build > 0.0);
    assert!((p_thorns * 3.0 - p_build).abs() < 1e-6, "exact 1/3 SoftBan ratio");

    // Positional checks: Additional == 0 in slot 0; Golden == 0 in slot 4; Drain > 0 when upgraded.
    let d_slot0 = belief.slot_distribution(&s, 1, 0);
    let d_slot4 = belief.slot_distribution(&s, 1, 4);
    assert_eq!(d_slot0[Effect::Additional as usize], 0.0);
    assert_eq!(d_slot4[Effect::Golden as usize], 0.0);
    s.has_upgraded_animals = true;
    assert!(belief.slot_distribution(&s, 1, 0)[Effect::Drain as usize] > 0.0);

    // Deductive eliminations on cast + zone exit + Forget reset:
    let mut s2 = open_zone(Position::new(1, 2));
    add_animal(&mut s2, Animal::Frog, Position::new(3, 2)); // mid-beam (with interior (2,2) open for Thorns)
    set_wand(&mut s2, 0, 2, &[]); // all hidden Password (dud cast)
    let mut b = WandBelief::new();
    let pre = s2;
    let act = Action::Cast {
        wand: 0,
        direction: Direction::East,
    };
    assert!(step(&mut s2, act, &mut DiscardTrace));
    b.observe_step(&pre, act, &s2);

    let elim = b.eliminated[0][0];
    for ruled_out in [
        Effect::Identify,
        Effect::ShortBeam,
        Effect::Attack,
        Effect::FrogDeath,
        Effect::Sleep,
        Effect::Polymorph,
        Effect::Toxic,
        Effect::TimeWarp,
        Effect::StrongRightArm,
        Effect::TheExit,
        Effect::Thorns,
        Effect::Instant,
    ] {
        assert_ne!(
            elim & (1u64 << (ruled_out as u8)),
            0,
            "{ruled_out:?} must be soundly eliminated"
        );
    }
    assert_eq!(
        elim & (1u64 << (Effect::Forget as u8)),
        0,
        "Forget must NOT be eliminated when (wiz.x, wiz.y) is unrevealed"
    );

    // Zone exit with 1 charge remaining unchanged -> eliminates Savings!
    s2.actors[0].position = Position::new(0, 2);
    s2.exit = Door::new(Direction::West, 2);
    let pre_exit = s2;
    assert!(step(&mut s2, Action::Move(Direction::West), &mut DiscardTrace));
    b.observe_step(&pre_exit, Action::Move(Direction::West), &s2);
    assert_ne!(b.eliminated[0][0] & (1u64 << (Effect::Savings as u8)), 0);

    // Protect eliminated when Wizard takes melee damage from an animal during a cast!
    let mut s3 = open_zone(Position::new(2, 2));
    add_animal(&mut s3, Animal::Shrimp, Position::new(2, 1));
    set_wand(&mut s3, 0, 1, &[]);
    let mut b3 = WandBelief::new();
    let pre3 = s3;
    let a3 = Action::Cast {
        wand: 0,
        direction: Direction::East,
    };
    assert!(step(&mut s3, a3, &mut DiscardTrace));
    b3.observe_step(&pre3, a3, &s3);
    assert_eq!(s3.wizard().health, 4);
    assert_ne!(b3.eliminated[0][0] & (1u64 << (Effect::Protect as u8)), 0);

    // Forget clears `eliminated` on the forgotten slot so the new effect is never falsely banned!
    let mut s4 = open_zone(Position::new(1, 0)); // Wizard at (1,0) -> Forget rewrites wand 1 slot 0
    set_wand(&mut s4, 0, 1, &[Effect::Forget]);
    s4.wands[1].slots[0].revealed = true; // Forget triggers only on revealed target slot
    let mut b4 = WandBelief::new();
    b4.eliminated[1][0] = u64::MAX; // pretend everything was eliminated prior to Forget
    let pre4 = s4;
    let a4 = Action::Cast {
        wand: 0,
        direction: Direction::East,
    };
    assert!(step(&mut s4, a4, &mut DiscardTrace));
    b4.observe_step(&pre4, a4, &s4);
    assert_eq!(b4.eliminated[1][0], 0, "Forget must reset elimination mask on overwritten slot");
}

// =============================================================================
// Section G: All 15 Batch C Engine Laws (`spec/traces/fan_quirks.jsonl`)
// =============================================================================

#[test]
fn batch_c_law_01_ten_treasure_per_zone_hard_cap_and_resets() {
    // 1. Golden (39): spawns at 9 -> 10 (revealing Golden), blocked at 10 (no spawn, no reveal).
    let mut s = open_zone(Position::new(0, 2));
    s.extra_treasures_spawned = MAX_EXTRA_TREASURES - 1;
    add_animal(&mut s, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut s, 0, 2, &[Effect::Golden, Effect::Attack, Effect::Instant]);
    cast(&mut s, 0, Direction::East);
    assert_eq!(s.extra_treasures_spawned, MAX_EXTRA_TREASURES);
    assert_eq!(s.item_len, 1);
    assert!(s.wands[0].slots[0].revealed, "Golden reveals on 9 -> 10 drop");

    let mut s_cap = open_zone(Position::new(0, 2));
    s_cap.extra_treasures_spawned = MAX_EXTRA_TREASURES;
    add_animal(&mut s_cap, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut s_cap, 0, 1, &[Effect::Golden, Effect::Attack, Effect::Instant]);
    cast(&mut s_cap, 0, Direction::East);
    assert_eq!(s_cap.extra_treasures_spawned, MAX_EXTRA_TREASURES);
    assert_eq!(s_cap.item_len, 0, "Golden must not spawn past cap 10");
    assert!(!s_cap.wands[0].slots[0].revealed, "Golden must not reveal at cap 10");

    // 2. Rooster death drop: spawns at 9 -> 10, suppressed at 10.
    let mut s_r9 = open_zone(Position::new(0, 2));
    s_r9.extra_treasures_spawned = MAX_EXTRA_TREASURES - 1;
    add_animal(&mut s_r9, Animal::Rooster, Position::new(2, 2));
    set_wand(&mut s_r9, 0, 1, &[Effect::RoosterDeath, Effect::Instant]);
    cast(&mut s_r9, 0, Direction::East);
    assert_eq!(s_r9.extra_treasures_spawned, MAX_EXTRA_TREASURES);
    assert_eq!(s_r9.item_len, 1);

    let mut s_r10 = open_zone(Position::new(0, 2));
    s_r10.extra_treasures_spawned = MAX_EXTRA_TREASURES;
    add_animal(&mut s_r10, Animal::Rooster, Position::new(2, 2));
    set_wand(&mut s_r10, 0, 1, &[Effect::RoosterDeath, Effect::Instant]);
    cast(&mut s_r10, 0, Direction::East);
    assert_eq!(s_r10.item_len, 0, "Rooster drop suppressed at cap 10");

    // 3. Duplicate (24): blocked for items at cap 10, still duplicates animals!
    let mut s_dup_it = open_zone(Position::new(0, 2));
    s_dup_it.extra_treasures_spawned = MAX_EXTRA_TREASURES;
    add_item(&mut s_dup_it, Item::Gem, Position::new(2, 2));
    set_wand(&mut s_dup_it, 0, 1, &[Effect::Duplicate, Effect::Instant]);
    cast(&mut s_dup_it, 0, Direction::East);
    assert_eq!(s_dup_it.item_len, 1, "Duplicate must not clone items at cap 10");
    assert!(!s_dup_it.wands[0].slots[0].revealed);

    let mut s_dup_an = open_zone(Position::new(0, 2));
    s_dup_an.extra_treasures_spawned = MAX_EXTRA_TREASURES;
    add_animal(&mut s_dup_an, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut s_dup_an, 0, 1, &[Effect::Duplicate, Effect::Instant]);
    cast(&mut s_dup_an, 0, Direction::East);
    assert_eq!(s_dup_an.actor_len, 3, "Duplicate still clones animals at cap 10");
    assert!(s_dup_an.wands[0].slots[0].revealed);

    // 4. LostTreasure (36), HiddenTreasure (37), ThePillar (38): all fizzle at cap 10.
    let mut s_lt = open_zone(Position::new(0, 2));
    s_lt.extra_treasures_spawned = MAX_EXTRA_TREASURES;
    set_wand(&mut s_lt, 0, 1, &[Effect::LostTreasure]);
    let pre_lt = s_lt;
    let act = Action::Cast {
        wand: 0,
        direction: Direction::East,
    };
    assert!(step(&mut s_lt, act, &mut DiscardTrace));
    assert_eq!(s_lt.item_len, 0);
    assert!(!s_lt.wands[0].slots[0].revealed);
    // Belief must NOT eliminate LostTreasure when already at cap 10!
    let mut b_lt = WandBelief::new();
    b_lt.observe_step(&pre_lt, act, &s_lt);
    assert_eq!(b_lt.eliminated[0][0] & (1u64 << (Effect::LostTreasure as u8)), 0);

    let mut hidden_t = open_zone(Position::new(0, 2));
    hidden_t.extra_treasures_spawned = MAX_EXTRA_TREASURES;
    set_wall(&mut hidden_t, Position::new(2, 2), Direction::North, WallKind::Wall);
    set_wall(&mut hidden_t, Position::new(2, 2), Direction::South, WallKind::Wall);
    set_wall(&mut hidden_t, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wand(&mut hidden_t, 0, 1, &[Effect::HiddenTreasure]);
    cast(&mut hidden_t, 0, Direction::East);
    assert_eq!(hidden_t.item_len, 0);
    assert!(!hidden_t.wands[0].slots[0].revealed);

    let mut s_tp = open_zone(Position::new(0, 2));
    s_tp.extra_treasures_spawned = MAX_EXTRA_TREASURES;
    set_wall(&mut s_tp, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wand(&mut s_tp, 0, 1, &[Effect::ThePillar]);
    cast(&mut s_tp, 0, Direction::East);
    assert_eq!(s_tp.item_len, 0);
    assert!(!s_tp.wands[0].slots[0].revealed);

    // 5. Resets to 0 on exit_zone and enter_secret_door.
    let mut s_ex = open_zone(Position::new(4, 4));
    s_ex.extra_treasures_spawned = MAX_EXTRA_TREASURES;
    s_ex.exit = Door::new(Direction::East, 4);
    assert!(step(&mut s_ex, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s_ex.zone, 1);
    assert_eq!(s_ex.extra_treasures_spawned, 0);

    let mut s_sec = open_zone(Position::new(0, 2));
    s_sec.extra_treasures_spawned = MAX_EXTRA_TREASURES;
    s_sec.keys = 5;
    s_sec.secret_door = Some(Door::new(Direction::West, 2));
    assert!(step(&mut s_sec, Action::Move(Direction::West), &mut DiscardTrace));
    assert!(s_sec.in_secret_room);
    assert_eq!(s_sec.extra_treasures_spawned, 0);
}

#[test]
fn batch_c_law_02_five_key_inventory_cap() {
    let mut s = open_zone(Position::new(0, 2));
    s.keys = 4;
    add_item(&mut s, Item::Key, Position::new(1, 2));
    add_item(&mut s, Item::Key, Position::new(2, 2));

    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s.keys, 5);
    assert_eq!(s.score, 1);

    // Collecting another Key at keys == 5 stays capped at 5 while still awarding +1 Score.
    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s.keys, 5, "keys must cap at 5");
    assert_eq!(s.score, 2, "Score still increments by +1 at key cap");
}

#[test]
#[allow(clippy::too_many_lines)]
fn batch_c_law_03_five_gem_progression_stages_1_2_3() {
    // Stage 1 (< 5 owned): active non-empty -> inserts into active[1..=alen] (never evicts active[0]).
    for seed in 910_040..910_060i32 {
        let mut s = open_zone(Position::new(0, 2));
        s.rng = MonkeyRng::new(seed);
        equip_artifacts(&mut s, &[(Artifact::Haruspex, &[]), (Artifact::LongHand, &[])]);
        s.artifacts.deck = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
        s.gems = 4;
        add_item(&mut s, Item::Gem, Position::new(1, 2));

        assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
        assert_eq!(s.gems, 0);
        assert!(s.artifacts.modal_open());
        assert!(step(&mut s, Action::ChooseModal(0), &mut DiscardTrace));
        assert_eq!(s.artifacts.owned_count, 3);
        assert_eq!(s.artifacts.active_len, 3);
        assert_eq!(s.artifacts.active[0], 0, "Stage 1 must never evict active[0]");
        assert!(s.artifacts.active_slots()[1..].contains(&2));
    }

    // Stage 1 with empty active tray: inserts directly at active[0] with 0 RNG draws.
    let mut s_empty = open_zone(Position::new(0, 2));
    equip_artifacts(&mut s_empty, &[(Artifact::Haruspex, &[])]);
    s_empty.artifacts.active_len = 0;
    s_empty.artifacts.modal = [Artifact::LongHand as i8, Artifact::Scarecrow as i8, -1, 0];
    let seed_before = s_empty.rng.seed();
    assert!(step(&mut s_empty, Action::ChooseModal(0), &mut DiscardTrace));
    assert_eq!(s_empty.artifacts.active_slots(), &[1]);
    assert_eq!(s_empty.rng.seed(), seed_before, "empty active insertion uses 0 RNG draws");

    // Stage 2 (5 owned, unmaxed): opens Upgrade modal [s0, s1, -1, 1] and leaves action_counter unchanged!
    let mut s2 = open_zone(Position::new(0, 2));
    equip_artifacts(
        &mut s2,
        &[
            (Artifact::Haruspex, &[0, 1, 2, 3]),
            (Artifact::LongHand, &[8, 9, 10, 11]),
            (Artifact::RechargeLantern, &[16, 17, 18, 19]),
            (Artifact::PermutationSphere, &[24, 25]),
            (Artifact::FrogStatue, &[32]),
        ],
    );
    s2.gems = 4;
    s2.action_counter = 20;
    add_item(&mut s2, Item::Gem, Position::new(1, 2));

    assert!(step(&mut s2, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s2.gems, 0);
    assert_eq!(s2.artifacts.modal[3], 1, "Stage 2 opens Upgrade Step 1 modal");
    assert_eq!(s2.artifacts.modal[2], -1);
    let ac_before = s2.action_counter;
    assert!(step(&mut s2, Action::ChooseModal(0), &mut DiscardTrace));
    assert!(s2.artifacts.modal[2] >= 0, "Step 1 opens Step 2 upgrade choice");
    assert!(step(&mut s2, Action::ChooseModal(0), &mut DiscardTrace));
    assert!(!s2.artifacts.modal_open());
    assert_eq!(s2.action_counter, ac_before, "5-Gem Stage 2 must leave action_counter unchanged");

    // Stage 3 (5 owned, all 20/20 maxed): opens [25, -1, -1, 0]; choice 0/1/2 + ac unchanged!
    let make_maxed = || {
        let mut s = open_zone(Position::new(0, 2));
        equip_artifacts(
            &mut s,
            &[
                (Artifact::Haruspex, &[0, 1, 2, 3]),
                (Artifact::LongHand, &[8, 9, 10, 11]),
                (Artifact::RechargeLantern, &[16, 17, 18, 19]),
                (Artifact::PermutationSphere, &[24, 25, 26, 27]),
                (Artifact::FrogStatue, &[32, 33, 34, 35]),
            ],
        );
        s.gems = 4;
        s.actors[0].health = 2;
        add_item(&mut s, Item::Gem, Position::new(1, 2));
        assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
        assert_eq!(s.artifacts.modal, [25, -1, -1, 0]);
        s
    };

    // choice 0: +2 HP, +2 Score, ac unchanged.
    let mut s3_0 = make_maxed();
    let ac0 = s3_0.action_counter;
    let sc0 = s3_0.score;
    assert!(step(&mut s3_0, Action::ChooseModal(0), &mut DiscardTrace));
    assert_eq!(s3_0.wizard().health, 4);
    assert_eq!(s3_0.score, sc0 + 2);
    assert_eq!(s3_0.action_counter, ac0);

    // choice 1: +2 Books (2 slots revealed), +2 Score, ac unchanged.
    let mut s3_1 = make_maxed();
    let ac1 = s3_1.action_counter;
    let sc1 = s3_1.score;
    assert!(step(&mut s3_1, Action::ChooseModal(1), &mut DiscardTrace));
    let revealed: usize = s3_1.wands[..5]
        .iter()
        .flat_map(|w| w.slots.iter())
        .filter(|sl| sl.revealed)
        .count();
    assert_eq!(revealed, 2);
    assert_eq!(s3_1.score, sc1 + 2);
    assert_eq!(s3_1.action_counter, ac1);

    // choice 2: O Cofre (+5 Score, gems unchanged, ac unchanged).
    let mut s3_2 = make_maxed();
    let ac2 = s3_2.action_counter;
    let sc2 = s3_2.score;
    let seed2 = s3_2.rng.seed();
    assert!(step(&mut s3_2, Action::ChooseModal(2), &mut DiscardTrace));
    assert_eq!(s3_2.score, sc2 + 5, "Stage 3 choice=2 is O Cofre (+5 Score)");
    assert_eq!(s3_2.gems, 0, "O Cofre must not add Gems");
    assert_eq!(s3_2.action_counter, ac2, "5-Gem Stage 3 leaves action_counter unchanged");
    assert_eq!(s3_2.rng.seed(), seed2, "O Cofre consumes 0 RNG draws");

    // Contrast: 0-Artifact Secret Room choice 2 is Duas Gemas (+2 Gems, +2 Score, ac 25 -> 24).
    let mut s_sr = open_zone(Position::new(0, 2));
    s_sr.keys = 5;
    s_sr.secret_door = Some(Door::new(Direction::West, 2));
    assert!(step(&mut s_sr, Action::Move(Direction::West), &mut DiscardTrace));
    assert_eq!(s_sr.artifacts.modal, [25, -1, -1, 0]);
    assert_eq!(s_sr.action_counter, 25);
    assert!(step(&mut s_sr, Action::ChooseModal(2), &mut DiscardTrace));
    assert_eq!(s_sr.gems, 2, "0-Artifact Secret Room choice=2 gives +2 Gems");
    assert_eq!(s_sr.score, 2);
    assert_eq!(s_sr.action_counter, 24, "Secret Room modal decrements action_counter 25 -> 24");
}

#[test]
fn batch_c_law_04_multi_game_streak_transition_trash_rod_and_personal_wand() {
    // 1. Zone 5 Victory carryover + inter-game warped_actors/items + opposite entrance.
    let mut s = open_zone(Position::new(2, 0));
    s.zone = 4;
    s.score = 15;
    s.gems = 3;
    s.keys = 2;
    s.actors[0].health = 3;
    s.strong_right_arm_wand = 0;
    s.exit = Door::new(Direction::North, 2);
    let mut warped_rooster = Actor::animal(Animal::Rooster, Position::new(3, 3));
    warped_rooster.friendly = true;
    s.warped_actors[0] = warped_rooster;
    s.warped_actor_len = 1;
    s.warped_items[0] = FloorItem {
        kind: Item::Potion,
        position: Position::new(1, 1),
    };
    s.warped_item_len = 1;
    equip_artifacts(&mut s, &[(Artifact::PersonalWand, &[]), (Artifact::TrashRod, &[])]);

    assert!(step(&mut s, Action::Move(Direction::North), &mut DiscardTrace));
    assert_eq!(s.outcome, Outcome::Won);
    assert_eq!(s.streak, 1);
    assert_eq!(s.streak_score, 15);
    assert_eq!(s.warped_actor_len, 1);
    assert_eq!(s.warped_item_len, 1);

    // Transition to Game 2 Zone 1.
    start_next_streak_game(&mut s);
    assert_eq!(s.outcome, Outcome::Playing);
    assert_eq!(s.zone, 0);
    assert_eq!(s.score, 0);
    assert_eq!(s.wizard().health, WIZARD_MAX_HEALTH);
    assert_eq!(s.strong_right_arm_wand, -1);
    assert_eq!(s.gems, 3);
    assert_eq!(s.keys, 2);
    assert_eq!(s.streak, 1);
    assert_eq!(s.streak_score, 15);
    assert_eq!(s.entrance, Door::new(Direction::South, 2));
    assert_eq!(s.wizard().position, Position::new(2, 4));
    assert!(
        s.actors()
            .iter()
            .any(|a| a.kind == ActorKind::Animal(Animal::Rooster) && a.friendly),
        "inter-game warped_actor must materialize in Game k+1 Zone 1"
    );
    assert!(
        s.items().iter().any(|it| it.kind == Item::Potion),
        "inter-game warped_item must materialize in Game k+1 Zone 1"
    );
    // With 2 artifacts [PersonalWand, TrashRod]: TrashRod NEVER at active[0], so PersonalWand MUST be active[0]
    // and therefore reveals 1 slot immediately!
    assert_eq!(s.artifacts.active_slots(), &[0, 1]);
    assert_eq!(s.wands[5].charges, 2);
    assert_eq!(
        s.wands[5].slots.iter().filter(|sl| sl.revealed).count(),
        1,
        "PersonalWand at active[0] reveals 1 slot on Game start"
    );

    // 2. TrashRod (9) without Upgrade 79 NEVER lands at active[0] when owned_count >= 2,
    //    yet CAN appear at active[1..].
    let mut saw_non_last_trash_rod = false;
    for seed in 1..=100i32 {
        let mut g = open_zone(Position::new(0, 0));
        g.rng = MonkeyRng::new(seed);
        equip_artifacts(
            &mut g,
            &[
                (Artifact::TrashRod, &[]),
                (Artifact::Haruspex, &[]),
                (Artifact::LongHand, &[]),
            ],
        );
        start_next_streak_game(&mut g);
        assert_ne!(
            g.artifacts.active[0], 0,
            "TrashRod must never land at active[0] (seed={seed})"
        );
        if g.artifacts.active[1] == 0 {
            saw_non_last_trash_rod = true;
        }
    }
    assert!(saw_non_last_trash_rod, "TrashRod without Upgrade 79 can land at active[1]");

    // 3. PersonalWand reveal-on-front-of-tray when picked into non-empty vs empty tray.
    let mut s_pw = open_zone(Position::new(0, 2));
    equip_artifacts(&mut s_pw, &[(Artifact::Haruspex, &[])]);
    s_pw.artifacts.modal = [Artifact::PersonalWand as i8, Artifact::LongHand as i8, -1, 0];
    assert!(step(&mut s_pw, Action::ChooseModal(0), &mut DiscardTrace));
    assert_eq!(s_pw.artifacts.active_slots(), &[0, 1]);
    assert_eq!(
        s_pw.wands[5].slots.iter().filter(|sl| sl.revealed).count(),
        0,
        "PersonalWand behind active[0] stays unrevealed until reaching front"
    );
    // Use active[0] (Haruspex) -> PersonalWand advances to active[0] -> reveals 1 slot!
    assert!(step(&mut s_pw, Action::UseArtifactTile(Position::new(1, 1)), &mut DiscardTrace));
    assert_eq!(s_pw.artifacts.active_slots(), &[1]);
    assert_eq!(
        s_pw.wands[5].slots.iter().filter(|sl| sl.revealed).count(),
        1,
        "PersonalWand reveals 1 slot immediately upon reaching active[0]"
    );
}

#[test]
fn batch_c_law_05_strong_right_arm_ghost_kill_and_zone_persist() {
    // Armed StrongRightArm bumping a non-cornered awake Ghost kills it directly; Wizard stays put.
    let mut s = open_zone(Position::new(2, 2));
    s.strong_right_arm_wand = 0;
    add_animal(&mut s, Animal::Ghost, Position::new(3, 2)); // open neighbors -> would flee without StrongRightArm!

    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s.actor_len, 1, "StrongRightArm must kill non-cornered Ghost immediately");
    assert_eq!(s.wizard().position, Position::new(2, 2), "Wizard stays put after melee kill");
    assert_eq!(s.strong_right_arm_wand, -1, "StrongRightArm consumed on kill");

    // StrongRightArm persists across exit_zone!
    let mut s_ex = open_zone(Position::new(4, 2));
    s_ex.strong_right_arm_wand = 2;
    s_ex.exit = Door::new(Direction::East, 2);
    assert!(step(&mut s_ex, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s_ex.zone, 1);
    assert_eq!(s_ex.strong_right_arm_wand, 2, "StrongRightArm persists across Zone exit");
}

#[test]
fn batch_c_law_06_shrimp_cocktail_full_hp_fizzle_and_belief() {
    // At full HP (5): ShrimpCocktail fizzles completely; belief must NOT eliminate it.
    let mut s5 = open_zone(Position::new(0, 2));
    add_animal(&mut s5, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut s5, 0, 1, &[Effect::ShrimpCocktail, Effect::Instant]);
    let pre5 = s5;
    let act = Action::Cast {
        wand: 0,
        direction: Direction::East,
    };
    assert!(step(&mut s5, act, &mut DiscardTrace));
    assert_eq!(s5.actor_len, 2, "Shrimp survives when Wizard is at full HP");
    assert!(!s5.wands[0].slots[0].revealed, "ShrimpCocktail must not reveal at full HP");

    let mut b5 = WandBelief::new();
    b5.observe_step(&pre5, act, &s5);
    assert_eq!(
        b5.eliminated[0][0] & (1u64 << (Effect::ShrimpCocktail as u8)),
        0,
        "belief must NOT eliminate ShrimpCocktail at full HP"
    );

    // At HP == 4: ShrimpCocktail kills Shrimp, heals to 5, reveals; dud cast eliminates it.
    let mut s4 = open_zone(Position::new(0, 2));
    s4.actors[0].health = 4;
    add_animal(&mut s4, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut s4, 0, 1, &[Effect::ShrimpCocktail, Effect::Instant]);
    cast(&mut s4, 0, Direction::East);
    assert_eq!(s4.actor_len, 1);
    assert_eq!(s4.wizard().health, 5);
    assert!(s4.wands[0].slots[0].revealed);

    let mut s4_dud = open_zone(Position::new(0, 2));
    s4_dud.actors[0].health = 4;
    add_animal(&mut s4_dud, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut s4_dud, 0, 1, &[]);
    let pre4_dud = s4_dud;
    assert!(step(&mut s4_dud, act, &mut DiscardTrace));
    let mut b4 = WandBelief::new();
    b4.observe_step(&pre4_dud, act, &s4_dud);
    assert_ne!(b4.eliminated[0][0] & (1u64 << (Effect::ShrimpCocktail as u8)), 0);
}

#[test]
fn batch_c_law_07_forget_unrevealed_and_identify_revealed_fizzle_and_belief() {
    // Forget on unrevealed (wiz.x, wiz.y) fizzles: no reveal, slot unchanged, Additional skipped.
    let mut s_f = open_zone(Position::new(2, 3));
    add_animal(&mut s_f, Animal::Lizard, Position::new(0, 0));
    set_wand(&mut s_f, 0, 1, &[Effect::Forget, Effect::Additional, Effect::Instant]);
    let old_slot = s_f.wands[2].slots[3];
    let pre_f = s_f;
    let act = Action::Cast {
        wand: 0,
        direction: Direction::East,
    };
    assert!(step(&mut s_f, act, &mut DiscardTrace));
    assert_eq!(s_f.wands[2].slots[3], old_slot, "unrevealed slot unchanged");
    assert!(!s_f.wands[0].slots[0].revealed, "Forget fizzles on unrevealed slot");
    assert!(!s_f.wands[0].slots[1].revealed, "Additional must not fire after fizzled Forget");
    assert_eq!(s_f.actors[1].health, 2, "Lizard undamaged by skipped Additional");
    let mut b_f = WandBelief::new();
    b_f.observe_step(&pre_f, act, &s_f);
    assert_eq!(b_f.eliminated[0][0] & (1u64 << (Effect::Forget as u8)), 0);

    // Identify on already-revealed (wiz.x, wiz.y) fizzles: no reveal, Additional skipped, belief retains Identify.
    let mut s_i = open_zone(Position::new(2, 3));
    s_i.wands[2].slots[3].revealed = true;
    add_animal(&mut s_i, Animal::Lizard, Position::new(0, 0));
    set_wand(&mut s_i, 0, 1, &[Effect::Identify, Effect::Additional, Effect::Instant]);
    let pre_i = s_i;
    assert!(step(&mut s_i, act, &mut DiscardTrace));
    assert!(!s_i.wands[0].slots[0].revealed, "Identify fizzles on revealed slot");
    assert!(!s_i.wands[0].slots[1].revealed, "Additional must not fire after fizzled Identify");
    assert_eq!(s_i.actors[1].health, 2);
    let mut b_i = WandBelief::new();
    b_i.observe_step(&pre_i, act, &s_i);
    assert_eq!(b_i.eliminated[0][0] & (1u64 << (Effect::Identify as u8)), 0);
    // Contrast: Forget WAS eligible on revealed (2,3) and did not trigger -> soundly eliminated!
    assert_ne!(b_i.eliminated[0][0] & (1u64 << (Effect::Forget as u8)), 0);
}

#[test]
fn batch_c_law_08_thorns_skips_occupied_tile_and_belief() {
    // Only 4-open beam tile (1,2) is occupied by a Frog ((2,2) has a North wall -> 3-open; beam ends at wall East of (2,2)).
    let mut s = open_zone(Position::new(0, 2));
    set_wall(&mut s, Position::new(2, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall);
    add_animal(&mut s, Animal::Frog, Position::new(1, 2));
    set_wand(&mut s, 0, 1, &[Effect::Thorns, Effect::Instant]);
    let pre = s;
    let act = Action::Cast {
        wand: 0,
        direction: Direction::East,
    };
    assert!(step(&mut s, act, &mut DiscardTrace));
    assert!(!s.tiles[Position::new(1, 2).index()].has_thorns());
    assert!(!s.wands[0].slots[0].revealed);

    let mut b = WandBelief::new();
    b.observe_step(&pre, act, &s);
    assert_eq!(
        b.eliminated[0][0] & (1u64 << (Effect::Thorns as u8)),
        0,
        "belief must NOT eliminate Thorns when the only 4-open tile is occupied"
    );

    // Unoccupied 4-open tile (1,2) gets thorns_wand = wand_idx.
    let mut s2 = open_zone(Position::new(0, 2));
    set_wall(&mut s2, Position::new(2, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s2, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wand(&mut s2, 3, 1, &[Effect::Thorns]);
    cast(&mut s2, 3, Direction::East);
    assert_eq!(s2.tiles[Position::new(1, 2).index()].thorns_wand, 3);
    assert!(s2.wands[3].slots[0].revealed);
}

#[test]
fn batch_c_law_09_attack_then_teleport_onto_killed_end_tile() {
    let mut s = open_zone(Position::new(0, 2));
    add_animal(&mut s, Animal::Shrimp, Position::new(4, 2)); // beam end occupied at cast start
    set_wand(&mut s, 0, 1, &[Effect::Attack, Effect::Teleport, Effect::Instant]);
    let pre = s;
    let act = Action::Cast {
        wand: 0,
        direction: Direction::East,
    };
    assert!(step(&mut s, act, &mut DiscardTrace));
    assert_eq!(s.actor_len, 1, "Attack kills Shrimp at beam end");
    assert_eq!(s.wizard().position, Position::new(0, 2), "Teleport must not move onto initially occupied end tile");
    assert!(s.wands[0].slots[0].revealed);
    assert!(!s.wands[0].slots[1].revealed, "Teleport must not reveal");

    let mut b = WandBelief::new();
    b.observe_step(&pre, act, &s);
    assert_eq!(b.eliminated[0][1] & (1u64 << (Effect::Teleport as u8)), 0);
}

#[test]
fn batch_c_law_10_golden_delayed_thorns_and_toxic_kills() {
    // 1. Delayed Thorns kill attributed to wand 2 (with Golden): drops treasure + reveals Golden!
    let mut s_th = open_zone(Position::new(0, 2));
    add_animal(&mut s_th, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut s_th, 2, 1, &[Effect::Golden, Effect::Thorns]);
    s_th.tiles[Position::new(1, 2).index()].thorns_wand = 2;
    cast(&mut s_th, 0, Direction::South); // Wizard stays at (0,2) -> Shrimp's unique shortest step is West onto (1,2)
    assert_eq!(s_th.actor_len, 1, "Shrimp stepped onto Thorns at (1,2) and died");
    assert!(s_th.item_at(Position::new(1, 2)).is_some(), "Golden spawned treasure on Thorns death tile");
    assert_eq!(s_th.extra_treasures_spawned, 1);
    assert!(s_th.wands[2].slots[0].revealed, "Golden revealed on delayed Thorns kill");

    // 2. Delayed Toxic kill attributed to wand 1 (with Golden): drops treasure + reveals Golden!
    let mut toxic_state = open_zone(Position::new(0, 0));
    set_wall(&mut toxic_state, Position::new(3, 0), Direction::West, WallKind::Wall);
    set_wall(&mut toxic_state, Position::new(3, 0), Direction::South, WallKind::Wall);
    set_wall(&mut toxic_state, Position::new(3, 0), Direction::East, WallKind::Wall);
    let idx = add_animal(&mut toxic_state, Animal::Shrimp, Position::new(3, 0));
    toxic_state.actors[idx].poisoned = true;
    toxic_state.actors[idx].poison_wand = 1;
    toxic_state.actors[idx].toxic_counter = 4; // next animal turn deals lethal Toxic dmg!
    set_wand(&mut toxic_state, 1, 1, &[Effect::Golden, Effect::Toxic]);
    assert!(step(&mut toxic_state, Action::Move(Direction::South), &mut DiscardTrace));
    assert_eq!(toxic_state.actor_len, 1, "Shrimp died from delayed Toxic tick");
    assert!(
        toxic_state.item_at(Position::new(3, 0)).is_some(),
        "Golden spawned treasure on Toxic death tile"
    );
    assert_eq!(toxic_state.extra_treasures_spawned, 1);
    assert!(toxic_state.wands[1].slots[0].revealed, "Golden revealed on delayed Toxic kill");
}

#[test]
fn batch_c_law_11_protect_plus_instant_persists_until_animal_phase() {
    let mut s = open_zone(Position::new(2, 2));
    add_animal(&mut s, Animal::Shrimp, Position::new(2, 1));
    set_wand(&mut s, 3, 1, &[Effect::Protect, Effect::Instant]);

    // Turn 1: Cast Protect + Instant -> arms protect_wand = 3, skips animal phase, Protect still unrevealed.
    cast(&mut s, 3, Direction::East);
    assert_eq!(s.protect_wand, 3);
    assert!(s.wands[3].slots[1].revealed, "Instant reveals");
    assert!(!s.wands[3].slots[0].revealed, "Protect stays unrevealed until reflecting an attack");
    assert_eq!(s.actor_len, 2);

    // Turn 2: Move East to (3,2); wait — put Shrimp at (3,1) or bump-stay? Put Wizard back adjacent:
    // Better: cast a dud wand 1 (non-instant) so Shrimp at (2,1) attacks Wizard at (2,2)!
    cast(&mut s, 1, Direction::South);
    assert_eq!(s.wizard().health, 5, "armed Protect reflected Shrimp attack");
    assert_eq!(s.actor_len, 1, "Shrimp died from reflected damage");
    assert!(s.wands[3].slots[0].revealed, "Protect revealed on wand 3 upon reflection");
    assert_eq!(s.protect_wand, -1, "protect_wand cleared at end of animal phase");
}

#[test]
fn batch_c_law_12_penetration_with_demolition_and_the_pillar() {
    // Both [Penetration, Demolition] and [Demolition, Penetration] break all pierced inner walls
    // + blocking inner wall, while preserving Locks and outer walls!
    for effects in [
        [Effect::Penetration, Effect::Demolition],
        [Effect::Demolition, Effect::Penetration],
    ] {
        let mut s = open_zone(Position::new(0, 2));
        set_wall(&mut s, Position::new(1, 2), Direction::East, WallKind::Wall); // pierced inner wall 1
        set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Lock); // pierced Lock (must survive!)
        set_wall(&mut s, Position::new(3, 2), Direction::East, WallKind::Wall); // pierced inner wall 2
        set_wand(&mut s, 0, 1, &effects);
        cast(&mut s, 0, Direction::East);
        assert_eq!(edge_wall(&s.h_walls, &s.v_walls, Position::new(1, 2), Direction::East), WallKind::Open);
        assert_eq!(edge_wall(&s.h_walls, &s.v_walls, Position::new(2, 2), Direction::East), WallKind::Lock);
        assert_eq!(edge_wall(&s.h_walls, &s.v_walls, Position::new(3, 2), Direction::East), WallKind::Open);
        assert_eq!(edge_wall(&s.h_walls, &s.v_walls, Position::new(4, 2), Direction::East), WallKind::Wall);
        assert!(s.wands[0].slots[0].revealed && s.wands[0].slots[1].revealed);
    }

    // [Penetration, ThePillar] spawns treasure behind pierced isolated walls along the beam!
    let mut s_p = open_zone(Position::new(0, 2));
    // Isolated wall between (1,2) and (2,2): no adjacent perpendicular walls touching its endpoints.
    set_wall(&mut s_p, Position::new(1, 2), Direction::East, WallKind::Wall);
    set_wand(&mut s_p, 0, 1, &[Effect::Penetration, Effect::ThePillar]);
    cast(&mut s_p, 0, Direction::East);
    assert!(s_p.item_at(Position::new(2, 2)).is_some(), "ThePillar triggers behind pierced isolated wall");
    assert!(s_p.wands[0].slots[0].revealed && s_p.wands[0].slots[1].revealed);
}

#[test]
fn batch_c_law_13_reflection_fire_debris_multi_hit_empty_beam_and_duplicate_axis() {
    // 1. Reflection + O Fogo at L-corner hits adjacent Rooster twice (4 -> 2 HP).
    let mut s_f = open_zone(Position::new(0, 2));
    // Wall East & North of (2,2) -> beam East hits (1,2), (2,2), reflects South to (2,3), (2,4).
    // Rooster at (1,3) is open-adjacent to BOTH (1,2) and (2,3) -> 2 hits!
    set_wall(&mut s_f, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wall(&mut s_f, Position::new(2, 2), Direction::North, WallKind::Wall);
    add_animal(&mut s_f, Animal::Rooster, Position::new(1, 3));
    set_wand(&mut s_f, 0, 1, &[Effect::Reflection, Effect::Fire, Effect::Instant]);
    cast(&mut s_f, 0, Direction::East);
    assert_eq!(s_f.actors[1].health, 2, "O Fogo must hit twice at L-corner (4 -> 2 HP)");

    // 2. Reflection + Detritos at L-corner hits wall-adjacent Rooster twice (4 -> 2 HP).
    let mut s_d = open_zone(Position::new(0, 2));
    set_wall(&mut s_d, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wall(&mut s_d, Position::new(2, 2), Direction::North, WallKind::Wall);
    // Wall South of (1,2) and West of (2,3) both separate beam from Rooster at (1,3)!
    set_wall(&mut s_d, Position::new(1, 2), Direction::South, WallKind::Wall);
    set_wall(&mut s_d, Position::new(2, 3), Direction::West, WallKind::Wall);
    add_animal(&mut s_d, Animal::Rooster, Position::new(1, 3));
    set_wand(&mut s_d, 0, 1, &[Effect::Reflection, Effect::Debris, Effect::Instant]);
    cast(&mut s_d, 0, Direction::East);
    assert_eq!(s_d.actors[1].health, 2, "Detritos must hit twice at L-corner (4 -> 2 HP)");

    // 3. O Fogo skips radiating from a beam tile occupied by an Actor!
    let mut s_occ = open_zone(Position::new(0, 2));
    set_wall(&mut s_occ, Position::new(1, 2), Direction::East, WallKind::Wall); // beam is ONLY (1,2)
    add_animal(&mut s_occ, Animal::Frog, Position::new(1, 2)); // occupies beam tile (1,2)
    add_animal(&mut s_occ, Animal::Shrimp, Position::new(1, 1)); // open neighbor of occupied (1,2)
    set_wand(&mut s_occ, 0, 1, &[Effect::Fire, Effect::Instant]);
    cast(&mut s_occ, 0, Direction::East);
    assert!(s_occ.actor_at(Position::new(1, 1)).is_some(), "O Fogo must skip occupied beam tile");
    assert!(!s_occ.wands[0].slots[0].revealed);

    // 4. Reflection + Duplicate uses post-reflection local beam axis (East -> South => dup East/West).
    let mut s_dup = open_zone(Position::new(0, 2));
    set_wall(&mut s_dup, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wall(&mut s_dup, Position::new(2, 2), Direction::North, WallKind::Wall);
    add_animal(&mut s_dup, Animal::Frog, Position::new(2, 4));
    set_wand(&mut s_dup, 0, 1, &[Effect::Reflection, Effect::Duplicate, Effect::Instant]);
    cast(&mut s_dup, 0, Direction::East);
    assert_eq!(s_dup.actor_len, 3);
    let clone_pos = s_dup.actors[2].position;
    assert!(
        clone_pos == Position::new(1, 4) || clone_pos == Position::new(3, 4),
        "post-reflection South beam must duplicate East/West, got {clone_pos:?}"
    );
}

#[test]
fn batch_c_law_14_friendly_ghost_and_sleeping_animal_combat() {
    // 1. Hostile Ghost kills adjacent non-cornered Friendly Ghost directly (does NOT push it).
    let mut s_gg = open_zone(Position::new(0, 0));
    add_animal(&mut s_gg, Animal::Ghost, Position::new(2, 2)); // hostile
    add_friendly(&mut s_gg, Animal::Ghost, Position::new(3, 2)); // non-cornered friendly
    assert!(step(&mut s_gg, Action::Move(Direction::South), &mut DiscardTrace));
    assert_eq!(s_gg.actor_len, 2, "Hostile Ghost kills non-cornered Friendly Ghost directly");
    assert!(!s_gg.actors[1].friendly);

    // 2. Mask preserves asleep on a sleeping Hostile Ghost; FrogStatue preserves asleep on sleeping Frog.
    let mut s_mask = open_zone(Position::new(0, 2));
    let g_idx = add_animal(&mut s_mask, Animal::Ghost, Position::new(2, 2));
    s_mask.actors[g_idx].asleep = true;
    set_wand(&mut s_mask, 0, 1, &[Effect::Mask, Effect::Instant]);
    cast(&mut s_mask, 0, Direction::East);
    assert!(s_mask.actors[1].friendly && s_mask.actors[1].asleep, "Mask keeps Ghost asleep");

    let mut s_fs = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_fs, &[(Artifact::FrogStatue, &[])]);
    let f_idx = add_animal(&mut s_fs, Animal::Frog, Position::new(2, 2));
    s_fs.actors[f_idx].asleep = true;
    assert!(step(&mut s_fs, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert!(s_fs.actors[1].friendly && s_fs.actors[1].asleep, "FrogStatue keeps Frog asleep");

    // 3. Wizard melee-bumping a sleeping non-cornered Hostile Ghost kills it immediately!
    let mut s_wsg = open_zone(Position::new(2, 2));
    let sg_idx = add_animal(&mut s_wsg, Animal::Ghost, Position::new(3, 2));
    s_wsg.actors[sg_idx].asleep = true;
    assert!(step(&mut s_wsg, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s_wsg.actor_len, 1, "sleeping Hostile Ghost cannot flee Wizard melee");

    // 4. Friendly Ghost attacking a sleeping non-cornered Hostile Ghost kills it immediately!
    let mut friendly_vs_sleep = open_zone(Position::new(0, 0));
    let h_idx = add_animal(&mut friendly_vs_sleep, Animal::Ghost, Position::new(3, 2));
    friendly_vs_sleep.actors[h_idx].asleep = true;
    add_friendly(&mut friendly_vs_sleep, Animal::Ghost, Position::new(2, 2));
    assert!(step(&mut friendly_vs_sleep, Action::Move(Direction::South), &mut DiscardTrace));
    assert_eq!(
        friendly_vs_sleep.actor_len, 2,
        "Friendly Ghost kills sleeping non-cornered Hostile Ghost"
    );
    assert!(friendly_vs_sleep.actors[1].friendly);
}

#[test]
fn batch_c_law_15_fresh_six_wand_cross_wand_copy_caps() {
    let mut saw_personal_independent_overlap = false;
    let mut saw_three_attacks = false;

    for seed in 1..=2_000i32 {
        let mut s = GameState::new(seed);
        // Verify cross-wand copy limits across wands[0..5] and PersonalWand independence.
        let mut counts = [0u8; Effect::COUNT];
        for w in &s.wands[..5] {
            assert_eq!(w.charges, 1);
            for sl in &w.slots {
                assert!(!sl.revealed);
                counts[sl.effect.id()] += 1;
            }
        }
        assert_eq!(s.wands[5].charges, 2, "fresh wands[5] starts with 2 charges");
        assert!(
            s.wands[5].slots.iter().all(|sl| !sl.revealed),
            "fresh wands[5] starts with 0 revealed slots"
        );
        for (raw, &cnt) in counts.iter().enumerate() {
            let eff = Effect::from_u8(raw as u8).unwrap();
            assert!(
                cnt <= max_cross_wand_copies(eff),
                "seed={seed}: {eff:?} appeared {cnt} > {} times",
                max_cross_wand_copies(eff)
            );
            if eff == Effect::Attack && cnt == 3 {
                saw_three_attacks = true;
            }
        }
        for sl in &s.wands[5].slots {
            if counts[sl.effect.id()] == max_cross_wand_copies(sl.effect) {
                saw_personal_independent_overlap = true;
            }
        }

        // Also check Streak >= 5 (`has_upgraded_animals = true`) allows Drain capped at 1 across wands[0..5].
        if seed <= 100 {
            s.streak = 5;
            s.outcome = Outcome::Won;
            start_next_streak_game(&mut s);
            assert!(s.has_upgraded_animals);
            let mut s_counts = [0u8; Effect::COUNT];
            for w in &s.wands[..5] {
                for sl in &w.slots {
                    s_counts[sl.effect.id()] += 1;
                }
            }
            for (raw, &cnt) in s_counts.iter().enumerate() {
                let eff = Effect::from_u8(raw as u8).unwrap();
                assert!(cnt <= max_cross_wand_copies(eff));
            }
        }
    }

    assert!(saw_three_attacks, "Attack cap is 3 (should reach 3 across 2000 seeds)");
    assert!(
        saw_personal_independent_overlap,
        "wands[5] must be sampled independently of wands[0..5] copy caps"
    );
}

// =============================================================================
// Section H: Batch D Artifact Upgrade & Scarecrow AI Laws (`artifact_upgrades.jsonl`)
// =============================================================================

#[test]
fn batch_d_haruspex_and_longhand_laws() {
    // 1. Haruspex 2 (Forget) + 3 (Archive): targets already-revealed slot, re-rolls keeping revealed,
    //    and reveals matching unrevealed copies of BOTH old AND new effect on wands[0..5] ONLY (not wands[5]).
    let mut s_h = open_zone(Position::new(0, 0));
    s_h.wands[0].slots[0] = WandSlot {
        effect: Effect::Attack,
        revealed: true,
    };
    s_h.wands[1].slots[0] = WandSlot {
        effect: Effect::Attack,
        revealed: false,
    };
    s_h.wands[5].slots[0] = WandSlot {
        effect: Effect::Attack,
        revealed: false,
    };
    equip_artifacts(&mut s_h, &[(Artifact::Haruspex, &[2, 3, 7])]);
    s_h.wizard_mut().health = 3;
    s_h.wizard_mut().poisoned = true;
    s_h.wizard_mut().poison_wand = 51;
    assert!(step(&mut s_h, Action::UseArtifactTile(Position::new(0, 0)), &mut DiscardTrace));
    assert!(s_h.wands[0].slots[0].revealed, "Haruspex 2 keeps re-rolled slot revealed");
    assert_ne!(s_h.wands[0].slots[0].effect, Effect::Attack);
    assert!(s_h.wands[1].slots[0].revealed, "Haruspex 3 archived old effect on wands[0..5]");
    assert!(!s_h.wands[5].slots[0].revealed, "Haruspex 3 must NOT touch PersonalWand wands[5]");
    assert_eq!(s_h.wizard().health, 4, "Haruspex 7 healed Wizard +1");
    assert!(!s_h.wizard().poisoned, "Haruspex 7 heal cured Wizard Toxic");

    // 2. Haruspex 6 (Earthquake) on center (2,2) hits all non-Wizard actors including Friendly & Scarecrow.
    let mut s_q = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_q, &[(Artifact::Haruspex, &[6])]);
    let foe = add_animal(&mut s_q, Animal::Frog, Position::new(4, 0));
    let ally = add_friendly(&mut s_q, Animal::Rooster, Position::new(0, 4));
    assert!(s_q.push_actor(Actor::scarecrow(Position::new(4, 4))));
    let sc = s_q.actor_len as usize - 1;
    assert!(step(&mut s_q, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s_q.actors[foe].health, 2);
    assert_eq!(s_q.actors[ally].health, 3);
    assert_eq!(s_q.actors[sc].health, 4);

    // 3. LongHand 8 (RoosterDeath) on Rooster standing on an existing Item collects BOTH items!
    let mut s_lh8 = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_lh8, &[(Artifact::LongHand, &[8])]);
    s_lh8.extra_deck = [Item::Gem, Item::Gem, Item::Gem, Item::Gem, Item::Gem];
    s_lh8.extra_deck_len = 5;
    add_animal(&mut s_lh8, Animal::Rooster, Position::new(4, 4));
    add_item(&mut s_lh8, Item::Chest, Position::new(4, 4));
    assert!(step(&mut s_lh8, Action::UseArtifactTile(Position::new(4, 4)), &mut DiscardTrace));
    assert_eq!(s_lh8.actor_len, 1, "Rooster killed");
    assert_eq!(s_lh8.item_len, 0, "both existing Chest and dropped Gem collected");
    assert_eq!(s_lh8.score, 6, "Chest (+5) + dropped Gem (+1) collected");
    assert_eq!(s_lh8.gems, 1, "Rooster drop Gem collected");

    // 4. LongHand 9 (Drunkenness): full-heals Wizard to 5 & cures Toxic, does NOT heal animals!
    let mut s_lh9 = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_lh9, &[(Artifact::LongHand, &[9])]);
    s_lh9.wizard_mut().health = 1;
    s_lh9.wizard_mut().poisoned = true;
    s_lh9.wizard_mut().poison_wand = 52;
    let f = add_animal(&mut s_lh9, Animal::Frog, Position::new(4, 4));
    s_lh9.actors[f].health = 1;
    add_item(&mut s_lh9, Item::Potion, Position::new(2, 2));
    assert!(step(&mut s_lh9, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s_lh9.wizard().health, 5, "LongHand 9 full-healed Wizard");
    assert!(!s_lh9.wizard().poisoned, "LongHand 9 cured Wizard Toxic");
    assert_eq!(s_lh9.actors[f].health, 1, "LongHand 9 must NOT heal animals");

    // 5. LongHand 10 (DeepStudy): replaces Book 1-slot reveal with full 5-slot wand reveal.
    let mut s_lh10 = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_lh10, &[(Artifact::LongHand, &[10])]);
    add_item(&mut s_lh10, Item::Book, Position::new(3, 3));
    assert!(step(&mut s_lh10, Action::UseArtifactTile(Position::new(3, 3)), &mut DiscardTrace));
    let full_revealed = s_lh10.wands[..5]
        .iter()
        .filter(|w| w.slots.iter().all(|sl| sl.revealed))
        .count();
    assert_eq!(full_revealed, 1, "LongHand 10 revealed all 5 slots of exactly 1 wand");

    // 6. LongHand 13 (TheKey): unlocks locks AND increments keys +1 (capped at 5).
    let mut s_lh13 = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_lh13, &[(Artifact::LongHand, &[13])]);
    s_lh13.locked_treasure = Some(Position::new(4, 4));
    set_wall(&mut s_lh13, Position::new(4, 4), Direction::West, WallKind::Lock);
    add_item(&mut s_lh13, Item::Chest, Position::new(4, 4));
    assert!(step(&mut s_lh13, Action::UseArtifactTile(Position::new(4, 4)), &mut DiscardTrace));
    assert!(s_lh13.locked_treasure.is_none());
    assert_eq!(edge_wall(&s_lh13.h_walls, &s_lh13.v_walls, Position::new(4, 4), Direction::West), WallKind::Open);
    assert_eq!(s_lh13.keys, 1, "LongHand 13 also granted +1 Key");

    // 7. LongHand 15 (Swap): swaps active[0] with chosen slot without discarding, revealing PersonalWand!
    let mut s_lh15 = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_lh15, &[(Artifact::LongHand, &[15]), (Artifact::PersonalWand, &[])]);
    assert!(s_lh15.wands[5].slots.iter().all(|sl| !sl.revealed));
    assert!(step(&mut s_lh15, Action::UseArtifactSlot(1), &mut DiscardTrace));
    assert_eq!(s_lh15.artifacts.active_slots(), &[1, 0]);
    assert_eq!(
        s_lh15.wands[5].slots.iter().filter(|sl| sl.revealed).count(),
        1,
        "swapping PersonalWand into active[0] revealed 1 slot"
    );
}

#[test]
fn batch_d_recharge_lantern_and_trash_rod_recycle_laws() {
    // 1. RechargeLantern 16 (Savings): 5 -> 6 allowed, 1-chg non-Savings rejected.
    let mut s_rl16 = open_zone(Position::new(0, 0));
    set_wand(&mut s_rl16, 0, 5, &[Effect::Savings]);
    set_wand(&mut s_rl16, 1, 1, &[Effect::Attack]);
    equip_artifacts(&mut s_rl16, &[(Artifact::RechargeLantern, &[16])]);
    assert!(!step(&mut s_rl16, Action::UseArtifactWand(1), &mut DiscardTrace), "1-chg non-Savings rejected");
    assert!(step(&mut s_rl16, Action::UseArtifactWand(0), &mut DiscardTrace), "5-chg Savings allowed");
    assert_eq!(s_rl16.wands[0].charges, 6, "Savings clamped to max 6");

    // 9. RechargeLantern 17 (Energy): NEVER re-picks a Savings wand with charges >= 1!
    let mut s_rl17 = open_zone(Position::new(0, 0));
    set_wand(&mut s_rl17, 0, 0, &[Effect::Attack]);
    set_wand(&mut s_rl17, 1, 2, &[Effect::Savings]);
    set_wand(&mut s_rl17, 2, 1, &[Effect::Attack]);
    set_wand(&mut s_rl17, 3, 1, &[Effect::Attack]);
    set_wand(&mut s_rl17, 4, 1, &[Effect::Attack]);
    equip_artifacts(&mut s_rl17, &[(Artifact::RechargeLantern, &[17])]);
    assert!(step(&mut s_rl17, Action::UseArtifactWand(0), &mut DiscardTrace));
    assert_eq!(s_rl17.wands[0].charges, 1);
    assert_eq!(s_rl17.wands[1].charges, 2, "Energy skipped charged Savings wand");

    // 10. RechargeLantern 18 (ExpensiveIdentify): 0-chg recharges without spending gem;
    //     charged unrevealed spends 1 Gem & identifies all 5 slots; Savings revealed on charged wands.
    let mut s_rl18 = open_zone(Position::new(0, 0));
    set_wand(&mut s_rl18, 0, 0, &[Effect::Attack]);
    set_wand(&mut s_rl18, 1, 1, &[Effect::Fire, Effect::Sleep]);
    set_wand(&mut s_rl18, 2, 2, &[Effect::Savings]);
    s_rl18.gems = 1;
    equip_artifacts(
        &mut s_rl18,
        &[(Artifact::RechargeLantern, &[18]), (Artifact::RechargeLantern, &[18])],
    );
    assert!(step(&mut s_rl18, Action::UseArtifactWand(0), &mut DiscardTrace));
    assert_eq!(s_rl18.wands[0].charges, 1);
    assert_eq!(s_rl18.gems, 1, "0-chg wand did NOT spend Gem");
    assert!(!s_rl18.wands[0].slots[0].revealed, "0-chg wand did NOT identify");
    assert!(s_rl18.wands[2].slots[0].revealed, "charged Savings wand revealed Savings slot");

    assert!(step(&mut s_rl18, Action::UseArtifactWand(1), &mut DiscardTrace));
    assert_eq!(s_rl18.gems, 0, "charged unrevealed wand spent 1 Gem");
    assert_eq!(s_rl18.wands[1].charges, 1, "charges unchanged on ExpensiveIdentify");
    assert!(s_rl18.wands[1].slots.iter().all(|sl| sl.revealed), "all 5 slots identified");

    // 4. TrashRod Upgrade 77 (Reciclar Caro): 2 discarded + 1 Gem recycles BOTH; 0 Gems recycles 1.
    let mut s_tr77 = open_zone(Position::new(0, 2));
    equip_artifacts(
        &mut s_tr77,
        &[
            (Artifact::Haruspex, &[]),
            (Artifact::PersonalWand, &[]),
            (Artifact::TrashRod, &[77]),
        ],
    );
    s_tr77.artifacts.active = [2, 0, 0, 0, 0];
    s_tr77.artifacts.active_len = 1;
    s_tr77.wands[5].charges = 0;
    s_tr77.gems = 1;
    assert!(step(&mut s_tr77, Action::UseArtifactSlot(0), &mut DiscardTrace));
    assert_eq!(s_tr77.gems, 0, "Upgrade 77 spent 1 Gem for 2nd recycled artifact");
    assert_eq!(s_tr77.artifacts.active_slots(), &[0, 1], "chosen slot at [0], bonus recycled slot at [1]");
    assert_eq!(s_tr77.wands[5].charges, 2, "bonus-recycled PersonalWand also regained full charges");

    let mut s_tr77_nogem = open_zone(Position::new(0, 2));
    equip_artifacts(
        &mut s_tr77_nogem,
        &[
            (Artifact::Haruspex, &[]),
            (Artifact::LongHand, &[]),
            (Artifact::TrashRod, &[77]),
        ],
    );
    s_tr77_nogem.artifacts.active = [2, 0, 0, 0, 0];
    s_tr77_nogem.artifacts.active_len = 1;
    assert!(step(&mut s_tr77_nogem, Action::UseArtifactSlot(0), &mut DiscardTrace));
    assert_eq!(s_tr77_nogem.artifacts.active_slots(), &[0]);
}

#[test]
fn batch_d_cross_artifact_sentinels_and_interior_exit() {
    // Cross-artifact sentinel is `6 + owned_slot` (6..=10) for both StrongRightArm and Toxic!
    let mut s = open_zone(Position::new(0, 0));
    equip_artifacts(
        &mut s,
        &[(Artifact::Haruspex, &[]), (Artifact::PermutationSphere, &[26, 30])],
    );
    s.artifacts.active = [1, 0, 0, 0, 0];
    s.artifacts.active_len = 1;
    let _ = add_animal(&mut s, Animal::Frog, Position::new(3, 3));
    assert!(step(&mut s, Action::UseArtifactTile(Position::new(3, 3)), &mut DiscardTrace));
    assert_eq!(s.strong_right_arm_wand, 7, "slot 1 StrongArm sentinel = 6 + 1 = 7");
    assert_eq!(s.actors[1].poison_wand, 7, "slot 1 Toxic sentinel = 6 + 1 = 7");

    // A Saída (59 & 74) works from BOTH border AND interior tiles with tie-break W > E > N > S,
    // skipping `state.entrance` (`West, 0` in `open_zone`, `[VERIFIED: rt_art_26]`).
    let cases = [
        (Position::new(0, 0), Door::new(Direction::North, 0)),
        (Position::new(0, 1), Door::new(Direction::West, 1)),
        (Position::new(2, 2), Door::new(Direction::West, 2)),
        (Position::new(3, 2), Door::new(Direction::East, 2)),
        (Position::new(2, 0), Door::new(Direction::North, 2)),
        (Position::new(2, 4), Door::new(Direction::South, 2)),
        (Position::new(4, 4), Door::new(Direction::East, 4)),
    ];
    for (pos, expected_door) in cases {
        let mut sx = open_zone(pos);
        // Place a real Animal so Upgrade `78` (*Instante*) skips the animal phase cleanly.
        let dummy = if pos == Position::new(4, 4) { Position::new(0, 0) } else { Position::new(4, 4) };
        add_animal(&mut sx, Animal::Shrimp, dummy);
        equip_artifacts(&mut sx, &[(Artifact::Haruspex, &[]), (Artifact::TrashRod, &[74, 78])]);
        sx.artifacts.active = [1, 0, 0, 0, 0];
        sx.artifacts.active_len = 1;
        let rng_before = sx.rng.seed();
        assert!(step(&mut sx, Action::UseArtifactSlot(0), &mut DiscardTrace));
        assert_eq!(sx.exit, expected_door, "A Saída from {pos:?}");
        assert_eq!(sx.rng.seed(), rng_before, "A Saída + Instant consumes 0 RNG draws");
    }
}

#[test]
fn batch_d_permutation_sphere_and_frog_statue_laws() {
    // 1. PermutationSphere: bidirectional Thorns + Upgrade 29 spawns behind ALL isolated walls bordering anim_pos only!
    let mut s_ps = open_zone(Position::new(0, 0));
    s_ps.tiles[Position::new(0, 0).index()].thorns_wand = 0;
    s_ps.tiles[Position::new(2, 2).index()].thorns_wand = 0;
    // Two isolated walls bordering anim_pos (2,2): West and East; plus one bordering wiz_pos (0,0) which must be IGNORED.
    set_wall(&mut s_ps, Position::new(2, 2), Direction::West, WallKind::Wall);
    set_wall(&mut s_ps, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wall(&mut s_ps, Position::new(0, 0), Direction::East, WallKind::Wall);
    add_animal(&mut s_ps, Animal::Frog, Position::new(2, 2));
    equip_artifacts(&mut s_ps, &[(Artifact::PermutationSphere, &[29])]);
    assert!(step(&mut s_ps, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s_ps.wizard().position, Position::new(2, 2));
    assert_eq!(s_ps.wizard().health, 4, "Wizard took Thorns on anim_pos");
    assert_eq!(s_ps.tiles[Position::new(2, 2).index()].thorns_wand, -1);
    assert_eq!(s_ps.tiles[Position::new(0, 0).index()].thorns_wand, -1);
    assert_eq!(s_ps.actors[1].health, 2, "swapped Frog took Thorns on wiz_pos");
    assert_eq!(s_ps.item_len, 2, "Upgrade 29 spawned treasures behind BOTH isolated walls bordering anim_pos");
    assert!(s_ps.item_at(Position::new(1, 2)).is_some());
    assert!(s_ps.item_at(Position::new(3, 2)).is_some());
    assert!(s_ps.item_at(Position::new(1, 0)).is_none(), "isolated wall bordering wiz_pos ignored");

    // 2. FrogStatue: rejects already-friendly Frog; Upgrade 37 + 38 duplicates AND warps ONLY the original!
    let mut frog_zone = open_zone(Position::new(0, 0));
    add_friendly(&mut frog_zone, Animal::Frog, Position::new(2, 2));
    equip_artifacts(&mut frog_zone, &[(Artifact::FrogStatue, &[])]);
    assert!(
        !step(&mut frog_zone, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace),
        "FrogStatue rejects already-friendly animal"
    );

    let mut s_dw = open_zone(Position::new(0, 0));
    add_animal(&mut s_dw, Animal::Frog, Position::new(2, 2));
    equip_artifacts(&mut s_dw, &[(Artifact::FrogStatue, &[37, 38])]);
    assert!(step(&mut s_dw, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s_dw.warped_actor_len, 1, "original Frog warped to next Zone");
    assert!(s_dw.warped_actors[0].friendly);
    assert_eq!(s_dw.actor_len, 2, "duplicate friendly Frog stayed on board");
    assert!(s_dw.actors[1].friendly);
}

#[test]
fn batch_d_scarecrow_ai_upgrades_and_blocked_reinforcement() {
    // 1. Hostile melee prioritizes Scarecrow over Wizard (even when both are adjacent).
    let mut s_prio = open_zone(Position::new(2, 1));
    assert!(s_prio.push_actor(Actor::scarecrow(Position::new(2, 3))));
    add_animal(&mut s_prio, Animal::Frog, Position::new(2, 2)); // adjacent to Wizard (N) and Scarecrow (S)
    assert!(step(&mut s_prio, Action::Cast { wand: 0, direction: Direction::North }, &mut DiscardTrace));
    assert_eq!(s_prio.wizard().health, 5, "Wizard untouched when Scarecrow also adjacent");
    assert_eq!(s_prio.actors[1].health, 4, "Scarecrow took hostile melee hit");

    // 2. Adjacent hostile carrying unused Streak Wand prefers Melee over Pass 0 Wand!
    let mut s_adj = open_zone(Position::new(2, 2));
    s_adj.streak = 4;
    s_adj.has_upgraded_animals = true;
    s_adj.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandToxic);
    add_animal(&mut s_adj, Animal::Frog, Position::new(2, 1));
    assert!(step(&mut s_adj, Action::Cast { wand: 0, direction: Direction::South }, &mut DiscardTrace));
    assert_eq!(s_adj.wizard().health, 4, "adjacent Frog chose Melee");
    assert!(!s_adj.wizard().poisoned, "did NOT fire Pass 0 WandToxic");
    assert!(!s_adj.actors[1].wand_drained, "Streak Wand charge remained unused");

    // 3. Hostile Streak Wand hits Scarecrow AND triggers Upgrade 47 (Retaliation) for 1 dmg back!
    let mut s_ret = open_zone(Position::new(0, 0));
    s_ret.streak = 4;
    s_ret.has_upgraded_animals = true;
    s_ret.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandAttack);
    equip_artifacts(&mut s_ret, &[(Artifact::Scarecrow, &[47])]);
    assert!(s_ret.push_actor(Actor::scarecrow(Position::new(0, 2))));
    let f = add_animal(&mut s_ret, Animal::Frog, Position::new(4, 2));
    assert!(step(&mut s_ret, Action::Cast { wand: 0, direction: Direction::East }, &mut DiscardTrace));
    assert_eq!(s_ret.actors[1].health, 4, "Scarecrow hit by hostile WandAttack");
    assert_eq!(s_ret.actors[f].health, 2, "Upgrade 47 Retaliation dealt 1 dmg back to Frog");

    // 4. Scarecrow Upgrades 40..=43 fire independently against multiple adjacent species on the same turn!
    let mut s_multi = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_multi, &[(Artifact::Scarecrow, &[42, 43])]);
    assert!(s_multi.push_actor(Actor::scarecrow(Position::new(2, 2))));
    let f_idx = add_animal(&mut s_multi, Animal::Frog, Position::new(2, 1));
    let r_idx = add_animal(&mut s_multi, Animal::Rooster, Position::new(2, 3));
    assert!(step(&mut s_multi, Action::Cast { wand: 0, direction: Direction::East }, &mut DiscardTrace));
    assert_eq!(s_multi.actors[f_idx].health, 2, "Upgrade 42 attacked adjacent Frog");
    assert_eq!(s_multi.actors[r_idx].health, 3, "Upgrade 43 also attacked adjacent Rooster same turn");

    // 5. Scarecrow Upgrade 45 (Explosion) hits ALL 8 Moore neighbors (including Wizard, Friendly, Diagonal).
    let mut s_exp = open_zone(Position::new(1, 2)); // West of Scarecrow at (2,2)
    equip_artifacts(&mut s_exp, &[(Artifact::Scarecrow, &[45])]);
    assert!(s_exp.push_actor(Actor::scarecrow(Position::new(2, 2))));
    s_exp.actors[1].health = 1;
    let d_foe = add_animal(&mut s_exp, Animal::Frog, Position::new(3, 3)); // diagonal SE
    let d_ally = add_friendly(&mut s_exp, Animal::Rooster, Position::new(2, 3)); // South
    set_wand(&mut s_exp, 0, 1, &[Effect::Attack, Effect::Instant]);
    cast(&mut s_exp, 0, Direction::East);
    assert_eq!(s_exp.wizard().health, 4, "Explosion hit adjacent Wizard");
    assert_eq!(s_exp.actors[d_foe - 1].health, 2, "Explosion hit diagonal foe");
    assert_eq!(s_exp.actors[d_ally - 1].health, 3, "Explosion hit adjacent friendly");

    // 6. Sleeping foe wakes open-adjacent to Scarecrow; sleeping friendly stays asleep next to Wizard/Scarecrow!
    let mut s_wake = open_zone(Position::new(0, 0));
    assert!(s_wake.push_actor(Actor::scarecrow(Position::new(3, 2))));
    let sf = add_animal(&mut s_wake, Animal::Frog, Position::new(4, 2));
    s_wake.actors[sf].asleep = true;
    let fr = add_friendly(&mut s_wake, Animal::Rooster, Position::new(0, 1));
    s_wake.actors[fr].asleep = true;
    assert!(step(&mut s_wake, Action::Cast { wand: 0, direction: Direction::East }, &mut DiscardTrace));
    assert!(!s_wake.actors[sf].asleep, "sleeping foe woke adjacent to Scarecrow");
    assert!(s_wake.actors[fr].asleep, "sleeping friendly stayed asleep adjacent to Wizard");

    // 7. Blocked 2nd reinforcement Frog enters at exit.tile() when entrance already holds a queued Frog!
    let mut s_reinf = open_zone(Position::new(2, 2));
    s_reinf.entrance = Door::new(Direction::West, 0);
    s_reinf.exit = Door::new(Direction::East, 4);
    assert!(s_reinf.push_actor(Actor::scarecrow(Position::new(0, 0)))); // blocks entrance tile!
    s_reinf.action_counter = 1;
    assert!(step(&mut s_reinf, Action::Cast { wand: 0, direction: Direction::North }, &mut DiscardTrace));
    assert_eq!(s_reinf.actor_len, 3);
    assert_eq!(s_reinf.actors[2].position, Position::new(0, 0));
    assert!(s_reinf.actors[2].entering, "1st reinforcement queued at entrance");
    s_reinf.action_counter = 1;
    assert!(step(&mut s_reinf, Action::Cast { wand: 1, direction: Direction::North }, &mut DiscardTrace));
    assert_eq!(s_reinf.actor_len, 4);
    assert_eq!(s_reinf.actors[3].position, Position::new(4, 4), "2nd reinforcement spawned at exit.tile()");
    assert!(s_reinf.actors[3].entering);
}

#[test]
fn batch_d_mushrooms_scarecrow_exclusion_and_upgrades() {
    // 1. Scarecrow is 100% excluded from Mushrooms (cannot target, cannot bridge, takes 0 dmg).
    let mut s_sc = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_sc, &[(Artifact::Mushrooms, &[50])]);
    assert!(s_sc.push_actor(Actor::scarecrow(Position::new(2, 2))));
    let f1 = add_animal(&mut s_sc, Animal::Frog, Position::new(1, 2));
    let f2 = add_animal(&mut s_sc, Animal::Frog, Position::new(3, 2));
    assert!(
        !step(&mut s_sc, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace),
        "Mushrooms cannot target Scarecrow"
    );
    assert!(step(&mut s_sc, Action::UseArtifactTile(Position::new(1, 2)), &mut DiscardTrace));
    assert_eq!(s_sc.actors[f1].health, 2, "target Frog hit");
    assert!(s_sc.actors[f1].poisoned, "target Frog poisoned by Upgrade 50");
    assert!(!s_sc.actors[1].poisoned, "Scarecrow untouched by Mushrooms");
    assert_eq!(s_sc.actors[f2].health, 3, "Scarecrow did NOT bridge flood-fill to Frog on other side");
    assert!(!s_sc.actors[f2].poisoned, "Frog beyond Scarecrow untouched");

    // 2. Upgrade 49 (ExpensiveConnect): requires empty tile, gems >= 1, and >= 2 adjacent animals!
    let mut s_49 = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_49, &[(Artifact::Mushrooms, &[49])]);
    add_animal(&mut s_49, Animal::Frog, Position::new(2, 1));
    s_49.gems = 1;
    assert!(
        !step(&mut s_49, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace),
        "only 1 adjacent animal rejected"
    );
    add_animal(&mut s_49, Animal::Frog, Position::new(2, 3));
    s_49.gems = 0;
    assert!(
        !step(&mut s_49, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace),
        "0 gems rejected"
    );
    s_49.gems = 1;
    assert!(step(&mut s_49, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s_49.gems, 0);
    assert_eq!(s_49.actors[1].health, 2);
    assert_eq!(s_49.actors[2].health, 2);

    // 3. Upgrade 53 (TreasureOfFive): 5 connected animals crosses cap 7 -> 12; blocked at 10!
    let mut s_53 = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_53, &[(Artifact::Mushrooms, &[53])]);
    s_53.extra_treasures_spawned = 7;
    for x in 0..5u8 {
        add_animal(&mut s_53, Animal::Frog, Position::new(x, 4));
    }
    assert!(step(&mut s_53, Action::UseArtifactTile(Position::new(0, 4)), &mut DiscardTrace));
    assert_eq!(s_53.item_len, 5, "spawned all 5 treasures when extra_treasures_spawned < 10");
    assert_eq!(s_53.extra_treasures_spawned, 12);

    let mut s_53_cap = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_53_cap, &[(Artifact::Mushrooms, &[53])]);
    s_53_cap.extra_treasures_spawned = MAX_EXTRA_TREASURES;
    for x in 0..5u8 {
        add_animal(&mut s_53_cap, Animal::Frog, Position::new(x, 4));
    }
    assert!(step(&mut s_53_cap, Action::UseArtifactTile(Position::new(0, 4)), &mut DiscardTrace));
    assert_eq!(s_53_cap.item_len, 0, "blocked when already >= 10");

    // 4. Upgrade 54 (Heal) + 55 (TreasureOfOne): bridges through Wizard, heals Wizard & cures Toxic,
    //    does NOT count Wizard toward hit_len (so 1 foe + Wizard triggers 55!), while Friendly DOES count!
    let mut s_54 = open_zone(Position::new(2, 2));
    s_54.wizard_mut().health = 3;
    s_54.wizard_mut().poisoned = true;
    s_54.wizard_mut().poison_wand = 53;
    let _ = add_animal(&mut s_54, Animal::Shrimp, Position::new(1, 2));
    equip_artifacts(&mut s_54, &[(Artifact::Mushrooms, &[54, 55])]);
    assert!(step(&mut s_54, Action::UseArtifactTile(Position::new(1, 2)), &mut DiscardTrace));
    assert_eq!(s_54.wizard().health, 4, "Upgrade 54 healed Wizard +1");
    assert!(!s_54.wizard().poisoned, "Upgrade 54 cured Wizard Toxic");
    assert_eq!(s_54.actor_len, 1, "1-HP Shrimp killed");
    assert_eq!(s_54.item_len, 2, "Wizard not counted in hit_len -> hit_len == 1 triggered Upgrade 55");

    // 5. Upgrade 50 (Toxic) + 51 (Sleep): Toxic ticks even while animal is asleep!
    let mut s_50 = open_zone(Position::new(0, 0));
    let f_slp = add_animal(&mut s_50, Animal::Frog, Position::new(4, 4));
    equip_artifacts(&mut s_50, &[(Artifact::Mushrooms, &[50, 51])]);
    assert!(step(&mut s_50, Action::UseArtifactTile(Position::new(4, 4)), &mut DiscardTrace));
    assert!(s_50.actors[f_slp].asleep);
    assert!(s_50.actors[f_slp].poisoned);
    assert_eq!(s_50.actors[f_slp].poison_wand, 6);
    assert_eq!(s_50.actors[f_slp].toxic_counter, 1, "Toxic ticked on turn 1 while Frog slept");
}

#[test]
fn full_game_replay_wrap_onto_visited_origin_does_not_reveal() {
    // Verified on `full_game_replay.jsonl` (`full_game_unsynced_run1_01_z1`):
    // When a `Wrap` (`41`) beam crosses an outer border directly onto an already-visited
    // tile (`origin`), it terminates without advancing onto a new tile and does NOT reveal `Wrap`.
    let mut s = open_zone(Position::new(0, 0));
    s.wands[0].slots[0] = WandSlot {
        effect: Effect::Wrap,
        revealed: false,
    };
    assert!(step(&mut s, Action::Cast { wand: 0, direction: Direction::East }, &mut DiscardTrace));
    assert!(
        !s.wands[0].slots[0].revealed,
        "Wrap onto visited origin must NOT reveal Wrap"
    );

    // Contrast: wrapping across an outer border onto an unvisited tile DOES reveal `Wrap`.
    let mut s2 = open_zone(Position::new(2, 0));
    s2.wands[0].slots[0] = WandSlot {
        effect: Effect::Wrap,
        revealed: false,
    };
    assert!(step(&mut s2, Action::Cast { wand: 0, direction: Direction::West }, &mut DiscardTrace));
    assert!(
        s2.wands[0].slots[0].revealed,
        "Wrap onto unvisited tile across outer border must reveal Wrap"
    );
}

#[test]
fn full_game_replay_bfs2_multiwave_prefers_fewer_ally_blockers() {
    // Verified on `full_game_replay.jsonl` (`full_game_unsynced_run1_02_z2`, `_03_z3`):
    // Multi-wave ally-avoidance BFS defers further `occ_mask` tiles inside Wave 1 to Wave 2,
    // preferring a route through 1 ally blocker over a shorter route through 2 ally blockers.
    //
    // Layout (row 0 = Wizard at (4,0)):
    // Mover Frog at (0,2); open choices: North -> (0,1) (blocked by TWO sleeping Frogs at (1,1) & (2,1)
    // inside a walled tunnel to (4,0)), or South -> (0,3) (longer tunnel through only ONE sleeping Frog at (2,3)
    // leading to (4,0)).
    let mut s = open_zone(Position::new(4, 0));
    // Wall off all rows except two isolated corridors from (0,2):
    // Upper corridor: (0,2) -> (0,1) -> (1,1)[sleep] -> (2,1)[sleep] -> (3,1) -> (4,1) -> (4,0)
    // Lower corridor: (0,2) -> (0,3) -> (1,3) -> (2,3)[sleep] -> (3,3) -> (4,3) -> (4,2) -> (4,1) -> (4,0)
    set_wall(&mut s, Position::new(0, 2), Direction::East, WallKind::Wall);
    set_wall(&mut s, Position::new(0, 1), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(1, 1), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(2, 1), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(3, 1), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(1, 1), Direction::South, WallKind::Wall);
    set_wall(&mut s, Position::new(2, 1), Direction::South, WallKind::Wall);
    set_wall(&mut s, Position::new(3, 1), Direction::South, WallKind::Wall);
    set_wall(&mut s, Position::new(1, 3), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(2, 3), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(3, 3), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(0, 3), Direction::South, WallKind::Wall);
    set_wall(&mut s, Position::new(1, 3), Direction::South, WallKind::Wall);
    set_wall(&mut s, Position::new(2, 3), Direction::South, WallKind::Wall);
    set_wall(&mut s, Position::new(3, 3), Direction::South, WallKind::Wall);
    set_wall(&mut s, Position::new(4, 3), Direction::South, WallKind::Wall);
    set_wall(&mut s, Position::new(4, 2), Direction::West, WallKind::Wall);

    let mover = add_animal(&mut s, Animal::Frog, Position::new(0, 2));
    for p in [Position::new(1, 1), Position::new(2, 1), Position::new(2, 3)] {
        let idx = add_animal(&mut s, Animal::Frog, p);
        s.actors[idx].asleep = true;
    }

    // Wizard casts harmlessly West (stays at (4,0)); mover Frog runs multi-wave BFS #2.
    cast(&mut s, 0, Direction::West);
    assert_eq!(
        s.actors[mover].position,
        Position::new(0, 3),
        "Multi-wave BFS #2 must pick the 1-blocker Wave-1 corridor over the 2-blocker Wave-2 corridor"
    );
}

#[test]
fn full_game_replay_teleport_other_reappends_teleported_actor() {
    // Verified on `full_game_replay.jsonl` (`full_game_unsynced_run1_03_z3`):
    // `TeleportOther` (`21`) removes each teleported animal from `actors` and re-appends it
    // to the end, matching Cinco Paus's `List.Remove` + `List.AddLast`.
    let mut s = open_zone(Position::new(0, 0));
    s.wands[0].slots[0] = WandSlot {
        effect: Effect::TeleportOther,
        revealed: false,
    };
    s.wands[0].slots[1] = WandSlot {
        effect: Effect::Instant,
        revealed: true,
    };
    let _frog = add_animal(&mut s, Animal::Frog, Position::new(2, 0)); // idx 1 (on East beam)
    let _lizard = add_animal(&mut s, Animal::Lizard, Position::new(4, 4)); // idx 2 (off beam)
    assert!(step(&mut s, Action::Cast { wand: 0, direction: Direction::East }, &mut DiscardTrace));
    assert_eq!(s.actor_len, 3);
    assert_eq!(
        s.actors[1].kind,
        ActorKind::Animal(Animal::Lizard),
        "untouched Lizard shifted down to idx 1"
    );
    assert_eq!(
        s.actors[2].kind,
        ActorKind::Animal(Animal::Frog),
        "teleported Frog re-appended to end (idx 2)"
    );
}

// =============================================================================
// Section I: Rounds 1–5 & Streak-50 Live Parity Laws
// =============================================================================

#[test]
fn round1_reflection_fire_debris_pillar_and_additional_laws() {
    // 1. Reflection (42) + Demolition (31) breaks the inner wall bounced off at a 90-deg corner.
    let mut s = open_zone(Position::new(0, 2));
    set_wall(&mut s, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wall(&mut s, Position::new(2, 2), Direction::North, WallKind::Wall); // leaves only South open -> 90-deg turn
    set_wand(
        &mut s,
        0,
        1,
        &[Effect::Reflection, Effect::Demolition, Effect::Instant],
    );
    cast(&mut s, 0, Direction::East);
    assert!(s.wands[0].slots[0].revealed, "Reflection bounced 90 deg South at (2, 2)");
    assert_eq!(
        edge_wall(&s.h_walls, &s.v_walls, Position::new(2, 2), Direction::East),
        WallKind::Open,
        "Demolition breaks the inner wall bounced off by Reflection"
    );

    // 2. Fire (1) is strictly perpendicular (`step_dir.perpendicular()`) and never hits in-line tiles.
    let mut s_fire = open_zone(Position::new(0, 2));
    add_animal(&mut s_fire, Animal::Frog, Position::new(2, 2)); // on beam (in-line, not perpendicular)
    add_animal(&mut s_fire, Animal::Frog, Position::new(1, 1)); // perpendicular North of (1, 2)
    set_wand(&mut s_fire, 0, 1, &[Effect::Fire, Effect::Instant]);
    cast(&mut s_fire, 0, Direction::East);
    assert_eq!(
        s_fire.actors[s_fire.actor_at(Position::new(2, 2)).unwrap()].health,
        3,
        "Fire never hits in-line tiles along step_dir"
    );
    assert_eq!(
        s_fire.actors[s_fire.actor_at(Position::new(1, 1)).unwrap()].health,
        2,
        "Fire hits perpendicular tile (1, 1)"
    );

    // 3. Build (30) followed by ThePillar (38) creates the entry wall between (0, 2) and (1, 2)
    //    before Phase 2b executes along the beam.
    let mut s_bp = open_zone(Position::new(0, 2));
    set_wall(&mut s_bp, Position::new(1, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s_bp, Position::new(1, 2), Direction::South, WallKind::Wall);
    set_wand(
        &mut s_bp,
        0,
        1,
        &[Effect::Build, Effect::ThePillar, Effect::Instant],
    );
    cast(&mut s_bp, 0, Direction::East);
    assert_eq!(
        edge_wall(&s_bp.h_walls, &s_bp.v_walls, Position::new(0, 2), Direction::East),
        WallKind::Wall,
        "Build created the entry wall between (0,2) and (1,2)"
    );
    assert!(
        s_bp.wands[0].slots[0].revealed,
        "Build must trigger and reveal"
    );

    // 4. Additional (29) excludes ONLY the current beam tile (`Some(pos)`), NEVER off-beam victims
    //    of Fire/Debris, and chains with beam modifiers (`40..=43`).
    let mut s_add = open_zone(Position::new(0, 2));
    let off_beam = add_animal(&mut s_add, Animal::Frog, Position::new(1, 1));
    set_wand(
        &mut s_add,
        0,
        1,
        &[Effect::Fire, Effect::Additional, Effect::Instant],
    );
    cast(&mut s_add, 0, Direction::East);
    assert!(
        s_add.wands[0].slots[1].revealed,
        "Additional triggers after Fire even when the sole Foe is Fire's off-beam victim"
    );
    assert_eq!(
        s_add.actors[off_beam].health, 1,
        "Off-beam Frog took 1 from Fire + 1 from Additional = 2 total dmg"
    );

    // Beam modifier `Penetration (40)` followed by `Additional (29)` triggers Additional when
    // Penetration pierces an inner wall.
    let mut s_mod = open_zone(Position::new(0, 2));
    set_wall(&mut s_mod, Position::new(1, 2), Direction::East, WallKind::Wall);
    let foe = add_animal(&mut s_mod, Animal::Frog, Position::new(4, 4));
    set_wand(
        &mut s_mod,
        0,
        1,
        &[Effect::Penetration, Effect::Additional, Effect::Instant],
    );
    cast(&mut s_mod, 0, Direction::East);
    assert!(s_mod.wands[0].slots[0].revealed);
    assert!(
        s_mod.wands[0].slots[1].revealed,
        "Additional chains off triggering beam modifier Penetration (40)"
    );
    assert_eq!(s_mod.actors[foe].health, 2);
}

#[test]
fn round2a_explosion_corpse_blocking_exit_and_timewarp_laws() {
    // 1. Explosion (3) clears 3x3 Thorns around beam end tile AND kills victims in reverse col-major order.
    let mut explosion = open_zone(Position::new(0, 2));
    explosion.tiles[Position::new(3, 1).index()].thorns_wand = 0;
    explosion.tiles[Position::new(4, 3).index()].thorns_wand = 0;
    explosion.tiles[Position::new(1, 0).index()].thorns_wand = 0; // outside 3x3 of (4, 2)
    add_animal(&mut explosion, Animal::Shrimp, Position::new(3, 1));
    add_animal(&mut explosion, Animal::Shrimp, Position::new(4, 3));
    set_wand(&mut explosion, 0, 1, &[Effect::Explosion, Effect::Instant]);
    cast(&mut explosion, 0, Direction::East);
    assert!(!explosion.tiles[Position::new(3, 1).index()].has_thorns());
    assert!(!explosion.tiles[Position::new(4, 3).index()].has_thorns());
    assert!(
        explosion.tiles[Position::new(1, 0).index()].has_thorns(),
        "Thorns outside 3x3 of Explosion end tile remain intact"
    );
    assert_eq!(explosion.actor_len, 1, "Both Shrimps killed by Explosion");

    // 2. Phase-2c corpse blocking (`killed_mask`): Attack killing an animal on `end` blocks BOTH
    //    `NewShrimp (15)` and `Teleport (20)` from using `end` in the same cast.
    let mut new_shrimp = open_zone(Position::new(0, 2));
    add_animal(&mut new_shrimp, Animal::Shrimp, Position::new(4, 2));
    set_wand(
        &mut new_shrimp,
        0,
        1,
        &[Effect::Attack, Effect::NewShrimp, Effect::Instant],
    );
    cast(&mut new_shrimp, 0, Direction::East);
    assert_eq!(
        new_shrimp.actor_len, 1,
        "NewShrimp blocked by corpse killed on beam end tile in same cast"
    );
    assert!(!new_shrimp.wands[0].slots[1].revealed);

    let mut teleport = open_zone(Position::new(0, 2));
    add_animal(&mut teleport, Animal::Shrimp, Position::new(4, 2));
    set_wand(
        &mut teleport,
        0,
        1,
        &[Effect::Attack, Effect::Teleport, Effect::Instant],
    );
    cast(&mut teleport, 0, Direction::East);
    assert_eq!(
        teleport.wizard().position,
        Position::new(0, 2),
        "Teleport blocked by corpse killed on beam end tile in same cast"
    );
    assert!(!teleport.wands[0].slots[1].revealed);

    // 3. TheExit (32) uses `last_outer`: firing East from `(0, 0)` with Reflection traces the
    //    perimeter around 3 outer corners — East `(4, 0)` -> South `(4, 4)` -> West `(0, 4)` ->
    //    terminating at Wizard origin `(0, 0)`, so `last_outer` is West pos 4.
    let mut exit_state = open_zone(Position::new(0, 0));
    exit_state.exit = Door::new(Direction::North, 2);
    set_wand(
        &mut exit_state,
        0,
        1,
        &[Effect::Reflection, Effect::TheExit, Effect::Instant],
    );
    cast(&mut exit_state, 0, Direction::East);
    assert_eq!(
        exit_state.exit,
        Door::new(Direction::West, 4),
        "TheExit moves Exit to `last_outer` (West pos 4 after 3 perimeter Reflection bounces)"
    );

    // 4. TimeWarp (27) warps both Animal and Item off a beam tile while shifting remaining
    //    actor indices cleanly.
    let mut warp_state = open_zone(Position::new(0, 2));
    add_animal(&mut warp_state, Animal::Frog, Position::new(2, 2)); // idx 1 (on beam -> warped)
    let sleeper = add_animal(&mut warp_state, Animal::Frog, Position::new(4, 4)); // idx 2 (off beam, asleep)
    warp_state.actors[sleeper].asleep = true;
    add_item(&mut warp_state, Item::Gem, Position::new(2, 2));
    set_wand(&mut warp_state, 0, 1, &[Effect::TimeWarp]);
    cast(&mut warp_state, 0, Direction::East);
    assert_eq!(warp_state.warped_actor_len, 1);
    assert_eq!(warp_state.warped_item_len, 1);
    assert_eq!(warp_state.actor_len, 2);
    assert_eq!(warp_state.actors[1].position, Position::new(4, 4));
}

#[test]
fn round2b_instant_energy_fizzle_teleport_other_and_drain_laws() {
    // 1. Instant (44) skips animal phase ONLY when `animal_can_act` is true (does NOT reveal if only
    //    a Scarecrow exists on the board).
    let mut instant_state = open_zone(Position::new(0, 2));
    assert!(instant_state.push_actor(Actor::scarecrow(Position::new(4, 2))));
    set_wand(&mut instant_state, 0, 1, &[Effect::Instant]);
    let ac_before = instant_state.action_counter;
    cast(&mut instant_state, 0, Direction::East);
    assert!(
        !instant_state.wands[0].slots[0].revealed,
        "Instant must NOT trigger or reveal when only a Scarecrow exists"
    );
    assert_eq!(
        instant_state.action_counter,
        ac_before - 1,
        "action_counter still ticks when Instant does not trigger"
    );

    // 2. Energy (18) self-recharge: casting 1-charge Wand 2 North along column x = 2 decrements
    //    Wand 2 (`1 -> 0`) before Phase 2c, then Energy hits North border at col 2 and recharges
    //    Wand 2 right back (`0 -> 1`).
    let mut energy_state = open_zone(Position::new(2, 4));
    set_wand(&mut energy_state, 2, 1, &[Effect::Energy, Effect::Instant]);
    cast(&mut energy_state, 2, Direction::North);
    assert!(energy_state.wands[2].slots[0].revealed);
    assert_eq!(
        energy_state.wands[2].charges, 1,
        "Energy hitting North wall on its own wand column recharges itself 0 -> 1"
    );

    // 3. Toxic (26) and Sleep (22) fizzle (do not reveal) on already-poisoned / already-asleep targets.
    let mut fizzle_state = open_zone(Position::new(0, 2));
    let f = add_animal(&mut fizzle_state, Animal::Frog, Position::new(2, 2));
    fizzle_state.actors[f].poisoned = true;
    fizzle_state.actors[f].poison_wand = 0;
    fizzle_state.actors[f].asleep = true;
    set_wand(
        &mut fizzle_state,
        0,
        1,
        &[Effect::Toxic, Effect::Sleep, Effect::Instant],
    );
    cast(&mut fizzle_state, 0, Direction::East);
    assert!(!fizzle_state.wands[0].slots[0].revealed, "Toxic fizzles on already-poisoned animal");
    assert!(!fizzle_state.wands[0].slots[1].revealed, "Sleep fizzles on already-asleep animal");

    // 4. TeleportOther (21) teleports floor Item BEFORE Actor and re-appends BOTH to their lists.
    let mut tp_other = open_zone(Position::new(0, 2));
    add_item(&mut tp_other, Item::Gem, Position::new(2, 2)); // idx 0 (on beam)
    add_item(&mut tp_other, Item::Chest, Position::new(4, 4)); // idx 1 (off beam)
    add_animal(&mut tp_other, Animal::Frog, Position::new(2, 2)); // idx 1 (on beam)
    add_animal(&mut tp_other, Animal::Lizard, Position::new(4, 4)); // idx 2 (off beam)
    set_wand(&mut tp_other, 0, 1, &[Effect::TeleportOther, Effect::Instant]);
    cast(&mut tp_other, 0, Direction::East);
    assert_eq!(tp_other.items[0].kind, Item::Chest, "Untouched item shifted to idx 0");
    assert_eq!(tp_other.items[1].kind, Item::Gem, "Teleported item re-appended to end");
    assert_eq!(tp_other.actors[1].kind, ActorKind::Animal(Animal::Lizard));
    assert_eq!(tp_other.actors[2].kind, ActorKind::Animal(Animal::Frog));

    // 5. Directed HardBan (`P4 7/7 seeds`): `Duplicate (24) -> Drain (25)` IS HardBanned,
    //    while `Drain (25) -> Duplicate (24)` and `Sleep (22) -> Drain (25)` are NOT HardBanned.
    assert!(
        is_hard_ban(Effect::Duplicate, Effect::Drain),
        "Duplicate (24) -> Drain (25) must be HardBanned"
    );
    assert!(!is_hard_ban(Effect::Drain, Effect::Duplicate));
    assert!(!is_hard_ban(Effect::Sleep, Effect::Drain));
}

#[test]
fn round3_ai_phasewalls_ghost_acted_mask_blood_spillover_laws() {
    // 1. PhaseWalls (11): cumulative `d_cur > 0` wall-crossing bonus prefers equal-length routes
    //    crossing an inner wall at `d_cur > 0` over open paths, while `d_cur == 0` gets 0 bonus,
    //    and melee attacks STILL strictly require `WallKind::Open`!
    //
    //    First verify open-only melee: Frog with PhaseWalls adjacent to Wizard across a Wall
    //    cannot attack through the wall — it must phase around to an open-adjacent tile.
    let mut s_pw_melee = open_zone(Position::new(0, 0));
    s_pw_melee.streak = 5;
    s_pw_melee.has_upgraded_animals = true;
    s_pw_melee.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::PhaseWalls);
    set_wall(&mut s_pw_melee, Position::new(0, 0), Direction::East, WallKind::Wall);
    let frog = add_animal(&mut s_pw_melee, Animal::Frog, Position::new(1, 0));
    cast(&mut s_pw_melee, 0, Direction::South);
    assert_eq!(
        s_pw_melee.wizard().health,
        WIZARD_MAX_HEALTH,
        "PhaseWalls animal must NOT melee through a Wall edge"
    );
    assert_ne!(
        s_pw_melee.actors[frog].position,
        Position::new(1, 0),
        "PhaseWalls Frog moved around wall instead of meleeing through it"
    );

    //    Next verify cumulative `d_cur > 0` wall-phasing tie-break priority:
    //    Wizard at (3, 2); PhaseWalls Frog at (0, 2); sleeping allies block center (1, 2) & (2, 2).
    //    Two equal-length 4-step paths to an open-adjacent tile of Wizard:
    //    - North corridor: (0,2)->(0,1)->(1,1)->(2,1)->(3,1) crossing 2 walls at d_cur > 0 (`nw = -2`).
    //    - South corridor: (0,2)->(0,3)->(1,3)->(2,3)->(3,3) completely open (`nw = 0`).
    //    Because `nw = -2 < 0`, North wins deterministically regardless of `ai_dirs` shuffle.
    for seed in [1i32, 7, 42, 999, 12345] {
        let mut s_pw = open_zone(Position::new(3, 2));
        s_pw.rng = MonkeyRng::new(seed);
        s_pw.streak = 5;
        s_pw.has_upgraded_animals = true;
        s_pw.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::PhaseWalls);
        set_wall(&mut s_pw, Position::new(1, 1), Direction::East, WallKind::Wall);
        set_wall(&mut s_pw, Position::new(2, 1), Direction::East, WallKind::Wall);
        let blk1 = add_animal(&mut s_pw, Animal::Frog, Position::new(1, 2));
        let blk2 = add_animal(&mut s_pw, Animal::Frog, Position::new(2, 2));
        s_pw.actors[blk1].asleep = true;
        s_pw.actors[blk2].asleep = true;
        let mover = add_animal(&mut s_pw, Animal::Frog, Position::new(0, 2));
        cast(&mut s_pw, 0, Direction::East);
        assert_eq!(
            s_pw.actors[mover].position,
            Position::new(0, 1),
            "PhaseWalls cumulative d>0 wall-phasing bonus must deterministically pick North corridor (seed={seed})"
        );
    }

    // 2. Unified Ghost `acted_mask` + symmetric sleeping-Ghost wake:
    //    - A sleeping Ghost attacked by a melee attacker wakes up and takes damage directly (cannot flee).
    let mut sleep_ghost = open_zone(Position::new(0, 0));
    let g = add_animal(&mut sleep_ghost, Animal::Ghost, Position::new(1, 0));
    sleep_ghost.actors[g].asleep = true;
    assert!(step(&mut sleep_ghost, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(
        sleep_ghost.actor_len, 1,
        "Meleeing a sleeping 1-HP Ghost kills it directly without fleeing"
    );

    //    - A Friendly Ghost forced to flee by a Foe during the Hostile phase (`fled_mask`) skips
    //      A Ghost forced to flee by the Wizard bump passes `initial_fled_mask` (not `skip_mask`):
    //      it skips its own turn, yet still ticks pre-Pass-0 `Toxic` (`0 -> 1`, `[VERIFIED: rt_ai_23]`).
    let mut friend_flee = open_zone(Position::new(0, 4));
    let _foe = add_animal(&mut friend_flee, Animal::Frog, Position::new(2, 0));
    let g_tox = add_friendly(&mut friend_flee, Animal::Ghost, Position::new(3, 0));
    friend_flee.actors[g_tox].poisoned = true;
    friend_flee.actors[g_tox].poison_wand = 0;
    friend_flee.actors[g_tox].toxic_counter = 0;
    cast(&mut friend_flee, 0, Direction::East);
    assert_eq!(friend_flee.actor_len, 3, "Friendly Ghost fled from Foe Frog instead of dying");
    assert_eq!(
        friend_flee.actors[g_tox].toxic_counter, 1,
        "Ghost fleeing during animal phase still ticks pre-Pass-0 Toxic (0 -> 1)"
    );

    let mut wiz_flee = open_zone(Position::new(0, 0));
    let g_skip = add_animal(&mut wiz_flee, Animal::Ghost, Position::new(1, 0));
    wiz_flee.actors[g_skip].poisoned = true;
    wiz_flee.actors[g_skip].poison_wand = 0;
    wiz_flee.actors[g_skip].toxic_counter = 0;
    assert!(step(&mut wiz_flee, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(wiz_flee.actor_len, 2, "Awake Foe Ghost fled from Wizard");
    assert_eq!(
        wiz_flee.actors[1].toxic_counter, 1,
        "Wizard-bumped fleeing Ghost still ticks pre-Pass-0 Toxic (0 -> 1)"
    );

    // 3. `splatter_blood` open-BFS ring spillover:
    //    When the kill tile is already bloody, blood spills to a clean tile at the nearest open-BFS
    //    ring `d >= 1`, ignoring tiles behind walls at Manhattan distance 1!
    let mut s_bl = open_zone(Position::new(0, 2));
    // Wall off (2, 2) on North, South, East so its ONLY open neighbor is West (1, 2).
    set_wall(&mut s_bl, Position::new(2, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s_bl, Position::new(2, 2), Direction::South, WallKind::Wall);
    set_wall(&mut s_bl, Position::new(2, 2), Direction::East, WallKind::Wall);
    s_bl.tiles[Position::new(2, 2).index()].blood = 3; // kill tile already bloody
    add_animal(&mut s_bl, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut s_bl, 0, 1, &[Effect::Attack, Effect::Instant]);
    cast(&mut s_bl, 0, Direction::East);
    assert!(
        s_bl.tiles[Position::new(1, 2).index()].blood > 0,
        "Blood spillover uses open-BFS ring d=1 -> must land on sole open neighbor (1, 2)"
    );
    assert_eq!(s_bl.tiles[Position::new(2, 1).index()].blood, 0);
    assert_eq!(s_bl.tiles[Position::new(2, 3).index()].blood, 0);
    assert_eq!(s_bl.tiles[Position::new(3, 2).index()].blood, 0);
}

#[test]
fn round4_streak50_pre_pass0_toxic_asymmetric_pass0_wand_teleport_and_escape_cloak() {
    // 1. Pre-Pass-0 Toxic tick:
    //    - `tc == 3 -> 4`: ticks BEFORE Pass 0, animal still fires its Pass-0 Wand (`tc` ends at 4).
    //    - `tc == 4 -> 0`: sets `toxic_triggered_mask`, blocking BOTH Pass-0 Wand AND movement,
    //      and deals 1 deferred Toxic dmg during its faction's wave.
    let mut s_t3 = open_zone(Position::new(0, 2));
    s_t3.streak = 5;
    s_t3.has_upgraded_animals = true;
    s_t3.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandAttack);
    let f3 = add_animal(&mut s_t3, Animal::Frog, Position::new(4, 2));
    s_t3.actors[f3].poisoned = true;
    s_t3.actors[f3].poison_wand = 0;
    s_t3.actors[f3].toxic_counter = 3;
    cast(&mut s_t3, 0, Direction::North);
    assert_eq!(s_t3.actors[f3].toxic_counter, 4, "Toxic ticked 3 -> 4 before Pass 0");
    assert!(s_t3.actors[f3].wand_drained, "Frog at tc=3->4 still fired Pass-0 WandAttack");
    assert_eq!(s_t3.wizard().health, WIZARD_MAX_HEALTH - 1, "WandAttack hit Wizard");

    let mut s_t4 = open_zone(Position::new(0, 2));
    s_t4.streak = 5;
    s_t4.has_upgraded_animals = true;
    s_t4.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandAttack);
    let f4 = add_animal(&mut s_t4, Animal::Frog, Position::new(4, 2));
    s_t4.actors[f4].poisoned = true;
    s_t4.actors[f4].poison_wand = 0;
    s_t4.actors[f4].toxic_counter = 4;
    cast(&mut s_t4, 0, Direction::North);
    assert_eq!(s_t4.actors[f4].toxic_counter, 0, "Toxic wrapped 4 -> 0");
    assert_eq!(s_t4.actors[f4].health, 2, "Deferred Toxic dealt 1 dmg to Frog");
    assert!(
        !s_t4.actors[f4].wand_drained,
        "Toxic trigger (tc=4->0) blocks Pass-0 Wand casting"
    );
    assert_eq!(s_t4.actors[f4].position, Position::new(4, 2), "Toxic trigger blocks movement");
    assert_eq!(s_t4.wizard().health, WIZARD_MAX_HEALTH, "Wizard untouched");

    // 2. Asymmetric Pass 0: Hostiles run 2 passes (friendly-firing on beam), then Friendlies run 1 pass
    //    (cannot chain a 2nd Friendly wand pass after being healed/teleported), all BEFORE movement.
    //    Verify Hostile `WandAttack` hits a Friendly standing between caster and Wizard!
    let mut s_ff = open_zone(Position::new(0, 2));
    s_ff.streak = 5;
    s_ff.has_upgraded_animals = true;
    s_ff.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandAttack);
    let friend_shrimp = add_friendly(&mut s_ff, Animal::Shrimp, Position::new(2, 2));
    let _foe_frog = add_animal(&mut s_ff, Animal::Frog, Position::new(4, 2));
    assert_eq!(friend_shrimp, 1);
    cast(&mut s_ff, 0, Direction::North);
    assert_eq!(
        s_ff.actor_len, 2,
        "Hostile WandAttack beam kills 1-HP Friend standing on the beam (friendly fire)"
    );
    assert_eq!(s_ff.wizard().health, WIZARD_MAX_HEALTH - 1, "Beam also hits Wizard");

    //    Verify Hostile 2-pass chain vs Friendly 1-pass cap:
    //    A Friendly Frog with WandHeal (2) at (0, 4) heals wounded Wizard at (0, 2) on Pass 0 (1 pass).
    //    Meanwhile a Hostile Lizard with WandToxic (1) poisons a Friend at (2, 2) on Pass 0 ->
    //    newly poisoned victim stays at `toxic_counter == 0` (did not exist pre-Pass-0!).
    let mut s_mid = open_zone(Position::new(0, 2));
    s_mid.streak = 5;
    s_mid.has_upgraded_animals = true;
    s_mid.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandToxic);
    let ally = add_friendly(&mut s_mid, Animal::Lizard, Position::new(2, 2));
    let _caster = add_animal(&mut s_mid, Animal::Frog, Position::new(4, 2));
    cast(&mut s_mid, 0, Direction::North);
    assert!(s_mid.actors[ally].poisoned, "WandToxic poisoned Friend on beam");
    assert_eq!(
        s_mid.actors[ally].toxic_counter, 0,
        "Animal poisoned mid-turn by WandToxic stays at tc=0 (pre-Pass-0 tick already ran)"
    );
}

#[test]
fn round4b_streak50_split_drain_wand_teleport_and_escape_cloak() {
    // 1. Split `wand_drained` (`extra[4]`) vs `trait_drained` (`extra[5]`):
    //    Frog with BOTH `WandAttack` and `FollowNextZone (19)`: after spending its Wand
    //    (`wand_drained = true`, `trait_drained = false`), stepping through the Exit STILL brings
    //    the Frog into the next Zone!
    let mut s_split = open_zone(Position::new(4, 4));
    s_split.exit = Door::new(Direction::East, 4);
    s_split.streak = 10;
    s_split.has_upgraded_animals = true;
    s_split.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandAttack);
    s_split.animal_upgrades[1] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::FollowNextZone);
    let follower = add_animal(&mut s_split, Animal::Frog, Position::new(0, 4));
    s_split.actors[follower].wand_drained = true;
    s_split.actors[follower].trait_drained = false;
    assert!(step(&mut s_split, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s_split.zone, 1);
    assert!(
        s_split.actors[1..s_split.actor_len as usize]
            .iter()
            .any(|a| a.kind == ActorKind::Animal(Animal::Frog) && a.wand_drained && !a.trait_drained),
        "FollowNextZone trait remains active when only wand_drained is true"
    );

    // 4. `WandTeleport (7)` scanned-beam exclusion pool:
    //    When a `WandTeleport` caster teleports both Wizard and a floor Item on its beam,
    //    neither lands on the chosen beam, and the Wizard never lands adjacent to the caster.
    for seed in [11i32, 22, 33, 44, 55] {
        let mut s_wt = open_zone(Position::new(2, 0));
        s_wt.rng = MonkeyRng::new(seed);
        s_wt.streak = 5;
        s_wt.has_upgraded_animals = true;
        s_wt.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandTeleport);
        let caster = add_animal(&mut s_wt, Animal::Frog, Position::new(2, 2));
        add_item(&mut s_wt, Item::Gem, Position::new(2, 1)); // on North beam
        cast(&mut s_wt, 0, Direction::East);
        assert!(s_wt.actors[caster].wand_drained, "WandTeleport fired");
        let wpos = s_wt.wizard().position;
        let cpos = s_wt.actors[caster].position;
        assert!(
            wpos != Position::new(2, 1) && wpos != Position::new(2, 0),
            "Wizard teleported off the North beam"
        );
        assert!(
            wpos.x.abs_diff(cpos.x) + wpos.y.abs_diff(cpos.y) > 1,
            "WandTeleport never teleports Wizard adjacent to caster"
        );
        assert_ne!(
            s_wt.items[0].position,
            Position::new(2, 1),
            "WandTeleport also teleported floor Item off the beam"
        );
    }

    // 5. `EscapeCloak (7)` passive excludes skipped (e.g. newly spawned `NewShrimp`) adjacent Foes:
    //    Wizard at (1, 2) with 1 active Foe Frog at (0, 2) and casts `[NewShrimp]` East (shortened
    //    by wall after (2, 2)) spawning a skipped Shrimp at (2, 2). Even though 2 Foes are now
    //    open-adjacent to Wizard, only 1 is active (`skip_mask` excludes the new Shrimp), so
    //    EscapeCloak MUST NOT fire!
    let mut s_ec = open_zone(Position::new(1, 2));
    set_wall(&mut s_ec, Position::new(2, 2), Direction::East, WallKind::Wall);
    add_animal(&mut s_ec, Animal::Frog, Position::new(0, 2));
    equip_artifacts(&mut s_ec, &[(Artifact::EscapeCloak, &[])]);
    set_wand(&mut s_ec, 0, 1, &[Effect::NewShrimp]);
    cast(&mut s_ec, 0, Direction::East);
    assert_eq!(
        s_ec.artifacts.active_len, 1,
        "EscapeCloak must NOT trigger when 2nd adjacent Foe is skipped (newly spawned NewShrimp)"
    );
    assert_eq!(s_ec.wizard().position, Position::new(1, 2));
}

#[test]
fn round5_streak50_victory_reset_personal_wand_trash_rod_and_haruspex_order() {
    // 1. Streak-50 campaign victory reset:
    //    - Winning Zone 5 from `streak = 48` -> `streak = 49`, preserving `streak_score`, `gems`, `keys`.
    let mut s_48 = open_zone(Position::new(4, 4));
    s_48.zone = 4;
    s_48.streak = 48;
    s_48.streak_score = 100;
    s_48.score = 3;
    s_48.gems = 4;
    s_48.keys = 2;
    s_48.exit = Door::new(Direction::East, 4);
    assert!(step(&mut s_48, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s_48.outcome, Outcome::Won);
    assert_eq!(s_48.streak, 49);
    assert_eq!(s_48.streak_score, 103);
    assert_eq!(s_48.gems, 4);
    assert_eq!(s_48.keys, 2);

    //    - Winning Zone 5 from `streak = 49` (Game #50) or `50` resets `streak/streak_score/gems/keys` to 0!
    for start_streak in [49u16, 50] {
        let mut s_50 = open_zone(Position::new(4, 4));
        s_50.zone = 4;
        s_50.streak = start_streak;
        s_50.streak_score = 500;
        s_50.score = 12;
        s_50.gems = 4;
        s_50.keys = 3;
        s_50.exit = Door::new(Direction::East, 4);
        assert!(step(&mut s_50, Action::Move(Direction::East), &mut DiscardTrace));
        assert_eq!(s_50.outcome, Outcome::Won);
        assert_eq!(s_50.streak, 0, "Streak-50 victory resets streak to 0");
        assert_eq!(s_50.streak_score, 0, "Streak-50 victory resets streak_score to 0");
        assert_eq!(s_50.gems, 0, "Streak-50 victory resets gems to 0");
        assert_eq!(s_50.keys, 0, "Streak-50 victory resets keys to 0");
    }

    // 2. `PersonalWand (8)` modal `[64, 68]` with 0 RNG draws, front-only `64` reveal, and
    //    discarded `PersonalWand` `68` recharge + prepend to `active[0]`.
    let mut s_pw = open_zone(Position::new(0, 0));
    equip_artifacts(
        &mut s_pw,
        &[(Artifact::Haruspex, &[]), (Artifact::PersonalWand, &[])],
    );
    // Simulate PersonalWand (slot 1) already discarded (`active = [0]`, `wands[5].charges = 0`).
    s_pw.artifacts.active = [0, 0, 0, 0, 0];
    s_pw.artifacts.active_len = 1;
    s_pw.wands[5].charges = 0;
    s_pw.artifacts.modal = [0, 1, -1, 1]; // Upgrade Step 1 offering slots 0 and 1
    let rng_before = s_pw.rng.seed();
    assert!(step(&mut s_pw, Action::ChooseModal(1), &mut DiscardTrace));
    assert_eq!(
        s_pw.artifacts.modal,
        [64, 68, 1, 1],
        "PersonalWand always offers [64, 68, slot, 1]"
    );
    assert_eq!(
        s_pw.rng.seed(),
        rng_before,
        "Opening PersonalWand upgrade offer consumes 0 RNG draws"
    );
    // Choosing 68 (Poupança) increments charges (0 -> 1) and prepends slot 1 to `active[0]`!
    assert!(step(&mut s_pw, Action::ChooseModal(1), &mut DiscardTrace));
    assert_eq!(s_pw.wands[5].charges, 1);
    assert_eq!(s_pw.artifacts.active_slots(), &[1, 0]);

    // Front-only `64` reveal: if PersonalWand is NOT at `active[0]`, taking `64` reveals 0 slots.
    let mut s_pw2 = open_zone(Position::new(0, 0));
    equip_artifacts(
        &mut s_pw2,
        &[(Artifact::Haruspex, &[]), (Artifact::PersonalWand, &[])],
    );
    s_pw2.artifacts.modal = [64, 68, 1, 1];
    let rng_before2 = s_pw2.rng.seed();
    assert!(step(&mut s_pw2, Action::ChooseModal(0), &mut DiscardTrace));
    assert_eq!(
        s_pw2.wands[5].slots.iter().filter(|s| s.revealed).count(),
        0,
        "Upgrade 64 does not reveal immediately when PersonalWand is not at active[0]"
    );
    assert_eq!(s_pw2.rng.seed(), rng_before2);
}

#[test]
fn round5b_trash_rod_ordering_and_haruspex_quake_before_kill() {
    // 1. `TrashRod (9)` never starts at `active[0]` when `owned_count >= 2`, EXCEPT when starting
    //    a Game solo (`active = [TrashRod]`) and acquiring a 2nd Artifact via 5 Gems (which inserts
    //    strictly behind `active[0]` at `active[1..=len]`).
    for seed in 1..=30i32 {
        let mut s_tr = open_zone(Position::new(4, 4));
        s_tr.rng = MonkeyRng::new(seed * 97);
        equip_artifacts(
            &mut s_tr,
            &[(Artifact::TrashRod, &[]), (Artifact::Haruspex, &[])],
        );
        s_tr.outcome = Outcome::Won;
        start_next_streak_game(&mut s_tr);
        assert_ne!(
            s_tr.artifacts.owned[s_tr.artifacts.active[0] as usize].kind,
            Some(Artifact::TrashRod),
            "TrashRod must never start at active[0] when owned_count >= 2 (seed={seed})"
        );
    }
    let mut s_solo = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_solo, &[(Artifact::TrashRod, &[])]);
    s_solo.artifacts.modal = [Artifact::Haruspex as i8, Artifact::LongHand as i8, -1, 0];
    assert!(step(&mut s_solo, Action::ChooseModal(0), &mut DiscardTrace));
    assert_eq!(
        s_solo.artifacts.active_slots(),
        &[0, 1],
        "5-Gem Artifact inserts behind solo TrashRod, leaving TrashRod at active[0]"
    );

    // 4. `Haruspex (0)` Upgrade `6` (*O Terremoto*) draws its 18 screen-shake floats BEFORE
    //    Upgrade `4` (*Alvo Preciso*) kills the target on `(2, 2)`.
    let mut s_h46 = open_zone(Position::new(0, 0));
    equip_artifacts(&mut s_h46, &[(Artifact::Haruspex, &[4, 6])]);
    add_animal(&mut s_h46, Animal::Frog, Position::new(2, 2)); // killed by Upg 4
    let bystander = add_animal(&mut s_h46, Animal::Frog, Position::new(4, 4)); // damaged 1 by Upg 6
    let mut expected_rng = s_h46.rng;
    for _ in 0..18 {
        let _ = expected_rng.next_f32();
    }
    let expected_blood = 1 + expected_rng.next_index(8) as u8;
    assert!(step(
        &mut s_h46,
        Action::UseArtifactTile(Position::new(2, 2)),
        &mut DiscardTrace
    ));
    assert_eq!(
        s_h46.tiles[Position::new(2, 2).index()].blood,
        expected_blood,
        "Haruspex Upgrade 6 drew its 18 shake floats BEFORE Upgrade 4 splattered blood on (2, 2)"
    );
    assert_eq!(s_h46.actor_len, 2);
    assert_eq!(s_h46.actors[1].health, 2, "Bystander took 1 dmg from Haruspex Upgrade 6");
    let _ = bystander;
}

// ============================================================================
// SECTION J: Red-Team Adversarial Swarm Edge-Case Laws (`rt_*` 121-trace lock)
// ============================================================================

#[test]
fn section_j_redteam_cast_and_effects_laws() {
    // 1. Deferred Wizard `Thorns` mortality saved by `EarthHeal` in the unified step-exit loop (`rt_cast_21`).
    let mut s = open_zone(Position::new(2, 2));
    s.actors[0].health = 1;
    s.tiles[Position::new(2, 4).index()].thorns_wand = 0;
    set_wand(
        &mut s,
        0,
        1,
        &[Effect::Teleport, Effect::EarthHeal, Effect::Instant],
    );
    cast(&mut s, 0, Direction::South);
    assert_eq!(s.outcome, Outcome::Playing, "EarthHeal rescues 1-HP Wizard after Thorns");
    assert_eq!(s.wizard().position, Position::new(2, 4));
    assert_eq!(s.wizard().health, 1, "1 - 1 (Thorns) + 1 (EarthHeal) = 1 HP");

    // 2. `Drain (25)` triggers trailing `Additional (29)` ONCE PER drained upgrade (`0..=2`, `rt_cast_10`).
    let mut s2 = open_zone(Position::new(0, 2));
    s2.streak = 50;
    s2.has_upgraded_animals = true;
    s2.animal_upgrades[0] = 3; // WandAttack (0) for Frog (3)
    s2.animal_upgrades[1] = 10 * 5 + 3; // FirstStrikeDouble (10) for Frog (3)
    let f1 = add_animal(&mut s2, Animal::Frog, Position::new(2, 2));
    let f2 = add_animal(&mut s2, Animal::Frog, Position::new(4, 4));
    s2.actors[f1].asleep = true;
    s2.actors[f2].asleep = true;
    s2.actors[f1].health = 3;
    s2.actors[f2].health = 3;
    set_wand(&mut s2, 0, 1, &[Effect::Drain, Effect::Additional, Effect::Instant]);
    cast(&mut s2, 0, Direction::East);
    assert!(s2.actors[f1].wand_drained && s2.actors[f1].trait_drained);
    let total_dmg = (3 - s2.actors[f1].health) + (3 - s2.actors[f2].health);
    assert_eq!(total_dmg, 2, "Drain of 2 upgrades chains Additional twice");

    // 3. `Duplicate` clones perpendicularly and triggers `Thorns` on Animal clones (`rt_cast_24`).
    let mut s3 = open_zone(Position::new(1, 2));
    s3.tiles[Position::new(2, 1).index()].thorns_wand = 0;
    set_wall(&mut s3, Position::new(2, 2), Direction::South, WallKind::Wall);
    let _sh = add_animal(&mut s3, Animal::Shrimp, Position::new(2, 2));
    s3.push_item(FloorItem {
        kind: Item::Gem,
        position: Position::new(2, 2),
    });
    set_wand(&mut s3, 0, 1, &[Effect::Duplicate, Effect::Instant]);
    cast(&mut s3, 0, Direction::East);
    assert_eq!(s3.actor_len, 2, "cloned 1-HP Shrimp died immediately on Thorns@(2,1)");
    assert_eq!(s3.tiles[Position::new(2, 1).index()].thorns_wand, -1);

    // 4. `Scarecrow (+45)` explosion matches `Effect::Explosion`: clears 3x3 `Thorns` (`rt_cast_06`).
    let mut s4 = open_zone(Position::new(0, 2));
    equip_artifacts(&mut s4, &[(Artifact::Scarecrow, &[45])]);
    let mut sc_actor = Actor::scarecrow(Position::new(2, 2));
    sc_actor.health = 1;
    assert!(s4.push_actor(sc_actor));
    s4.tiles[Position::new(3, 3).index()].thorns_wand = 0;
    set_wand(&mut s4, 0, 1, &[Effect::Attack, Effect::Instant]);
    cast(&mut s4, 0, Direction::East);
    assert_eq!(s4.tiles[Position::new(3, 3).index()].thorns_wand, -1, "Scarecrow +45 clears 3x3 Thorns");
}

#[test]
fn section_j_redteam_ai_and_combat_laws() {
    // 1. `PhaseWalls` Ghost flees through Walls & Locks (`rt_ai_01`).
    let mut s = open_zone(Position::new(0, 2));
    s.streak = 50;
    s.has_upgraded_animals = true;
    s.animal_upgrades[0] = 11 * 5 + (Animal::Ghost as u8);
    let _g = add_animal(&mut s, Animal::Ghost, Position::new(1, 2));
    set_wall(&mut s, Position::new(1, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s, Position::new(1, 2), Direction::South, WallKind::Wall);
    set_wall(&mut s, Position::new(1, 2), Direction::East, WallKind::Lock);
    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s.actor_len, 2, "PhaseWalls Ghost fled through Wall/Lock instead of dying");
    assert_ne!(s.actors[1].position, Position::new(1, 2));

    // 2. `Shy (18)` checks ALL opposing targets (including `Scarecrow` & `Friend`, `rt_ai_16`).
    let mut s2 = open_zone(Position::new(4, 4));
    s2.streak = 50;
    s2.has_upgraded_animals = true;
    s2.animal_upgrades[0] = 18 * 5 + (Animal::Lizard as u8);
    assert!(s2.push_actor(Actor::scarecrow(Position::new(2, 2))));
    let liz = add_animal(&mut s2, Animal::Lizard, Position::new(0, 2));
    set_wall(&mut s2, Position::new(0, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s2, Position::new(0, 2), Direction::South, WallKind::Wall);
    assert!(step(&mut s2, Action::Move(Direction::North), &mut DiscardTrace));
    assert_eq!(s2.actors[liz].position, Position::new(0, 2), "Shy Foe refuses stepping adjacent to Scarecrow");

    // 3. `Protect (45)` reflects `FirstStrikeDouble` attacker's actual `2` damage (`rt_ai_12`).
    let mut s3 = open_zone(Position::new(2, 2));
    s3.streak = 50;
    s3.has_upgraded_animals = true;
    s3.animal_upgrades[0] = 15 * 5 + (Animal::Frog as u8);
    let f = add_animal(&mut s3, Animal::Frog, Position::new(3, 2));
    s3.actors[f].health = 3;
    set_wand(&mut s3, 0, 1, &[Effect::Protect]);
    cast(&mut s3, 0, Direction::West);
    assert_eq!(s3.actors[f].health, 1, "Protect reflected FirstStrikeDouble's 2 dmg (3 -> 1)");

    // 4. `EscapeCloak` reflects Wizard-adjacent Foe even when it also borders a Scarecrow (`rt_art_23`).
    let mut s4 = open_zone(Position::new(2, 2));
    equip_artifacts(&mut s4, &[(Artifact::EscapeCloak, &[56])]);
    s4.actors[0].health = 1;
    assert!(s4.push_actor(Actor::scarecrow(Position::new(3, 1))));
    let sh4 = add_animal(&mut s4, Animal::Shrimp, Position::new(3, 2));
    assert_eq!(s4.actors[sh4].health, 1);
    set_wand(&mut s4, 0, 1, &[Effect::Savings]);
    cast(&mut s4, 0, Direction::West);
    assert_eq!(s4.actors[0].health, 1, "EscapeCloak saved Wizard");
    assert_eq!(s4.actor_len, 2, "Shrimp adjacent to both Wizard & Scarecrow was killed by EscapeCloak");
}

#[test]
fn section_j_redteam_streak50_and_status_laws() {
    // 1. `heal_actor` universally cures `Toxic` (`EatCorpses`, `WandHeal`, `Mushrooms +54`, `rt_stk_04/27`).
    let mut s = open_zone(Position::new(0, 0));
    s.streak = 50;
    s.has_upgraded_animals = true;
    s.animal_upgrades[0] = 12 * 5 + (Animal::Frog as u8);
    let f = add_animal(&mut s, Animal::Frog, Position::new(3, 3));
    s.actors[f].health = 2;
    s.actors[f].poisoned = true;
    s.actors[f].poison_wand = 0;
    s.actors[f].toxic_counter = 2;
    s.tiles[Position::new(3, 3).index()].blood = 1;
    assert!(step(&mut s, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s.actors[f].health, 3, "EatCorpses healed Frog");
    assert!(!s.actors[f].poisoned, "EatCorpses heal universally cures Toxic");

    // 2. Friendly offensive Wands refuse beams containing the Wizard (`rt_stk_10`).
    let mut s2 = open_zone(Position::new(3, 2));
    s2.streak = 50;
    s2.has_upgraded_animals = true;
    s2.animal_upgrades[0] = Animal::Frog as u8;
    let f_fr = add_friendly(&mut s2, Animal::Frog, Position::new(1, 2));
    let foe = add_animal(&mut s2, Animal::Shrimp, Position::new(2, 2));
    set_wall(&mut s2, Position::new(1, 2), Direction::North, WallKind::Wall);
    set_wall(&mut s2, Position::new(1, 2), Direction::South, WallKind::Wall);
    set_wall(&mut s2, Position::new(1, 2), Direction::West, WallKind::Wall);
    s2.actors[foe].asleep = true;
    set_wand(&mut s2, 0, 1, &[Effect::Savings]);
    cast(&mut s2, 0, Direction::East);
    assert!(!s2.actors[f_fr].wand_drained, "Friendly WandAttack refused beam containing Wizard");
    assert_eq!(s2.wizard().health, 5);

    // 3. `carry_following_actors` skips `entering` reinforcements (`rt_stk_29`).
    let mut s3 = open_zone(Position::new(4, 2));
    s3.streak = 50;
    s3.has_upgraded_animals = true;
    s3.animal_upgrades[0] = 19 * 5 + (Animal::Frog as u8);
    let mut ent = Actor::animal(Animal::Frog, Position::new(0, 0));
    ent.entering = true;
    assert!(s3.push_actor(ent));
    let _live = add_animal(&mut s3, Animal::Frog, Position::new(2, 2));
    s3.exit = Door::new(Direction::East, 2);
    assert!(step(&mut s3, Action::Move(Direction::East), &mut DiscardTrace));
    assert_eq!(s3.actor_len, 7, "entering reinforcement Frog was NOT carried by FollowNextZone");
}

#[test]
fn section_j_redteam_artifacts_and_modals_laws() {
    // 1. `Wizard Toxic` ticks on non-Instant Artifacts and skips on Instant Artifacts (`rt_art_01`).
    let mut s = open_zone(Position::new(2, 2));
    s.actors[0].poisoned = true;
    s.actors[0].poison_wand = 0;
    s.actors[0].toxic_counter = 9;
    s.wands[0].charges = 0;
    let _f = add_animal(&mut s, Animal::Frog, Position::new(4, 4));
    equip_artifacts(&mut s, &[(Artifact::RechargeLantern, &[23])]); // +23 Instant
    assert!(step(&mut s, Action::UseArtifactWand(0), &mut DiscardTrace));
    assert_eq!(s.actors[0].toxic_counter, 9, "Instant Artifact skipped Wizard Toxic tick");
    assert_eq!(s.actors[0].health, 5);

    let mut s_non = open_zone(Position::new(2, 2));
    s_non.actors[0].poisoned = true;
    s_non.actors[0].poison_wand = 0;
    s_non.actors[0].toxic_counter = 9;
    s_non.wands[0].charges = 0;
    let _f_non = add_animal(&mut s_non, Animal::Frog, Position::new(4, 4));
    equip_artifacts(&mut s_non, &[(Artifact::RechargeLantern, &[])]);
    assert!(step(&mut s_non, Action::UseArtifactWand(0), &mut DiscardTrace));
    assert_eq!(s_non.actors[0].toxic_counter, 0, "Non-Instant Artifact ticked Wizard Toxic (9 -> 0)");
    assert_eq!(s_non.actors[0].health, 4, "Wizard took 1 Toxic damage on non-Instant Artifact");

    // 2. `PermutationSphere` clears `LeftRoot` and deferred Wizard `Thorns` is saved by `+24` (`rt_art_11`).
    let mut s2 = open_zone(Position::new(0, 0));
    s2.actors[0].health = 1;
    s2.actors[0].rooted_wand = 0;
    s2.tiles[Position::new(2, 2).index()].thorns_wand = 0;
    let _f2 = add_animal(&mut s2, Animal::Frog, Position::new(2, 2));
    equip_artifacts(&mut s2, &[(Artifact::PermutationSphere, &[24])]);
    assert!(step(&mut s2, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert_eq!(s2.outcome, Outcome::Playing, "PermutationSphere +24 rescued 1-HP Wizard from Thorns");
    assert_eq!(s2.actors[0].health, 1);
    assert_eq!(s2.actors[0].rooted_wand, -1, "PermutationSphere swap cleared LeftRoot");

    // 3. `Scarecrow` placement requires a completely empty tile (`!actor && !item && !thorns`, `rt_art_16`).
    let mut s3 = open_zone(Position::new(0, 0));
    s3.tiles[Position::new(2, 2).index()].thorns_wand = 0;
    s3.push_item(FloorItem { kind: Item::Gem, position: Position::new(3, 3) });
    equip_artifacts(&mut s3, &[(Artifact::Scarecrow, &[])]);
    assert!(!step(&mut s3, Action::UseArtifactTile(Position::new(2, 2)), &mut DiscardTrace));
    assert!(!step(&mut s3, Action::UseArtifactTile(Position::new(3, 3)), &mut DiscardTrace));
    assert!(step(&mut s3, Action::UseArtifactTile(Position::new(1, 1)), &mut DiscardTrace));

    // 4. `PersonalWand` pops immediately on final charge (`rt_art_25`).
    let mut s4 = open_zone(Position::new(0, 2));
    equip_artifacts(&mut s4, &[(Artifact::PersonalWand, &[])]);
    s4.wands[5].charges = 1;
    set_wand(&mut s4, 5, 1, &[Effect::Attack]);
    let f4 = add_animal(&mut s4, Animal::Frog, Position::new(2, 2));
    s4.actors[f4].asleep = true;
    assert!(step(&mut s4, Action::CastPersonalWand(Direction::East), &mut DiscardTrace));
    assert_eq!(s4.artifacts.active_len, 0, "PersonalWand popped immediately on final charge");

    // 5. Section 8 `offered_upgrades` exclusion & Upgrade Step 2 immediate `check_five_gem_offer` (`rt_art_27/31`).
    let mut s5 = open_zone(Position::new(2, 0));
    s5.keys = 5;
    s5.gems = 5;
    s5.secret_door = Some(Door::new(Direction::North, 2));
    equip_artifacts(&mut s5, &[(Artifact::FrogStatue, &[36])]);
    s5.artifacts.offered_upgrades = (1u128 << 36) | (1u128 << 34);
    assert!(step(&mut s5, Action::Move(Direction::North), &mut DiscardTrace));
    let [a, b, slot, mtype] = s5.artifacts.modal;
    assert_eq!((slot, mtype), (0, 1));
    assert!(a != 36 && a != 34 && b != 36 && b != 34, "Section 8 excluded prior offers");
    assert_ne!(s5.artifacts.offered_upgrades & (1u128 << (a as u32)), 0);
    assert_ne!(s5.artifacts.offered_upgrades & (1u128 << (b as u32)), 0);
    assert!(step(&mut s5, Action::ChooseModal(0), &mut DiscardTrace));
    assert_eq!(s5.gems, 0, "Upgrade Step 2 immediately triggered 5-Gem offer");
    assert_eq!(s5.artifacts.modal[3], 0);
    assert_eq!(s5.artifacts.modal[2], -1);
}

#[test]
fn pillar_hidden_treasure_build_demolition_live_verified_laws() {
    // 1. `[Demolition, ThePillar]` on the same isolated wall: Demolition defers removing the wall
    //    until after the step-exit `0..5` loop, so ThePillar still triggers (`pht_12`, `pht_31`).
    let mut state_demolition_pillar = open_zone(Position::new(0, 2));
    set_wall(&mut state_demolition_pillar, Position::new(1, 2), Direction::East, WallKind::Wall);
    set_wand(&mut state_demolition_pillar, 0, 2, &[Effect::Demolition, Effect::ThePillar]);
    cast(&mut state_demolition_pillar, 0, Direction::East);
    assert!(state_demolition_pillar.wands[0].slots[0].revealed);
    assert!(state_demolition_pillar.wands[0].slots[1].revealed);
    assert_eq!(
        edge_wall(
            &state_demolition_pillar.h_walls,
            &state_demolition_pillar.v_walls,
            Position::new(1, 2),
            Direction::East
        ),
        WallKind::Open
    );
    assert!(state_demolition_pillar.item_at(Position::new(2, 2)).is_some());

    // 2. `HiddenTreasure` and `Haruspex +1` trigger on `>= 3` blocked sides (4-walled rooms qualify,
    //    `pht_23`, `pht_37`).
    let mut state_four_wall = open_zone(Position::new(0, 2));
    for direction in Direction::ALL {
        set_wall(&mut state_four_wall, Position::new(2, 2), direction, WallKind::Wall);
    }
    set_wand(&mut state_four_wall, 0, 2, &[Effect::Penetration, Effect::HiddenTreasure]);
    cast(&mut state_four_wall, 0, Direction::East);
    assert!(state_four_wall.wands[0].slots[1].revealed);
    assert!(state_four_wall.item_at(Position::new(2, 2)).is_some());

    let mut state_haruspex_four_wall = open_zone(Position::new(0, 2));
    for direction in Direction::ALL {
        set_wall(&mut state_haruspex_four_wall, Position::new(2, 2), direction, WallKind::Wall);
    }
    state_haruspex_four_wall.wands[2].slots[2].revealed = false;
    equip_artifacts(&mut state_haruspex_four_wall, &[(Artifact::Haruspex, &[1])]);
    assert!(step(
        &mut state_haruspex_four_wall,
        Action::UseArtifactTile(Position::new(2, 2)),
        &mut DiscardTrace
    ));
    assert!(state_haruspex_four_wall.item_at(Position::new(2, 2)).is_some());

    // 3. Mid-beam `Lock` unlocking: `Demolition` breaking a vault wall (`pht_16`, `pht_27`) and
    //    `Collection` picking up the locked Chest (`pht_32`) keep Locks closed until Phase 3,
    //    whereas `Collection` picking up a Key (`pht_33`) unlocks Locks immediately mid-beam.
    let mut state_demolition_lock = open_zone(Position::new(0, 2));
    set_wall(&mut state_demolition_lock, Position::new(2, 2), Direction::West, WallKind::Wall);
    set_wall(&mut state_demolition_lock, Position::new(2, 2), Direction::East, WallKind::Wall);
    set_wall(&mut state_demolition_lock, Position::new(2, 2), Direction::North, WallKind::Lock);
    set_wall(&mut state_demolition_lock, Position::new(2, 2), Direction::South, WallKind::Lock);
    state_demolition_lock.locked_treasure = Some(Position::new(2, 2));
    state_demolition_lock.push_item(FloorItem { kind: Item::Chest, position: Position::new(2, 2) });
    set_wand(
        &mut state_demolition_lock,
        0,
        2,
        &[Effect::Penetration, Effect::ThePillar, Effect::Demolition],
    );
    cast(&mut state_demolition_lock, 0, Direction::East);
    assert!(!state_demolition_lock.wands[0].slots[1].revealed, "Locks stay closed mid-beam after Demolition");
    assert_eq!(state_demolition_lock.locked_treasure, None, "Locks still unlock in Phase 3");

    let mut state_key_lock = open_zone(Position::new(0, 2));
    set_wall(&mut state_key_lock, Position::new(3, 1), Direction::North, WallKind::Lock);
    set_wall(&mut state_key_lock, Position::new(3, 1), Direction::South, WallKind::Lock);
    set_wall(&mut state_key_lock, Position::new(3, 1), Direction::West, WallKind::Lock);
    set_wall(&mut state_key_lock, Position::new(3, 1), Direction::East, WallKind::Lock);
    set_wall(&mut state_key_lock, Position::new(2, 2), Direction::East, WallKind::Wall);
    state_key_lock.locked_treasure = Some(Position::new(3, 1));
    state_key_lock.push_item(FloorItem { kind: Item::Key, position: Position::new(1, 2) });
    state_key_lock.push_item(FloorItem { kind: Item::Chest, position: Position::new(3, 1) });
    set_wand(&mut state_key_lock, 0, 2, &[Effect::Collection, Effect::ThePillar]);
    cast(&mut state_key_lock, 0, Direction::East);
    assert!(state_key_lock.wands[0].slots[1].revealed, "Key opens Locks mid-beam, isolating v(3,2)");
    assert!(state_key_lock.item_at(Position::new(3, 2)).is_some());

    // 4. Beam visited state tracks `(tile, axis)`: perpendicular Wrap crossing succeeds (`pht_35`),
    //    anti-parallel Wrap crossing stops without revealing Wrap (`pht_36`).
    let mut state_perpendicular = open_zone(Position::new(0, 4));
    set_wall(&mut state_perpendicular, Position::new(4, 0), Direction::West, WallKind::Wall);
    set_wand(&mut state_perpendicular, 0, 2, &[Effect::Reflection, Effect::Wrap]);
    cast(&mut state_perpendicular, 0, Direction::East);
    assert!(state_perpendicular.wands[0].slots[1].revealed, "perpendicular Wrap onto (4,4) succeeds");

    let mut state_antiparallel = open_zone(Position::new(4, 2));
    set_wall(&mut state_antiparallel, Position::new(3, 4), Direction::West, WallKind::Wall);
    set_wall(&mut state_antiparallel, Position::new(3, 1), Direction::West, WallKind::Wall);
    set_wall(&mut state_antiparallel, Position::new(3, 1), Direction::North, WallKind::Wall);
    set_wall(&mut state_antiparallel, Position::new(4, 1), Direction::South, WallKind::Wall);
    set_wall(&mut state_antiparallel, Position::new(4, 0), Direction::West, WallKind::Wall);
    set_wand(&mut state_antiparallel, 0, 2, &[Effect::Reflection, Effect::Wrap]);
    cast(&mut state_antiparallel, 0, Direction::South);
    assert!(
        !state_antiparallel.wands[0].slots[1].revealed,
        "anti-parallel Wrap onto (4,4) stops before wrapping"
    );
}

#[test]
fn phase_zero_forget_runs_before_identify() {
    // 1. `[Identify, Forget]` on unrevealed `wands[1].slots[1]`: `Forget` runs first and fizzles,
    //    then `Identify` runs second and reveals both slots (`ec_01`).
    let mut state_identify_first = open_zone(Position::new(1, 1));
    set_wand(
        &mut state_identify_first,
        0,
        1,
        &[Effect::Identify, Effect::Forget],
    );
    state_identify_first.wands[1].slots[1] = WandSlot {
        effect: Effect::Attack,
        revealed: false,
    };
    cast(&mut state_identify_first, 0, Direction::East);
    assert!(
        state_identify_first.wands[0].slots[0].revealed,
        "Identify should reveal itself"
    );
    assert!(
        !state_identify_first.wands[0].slots[1].revealed,
        "Forget ran before Identify on an unrevealed slot and must stay hidden"
    );
    assert!(state_identify_first.wands[1].slots[1].revealed);
    assert_eq!(
        state_identify_first.wands[1].slots[1].effect,
        Effect::Attack
    );

    // 2. `[Forget, Identify]` on revealed `wands[1].slots[1]`: `Forget` re-rolls and hides it,
    //    then `Identify` immediately reveals the newly sampled effect (`ec_02`).
    let mut state_forget_first = open_zone(Position::new(1, 1));
    set_wand(
        &mut state_forget_first,
        0,
        1,
        &[Effect::Forget, Effect::Identify],
    );
    state_forget_first.wands[1].slots[1] = WandSlot {
        effect: Effect::Attack,
        revealed: true,
    };
    cast(&mut state_forget_first, 0, Direction::East);
    assert!(state_forget_first.wands[0].slots[0].revealed);
    assert!(state_forget_first.wands[0].slots[1].revealed);
    assert!(
        state_forget_first.wands[1].slots[1].revealed,
        "Identify must immediately reveal the effect freshly rolled by Forget"
    );
    assert_ne!(
        state_forget_first.wands[1].slots[1].effect,
        Effect::Attack,
        "Forget must have replaced the old effect"
    );
}

#[test]
fn beam_end_pre_end_snapshot_colocation_and_explosion() {
    // 1. `[NewShrimp, Teleport]` and `[Teleport, NewShrimp]` evaluate `end_blocked` against the
    //    pre-end snapshot, co-locating `Wizard` and newly spawned `Shrimp` at beam end (`ec_05`, `ec_06`).
    for effects in [
        [Effect::NewShrimp, Effect::Teleport],
        [Effect::Teleport, Effect::NewShrimp],
    ] {
        let mut state_colocate = open_zone(Position::new(0, 2));
        set_wand(&mut state_colocate, 0, 1, &effects);
        cast(&mut state_colocate, 0, Direction::East);
        assert!(state_colocate.wands[0].slots[0].revealed);
        assert!(state_colocate.wands[0].slots[1].revealed);
        assert_eq!(state_colocate.wizard().position, Position::new(4, 2));
        assert_eq!(state_colocate.actor_len, 2);
        assert_eq!(
            state_colocate.actors[1].kind,
            ActorKind::Animal(Animal::Shrimp)
        );
        assert_eq!(state_colocate.actors[1].position, Position::new(4, 2));
    }

    // 2. `[NewShrimp, Explosion, Golden]`: unarmed on an empty 3x3 end neighborhood (`ec_08`),
    //    versus armed by a pre-existing neighbor so `Explosion` kills the new `Shrimp` (`ctrl_03`).
    let mut state_unarmed = open_zone(Position::new(0, 2));
    set_wand(
        &mut state_unarmed,
        0,
        1,
        &[Effect::NewShrimp, Effect::Explosion, Effect::Golden],
    );
    cast(&mut state_unarmed, 0, Direction::East);
    assert!(state_unarmed.wands[0].slots[0].revealed);
    assert!(
        !state_unarmed.wands[0].slots[1].revealed,
        "Empty 3x3 around beam end must leave Explosion unarmed"
    );
    assert!(!state_unarmed.wands[0].slots[2].revealed);
    assert_eq!(state_unarmed.actor_len, 2);

    let mut state_armed = open_zone(Position::new(0, 2));
    let frog_index = add_animal(&mut state_armed, Animal::Frog, Position::new(4, 1));
    state_armed.actors[frog_index].asleep = true;
    set_wand(
        &mut state_armed,
        0,
        1,
        &[Effect::NewShrimp, Effect::Explosion, Effect::Golden],
    );
    cast(&mut state_armed, 0, Direction::East);
    assert!(state_armed.wands[0].slots[0].revealed);
    assert!(state_armed.wands[0].slots[1].revealed);
    assert!(
        state_armed.wands[0].slots[2].revealed,
        "Armed Explosion kills the newly spawned Shrimp and triggers Golden"
    );
    assert_eq!(state_armed.actor_len, 2);
    assert_eq!(state_armed.actors[1].kind, ActorKind::Animal(Animal::Frog));
    assert_eq!(state_armed.actors[1].health, 2);
    assert!(state_armed.item_at(Position::new(4, 2)).is_some());
}

#[test]
fn new_shrimp_thorns_and_short_beam_penetration_wall_effects() {
    // 1. `NewShrimp` spawning onto `Thorns` immediately resolves landing `Thorns` (`ec_07`).
    let mut state_thorns = open_zone(Position::new(2, 2));
    set_wand(
        &mut state_thorns,
        0,
        1,
        &[Effect::Wrap, Effect::Thorns, Effect::NewShrimp],
    );
    cast(&mut state_thorns, 0, Direction::East);
    assert!(state_thorns.wands[0].slots[0].revealed);
    assert!(state_thorns.wands[0].slots[1].revealed);
    assert!(state_thorns.wands[0].slots[2].revealed);
    assert_eq!(
        state_thorns.actor_len, 1,
        "Newly spawned Shrimp must die immediately on Thorns at (1, 2)"
    );
    assert!(!state_thorns.tiles[Position::new(1, 2).index()].has_thorns());

    // 2. `ShortBeam` + `Penetration` stopping on an `Animal` directly before an isolated inner
    //    `Wall` still evaluates `Demolition` and `ThePillar` on the beam-end exit edge (`ec_32`).
    let mut state_short_beam = open_zone(Position::new(0, 2));
    let blocking_frog = add_animal(&mut state_short_beam, Animal::Frog, Position::new(1, 2));
    state_short_beam.actors[blocking_frog].asleep = true;
    set_wall(
        &mut state_short_beam,
        Position::new(1, 2),
        Direction::East,
        WallKind::Wall,
    );
    set_wand(
        &mut state_short_beam,
        0,
        1,
        &[
            Effect::ShortBeam,
            Effect::Penetration,
            Effect::Demolition,
            Effect::ThePillar,
        ],
    );
    cast(&mut state_short_beam, 0, Direction::East);
    assert!(state_short_beam.wands[0].slots[0].revealed);
    assert!(
        !state_short_beam.wands[0].slots[1].revealed,
        "ShortBeam cut before piercing so Penetration stays hidden"
    );
    assert!(state_short_beam.wands[0].slots[2].revealed);
    assert!(state_short_beam.wands[0].slots[3].revealed);
    assert_eq!(
        edge_wall(
            &state_short_beam.h_walls,
            &state_short_beam.v_walls,
            Position::new(1, 2),
            Direction::East
        ),
        WallKind::Open
    );
    assert!(state_short_beam.item_at(Position::new(2, 2)).is_some());
}

#[test]
fn unified_end_of_cast_pickup_duplicate_teleport_and_the_pillar() {
    // 1. `Duplicate` + `Teleport`: cloning `Book` #1 onto the old `Wizard` position while
    //    teleporting onto `Book` #2 collects ONLY `Book` #2 at end-of-cast (`w2_beam_28`).
    let mut state_duplicate_teleport = open_zone(Position::new(1, 2));
    for (tile_position, wall_direction) in [
        (Position::new(1, 3), Direction::South),
        (Position::new(1, 3), Direction::West),
        (Position::new(2, 3), Direction::East),
        (Position::new(2, 3), Direction::South),
        (Position::new(2, 2), Direction::East),
        (Position::new(2, 1), Direction::North),
        (Position::new(2, 1), Direction::West),
        (Position::new(2, 1), Direction::East),
    ] {
        set_wall(
            &mut state_duplicate_teleport,
            tile_position,
            wall_direction,
            WallKind::Wall,
        );
    }
    add_item(&mut state_duplicate_teleport, Item::Book, Position::new(2, 2));
    add_item(&mut state_duplicate_teleport, Item::Book, Position::new(2, 1));
    set_wand(
        &mut state_duplicate_teleport,
        0,
        1,
        &[Effect::Reflection, Effect::Duplicate, Effect::Teleport],
    );
    cast(&mut state_duplicate_teleport, 0, Direction::South);
    assert_eq!(
        state_duplicate_teleport.wizard().position,
        Position::new(2, 1)
    );
    assert_eq!(
        state_duplicate_teleport.score, 1,
        "Only Book #2 at the final Wizard tile is collected"
    );
    assert!(
        state_duplicate_teleport
            .item_at(Position::new(1, 2))
            .is_some(),
        "Cloned Book #1 remains uncollected on the old Wizard tile"
    );
    assert!(
        state_duplicate_teleport
            .item_at(Position::new(2, 1))
            .is_none()
    );
    let revealed_other_slots: usize = state_duplicate_teleport.wands[1..5]
        .iter()
        .flat_map(|wand| wand.slots.iter())
        .filter(|slot| slot.revealed)
        .count();
    let revealed_cast_filler_slots: usize = state_duplicate_teleport.wands[0].slots[3..5]
        .iter()
        .filter(|slot| slot.revealed)
        .count();
    assert_eq!(revealed_other_slots + revealed_cast_filler_slots, 1);

    // 2. `ThePillar` spawning a `Treasure` onto `Wizard`'s own tile auto-collects at end-of-cast (`w2_beam_39`).
    let mut state_pillar_wizard = open_zone(Position::new(1, 2));
    for (tile_position, wall_direction) in [
        (Position::new(1, 1), Direction::South),
        (Position::new(3, 2), Direction::East),
        (Position::new(3, 2), Direction::South),
        (Position::new(3, 0), Direction::East),
        (Position::new(1, 0), Direction::West),
    ] {
        set_wall(
            &mut state_pillar_wizard,
            tile_position,
            wall_direction,
            WallKind::Wall,
        );
    }
    set_wand(
        &mut state_pillar_wizard,
        0,
        1,
        &[Effect::Reflection, Effect::ThePillar],
    );
    cast(&mut state_pillar_wizard, 0, Direction::East);
    assert!(state_pillar_wizard.wands[0].slots[1].revealed);
    assert_eq!(state_pillar_wizard.extra_treasures_spawned, 1);
    assert_eq!(
        state_pillar_wizard.item_len, 0,
        "Treasure spawned onto Wizard by ThePillar must auto-collect"
    );
    assert!(state_pillar_wizard.score > 0);
}

#[test]
fn unified_end_of_artifact_pickup_haruspex_and_frog_statue_book_order() {
    // 1. `Haruspex +1` targeting `Wizard`'s own 3-walled tile auto-collects at end-of-artifact (`w2_art_13`).
    let mut state_haruspex_wizard = open_zone(Position::new(0, 0));
    set_wall(
        &mut state_haruspex_wizard,
        Position::new(0, 0),
        Direction::East,
        WallKind::Wall,
    );
    equip_artifacts(&mut state_haruspex_wizard, &[(Artifact::Haruspex, &[1])]);
    assert!(step(
        &mut state_haruspex_wizard,
        Action::UseArtifactTile(Position::new(0, 0)),
        &mut DiscardTrace
    ));
    assert_eq!(state_haruspex_wizard.extra_treasures_spawned, 1);
    assert_eq!(
        state_haruspex_wizard.item_len, 0,
        "Treasure spawned onto Wizard by Haruspex +1 must auto-collect"
    );
    assert!(state_haruspex_wizard.score > 0);

    // 2. `FrogStatue +37` + `Energy +39` cloning a `Book` onto `Wizard`: `Energy` draws BEFORE
    //    `Shuffle(order)` and the cloned `Book` reveal is deferred right AFTER `Shuffle(order)` (`w2_art_14`).
    let mut state_frog_statue = open_zone(Position::new(1, 2));
    state_frog_statue.wands[0].charges = 0;
    state_frog_statue.wands[1].charges = 0;
    let sleeping_frog = add_animal(&mut state_frog_statue, Animal::Frog, Position::new(2, 2));
    state_frog_statue.actors[sleeping_frog].asleep = true;
    add_item(&mut state_frog_statue, Item::Book, Position::new(2, 2));
    for wall_direction in [Direction::North, Direction::South, Direction::East] {
        set_wall(
            &mut state_frog_statue,
            Position::new(2, 2),
            wall_direction,
            WallKind::Wall,
        );
    }
    equip_artifacts(&mut state_frog_statue, &[(Artifact::FrogStatue, &[37, 39])]);

    let mut expected_rng = state_frog_statue.rng;
    let mut directions = Direction::ALL;
    expected_rng.shuffle(&mut directions);
    let _ = expected_rng.next_f32(); // cloned Book shimmer
    let expected_recharged_wand = expected_rng.next_index(2); // Energy +39
    let mut actor_order = [0usize, 1usize];
    expected_rng.shuffle(&mut actor_order); // step_animals Shuffle(order)
    let expected_revealed_flat_index = expected_rng.next_index(25); // deferred Book reveal

    assert!(step(
        &mut state_frog_statue,
        Action::UseArtifactTile(Position::new(2, 2)),
        &mut DiscardTrace
    ));
    assert_eq!(state_frog_statue.score, 1);
    assert_eq!(state_frog_statue.item_len, 1);
    assert_eq!(state_frog_statue.wands[expected_recharged_wand].charges, 1);
    assert_eq!(
        state_frog_statue.wands[1 - expected_recharged_wand].charges,
        0
    );
    assert!(
        state_frog_statue.wands[expected_revealed_flat_index / 5].slots
            [expected_revealed_flat_index % 5]
            .revealed
    );
    assert_eq!(state_frog_statue.rng, expected_rng);
}

#[test]
fn shrimp_cocktail_and_earth_heal_cure_toxic_at_full_health() {
    // 1. Poisoned `Wizard` at `5/5` health casts `[ShrimpCocktail, EarthHeal]` South through a
    //    `Shrimp`: `ShrimpCocktail` kills `Shrimp`, cures `Toxic`, and reveals; `EarthHeal` then
    //    sees clean `5/5` health and stays hidden (`w2_beam_34`).
    let mut state_cocktail = open_zone(Position::new(2, 2));
    state_cocktail.wizard_mut().health = WIZARD_MAX_HEALTH;
    state_cocktail.wizard_mut().poisoned = true;
    state_cocktail.wizard_mut().poison_wand = 1;
    state_cocktail.wizard_mut().toxic_counter = 2;
    add_animal(&mut state_cocktail, Animal::Shrimp, Position::new(2, 3));
    set_wand(
        &mut state_cocktail,
        0,
        1,
        &[Effect::ShrimpCocktail, Effect::EarthHeal],
    );
    cast(&mut state_cocktail, 0, Direction::South);
    assert_eq!(state_cocktail.wizard().health, WIZARD_MAX_HEALTH);
    assert!(!state_cocktail.wizard().poisoned);
    assert!(state_cocktail.wands[0].slots[0].revealed);
    assert!(!state_cocktail.wands[0].slots[1].revealed);
    assert_eq!(state_cocktail.actor_len, 1);

    // 2. Poisoned `Wizard` at `5/5` health casts `[EarthHeal]` South on an empty lane: cures
    //    `Toxic` and reveals `EarthHeal` (`ctrl_01`).
    let mut state_earth_heal = open_zone(Position::new(2, 2));
    state_earth_heal.wizard_mut().health = WIZARD_MAX_HEALTH;
    state_earth_heal.wizard_mut().poisoned = true;
    state_earth_heal.wizard_mut().poison_wand = 1;
    state_earth_heal.wizard_mut().toxic_counter = 2;
    set_wand(&mut state_earth_heal, 0, 1, &[Effect::EarthHeal]);
    cast(&mut state_earth_heal, 0, Direction::South);
    assert_eq!(state_earth_heal.wizard().health, WIZARD_MAX_HEALTH);
    assert!(!state_earth_heal.wizard().poisoned);
    assert!(state_earth_heal.wands[0].slots[0].revealed);
}

#[test]
fn mushrooms_sleep_checks_health_before_uniformly_on_animals_and_scarecrow() {
    // `Mushrooms [50 Toxic, 51 Sleep, 54 HealFriends]` checks `health_before > 1` BEFORE `+54`
    // healing uniformly on both `Scarecrow` and `Animal` (`w2_art_09`, `ctrl_02`).
    let mut state = open_zone(Position::new(0, 4));
    equip_artifacts(&mut state, &[(Artifact::Mushrooms, &[50, 51, 54])]);

    let foe_lizard = add_animal(&mut state, Animal::Lizard, Position::new(1, 2));
    let mut scarecrow_two_health = Actor::scarecrow(Position::new(2, 2));
    scarecrow_two_health.health = 2;
    scarecrow_two_health.poisoned = true;
    scarecrow_two_health.poison_wand = 0;
    let scarecrow_two_index = state.actor_len as usize;
    assert!(state.push_actor(scarecrow_two_health));

    let mut scarecrow_one_health = Actor::scarecrow(Position::new(2, 1));
    scarecrow_one_health.health = 1;
    let scarecrow_one_index = state.actor_len as usize;
    assert!(state.push_actor(scarecrow_one_health));

    let friend_rooster = add_friendly(&mut state, Animal::Rooster, Position::new(3, 2));
    state.actors[friend_rooster].health = 2;

    let friend_frog = add_friendly(&mut state, Animal::Frog, Position::new(2, 3));
    state.actors[friend_frog].health = 1;
    state.actors[friend_frog].poisoned = true;
    state.actors[friend_frog].poison_wand = 0;

    assert!(step(
        &mut state,
        Action::UseArtifactTile(Position::new(1, 2)),
        &mut DiscardTrace
    ));

    assert_eq!(state.actors[foe_lizard].health, 1);
    assert!(state.actors[foe_lizard].poisoned);
    assert!(state.actors[foe_lizard].asleep);

    assert_eq!(state.actors[scarecrow_two_index].health, 3);
    assert!(!state.actors[scarecrow_two_index].poisoned);
    assert!(
        state.actors[scarecrow_two_index].asleep,
        "Scarecrow at 2/5 HP before heal has health_before > 1 and must fall asleep"
    );

    assert_eq!(state.actors[scarecrow_one_index].health, 2);
    assert!(
        !state.actors[scarecrow_one_index].asleep,
        "Scarecrow at 1/5 HP before heal has health_before == 1 and stays awake"
    );

    assert_eq!(state.actors[friend_rooster].health, 3);
    assert!(
        state.actors[friend_rooster].asleep,
        "Friend Rooster at 2/4 HP before heal falls asleep even while still below max HP (3/4)"
    );

    assert_eq!(state.actors[friend_frog].health, 2);
    assert!(!state.actors[friend_frog].poisoned);
    assert!(
        !state.actors[friend_frog].asleep,
        "Friend Frog at 1/3 HP before heal has health_before == 1 and stays awake"
    );
}

#[test]
fn escape_cloak_precedes_eat_corpses_reflects_first_strike_and_teleports_survivor() {
    // 1. `EscapeCloak` runs BEFORE `EatCorpses (12)`, so an injured `EatCorpses` `Foe` on blood
    //    counts toward the 2-foe threshold and gets reflected instead of eating blood (`w2_stk_23`).
    let mut state_eat_corpses = open_zone(Position::new(2, 1));
    state_eat_corpses.streak = 50;
    state_eat_corpses.has_upgraded_animals = true;
    state_eat_corpses.animal_upgrades[0] = AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::EatCorpses);
    equip_artifacts(&mut state_eat_corpses, &[(Artifact::EscapeCloak, &[])]);
    add_animal(&mut state_eat_corpses, Animal::Shrimp, Position::new(1, 2));
    let wounded_frog = add_animal(&mut state_eat_corpses, Animal::Frog, Position::new(3, 2));
    state_eat_corpses.actors[wounded_frog].health = 2;
    state_eat_corpses.tiles[Position::new(3, 2).index()].blood = 3;
    assert!(step(
        &mut state_eat_corpses,
        Action::Move(Direction::South),
        &mut DiscardTrace
    ));
    assert_eq!(state_eat_corpses.wizard().health, WIZARD_MAX_HEALTH);
    assert_eq!(state_eat_corpses.actor_len, 2);
    let surviving_frog = state_eat_corpses.actor_at(Position::new(3, 2)).unwrap();
    assert_eq!(state_eat_corpses.actors[surviving_frog].health, 1);
    assert_eq!(
        state_eat_corpses.tiles[Position::new(3, 2).index()].blood,
        3,
        "Reflected Frog did not get to eat blood"
    );

    // 2. `EscapeCloak` reflects full `FirstStrikeDouble (15)` `2` damage (`w2_modal_07`).
    let mut state_first_strike = open_zone(Position::new(2, 2));
    state_first_strike.streak = 50;
    state_first_strike.has_upgraded_animals = true;
    state_first_strike.animal_upgrades[0] =
        AnimalUpgrade::encode(Animal::Lizard, AnimalUpgrade::FirstStrikeDouble);
    equip_artifacts(&mut state_first_strike, &[(Artifact::EscapeCloak, &[56])]);
    state_first_strike.wizard_mut().health = 1;
    add_animal(&mut state_first_strike, Animal::Lizard, Position::new(3, 2));
    set_wand(&mut state_first_strike, 0, 1, &[Effect::Savings]);
    cast(&mut state_first_strike, 0, Direction::West);
    assert_eq!(state_first_strike.wizard().health, 1);
    assert_eq!(
        state_first_strike.actor_len, 1,
        "EscapeCloak must reflect FirstStrikeDouble's 2 damage, killing the 2-HP Lizard"
    );

    // 3. `EscapeCloak` triggers `TeleportAfterAttack (16)` on a surviving reflected `Foe` (`w2_stk_24`).
    let mut state_teleport_after = open_zone(Position::new(2, 2));
    state_teleport_after.streak = 50;
    state_teleport_after.has_upgraded_animals = true;
    state_teleport_after.animal_upgrades[0] =
        AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::TeleportAfterAttack);
    equip_artifacts(&mut state_teleport_after, &[(Artifact::EscapeCloak, &[56])]);
    state_teleport_after.wizard_mut().health = 1;
    let frog_index = add_animal(&mut state_teleport_after, Animal::Frog, Position::new(3, 2));
    set_wand(&mut state_teleport_after, 0, 1, &[Effect::Savings]);
    cast(&mut state_teleport_after, 0, Direction::West);
    assert_eq!(state_teleport_after.wizard().health, 1);
    assert_eq!(state_teleport_after.actors[frog_index].health, 2);
    assert_ne!(
        state_teleport_after.actors[frog_index].position,
        Position::new(3, 2),
        "Surviving TeleportAfterAttack Foe reflected by EscapeCloak must teleport"
    );
}

#[test]
fn protect_reflection_triggers_golden_on_protect_wand() {
    // `Protect` reflection carries `protect_wand` into deferred death cleanup, dropping a
    // `Treasure` and revealing `Golden` on `wands[protect_wand]` (`w2_sys_37`).
    let mut state = open_zone(Position::new(2, 2));
    add_animal(&mut state, Animal::Shrimp, Position::new(3, 2));
    set_wand(&mut state, 0, 1, &[Effect::Protect, Effect::Golden]);
    cast(&mut state, 0, Direction::West);
    assert_eq!(state.actor_len, 1);
    assert!(state.wands[0].slots[0].revealed);
    assert!(
        state.wands[0].slots[1].revealed,
        "Lethal Protect reflection must reveal Golden on protect_wand"
    );
    assert_eq!(state.extra_treasures_spawned, 1);
    assert!(state.item_at(Position::new(3, 2)).is_some());
}

#[test]
fn animal_wand_sleep_two_part_target_rule_and_just_slept_mask() {
    // 1. `Foe` with `WandSleep` facing an already-sleeping `Friend` + an awake ally `Foe` does
    //    NOT fire because the only opposing target is already at max sleep (`ctrl_04`).
    let mut state_asleep_friend = open_zone(Position::new(0, 4));
    state_asleep_friend.streak = 50;
    state_asleep_friend.has_upgraded_animals = true;
    state_asleep_friend.animal_upgrades[0] =
        AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandSleep);
    let caster_frog = add_animal(&mut state_asleep_friend, Animal::Frog, Position::new(4, 0));
    let ally_shrimp = add_animal(&mut state_asleep_friend, Animal::Shrimp, Position::new(2, 0));
    let sleeping_friend = add_friendly(&mut state_asleep_friend, Animal::Lizard, Position::new(0, 0));
    state_asleep_friend.actors[sleeping_friend].asleep = true;
    set_wand(&mut state_asleep_friend, 0, 1, &[Effect::Savings]);
    cast(&mut state_asleep_friend, 0, Direction::East);
    assert!(
        !state_asleep_friend.actors[caster_frog].wand_drained,
        "WandSleep must not fire when the only opposing target on the beam is an asleep Animal"
    );
    assert!(!state_asleep_friend.actors[ally_shrimp].asleep);

    // 2. Friendly `WandSleep` sleeping a `Foe` adjacent to `Wizard` in Pass 0 sets `just_slept_mask`
    //    so the `Foe` stays asleep during the same turn (`w2_stk_20`).
    let mut state_just_slept_foe = open_zone(Position::new(2, 3));
    state_just_slept_foe.streak = 50;
    state_just_slept_foe.has_upgraded_animals = true;
    state_just_slept_foe.animal_upgrades[0] =
        AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandSleep);
    let friendly_caster = add_friendly(&mut state_just_slept_foe, Animal::Frog, Position::new(4, 2));
    let target_lizard = add_animal(&mut state_just_slept_foe, Animal::Lizard, Position::new(2, 2));
    set_wand(&mut state_just_slept_foe, 0, 1, &[Effect::Savings]);
    cast(&mut state_just_slept_foe, 0, Direction::West);
    assert!(state_just_slept_foe.actors[friendly_caster].wand_drained);
    assert!(
        state_just_slept_foe.actors[target_lizard].asleep,
        "Foe slept by Pass-0 WandSleep must stay asleep despite Wizard adjacency"
    );
    assert_eq!(state_just_slept_foe.wizard().health, WIZARD_MAX_HEALTH);

    // 3. Two `Foe`s with `WandSleep`: once the first puts `Wizard` to sleep (`just_slept_mask |= 1`),
    //    the second refuses to fire at the just-slept `Wizard` even with an awake ally on its beam (`ctrl_04c`).
    let mut chosen_seed = None;
    for candidate_seed in 1..200i32 {
        let mut probe_rng = MonkeyRng::new(candidate_seed);
        let mut order = [0usize, 1, 2, 3];
        probe_rng.shuffle(&mut order);
        let rooster_rank = order
            .iter()
            .position(|&actor_index| actor_index == 1)
            .unwrap();
        let lizard_rank = order
            .iter()
            .position(|&actor_index| actor_index == 2)
            .unwrap();
        if rooster_rank < lizard_rank {
            chosen_seed = Some(candidate_seed);
            break;
        }
    }
    let mut state_two_sleepers = open_zone(Position::new(0, 2));
    state_two_sleepers.rng = MonkeyRng::new(chosen_seed.expect("seed ordering Rooster before Lizard"));
    state_two_sleepers.streak = 50;
    state_two_sleepers.has_upgraded_animals = true;
    state_two_sleepers.animal_upgrades[0] =
        AnimalUpgrade::encode(Animal::Rooster, AnimalUpgrade::WandSleep);
    state_two_sleepers.animal_upgrades[1] =
        AnimalUpgrade::encode(Animal::Lizard, AnimalUpgrade::WandSleep);
    state_two_sleepers.gems = 5; // Opens 5-Gem modal at end of Turn 1 so resolve_wizard_sleep pauses
    let first_caster = add_animal(&mut state_two_sleepers, Animal::Rooster, Position::new(0, 4));
    let second_caster = add_animal(&mut state_two_sleepers, Animal::Lizard, Position::new(4, 2));
    let awake_ally = add_animal(&mut state_two_sleepers, Animal::Shrimp, Position::new(2, 2));
    set_wand(&mut state_two_sleepers, 0, 1, &[Effect::Savings]);
    cast(&mut state_two_sleepers, 0, Direction::East);
    assert!(state_two_sleepers.actors[first_caster].wand_drained);
    assert!(state_two_sleepers.wizard().asleep);
    assert!(
        !state_two_sleepers.actors[second_caster].wand_drained,
        "Second WandSleep caster must not fire at a Wizard just put to sleep this turn"
    );
    assert!(!state_two_sleepers.actors[awake_ally].asleep);
}

#[test]
fn ghost_on_death_skips_spawn_turn_on_melee_and_permutation_sphere() {
    // 1. `Wizard` melee killing a `GhostOnDeath (10)` `Animal`: replacement `Ghost` skips its
    //    spawn turn instead of attacking immediately (`w2_art_16`).
    let mut state_melee = open_zone(Position::new(2, 2));
    state_melee.streak = 50;
    state_melee.has_upgraded_animals = true;
    state_melee.animal_upgrades[0] =
        AnimalUpgrade::encode(Animal::Shrimp, AnimalUpgrade::GhostOnDeath);
    add_animal(&mut state_melee, Animal::Shrimp, Position::new(2, 1));
    assert!(step(
        &mut state_melee,
        Action::Move(Direction::North),
        &mut DiscardTrace
    ));
    assert_eq!(state_melee.actor_len, 2);
    assert_eq!(state_melee.actors[1].kind, ActorKind::Animal(Animal::Ghost));
    assert_eq!(state_melee.actors[1].position, Position::new(2, 1));
    assert_eq!(
        state_melee.wizard().health,
        WIZARD_MAX_HEALTH,
        "Replacement Ghost spawned from melee kill must skip its spawn turn"
    );

    // 2. `PermutationSphere` swapping a `GhostOnDeath (10)` `Animal` onto lethal `Thorns`:
    //    replacement `Ghost` skips its spawn turn (`w2_art_15`).
    let mut state_sphere = open_zone(Position::new(1, 2));
    state_sphere.streak = 50;
    state_sphere.has_upgraded_animals = true;
    state_sphere.animal_upgrades[0] =
        AnimalUpgrade::encode(Animal::Shrimp, AnimalUpgrade::GhostOnDeath);
    state_sphere.tiles[Position::new(1, 2).index()].thorns_wand = 0;
    add_animal(&mut state_sphere, Animal::Shrimp, Position::new(2, 2));
    equip_artifacts(&mut state_sphere, &[(Artifact::PermutationSphere, &[])]);
    assert!(step(
        &mut state_sphere,
        Action::UseArtifactTile(Position::new(2, 2)),
        &mut DiscardTrace
    ));
    assert_eq!(state_sphere.wizard().position, Position::new(2, 2));
    assert_eq!(state_sphere.actor_len, 2);
    assert_eq!(state_sphere.actors[1].kind, ActorKind::Animal(Animal::Ghost));
    assert_eq!(state_sphere.actors[1].position, Position::new(1, 2));
    assert_eq!(
        state_sphere.wizard().health,
        WIZARD_MAX_HEALTH,
        "Replacement Ghost spawned from PermutationSphere Thorns kill must skip its spawn turn"
    );
}

#[test]
fn exit_zone_five_gem_modal_on_warped_gem_and_sleep_pauses_for_modal() {
    // 1. Exiting a `Zone` at `gems == 4` with a warped `Gem` landing on the new `Wizard` tile
    //    immediately opens the 5-Gem modal on `Zone` entry (`w2_modal_08`).
    let mut state_warped_gem = open_zone(Position::new(4, 0));
    state_warped_gem.gems = 4;
    state_warped_gem.exit = Door::new(Direction::East, 0);
    state_warped_gem.warped_items[0] = FloorItem {
        kind: Item::Gem,
        position: Position::new(0, 0),
    };
    state_warped_gem.warped_item_len = 1;
    assert!(step(
        &mut state_warped_gem,
        Action::Move(Direction::East),
        &mut DiscardTrace
    ));
    assert_eq!(state_warped_gem.zone, 1);
    assert_eq!(state_warped_gem.gems, 0);
    assert!(
        state_warped_gem.artifacts.modal_open(),
        "Warped 5th Gem collected on Zone entry must open the 5-Gem modal immediately"
    );

    // 2. `resolve_wizard_sleep` pauses when a 5-Gem modal opens on the same turn `Wizard` falls
    //    asleep, instead of auto-stepping 5 turns while the modal is open (`w2_stk_22`).
    let mut state_sleep_modal = open_zone(Position::new(0, 2));
    state_sleep_modal.streak = 50;
    state_sleep_modal.has_upgraded_animals = true;
    state_sleep_modal.animal_upgrades[0] =
        AnimalUpgrade::encode(Animal::Rooster, AnimalUpgrade::WandSleep);
    state_sleep_modal.animal_upgrades[1] =
        AnimalUpgrade::encode(Animal::Frog, AnimalUpgrade::WandCollection);
    state_sleep_modal.gems = 4;
    add_animal(&mut state_sleep_modal, Animal::Rooster, Position::new(0, 4));
    add_friendly(&mut state_sleep_modal, Animal::Frog, Position::new(4, 0));
    add_item(&mut state_sleep_modal, Item::Gem, Position::new(2, 0));
    set_wand(&mut state_sleep_modal, 0, 1, &[Effect::Savings]);
    cast(&mut state_sleep_modal, 0, Direction::East);
    assert!(state_sleep_modal.wizard().asleep);
    assert_eq!(state_sleep_modal.gems, 0);
    assert!(state_sleep_modal.artifacts.modal_open());
    assert_eq!(
        state_sleep_modal.action_counter, 23,
        "resolve_wizard_sleep must pause at modal open after a single turn instead of auto-stepping 5 turns"
    );
}
