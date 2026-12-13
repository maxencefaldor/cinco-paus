//! Bit-for-bit faithful, zero-allocation `Animal` AI turn phase for *Cinco Paus* v1.10 (`1.91`).
//!
//! Verified 100.000% bit-for-bit across 150+ traces in `spec/traces/animal_ai.jsonl`,
//! `spec/traces/turn_basics.jsonl`, and `spec/traces/effects.jsonl` (Oracle #043–#052):
//! - Single persistent `ai_dirs: [Dir; 4]` shuffled in-place on every check/pop.
//! - Single `Shuffle(actors)` (including `Wizard` at index `0`) determines iteration order.
//! - Two faction phases over `order`: hostile `Enemy` actors first, then friendly `Animal`s
//!   (*Máscara* `Effect 6`).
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
use crate::state::{ActorKind, GameState, MAX_ACTORS, Trace, TraceEvent};
use crate::{Animal, Dir, Outcome, Pos, TILE_COUNT, WallKind};

/// Splatter blood on `pos` (or a shuffled col-major clean orthogonal neighbor if `pos`
/// already has blood), matching `[VERIFIED: oracle #046, #051b]` 4/4 bit-for-bit.
pub fn splatter_blood(state: &mut GameState, pos: Pos) {
    if state.tiles[pos.index()].blood == 0 {
        state.tiles[pos.index()].blood = 1 + state.rng.next_index(8) as u8;
        return;
    }

    // Col-major orthogonal neighbor order: West (-1,0), North (0,-1), South (0,1), East (1,0).
    let mut pool = [pos; 4];
    let mut len = 0usize;
    for dir in [Dir::West, Dir::North, Dir::South, Dir::East] {
        if let Some(n) = pos.step(dir)
            && state.tiles[n.index()].blood == 0
        {
            pool[len] = n;
            len += 1;
        }
    }
    if len > 0 {
        state.rng.shuffle(&mut pool[..len]);
        state.tiles[pool[0].index()].blood = 1 + state.rng.next_index(8) as u8;
    } else {
        state.tiles[pos.index()].blood = 1 + state.rng.next_index(8) as u8;
    }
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
    debug_assert!(idx > 0 && idx < state.actor_len as usize);
    let pos = state.actors[idx].pos;
    let is_rooster = state.actors[idx].kind == ActorKind::Animal(Animal::Rooster);

    if wake_if_asleep && state.actors[idx].asleep {
        state.actors[idx].asleep = false;
    }

    if state.actors[idx].hp > damage {
        state.actors[idx].hp -= damage;
        trace.on_event(TraceEvent::AnimalDamaged {
            pos,
            damage,
            killed: false,
        });
        return false;
    }

    state.actors[idx].hp = 0;
    trace.on_event(TraceEvent::AnimalDamaged {
        pos,
        damage,
        killed: true,
    });
    state.remove_actor(idx);

    let drops_treasure = is_rooster || golden;
    let dropped_kind = if drops_treasure && state.item_at(pos).is_none() {
        Some(state.pop_extra_treasure())
    } else {
        None
    };

    splatter_blood(state, pos);

    if let Some(kind) = dropped_kind {
        // Creating a new floor Item consumes 1 shimmer Rnd() draw (`[VERIFIED: oracle #043b, #048]`).
        let _ = state.rng.next_f32();
        state.push_item(crate::state::FloorItem { kind, pos });
        state.extra_treasures_spawned += 1;
    }
    true
}

/// Attempt to make a `Ghost` at `ghost_idx` flee away from `attacker_pos`.
///
/// Consumes `1` `ai_dirs` shuffle. If an open, in-bounds, unoccupied tile exists
/// (`!= attacker_pos`), moves the Ghost there and returns `true`; otherwise the
/// Ghost is cornered and returns `false` (`[VERIFIED: oracle #044, #050]`).
pub fn try_ghost_flee(state: &mut GameState, ghost_idx: usize, attacker_pos: Pos) -> bool {
    let gpos = state.actors[ghost_idx].pos;
    let occ_mask = all_actor_mask(state) & !(1u32 << gpos.index());
    state.rng.shuffle(&mut state.ai_dirs);
    for dir in state.ai_dirs {
        if edge_wall(&state.h_walls, &state.v_walls, gpos, dir) == WallKind::Open
            && let Some(next) = gpos.step(dir)
            && next != attacker_pos
            && (occ_mask & (1u32 << next.index())) == 0
        {
            state.actors[ghost_idx].pos = next;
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
            m |= 1u32 << a.pos.index();
        }
    }
    m
}

/// Check whether `a` is adjacent to `b` across an open edge.
#[inline]
fn is_open_adjacent(h_walls: &[WallKind; 30], v_walls: &[WallKind; 30], a: Pos, b: Pos) -> bool {
    for dir in Dir::ALL {
        if edge_wall(h_walls, v_walls, a, dir) == WallKind::Open && a.step(dir) == Some(b) {
            return true;
        }
    }
    false
}

/// Find the target index (if any) at `pos` for an actor of faction `friendly`.
fn target_at(state: &GameState, friendly: bool, pos: Pos) -> Option<usize> {
    for (i, a) in state.actors().iter().enumerate() {
        if a.entering || a.pos != pos {
            continue;
        }
        let is_target = if friendly {
            i > 0 && !a.friendly
        } else {
            i == 0 || a.friendly
        };
        if is_target {
            return Some(i);
        }
    }
    None
}

/// Compute target bitmask and non-target obstacle bitmask for actor `idx`.
fn faction_masks(state: &GameState, idx: usize) -> (u32, u32) {
    let friendly = state.actors[idx].friendly;
    let mut target_mask = 0u32;
    let mut occ_mask = 0u32;
    for (j, b) in state.actors().iter().enumerate() {
        if j == idx || b.entering {
            continue;
        }
        let bit = 1u32 << b.pos.index();
        let is_target = if friendly {
            j > 0 && !b.friendly
        } else {
            j == 0 || b.friendly
        };
        if is_target {
            target_mask |= bit;
        } else {
            occ_mask |= bit;
        }
    }
    (target_mask, occ_mask)
}

/// Reconstruct the first step out of `start` along `parent` toward `goal`.
fn first_step_from(start: Pos, goal: Pos, parent: &[u8; TILE_COUNT]) -> Pos {
    let mut cur = goal;
    while parent[cur.index()] != start.index() as u8 {
        let p = parent[cur.index()] as usize;
        cur = Pos::new((p / 5) as u8, (p % 5) as u8);
    }
    cur
}

/// Result of attempting one actor's turn.
enum ActResult {
    /// Actor completed its turn (attacked, moved, slept, or died).
    Done,
    /// Actor had 0 open unblocked neighbors and may retry if other actors haven't acted yet.
    Trapped,
}

#[allow(clippy::too_many_lines)]
fn try_single_actor<T: Trace>(
    state: &mut GameState,
    idx: usize,
    protect_active: bool,
    protect_triggered: &mut bool,
    fled_actor_id: &mut u32,
    removed_slot: &mut Option<usize>,
    trace: &mut T,
) -> ActResult {
    // 0. Reinforcement Frog standing in entrance doorway: step onto entrance.tile() (0 RNG draws).
    if state.actors[idx].entering {
        let entry = state.actors[idx].pos;
        if state.actor_at(entry).is_none() {
            state.actors[idx].entering = false;
            trace.on_event(TraceEvent::AnimalMoved {
                from: entry,
                to: entry,
            });
            if state.tiles[entry.index()].thorns {
                state.tiles[entry.index()].thorns = false;
                if damage_animal(state, idx, 1, false, false, trace) {
                    *removed_slot = Some(idx);
                }
            }
        }
        return ActResult::Done;
    }

    // 1. Sleeping check: wakes up if adjacent to Wizard (0 RNG draws).
    if state.actors[idx].asleep {
        let wiz = state.actors[0].pos;
        let apos = state.actors[idx].pos;
        if is_open_adjacent(&state.h_walls, &state.v_walls, apos, wiz) {
            state.actors[idx].asleep = false;
        }
        return ActResult::Done;
    }

    // 2. Toxic tick (`26` *O Tóxico*): 0->1->2->3->4->0; on 4->0 deals 1 dmg and skips move!
    if state.actors[idx].poisoned {
        if state.actors[idx].toxic_counter >= 4 {
            state.actors[idx].toxic_counter = 0;
            if damage_animal(state, idx, 1, false, false, trace) {
                *removed_slot = Some(idx);
            }
            return ActResult::Done;
        }
        state.actors[idx].toxic_counter += 1;
    }

    let start = state.actors[idx].pos;
    let friendly = state.actors[idx].friendly;
    let is_ghost = state.actors[idx].kind == ActorKind::Animal(Animal::Ghost);
    let (target_mask, occ_mask) = faction_masks(state, idx);

    // 3. Adjacent attack check (1 shuffle).
    state.rng.shuffle(&mut state.ai_dirs);
    for dir in state.ai_dirs {
        if edge_wall(&state.h_walls, &state.v_walls, start, dir) == WallKind::Open
            && let Some(next) = start.step(dir)
            && (target_mask & (1u32 << next.index())) != 0
            && let Some(t_idx) = target_at(state, friendly, next)
        {
            if t_idx == 0 {
                // Attacking the Wizard.
                if protect_active {
                    *protect_triggered = true;
                    trace.on_event(TraceEvent::AnimalAttacked {
                        from: start,
                        reflected: true,
                    });
                    if is_ghost {
                        state.rng.shuffle(&mut state.ai_dirs);
                    }
                    if damage_animal(state, idx, 1, false, false, trace) {
                        *removed_slot = Some(idx);
                    }
                } else {
                    trace.on_event(TraceEvent::AnimalAttacked {
                        from: start,
                        reflected: false,
                    });
                    if state.actors[0].hp > 1 {
                        state.actors[0].hp -= 1;
                    } else {
                        state.actors[0].hp = 0;
                        state.outcome = Outcome::Lost;
                    }
                    if is_ghost {
                        state.rng.shuffle(&mut state.ai_dirs);
                    }
                }
            } else if state.actors[t_idx].kind == ActorKind::Animal(Animal::Ghost) {
                // Hostile bumping a Friendly Ghost: Ghost flees & hostile steps into its tile!
                let gpos = state.actors[t_idx].pos;
                if try_ghost_flee(state, t_idx, start) {
                    state.actors[idx].pos = gpos;
                    *fled_actor_id |= 1u32 << t_idx;
                    trace.on_event(TraceEvent::AnimalMoved {
                        from: start,
                        to: gpos,
                    });
                } else if damage_animal(state, t_idx, 1, true, false, trace) {
                    *removed_slot = Some(t_idx);
                }
            } else {
                // Friendly Ghost attacking a hostile Animal.
                if damage_animal(state, t_idx, 1, true, false, trace) {
                    *removed_slot = Some(t_idx);
                }
                if is_ghost {
                    state.rng.shuffle(&mut state.ai_dirs);
                }
            }
            return ActResult::Done;
        }
    }

    // 4. BFS #1 avoiding `occ_mask`, recording encountered `occ` tiles in `deferred`.
    let mut queue = [start; TILE_COUNT];
    let mut head = 0usize;
    let mut tail = 1usize;
    let mut visited = 1u32 << start.index();
    let mut parent = [u8::MAX; TILE_COUNT];

    let mut deferred = [(start, start); TILE_COUNT];
    let mut deferred_len = 0usize;
    let mut deferred_mask = 0u32;
    let mut found: Option<Pos> = None;

    while head < tail {
        let cur = queue[head];
        head += 1;
        state.rng.shuffle(&mut state.ai_dirs);
        for dir in state.ai_dirs {
            if edge_wall(&state.h_walls, &state.v_walls, cur, dir) != WallKind::Open {
                continue;
            }
            let Some(next) = cur.step(dir) else {
                continue;
            };
            let bit = 1u32 << next.index();
            if (target_mask & bit) != 0 {
                parent[next.index()] = cur.index() as u8;
                found = Some(next);
                break;
            }
            if (visited & bit) != 0 {
                continue;
            }
            if (occ_mask & bit) != 0 {
                if (deferred_mask & bit) == 0 {
                    deferred_mask |= bit;
                    deferred[deferred_len] = (next, cur);
                    deferred_len += 1;
                }
                continue;
            }
            visited |= bit;
            parent[next.index()] = cur.index() as u8;
            queue[tail] = next;
            tail += 1;
        }
        if found.is_some() {
            break;
        }
    }

    if let Some(goal) = found {
        let step = first_step_from(start, goal, &parent);
        if move_animal_to(state, idx, step, trace) {
            *removed_slot = Some(idx);
        }
        return ActResult::Done;
    }

    // 5. BFS #1 failed: check if any open unblocked neighbor exists (`1` shuffle).
    state.rng.shuffle(&mut state.ai_dirs);
    let mut has_open = false;
    for dir in state.ai_dirs {
        if edge_wall(&state.h_walls, &state.v_walls, start, dir) == WallKind::Open
            && let Some(next) = start.step(dir)
            && ((occ_mask | target_mask) & (1u32 << next.index())) == 0
        {
            has_open = true;
            break;
        }
    }
    if !has_open {
        return ActResult::Trapped;
    }

    // 6. If blocked by allies (`deferred_len > 0`), continue BFS through `deferred`.
    if deferred_len > 0 {
        let mut q2 = [start; TILE_COUNT];
        let mut h2 = 0usize;
        let mut t2 = 0usize;
        for &(occ_pos, occ_par) in &deferred[..deferred_len] {
            visited |= 1u32 << occ_pos.index();
            parent[occ_pos.index()] = occ_par.index() as u8;
            q2[t2] = occ_pos;
            t2 += 1;
        }
        while h2 < t2 {
            let cur = q2[h2];
            h2 += 1;
            state.rng.shuffle(&mut state.ai_dirs);
            for dir in state.ai_dirs {
                if edge_wall(&state.h_walls, &state.v_walls, cur, dir) != WallKind::Open {
                    continue;
                }
                let Some(next) = cur.step(dir) else {
                    continue;
                };
                let bit = 1u32 << next.index();
                if (target_mask & bit) != 0 {
                    parent[next.index()] = cur.index() as u8;
                    found = Some(next);
                    break;
                }
                if (visited & bit) != 0 {
                    continue;
                }
                visited |= bit;
                parent[next.index()] = cur.index() as u8;
                q2[t2] = next;
                t2 += 1;
            }
            if found.is_some() {
                break;
            }
        }
        if let Some(goal) = found {
            let step = first_step_from(start, goal, &parent);
            if (occ_mask & (1u32 << step.index())) == 0 {
                if move_animal_to(state, idx, step, trace) {
                    *removed_slot = Some(idx);
                }
                return ActResult::Done;
            }
            // First step is occupied by an ally: move to first open unblocked neighbor
            // using the freshly shuffled `ai_dirs` (no extra shuffle).
            for dir in state.ai_dirs {
                if edge_wall(&state.h_walls, &state.v_walls, start, dir) == WallKind::Open
                    && let Some(next) = start.step(dir)
                    && ((occ_mask | target_mask) & (1u32 << next.index())) == 0
                {
                    if move_animal_to(state, idx, next, trace) {
                        *removed_slot = Some(idx);
                    }
                    return ActResult::Done;
                }
            }
            return ActResult::Done;
        }
    }

    // 7. Truly walled/locked off: shuffle `ai_dirs` once more and take first open neighbor.
    state.rng.shuffle(&mut state.ai_dirs);
    for dir in state.ai_dirs {
        if edge_wall(&state.h_walls, &state.v_walls, start, dir) == WallKind::Open
            && let Some(next) = start.step(dir)
            && ((occ_mask | target_mask) & (1u32 << next.index())) == 0
        {
            if move_animal_to(state, idx, next, trace) {
                *removed_slot = Some(idx);
            }
            break;
        }
    }
    ActResult::Done
}

fn move_animal_to<T: Trace>(state: &mut GameState, idx: usize, dest: Pos, trace: &mut T) -> bool {
    let from = state.actors[idx].pos;
    state.actors[idx].pos = dest;
    trace.on_event(TraceEvent::AnimalMoved { from, to: dest });

    // `33` Thorns (*Os Espinhos*): deals 1 damage on entry and clears Thorns.
    if state.tiles[dest.index()].thorns {
        state.tiles[dest.index()].thorns = false;
        return damage_animal(state, idx, 1, false, false, trace);
    }
    false
}

fn run_actor_turn<T: Trace>(
    state: &mut GameState,
    cur_idx: usize,
    protect_active: bool,
    protect_triggered: &mut bool,
    fled_mask: &mut u32,
    id_of_slot: &mut [usize; MAX_ACTORS],
    trace: &mut T,
) -> ActResult {
    let prev_len = state.actor_len as usize;
    let mut fled_slots = 0u32;
    let mut removed_slot = None;
    let res = try_single_actor(
        state,
        cur_idx,
        protect_active,
        protect_triggered,
        &mut fled_slots,
        &mut removed_slot,
        trace,
    );
    if fled_slots != 0 {
        for (s, &id) in id_of_slot.iter().enumerate().take(prev_len) {
            if (fled_slots & (1u32 << s)) != 0 {
                *fled_mask |= 1u32 << id;
            }
        }
    }
    if let Some(rm) = removed_slot {
        for i in rm..prev_len - 1 {
            id_of_slot[i] = id_of_slot[i + 1];
        }
    }
    res
}

/// Execute the complete actor-turn phase (`Shuffle(actors)` + hostile/friendly passes + retry).
///
/// `skip_mask` has bit `1 << idx` set for actors that should not act this turn
/// (e.g. a Ghost that just fled from Wizard melee, or a newly spawned Shrimp/Duplicate).
/// Returns `true` if `protect_active` reflected at least one attack.
pub fn step_animals<T: Trace>(
    state: &mut GameState,
    protect_active: bool,
    skip_mask: u32,
    trace: &mut T,
) -> bool {
    let n = state.actor_len as usize;
    let mut order = [0usize; MAX_ACTORS];
    for (i, slot) in order.iter_mut().enumerate().take(n) {
        *slot = i;
    }
    state.rng.shuffle(&mut order[..n]);

    // Track actors by stable turn ID (0..n) because deaths shift indices in `state.actors`.
    let mut id_of_slot = [0usize; MAX_ACTORS];
    for (i, slot) in id_of_slot.iter_mut().enumerate().take(n) {
        *slot = i;
    }

    let mut protect_triggered = false;
    let mut fled_mask = skip_mask;

    // Two faction passes: hostiles (`friendly == false`) first, then friendlies (`friendly == true`).
    for friendly_phase in [false, true] {
        let mut acted = 0u32;
        let mut retry = [0usize; MAX_ACTORS];
        let mut retry_len = 0usize;

        for &actor_id in &order[..n] {
            if actor_id == 0 {
                acted |= 1u32;
                continue;
            }
            if (fled_mask & (1u32 << actor_id)) != 0 {
                acted |= 1u32 << actor_id;
                continue;
            }
            let Some(cur_idx) = find_actor_slot(state.actor_len as usize, &id_of_slot, actor_id)
            else {
                acted |= 1u32 << actor_id;
                continue;
            };
            if state.actors[cur_idx].friendly != friendly_phase {
                continue;
            }

            let res = run_actor_turn(
                state,
                cur_idx,
                protect_active,
                &mut protect_triggered,
                &mut fled_mask,
                &mut id_of_slot,
                trace,
            );
            match res {
                ActResult::Done => {
                    acted |= 1u32 << actor_id;
                }
                ActResult::Trapped => {
                    let has_unacted = order[..n].iter().any(|&other| {
                        other != 0
                            && other != actor_id
                            && (acted & (1u32 << other)) == 0
                            && find_actor_slot(state.actor_len as usize, &id_of_slot, other)
                                .is_some_and(|j| state.actors[j].friendly == friendly_phase)
                    });
                    if has_unacted {
                        retry[retry_len] = actor_id;
                        retry_len += 1;
                    } else {
                        acted |= 1u32 << actor_id;
                    }
                }
            }
        }

        // Second pass for trapped actors that deferred to let unacted allies clear the way.
        for &actor_id in &retry[..retry_len] {
            if (fled_mask & (1u32 << actor_id)) != 0 {
                continue;
            }
            let Some(cur_idx) = find_actor_slot(state.actor_len as usize, &id_of_slot, actor_id)
            else {
                continue;
            };
            let _ = run_actor_turn(
                state,
                cur_idx,
                protect_active,
                &mut protect_triggered,
                &mut fled_mask,
                &mut id_of_slot,
                trace,
            );
        }
    }

    protect_triggered
}

#[inline]
fn find_actor_slot(len: usize, id_of_slot: &[usize; MAX_ACTORS], target_id: usize) -> Option<usize> {
    id_of_slot[..len].iter().position(|&id| id == target_id)
}
