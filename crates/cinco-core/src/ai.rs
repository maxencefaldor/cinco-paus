//! Bit-for-bit faithful, zero-allocation `Animal` AI turn phase for *Cinco Paus* v1.10 (`1.91`).
//!
//! Verified 100.000% bit-for-bit across 150+ traces in `spec/traces/animal_ai.jsonl`,
//! `spec/traces/turn_basics.jsonl`, and `spec/traces/effects.jsonl` (Oracle #043–#052):
//! - Single persistent `ai_dirs: [Direction; 4]` shuffled in-place on every check/pop.
//! - Single `Shuffle(actors)` (including `Wizard` at index `0`) determines iteration order.
//! - Two faction phases over `order`: foe `Animal`s (`friendly == false`) first, then friendly
//!   `Animal`s & `Scarecrow` (`friendly == true`, e.g. *Máscara* `Effect 6`).
//! - Per-actor decision:
//!   1. Adjacent-target check (`1` shuffle): attack (`1` dmg; Ghost takes `+1` shuffle on attack;
//!      attacking a Ghost makes it flee via `1` shuffle and skips its turn; attacking a protected
//!      `Wizard` reflects `1` dmg onto the attacker).
//!   2. BFS avoiding occupied ally tiles (`occ`), deferring encountered `occ` tiles.
//!   3. If BFS fails: check if any open unblocked neighbor exists (`1` shuffle).
//!      - If none, defer this actor to a second retry pass when unacted actors remain.
//!      - If deferred `occ` tiles exist, continue BFS through them; if a path is found whose
//!        first step is free, take it; if blocked by an adjacent ally, take the first open
//!        unblocked neighbor from the freshly shuffled `ai_dirs`.
//!      - Otherwise (walled/locked off), shuffle `ai_dirs` once more and take the first open
//!        unblocked neighbor.

use crate::beam::edge_wall;
use crate::effect::sample_slot;
use crate::state::{
    Actor, ActorKind, GameState, MAX_ACTORS, MAX_EXTRA_TREASURES, Trace, TraceEvent, WandSlot,
};
use crate::{Animal, AnimalUpgrade, Artifact, Direction, Effect, Outcome, Position, TILE_COUNT, WallKind};

const COST_AWAKE: u16 = 25;
const COST_ASLEEP: u16 = 55;
const COST_ADJ_PENALTY: u16 = 100;

/// Splatter blood on `pos`, or on a shuffled col-major tile from the nearest open-BFS ring
/// `d >= 1` containing at least one clean (`blood == 0`) tile (falling back to overwriting
/// `pos` if every reachable tile is already bloody) (`[VERIFIED: oracle #046, #051b, live g000/g003/g006]`).
pub fn splatter_blood(state: &mut GameState, pos: Position) {
    if state.tiles[pos.index()].blood == 0 {
        state.tiles[pos.index()].blood = 1 + state.rng.next_index(8) as u8;
        return;
    }

    let dists = crate::zone::bfs_distances(&state.h_walls, &state.v_walls, pos);
    let mut best_d = u8::MAX;
    for i in 0..TILE_COUNT {
        if dists[i] < best_d && state.tiles[i].blood == 0 {
            best_d = dists[i];
        }
    }
    if best_d == u8::MAX {
        return;
    }

    // Collect all clean tiles at ring `best_d` in col-major `(x, y)` order.
    let mut pool = [pos; TILE_COUNT];
    let mut len = 0usize;
    for x in 0..5u8 {
        for y in 0..5u8 {
            let p = Position::new(x, y);
            if dists[p.index()] == best_d && state.tiles[p.index()].blood == 0 {
                pool[len] = p;
                len += 1;
            }
        }
    }
    state.rng.shuffle(&mut pool[..len]);
    state.tiles[pool[0].index()].blood = 1 + state.rng.next_index(8) as u8;
}

/// Deal `damage` to actor `idx` (`idx > 0`, an `Animal`).
///
/// Handles waking sleeping animals only when `wake_if_asleep` is set (melee / friendly ghost),
/// blood splatter, Rooster `Treasure` drop (and optional `39` *Dourado* drop), and removal.
/// Returns `true` if the `Animal` died.
pub fn damage_animal<T: Trace>(
    state: &mut GameState,
    idx: usize,
    damage: u8,
    wake_if_asleep: bool,
    golden: bool,
    trace: &mut T,
) -> bool {
    damage_animal_tracked(state, idx, damage, wake_if_asleep, golden, None, trace)
}

/// Deal `damage` to actor `idx` during a player action, shifting `skip_mask` on removal and
/// adding any `GhostOnDeath (10)` replacement Ghost to `skip_mask` so it skips its spawn turn
/// (`[VERIFIED: oracle #067, fac_10, w2_art_15, w2_art_16]`).
#[allow(clippy::too_many_arguments)]
pub(crate) fn damage_animal_skipping_spawn<T: Trace>(
    state: &mut GameState,
    idx: usize,
    damage: u8,
    wake_if_asleep: bool,
    golden: bool,
    skip_mask: &mut u32,
    just_slept_mask: &mut u32,
    trace: &mut T,
) -> bool {
    let actors_before = state.actor_len;
    let killed = damage_animal(state, idx, damage, wake_if_asleep, golden, trace);
    if killed {
        shift_mask_remove(skip_mask, idx);
        shift_mask_remove(just_slept_mask, idx);
        if state.actor_len >= actors_before {
            let spawned_idx = state.actor_len as usize - 1;
            *skip_mask |= 1u32 << spawned_idx;
        }
    }
    killed
}

#[inline]
fn shift_mask_remove(mask: &mut u32, idx: usize) {
    let low = *mask & ((1u32 << idx) - 1);
    let high = (*mask >> (idx + 1)) << idx;
    *mask = low | high;
}

/// Finalize the death of actor `idx` (already at `health == 0` or receiving fatal `damage`),
/// invoking `on_scarecrow_blast(state, pos)` when a `Scarecrow` with Upgrade `45` dies.
/// Callers with a breadth-first death queue pass a queueing callback so blast deaths resolve
/// in FIFO wave order (`[VERIFIED: w2_beam_40, w2_stk_19]`).
#[allow(clippy::too_many_arguments)]
pub(crate) fn finalize_death_with_blast<T: Trace, F: FnMut(&mut GameState, Position)>(
    state: &mut GameState,
    idx: usize,
    damage: u8,
    wake_if_asleep: bool,
    golden: bool,
    mut id_of_slot: Option<&mut [usize; MAX_ACTORS]>,
    mut on_scarecrow_blast: F,
    trace: &mut T,
) -> bool {
    debug_assert!(idx > 0 && idx < state.actor_len as usize);
    let pos = state.actors[idx].position;
    let dying_actor = state.actors[idx];
    let is_rooster = dying_actor.kind == ActorKind::Animal(Animal::Rooster);
    let is_scarecrow = dying_actor.kind == ActorKind::Scarecrow;
    let spawn_ghost = state.actor_has_trait(&dying_actor, AnimalUpgrade::GhostOnDeath);

    if wake_if_asleep && state.actors[idx].asleep {
        state.actors[idx].asleep = false;
    }

    if state.actors[idx].health > damage {
        state.actors[idx].health -= damage;
        trace.on_event(TraceEvent::AnimalDamaged {
            position: pos,
            damage,
            killed: false,
        });
        return false;
    }

    state.actors[idx].health = 0;
    trace.on_event(TraceEvent::AnimalDamaged {
        position: pos,
        damage,
        killed: true,
    });
    let prev_len = state.actor_len as usize;
    state.remove_actor(idx);
    if let Some(ids) = id_of_slot.as_deref_mut() {
        for i in idx..prev_len - 1 {
            ids[i] = ids[i + 1];
        }
    }

    let drops_treasure = is_rooster || golden;
    let dropped_kind = if drops_treasure
        && state.extra_treasures_spawned < MAX_EXTRA_TREASURES
        && state.item_at(pos).is_none()
    {
        Some(state.pop_extra_treasure())
    } else {
        None
    };

    splatter_blood(state, pos);

    if let Some(kind) = dropped_kind {
        // Creating a new floor Item consumes 1 shimmer Rnd() draw (`[VERIFIED: oracle #043b, #048]`).
        let _ = state.rng.next_f32();
        state.push_item(crate::state::FloorItem { kind, position: pos });
        state.extra_treasures_spawned += 1;
    }

    // Milestone-2 Trait `10` (*Fantasma quando morre*): spawns a Ghost preserving alignment
    // (`friendly = dying_actor.friendly`, `[VERIFIED: oracle #064, fac_09, fac_10]`).
    if spawn_ghost && state.actor_at(pos).is_none() {
        let new_idx = state.actor_len as usize;
        let mut ghost = Actor::animal(Animal::Ghost, pos);
        ghost.friendly = dying_actor.friendly;
        if state.push_actor(ghost)
            && let Some(ids) = id_of_slot
        {
            ids[new_idx] = usize::MAX;
        }
    }

    // Milestone-2 Scarecrow Upgrade `45` (*Explosão*): 3×3 Moore blast identical to `Effect::Explosion`.
    if is_scarecrow
        && state
            .artifacts
            .find_owned(Artifact::Scarecrow)
            .is_some_and(|s| state.artifacts.slot_has_upgrade(s, 45))
    {
        on_scarecrow_blast(state, pos);
    }
    true
}

fn damage_animal_tracked<T: Trace>(
    state: &mut GameState,
    idx: usize,
    damage: u8,
    wake_if_asleep: bool,
    golden: bool,
    mut id_of_slot: Option<&mut [usize; MAX_ACTORS]>,
    trace: &mut T,
) -> bool {
    let mut blast_pos: Option<Position> = None;
    let killed = finalize_death_with_blast(
        state,
        idx,
        damage,
        wake_if_asleep,
        golden,
        id_of_slot.as_deref_mut(),
        |_, pos| blast_pos = Some(pos),
        trace,
    );
    if let Some(pos) = blast_pos {
        explode_scarecrow_immediate(state, pos, id_of_slot, trace);
    }
    killed
}

/// Apply `Scarecrow` Upgrade `45` (*Explosão*) 3×3 Moore blast: damages `Wizard`, clears `Thorns`,
/// and invokes `on_victim(state, victim_idx)` on every living non-Wizard actor in reverse
/// column-major order (`[VERIFIED: d_art5_upg45_explosion, rt_cast_30, rt_art_16, w2_beam_40, w2_stk_19]`).
pub(crate) fn for_each_scarecrow_blast_victim<F: FnMut(&mut GameState, usize)>(
    state: &mut GameState,
    pos: Position,
    mut on_victim: F,
) {
    let wpos = state.actors[0].position;
    if wpos.x.abs_diff(pos.x) <= 1 && wpos.y.abs_diff(pos.y) <= 1 {
        if state.actors[0].health > 1 {
            state.actors[0].health -= 1;
        } else {
            state.actors[0].health = 0;
            state.outcome = Outcome::Lost;
        }
    }
    for dx in [1i8, 0, -1] {
        let nx = pos.x as i8 + dx;
        if !(0..5).contains(&nx) {
            continue;
        }
        for dy in [1i8, 0, -1] {
            let ny = pos.y as i8 + dy;
            if !(0..5).contains(&ny) {
                continue;
            }
            let p = Position::new(nx as u8, ny as u8);
            if state.tiles[p.index()].has_thorns() {
                state.tiles[p.index()].thorns_wand = -1;
            }
            if let Some(i) = (1..state.actor_len as usize).find(|&j| {
                !state.actors[j].entering && state.actors[j].health > 0 && state.actors[j].position == p
            }) {
                on_victim(state, i);
            }
        }
    }
}

fn explode_scarecrow_immediate<T: Trace>(
    state: &mut GameState,
    pos: Position,
    mut id_of_slot: Option<&mut [usize; MAX_ACTORS]>,
    trace: &mut T,
) {
    for_each_scarecrow_blast_victim(state, pos, |state, victim_idx| {
        let _ = damage_animal_tracked(
            state,
            victim_idx,
            1,
            false,
            false,
            id_of_slot.as_deref_mut(),
            trace,
        );
    });
}

/// Apply floor `Thorns` at `pos` to non-Wizard actor `idx` (clearing `Thorns` and triggering
/// `Effect::Golden` on the source `Wand` if fatal). Returns `true` if the actor died.
pub(crate) fn apply_animal_thorns<T: Trace>(
    state: &mut GameState,
    idx: usize,
    pos: Position,
    trace: &mut T,
) -> bool {
    apply_animal_thorns_tracked(state, idx, pos, None, trace)
}

/// Apply floor `Thorns` during a player action, shifting `skip_mask`/`just_slept_mask` on death
/// and adding any `GhostOnDeath` replacement Ghost to `skip_mask` (`[VERIFIED: w2_art_15, ec_07]`).
pub(crate) fn apply_animal_thorns_skipping_spawn<T: Trace>(
    state: &mut GameState,
    idx: usize,
    pos: Position,
    skip_mask: &mut u32,
    just_slept_mask: &mut u32,
    trace: &mut T,
) -> bool {
    let actors_before = state.actor_len;
    let killed = apply_animal_thorns(state, idx, pos, trace);
    if killed {
        shift_mask_remove(skip_mask, idx);
        shift_mask_remove(just_slept_mask, idx);
        if state.actor_len >= actors_before {
            let spawned_idx = state.actor_len as usize - 1;
            *skip_mask |= 1u32 << spawned_idx;
        }
    }
    killed
}

fn apply_animal_thorns_tracked<T: Trace>(
    state: &mut GameState,
    idx: usize,
    pos: Position,
    id_of_slot: Option<&mut [usize; MAX_ACTORS]>,
    trace: &mut T,
) -> bool {
    if !state.tiles[pos.index()].has_thorns() {
        return false;
    }
    let thorns_wand = state.tiles[pos.index()].thorns_wand;
    state.tiles[pos.index()].thorns_wand = -1;
    let wi = usize::try_from(thorns_wand).ok().filter(|&w| w < 6);
    let has_golden = wi.is_some_and(|w| state.wands[w].has_effect(Effect::Golden));
    let items_before = state.item_len;
    let killed = damage_animal_tracked(state, idx, 1, false, has_golden, id_of_slot, trace);
    if killed
        && has_golden
        && state.item_len > items_before
        && let Some(w) = wi
    {
        state.wands[w].reveal(Effect::Golden);
    }
    killed
}

/// Deal delayed wand-sourced damage (`Thorns` or `Toxic`), triggering & revealing
/// `Effect::Golden` (`39`) on `wands[source_wand]` if the `Animal` dies and spawns a `Treasure`
/// (`[VERIFIED: fan_quirks c10a, c10b]`).
fn damage_animal_from_wand_source<T: Trace>(
    state: &mut GameState,
    idx: usize,
    damage: u8,
    source_wand: i8,
    id_of_slot: &mut [usize; MAX_ACTORS],
    trace: &mut T,
) -> bool {
    let wi = usize::try_from(source_wand).ok().filter(|&w| w < 6);
    let has_golden = wi.is_some_and(|w| state.wands[w].has_effect(Effect::Golden));
    let items_before = state.item_len;
    let killed = damage_animal_tracked(state, idx, damage, false, has_golden, Some(id_of_slot), trace);
    if killed
        && has_golden
        && state.item_len > items_before
        && let Some(w) = wi
    {
        state.wands[w].reveal(Effect::Golden);
    }
    killed
}

/// Attempt to make a `Ghost` at `ghost_idx` flee away from `attacker_pos`.
///
/// Consumes `1` `ai_dirs` shuffle. If an open, in-bounds, unoccupied tile exists
/// (`!= attacker_pos`), moves the Ghost there and returns `true`; otherwise the
/// Ghost is cornered and returns `false` (`[VERIFIED: oracle #044, #050]`).
pub fn try_ghost_flee(state: &mut GameState, ghost_idx: usize, attacker_pos: Position) -> bool {
    let gpos = state.actors[ghost_idx].position;
    let phases = state.actor_has_trait(&state.actors[ghost_idx], AnimalUpgrade::PhaseWalls);
    let occ_mask = all_actor_mask(state) & !(1u32 << gpos.index());
    state.rng.shuffle(&mut state.ai_dirs);
    for dir in state.ai_dirs {
        if can_step_edge(state, phases, gpos, dir)
            && let Some(next) = gpos.step(dir)
            && next != attacker_pos
            && (occ_mask & (1u32 << next.index())) == 0
        {
            state.actors[ghost_idx].position = next;
            return true;
        }
    }
    false
}

#[inline]
fn all_actor_mask(state: &GameState) -> u32 {
    let mut m = 0u32;
    for a in state.actors() {
        if !a.entering {
            m |= 1u32 << a.position.index();
        }
    }
    m
}

/// True if on-board actor `idx` belongs to the opposing faction of `friendly` (including `hp == 0`
/// corpses awaiting wave-flush removal, matching Monkey X's grid occupancy check,
/// `[VERIFIED: w2_stk_17, w2_beam_32]`).
#[inline]
fn is_opposing_actor(state: &GameState, friendly: bool, idx: usize) -> bool {
    let actor = state.actors[idx];
    if actor.entering {
        return false;
    }
    if friendly {
        idx > 0 && !actor.friendly
    } else {
        idx == 0 || actor.friendly
    }
}

/// Find the living target index (if any) at `pos` for an actor of faction `friendly`.
fn target_at(state: &GameState, friendly: bool, pos: Position) -> Option<usize> {
    for (i, a) in state.actors().iter().enumerate() {
        if a.entering || a.health == 0 || a.position != pos {
            continue;
        }
        if is_opposing_actor(state, friendly, i) {
            return Some(i);
        }
    }
    None
}

/// Compute target bitmask and non-target obstacle bitmask for actor `idx`.
///
/// Opposing-faction corpses (`health == 0` before wave flush) stay in `target_mask` so BFS at
/// `d > 0` still recognizes them as opposing targets without treating them as friendly obstacles
/// (`[VERIFIED: w2_stk_17, w2_beam_32]`).
fn faction_masks(state: &GameState, idx: usize) -> (u32, u32) {
    let friendly = state.actors[idx].friendly;
    let mut target_mask = 0u32;
    let mut occ_mask = 0u32;
    for (j, b) in state.actors().iter().enumerate() {
        if j == idx || b.entering {
            continue;
        }
        let bit = 1u32 << b.position.index();
        if is_opposing_actor(state, friendly, j) {
            target_mask |= bit;
        } else {
            occ_mask |= bit;
        }
    }
    (target_mask, occ_mask)
}

/// Result of attempting one actor's turn.
enum ActResult {
    /// Actor completed its turn (attacked, moved, slept, or died).
    Done,
    /// Actor had 0 open unblocked neighbors and may retry if other actors haven't acted yet.
    Trapped,
}

/// Edge passability for movement (Trait `11` *Pode passar pelas paredes* walks through
/// inner `Wall` AND `Lock` edges; melee attacks onto a `target` tile still require `Open`,
/// `[VERIFIED: z4_ai_15, z4_ai_16, fac_14]`).
#[inline]
fn can_step_edge(state: &GameState, phases: bool, pos: Position, dir: Direction) -> bool {
    if pos.step(dir).is_none() {
        return false;
    }
    phases || edge_wall(&state.h_walls, &state.v_walls, pos, dir) == WallKind::Open
}

/// Trace a straight cardinal `Beam` fired by an `Animal` from `origin` in `dir`.
///
/// Even with `pierce_walls` (Trait `14`), the immediate edge leaving `origin` must be `Open`
/// (walls further down the beam are pierced, `[VERIFIED: m2_oracle_batch a3a, stk_08]`).
fn trace_animal_beam(
    state: &GameState,
    origin: Position,
    dir: Direction,
    pierce_walls: bool,
) -> ([Position; 5], usize) {
    let stop_mask = state.beam_stop_mask();
    let mut cur = origin;
    let mut tiles = [origin; 5];
    let mut len = 0usize;
    while let Some(next) = cur.step(dir) {
        if (len == 0 || !pierce_walls)
            && edge_wall(&state.h_walls, &state.v_walls, cur, dir) != WallKind::Open
        {
            break;
        }
        tiles[len] = next;
        len += 1;
        cur = next;
        if (stop_mask & (1u32 << cur.index())) != 0 {
            break;
        }
    }
    (tiles, len)
}

/// Select the first valid cardinal beam in `state.ai_dirs` order for an upgraded `Animal`'s
/// `Streak` `Wand` (`[VERIFIED: m2_oracle_batch a4..a7, fac_18..20, stk_05, rt_stk_01..18, rt_stk_24]`,
/// `0` extra RNG draws).
///
/// Also returns `scanned_mask`: the union of all beam tiles traced across `state.ai_dirs` up to
/// and including the chosen direction (used by `WandTeleport` to exclude tiles marked while
/// scanning failed directions, `[VERIFIED: live T1..T6, task-7125, task-7152, g1_Turn3]`).
fn select_animal_wand_beam(
    state: &GameState,
    idx: usize,
    wand_kind: AnimalUpgrade,
    pierce_walls: bool,
    just_slept_mask: u32,
) -> Option<([Position; 5], usize, u32)> {
    let origin = state.actors[idx].position;
    let friendly = state.actors[idx].friendly;
    let wiz = state.actors[0].position;
    let mut scanned_mask = 0u32;
    for dir in state.ai_dirs {
        let (tiles, len) = trace_animal_beam(state, origin, dir, pierce_walls);
        if len == 0 {
            continue;
        }
        let slice = &tiles[..len];
        for &p in slice {
            scanned_mask |= 1u32 << p.index();
        }
        let valid = match wand_kind {
            AnimalUpgrade::WandHeal => slice.iter().any(|&p| {
                state.actor_at(p).is_some_and(|a_idx| {
                    let a = state.actors[a_idx];
                    let is_ally = if friendly {
                        a_idx == 0 || a.friendly
                    } else {
                        a_idx > 0 && !a.friendly
                    };
                    is_ally && a.health > 0 && (a.health < a.kind.max_health() || a.poisoned)
                })
            }),
            AnimalUpgrade::WandShrimp => state.actor_at(slice[len - 1]).is_none(),
            AnimalUpgrade::WandCollection => slice.iter().any(|&p| state.item_at(p).is_some()),
            AnimalUpgrade::WandForget => {
                !friendly
                    && slice.contains(&wiz)
                    && state.wands[wiz.x as usize].slots[wiz.y as usize].revealed
            }
            AnimalUpgrade::WandSleep => {
                // Target check: never friendly-fire `Wizard`; opposing target must not be at max
                // sleep (`Wizard` max = 5, i.e. not just slept this turn; `Animal` max = 1, i.e.
                // awake), AND `Effect::Sleep` dry-run requires at least one awake living actor on
                // the beam (`[VERIFIED: rt_stk_24, w2_stk_20, ctrl_04, ctrl_04b, ctrl_04c]`).
                !(friendly && slice.contains(&wiz))
                    && slice.iter().any(|&p| {
                        target_at(state, friendly, p).is_some_and(|a_idx| {
                            (a_idx == 0 && (just_slept_mask & 1) == 0) || !state.actors[a_idx].asleep
                        })
                    })
                    && slice.iter().any(|&p| {
                        state
                            .actor_at(p)
                            .is_some_and(|a_idx| state.actors[a_idx].health > 0 && !state.actors[a_idx].asleep)
                    })
            }
            AnimalUpgrade::WandToxic => {
                !(friendly && slice.contains(&wiz))
                    && slice.iter().any(|&p| {
                        target_at(state, friendly, p)
                            .is_some_and(|a_idx| !state.actors[a_idx].poisoned)
                    })
            }
            AnimalUpgrade::WandRoot => {
                !friendly
                    && slice.contains(&wiz)
                    && state.wands[..5].iter().any(|w| w.charges > 0)
            }
            AnimalUpgrade::WandDiscardArtifact => {
                !friendly && slice.contains(&wiz) && state.artifacts.active_len > 0
            }
            AnimalUpgrade::WandAttack | AnimalUpgrade::WandTeleport => {
                !(friendly && slice.contains(&wiz))
                    && slice
                        .iter()
                        .any(|&p| target_at(state, friendly, p).is_some())
            }
            _ => slice
                .iter()
                .any(|&p| target_at(state, friendly, p).is_some()),
        };
        if valid {
            return Some((tiles, len, scanned_mask));
        }
    }
    None
}

/// Teleport actor `idx` to a uniformly chosen empty row-major tile using tiered `forbidden_tiers`
/// (`1` single RNG draw), re-appending it to the back of Monkey X's logical `actors` list and
/// resolving landing `Item` pickup (Wizard) and `Thorns` (`[VERIFIED: m2_oracle_batch a4*, a8*,
/// fac_13, rt_stk_07, rt_stk_08, rt_stk_10, rt_stk_11]`).
fn teleport_actor_single_draw<T: Trace>(
    state: &mut GameState,
    idx: usize,
    forbidden_tiers: &[u32],
    id_of_slot: &mut [usize; MAX_ACTORS],
    trace: &mut T,
) {
    let actors_mask = all_actor_mask(state);
    let mut pool = [state.actors[idx].position; TILE_COUNT];
    let mut plen = 0usize;
    for &forbidden in forbidden_tiers {
        let occ = forbidden | actors_mask;
        plen = 0;
        for y in 0..5u8 {
            for x in 0..5u8 {
                let p = Position::new(x, y);
                if (occ & (1u32 << p.index())) == 0 {
                    pool[plen] = p;
                    plen += 1;
                }
            }
        }
        if plen > 0 {
            break;
        }
    }
    if plen > 0 {
        let pick = state.rng.next_index(plen);
        let dest = pool[pick];
        state.actors[idx].position = dest;
        if idx == 0 {
            state.reappend_wizard();
            let _ = crate::step::collect_item_at(state, dest, false, trace);
            crate::step::apply_wizard_thorns(state, dest);
        } else {
            let len = state.actor_len as usize;
            let moved_id = id_of_slot[idx];
            for i in idx..len - 1 {
                id_of_slot[i] = id_of_slot[i + 1];
            }
            id_of_slot[len - 1] = moved_id;
            let moved = state.remove_actor(idx);
            let _ = state.push_actor(moved);
            let new_idx = state.actor_len as usize - 1;
            let _ = apply_animal_thorns_tracked(state, new_idx, dest, Some(id_of_slot), trace);
        }
    }
}

/// Execute an upgraded `Animal`'s castable `Wand` (`0..=9`, `[VERIFIED: oracle #064–#067, m2_oracle_batch a2..a7]`).
#[allow(clippy::too_many_lines, clippy::too_many_arguments)]
fn fire_animal_wand<T: Trace>(
    state: &mut GameState,
    idx: usize,
    species: Animal,
    wand_kind: AnimalUpgrade,
    beam_tiles: &[Position],
    scanned_mask: u32,
    defenses: &mut PhaseDefenses,
    just_slept_mask: &mut u32,
    id_of_slot: &mut [usize; MAX_ACTORS],
    trace: &mut T,
) {
    let origin = state.actors[idx].position;
    trace.on_event(TraceEvent::AnimalWandCast {
        from: origin,
        upgrade: wand_kind,
    });

    // Consume 1 animal wand charge: ExtraWandCharge (`17`) spends its trait flag (`extra[5]`) on
    // the 1st cast and the wand flag (`extra[4]`) on the 2nd (`[VERIFIED: live D1..D3, Streak-50 g1]`).
    if state.actor_has_trait(&state.actors[idx], AnimalUpgrade::ExtraWandCharge) {
        state.actors[idx].trait_drained = true;
    } else {
        state.actors[idx].wand_drained = true;
    }

    let caster_id = id_of_slot[idx];
    let friendly = state.actors[idx].friendly;
    let hit_wiz = !friendly && beam_tiles.contains(&state.actors[0].position);
    let hit_scarecrow = !friendly
        && beam_tiles.iter().any(|&p| {
            state
                .actor_at(p)
                .is_some_and(|a_idx| state.actors[a_idx].kind == ActorKind::Scarecrow)
        });

    match wand_kind {
        AnimalUpgrade::WandAttack => {
            for &p in beam_tiles {
                if let Some(a_idx) = state.actor_at(p) {
                    if a_idx == 0 {
                        if state.actors[0].health > 1 {
                            state.actors[0].health -= 1;
                        } else {
                            state.actors[0].health = 0;
                            state.outcome = Outcome::Lost;
                        }
                    } else {
                        let _ = hit_animal_deferred(
                            state, a_idx, 1, false, -1, false, defenses, id_of_slot, trace,
                        );
                    }
                }
            }
        }
        AnimalUpgrade::WandHeal => {
            // Heals EVERY non-entering living actor on the beam +1 HP and cures Toxic (does not wake).
            for &p in beam_tiles {
                if let Some(a_idx) = state.actor_at(p)
                    && state.actors[a_idx].health > 0
                {
                    state.heal_actor(a_idx, 1);
                }
            }
        }
        AnimalUpgrade::WandToxic => {
            // Matches player `Effect::Toxic`: skips actors that are already poisoned (`[VERIFIED: w2_stk_21]`).
            for &p in beam_tiles {
                if let Some(a_idx) = state.actor_at(p)
                    && state.actors[a_idx].health > 0
                    && !state.actors[a_idx].poisoned
                {
                    state.actors[a_idx].poisoned = true;
                    state.actors[a_idx].poison_wand = 50 + (species as i8);
                    state.actors[a_idx].toxic_counter = 0;
                }
            }
        }
        AnimalUpgrade::WandShrimp => {
            if let Some(&end) = beam_tiles.last()
                && state.actor_at(end).is_none()
            {
                let new_idx = state.actor_len as usize;
                let mut shrimp = Actor::animal(Animal::Shrimp, end);
                shrimp.friendly = friendly;
                if state.push_actor(shrimp) {
                    id_of_slot[new_idx] = usize::MAX;
                }
            }
        }
        AnimalUpgrade::WandSleep => {
            for &p in beam_tiles {
                if let Some(a_idx) = state.actor_at(p)
                    && state.actors[a_idx].health > 0
                    && !state.actors[a_idx].asleep
                {
                    state.actors[a_idx].asleep = true;
                    let aid = id_of_slot[a_idx];
                    if aid < 32 {
                        *just_slept_mask |= 1u32 << aid;
                    }
                }
            }
        }
        AnimalUpgrade::WandForget => {
            if hit_wiz {
                let wiz = state.actors[0].position;
                let (wx, wy) = (wiz.x as usize, wiz.y as usize);
                let cur_slots = state.wands[wx].slots.map(|s| s.effect);
                let next_eff =
                    sample_slot(&mut state.rng, cur_slots, wy, state.has_upgraded_animals);
                state.wands[wx].slots[wy] = WandSlot {
                    effect: next_eff,
                    revealed: false,
                };
            }
        }
        AnimalUpgrade::WandRoot => {
            if hit_wiz {
                state.actors[0].rooted_wand = 50 + (species as i8);
            }
        }
        AnimalUpgrade::WandTeleport => {
            let mut caster_adj = 1u32 << origin.index();
            for d in Direction::ALL {
                if edge_wall(&state.h_walls, &state.v_walls, origin, d) == WallKind::Open
                    && let Some(n) = origin.step(d)
                {
                    caster_adj |= 1u32 << n.index();
                }
            }
            let tiers = [scanned_mask | caster_adj, scanned_mask, 0];
            // Walk beam tile-by-tile from caster, teleporting any Actor or Item via 1 RNG draw
            // each with tiered landing fallbacks (`[VERIFIED: m2_oracle_batch a4a..a4f, live
            // g1t3_*, T1..T6, task-7125, task-7152, rt_stk_07/08/10, rt_art_17]`).
            for &p in beam_tiles {
                if let Some(a_idx) = state.actor_at(p)
                    && state.actors[a_idx].health > 0
                {
                    teleport_actor_single_draw(state, a_idx, &tiers, id_of_slot, trace);
                }
                if let Some(it_idx) = state.item_at(p) {
                    let mut item_occ = scanned_mask;
                    for it in state.items() {
                        item_occ |= 1u32 << it.position.index();
                    }
                    let mut pool = [origin; TILE_COUNT];
                    let mut plen = 0usize;
                    for y in 0..5u8 {
                        for x in 0..5u8 {
                            let cand = Position::new(x, y);
                            if (item_occ & (1u32 << cand.index())) == 0 {
                                pool[plen] = cand;
                                plen += 1;
                            }
                        }
                    }
                    if plen > 0 {
                        let pick = state.rng.next_index(plen);
                        state.items[it_idx].position = pool[pick];
                    }
                }
            }
        }
        AnimalUpgrade::WandCollection => {
            // Friendly `WandCollection` collects Items for the Wizard (`[VERIFIED: rt_stk_01]`);
            // hostile `WandCollection` destroys Items, healing + curing Toxic on Potion
            // (`[VERIFIED: rt_stk_17]`). Auto-unlock runs at turn end (`[VERIFIED: rt_stk_16]`).
            for &p in beam_tiles {
                if friendly {
                    while crate::step::collect_item_at(state, p, false, trace).is_some() {}
                } else {
                    while let Some(it_idx) = state.item_at(p) {
                        let removed = state.remove_item(it_idx);
                        if removed.kind == crate::Item::Potion {
                            state.heal_actor(idx, 1);
                        }
                    }
                }
            }
        }
        AnimalUpgrade::WandDiscardArtifact if hit_wiz => {
            // If front Artifact is `PersonalWand`, drain 1 charge and only pop when charges hit 0
            // (`[VERIFIED: rt_stk_14]`).
            if state
                .artifacts
                .front()
                .is_some_and(|(_, o)| o.kind == Some(Artifact::PersonalWand))
                && state.wands[5].charges > 1
            {
                state.wands[5].charges -= 1;
            } else {
                if state
                    .artifacts
                    .front()
                    .is_some_and(|(_, o)| o.kind == Some(Artifact::PersonalWand))
                {
                    state.wands[5].charges = 0;
                }
                let _ = state.artifacts.pop_front();
                crate::artifact::reveal_personal_wand_if_front(state);
            }
        }
        _ => {}
    }

    // Scarecrow Upgrade `47` (*Retaliação*): deals 1 deferred damage back ONLY when the animal's
    // Streak Wand beam actually hit a live Scarecrow (`[VERIFIED: d_art5_upg47_*, rt_art_17, w2_stk_19]`).
    if hit_scarecrow
        && state
            .artifacts
            .find_owned(Artifact::Scarecrow)
            .is_some_and(|s| state.artifacts.slot_has_upgrade(s, 47))
        && let Some(cur_caster) = find_actor_slot(state.actor_len as usize, id_of_slot, caster_id)
    {
        let _ = hit_animal_deferred(
            state, cur_caster, 1, false, -1, false, defenses, id_of_slot, trace,
        );
    }
}

#[derive(Clone, Copy)]
enum DeferredHazard {
    Thorns,
    Toxic,
    FinalizeDeath { source_wand: i8, golden: bool },
}

/// Apply combat damage to non-Wizard actor `idx` immediately (`hp` decrement + optional wake),
/// deferring lethal death cleanup (`splatter_blood`, Rooster/`Golden` drop, `GhostOnDeath`,
/// `Scarecrow +45` blast, and corpse removal) to `flush_deferred_hazards`
/// (`[VERIFIED: c14a, c14e, rt_ai_26, rt_ai_27, rt_stk_25, rt_stk_26, w2_stk_19, w2_stk_25, w2_sys_37]`).
/// Returns `true` if the actor's `hp` reached `0`.
#[allow(clippy::too_many_arguments)]
fn hit_animal_deferred<T: Trace>(
    state: &mut GameState,
    idx: usize,
    damage: u8,
    wake_if_asleep: bool,
    source_wand: i8,
    golden: bool,
    defenses: &mut PhaseDefenses,
    id_of_slot: &[usize; MAX_ACTORS],
    trace: &mut T,
) -> bool {
    if wake_if_asleep && state.actors[idx].asleep {
        state.actors[idx].asleep = false;
    }
    if state.actors[idx].health > damage {
        state.actors[idx].health -= damage;
        trace.on_event(TraceEvent::AnimalDamaged {
            position: state.actors[idx].position,
            damage,
            killed: false,
        });
        false
    } else if state.actors[idx].health > 0 {
        state.actors[idx].health = 0;
        defenses.queue_hazard(
            id_of_slot[idx],
            DeferredHazard::FinalizeDeath {
                source_wand,
                golden,
            },
        );
        true
    } else {
        true
    }
}

#[allow(clippy::struct_excessive_bools)]
struct PhaseDefenses {
    protect_wand: i8,
    protect_triggered: bool,
    cloak_active: bool,
    cloak_golden: bool,
    cloak_triggered: bool,
    ghost_post_attacks: [(usize, bool); MAX_ACTORS],
    ghost_post_len: usize,
    hazard_queue: [(usize, DeferredHazard); MAX_ACTORS * 2],
    hazard_len: usize,
}

impl PhaseDefenses {
    fn queue_ghost_post(&mut self, actor_id: usize, teleport_after: bool) {
        if self.ghost_post_len < MAX_ACTORS {
            self.ghost_post_attacks[self.ghost_post_len] = (actor_id, teleport_after);
            self.ghost_post_len += 1;
        }
    }

    fn queue_hazard(&mut self, actor_id: usize, kind: DeferredHazard) {
        if self.hazard_len < self.hazard_queue.len() {
            self.hazard_queue[self.hazard_len] = (actor_id, kind);
            self.hazard_len += 1;
        }
    }
}

fn flush_deferred_hazards<T: Trace>(
    state: &mut GameState,
    defenses: &mut PhaseDefenses,
    id_of_slot: &mut [usize; MAX_ACTORS],
    trace: &mut T,
) {
    // Ghosts that attacked in this wave draw their post-attack `ai_dirs` shuffle (and any
    // `TeleportAfterAttack (16)` landing) BEFORE deferred hazards (`Protect`/`EscapeCloak`/melee/
    // `Thorns`/`Toxic`) finalize deaths and splatter blood
    // (`[VERIFIED: full_game_replay z4 Step 9, g000_202800_t036, g004_202804_t015, w2_stk_24]`).
    let glen = defenses.ghost_post_len;
    let ghost_posts = defenses.ghost_post_attacks;
    defenses.ghost_post_len = 0;
    for &(ghost_id, tp_after) in &ghost_posts[..glen] {
        state.rng.shuffle(&mut state.ai_dirs);
        if tp_after
            && let Some(cur_idx) = find_actor_slot(state.actor_len as usize, id_of_slot, ghost_id)
            && state.actors[cur_idx].health > 0
        {
            teleport_actor_single_draw(state, cur_idx, &[0], id_of_slot, trace);
        }
    }

    // Breadth-first FIFO hazard flush: resolves queued `Thorns`, `Toxic`, and `FinalizeDeath`
    // in exact queue order, appending any `Scarecrow +45` blast deaths to the back of
    // `defenses.hazard_queue` (`[VERIFIED: art7_cloak_base_passive, d_art7_upg60_61_gem0, stk_02,
    // rt_art_16, w2_modal_05, w2_stk_19, w2_stk_25, w2_modal_07, w2_sys_37]`).
    let mut head = 0usize;
    while head < defenses.hazard_len {
        let (actor_id, kind) = defenses.hazard_queue[head];
        head += 1;
        let Some(cur_idx) = find_actor_slot(state.actor_len as usize, id_of_slot, actor_id) else {
            continue;
        };
        match kind {
            DeferredHazard::Thorns => {
                let pos = state.actors[cur_idx].position;
                if state.tiles[pos.index()].has_thorns() {
                    let thorns_wand = state.tiles[pos.index()].thorns_wand;
                    state.tiles[pos.index()].thorns_wand = -1;
                    let _ = damage_animal_from_wand_source(
                        state,
                        cur_idx,
                        1,
                        thorns_wand,
                        id_of_slot,
                        trace,
                    );
                }
            }
            DeferredHazard::Toxic => {
                let poison_wand = state.actors[cur_idx].poison_wand;
                let _ = damage_animal_from_wand_source(
                    state,
                    cur_idx,
                    1,
                    poison_wand,
                    id_of_slot,
                    trace,
                );
            }
            DeferredHazard::FinalizeDeath {
                source_wand,
                golden,
            } => {
                let wi = usize::try_from(source_wand).ok().filter(|&w| w < 6);
                let wand_golden = wi.is_some_and(|w| state.wands[w].has_effect(Effect::Golden));
                let is_golden = golden || wand_golden;
                let items_before = state.item_len;
                let mut blast_pos: Option<Position> = None;
                let killed = finalize_death_with_blast(
                    state,
                    cur_idx,
                    u8::MAX,
                    false,
                    is_golden,
                    Some(id_of_slot),
                    |_, pos| blast_pos = Some(pos),
                    trace,
                );
                if killed
                    && wand_golden
                    && state.item_len > items_before
                    && let Some(w) = wi
                {
                    state.wands[w].reveal(Effect::Golden);
                }
                if let Some(pos) = blast_pos {
                    for_each_scarecrow_blast_victim(state, pos, |state, victim_idx| {
                        let _ = hit_animal_deferred(
                            state, victim_idx, 1, false, -1, false, defenses, id_of_slot, trace,
                        );
                    });
                }
            }
        }
    }
    defenses.hazard_len = 0;
}

#[allow(clippy::too_many_lines, clippy::too_many_arguments)]
fn try_single_actor<T: Trace>(
    state: &mut GameState,
    idx: usize,
    is_retry: bool,
    defenses: &mut PhaseDefenses,
    just_slept_mask: u32,
    toxic_triggered_mask: u32,
    skip_turn: &mut u32,
    acted_mask: &mut u32,
    fled_mask: &mut u32,
    id_of_slot: &mut [usize; MAX_ACTORS],
    trace: &mut T,
) -> ActResult {
    let my_id = id_of_slot[idx];
    // 0. Reinforcement Frog standing in entrance doorway: step onto entrance.tile() (0 RNG draws),
    // or retry if currently blocked (`[VERIFIED: rt_ai_24]`).
    if state.actors[idx].entering {
        let entry = state.actors[idx].position;
        if state.actor_at(entry).is_some() {
            return ActResult::Trapped;
        }
        state.actors[idx].entering = false;
        trace.on_event(TraceEvent::AnimalMoved {
            from: entry,
            to: entry,
        });
        if state.tiles[entry.index()].has_thorns() {
            defenses.queue_hazard(my_id, DeferredHazard::Thorns);
        }
        if my_id < 32 {
            *acted_mask |= 1u32 << my_id;
        }
        return ActResult::Done;
    }

    // 1. Toxic damage trigger (`26` *O Tóxico*): counters already ticked once pre-Pass-0;
    // any actor that rolled `4 -> 0` queues 1 delayed damage resolved at the end of this
    // movement wave before `retry`, and skips movement if awake (`[VERIFIED: live g003_t006,
    // g005_t006, g5_move_south, g007_t004, m2_oracle_batch b1, d_art3, d_art6, live TOX_1b/1d]`).
    let toxic_triggered = !is_retry && my_id < 32 && (toxic_triggered_mask & (1u32 << my_id)) != 0;
    if toxic_triggered {
        defenses.queue_hazard(my_id, DeferredHazard::Toxic);
    }

    // 2. Sleeping check: runs IN `order` order (`[VERIFIED: d_art5_upg45_explosion, z4_ai_10, live S1..S7]`).
    // A sleeping `Animal` wakes up if any AWAKE non-Ghost opposing-faction actor is open-adjacent,
    // unless put to sleep by `Effect::Sleep` on this cast (`just_slept_mask`). Waking up uses the
    // actor's turn (`acted_mask`), preventing a woken Ghost from fleeing later on the same turn
    // (`[VERIFIED: fac_02, live S7, S8]`).
    if state.actors[idx].asleep {
        if my_id < 32 {
            *acted_mask |= 1u32 << my_id;
        }
        if my_id < 32 && (just_slept_mask & (1u32 << my_id)) != 0 {
            return ActResult::Done;
        }
        let apos = state.actors[idx].position;
        let friendly = state.actors[idx].friendly;
        let wake = Direction::ALL.iter().any(|&d| {
            edge_wall(&state.h_walls, &state.v_walls, apos, d) == WallKind::Open
                && apos.step(d).is_some_and(|n| {
                    target_at(state, friendly, n).is_some_and(|t_idx| {
                        let other = state.actors[t_idx];
                        !other.asleep && other.kind != ActorKind::Animal(Animal::Ghost)
                    })
                })
        });
        if wake {
            state.actors[idx].asleep = false;
        }
        return ActResult::Done;
    }

    if toxic_triggered {
        if my_id < 32 {
            *acted_mask |= 1u32 << my_id;
        }
        return ActResult::Done;
    }

    // 2a. Friendly Scarecrow (`kind = 5`): stays put, checking owned attack upgrades `40..=43`
    // in upgrade-ID order (`Shrimp`, `Lizard`, `Frog`, `Rooster`) across shuffled `ai_dirs`
    // (`[VERIFIED: d_art5_upg40_41, d_art5_upg42_43, w2_stk_25, w2_beam_35]`).
    if state.actors[idx].kind == ActorKind::Scarecrow {
        if let Some(sc_slot) = state.artifacts.find_owned(Artifact::Scarecrow) {
            const SCARECROW_ATTACKS: [(u8, Animal); 4] = [
                (40, Animal::Shrimp),
                (41, Animal::Lizard),
                (42, Animal::Frog),
                (43, Animal::Rooster),
            ];
            let has_any_attack = SCARECROW_ATTACKS
                .iter()
                .any(|&(u, _)| state.artifacts.slot_has_upgrade(sc_slot, u));
            if has_any_attack {
                let start = state.actors[idx].position;
                state.rng.shuffle(&mut state.ai_dirs);
                for &(upg, species) in &SCARECROW_ATTACKS {
                    if !state.artifacts.slot_has_upgrade(sc_slot, upg) {
                        continue;
                    }
                    for dir in state.ai_dirs {
                        if edge_wall(&state.h_walls, &state.v_walls, start, dir) == WallKind::Open
                            && let Some(next) = start.step(dir)
                            && let Some(t_idx) = target_at(state, true, next)
                            && state.actors[t_idx].kind == ActorKind::Animal(species)
                        {
                            // Fake-Wizard melee draw + deferred death cleanup (matching melee,
                            // never waking sleeping targets — `[VERIFIED: oracle #067, w2_stk_25, w2_beam_35]`).
                            let _ = state.rng.next_f32();
                            let _ = hit_animal_deferred(
                                state, t_idx, 1, false, -1, false, defenses, id_of_slot, trace,
                            );
                        }
                    }
                }
            }
        }
        return ActResult::Done;
    }

    let start = state.actors[idx].position;
    let friendly = state.actors[idx].friendly;
    let is_ghost = state.actors[idx].kind == ActorKind::Animal(Animal::Ghost);
    let phases = state.actor_has_trait(&state.actors[idx], AnimalUpgrade::PhaseWalls);
    let first_strike_dmg = |s: &mut GameState, a_idx: usize| -> u8 {
        if s.actor_has_trait(&s.actors[a_idx], AnimalUpgrade::FirstStrikeDouble) {
            s.actors[a_idx].trait_drained = true;
            2
        } else {
            1
        }
    };

    // 2b. Passive `EscapeCloak` (`7`): runs BEFORE `EatCorpses` (`w2_stk_23`), reflecting full
    // `first_strike_dmg` (`w2_modal_07`) via unified `hit_animal_deferred` (with `cloak_golden`)
    // and triggering `TeleportAfterAttack` on surviving attackers (`w2_stk_24`), in actor `order`
    // without shuffling `ai_dirs` (`[VERIFIED: oracle #067, stk_02, stk_07, rt_art_23]`).
    if defenses.cloak_active && !friendly {
        let wiz = state.actors[0].position;
        let adj_wiz = Direction::ALL.iter().any(|&d| {
            edge_wall(&state.h_walls, &state.v_walls, start, d) == WallKind::Open
                && start.step(d) == Some(wiz)
        });
        if adj_wiz {
            defenses.cloak_triggered = true;
            trace.on_event(TraceEvent::AnimalAttacked {
                from: start,
                reflected: true,
            });
            let strike_dmg = first_strike_dmg(state, idx);
            let tp_after =
                state.actor_has_trait(&state.actors[idx], AnimalUpgrade::TeleportAfterAttack);
            let killed = hit_animal_deferred(
                state,
                idx,
                strike_dmg,
                false,
                -1,
                defenses.cloak_golden,
                defenses,
                id_of_slot,
                trace,
            );
            if !killed && tp_after {
                teleport_actor_single_draw(state, idx, &[0], id_of_slot, trace);
            }
            if my_id < 32 {
                *acted_mask |= 1u32 << my_id;
            }
            return ActResult::Done;
        }
    }

    // 2c. Trait `12` (*Come cadáveres para curar* / EatCorpses): if already standing on blood
    // while injured, clear blood, heal +1 HP (curing Toxic), and skip movement/attack (`0` RNG draws,
    // `[VERIFIED: m2_oracle_batch a1a..a1g, rt_stk_27]`).
    if state.actor_has_trait(&state.actors[idx], AnimalUpgrade::EatCorpses)
        && state.tiles[start.index()].blood > 0
        && state.actors[idx].health < state.actors[idx].kind.max_health()
    {
        state.tiles[start.index()].blood = 0;
        state.heal_actor(idx, 1);
        return ActResult::Done;
    }

    let (target_mask, occ_mask) = faction_masks(state, idx);

    // 3. Adjacent attack check (`1` shuffle; melee ALWAYS requires `WallKind::Open`, never through
    // Walls/Locks even with `PhaseWalls`; hostiles prioritize Scarecrow decoy over Wizard).
    state.rng.shuffle(&mut state.ai_dirs);
    let mut chosen_target: Option<usize> = None;
    for dir in state.ai_dirs {
        if edge_wall(&state.h_walls, &state.v_walls, start, dir) == WallKind::Open
            && let Some(next) = start.step(dir)
            && (target_mask & (1u32 << next.index())) != 0
            && let Some(t_idx) = target_at(state, friendly, next)
        {
            if !friendly && state.actors[t_idx].kind == ActorKind::Scarecrow {
                chosen_target = Some(t_idx);
                break;
            }
            if chosen_target.is_none() {
                chosen_target = Some(t_idx);
                if friendly {
                    break;
                }
            }
        }
    }
    if let Some(t_idx) = chosen_target {
        let attacker_id = id_of_slot[idx];
        let tp_after = state.actor_has_trait(&state.actors[idx], AnimalUpgrade::TeleportAfterAttack);

        if t_idx == 0 {
            // Attacking the Wizard.
            let strike_dmg = first_strike_dmg(state, idx);
            if defenses.protect_wand >= 0 {
                defenses.protect_triggered = true;
                trace.on_event(TraceEvent::AnimalAttacked {
                    from: start,
                    reflected: true,
                });
                let killed = hit_animal_deferred(
                    state,
                    idx,
                    strike_dmg,
                    false,
                    defenses.protect_wand,
                    false,
                    defenses,
                    id_of_slot,
                    trace,
                );
                if is_ghost {
                    defenses.queue_ghost_post(attacker_id, !killed && tp_after);
                } else if !killed && tp_after {
                    teleport_actor_single_draw(state, idx, &[0], id_of_slot, trace);
                }
            } else {
                trace.on_event(TraceEvent::AnimalAttacked {
                    from: start,
                    reflected: false,
                });
                if state.actors[0].health > strike_dmg {
                    state.actors[0].health -= strike_dmg;
                } else {
                    state.actors[0].health = 0;
                    state.outcome = Outcome::Lost;
                }
                if is_ghost {
                    defenses.queue_ghost_post(attacker_id, tp_after);
                } else if tp_after {
                    teleport_actor_single_draw(state, idx, &[0], id_of_slot, trace);
                }
            }
        } else if is_ghost
            && !friendly
            && state.actors[t_idx].friendly
            && !state.actors[t_idx].asleep
            && matches!(
                state.actors[t_idx].kind,
                ActorKind::Animal(sp) if sp != Animal::Ghost
            )
        {
            // Foe Ghost yields to an unacted awake non-Ghost Friend Animal (0 dmg, 0 extra shuffles,
            // leaving `acted_mask` unset so the Friend makes it flee in the Friend phase,
            // `[VERIFIED: fac_01, fac_03, B6, P5]`).
            return ActResult::Done;
        } else if state.actors[t_idx].kind == ActorKind::Animal(Animal::Ghost)
            && !state.actors[t_idx].asleep
            && (id_of_slot[t_idx] >= 32 || (*acted_mask & (1u32 << id_of_slot[t_idx])) == 0)
        {
            let target_id = id_of_slot[t_idx];
            if is_ghost {
                // Ghost attacking an awake Ghost kills it directly (does not push),
                // consuming both attacker and target Ghost `ai_dirs` shuffles (`[VERIFIED: fan_quirks c14a]`).
                defenses.queue_ghost_post(attacker_id, tp_after);
                defenses.queue_ghost_post(target_id, false);
                let strike_dmg = first_strike_dmg(state, idx);
                let _ = hit_animal_deferred(
                    state, t_idx, strike_dmg, true, -1, false, defenses, id_of_slot, trace,
                );
            } else {
                // Non-Ghost bumping an awake, unacted Ghost: Ghost flees (using its turn) &
                // attacker steps into `gpos`; BOTH landing tiles defer floor `Thorns` to flush
                // (`[VERIFIED: fac_07, live g000_202700_t032, live T33, S7, S8, rt_ai_20]`).
                let gpos = state.actors[t_idx].position;
                if try_ghost_flee(state, t_idx, start) {
                    let gdest = state.actors[t_idx].position;
                    if target_id < 32 {
                        *acted_mask |= 1u32 << target_id;
                        *fled_mask |= 1u32 << target_id;
                    }
                    if state.tiles[gdest.index()].has_thorns() {
                        defenses.queue_hazard(target_id, DeferredHazard::Thorns);
                    }
                    if let Some(cur_idx) =
                        find_actor_slot(state.actor_len as usize, id_of_slot, attacker_id)
                    {
                        move_animal_to(state, cur_idx, gpos, id_of_slot, defenses, trace);
                    }
                } else {
                    let strike_dmg = first_strike_dmg(state, idx);
                    let _ = hit_animal_deferred(
                        state, t_idx, strike_dmg, true, -1, false, defenses, id_of_slot, trace,
                    );
                    if tp_after {
                        teleport_actor_single_draw(state, idx, &[0], id_of_slot, trace);
                    }
                }
            }
        } else {
            // Non-Ghost target, Scarecrow, sleeping Ghost, or Ghost that already acted/fled this
            // turn: decrement `hp` immediately (preventing overkill by a 2nd Foe, `[VERIFIED: rt_ai_27]`),
            // defer lethal blood/removal to wave flush (`[VERIFIED: c14e]`), defer Ghost post-attack
            // shuffle + `TeleportAfterAttack` (`[VERIFIED: rt_ai_21, w2_stk_24]`), and prevent
            // woken sleepers from acting (`[VERIFIED: rt_ai_08, rt_ai_28]`).
            let target_id = id_of_slot[t_idx];
            let was_asleep = state.actors[t_idx].asleep;
            let strike_dmg = first_strike_dmg(state, idx);
            let killed = hit_animal_deferred(
                state, t_idx, strike_dmg, true, -1, false, defenses, id_of_slot, trace,
            );
            if !killed && was_asleep && target_id < 32 {
                *acted_mask |= 1u32 << target_id;
                *skip_turn |= 1u32 << target_id;
            }
            if is_ghost {
                defenses.queue_ghost_post(attacker_id, tp_after);
            } else if tp_after {
                teleport_actor_single_draw(state, idx, &[0], id_of_slot, trace);
            }
        }
        if my_id < 32 {
            *acted_mask |= 1u32 << my_id;
        }
        return ActResult::Done;
    }

    // 4. Unified weighted wave-BFS (`[VERIFIED: 850/850 traces + full-game 42/42 + live BFS-1/BFS-2/g004/g0_Turn9/task-7296..7324]`).
    //
    //    Each BFS entry carries `first_step` forward from `d_cur == 0`, with `start` left unvisited
    //    in `all_occ` so returning to `start` re-enters at `COST_AWAKE` carrying its first step:
    //    - Empty tile: `+1` (for `PhaseWalls (11)` at `d_cur > 0`, crossing a wall/lock adds a
    //      cumulative tie-break bonus so wall-phasing paths sort ahead of equal-length open paths,
    //      `[VERIFIED: z4_ai_15, animal_traits_11_12_18, g0_Turn9, live task-7296/7312/7324]` 22/22).
    //    - Awake ally: `+COST_AWAKE` (`25`, `1 * TILE_COUNT`), plus `+COST_ADJ_PENALTY` (`+100`) at `d_cur == 0`.
    //    - Sleeping ally: `+COST_ASLEEP` (`55`, `2 * TILE_COUNT + BOARD_SIZE`), plus `+COST_ADJ_PENALTY` (`+100`) at `d_cur == 0`
    //      (`[VERIFIED: 850/850 + live g005_t058, PROBE_A, PROBE_B, 3AWAKE_VS_1SLEEP_17E]`).
    let all_occ = occ_mask | (1u32 << start.index());
    let mut asleep_occ = 0u32;
    for (j, b) in state.actors().iter().enumerate() {
        if j != idx && !b.entering && b.asleep && (occ_mask & (1u32 << b.position.index())) != 0 {
            asleep_occ |= 1u32 << b.position.index();
        }
    }

    let mut visited = 0u32;
    let mut best_key = [(u16::MAX, i8::MAX); TILE_COUNT]; // (cost, -walls_dgt0)
    let mut entries = [(0u16, 0i8, start, start); 160]; // (cost, -walls_dgt0, pos, first_step)
    let mut active = [false; 160];
    let mut entry_len = 1usize;
    entries[0] = (0, 0, start, start);
    active[0] = true;

    let mut found_step: Option<Position> = None;
    let mut had_free_step = false;

    while found_step.is_none() {
        let mut min_key = (u16::MAX, i8::MAX);
        for i in 0..entry_len {
            if active[i] {
                let k = (entries[i].0, entries[i].1);
                if k < min_key {
                    min_key = k;
                }
            }
        }
        if min_key.0 == u16::MAX {
            break;
        }
        let d_cur = min_key.0;
        let w_cur = min_key.1;

        // Collect all active entries in this `(d_cur, w_cur)` wave in FIFO discovery order.
        let mut wave = [(start, start); TILE_COUNT];
        let mut wave_len = 0usize;
        for i in 0..entry_len {
            if active[i] && entries[i].0 == d_cur && entries[i].1 == w_cur {
                active[i] = false;
                let pos = entries[i].2;
                let fs = entries[i].3;
                let bit = 1u32 << pos.index();
                if d_cur > 0 {
                    if (visited & bit) != 0 {
                        continue;
                    }
                    visited |= bit;
                }
                wave[wave_len] = (pos, fs);
                wave_len += 1;
            }
        }

        for &(cur, cur_fs) in &wave[..wave_len] {
            state.rng.shuffle(&mut state.ai_dirs);
            for dir in state.ai_dirs {
                let Some(next) = cur.step(dir) else {
                    continue;
                };
                let ew = edge_wall(&state.h_walls, &state.v_walls, cur, dir);
                if !phases && ew != WallKind::Open {
                    continue;
                }
                let next_fs = if d_cur == 0 { next } else { cur_fs };
                let bit = 1u32 << next.index();
                if (target_mask & bit) != 0 {
                    // Even with `PhaseWalls (11)`, melee attack edges MUST be `WallKind::Open`
                    // (`[VERIFIED: z4_ai_15, z4_ai_16, fac_14]`), and at `d_cur == 0` an opposing
                    // `hp == 0` corpse cannot be stepped onto as a first step (`[VERIFIED: w2_stk_17, w2_beam_32]`).
                    if d_cur > 0 && ew == WallKind::Open {
                        found_step = Some(next_fs);
                        break;
                    }
                    continue;
                }
                if (visited & bit) != 0 {
                    continue;
                }
                let (nd, nw) = if (all_occ & bit) != 0 {
                    let base = if (asleep_occ & bit) != 0 {
                        COST_ASLEEP
                    } else {
                        COST_AWAKE
                    };
                    let adj = if d_cur == 0 { COST_ADJ_PENALTY } else { 0 };
                    let wall_pen = if ew == WallKind::Open { 0 } else { 2 };
                    (
                        d_cur
                            .saturating_add(base)
                            .saturating_add(adj)
                            .saturating_add(wall_pen),
                        w_cur,
                    )
                } else {
                    if d_cur == 0 {
                        had_free_step = true;
                    }
                    let bonus = i8::from(d_cur > 0 && ew != WallKind::Open);
                    (d_cur.saturating_add(1), w_cur.saturating_sub(bonus))
                };
                let key = (nd, nw);
                if key < best_key[next.index()] && entry_len < entries.len() {
                    best_key[next.index()] = key;
                    entries[entry_len] = (nd, nw, next, next_fs);
                    active[entry_len] = true;
                    entry_len += 1;
                }
            }
            if found_step.is_some() {
                break;
            }
        }

        // Trapped check right after expanding `start` (`d_cur == 0`): if no passable empty neighbor
        // exists, perform the trapped check shuffle (plus wall-phase check when `phases`) and defer
        // to the retry pass (`[VERIFIED: rt_ai_03]`).
        if d_cur == 0 && found_step.is_none() && !had_free_step {
            state.rng.shuffle(&mut state.ai_dirs);
            if phases {
                state.rng.shuffle(&mut state.ai_dirs);
            }
            return ActResult::Trapped;
        }
    }

    if let Some(step) = found_step {
        if (occ_mask & (1u32 << step.index())) == 0 {
            // Trait `18` (*Tímido* / Shy): runs BFS normally, then refuses to move onto a tile
            // open-adjacent to ANY opposing target (`Wizard`, `Scarecrow`, or `Friend`,
            // `[VERIFIED: oracle #067, rt_ai_09, rt_stk_30]`).
            if state.actor_has_trait(&state.actors[idx], AnimalUpgrade::Shy) {
                let adj_target = Direction::ALL.iter().any(|&d| {
                    edge_wall(&state.h_walls, &state.v_walls, step, d) == WallKind::Open
                        && step
                            .step(d)
                            .is_some_and(|n| target_at(state, friendly, n).is_some())
                });
                if adj_target {
                    if my_id < 32 {
                        *acted_mask |= 1u32 << my_id;
                    }
                    return ActResult::Done;
                }
            }
            move_animal_to(state, idx, step, id_of_slot, defenses, trace);
            if my_id < 32 {
                *acted_mask |= 1u32 << my_id;
            }
            return ActResult::Done;
        }
        // First step is occupied by an ally: move to first open unblocked neighbor
        // using the freshly shuffled `ai_dirs` (no extra shuffle).
        for dir in state.ai_dirs {
            if can_step_edge(state, phases, start, dir)
                && let Some(next) = start.step(dir)
                && ((occ_mask | target_mask) & (1u32 << next.index())) == 0
            {
                move_animal_to(state, idx, next, id_of_slot, defenses, trace);
                if my_id < 32 {
                    *acted_mask |= 1u32 << my_id;
                }
                return ActResult::Done;
            }
        }
        if my_id < 32 {
            *acted_mask |= 1u32 << my_id;
        }
        return ActResult::Done;
    }

    // 5. Truly walled/locked off: shuffle `ai_dirs` once more and take first open neighbor.
    state.rng.shuffle(&mut state.ai_dirs);
    for dir in state.ai_dirs {
        if can_step_edge(state, phases, start, dir)
            && let Some(next) = start.step(dir)
            && ((occ_mask | target_mask) & (1u32 << next.index())) == 0
        {
            move_animal_to(state, idx, next, id_of_slot, defenses, trace);
            break;
        }
    }
    if my_id < 32 {
        *acted_mask |= 1u32 << my_id;
    }
    ActResult::Done
}

fn move_animal_to<T: Trace>(
    state: &mut GameState,
    idx: usize,
    dest: Position,
    id_of_slot: &[usize; MAX_ACTORS],
    defenses: &mut PhaseDefenses,
    trace: &mut T,
) {
    let from = state.actors[idx].position;
    state.actors[idx].position = dest;
    trace.on_event(TraceEvent::AnimalMoved { from, to: dest });

    // `33` Thorns (*Os Espinhos*): deferred until after the movement pass completes so an
    // animal stepping onto Thorns stays live during subsequent actors' BFS, then triggers in
    // exact movement order (`[VERIFIED: live g004_t012, cold EXACT_G004]`).
    if state.tiles[dest.index()].has_thorns() {
        defenses.queue_hazard(id_of_slot[idx], DeferredHazard::Thorns);
    }
}

/// Execute the complete actor-turn phase (`Shuffle(actors)` + deferred `Book` reveal + pre-Pass-0
/// `Toxic` tick + Pass 0 Streak Wands for both factions + hostile/friendly movement passes with
/// in-order `EscapeCloak` + fixpoint trapped retry).
///
/// `skip_mask` has bit `1 << idx` set for actors that should not act this turn.
/// `deferred_book` triggers `reveal_random_slot` right after `Shuffle(actors)` and BEFORE any
/// actor acts (`[VERIFIED: tb2_book_1..6, adv_eff_tp_onto_book_order, P3]`).
/// Returns `(protect_reflected, cloak_reflected)`.
#[allow(clippy::too_many_lines)]
pub fn step_animals<T: Trace>(
    state: &mut GameState,
    protect_wand: i8,
    skip_mask: u32,
    initial_fled_mask: u32,
    mut just_slept_mask: u32,
    deferred_book: bool,
    trace: &mut T,
) -> (bool, bool) {
    let n = state.actor_len as usize;
    let wiz_slot = (state.wizard_slot as usize).min(n.saturating_sub(1));
    let mut order = [0usize; MAX_ACTORS];
    for (k, slot) in order.iter_mut().enumerate().take(n) {
        *slot = match k.cmp(&wiz_slot) {
            std::cmp::Ordering::Equal => 0,
            std::cmp::Ordering::Less => k + 1,
            std::cmp::Ordering::Greater => k,
        };
    }
    state.rng.shuffle(&mut order[..n]);

    if deferred_book {
        crate::step::reveal_random_slot(state);
    }

    // Track actors by stable turn ID (0..n) because deaths shift indices in `state.actors`.
    let mut id_of_slot = [0usize; MAX_ACTORS];
    for (i, slot) in id_of_slot.iter_mut().enumerate().take(n) {
        *slot = i;
    }

    let mut skip_turn = skip_mask;
    let mut acted_mask = skip_mask | initial_fled_mask;
    let mut fled_mask = initial_fled_mask;
    let mut toxic_triggered_mask = 0u32;

    // Pre-Pass-0 `Toxic` tick: every already-poisoned non-entering `Animal` (including Ghosts
    // bumped by the Wizard, `[VERIFIED: rt_ai_23]`) ticks `0->1->2->3->4->0` ONCE before Pass 0.
    for &actor_id in &order[..n] {
        if actor_id == 0 || (skip_turn & (1u32 << actor_id)) != 0 {
            continue;
        }
        let Some(cur_idx) = find_actor_slot(state.actor_len as usize, &id_of_slot, actor_id) else {
            continue;
        };
        if state.actors[cur_idx].entering || !state.actors[cur_idx].poisoned {
            continue;
        }
        if state.actors[cur_idx].toxic_counter >= 4 {
            state.actors[cur_idx].toxic_counter = 0;
            if actor_id < 32 {
                toxic_triggered_mask |= 1u32 << actor_id;
            }
        } else {
            state.actors[cur_idx].toxic_counter += 1;
        }
    }

    let mut defenses = PhaseDefenses {
        protect_wand,
        protect_triggered: false,
        cloak_active: false,
        cloak_golden: false,
        cloak_triggered: false,
        ghost_post_attacks: [(0, false); MAX_ACTORS],
        ghost_post_len: 0,
        hazard_queue: [(0, DeferredHazard::Thorns); MAX_ACTORS * 2],
        hazard_len: 0,
    };

    // Pass 0 (Streak Animal Wand priority phase): runs for Hostiles (`2` passes, enabling chained
    // `WandTeleport`/`WandAttack` follow-ups), then Friendlies (`1` pass), BEFORE either faction
    // moves (`[VERIFIED: m2_oracle_batch a4..a7, fac_18..20, stk_05..08, live P0_1..P0_6,
    // G0T10 10/10, CROSS_WAND_FriendFirst/FoeFirst, G13_with_WandHeal, FP0_1..FP0_4]`).
    if state.active_animal_upgrade_count() > 0 {
        for friendly_phase in [false, true] {
            let wand_passes = if friendly_phase { 1 } else { 2 };
            for _wand_pass in 0..wand_passes {
                for &actor_id in &order[..n] {
                    if actor_id == 0
                        || ((skip_turn | fled_mask | toxic_triggered_mask) & (1u32 << actor_id)) != 0
                    {
                        continue;
                    }
                    let Some(cur_idx) =
                        find_actor_slot(state.actor_len as usize, &id_of_slot, actor_id)
                    else {
                        continue;
                    };
                    let a = state.actors[cur_idx];
                    if a.friendly != friendly_phase
                        || a.entering
                        || a.health == 0
                        || a.asleep
                        || a.wand_drained
                    {
                        continue;
                    }
                    let ActorKind::Animal(species) = a.kind else {
                        continue;
                    };
                    let Some(wand_kind) = state.species_wand_upgrade(species) else {
                        continue;
                    };
                    // Adjacent open opposing actor (even `hp == 0` before wave flush) takes priority
                    // over Pass 0 Streak Wand (0 extra `ai_dirs` shuffles, `[VERIFIED: w2_stk_17]`).
                    let adj_melee = Direction::ALL.iter().any(|&d| {
                        edge_wall(&state.h_walls, &state.v_walls, a.position, d) == WallKind::Open
                            && a.position.step(d).is_some_and(|n| {
                                state
                                    .actor_at(n)
                                    .is_some_and(|j| is_opposing_actor(state, a.friendly, j))
                            })
                    });
                    if adj_melee {
                        continue;
                    }
                    state.rng.shuffle(&mut state.ai_dirs);
                    let pierce = state.actor_has_trait(&a, AnimalUpgrade::WandPiercesWalls);
                    if let Some((tiles, len, scanned_mask)) =
                        select_animal_wand_beam(state, cur_idx, wand_kind, pierce, just_slept_mask)
                    {
                        fire_animal_wand(
                            state,
                            cur_idx,
                            species,
                            wand_kind,
                            &tiles[..len],
                            scanned_mask,
                            &mut defenses,
                            &mut just_slept_mask,
                            &mut id_of_slot,
                            trace,
                        );
                        skip_turn |= 1u32 << actor_id;
                        acted_mask |= 1u32 << actor_id;
                    }
                }
            }
        }
    }

    // Unified movement/melee wave loop: enqueues hostiles (`false`) in `order` first, then
    // friendlies (`true`) in `order`, flushing deferred hazards (Thorns/Toxic/FinalizeDeath) at
    // each wave boundary so Foes and Friends resolve in the same wave before trapped retries
    // (`[VERIFIED: z4_ai_11, g003_t006, g004_t012, g005_t006, rt_ai_26, w2_sys_37]`).
    //
    // Passive `EscapeCloak` (`7`): checked AFTER Pass 0 (so `WandDiscardArtifact` can pop
    // it first, `[VERIFIED: stk_07]`), counting only non-skipped adjacent Foes (`[VERIFIED: live g1_Turn9]`),
    // then applied IN `order` inside `try_single_actor` (`[VERIFIED: stk_02]`).
    if protect_wand < 0 {
        let (ca, cg) = crate::artifact::escape_cloak_check(
            state,
            skip_turn | fled_mask | toxic_triggered_mask,
            &id_of_slot,
        );
        defenses.cloak_active = ca;
        defenses.cloak_golden = cg;
    }

    // Queue entries are `(actor_id, is_retry)` stored in a small ring buffer.
    let mut queue = [(0usize, false); MAX_ACTORS];
    let mut head = 0usize;
    let mut qlen = 0usize;
    for friendly_phase in [false, true] {
        for &actor_id in &order[..n] {
            if actor_id == 0 {
                continue;
            }
            if let Some(cur_idx) = find_actor_slot(state.actor_len as usize, &id_of_slot, actor_id)
                && state.actors[cur_idx].friendly == friendly_phase
                && state.actors[cur_idx].health > 0
            {
                if (fled_mask & (1u32 << actor_id)) != 0 {
                    // A Ghost that fled earlier this turn already ticked `Toxic` pre-Pass-0;
                    // queue its deferred damage if it rolled `4 -> 0`, skipping movement/attack.
                    if (toxic_triggered_mask & (1u32 << actor_id)) != 0 {
                        defenses.queue_hazard(actor_id, DeferredHazard::Toxic);
                    }
                    continue;
                }
                queue[qlen] = (actor_id, false);
                qlen += 1;
            }
        }
    }

    let mut wave_remaining = qlen;
    let mut stalled = 0usize;

    while qlen > 0 && stalled < qlen {
        let (actor_id, is_retry) = queue[head];
        head = (head + 1) % MAX_ACTORS;
        qlen -= 1;
        wave_remaining -= 1;

        let progressed = if ((skip_turn | fled_mask) & (1u32 << actor_id)) != 0 {
            true
        } else if let Some(cur_idx) =
            find_actor_slot(state.actor_len as usize, &id_of_slot, actor_id)
            && state.actors[cur_idx].health > 0
        {
            match try_single_actor(
                state,
                cur_idx,
                is_retry,
                &mut defenses,
                just_slept_mask,
                toxic_triggered_mask,
                &mut skip_turn,
                &mut acted_mask,
                &mut fled_mask,
                &mut id_of_slot,
                trace,
            ) {
                ActResult::Done => true,
                ActResult::Trapped => {
                    let tail = (head + qlen) % MAX_ACTORS;
                    queue[tail] = (actor_id, true);
                    qlen += 1;
                    false
                }
            }
        } else {
            true
        };

        if progressed {
            stalled = 0;
        } else {
            stalled += 1;
        }

        // Flush deferred hazards at each wave boundary (resetting `stalled` if any actor died
        // OR moved/teleported away, unblocking trapped actors — `[VERIFIED: rt_ai_26]`).
        if wave_remaining == 0 {
            let len_before = state.actor_len;
            let mask_before = all_actor_mask(state);
            flush_deferred_hazards(state, &mut defenses, &mut id_of_slot, trace);
            if state.actor_len != len_before || all_actor_mask(state) != mask_before {
                stalled = 0;
            }
            wave_remaining = qlen;
        }
    }
    // Flush any remaining deferred hazards (and pending Ghost post-attack shuffles) if the
    // loop stopped mid-wave (`stalled == qlen`).
    flush_deferred_hazards(state, &mut defenses, &mut id_of_slot, trace);

    if state.actors[0].health == 0 {
        state.outcome = Outcome::Lost;
    }

    if defenses.cloak_triggered {
        crate::artifact::consume_escape_cloak(state, trace);
    }

    (defenses.protect_triggered, defenses.cloak_triggered)
}

#[inline]
fn find_actor_slot(len: usize, id_of_slot: &[usize; MAX_ACTORS], target_id: usize) -> Option<usize> {
    id_of_slot[..len].iter().position(|&id| id == target_id)
}
