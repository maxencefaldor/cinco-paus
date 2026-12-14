//! Complete, zero-allocation turn execution (`step`) and fresh `Game` setup
//! for *Cinco Paus* v1.10 (`1.91`).
//!
//! Covers all 24 single-`Game` actions, all 49 single-`Game` `Effect`s (`0..=24, 26..=49`),
//! lazy Milestone-2 hooks (`Effect::Drain` `25` and `ArtifactState`), combat, pickups,
//! `Lock`s, `Thorns`, blood splatter, `TimeWarp`, reinforcements, and `Zone` transitions.

use crate::ai::{damage_animal, step_animals_with_cloak, try_ghost_flee};
use crate::artifact;
use crate::beam::{self, edge_wall};
use crate::effect::{max_cross_wand_copies, sample_slot};
use crate::state::{
    Actor, ActorKind, ArtifactState, FloorItem, GameState, MAX_ACTORS, MAX_EXTRA_TREASURES,
    MAX_ITEMS, Tile, Trace, TraceEvent, WIZARD_MAX_HP, Wand, WandSlot,
};
use crate::zone::{self, bfs_distances};
use crate::{
    Action, Animal, AnimalUpgrade, Artifact, BOARD_SIZE, Beam, BeamModifiers, Dir, Door, Effect,
    Item, MonkeyRng, Outcome, Pos, TILE_COUNT, WallKind,
};

/// Compute the 24-bit legal action mask for `state` (bit `i` = [`Action::from_index(i)`]).
#[must_use]
pub fn legal_actions_mask(state: &GameState) -> u32 {
    if state.outcome != Outcome::Playing {
        return 0;
    }
    let mut mask = 0u32;
    let wiz = state.wizard();

    // Bits 0..=3: Move(Dir)
    if wiz.rooted_wand < 0 {
        for dir in Dir::ALL {
            if is_legal_move(state, wiz.pos, dir) {
                mask |= 1u32 << (dir as u8);
            }
        }
    }

    // Bits 4..24: Cast { wand: 0..5, dir }
    for wand in 0..5u8 {
        if state.wands[wand as usize].charges == 0 {
            continue;
        }
        for dir in Dir::ALL {
            if is_legal_cast_dir(state, wiz.pos, dir) {
                mask |= 1u32 << (4 + wand * 4 + (dir as u8));
            }
        }
    }
    mask
}

#[inline]
fn is_legal_move(state: &GameState, wiz_pos: Pos, dir: Dir) -> bool {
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
fn is_legal_cast_dir(state: &GameState, wiz_pos: Pos, dir: Dir) -> bool {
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
        Action::Cast { wand, dir } => step_cast(state, wand, dir, trace),
        Action::UseArtifactTile(pos) => artifact::use_artifact_tile(state, pos, trace),
        Action::UseArtifactWand(wand) => artifact::use_artifact_wand(state, wand, trace),
        Action::UseArtifactSlot(slot) => artifact::use_artifact_slot(state, slot, trace),
        Action::CastPersonalWand(dir) => artifact::cast_personal_wand(state, dir, trace),
        Action::ChooseModal(choice) => artifact::choose_modal(state, choice, trace),
    }
}

fn step_move<T: Trace>(state: &mut GameState, dir: Dir, trace: &mut T) -> bool {
    let wiz = *state.wizard();
    if wiz.rooted_wand >= 0 || !is_legal_move(state, wiz.pos, dir) {
        return false;
    }

    // Exiting the current Zone via the Exit Door.
    if wiz.pos == state.exit.tile() && dir == state.exit.side {
        exit_zone(state, trace);
        return true;
    }

    // Stepping into the SecretDoor when holding 5 Keys.
    if state.keys >= 5
        && let Some(secret) = state.secret_door
        && wiz.pos == secret.tile()
        && dir == secret.side
    {
        artifact::enter_secret_door(state, trace);
        return true;
    }

    let Some(next) = wiz.pos.step(dir) else {
        return false;
    };

    let mut skip_mask = 0u32;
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
                try_ghost_flee(state, target_idx, wiz.pos)
            }
        } else {
            false
        };

        if ghost_fled {
            // Ghost fled: Wizard moves into Ghost's former tile and Ghost skips its turn.
            let _ = state.rng.next_f32();
            state.actors[0].pos = next;
            trace.on_event(TraceEvent::WizardMoved {
                from: wiz.pos,
                to: next,
            });
            if collect_item_at(state, next, true, trace) == Some(Item::Book) {
                deferred_book = true;
            }
            apply_wizard_thorns(state, next);
            skip_mask |= 1u32 << target_idx;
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
            let killed = damage_animal(state, target_idx, dmg, true, false, trace);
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
        state.actors[0].pos = next;
        trace.on_event(TraceEvent::WizardMoved {
            from: wiz.pos,
            to: next,
        });
        if collect_item_at(state, next, true, trace) == Some(Item::Book) {
            deferred_book = true;
        }
        apply_wizard_thorns(state, next);
    }

    auto_unlock_if_treasure_gone(state, trace);
    tick_wizard_toxic(state);

    if state.outcome == Outcome::Playing {
        run_animal_phase(state, skip_mask, trace);
        if deferred_book {
            reveal_random_slot(state);
        }
        tick_action_counter(state, trace);
        artifact::check_five_gem_offer(state);
        resolve_wizard_sleep(state, trace);
    }
    true
}

/// Run the `Animal` turn phase, honoring any armed `Effect::Protect` (`state.protect_wand`,
/// including across `Instant`) or passive `Artifact::EscapeCloak`, then clearing `protect_wand`.
pub(crate) fn run_animal_phase<T: Trace>(state: &mut GameState, skip_mask: u32, trace: &mut T) {
    let protect_wand = state.protect_wand;
    let protect_active = protect_wand >= 0;
    let (cloak_active, cloak_golden) = if protect_active {
        (false, false)
    } else {
        artifact::escape_cloak_check(state)
    };
    let reflected = step_animals_with_cloak(
        state,
        protect_active,
        cloak_active,
        cloak_golden,
        skip_mask,
        trace,
    );
    state.protect_wand = -1;
    if reflected {
        if protect_active {
            if let Ok(pw) = usize::try_from(protect_wand)
                && pw < 6
            {
                state.wands[pw].reveal(Effect::Protect);
            }
        } else if cloak_active {
            artifact::consume_escape_cloak(state, trace);
        }
    }
}

/// Tick `Wizard` `Toxic` counter (`0..=9 -> 0`, dealing 1 damage every 10 actions,
/// `[VERIFIED: m2_oracle_batch a2_wand2_toxic_9turns, a2c_wizard_toxic_period_15moves]`).
fn tick_wizard_toxic(state: &mut GameState) {
    if state.outcome != Outcome::Playing || !state.actors[0].poisoned {
        return;
    }
    if state.actors[0].toxic_counter >= 9 {
        state.actors[0].toxic_counter = 0;
        if state.actors[0].hp > 1 {
            state.actors[0].hp -= 1;
        } else {
            state.actors[0].hp = 0;
            state.outcome = Outcome::Lost;
        }
    } else {
        state.actors[0].toxic_counter += 1;
    }
}

/// Auto-execute up to `5` `Animal` + reinforcement turns while the `Wizard` is asleep
/// (`AnimalUpgrade::WandSleep`), waking early if the `Wizard` takes damage
/// (`[VERIFIED: m2_oracle_batch a3a, a3b, a3c]`).
pub(crate) fn resolve_wizard_sleep<T: Trace>(state: &mut GameState, trace: &mut T) {
    if !state.actors[0].asleep || state.outcome != Outcome::Playing {
        return;
    }
    for _ in 0..5 {
        if state.outcome != Outcome::Playing {
            break;
        }
        let hp_before = state.actors[0].hp;
        run_animal_phase(state, 0, trace);
        tick_action_counter(state, trace);
        if state.actors[0].hp < hp_before || state.outcome != Outcome::Playing {
            break;
        }
    }
    state.actors[0].asleep = false;
}

pub(crate) fn auto_unlock_if_treasure_gone<T: Trace>(state: &mut GameState, trace: &mut T) {
    if let Some(tp) = state.locked_treasure
        && (state.item_at(tp).is_none()
            || bfs_distances(&state.h_walls, &state.v_walls, state.actors[0].pos)[tp.index()]
                != u8::MAX)
    {
        unlock_all_locks(state, trace);
    }
}

pub(crate) fn apply_wizard_thorns(state: &mut GameState, pos: Pos) {
    if state.tiles[pos.index()].has_thorns() {
        state.tiles[pos.index()].thorns_wand = -1;
        if state.actors[0].hp > 1 {
            state.actors[0].hp -= 1;
        } else {
            state.actors[0].hp = 0;
            state.outcome = Outcome::Lost;
        }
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
    pos: Pos,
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
    if state.locked_treasure == Some(item.pos) {
        unlock_all_locks(state, trace);
    }
    trace.on_event(TraceEvent::ItemCollected {
        kind: item.kind,
        pos: item.pos,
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
        .any(|a| a.entering && a.pos == state.entrance.tile());
    let spawn_pos = if entrance_queued {
        state.exit.tile()
    } else {
        state.entrance.tile()
    };
    let mut frog = Actor::animal(Animal::Frog, spawn_pos);
    frog.entering = true;
    if state.push_actor(frog) {
        trace.on_event(TraceEvent::ReinforcementSpawned { pos: spawn_pos });
    }
}

fn exit_zone<T: Trace>(state: &mut GameState, trace: &mut T) {
    // Milestone-2 Trait `19` (*Persegue para próxima zona*) & Scarecrow Upgrade `44`:
    // carry matching living actors forward via `warped_actors` (including across Victory into Game k+1,
    // `[VERIFIED: oracle #065, fan_quirks c4_zone5_exit_victory]`).
    let scarecrow_follows = state
        .artifacts
        .find_owned(Artifact::Scarecrow)
        .is_some_and(|s| state.artifacts.slot_has_upgrade(s, 44));
    for i in 1..state.actor_len as usize {
        let a = state.actors[i];
        let follows = state.actor_has_trait(&a, AnimalUpgrade::FollowNextZone)
            || (scarecrow_follows && a.kind == ActorKind::Scarecrow);
        if follows && (state.warped_actor_len as usize) < MAX_ACTORS {
            let wl = state.warped_actor_len as usize;
            state.warped_actors[wl] = a;
            state.warped_actor_len += 1;
        }
    }

    if state.zone >= 4 {
        state.streak_score += u32::from(state.score);
        state.streak = state.streak.saturating_add(1);
        state.outcome = Outcome::Won;
        return;
    }

    let next_zone = state.zone + 1;
    let entrance_side = state.exit.side.opposite();
    let entrance = Door::new(entrance_side, state.exit.pos);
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
    let mut next_wiz = Actor::wizard(new_wiz_pos, prev_wiz.hp);
    next_wiz.poisoned = prev_wiz.poisoned;
    next_wiz.poison_wand = prev_wiz.poison_wand;
    next_wiz.toxic_counter = prev_wiz.toxic_counter;
    state.actor_len = 0;
    state.push_actor(next_wiz);
    for (animal, pos) in generated.animals {
        state.push_actor(Actor::animal(animal, pos));
    }
    let warped_actor_count = state.warped_actor_len as usize;
    for i in 0..warped_actor_count {
        let mut a = state.warped_actors[i];
        let mut occ = 0u32;
        for existing in state.actors() {
            occ |= 1u32 << existing.pos.index();
        }
        a.pos = nearest_free_tile(&mut state.rng, a.pos, occ);
        state.push_actor(a);
    }
    state.warped_actor_len = 0;

    // Place Key + locked Zone Treasure (from `zone_deck`) + warped_items.
    let locked_kind = pop_zone_treasure(state);
    state.item_len = 0;
    state.push_item(FloorItem {
        kind: Item::Key,
        pos: generated.key,
    });
    state.push_item(FloorItem {
        kind: locked_kind,
        pos: generated.treasure,
    });
    let warped_item_count = state.warped_item_len as usize;
    for i in 0..warped_item_count {
        let mut it = state.warped_items[i];
        let mut occ = 0u32;
        for existing in state.items() {
            occ |= 1u32 << existing.pos.index();
        }
        it.pos = nearest_free_tile(&mut state.rng, it.pos, occ);
        state.push_item(it);
    }
    state.warped_item_len = 0;

    // 2 shimmer draws for the newly spawned Key and locked Treasure.
    let _ = state.rng.next_f32();
    let _ = state.rng.next_f32();

    trace.on_event(TraceEvent::ZoneEntered { zone: next_zone });
}

/// Find the closest unoccupied tile (by Manhattan distance) to `origin`, breaking ties
/// via column-major `MonkeyRng::shuffle` (`[VERIFIED: oracle #053, #054a-d]`).
pub(crate) fn nearest_free_tile(rng: &mut MonkeyRng, origin: Pos, occupied_mask: u32) -> Pos {
    let mut pool = [origin; TILE_COUNT];
    for dist in 0..=8u8 {
        let mut len = 0usize;
        for x in 0..5u8 {
            for y in 0..5u8 {
                let p = Pos::new(x, y);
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

#[allow(clippy::too_many_lines)]
pub(crate) fn step_cast<T: Trace>(state: &mut GameState, wand_idx: u8, dir: Dir, trace: &mut T) -> bool {
    let wi = wand_idx as usize;
    if wi >= 6 || state.wands[wi].charges == 0 {
        return false;
    }
    let wiz_pos = state.wizard().pos;
    if !is_legal_cast_dir(state, wiz_pos, dir) {
        return false;
    }

    // Casting any wand clears Left Root (`19`) and spends 1 charge.
    state.actors[0].rooted_wand = -1;
    state.wands[wi].charges -= 1;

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
        dir,
        beam_len: beam.tiles().len() as u8,
    });

    // Reveal geometry modifiers that actually activated during beam propagation.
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
        .any(|&p| state.actor_at(p).is_some_and(|i| i > 0));
    let initial_end_occupied = beam
        .end_tile()
        .is_some_and(|end| state.actor_at(end).is_some());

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
        initial_end_occupied,
        skip_mask: 0,
        prev_affected_tiles: 0,
        cur_affected_tiles: 0,
    };

    // Snapshot the 5 slots up front (in case `47` Forget modifies the same wand mid-cast).
    let slot_effects = state.wands[wi].slots.map(|s| s.effect);
    let mut prev_triggered = false;

    for (slot_idx, &eff) in slot_effects.iter().enumerate() {
        let was_revealed = state.wands[wi].slots[slot_idx].revealed;
        ctx.cur_affected_tiles = 0;
        let triggered = apply_effect(
            state,
            eff,
            was_revealed,
            prev_triggered,
            &mut ctx,
            trace,
        );
        if triggered {
            state.wands[wi].slots[slot_idx].revealed = true;
            trace.on_event(TraceEvent::EffectTriggered {
                slot: slot_idx as u8,
                effect: eff,
            });
        }
        ctx.prev_affected_tiles = ctx.cur_affected_tiles;
        prev_triggered = triggered;
        auto_unlock_if_treasure_gone(state, trace);
    }

    if ctx.golden == GoldenState::Triggered {
        state.wands[wi].reveal(Effect::Golden);
    }
    // `45` Protect (*Proteger*): arms `protect_wand` (`header_15_19[2]`) and persists across
    // `44` Instant skips until the next `Animal` phase (`[VERIFIED: fan_quirks c11]`).
    if has_protect {
        state.protect_wand = wand_idx as i8;
    }

    auto_unlock_if_treasure_gone(state, trace);
    tick_wizard_toxic(state);

    if state.outcome != Outcome::Playing {
        return true;
    }

    // `44` Instant (*Instante*): skips `Animal` turn phase & action_counter ONLY when at least
    // one `Animal` remains alive on the board (`[VERIFIED: oracle #048, #049]`).
    if has_instant && state.actor_len > 1 {
        state.wands[wi].reveal(Effect::Instant);
        artifact::check_five_gem_offer(state);
        return true;
    }

    run_animal_phase(state, ctx.skip_mask, trace);
    tick_action_counter(state, trace);
    artifact::check_five_gem_offer(state);
    resolve_wizard_sleep(state, trace);
    true
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum GoldenState {
    Inactive,
    Armed,
    Triggered,
}

struct CastCtx {
    wand_idx: u8,
    dir: Dir,
    beam: Beam,
    golden: GoldenState,
    initial_beam_had_animals: bool,
    initial_end_occupied: bool,
    skip_mask: u32,
    prev_affected_tiles: u32,
    cur_affected_tiles: u32,
}

fn hit_animal_from_wand<T: Trace>(
    state: &mut GameState,
    idx: usize,
    dmg: u8,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    ctx.cur_affected_tiles |= 1u32 << state.actors[idx].pos.index();
    let items_before = state.item_len;
    let actors_before = state.actor_len;
    let is_golden = ctx.golden != GoldenState::Inactive;
    let killed = damage_animal(state, idx, dmg, false, is_golden, trace);
    // If Trait `10` (`GhostOnDeath`) spawned a replacement Ghost, skip its turn on the spawn turn
    // and protect it from later slots of the same wand cast (`[VERIFIED: oracle #067]`).
    if killed && state.actor_len >= actors_before {
        let spawned_idx = state.actor_len as usize - 1;
        ctx.skip_mask |= 1u32 << spawned_idx;
    }
    if killed && is_golden && state.item_len > items_before {
        ctx.golden = GoldenState::Triggered;
    }
    killed
}

fn beam_tile_mask(beam: &Beam) -> u32 {
    let mut m = 0u32;
    for &p in beam.tiles() {
        m |= 1u32 << p.index();
    }
    m
}

pub(crate) fn spawn_extra_treasure(state: &mut GameState, pos: Pos) -> bool {
    if state.extra_treasures_spawned >= MAX_EXTRA_TREASURES || state.item_at(pos).is_some() {
        return false;
    }
    let kind = state.pop_extra_treasure();
    let _ = state.rng.next_f32(); // new Item shimmer draw
    state.push_item(FloorItem { kind, pos });
    state.extra_treasures_spawned += 1;
    true
}

#[allow(clippy::too_many_lines)]
fn apply_effect<T: Trace>(
    state: &mut GameState,
    effect: Effect,
    was_revealed: bool,
    prev_triggered: bool,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    match effect {
        Effect::Attack => hit_beam_animals(state, 1, ctx, trace, |_, _| true),
        Effect::Fire => apply_fire_or_debris(state, true, ctx, trace),
        Effect::Debris => apply_fire_or_debris(state, false, ctx, trace),
        Effect::Explosion => apply_explosion(state, ctx, trace),
        Effect::Password => {
            if !was_revealed {
                return false;
            }
            hit_beam_animals(state, 2, ctx, trace, |_, a| a.is_foe())
        }
        Effect::ShrimpCocktail => apply_shrimp_cocktail(state, ctx, trace),
        Effect::Mask => apply_mask(state, ctx),
        Effect::LizardDeath => {
            hit_beam_animals(state, u8::MAX, ctx, trace, |_, a| a.kind == ActorKind::Animal(Animal::Lizard))
        }
        Effect::FrogDeath => {
            hit_beam_animals(state, u8::MAX, ctx, trace, |_, a| a.kind == ActorKind::Animal(Animal::Frog))
        }
        Effect::RoosterDeath => {
            hit_beam_animals(state, u8::MAX, ctx, trace, |_, a| a.kind == ActorKind::Animal(Animal::Rooster))
        }
        Effect::FinishOff => {
            hit_beam_animals(state, u8::MAX, ctx, trace, |_, a| a.hp < a.kind.max_hp())
        }
        Effect::Goliath => {
            let wiz_hp = state.actors[0].hp;
            hit_beam_animals(state, u8::MAX, ctx, trace, move |_, a| a.hp > wiz_hp)
        }
        Effect::OddAndEven => apply_odd_and_even(state, ctx, trace),
        Effect::ExactTarget => apply_exact_target(state, ctx, trace),
        Effect::Blood => apply_blood(state, ctx, trace),
        Effect::NewShrimp => apply_new_shrimp(state, ctx),
        Effect::EarthHeal => {
            if ctx.beam.hit_outer(Dir::South) && state.actors[0].hp < WIZARD_MAX_HP {
                state.heal_wizard(1);
                true
            } else {
                false
            }
        }
        Effect::StrongRightArm => {
            if ctx.beam.hit_outer(Dir::East) {
                state.strong_right_arm_wand = ctx.wand_idx as i8;
                true
            } else {
                false
            }
        }
        Effect::Energy => apply_energy(state, ctx),
        Effect::LeftRoot => {
            // Only roots when at least one active Wand still has a Charge (`[VERIFIED: oracle #055]`).
            if ctx.beam.hit_outer(Dir::West) && state.wands[..5].iter().any(|w| w.charges > 0) {
                state.actors[0].rooted_wand = ctx.wand_idx as i8;
                true
            } else {
                false
            }
        }
        Effect::Teleport => apply_teleport(state, ctx, trace),
        Effect::TeleportOther => apply_teleport_other(state, ctx),
        Effect::Sleep => apply_sleep(state, ctx),
        Effect::Polymorph => apply_polymorph(state, ctx, trace),
        Effect::Duplicate => apply_duplicate(state, ctx),
        Effect::Toxic => apply_toxic(state, ctx),
        Effect::TimeWarp => apply_time_warp(state, ctx),
        Effect::TheMirror => apply_mirror(state, ctx, trace),
        Effect::Additional => apply_additional(state, prev_triggered, ctx, trace),
        Effect::Build => apply_build(state, ctx),
        Effect::Demolition => apply_demolition(state, ctx),
        Effect::TheExit => apply_the_exit(state, ctx),
        Effect::Thorns => apply_thorns(state, ctx),
        Effect::Collection => apply_collection(state, ctx, trace),
        Effect::LostTreasure => {
            if !ctx.initial_beam_had_animals
                && let Some(end) = ctx.beam.end_tile()
            {
                spawn_extra_treasure(state, end)
            } else {
                false
            }
        }
        Effect::HiddenTreasure => apply_hidden_treasure(state, ctx),
        Effect::ThePillar => apply_the_pillar(state, ctx),
        Effect::Identify => {
            let wiz = state.wizard().pos;
            let slot = &mut state.wands[wiz.x as usize].slots[wiz.y as usize];
            if slot.revealed {
                false
            } else {
                slot.revealed = true;
                true
            }
        }
        Effect::Forget => {
            let wiz = state.wizard().pos;
            let (wx, wy) = (wiz.x as usize, wiz.y as usize);
            if !state.wands[wx].slots[wy].revealed {
                return false;
            }
            let cur_slots = state.wands[wx].slots.map(|s| s.effect);
            let next_eff = sample_slot(&mut state.rng, cur_slots, wy, state.has_upgraded_animals);
            state.wands[wx].slots[wy] = WandSlot {
                effect: next_eff,
                revealed: false,
            };
            true
        }
        Effect::ExpensiveKill => apply_expensive_kill(state, ctx, trace),
        Effect::TheEarthquake => apply_earthquake(state, ctx, trace),
        Effect::Drain => apply_drain(state, ctx),
        // Passives & geometry modifiers handled outside slot loop:
        Effect::Savings
        | Effect::Golden
        | Effect::Penetration
        | Effect::Wrap
        | Effect::Reflection
        | Effect::ShortBeam
        | Effect::Instant
        | Effect::Protect => false,
    }
}

fn hit_beam_animals<T: Trace, F: Fn(&GameState, &Actor) -> bool>(
    state: &mut GameState,
    dmg: u8,
    ctx: &mut CastCtx,
    trace: &mut T,
    pred: F,
) -> bool {
    let beam = ctx.beam;
    let mut hit = false;
    for &pos in beam.tiles() {
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
            && pred(state, &state.actors[idx])
        {
            hit = true;
            let _ = hit_animal_from_wand(state, idx, dmg, ctx, trace);
        }
    }
    hit
}

fn apply_fire_or_debris<T: Trace>(
    state: &mut GameState,
    want_open: bool,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    let beam = ctx.beam;
    let bmask = beam_tile_mask(&beam);
    let wiz_pos = state.actors[0].pos;
    let mut hit = false;

    for &pos in beam.tiles() {
        // `O Fogo` (1) radiates only from beam tiles empty of actors (`[VERIFIED: fan_quirks c13c]`).
        if want_open && state.actor_at(pos).is_some() {
            continue;
        }
        for dir in Dir::ALL {
            let is_open = edge_wall(&state.h_walls, &state.v_walls, pos, dir) == WallKind::Open;
            if is_open != want_open {
                continue;
            }
            if let Some(n) = pos.step(dir)
                && n != wiz_pos
                && (bmask & (1u32 << n.index())) == 0
                && let Some(idx) = state.actor_at(n)
                && idx > 0
            {
                hit = true;
                let _ = hit_animal_from_wand(state, idx, 1, ctx, trace);
            }
        }
    }
    hit
}

fn apply_explosion<T: Trace>(state: &mut GameState, ctx: &mut CastCtx, trace: &mut T) -> bool {
    let Some(end) = ctx.beam.end_tile() else {
        return false;
    };
    let mut hit = false;
    // Check Wizard (Chebyshev distance <= 1, ignoring walls).
    let wpos = state.actors[0].pos;
    if wpos.x.abs_diff(end.x) <= 1 && wpos.y.abs_diff(end.y) <= 1 {
        hit = true;
        if state.actors[0].hp > 1 {
            state.actors[0].hp -= 1;
        } else {
            state.actors[0].hp = 0;
            state.outcome = Outcome::Lost;
        }
    }
    let mut i = 1usize;
    while i < state.actor_len as usize {
        let p = state.actors[i].pos;
        if !state.actors[i].entering && p.x.abs_diff(end.x) <= 1 && p.y.abs_diff(end.y) <= 1 {
            hit = true;
            if hit_animal_from_wand(state, i, 1, ctx, trace) {
                continue;
            }
        }
        i += 1;
    }
    hit
}

fn apply_shrimp_cocktail<T: Trace>(
    state: &mut GameState,
    ctx: &mut CastCtx,
    trace: &mut T,
) -> bool {
    let beam = ctx.beam;
    let mut hit = false;
    for &pos in beam.tiles() {
        if state.actors[0].hp >= WIZARD_MAX_HP {
            break;
        }
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
            && state.actors[idx].kind == ActorKind::Animal(Animal::Shrimp)
        {
            hit = true;
            let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
            state.heal_wizard(1);
        }
    }
    hit
}

fn apply_mask(state: &mut GameState, ctx: &CastCtx) -> bool {
    let mut hit = false;
    for &pos in ctx.beam.tiles() {
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
            && (ctx.skip_mask & (1u32 << idx)) == 0
            && state.actors[idx].kind == ActorKind::Animal(Animal::Ghost)
            && !state.actors[idx].friendly
        {
            state.actors[idx].friendly = true;
            hit = true;
        }
    }
    hit
}

fn apply_odd_and_even<T: Trace>(state: &mut GameState, ctx: &mut CastCtx, trace: &mut T) -> bool {
    let beam = ctx.beam;
    let mut seen = 0usize;
    let mut hit = false;
    for &pos in beam.tiles() {
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
        {
            seen += 1;
            if seen.is_multiple_of(2) {
                hit = true;
                let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
            }
        }
    }
    hit
}

fn apply_exact_target<T: Trace>(state: &mut GameState, ctx: &mut CastCtx, trace: &mut T) -> bool {
    let Some(end) = ctx.beam.end_tile() else {
        return false;
    };
    if let Some(idx) = state.actor_at(end)
        && idx > 0
    {
        let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
        true
    } else {
        false
    }
}

fn apply_new_shrimp(state: &mut GameState, ctx: &mut CastCtx) -> bool {
    let Some(end) = ctx.beam.end_tile() else {
        return false;
    };
    if state.actor_at(end).is_some() {
        return false;
    }
    let idx = state.actor_len as usize;
    if state.push_actor(Actor::animal(Animal::Shrimp, end)) {
        ctx.skip_mask |= 1u32 << idx;
        true
    } else {
        false
    }
}

fn apply_energy(state: &mut GameState, ctx: &CastCtx) -> bool {
    if !ctx.beam.hit_outer(Dir::North) {
        return false;
    }
    // Column of the tile where the beam reached y == 0 (top wall).
    // Cannot recharge the wand that was just cast (`col != wand_idx`).
    let target_col = ctx
        .beam
        .tiles()
        .iter()
        .rev()
        .find(|p| p.y == 0)
        .map(|p| p.x as usize);
    if let Some(col) = target_col
        && col < 5
        && col != ctx.wand_idx as usize
    {
        recharge_wand(&mut state.wands[col])
    } else {
        false
    }
}

fn apply_teleport<T: Trace>(state: &mut GameState, ctx: &CastCtx, trace: &mut T) -> bool {
    let Some(end) = ctx.beam.end_tile() else {
        return false;
    };
    if ctx.initial_end_occupied || state.actor_at(end).is_some() {
        return false;
    }
    let from = state.actors[0].pos;
    state.actors[0].pos = end;
    trace.on_event(TraceEvent::WizardMoved { from, to: end });
    let _ = collect_item_at(state, end, false, trace);
    apply_wizard_thorns(state, end);
    true
}

/// `21` *Teleporte Outro*: row-major pool excluding beam tiles, `Wizard` + orthogonal
/// neighbors of `Wizard`, and existing animals (for animals) / items (for items),
/// verified 4/4 bit-for-bit (`[VERIFIED: oracle #051, #052]`).
fn apply_teleport_other(state: &mut GameState, ctx: &CastCtx) -> bool {
    let wiz = state.actors[0].pos;
    let mut forbidden_base = beam_tile_mask(&ctx.beam) | (1u32 << wiz.index());
    for dir in Dir::ALL {
        if let Some(n) = wiz.step(dir) {
            forbidden_base |= 1u32 << n.index();
        }
    }

    let mut hit = false;

    // 1. Teleport Animals on beam (in beam order), moving each teleported actor to the end of `actors`
    //    (matching CincoPaus.app's `List.Remove` + `List.AddLast` on teleport).
    let mut anim_pos = [wiz; MAX_ACTORS];
    let mut anim_len = 0usize;
    for &pos in ctx.beam.tiles() {
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
        {
            anim_pos[anim_len] = pos;
            anim_len += 1;
        }
    }
    for &pos in &anim_pos[..anim_len] {
        let Some(idx) = state.actor_at(pos).filter(|&i| i > 0) else {
            continue;
        };
        let occ = forbidden_base | state.animal_mask();
        let mut pool = [wiz; TILE_COUNT];
        let mut len = 0usize;
        for y in 0..5u8 {
            for x in 0..5u8 {
                let p = Pos::new(x, y);
                if (occ & (1u32 << p.index())) == 0 {
                    pool[len] = p;
                    len += 1;
                }
            }
        }
        if len > 0 {
            state.rng.shuffle(&mut pool[..len]);
            let mut moved = state.remove_actor(idx);
            moved.pos = pool[0];
            state.push_actor(moved);
            hit = true;
        }
    }

    // 2. Teleport Items on beam (in beam order).
    let mut item_idxs = [0usize; MAX_ITEMS];
    let mut item_len = 0usize;
    for &pos in ctx.beam.tiles() {
        if let Some(idx) = state.item_at(pos) {
            item_idxs[item_len] = idx;
            item_len += 1;
        }
    }
    for &idx in &item_idxs[..item_len] {
        let mut item_occ = forbidden_base;
        for it in state.items() {
            item_occ |= 1u32 << it.pos.index();
        }
        let mut pool = [wiz; TILE_COUNT];
        let mut len = 0usize;
        for y in 0..5u8 {
            for x in 0..5u8 {
                let p = Pos::new(x, y);
                if (item_occ & (1u32 << p.index())) == 0 {
                    pool[len] = p;
                    len += 1;
                }
            }
        }
        if len > 0 {
            state.rng.shuffle(&mut pool[..len]);
            state.items[idx].pos = pool[0];
            hit = true;
        }
    }
    hit
}

fn apply_sleep(state: &mut GameState, ctx: &mut CastCtx) -> bool {
    let beam = ctx.beam;
    let mut hit = false;
    for &pos in beam.tiles() {
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
        {
            state.actors[idx].asleep = true;
            ctx.skip_mask |= 1u32 << idx;
            ctx.cur_affected_tiles |= 1u32 << pos.index();
            hit = true;
        }
    }
    hit
}

/// `23` *Polimorfo*: verified 8/8 bit-for-bit (`[VERIFIED: oracle #047, #050b, #051, #052]`).
fn apply_polymorph<T: Trace>(state: &mut GameState, ctx: &mut CastCtx, trace: &mut T) -> bool {
    let mut hit = false;
    let mut dying = [Pos::new(0, 0); MAX_ACTORS];
    let mut dying_len = 0usize;

    // 1. Polymorph Animals on beam, preserving damage taken (`new_hp = new_max - dmg`).
    for &pos in ctx.beam.tiles() {
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
            && let ActorKind::Animal(old_kind) = state.actors[idx].kind
        {
            let dmg_taken = old_kind.max_hp().saturating_sub(state.actors[idx].hp);
            let new_kind = loop {
                let k = Animal::from_u8(state.rng.next_index(5) as u8).unwrap_or(Animal::Shrimp);
                if k != old_kind {
                    break k;
                }
            };
            state.actors[idx].kind = ActorKind::Animal(new_kind);
            if new_kind.max_hp() <= dmg_taken {
                dying[dying_len] = pos;
                dying_len += 1;
            } else {
                state.actors[idx].hp = new_kind.max_hp() - dmg_taken;
            }
            hit = true;
        }
    }

    // 2. Polymorph Items on beam into `{0..=4} \ {old_kind}` (CAN roll `Key = 0`!
    // `[VERIFIED: effects eff_o71_23_poly_gem_roll0]`).
    for &pos in ctx.beam.tiles() {
        if let Some(idx) = state.item_at(pos) {
            let old = state.items[idx].kind as usize;
            let new_id = loop {
                let k = state.rng.next_index(5);
                if k != old {
                    break k as u8;
                }
            };
            state.items[idx].kind = Item::from_u8(new_id).unwrap_or(Item::Chest);
            hit = true;
        }
    }

    // 3. Process deaths from Polymorph after Item rolls (exact RNG draw order verified on `eff_o47_23`).
    for &pos in &dying[..dying_len] {
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
        {
            let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
        }
    }
    hit
}

/// `24` *Duplicar*: uses per-step local beam direction (post-`Reflection`) and enforces the
/// 10-`Treasure`-per-`Zone` cap for `Item`s (`[VERIFIED: oracle #047, #051, #052, fan_quirks c1_cap10_duplicate, c13d]`).
fn apply_duplicate(state: &mut GameState, ctx: &mut CastCtx) -> bool {
    let mut hit = false;
    // Perpendicular candidates in `[+90° CW, -90° CCW]` (`[(d+1)%4, (d+3)%4]`) order.
    let perp_for = |d: Dir| match d {
        Dir::West => [Dir::North, Dir::South],
        Dir::North => [Dir::East, Dir::West],
        Dir::East => [Dir::South, Dir::North],
        Dir::South => [Dir::West, Dir::East],
    };

    // 1. Duplicate Animals on beam.
    let mut a_steps = [(Pos::new(0, 0), ctx.dir); MAX_ACTORS];
    let mut a_len = 0usize;
    for (&pos, &step_dir) in ctx.beam.tiles().iter().zip(ctx.beam.dirs()) {
        if state.actor_at(pos).is_some_and(|i| i > 0) {
            a_steps[a_len] = (pos, step_dir);
            a_len += 1;
        }
    }
    for &(pos, step_dir) in &a_steps[..a_len] {
        let Some(idx) = state.actor_at(pos) else {
            continue;
        };
        let mut cands = [pos; 2];
        let mut clen = 0usize;
        for d in perp_for(step_dir) {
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
            copy.pos = dest;
            let new_idx = state.actor_len as usize;
            if state.push_actor(copy) {
                ctx.skip_mask |= 1u32 << new_idx;
                hit = true;
            }
        }
    }

    // 2. Duplicate Items on beam (capped at MAX_EXTRA_TREASURES per Zone).
    let mut i_steps = [(Pos::new(0, 0), ctx.dir); MAX_ITEMS];
    let mut i_len = 0usize;
    for (&pos, &step_dir) in ctx.beam.tiles().iter().zip(ctx.beam.dirs()) {
        if state.item_at(pos).is_some() {
            i_steps[i_len] = (pos, step_dir);
            i_len += 1;
        }
    }
    for &(pos, step_dir) in &i_steps[..i_len] {
        if state.extra_treasures_spawned >= MAX_EXTRA_TREASURES {
            break;
        }
        let Some(idx) = state.item_at(pos) else {
            continue;
        };
        let kind = state.items[idx].kind;
        let mut cands = [pos; 2];
        let mut clen = 0usize;
        for d in perp_for(step_dir) {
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
            if state.push_item(FloorItem { kind, pos: dest }) {
                state.extra_treasures_spawned += 1;
                hit = true;
            }
        }
    }
    hit
}

/// `25` *Esgotar* / Drain: strips all active `Streak` upgrades from upgraded `Animal`s
/// on the `Beam` (`extra[4] = 1`, `[VERIFIED: oracle #059]`).
fn apply_drain(state: &mut GameState, ctx: &CastCtx) -> bool {
    let mut hit = false;
    for &pos in ctx.beam.tiles() {
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
            && state.actor_has_any_upgrade(&state.actors[idx])
        {
            state.actors[idx].drained = true;
            hit = true;
        }
    }
    hit
}

fn apply_toxic(state: &mut GameState, ctx: &CastCtx) -> bool {
    let mut hit = false;
    for &pos in ctx.beam.tiles() {
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
        {
            state.actors[idx].poisoned = true;
            state.actors[idx].poison_wand = ctx.wand_idx as i8;
            state.actors[idx].toxic_counter = 0;
            hit = true;
        }
    }
    hit
}

fn apply_time_warp(state: &mut GameState, ctx: &CastCtx) -> bool {
    let mut hit = false;
    for &pos in ctx.beam.tiles() {
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
        {
            let a = state.remove_actor(idx);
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
    }
    hit
}

/// `28` *O Espelho*: verified 2/2 bit-for-bit (`[VERIFIED: oracle #051]`).
fn apply_mirror<T: Trace>(state: &mut GameState, ctx: &mut CastCtx, trace: &mut T) -> bool {
    let beam = ctx.beam;
    let mut hit = false;
    for &pos in beam.tiles() {
        let Some(src_idx) = state.actor_at(pos) else {
            continue;
        };
        if src_idx == 0 {
            continue;
        }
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
            if j != src_idx && !actor.entering && actor.is_foe() && actor.kind == kind {
                cands[clen] = j;
                clen += 1;
            }
        }
        if clen > 0 {
            state.rng.shuffle(&mut cands[..clen]);
            let target = cands[0];
            let _ = hit_animal_from_wand(state, target, u8::MAX, ctx, trace);
            hit = true;
        }
    }
    hit
}

/// `29` *Adicional*: verified 2/2 bit-for-bit (`[VERIFIED: oracle #048, #051]`).
fn apply_additional<T: Trace>(
    state: &mut GameState,
    prev_triggered: bool,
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
            && actor.is_foe()
            && (ctx.prev_affected_tiles & (1u32 << actor.pos.index())) == 0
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

fn set_edge_wall(h_walls: &mut [WallKind; 30], v_walls: &mut [WallKind; 30], pos: Pos, dir: Dir, kind: WallKind) {
    let (x, y) = (pos.x as usize, pos.y as usize);
    match dir {
        Dir::West => v_walls[x * BOARD_SIZE + y] = kind,
        Dir::East => v_walls[(x + 1) * BOARD_SIZE + y] = kind,
        Dir::North => h_walls[x * (BOARD_SIZE + 1) + y] = kind,
        Dir::South => h_walls[x * (BOARD_SIZE + 1) + (y + 1)] = kind,
    }
}

/// `30` *Construir*: places a `Wall` in front of the `Wizard` iff doing so does not
/// disconnect any currently reachable tile (`WallKind::Lock` stays impassable,
/// `[VERIFIED: oracle #048, #055b]`).
fn apply_build(state: &mut GameState, ctx: &CastCtx) -> bool {
    let wiz = state.actors[0].pos;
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

fn apply_demolition(state: &mut GameState, ctx: &CastCtx) -> bool {
    let mut hit = false;
    let tiles = ctx.beam.tiles();
    let dirs = ctx.beam.dirs();
    // 1. Break all inner Walls pierced along the beam (`40` Penetration + `31` Demolition,
    // `[VERIFIED: fan_quirks c12a, c12c]`).
    for i in 0..tiles.len() {
        if ctx.beam.pierced_after(i)
            && edge_wall(&state.h_walls, &state.v_walls, tiles[i], dirs[i]) == WallKind::Wall
        {
            set_edge_wall(
                &mut state.h_walls,
                &mut state.v_walls,
                tiles[i],
                dirs[i],
                WallKind::Open,
            );
            hit = true;
        }
    }
    // 2. Break blocking inner Wall at beam end (never outer walls or Locks).
    if let Some(end) = ctx.beam.end_tile() {
        let dir = ctx.beam.end_dir;
        if end.step(dir).is_some()
            && edge_wall(&state.h_walls, &state.v_walls, end, dir) == WallKind::Wall
        {
            set_edge_wall(&mut state.h_walls, &mut state.v_walls, end, dir, WallKind::Open);
            hit = true;
        }
    }
    hit
}

fn apply_the_exit(state: &mut GameState, ctx: &CastCtx) -> bool {
    let Some(side) = ctx.beam.end_outer else {
        return false;
    };
    let Some(end) = ctx.beam.end_tile() else {
        return false;
    };
    let slot = match side {
        Dir::West | Dir::East => end.y,
        Dir::North | Dir::South => end.x,
    };
    let new_exit = Door::new(side, slot);
    if new_exit == state.exit {
        return false;
    }
    state.exit = new_exit;
    true
}

fn apply_thorns(state: &mut GameState, ctx: &CastCtx) -> bool {
    let mut hit = false;
    for &pos in ctx.beam.tiles() {
        let all_open = Dir::ALL
            .iter()
            .all(|&d| edge_wall(&state.h_walls, &state.v_walls, pos, d) == WallKind::Open);
        if all_open
            && !state.tiles[pos.index()].has_thorns()
            && state.actor_at(pos).is_none()
        {
            state.tiles[pos.index()].thorns_wand = ctx.wand_idx as i8;
            hit = true;
        }
    }
    hit
}

fn apply_collection<T: Trace>(state: &mut GameState, ctx: &CastCtx, trace: &mut T) -> bool {
    let mut hit = false;
    for &pos in ctx.beam.tiles() {
        if collect_item_at(state, pos, false, trace).is_some() {
            hit = true;
        }
    }
    hit
}

fn apply_hidden_treasure(state: &mut GameState, ctx: &CastCtx) -> bool {
    let mut hit = false;
    for &pos in ctx.beam.tiles() {
        let walls = Dir::ALL
            .iter()
            .filter(|&&d| edge_wall(&state.h_walls, &state.v_walls, pos, d) != WallKind::Open)
            .count();
        if walls == 3 && spawn_extra_treasure(state, pos) {
            hit = true;
        }
    }
    hit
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
    pos: Pos,
    dir: Dir,
) -> bool {
    if pos.step(dir).is_none() || edge_wall(h_walls, v_walls, pos, dir) != WallKind::Wall {
        return false;
    }
    let (x, y) = (pos.x as usize, pos.y as usize);
    let ((vx1, vy1), (vx2, vy2)) = match dir {
        Dir::West => ((x, y), (x, y + 1)),
        Dir::East => ((x + 1, y), (x + 1, y + 1)),
        Dir::North => ((x, y), (x + 1, y)),
        Dir::South => ((x, y + 1), (x + 1, y + 1)),
    };
    vertex_wall_degree(h_walls, v_walls, vx1, vy1) == 1
        && vertex_wall_degree(h_walls, v_walls, vx2, vy2) == 1
}

fn apply_the_pillar(state: &mut GameState, ctx: &CastCtx) -> bool {
    let mut hit = false;
    let tiles = ctx.beam.tiles();
    let dirs = ctx.beam.dirs();
    // 1. Trigger behind any isolated inner Wall pierced along the beam (`40` Penetration + `38` ThePillar,
    // `[VERIFIED: fan_quirks c12b]`).
    for i in 0..tiles.len() {
        if ctx.beam.pierced_after(i)
            && is_isolated_wall(&state.h_walls, &state.v_walls, tiles[i], dirs[i])
            && let Some(behind) = tiles[i].step(dirs[i])
            && spawn_extra_treasure(state, behind)
        {
            hit = true;
        }
    }
    // 2. Trigger behind blocking isolated inner Wall at beam end.
    if let Some(end) = ctx.beam.end_tile() {
        let dir = ctx.beam.end_dir;
        if let Some(behind) = end.step(dir)
            && is_isolated_wall(&state.h_walls, &state.v_walls, end, dir)
            && spawn_extra_treasure(state, behind)
        {
            hit = true;
        }
    }
    hit
}

fn apply_expensive_kill<T: Trace>(state: &mut GameState, ctx: &mut CastCtx, trace: &mut T) -> bool {
    let beam = ctx.beam;
    let mut hit = false;
    for &pos in beam.tiles() {
        if state.gems == 0 {
            break;
        }
        if let Some(idx) = state.actor_at(pos)
            && idx > 0
            && state.actors[idx].is_foe()
            && state.actors[idx].hp > 1
        {
            state.gems -= 1;
            hit = true;
            let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
        }
    }
    hit
}

fn apply_blood<T: Trace>(state: &mut GameState, ctx: &mut CastCtx, trace: &mut T) -> bool {
    let beam = ctx.beam;
    let mut hit = false;
    for &pos in beam.tiles() {
        if state.tiles[pos.index()].blood > 0
            && let Some(idx) = state.actor_at(pos)
            && idx > 0
        {
            // `14` *Sangue* converts the triggering bloodstain to sprite `1` (`[VERIFIED: oracle #046, #053]`).
            state.tiles[pos.index()].blood = 1;
            hit = true;
            let _ = hit_animal_from_wand(state, idx, u8::MAX, ctx, trace);
        }
    }
    hit
}

fn apply_earthquake<T: Trace>(state: &mut GameState, ctx: &mut CastCtx, trace: &mut T) -> bool {
    let center = Pos::new(2, 2);
    if !ctx.beam.tiles().contains(&center) {
        return false;
    }
    let has_target = state.actors[1..state.actor_len as usize]
        .iter()
        .any(|a| !a.entering);
    if !has_target {
        return false;
    }
    // `49` *O Terremoto* consumes 18 fixed shake/effect RNG floats BEFORE damaging animals
    // (`[VERIFIED: oracle #046, #053, m2_oracle_batch b1_friendly_eff49_*]`).
    for _ in 0..18 {
        let _ = state.rng.next_f32();
    }
    let mut i = 1usize;
    while i < state.actor_len as usize {
        if !state.actors[i].entering && hit_animal_from_wand(state, i, 1, ctx, trace) {
            continue;
        }
        i += 1;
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

    let mut actors = [Actor::wizard(wiz_pos, WIZARD_MAX_HP); MAX_ACTORS];
    for (i, (animal, pos)) in generated.animals.into_iter().enumerate() {
        actors[i + 1] = Actor::animal(animal, pos);
    }

    let mut items = [FloorItem {
        kind: Item::Key,
        pos: generated.key,
    }; MAX_ITEMS];
    items[1] = FloorItem {
        kind: locked_kind,
        pos: generated.treasure,
    };

    let mut art_deck = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    rng.shuffle(&mut art_deck);
    let animal_upgrades = artifact::generate_animal_upgrades(&mut rng);

    GameState {
        rng,
        ai_dirs: Dir::ALL,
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
        warped_actors: [Actor::wizard(wiz_pos, WIZARD_MAX_HP); MAX_ACTORS],
        warped_actor_len: 0,
        items,
        item_len: 2,
        warped_items: [FloorItem {
            kind: Item::Key,
            pos: wiz_pos,
        }; MAX_ITEMS],
        warped_item_len: 0,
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
        new_game_with_entrance(seed, Door::new(Dir::West, 0), false)
    }
}

#[cfg(test)]
mod tests {
    use super::{legal_actions_mask, step};
    use crate::beam::edge_wall;
    use crate::effect::is_hard_ban;
    use crate::state::{GameState, MAX_ACTORS, MAX_ITEMS, NoopTrace, WIZARD_MAX_HP};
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
                    state.wizard().pos,
                    edge_wall(&state.h_walls, &state.v_walls, state.wizard().pos, crate::Dir::West),
                    edge_wall(&state.h_walls, &state.v_walls, state.wizard().pos, crate::Dir::East),
                    edge_wall(&state.h_walls, &state.v_walls, state.wizard().pos, crate::Dir::North),
                    edge_wall(&state.h_walls, &state.v_walls, state.wizard().pos, crate::Dir::South),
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
                assert!(step(&mut state, action, &mut NoopTrace));
                total_steps += 1;

                assert!(usize::from(state.actor_len) <= MAX_ACTORS);
                assert!(usize::from(state.item_len) <= MAX_ITEMS);
                assert!(state.wizard().hp <= WIZARD_MAX_HP);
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
