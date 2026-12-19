//! Complete, zero-allocation turn execution (`step`) and fresh `Game` setup
//! for *Cinco Paus* v1.10 (`1.91`).
//!
//! Covers all 24 single-`Game` actions, all 49 single-`Game` `Effect`s (`0..=24, 26..=49`),
//! lazy Milestone-2 hooks (`Effect::Drain` `25` and `ArtifactState`), combat, pickups,
//! `Lock`s, `Thorns`, blood splatter, `TimeWarp`, reinforcements, and `Zone` transitions.

use crate::ai::{
    apply_animal_thorns_skipping_spawn, damage_animal_skipping_spawn, finalize_death_with_blast,
    for_each_scarecrow_blast_victim, step_animals, try_ghost_flee,
};
use crate::artifact;
use crate::beam::{self, edge_wall};
use crate::effect::{max_cross_wand_copies, sample_slot};
use crate::state::{
    Actor, ActorKind, ArtifactState, FloorItem, GameState, MAX_ACTORS, MAX_EXTRA_TREASURES,
    MAX_ITEMS, Tile, Trace, TraceEvent, WIZARD_MAX_HEALTH, Wand, WandSlot,
};
use crate::zone::{self, bfs_distances};
use crate::{
    Action, Animal, AnimalUpgrade, Artifact, BOARD_SIZE, Beam, BeamModifiers, Direction, Door, Effect,
    Item, MonkeyRng, Outcome, Position, TILE_COUNT, WallKind,
};

/// Compute the 24-bit legal action mask for `state` (bit `i` = [`Action::from_index(i)`]).
#[must_use]
pub fn legal_actions_mask(state: &GameState) -> u32 {
    if state.outcome != Outcome::Playing {
        return 0;
    }
    let mut mask = 0u32;
    let wiz = state.wizard();

    // Bits 0..=3: Move(Direction)
    if wiz.rooted_wand < 0 {
        for dir in Direction::ALL {
            if is_legal_move(state, wiz.position, dir) {
                mask |= 1u32 << (dir as u8);
            }
        }
    }

    // Bits 4..24: Cast { wand: 0..5, dir }
    for wand in 0..5u8 {
        if state.wands[wand as usize].charges == 0 {
            continue;
        }
        for dir in Direction::ALL {
            if is_legal_cast_dir(state, wiz.position, dir) {
                mask |= 1u32 << (4 + wand * 4 + (dir as u8));
            }
        }
    }
    mask
}

#[inline]
fn is_legal_move(state: &GameState, wiz_pos: Position, dir: Direction) -> bool {
    if wiz_pos == state.exit.tile() && dir == state.exit.side {
        return true;
    }
    if state.keys >= 5
        && let Some(secret) = state.secret_door
        && wiz_pos == secret.tile()
        && dir == secret.side
    {
        return true;
    }
    match edge_wall(&state.h_walls, &state.v_walls, wiz_pos, dir) {
        WallKind::Open => wiz_pos.step(dir).is_some(),
        WallKind::Lock | WallKind::Wall => false,
    }
}

#[inline]
fn is_legal_cast_dir(state: &GameState, wiz_pos: Position, dir: Direction) -> bool {
    edge_wall(&state.h_walls, &state.v_walls, wiz_pos, dir) == WallKind::Open
        && wiz_pos.step(dir).is_some()
}

/// Advance `state` by one player [`Action`], emitting structured events to `trace`.
///
/// Returns `true` if `action` was legal and executed a turn, or `false` for a no-op
/// (e.g. walking into a `Wall`, moving while rooted, casting an empty `Wand`, or after game end).
pub fn step<T: Trace>(state: &mut GameState, action: Action, trace: &mut T) -> bool {
    if state.outcome != Outcome::Playing {
        return false;
    }
    match action {
        Action::Move(dir) => step_move(state, dir, trace),
        Action::Cast { wand, direction: dir } => step_cast(state, wand, dir, trace),
        Action::UseArtifactTile(pos) => artifact::use_artifact_tile(state, pos, trace),
        Action::UseArtifactWand(wand) => artifact::use_artifact_wand(state, wand, trace),
        Action::UseArtifactSlot(slot) => artifact::use_artifact_slot(state, slot, trace),
        Action::CastPersonalWand(dir) => artifact::cast_personal_wand(state, dir, trace),
        Action::ChooseModal(choice) => artifact::choose_modal(state, choice, trace),
    }
}

#[allow(clippy::too_many_lines)]
fn step_move<T: Trace>(state: &mut GameState, dir: Direction, trace: &mut T) -> bool {
    let wiz = *state.wizard();
    if wiz.rooted_wand >= 0 || !is_legal_move(state, wiz.position, dir) {
        return false;
    }

    // Exiting the current Zone via the Exit Door.
    if wiz.position == state.exit.tile() && dir == state.exit.side {
        exit_zone(state, trace);
        return true;
    }

    // Stepping into the SecretDoor when holding 5 Keys.
    if state.keys >= 5
        && let Some(secret) = state.secret_door
        && wiz.position == secret.tile()
        && dir == secret.side
    {
        artifact::enter_secret_door(state, trace);
        return true;
    }

    let Some(next) = wiz.position.step(dir) else {
        return false;
    };

    let mut skip_mask = 0u32;
    let mut initial_fled_mask = 0u32;
    let mut deferred_book = false;

    if let Some(target_idx) = state.actor_at(next)
        && target_idx > 0
    {
        // Melee bump against an adjacent Animal.
        let is_awake_ghost = state.actors[target_idx].kind == ActorKind::Animal(Animal::Ghost)
            && !state.actors[target_idx].asleep;
        let ghost_fled = if is_awake_ghost {
            if state.strong_right_arm_wand >= 0 {
                // Armed StrongRightArm kills non-cornered awake Ghost directly after its flee-direction shuffle
                // (`[VERIFIED: fan_quirks c5a]`).
                state.rng.shuffle(&mut state.ai_dirs);
                false
            } else {
                try_ghost_flee(state, target_idx, wiz.position)
            }
        } else {
            false
        };

        if ghost_fled {
            // Ghost fled: Wizard steps into `next` (move RNG draw FIRST), then apply floor `Thorns`
            // on Ghost's landing tile (`[VERIFIED: rt_ai_19]`).
            let gdest = state.actors[target_idx].position;
            let _ = state.rng.next_f32();
            let mut unused_slept = 0u32;
            let ghost_died = apply_animal_thorns_skipping_spawn(
                state,
                target_idx,
                gdest,
                &mut skip_mask,
                &mut unused_slept,
                trace,
            );
            state.actors[0].position = next;
            trace.on_event(TraceEvent::WizardMoved {
                from: wiz.position,
                to: next,
            });
            if collect_item_at(state, next, true, trace) == Some(Item::Book) {
                deferred_book = true;
            }
            apply_wizard_thorns(state, next);
            if !ghost_died {
                initial_fled_mask |= 1u32 << target_idx;
            }
        } else {
            // Direct melee strike (non-Ghost, sleeping Ghost, cornered Ghost, or StrongRightArm vs Ghost).
            let _ = state.rng.next_f32();
            let was_asleep = state.actors[target_idx].asleep;
            let dmg = if state.strong_right_arm_wand >= 0 {
                state.strong_right_arm_wand = -1;
                u8::MAX
            } else {
                1
            };
            let mut unused_slept = 0u32;
            let killed = damage_animal_skipping_spawn(
                state,
                target_idx,
                dmg,
                true,
                false,
                &mut skip_mask,
                &mut unused_slept,
                trace,
            );
            trace.on_event(TraceEvent::WizardMelee {
                target: next,
                damage: dmg,
                killed,
            });
            // Waking a sleeping Animal by melee prevents it from attacking back this turn.
            if !killed && was_asleep {
                skip_mask |= 1u32 << target_idx;
            }
        }
    } else {
        // Normal empty-tile step.
        let _ = state.rng.next_f32();
        state.actors[0].position = next;
        trace.on_event(TraceEvent::WizardMoved {
            from: wiz.position,
            to: next,
        });
        if collect_item_at(state, next, true, trace) == Some(Item::Book) {
            deferred_book = true;
        }
        apply_wizard_thorns(state, next);
    }

    if state.actors[0].health == 0 {
        state.outcome = Outcome::Lost;
    }
    auto_unlock_if_treasure_gone(state, trace);
    tick_wizard_toxic(state);

    if state.outcome == Outcome::Playing {
        let _ = run_animal_phase(state, skip_mask, initial_fled_mask, 0, deferred_book, trace);
        auto_unlock_if_treasure_gone(state, trace);
        tick_action_counter(state, trace);
        artifact::check_five_gem_offer(state);
        resolve_wizard_sleep(state, trace);
    }
    true
}

/// Run the `Animal` turn phase, honoring any armed `Effect::Protect` (`state.protect_wand`,
/// including across `Instant`) or passive `Artifact::EscapeCloak`, then clearing `protect_wand`.
/// Returns `true` if `EscapeCloak` reflected an attack (which wakes a sleeping `Wizard`).
pub(crate) fn run_animal_phase<T: Trace>(
    state: &mut GameState,
    skip_mask: u32,
    initial_fled_mask: u32,
    just_slept_mask: u32,
    deferred_book: bool,
    trace: &mut T,
) -> bool {
    let protect_wand = state.protect_wand;
    let (protect_reflected, cloak_reflected) = step_animals(
        state,
        protect_wand,
        skip_mask,
        initial_fled_mask,
        just_slept_mask,
        deferred_book,
        trace,
    );
    state.protect_wand = -1;
    if protect_reflected
        && protect_wand >= 0
        && let Ok(pw) = usize::try_from(protect_wand)
        && pw < 6
    {
        state.wands[pw].reveal(Effect::Protect);
    }
    cloak_reflected
}

/// Tick `Wizard` `Toxic` counter (`0..=9 -> 0`, dealing 1 damage every 10 actions,
/// `[VERIFIED: m2_oracle_batch a2_wand2_toxic_9turns, a2c_wizard_toxic_period_15moves, rt_art_01]`).
pub(crate) fn tick_wizard_toxic(state: &mut GameState) {
    if state.outcome != Outcome::Playing || !state.actors[0].poisoned {
        return;
    }
    if state.actors[0].toxic_counter >= 9 {
        state.actors[0].toxic_counter = 0;
        if state.actors[0].health > 1 {
            state.actors[0].health -= 1;
        } else {
            state.actors[0].health = 0;
            state.outcome = Outcome::Lost;
        }
    } else {
        state.actors[0].toxic_counter += 1;
    }
}

/// Auto-execute up to `5` `Animal` + reinforcement turns while the `Wizard` is asleep
/// (`AnimalUpgrade::WandSleep`), waking early if the `Wizard` takes damage or `EscapeCloak`
/// triggers (`[VERIFIED: m2_oracle_batch a3a, a3b, a3c, stk_02, rt_stk_24]`).
pub(crate) fn resolve_wizard_sleep<T: Trace>(state: &mut GameState, trace: &mut T) {
    if !state.actors[0].asleep || state.outcome != Outcome::Playing || state.artifacts.modal_open() {
        return;
    }
    for _ in 0..5 {
        if state.outcome != Outcome::Playing {
            break;
        }
        let hp_before = state.actors[0].health;
        let cloak_triggered = run_animal_phase(state, 0, 0, 0, false, trace);
        auto_unlock_if_treasure_gone(state, trace);
        tick_action_counter(state, trace);
        if state.actors[0].health < hp_before || cloak_triggered || state.outcome != Outcome::Playing {
            break;
        }
    }
    state.actors[0].asleep = false;
    // Waking the Wizard also wakes any sleeping non-entering Foe open-adjacent to the Wizard
    // (`[VERIFIED: rt_stk_24]`).
    let wiz = state.actors[0].position;
    for i in 1..state.actor_len as usize {
        let a = state.actors[i];
        if !a.entering
            && a.asleep
            && a.is_foe()
            && Direction::ALL.iter().any(|&d| {
                edge_wall(&state.h_walls, &state.v_walls, a.position, d) == WallKind::Open
                    && a.position.step(d) == Some(wiz)
            })
        {
            state.actors[i].asleep = false;
        }
    }
}

pub(crate) fn auto_unlock_if_treasure_gone<T: Trace>(state: &mut GameState, trace: &mut T) {
    if let Some(tp) = state.locked_treasure {
        let open_edge = Direction::ALL.iter().any(|&d| {
            tp.step(d).is_some()
                && edge_wall(&state.h_walls, &state.v_walls, tp, d) == WallKind::Open
        });
        if state.item_at(tp).is_none()
            || state.exit.tile() == tp
            || open_edge
            || bfs_distances(&state.h_walls, &state.v_walls, state.actors[0].position)[tp.index()]
                != u8::MAX
        {
            unlock_all_locks(state, trace);
        }
    }
}

/// Apply floor `Thorns` at `pos` to the `Wizard` (clearing `Thorns` and dealing 1 damage).
/// Defers `Outcome::Lost` until end-of-action mortality check so `EarthHeal` / `PermutationSphere +24`
/// can save a 1-HP `Wizard` (`[VERIFIED: rt_cast_21, rt_art_11]`).
pub(crate) fn apply_wizard_thorns(state: &mut GameState, pos: Position) {
    if state.tiles[pos.index()].has_thorns() {
        state.tiles[pos.index()].thorns_wand = -1;
        state.actors[0].health = state.actors[0].health.saturating_sub(1);
    }
}

pub(crate) fn unlock_all_locks<T: Trace>(state: &mut GameState, trace: &mut T) {
    let mut opened = false;
    for w in &mut state.h_walls {
        if *w == WallKind::Lock {
            *w = WallKind::Open;
            opened = true;
        }
    }
    for w in &mut state.v_walls {
        if *w == WallKind::Lock {
            *w = WallKind::Open;
            opened = true;
        }
    }
    state.locked_treasure = None;
    if opened {
        trace.on_event(TraceEvent::LocksOpened);
    }
}

pub(crate) fn collect_item_at<T: Trace>(
    state: &mut GameState,
    pos: Position,
    defer_book_reveal: bool,
    trace: &mut T,
) -> Option<Item> {
    let idx = state.item_at(pos)?;
    let item = state.remove_item(idx);
    apply_collected_item(state, item, defer_book_reveal, trace);
    Some(item.kind)
}

pub(crate) fn apply_collected_item<T: Trace>(
    state: &mut GameState,
    item: FloorItem,
    defer_book_reveal: bool,
    trace: &mut T,
) {
    // Only picking up a `Key` unlocks `Lock`s immediately mid-cast (`[VERIFIED: pht_33]`).
    // Picking up the locked Treasure itself leaves `Lock`s intact during the rest of the beam
    // until Phase 3 `auto_unlock_if_treasure_gone` runs (`[VERIFIED: pht_32]`).
    trace.on_event(TraceEvent::ItemCollected {
        kind: item.kind,
        position: item.position,
    });
    match item.kind {
        Item::Key => {
            state.score += 1;
            if state.locked_treasure.is_some() {
                unlock_all_locks(state, trace);
            } else if state.keys < 5 {
                state.keys += 1;
            }
        }
        Item::Gem => {
            state.score += 1;
            state.gems += 1;
        }
        Item::Potion => {
            state.score += 1;
            state.heal_wizard(1);
        }
        Item::Book => {
            state.score += 1;
            if !defer_book_reveal {
                reveal_random_slot(state);
            }
        }
        Item::Chest => {
            state.score += 5;
        }
    }
}

pub(crate) fn reveal_random_slot(state: &mut GameState) {
    let mut unrev = [(0usize, 0usize); 25];
    let mut len = 0usize;
    for (w, wand) in state.wands.iter().enumerate().take(5) {
        for (s, slot) in wand.slots.iter().enumerate() {
            if !slot.revealed {
                unrev[len] = (w, s);
                len += 1;
            }
        }
    }
    if len > 0 {
        let (w, s) = unrev[state.rng.next_index(len)];
        state.wands[w].slots[s].revealed = true;
    }
}

pub(crate) fn tick_action_counter<T: Trace>(state: &mut GameState, trace: &mut T) {
    if state.action_counter > 1 {
        state.action_counter -= 1;
        return;
    }
    state.reinforcements_spawned += 1;
    let next_ac = 25u8.saturating_sub(5 * state.reinforcements_spawned).max(5);
    state.action_counter = next_ac;

    // If an entering reinforcement Frog is already queued at `entrance`, spawn at `exit` instead
    // (`[VERIFIED: artifact_upgrades d_art5_ai_reinforce_blocked_2]`).
    let entrance_queued = state
        .actors()
        .iter()
        .any(|a| a.entering && a.position == state.entrance.tile());
    let spawn_pos = if entrance_queued {
        state.exit.tile()
    } else {
        state.entrance.tile()
    };
    let mut frog = Actor::animal(Animal::Frog, spawn_pos);
    frog.entering = true;
    if state.push_actor(frog) {
        trace.on_event(TraceEvent::ReinforcementSpawned { position: spawn_pos });
    }
}

pub(crate) fn carry_following_actors(state: &mut GameState, include_scarecrow: bool) {
    let scarecrow_follows = include_scarecrow
        && state
            .artifacts
            .find_owned(Artifact::Scarecrow)
            .is_some_and(|s| state.artifacts.slot_has_upgrade(s, 44));
    for i in (1..state.actor_len as usize).rev() {
        let a = state.actors[i];
        if a.entering {
            continue;
        }
        let follows = state.actor_has_trait(&a, AnimalUpgrade::FollowNextZone)
            || (scarecrow_follows && a.kind == ActorKind::Scarecrow);
        if follows && (state.warped_actor_len as usize) < MAX_ACTORS {
            let wl = state.warped_actor_len as usize;
            state.warped_actors[wl] = a;
            state.warped_actor_len += 1;
        }
    }
}

/// Materialize queued `warped_actors` and `warped_items` into the newly generated `Zone`
/// or `SecretZone` (`[VERIFIED: oracle #048, #053, #054a-d, adv_eff_tw_exit_collisions, rt_stk_29, rt_art_27, rt_art_28]`).
pub(crate) fn materialize_warped<T: Trace>(state: &mut GameState, trace: &mut T) {
    let warped_actor_count = state.warped_actor_len as usize;
    for i in 0..warped_actor_count {
        let mut a = state.warped_actors[i];
        let mut occ = 0u32;
        for existing in state.actors() {
            occ |= 1u32 << existing.position.index();
        }
        a.position = nearest_free_tile(&mut state.rng, a.position, occ);
        state.push_actor(a);
    }
    state.warped_actor_len = 0;

    // Materialize ALL warped items first (so a warped item landing on `wiz_pos` still occupies
    // `wiz_pos` while later warped items resolve collisions), THEN collect any item at `wiz_pos`.
    let warped_item_count = state.warped_item_len as usize;
    for i in 0..warped_item_count {
        let mut it = state.warped_items[i];
        let mut occ = 0u32;
        for existing in state.items() {
            occ |= 1u32 << existing.position.index();
        }
        it.position = nearest_free_tile(&mut state.rng, it.position, occ);
        state.push_item(it);
    }
    state.warped_item_len = 0;
    let wiz_pos = state.actors[0].position;
    let _ = collect_item_at(state, wiz_pos, false, trace);
}

fn exit_zone<T: Trace>(state: &mut GameState, trace: &mut T) {
    // Milestone-2 Trait `19` (*Persegue para próxima zona*) & Scarecrow Upgrade `44`:
    // carry matching living actors forward via `warped_actors` (including across Victory into Game k+1,
    // `[VERIFIED: oracle #065, fan_quirks c4_zone5_exit_victory, rt_stk_28]`).
    carry_following_actors(state, true);

    if state.zone >= 4 {
        state.streak_score += u32::from(state.score);
        state.streak = state.streak.saturating_add(1);
        if state.streak >= 50 {
            // Completing the 50-Game Streak campaign resets streak, streak score, gems, and keys
            // (`[VERIFIED: live win_from_streak=48/49/50, live_streak50_artifacts_g1 Turn 18]`).
            state.streak = 0;
            state.streak_score = 0;
            state.gems = 0;
            state.keys = 0;
        }
        state.outcome = Outcome::Won;
        return;
    }

    let next_zone = state.zone + 1;
    let entrance_side = state.exit.side.opposite();
    let entrance = Door::new(entrance_side, state.exit.position);
    let new_wiz_pos = entrance.tile();
    let has_secret = next_zone == state.secret_zone;

    let generated = zone::generate(
        &mut state.rng,
        next_zone,
        entrance_side,
        new_wiz_pos,
        has_secret,
    );

    state.zone = next_zone;
    state.entrance = entrance;
    state.exit = generated.exit;
    state.secret_door = generated.secret;
    state.locked_treasure = Some(generated.treasure);
    state.h_walls = generated.h_walls;
    state.v_walls = generated.v_walls;
    state.tiles = [Tile::default(); TILE_COUNT];
    state.action_counter = 24;
    state.reinforcements_spawned = 0;
    state.protect_wand = -1;
    state.extra_treasures_spawned = 0;
    state.in_secret_room = false;

    // Recharge active wands (+1, capped at 1 unless `34` Savings).
    for w in &mut state.wands[..5] {
        recharge_wand(w);
    }

    // Preserve Wizard HP, Toxic status (`[VERIFIED: m2_oracle_batch a2b]`), and StrongRightArm
    // (`[VERIFIED: fan_quirks c5b]`), clear root, reset actors to Wizard + 5 generated Animals + warped_actors.
    // Re-materializing warped Actors and warped Items happens BEFORE the 2 shimmer draws of the
    // newly created Key and locked Treasure (`[VERIFIED: oracle #048, #053, #054a-d]`, 11/11).
    let prev_wiz = state.actors[0];
    let mut next_wiz = Actor::wizard(new_wiz_pos, prev_wiz.health);
    next_wiz.poisoned = prev_wiz.poisoned;
    next_wiz.poison_wand = prev_wiz.poison_wand;
    next_wiz.toxic_counter = prev_wiz.toxic_counter;
    state.actor_len = 0;
    state.wizard_slot = 0;
    state.push_actor(next_wiz);
    for (animal, pos) in generated.animals {
        state.push_actor(Actor::animal(animal, pos));
    }

    // Place Key + locked Zone Treasure (from `zone_deck`), then materialize warped actors & items.
    let locked_kind = pop_zone_treasure(state);
    state.item_len = 0;
    state.push_item(FloorItem {
        kind: Item::Key,
        position: generated.key,
    });
    state.push_item(FloorItem {
        kind: locked_kind,
        position: generated.treasure,
    });
    materialize_warped(state, trace);

    // 2 shimmer draws for the newly spawned Key and locked Treasure (plus any cold-loaded
    // `warped_items` whose visual shimmer initializes on Frame 1 of this Zone), then check
    // 5-Gem modal in case a warped Gem collected on `new_wiz_pos` crossed 5 Gems
    // (`[VERIFIED: eff_o54*, adv_eff_tw_exit_collisions, w2_modal_08]`).
    let _ = state.rng.next_f32();
    let _ = state.rng.next_f32();
    for _ in 0..state.cold_warped_items {
        let _ = state.rng.next_f32();
    }
    state.cold_warped_items = 0;
    artifact::check_five_gem_offer(state);

    trace.on_event(TraceEvent::ZoneEntered { zone: next_zone });
}

/// Find the closest unoccupied tile (by Manhattan distance) to `origin`, breaking ties
/// via column-major `MonkeyRng::shuffle` (`[VERIFIED: oracle #053, #054a-d]`).
pub(crate) fn nearest_free_tile(rng: &mut MonkeyRng, origin: Position, occupied_mask: u32) -> Position {
    let mut pool = [origin; TILE_COUNT];
    for dist in 0..=8u8 {
        let mut len = 0usize;
        for x in 0..5u8 {
            for y in 0..5u8 {
                let p = Position::new(x, y);
                let d = x.abs_diff(origin.x) + y.abs_diff(origin.y);
                if d == dist && (occupied_mask & (1u32 << p.index())) == 0 {
                    pool[len] = p;
                    len += 1;
                }
            }
        }
        if len > 0 {
            rng.shuffle(&mut pool[..len]);
            return pool[0];
        }
    }
    origin
}

fn pop_zone_treasure(state: &mut GameState) -> Item {
    if state.zone_deck_len == 0 {
        return Item::Chest;
    }
    let item = state.zone_deck[0];
    let len = state.zone_deck_len as usize;
    for i in 0..len - 1 {
        state.zone_deck[i] = state.zone_deck[i + 1];
    }
    state.zone_deck_len -= 1;
    item
}

/// Maximum `Charge` count of a `Wand` carrying `34` (*Poupança* / Savings)
/// (`[VERIFIED: m2_oracle_batch b1_eff34_*, b2_eff34_*]`).
pub(crate) const MAX_SAVINGS_CHARGES: u8 = 6;

pub(crate) fn recharge_wand(wand: &mut Wand) -> bool {
    if wand.charges == 0 {
        wand.charges = 1;
        true
    } else if wand.has_effect(Effect::Savings) && wand.charges < MAX_SAVINGS_CHARGES {
        wand.charges += 1;
        wand.reveal(Effect::Savings);
        true
    } else {
        false
    }
}

/// Find a living non-Wizard actor (`idx > 0 && hp > 0 && !entering`) standing on `pos`.
#[inline]
fn non_wizard_at(state: &GameState, pos: Position) -> Option<usize> {
    (1..state.actor_len as usize)
        .find(|&i| !state.actors[i].entering && state.actors[i].health > 0 && state.actors[i].position == pos)
}

#[allow(clippy::too_many_lines)]
pub(crate) fn step_cast<T: Trace>(state: &mut GameState, wand_idx: u8, dir: Direction, trace: &mut T) -> bool {
    let wi = wand_idx as usize;
    if wi >= 6 || state.wands[wi].charges == 0 {
        return false;
    }
    let wiz_pos = state.wizard().position;
    if !is_legal_cast_dir(state, wiz_pos, dir) {
        return false;
    }

    // Casting any wand clears Left Root (`19`) and spends 1 charge.
    // When `PersonalWand` (`wi == 5`) spends its final charge, it pops off `active[0]` immediately
    // BEFORE `run_animal_phase` (allowing e.g. `EscapeCloak` at `active[1]` to slide into `active[0]`,
    // `[VERIFIED: rt_art_25]`).
    state.actors[0].rooted_wand = -1;
    state.wands[wi].charges -= 1;
    if wi == 5
        && state.wands[5].charges == 0
        && state
            .artifacts
            .front()
            .is_some_and(|(_, o)| o.kind == Some(Artifact::PersonalWand))
    {
        let _ = state.artifacts.pop_front();
    }

    // Phase 0: Pre-beam meta effects run at cast origin `wiz_pos` BEFORE beam tracing and all
    // other slots — `47` Forget runs first, then `46` Identify (`[VERIFIED: adv_eff_meta_*, ec_01, ec_02]`).
    let mut pre_triggered = [false; 5];
    let (wx, wy) = (wiz_pos.x as usize, wiz_pos.y as usize);
    for (slot_idx, pre_flag) in pre_triggered.iter_mut().enumerate() {
        if state.wands[wi].slots[slot_idx].effect == Effect::Forget
            && state.wands[wx].slots[wy].revealed
        {
            let cur_slots = state.wands[wx].slots.map(|s| s.effect);
            let next_eff = sample_slot(&mut state.rng, cur_slots, wy, state.has_upgraded_animals);
            state.wands[wx].slots[wy] = WandSlot {
                effect: next_eff,
                revealed: false,
            };
            if !(wx == wi && wy == slot_idx) {
                state.wands[wi].slots[slot_idx].revealed = true;
            }
            *pre_flag = true;
            trace.on_event(TraceEvent::EffectTriggered {
                slot: slot_idx as u8,
                effect: Effect::Forget,
            });
        }
    }
    for (slot_idx, pre_flag) in pre_triggered.iter_mut().enumerate() {
        if state.wands[wi].slots[slot_idx].effect == Effect::Identify
            && !state.wands[wx].slots[wy].revealed
        {
            state.wands[wx].slots[wy].revealed = true;
            state.wands[wi].slots[slot_idx].revealed = true;
            *pre_flag = true;
            trace.on_event(TraceEvent::EffectTriggered {
                slot: slot_idx as u8,
                effect: Effect::Identify,
            });
        }
    }

    // Phase 1: Trace beam geometry after any pre-beam Identify/Forget mutation.
    let mods = BeamModifiers {
        penetration: state.wands[wi].has_effect(Effect::Penetration),
        wrap: state.wands[wi].has_effect(Effect::Wrap),
        reflection: state.wands[wi].has_effect(Effect::Reflection),
        short_beam: state.wands[wi].has_effect(Effect::ShortBeam),
        stop_mask: state.beam_stop_mask(),
    };
    let has_golden = state.wands[wi].has_effect(Effect::Golden);
    let has_instant = state.wands[wi].has_effect(Effect::Instant);
    let has_protect = state.wands[wi].has_effect(Effect::Protect);

    let beam = beam::trace(
        &state.h_walls,
        &state.v_walls,
        wiz_pos,
        dir,
        mods,
        state.animal_mask(),
    );
    trace.on_event(TraceEvent::WandCast {
        wand: wand_idx,
        direction: dir,
        beam_length: beam.tiles().len() as u8,
    });

    if beam.used_penetration {
        state.wands[wi].reveal(Effect::Penetration);
    }
    if beam.used_wrap {
        state.wands[wi].reveal(Effect::Wrap);
    }
    if beam.used_reflection {
        state.wands[wi].reveal(Effect::Reflection);
    }
    if beam.used_short {
        state.wands[wi].reveal(Effect::ShortBeam);
    }

    let initial_beam_had_animals = beam
        .tiles()
        .iter()
        .any(|&p| non_wizard_at(state, p).is_some());

    let mut ctx = CastCtx {
        wand_idx,
        dir,
        beam,
        golden: if has_golden {
            GoldenState::Armed
        } else {
            GoldenState::Inactive
        },
        initial_beam_had_animals,
        skip_mask: 0,
        just_slept_mask: 0,
        killed_mask: 0,
        odd_even_seen: 0,
        poly_dying: [(wiz_pos, false); MAX_ACTORS],
        poly_dying_len: 0,
        deferred_book: false,
    };

    let slot_effects = state.wands[wi].slots.map(|s| s.effect);
    let was_revealed = state.wands[wi].slots.map(|s| s.revealed);

    // Pre-beam `Additional (29)` after a triggered pre-beam `Identify`/`Forget`.
    for (slot_idx, &triggered) in pre_triggered.iter().enumerate() {
        if triggered {
            fire_trailing_additional(state, slot_idx, slot_effects, None, &mut ctx, trace);
        }
    }

    // Phase 2a: Beam-start edge (`Build (30)` checks edge leaving `wiz_pos` BEFORE the beam
    // reaches and breaks any far wall via `Demolition (31)`, `[VERIFIED: adv_eff_terr_demolish_then_build]`).
    for (slot_idx, &eff) in slot_effects.iter().enumerate() {
        if eff == Effect::Build && apply_build(state, &ctx) {
            reveal_and_trace_slot(state, wi, slot_idx, eff, trace);
            fire_trailing_additional(state, slot_idx, slot_effects, None, &mut ctx, trace);
        }
    }

    // Phase 2b: Live beam walk (`step_idx = 0..beam.tiles().len()`).
    // First check the beam-entry edge leaving `wiz_pos` (e.g. a wall just built by `Build (30)`
    // triggers `Debris (2)` and `ThePillar (38)` BEFORE the beam steps onto `tiles[0]`,
    // `[VERIFIED: live g003_t012, live g005_202725_t005]`), then execute on-beam tile effects in
    // exact slot order `0..5` (including `Fire`, `Debris`, `ExactTarget`, and `NewShrimp`,
    // `[VERIFIED: live g007_t001, live g000_202720_t002, live g001_202721_t005]`) and edge effects
    // (`Demolition`, `ThePillar`) leaving each tile.
    if edge_wall(&state.h_walls, &state.v_walls, wiz_pos, ctx.dir) != WallKind::Open {
        let mut edge_prev = false;
        for (slot_idx, &eff) in slot_effects.iter().enumerate() {
            let triggered = match eff {
                Effect::Debris => {
                    if let Some(n) = wiz_pos.step(ctx.dir)
                        && let Some(idx) = non_wizard_at(state, n)
                    {
                        let _ = hit_animal_from_wand(state, idx, 1, &mut ctx, trace);
                        true
                    } else {
                        false
                    }
                }
                Effect::ThePillar => apply_the_pillar_edge(state, wiz_pos, ctx.dir),
                Effect::Additional if edge_prev => {
                    apply_additional(state, true, None, &mut ctx, trace)
                }
                _ => false,
            };
            if triggered {
                reveal_and_trace_slot(state, wi, slot_idx, eff, trace);
            }
            edge_prev = triggered;
        }
    }

    let beam_len = ctx.beam.tiles().len();
    for step_idx in 0..beam_len {
        let pos = ctx.beam.tiles()[step_idx];
        let step_dir = ctx.beam.dirs()[step_idx];
        let is_end = step_idx + 1 == beam_len;

        let mut slot_triggers = 0u8;

        for (slot_idx, &eff) in slot_effects.iter().enumerate() {
            let triggers = apply_tile_effect(
                state,
                eff,
                was_revealed[slot_idx],
                slot_triggers,
                pos,
                step_dir,
                is_end,
                &mut ctx,
                trace,
            );
            if triggers > 0 {
                reveal_and_trace_slot(state, wi, slot_idx, eff, trace);
            }
            slot_triggers = triggers;
        }

        // Step-exit edge, outer-border, geometry-modifier, and (on `is_end`) end-of-beam effects
        // leaving `pos` in `step_dir` in ONE unified slot order `0..5`:
        // `Explosion`, `NewShrimp`, and `Teleport` evaluate their preconditions against the
        // pre-end snapshot (so `NewShrimp` + `Teleport` can co-locate in either order and neither
        // can self-trigger an empty `Explosion`, while a pre-existing target arms `Explosion` so
        // `[Teleport, Explosion]` still hits the newly-teleported Wizard — `[VERIFIED:
        // adv_eff_tp_then_explosion, adv_eff_explosion_then_tp, ec_05..ec_11, ec_32]`).
        let smods = ctx.beam.step_mods(step_idx);
        let outer_side = ctx.beam.step_outer(step_idx);
        if smods != 0 || outer_side.is_some() || is_end {
            let hit_edge = ctx.beam.hit_edge_at(step_idx) || is_end;
            let end_blocked = is_end
                && (non_wizard_at(state, pos).is_some()
                    || (ctx.killed_mask & (1u32 << pos.index())) != 0);
            let end_explosion_armed = is_end && has_explosion_target(state, pos);
            let mut edge_prev = false;
            let mut demolished = false;
            for (slot_idx, &eff) in slot_effects.iter().enumerate() {
                let triggered = match eff {
                    Effect::Explosion if is_end && end_explosion_armed => {
                        apply_explosion(state, pos, &mut ctx, trace)
                    }
                    Effect::NewShrimp if is_end && !end_blocked => {
                        let idx = state.actor_len as usize;
                        if state.push_actor(Actor::animal(Animal::Shrimp, pos)) {
                            ctx.skip_mask |= 1u32 << idx;
                            let _ = apply_animal_thorns_skipping_spawn(
                                state,
                                idx,
                                pos,
                                &mut ctx.skip_mask,
                                &mut ctx.just_slept_mask,
                                trace,
                            );
                            true
                        } else {
                            false
                        }
                    }
                    Effect::Teleport if is_end && !end_blocked => {
                        let from = state.actors[0].position;
                        state.actors[0].position = pos;
                        state.reappend_wizard();
                        trace.on_event(TraceEvent::WizardMoved { from, to: pos });
                        apply_wizard_thorns(state, pos);
                        true
                    }
                    Effect::LostTreasure if is_end => {
                        !ctx.initial_beam_had_animals && spawn_extra_treasure(state, pos)
                    }
                    Effect::EarthHeal if outer_side == Some(Direction::South) => {
                        if state.wizard_can_heal() {
                            state.heal_wizard(1);
                            true
                        } else {
                            false
                        }
                    }
                    Effect::StrongRightArm if outer_side == Some(Direction::East) => {
                        state.strong_right_arm_wand = ctx.wand_idx as i8;
                        true
                    }
                    Effect::Energy if outer_side == Some(Direction::North) => {
                        let col = usize::from(pos.x);
                        col < 5 && recharge_wand(&mut state.wands[col])
                    }
                    Effect::LeftRoot if outer_side == Some(Direction::West) => {
                        if state.wands[..5].iter().any(|w| w.charges > 0) {
                            state.actors[0].rooted_wand = ctx.wand_idx as i8;
                            true
                        } else {
                            false
                        }
                    }
                    Effect::TheExit => {
                        outer_side.is_some_and(|side| apply_the_exit_at(state, pos, side))
                    }
                    Effect::Demolition if hit_edge => {
                        // Defer removing the wall until after this step's `0..5` edge-effect loop
                        // so `ThePillar (38)` in a later slot on the same wall still sees it intact
                        // (`[VERIFIED: pht_12, pht_31]`), while subsequent beam steps see `Open`
                        // (`[VERIFIED: pht_13, pht_14, pht_24, pht_25]`).
                        let ok = pos.step(step_dir).is_some()
                            && edge_wall(&state.h_walls, &state.v_walls, pos, step_dir)
                                == WallKind::Wall;
                        demolished |= ok;
                        ok
                    }
                    Effect::ThePillar if hit_edge => apply_the_pillar_edge(state, pos, step_dir),
                    Effect::Penetration => (smods & beam::STEP_PENETRATION) != 0,
                    Effect::Wrap => (smods & beam::STEP_WRAP) != 0,
                    Effect::Reflection => (smods & beam::STEP_REFLECTION) != 0,
                    Effect::ShortBeam => (smods & beam::STEP_SHORT) != 0,
                    Effect::Additional if edge_prev => {
                        apply_additional(state, true, Some(pos), &mut ctx, trace)
                    }
                    _ => false,
                };
                if triggered {
                    reveal_and_trace_slot(state, wi, slot_idx, eff, trace);
                }
                edge_prev = triggered;
            }
            if demolished {
                // Remove the demolished wall before `step_idx + 1`, without calling
                // `auto_unlock_if_treasure_gone` mid-beam (Locks stay closed until Phase 3,
                // `[VERIFIED: pht_16, pht_27]`).
                set_edge_wall(
                    &mut state.h_walls,
                    &mut state.v_walls,
                    pos,
                    step_dir,
                    WallKind::Open,
                );
            }
        }
    }

    // Phase 3: Breadth-first deferred death cleanup (`splatter_blood` + Rooster/`Golden` drops +
    // `GhostOnDeath` + `Scarecrow +45` blast queueing + removal) in kill order
    // (`[VERIFIED: eff_o47_23, adv_eff_poly_lethal_golden_ghost_add, adv_eff_gold_mirror_additional, w2_beam_40]`).
    let mut dying_head = 0usize;
    while dying_head < ctx.poly_dying_len {
        let (pos, allow_golden) = ctx.poly_dying[dying_head];
        dying_head += 1;
        if let Some(idx) = (1..state.actor_len as usize)
            .find(|&j| !state.actors[j].entering && state.actors[j].health == 0 && state.actors[j].position == pos)
        {
            finalize_wand_death(state, idx, allow_golden, &mut ctx, trace);
        }
    }

    if ctx.golden == GoldenState::Triggered {
        state.wands[wi].reveal(Effect::Golden);
    }
    // `45` Protect (*Proteger*): arms `protect_wand` (`header_15_19[2]`) and persists across
    // `44` Instant skips until the next `Animal` phase (`[VERIFIED: fan_quirks c11]`).
    if has_protect {
        state.protect_wand = wand_idx as i8;
    }

    // Unified end-of-cast Wizard pickup (handles items spawned onto `wiz_pos` by `Duplicate`,
    // `ThePillar`, or landed on by `Teleport`, deferring `Book` reveal until after `Shuffle(order)`,
    // `[VERIFIED: rt_cast_17, w2_beam_28, w2_beam_39]`).
    if collect_item_at(state, state.actors[0].position, true, trace) == Some(Item::Book) {
        ctx.deferred_book = true;
    }

    // Deferred Wizard mortality check (allows `EarthHeal` to save from lethal `Explosion` or `Thorns`).
    if state.actors[0].health == 0 {
        state.outcome = Outcome::Lost;
    }

    auto_unlock_if_treasure_gone(state, trace);

    if state.outcome != Outcome::Playing {
        return true;
    }

    // `44` Instant (*Instante*): skips `Animal` turn phase, `Wizard` `Toxic` tick, and
    // `action_counter` ONLY when at least one non-`Scarecrow` `Animal` would actually act on
    // this turn (`[VERIFIED: oracle #048, rt_cast_27, rt_cast_29]`).
    let has_acting_animal = (1..state.actor_len as usize)
        .any(|i| animal_can_act(state, i, ctx.skip_mask, ctx.just_slept_mask));
    if has_instant && has_acting_animal {
        state.wands[wi].reveal(Effect::Instant);
        if ctx.deferred_book {
            reveal_random_slot(state);
        }
        artifact::check_five_gem_offer(state);
        return true;
    }

    tick_wizard_toxic(state);
    if state.outcome != Outcome::Playing {
        return true;
    }

    let _ = run_animal_phase(
        state,
        ctx.skip_mask,
        0,
        ctx.just_slept_mask,
        ctx.deferred_book,
        trace,
    );
    auto_unlock_if_treasure_gone(state, trace);
    tick_action_counter(state, trace);
    artifact::check_five_gem_offer(state);
    resolve_wizard_sleep(state, trace);
    true
}

#[inline]
fn reveal_and_trace_slot<T: Trace>(
    state: &mut GameState,
    wi: usize,
    slot_idx: usize,
    eff: Effect,
    trace: &mut T,
) {
    state.wands[wi].slots[slot_idx].revealed = true;
    trace.on_event(TraceEvent::EffectTriggered {
        slot: slot_idx as u8,
        effect: eff,
    });
}

fn fire_trailing_additional<T: Trace>(
    state: &mut GameState,
    slot_idx: usize,
    slot_effects: [Effect; 5],
    exclude_tile: Option<Position>,
    ctx: &mut CastCtx,
    trace: &mut T,
) {
    if slot_idx + 1 < 5
        && slot_effects[slot_idx + 1] == Effect::Additional
        && apply_additional(state, true, exclude_tile, ctx, trace)
    {
        reveal_and_trace_slot(state, ctx.wand_idx as usize, slot_idx + 1, Effect::Additional, trace);
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum GoldenState {
    Inactive,
    Armed,
    Triggered,
}

struct CastCtx {
    wand_idx: u8,
    dir: Direction,
    beam: Beam,
    golden: GoldenState,
    initial_beam_had_animals: bool,
    skip_mask: u32,
    just_slept_mask: u32,
    killed_mask: u32,
    odd_even_seen: usize,
    poly_dying: [(Position, bool); MAX_ACTORS],
    poly_dying_len: usize,
    deferred_book: bool,
}

#[inline]
fn shift_mask_remove(mask: &mut u32, idx: usize) {
    let low = *mask & ((1u32 << idx) - 1);
    let high = (*mask >> (idx + 1)) << idx;
    *mask = low | high;
}

#[inline]
fn reappend_actor_with_masks(state: &mut GameState, idx: usize, ctx: &mut CastCtx) -> usize {
    let skip_bit = (ctx.skip_mask & (1u32 << idx)) != 0;
    let slept_bit = (ctx.just_slept_mask & (1u32 << idx)) != 0;
    shift_mask_remove(&mut ctx.skip_mask, idx);
    shift_mask_remove(&mut ctx.just_slept_mask, idx);
    let moved = state.remove_actor(idx);
    let _ = state.push_actor(moved);
    let new_idx = state.actor_len as usize - 1;
    if skip_bit {
        ctx.skip_mask |= 1u32 << new_idx;
    }
    if slept_bit {
        ctx.just_slept_mask |= 1u32 << new_idx;
    }
    new_idx
}

fn finalize_wand_death<T: Trace>(
    state: &mut GameState,
    idx: usize,
    allow_golden: bool,
    ctx: &mut CastCtx,
    trace: &mut T,
) {
    let items_before = state.item_len;
    let actors_before = state.actor_len;
    let is_golden = allow_golden && ctx.golden != GoldenState::Inactive;
    let mut blast_pos: Option<Position> = None;
    let killed = finalize_death_with_blast(
        state,
        idx,
        u8::MAX,
        false,
        is_golden,
        None,
        |_, pos| blast_pos = Some(pos),
        trace,
    );
    if killed {
        shift_mask_remove(&mut ctx.skip_mask, idx);
        shift_mask_remove(&mut ctx.just_slept_mask, idx);
        // If Trait `10` (`GhostOnDeath`) spawned a replacement Ghost, skip its turn on the spawn turn
        // (`[VERIFIED: oracle #067, fac_10]`).
        if state.actor_len >= actors_before {
            let spawned_idx = state.actor_len as usize - 1;
            ctx.skip_mask |= 1u32 << spawned_idx;
        }
    }
    if killed && is_golden && state.item_len > items_before {
        ctx.golden = GoldenState::Triggered;
    }
    if let Some(pos) = blast_pos {
        for_each_scarecrow_blast_victim(state, pos, |state, victim_idx| {
            let vpos = state.actors[victim_idx].position;
            if state.actors[victim_idx].health > 1 {
                state.actors[victim_idx].health -= 1;
                trace.on_event(TraceEvent::AnimalDamaged {
                    position: vpos,
                    damage: 1,
                    killed: false,
                });
            } else {
                state.actors[victim_idx].health = 0;
                ctx.killed_mask |= 1u32 << vpos.index();
                if ctx.poly_dying_len < MAX_ACTORS {
                    ctx.poly_dying[ctx.poly_dying_len] = (vpos, false);
                    ctx.poly_dying_len += 1;
                }
            }
        });
    }
}

fn hit_animal_from_wand<T: Trace>(
    state: &mut GameState,
    idx: usize,
    dmg: u8,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    let pos = state.actors[idx].position;
    let pos_bit = 1u32 << pos.index();
    if state.actors[idx].health > dmg {
        state.actors[idx].health -= dmg;
        trace.on_event(TraceEvent::AnimalDamaged {
            position: pos,
            damage: dmg,
            killed: false,
        });
        return false;
    }
    state.actors[idx].health = 0;
    ctx.killed_mask |= pos_bit;
    if ctx.poly_dying_len < MAX_ACTORS {
        ctx.poly_dying[ctx.poly_dying_len] = (pos, true);
        ctx.poly_dying_len += 1;
    }
    true
}

fn beam_tile_mask(beam: &Beam) -> u32 {
    let mut m = 0u32;
    for &p in beam.tiles() {
        m |= 1u32 << p.index();
    }
    m
}

pub(crate) fn spawn_extra_treasure(state: &mut GameState, pos: Position) -> bool {
    if state.extra_treasures_spawned >= MAX_EXTRA_TREASURES || state.item_at(pos).is_some() {
        return false;
    }
    let kind = state.pop_extra_treasure();
    let _ = state.rng.next_f32(); // new Item shimmer draw
    state.push_item(FloorItem { kind, position: pos });
    state.extra_treasures_spawned += 1;
    true
}

#[allow(clippy::too_many_arguments, clippy::too_many_lines)]
fn apply_tile_effect<T: Trace>(
    state: &mut GameState,
    effect: Effect,
    was_revealed: bool,
    prev_triggers: u8,
    pos: Position,
    step_dir: Direction,
    is_end: bool,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> u8 {
    match effect {
        Effect::Attack => u8::from(hit_tile_animal(state, pos, 1, ctx, trace, |_, _| true)),
        Effect::Fire => u8::from(apply_fire_or_debris_tile(state, pos, step_dir, true, ctx, trace)),
        Effect::Debris => u8::from(apply_fire_or_debris_tile(state, pos, step_dir, false, ctx, trace)),
        Effect::Password => {
            if !was_revealed {
                return 0;
            }
            u8::from(hit_tile_animal(state, pos, 2, ctx, trace, |_, a| a.is_foe()))
        }
        Effect::ShrimpCocktail => {
            if !state.wizard_can_heal() {
                return 0;
            }
            if let Some(idx) = non_wizard_at(state, pos)
                && state.actors[idx].kind == ActorKind::Animal(Animal::Shrimp)
            {
                let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
                state.heal_wizard(1);
                1
            } else {
                0
            }
        }
        Effect::Mask => {
            if let Some(idx) = non_wizard_at(state, pos)
                && state.actors[idx].kind == ActorKind::Animal(Animal::Ghost)
                && !state.actors[idx].friendly
            {
                state.actors[idx].friendly = true;
                1
            } else {
                0
            }
        }
        Effect::LizardDeath => u8::from(hit_tile_animal(state, pos, u8::MAX, ctx, trace, |_, a| {
            a.kind == ActorKind::Animal(Animal::Lizard)
        })),
        Effect::FrogDeath => u8::from(hit_tile_animal(state, pos, u8::MAX, ctx, trace, |_, a| {
            a.kind == ActorKind::Animal(Animal::Frog)
        })),
        Effect::RoosterDeath => u8::from(hit_tile_animal(state, pos, u8::MAX, ctx, trace, |_, a| {
            a.kind == ActorKind::Animal(Animal::Rooster)
        })),
        Effect::FinishOff => u8::from(hit_tile_animal(state, pos, u8::MAX, ctx, trace, |_, a| {
            a.health < a.kind.max_health()
        })),
        Effect::Goliath => {
            let wiz_hp = state.actors[0].health;
            u8::from(hit_tile_animal(state, pos, u8::MAX, ctx, trace, move |_, a| {
                a.health > wiz_hp
            }))
        }
        Effect::OddAndEven => {
            if let Some(idx) = non_wizard_at(state, pos) {
                ctx.odd_even_seen += 1;
                if ctx.odd_even_seen.is_multiple_of(2) {
                    let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
                    return 1;
                }
            }
            0
        }
        Effect::ExactTarget if is_end => {
            if let Some(idx) = non_wizard_at(state, pos) {
                let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
                1
            } else {
                0
            }
        }
        Effect::Blood => {
            if state.tiles[pos.index()].blood > 0
                && let Some(idx) = non_wizard_at(state, pos)
            {
                state.tiles[pos.index()].blood = 1;
                let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
                1
            } else {
                0
            }
        }
        Effect::TeleportOther => u8::from(apply_teleport_other_tile(state, pos, ctx, trace)),
        Effect::Sleep => {
            if let Some(idx) = non_wizard_at(state, pos)
                && !state.actors[idx].asleep
                && (ctx.just_slept_mask & (1u32 << idx)) == 0
            {
                state.actors[idx].asleep = true;
                ctx.just_slept_mask |= 1u32 << idx;
                1
            } else {
                0
            }
        }
        Effect::Polymorph => u8::from(apply_polymorph_tile(state, pos, ctx)),
        Effect::Duplicate => u8::from(apply_duplicate_tile(state, pos, step_dir, ctx, trace)),
        Effect::Toxic => {
            if let Some(idx) = non_wizard_at(state, pos)
                && !state.actors[idx].poisoned
            {
                state.actors[idx].poisoned = true;
                state.actors[idx].poison_wand = ctx.wand_idx as i8;
                state.actors[idx].toxic_counter = 0;
                1
            } else {
                0
            }
        }
        Effect::TimeWarp => u8::from(apply_time_warp_tile(state, pos, ctx)),
        Effect::TheMirror => u8::from(apply_mirror_tile(state, pos, ctx, trace)),
        Effect::Additional => {
            let mut hit = false;
            for _ in 0..prev_triggers {
                hit |= apply_additional(state, true, Some(pos), ctx, trace);
            }
            u8::from(hit)
        }
        Effect::Thorns => {
            let all_open = Direction::ALL
                .iter()
                .all(|&d| edge_wall(&state.h_walls, &state.v_walls, pos, d) == WallKind::Open);
            if all_open && !state.tiles[pos.index()].has_thorns() && state.actor_at(pos).is_none() {
                state.tiles[pos.index()].thorns_wand = ctx.wand_idx as i8;
                1
            } else {
                0
            }
        }
        Effect::Collection => u8::from(collect_item_at(state, pos, false, trace).is_some()),
        Effect::HiddenTreasure => {
            let walls = Direction::ALL
                .iter()
                .filter(|&&d| edge_wall(&state.h_walls, &state.v_walls, pos, d) != WallKind::Open)
                .count();
            // Triggers on tiles with AT LEAST 3 blocked edges (3 or 4, `[VERIFIED: pht_23]`).
            u8::from(walls >= 3 && spawn_extra_treasure(state, pos))
        }
        Effect::ExpensiveKill => {
            if state.gems > 0
                && let Some(idx) = non_wizard_at(state, pos)
                && state.actors[idx].is_foe()
                && state.actors[idx].health > 1
            {
                state.gems -= 1;
                let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
                1
            } else {
                0
            }
        }
        Effect::TheEarthquake if pos == Position::new(2, 2) => {
            u8::from(apply_earthquake(state, ctx, trace))
        }
        Effect::Drain => {
            if let Some(idx) = non_wizard_at(state, pos)
                && let ActorKind::Animal(species) = state.actors[idx].kind
            {
                // Triggers once PER drained upgrade (up to 2 when draining both Wand & Trait,
                // chaining into `Additional (29)` once per drain — `[VERIFIED: rt_stk_20]`).
                let mut count = 0u8;
                if !state.actors[idx].wand_drained && state.species_wand_upgrade(species).is_some()
                {
                    state.actors[idx].wand_drained = true;
                    count += 1;
                }
                if !state.actors[idx].trait_drained
                    && state.species_trait_upgrade(species).is_some()
                {
                    state.actors[idx].trait_drained = true;
                    count += 1;
                }
                count
            } else {
                0
            }
        }
        _ => 0,
    }
}

fn hit_tile_animal<T: Trace, F: Fn(&GameState, &Actor) -> bool>(
    state: &mut GameState,
    pos: Position,
    dmg: u8,
    ctx: &mut CastCtx,
    trace: &mut T,
    pred: F,
) -> bool {
    if let Some(idx) = non_wizard_at(state, pos)
        && pred(state, &state.actors[idx])
    {
        let _ = hit_animal_from_wand(state, idx, dmg, ctx, trace);
        true
    } else {
        false
    }
}

pub(crate) fn animal_can_act(
    state: &GameState,
    idx: usize,
    skip_mask: u32,
    just_slept_mask: u32,
) -> bool {
    if (skip_mask & (1u32 << idx)) != 0 {
        return false;
    }
    let a = state.actors[idx];
    let ActorKind::Animal(kind) = a.kind else {
        return false;
    };
    if a.entering {
        return state.actor_at(a.position).is_none();
    }
    if a.poisoned {
        return true;
    }
    if a.asleep {
        if !a.is_foe() || (just_slept_mask & (1u32 << idx)) != 0 {
            return false;
        }
        return Direction::ALL.iter().any(|&d| {
            edge_wall(&state.h_walls, &state.v_walls, a.position, d) == WallKind::Open
                && a.position.step(d).is_some_and(|n| {
                    state.actor_at(n).is_some_and(|j| {
                        matches!(
                            state.actors[j].kind,
                            ActorKind::Wizard | ActorKind::Scarecrow
                        )
                    })
                })
        });
    }
    if state.actor_has_trait(&a, crate::AnimalUpgrade::PhaseWalls) {
        return true;
    }
    if state.actor_has_trait(&a, crate::AnimalUpgrade::EatCorpses)
        && state.tiles[a.position.index()].blood > 0
        && a.health < kind.max_health()
    {
        return true;
    }
    Direction::ALL
        .iter()
        .any(|&d| edge_wall(&state.h_walls, &state.v_walls, a.position, d) == WallKind::Open)
}

fn apply_fire_or_debris_tile<T: Trace>(
    state: &mut GameState,
    pos: Position,
    step_dir: Direction,
    want_open: bool,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    // `O Fogo` (1) radiates from empty beam tiles through open edges strictly perpendicular
    // to the local travel direction `step_dir` (and CAN hit Animals standing on another arm
    // of a `Reflection`/`Wrap` beam, `[VERIFIED: fan_quirks c13a, c13c, live g001_202781_t036]`).
    // `Escombros` (2) radiates across ALL blocked edges (walls/locks) around `pos`
    // (`[VERIFIED: live Probe2, Probe4, g006_t001]`).
    if want_open
        && (non_wizard_at(state, pos).is_some() || (ctx.killed_mask & (1u32 << pos.index())) != 0)
    {
        return false;
    }
    let wiz_pos = state.actors[0].position;
    let perp = step_dir.perpendicular();
    let dirs: &[Direction] = if want_open { &perp } else { &Direction::ALL };
    let mut hit = false;
    for &dir in dirs {
        let is_open = edge_wall(&state.h_walls, &state.v_walls, pos, dir) == WallKind::Open;
        if is_open != want_open {
            continue;
        }
        if let Some(n) = pos.step(dir)
            && n != wiz_pos
            && let Some(idx) = non_wizard_at(state, n)
        {
            hit = true;
            let _ = hit_animal_from_wand(state, idx, 1, ctx, trace);
        }
    }
    hit
}

fn has_explosion_target(state: &GameState, end: Position) -> bool {
    let wpos = state.actors[0].position;
    if wpos.x.abs_diff(end.x) <= 1 && wpos.y.abs_diff(end.y) <= 1 {
        return true;
    }
    for dx in [1i8, 0, -1] {
        let nx = end.x as i8 + dx;
        if !(0..5).contains(&nx) {
            continue;
        }
        for dy in [1i8, 0, -1] {
            let ny = end.y as i8 + dy;
            if !(0..5).contains(&ny) {
                continue;
            }
            let p = Position::new(nx as u8, ny as u8);
            if state.tiles[p.index()].has_thorns() || non_wizard_at(state, p).is_some() {
                return true;
            }
        }
    }
    false
}

fn apply_explosion<T: Trace>(
    state: &mut GameState,
    end: Position,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    let mut hit = false;
    // Check Wizard (Chebyshev distance <= 1, ignoring walls); defer `Outcome::Lost` until
    // after outer-wall `EarthHeal (16)` (`[VERIFIED: adv_eff_edge_explosion_then_earthheal]`).
    let wpos = state.actors[0].position;
    if wpos.x.abs_diff(end.x) <= 1 && wpos.y.abs_diff(end.y) <= 1 {
        hit = true;
        state.actors[0].health = state.actors[0].health.saturating_sub(1);
    }
    // 3×3 Chebyshev-1 blast clears `Thorns` and damages non-Wizard actors in exact reverse
    // column-major order (`dx = +1, 0, -1`, `dy = +1, 0, -1`; `[VERIFIED: live g002_t007,
    // live g001_202801_t038, 9-tile Explosion+Golden probe]`).
    for dx in [1i8, 0, -1] {
        let nx = end.x as i8 + dx;
        if !(0..5).contains(&nx) {
            continue;
        }
        for dy in [1i8, 0, -1] {
            let ny = end.y as i8 + dy;
            if !(0..5).contains(&ny) {
                continue;
            }
            let p = Position::new(nx as u8, ny as u8);
            if state.tiles[p.index()].has_thorns() {
                state.tiles[p.index()].thorns_wand = -1;
                hit = true;
            }
            if let Some(idx) = non_wizard_at(state, p) {
                hit = true;
                let _ = hit_animal_from_wand(state, idx, 1, ctx, trace);
            }
        }
    }
    hit
}

/// Build a row-major teleport landing pool using tiered exclusion fallbacks:
/// 1. exclude `beam | wiz_and_adj | occupied`
/// 2. if empty, drop `beam` (`wiz_and_adj | occupied`, `[VERIFIED: adv_eff_tpother_board_full]`)
/// 3. if still empty, drop `wiz_adj` (`(1 << wiz) | occupied`).
fn teleport_other_pool(
    wiz: Position,
    beam_mask: u32,
    wiz_and_adj: u32,
    occupied: u32,
) -> ([Position; TILE_COUNT], usize) {
    let tiers = [
        beam_mask | wiz_and_adj | occupied,
        wiz_and_adj | occupied,
        (1u32 << wiz.index()) | occupied,
    ];
    let mut pool = [wiz; TILE_COUNT];
    for forbidden in tiers {
        let mut len = 0usize;
        for y in 0..5u8 {
            for x in 0..5u8 {
                let p = Position::new(x, y);
                if (forbidden & (1u32 << p.index())) == 0 {
                    pool[len] = p;
                    len += 1;
                }
            }
        }
        if len > 0 {
            return (pool, len);
        }
    }
    (pool, 0)
}

/// `21` *Teleporte Outro* on a single beam tile `pos`: teleports floor `Item` FIRST (re-appending
/// it to `state.items`), then any non-Wizard `Actor` (re-appending it and triggering floor `Thorns`
/// on landing) (`[VERIFIED: oracle #051, #052, adv_eff_tpother_*, live g000_t005]`).
fn apply_teleport_other_tile<T: Trace>(
    state: &mut GameState,
    pos: Position,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    let wiz = state.actors[0].position;
    let bmask = beam_tile_mask(&ctx.beam);
    let mut wiz_and_adj = 1u32 << wiz.index();
    for dir in Direction::ALL {
        if let Some(n) = wiz.step(dir) {
            wiz_and_adj |= 1u32 << n.index();
        }
    }
    let mut hit = false;

    if let Some(idx) = state.item_at(pos) {
        let mut item_occ = 0u32;
        for it in state.items() {
            item_occ |= 1u32 << it.position.index();
        }
        let (mut pool, len) = teleport_other_pool(wiz, bmask, wiz_and_adj, item_occ);
        if len > 0 {
            state.rng.shuffle(&mut pool[..len]);
            state.items[idx].position = pool[0];
            let item_count = state.item_len as usize;
            if idx + 1 < item_count {
                state.items[idx..item_count].rotate_left(1);
            }
            hit = true;
        }
    }

    if let Some(idx) = non_wizard_at(state, pos) {
        let (mut pool, len) = teleport_other_pool(wiz, bmask, wiz_and_adj, state.animal_mask());
        if len > 0 {
            state.rng.shuffle(&mut pool[..len]);
            let dest = pool[0];
            state.actors[idx].position = dest;
            let new_idx = reappend_actor_with_masks(state, idx, ctx);
            let _ = apply_animal_thorns_skipping_spawn(
                state,
                new_idx,
                dest,
                &mut ctx.skip_mask,
                &mut ctx.just_slept_mask,
                trace,
            );
            hit = true;
        }
    }
    hit
}

/// `23` *Polimorfo* on tile `pos`: transforms ANY non-Wizard actor (including `Scarecrow`),
/// preserves damage taken, defers lethal deaths to Phase 3, and populates `cur_affected_tiles`
/// (`[VERIFIED: oracle #047, #051, adv_eff_poly_*]`).
fn apply_polymorph_tile(state: &mut GameState, pos: Position, ctx: &mut CastCtx) -> bool {
    let mut hit = false;
    if let Some(idx) = non_wizard_at(state, pos) {
        let old_kind = state.actors[idx].kind;
        let dmg_taken = old_kind.max_health().saturating_sub(state.actors[idx].health);
        let new_kind = loop {
            let k = Animal::from_u8(state.rng.next_index(5) as u8).unwrap_or(Animal::Shrimp);
            if ActorKind::Animal(k) != old_kind {
                break k;
            }
        };
        state.actors[idx].kind = ActorKind::Animal(new_kind);
        if new_kind.max_health() <= dmg_taken {
            state.actors[idx].health = 0;
            ctx.killed_mask |= 1u32 << pos.index();
            if ctx.poly_dying_len < MAX_ACTORS {
                ctx.poly_dying[ctx.poly_dying_len] = (pos, true);
                ctx.poly_dying_len += 1;
            }
        } else {
            state.actors[idx].health = new_kind.max_health() - dmg_taken;
            // Monkey X `Polymorph` removes the old actor and appends the new actor at the back
            // (`[VERIFIED: adv_eff_poly_lethal_golden_ghost_add, live g007_t004]`).
            let _ = reappend_actor_with_masks(state, idx, ctx);
        }
        hit = true;
    }

    if let Some(idx) = state.item_at(pos) {
        let old = state.items[idx].kind as usize;
        let new_id = loop {
            let k = state.rng.next_index(5);
            if k != old {
                break k as u8;
            }
        };
        let mut moved = state.remove_item(idx);
        moved.kind = Item::from_u8(new_id).unwrap_or(Item::Chest);
        let _ = state.push_item(moved);
        hit = true;
    }
    hit
}

/// `24` *Duplicar* on tile `pos` (live beam traversal so a reflection clone onto a later beam
/// tile gets cloned again; animal clones trigger landing `Thorns`, and item clones on `wiz_pos`
/// are collected by the unified end-of-cast Wizard pickup, `[VERIFIED: adv_eff_dup_reflection_corner, rt_cast_16, rt_cast_17, w2_beam_28]`).
fn apply_duplicate_tile<T: Trace>(
    state: &mut GameState,
    pos: Position,
    step_dir: Direction,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    let mut hit = false;
    let perp = match step_dir {
        Direction::West => [Direction::North, Direction::South],
        Direction::North => [Direction::East, Direction::West],
        Direction::East => [Direction::South, Direction::North],
        Direction::South => [Direction::West, Direction::East],
    };

    if let Some(idx) = non_wizard_at(state, pos) {
        let mut cands = [pos; 2];
        let mut clen = 0usize;
        for d in perp {
            if edge_wall(&state.h_walls, &state.v_walls, pos, d) == WallKind::Open
                && let Some(n) = pos.step(d)
                && state.actor_at(n).is_none()
            {
                cands[clen] = n;
                clen += 1;
            }
        }
        if clen > 0 {
            let dest = if clen == 1 {
                cands[0]
            } else {
                cands[state.rng.next_index(clen)]
            };
            let mut copy = state.actors[idx];
            copy.position = dest;
            let new_idx = state.actor_len as usize;
            if state.push_actor(copy) {
                ctx.skip_mask |= 1u32 << new_idx;
                let _ = apply_animal_thorns_skipping_spawn(
                    state,
                    new_idx,
                    dest,
                    &mut ctx.skip_mask,
                    &mut ctx.just_slept_mask,
                    trace,
                );
                hit = true;
            }
        }
    }

    if state.extra_treasures_spawned < MAX_EXTRA_TREASURES
        && let Some(idx) = state.item_at(pos)
    {
        let kind = state.items[idx].kind;
        let mut cands = [pos; 2];
        let mut clen = 0usize;
        for d in perp {
            if edge_wall(&state.h_walls, &state.v_walls, pos, d) == WallKind::Open
                && let Some(n) = pos.step(d)
                && state.item_at(n).is_none()
            {
                cands[clen] = n;
                clen += 1;
            }
        }
        if clen > 0 {
            let dest = if clen == 1 {
                cands[0]
            } else {
                cands[state.rng.next_index(clen)]
            };
            let _ = state.rng.next_f32(); // new Item shimmer draw
            if state.push_item(FloorItem { kind, position: dest }) {
                state.extra_treasures_spawned += 1;
                hit = true;
            }
        }
    }
    hit
}

fn apply_time_warp_tile(state: &mut GameState, pos: Position, ctx: &mut CastCtx) -> bool {
    let mut hit = false;
    if let Some(idx) = non_wizard_at(state, pos) {
        let a = state.remove_actor(idx);
        shift_mask_remove(&mut ctx.skip_mask, idx);
        shift_mask_remove(&mut ctx.just_slept_mask, idx);
        let wl = state.warped_actor_len as usize;
        if wl < MAX_ACTORS {
            state.warped_actors[wl] = a;
            state.warped_actor_len += 1;
        }
        hit = true;
    }
    if let Some(idx) = state.item_at(pos) {
        let it = state.remove_item(idx);
        let wl = state.warped_item_len as usize;
        if wl < MAX_ITEMS {
            state.warped_items[wl] = it;
            state.warped_item_len += 1;
        }
        hit = true;
    }
    hit
}

/// `28` *O Espelho* on tile `pos` (`[VERIFIED: oracle #051]`).
fn apply_mirror_tile<T: Trace>(
    state: &mut GameState,
    pos: Position,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    let Some(src_idx) = non_wizard_at(state, pos) else {
        return false;
    };
    let kind = state.actors[src_idx].kind;
    let mut cands = [0usize; MAX_ACTORS];
    let mut clen = 0usize;
    for (j, actor) in state
        .actors
        .iter()
        .enumerate()
        .take(state.actor_len as usize)
        .skip(1)
    {
        if j != src_idx && !actor.entering && actor.health > 0 && actor.is_foe() && actor.kind == kind {
            cands[clen] = j;
            clen += 1;
        }
    }
    if clen > 0 {
        state.rng.shuffle(&mut cands[..clen]);
        let _ = hit_animal_from_wand(state, cands[0], u8::MAX, ctx, trace);
        true
    } else {
        false
    }
}

/// `29` *Adicional*: when the preceding slot triggered, deals 1 damage to a random living
/// Foe (`is_foe()`) not standing on `exclude_tile` (the current beam tile in Phase 2b; off-beam
/// victims of `Fire`/`Debris` are NOT excluded, `[VERIFIED: oracle #048, #051, P2, live g003_202743_t022, g004_202744_t014]`).
fn apply_additional<T: Trace>(
    state: &mut GameState,
    prev_triggered: bool,
    exclude_tile: Option<Position>,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    if !prev_triggered {
        return false;
    }
    let mut cands = [0usize; MAX_ACTORS];
    let mut clen = 0usize;
    for (j, actor) in state
        .actors
        .iter()
        .enumerate()
        .take(state.actor_len as usize)
        .skip(1)
    {
        if !actor.entering
            && actor.health > 0
            && actor.is_foe()
            && exclude_tile != Some(actor.position)
        {
            cands[clen] = j;
            clen += 1;
        }
    }
    if clen == 0 {
        return false;
    }
    state.rng.shuffle(&mut cands[..clen]);
    let _ = hit_animal_from_wand(state, cands[0], 1, ctx, trace);
    true
}

fn set_edge_wall(h_walls: &mut [WallKind; 30], v_walls: &mut [WallKind; 30], pos: Position, dir: Direction, kind: WallKind) {
    let (x, y) = (pos.x as usize, pos.y as usize);
    match dir {
        Direction::West => v_walls[x * BOARD_SIZE + y] = kind,
        Direction::East => v_walls[(x + 1) * BOARD_SIZE + y] = kind,
        Direction::North => h_walls[x * (BOARD_SIZE + 1) + y] = kind,
        Direction::South => h_walls[x * (BOARD_SIZE + 1) + (y + 1)] = kind,
    }
}

/// `30` *Construir*: places a `Wall` in front of the `Wizard` iff doing so does not
/// disconnect any currently reachable tile (`WallKind::Lock` stays impassable,
/// `[VERIFIED: oracle #048, #055b]`).
fn apply_build(state: &mut GameState, ctx: &CastCtx) -> bool {
    let wiz = state.actors[0].position;
    if edge_wall(&state.h_walls, &state.v_walls, wiz, ctx.dir) != WallKind::Open {
        return false;
    }
    let before = bfs_distances(&state.h_walls, &state.v_walls, wiz)
        .iter()
        .filter(|&&d| d != u8::MAX)
        .count();
    let mut h_test = state.h_walls;
    let mut v_test = state.v_walls;
    set_edge_wall(&mut h_test, &mut v_test, wiz, ctx.dir, WallKind::Wall);
    let after = bfs_distances(&h_test, &v_test, wiz)
        .iter()
        .filter(|&&d| d != u8::MAX)
        .count();
    if after == before {
        set_edge_wall(&mut state.h_walls, &mut state.v_walls, wiz, ctx.dir, WallKind::Wall);
        true
    } else {
        false
    }
}

fn apply_the_exit_at(state: &mut GameState, pos: Position, side: Direction) -> bool {
    let slot = match side {
        Direction::West | Direction::East => pos.y,
        Direction::North | Direction::South => pos.x,
    };
    let new_exit = Door::new(side, slot);
    if new_exit == state.exit || new_exit == state.entrance {
        return false;
    }
    state.exit = new_exit;
    true
}

/// Count how many Wall/Lock edges meet grid vertex `(vx, vy)` (`vx in 0..=5, vy in 0..=5`).
fn vertex_wall_degree(h_walls: &[WallKind; 30], v_walls: &[WallKind; 30], vx: usize, vy: usize) -> usize {
    let mut deg = 0usize;
    if vx > 0 && h_walls[(vx - 1) * 6 + vy] != WallKind::Open {
        deg += 1;
    }
    if vx < 5 && h_walls[vx * 6 + vy] != WallKind::Open {
        deg += 1;
    }
    if vy > 0 && v_walls[vx * 5 + (vy - 1)] != WallKind::Open {
        deg += 1;
    }
    if vy < 5 && v_walls[vx * 5 + vy] != WallKind::Open {
        deg += 1;
    }
    deg
}

/// True if the edge leaving `pos` in `dir` is an inner isolated `Wall` segment
/// (both endpoints have `vertex_wall_degree == 1`).
#[must_use]
pub(crate) fn is_isolated_wall(
    h_walls: &[WallKind; 30],
    v_walls: &[WallKind; 30],
    pos: Position,
    dir: Direction,
) -> bool {
    if pos.step(dir).is_none() || edge_wall(h_walls, v_walls, pos, dir) != WallKind::Wall {
        return false;
    }
    let (x, y) = (pos.x as usize, pos.y as usize);
    let ((vx1, vy1), (vx2, vy2)) = match dir {
        Direction::West => ((x, y), (x, y + 1)),
        Direction::East => ((x + 1, y), (x + 1, y + 1)),
        Direction::North => ((x, y), (x + 1, y)),
        Direction::South => ((x, y + 1), (x + 1, y + 1)),
    };
    vertex_wall_degree(h_walls, v_walls, vx1, vy1) == 1
        && vertex_wall_degree(h_walls, v_walls, vx2, vy2) == 1
}

fn apply_the_pillar_edge(state: &mut GameState, pos: Position, dir: Direction) -> bool {
    if is_isolated_wall(&state.h_walls, &state.v_walls, pos, dir)
        && let Some(behind) = pos.step(dir)
    {
        spawn_extra_treasure(state, behind)
    } else {
        false
    }
}

fn apply_earthquake<T: Trace>(state: &mut GameState, ctx: &mut CastCtx, trace: &mut T) -> bool {
    let has_target = state.actors[1..state.actor_len as usize]
        .iter()
        .any(|a| !a.entering && a.health > 0);
    if !has_target {
        return false;
    }
    // `49` *O Terremoto* consumes 18 fixed shake/effect RNG floats BEFORE damaging animals
    // in reverse actor-list order (`[VERIFIED: oracle #046, #053, m2_oracle_batch b1_friendly_eff49_*, rt_cast_30]`).
    for _ in 0..18 {
        let _ = state.rng.next_f32();
    }
    for i in (1..state.actor_len as usize).rev() {
        if !state.actors[i].entering && state.actors[i].health > 0 {
            let _ = hit_animal_from_wand(state, i, 1, ctx, trace);
        }
    }
    true
}

/// Generate a fresh `Wand` using the exact pairwise `HardBan`/`SoftBan` rules and optional
/// cross-wand copy limits across `wands[0..5]` (`None` for independent `wands[5]` *Varinha Pessoal*).
fn generate_wand(
    rng: &mut MonkeyRng,
    charges: u8,
    has_upgraded: bool,
    mut cross_counts: Option<&mut [u8; Effect::COUNT]>,
) -> Wand {
    let mut slots = [WandSlot {
        effect: Effect::Attack,
        revealed: false,
    }; 5];
    let mut chosen = [Effect::Attack; 5];
    for slot_idx in 0..5 {
        let mut pool = [Effect::Attack; Effect::COUNT];
        let mut len = 0usize;
        for raw in 0..Effect::COUNT {
            let Some(cand) = Effect::from_u8(raw as u8) else {
                unreachable!();
            };
            let mut ok = true;
            if cand == Effect::Drain && !has_upgraded {
                ok = false;
            }
            if cand == Effect::Additional && slot_idx == 0 {
                ok = false;
            }
            if cand == Effect::Golden && slot_idx == 4 {
                ok = false;
            }
            if cross_counts
                .as_deref()
                .is_some_and(|c| c[raw] >= max_cross_wand_copies(cand))
            {
                ok = false;
            }
            for &earlier in &chosen[..slot_idx] {
                if cand == earlier || crate::effect::is_hard_ban(earlier, cand) {
                    ok = false;
                }
                if crate::effect::is_soft_ban(earlier, cand)
                    && rng.next_f32() >= 1.0_f32 / 3.0_f32
                {
                    ok = false;
                }
            }
            if ok {
                pool[len] = cand;
                len += 1;
            }
        }
        let picked = pool[rng.next_index(len)];
        if let Some(counts) = cross_counts.as_deref_mut() {
            counts[picked.id()] += 1;
        }
        chosen[slot_idx] = picked;
        slots[slot_idx] = WandSlot {
            effect: picked,
            revealed: false,
        };
    }
    Wand { slots, charges }
}

/// Construct a fresh 5-`Zone` `Game` starting at `entrance` with `has_upgraded_animals`
/// (shared by [`GameState::new`] and [`crate::artifact::start_next_streak_game`]).
pub(crate) fn new_game_with_entrance(
    seed: i32,
    entrance: Door,
    has_upgraded_animals: bool,
) -> GameState {
    let mut rng = MonkeyRng::new(seed);
    let secret_zone = rng.next_index(5) as u8;

    let mut zone_deck = [Item::Gem, Item::Potion, Item::Book, Item::Book, Item::Chest];
    rng.shuffle(&mut zone_deck);

    let extra_t = Item::from_u8(1 + rng.next_index(4) as u8).unwrap_or(Item::Gem);
    let mut extra_deck = [extra_t, Item::Gem, Item::Potion, Item::Book, Item::Chest];
    rng.shuffle(&mut extra_deck);

    let mut counts = [0u8; Effect::COUNT];
    let wands = [
        generate_wand(&mut rng, 1, has_upgraded_animals, Some(&mut counts)),
        generate_wand(&mut rng, 1, has_upgraded_animals, Some(&mut counts)),
        generate_wand(&mut rng, 1, has_upgraded_animals, Some(&mut counts)),
        generate_wand(&mut rng, 1, has_upgraded_animals, Some(&mut counts)),
        generate_wand(&mut rng, 1, has_upgraded_animals, Some(&mut counts)),
        generate_wand(&mut rng, 2, has_upgraded_animals, None),
    ];

    let wiz_pos = entrance.tile();
    let generated = zone::generate(&mut rng, 0, entrance.side, wiz_pos, secret_zone == 0);

    let locked_kind = zone_deck[0];
    for i in 0..4 {
        zone_deck[i] = zone_deck[i + 1];
    }

    let mut actors = [Actor::wizard(wiz_pos, WIZARD_MAX_HEALTH); MAX_ACTORS];
    for (i, (animal, pos)) in generated.animals.into_iter().enumerate() {
        actors[i + 1] = Actor::animal(animal, pos);
    }

    let mut items = [FloorItem {
        kind: Item::Key,
        position: generated.key,
    }; MAX_ITEMS];
    items[1] = FloorItem {
        kind: locked_kind,
        position: generated.treasure,
    };

    let mut art_deck = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    rng.shuffle(&mut art_deck);
    let animal_upgrades = artifact::generate_animal_upgrades(&mut rng);

    GameState {
        rng,
        ai_dirs: Direction::ALL,
        zone: 0,
        score: 0,
        gems: 0,
        keys: 0,
        entrance,
        exit: generated.exit,
        secret_door: generated.secret,
        locked_treasure: Some(generated.treasure),
        action_counter: 24,
        reinforcements_spawned: 0,
        strong_right_arm_wand: -1,
        protect_wand: -1,
        extra_treasures_spawned: 0,
        in_secret_room: false,
        h_walls: generated.h_walls,
        v_walls: generated.v_walls,
        tiles: [Tile::default(); TILE_COUNT],
        wands,
        actors,
        actor_len: 6,
        wizard_slot: 0,
        warped_actors: [Actor::wizard(wiz_pos, WIZARD_MAX_HEALTH); MAX_ACTORS],
        warped_actor_len: 0,
        items,
        item_len: 2,
        warped_items: [FloorItem {
            kind: Item::Key,
            position: wiz_pos,
        }; MAX_ITEMS],
        warped_item_len: 0,
        cold_warped_items: 0,
        extra_deck,
        extra_deck_len: 5,
        zone_deck,
        zone_deck_len: 4,
        secret_zone,
        streak: 0,
        streak_score: 0,
        animal_upgrades,
        has_upgraded_animals,
        artifacts: ArtifactState {
            deck: art_deck,
            ..ArtifactState::default()
        },
        outcome: Outcome::Playing,
    }
}

impl GameState {
    /// Start a new single 5-`Zone` *Cinco Paus* `Game` from `seed`.
    #[must_use]
    pub fn new(seed: i32) -> Self {
        new_game_with_entrance(seed, Door::new(Direction::West, 0), false)
    }
}

#[cfg(test)]
mod tests {
    use super::{legal_actions_mask, step};
    use crate::beam::edge_wall;
    use crate::effect::is_hard_ban;
    use crate::state::{GameState, MAX_ACTORS, MAX_ITEMS, DiscardTrace, WIZARD_MAX_HEALTH};
    use crate::{Action, Effect, MonkeyRng, Outcome};

    #[test]
    fn random_rollout_stress_and_invariants() {
        let mut policy_rng = MonkeyRng::new(42);
        let mut total_steps = 0u64;
        let mut wins = 0u32;
        let mut losses = 0u32;

        for seed in 1..=5_000i32 {
            let mut state = GameState::new(seed);
            // Verify fresh-game wand invariants (including cross-wand copy caps across `wands[0..5]`).
            let mut cross_counts = [0u8; Effect::COUNT];
            for (wi, wand) in state.wands.iter().enumerate() {
                assert_ne!(wand.slots[0].effect, Effect::Additional);
                assert_ne!(wand.slots[4].effect, Effect::Golden);
                for i in 0..5 {
                    assert_ne!(wand.slots[i].effect, Effect::Drain);
                    assert!(!wand.slots[i].revealed);
                    if wi < 5 {
                        cross_counts[wand.slots[i].effect.id()] += 1;
                    }
                    for j in (i + 1)..5 {
                        assert_ne!(wand.slots[i].effect, wand.slots[j].effect);
                        assert!(!is_hard_ban(wand.slots[i].effect, wand.slots[j].effect));
                    }
                }
            }
            for (raw, &cnt) in cross_counts.iter().enumerate() {
                let eff = Effect::from_u8(raw as u8).unwrap();
                assert!(
                    cnt <= crate::effect::max_cross_wand_copies(eff),
                    "seed={seed}: {eff:?} appeared {cnt} times across wands[0..5]"
                );
            }
            assert_eq!(state.wands[5].charges, 2);

            for _ in 0..500 {
                if state.outcome != Outcome::Playing {
                    break;
                }
                let mask = legal_actions_mask(&state);
                assert_ne!(
                    mask, 0,
                    "seed={seed}: rooted={} charges={:?} pos={:?} walls=[W:{:?},E:{:?},N:{:?},S:{:?}] locked={:?}",
                    state.wizard().rooted_wand,
                    state.wands.map(|w| w.charges),
                    state.wizard().position,
                    edge_wall(&state.h_walls, &state.v_walls, state.wizard().position, crate::Direction::West),
                    edge_wall(&state.h_walls, &state.v_walls, state.wizard().position, crate::Direction::East),
                    edge_wall(&state.h_walls, &state.v_walls, state.wizard().position, crate::Direction::North),
                    edge_wall(&state.h_walls, &state.v_walls, state.wizard().position, crate::Direction::South),
                    state.locked_treasure,
                );
                let mut legal = [0u8; 24];
                let mut n = 0usize;
                for idx in 0..24u8 {
                    if (mask & (1u32 << idx)) != 0 {
                        legal[n] = idx;
                        n += 1;
                    }
                }
                let pick = legal[policy_rng.next_index(n)];
                let action = Action::from_index(usize::from(pick)).expect("valid action index");
                assert!(step(&mut state, action, &mut DiscardTrace));
                total_steps += 1;

                assert!(usize::from(state.actor_len) <= MAX_ACTORS);
                assert!(usize::from(state.item_len) <= MAX_ITEMS);
                assert!(state.wizard().health <= WIZARD_MAX_HEALTH);
                assert!(state.zone < 5);
            }
            match state.outcome {
                Outcome::Won => wins += 1,
                Outcome::Lost => losses += 1,
                Outcome::Playing => {}
            }
        }
        assert!(total_steps > 50_000, "total_steps={total_steps}");
        assert!(losses > 0);
        let _ = wins;
    }
}
