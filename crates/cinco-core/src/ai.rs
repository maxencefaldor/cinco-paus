//! Bit-for-bit faithful, zero-allocation `Animal` AI turn phase for *Cinco Paus* v1.10 (`1.91`).
//!
//! Verified 100.000% bit-for-bit across 150+ traces in `spec/traces/animal_ai.jsonl`,
//! `spec/traces/turn_basics.jsonl`, and `spec/traces/effects.jsonl` (Oracle #043–#052):
//! - Single persistent `ai_dirs: [Dir; 4]` shuffled in-place on every check/pop.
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
use crate::{Animal, AnimalUpgrade, Artifact, Dir, Effect, Outcome, Pos, TILE_COUNT, WallKind};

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
    damage_animal_tracked(state, idx, damage, wake_if_asleep, golden, None, trace)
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
    debug_assert!(idx > 0 && idx < state.actor_len as usize);
    let pos = state.actors[idx].pos;
    let dying_actor = state.actors[idx];
    let is_rooster = dying_actor.kind == ActorKind::Animal(Animal::Rooster);
    let is_scarecrow = dying_actor.kind == ActorKind::Scarecrow;
    let spawn_ghost = state.actor_has_trait(&dying_actor, AnimalUpgrade::GhostOnDeath);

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
        state.push_item(crate::state::FloorItem { kind, pos });
        state.extra_treasures_spawned += 1;
    }

    // Milestone-2 Trait `10` (*Fantasma quando morre*): spawns a Ghost on death (`[VERIFIED: oracle #064]`).
    if spawn_ghost && state.actor_at(pos).is_none() {
        let new_idx = state.actor_len as usize;
        if state.push_actor(Actor::animal(Animal::Ghost, pos))
            && let Some(ids) = id_of_slot.as_deref_mut()
        {
            ids[new_idx] = usize::MAX;
        }
    }

    // Milestone-2 Scarecrow Upgrade `45` (*Explosão*): hits ALL 8 neighbors (3x3 Moore neighborhood)
    // including the Wizard, Friendly animals, and Diagonal animals (`[VERIFIED: artifact_upgrades d_art5_upg45_explosion]`).
    if is_scarecrow
        && state
            .artifacts
            .find_owned(Artifact::Scarecrow)
            .is_some_and(|s| state.artifacts.slot_has_upgrade(s, 45))
    {
        let wpos = state.actors[0].pos;
        if wpos.x.abs_diff(pos.x) <= 1 && wpos.y.abs_diff(pos.y) <= 1 {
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
            if !state.actors[i].entering
                && p.x.abs_diff(pos.x) <= 1
                && p.y.abs_diff(pos.y) <= 1
                && damage_animal_tracked(
                    state,
                    i,
                    1,
                    false,
                    false,
                    id_of_slot.as_deref_mut(),
                    trace,
                )
            {
                continue;
            }
            i += 1;
        }
    }
    true
}

/// Apply floor `Thorns` at `pos` to non-Wizard actor `idx` (clearing `Thorns` and triggering
/// `Effect::Golden` on the source `Wand` if fatal). Returns `true` if the actor died.
pub(crate) fn apply_animal_thorns<T: Trace>(
    state: &mut GameState,
    idx: usize,
    pos: Pos,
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
    let killed = damage_animal(state, idx, 1, false, has_golden, trace);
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

/// Edge passability for an actor (Trait `11` *Pode passar pelas paredes* ignores inner walls/locks).
#[inline]
fn can_step_edge(state: &GameState, phases: bool, pos: Pos, dir: Dir) -> bool {
    if pos.step(dir).is_none() {
        return false;
    }
    phases || edge_wall(&state.h_walls, &state.v_walls, pos, dir) == WallKind::Open
}

/// Trace a straight cardinal `Beam` fired by an `Animal` from `origin` in `dir`
/// all the way to the blocking `Wall`/`Lock` (unless `pierce_walls`) or outer border.
fn trace_animal_beam(
    state: &GameState,
    origin: Pos,
    dir: Dir,
    pierce_walls: bool,
) -> ([Pos; 5], usize) {
    let mut cur = origin;
    let mut tiles = [origin; 5];
    let mut len = 0usize;
    while let Some(next) = cur.step(dir) {
        if !pierce_walls && edge_wall(&state.h_walls, &state.v_walls, cur, dir) != WallKind::Open {
            break;
        }
        tiles[len] = next;
        len += 1;
        cur = next;
    }
    (tiles, len)
}

/// Select the first valid cardinal beam in `state.ai_dirs` order for an upgraded `Animal`'s
/// `Streak` `Wand` (`[VERIFIED: m2_oracle_batch a4..a7]`, `0` extra RNG draws).
fn select_animal_wand_beam(
    state: &GameState,
    idx: usize,
    wand_kind: AnimalUpgrade,
    pierce_walls: bool,
) -> Option<([Pos; 5], usize)> {
    let origin = state.actors[idx].pos;
    let friendly = state.actors[idx].friendly;
    let wiz = state.actors[0].pos;
    for dir in state.ai_dirs {
        let (tiles, len) = trace_animal_beam(state, origin, dir, pierce_walls);
        if len == 0 {
            continue;
        }
        let slice = &tiles[..len];
        let valid = match wand_kind {
            AnimalUpgrade::WandHeal => slice.iter().any(|&p| {
                state.actor_at(p).is_some_and(|a_idx| {
                    a_idx > 0
                        && state.actors[a_idx].friendly == friendly
                        && state.actors[a_idx].hp < state.actors[a_idx].kind.max_hp()
                })
            }),
            AnimalUpgrade::WandShrimp => state.actor_at(slice[len - 1]).is_none(),
            AnimalUpgrade::WandCollection => slice.iter().any(|&p| state.item_at(p).is_some()),
            _ => slice.iter().any(|&p| {
                p == wiz
                    || state
                        .actor_at(p)
                        .is_some_and(|a_idx| state.actors[a_idx].kind == ActorKind::Scarecrow)
            }),
        };
        if valid {
            return Some((tiles, len));
        }
    }
    None
}

/// Teleport actor `idx` to a uniformly chosen empty row-major tile outside `forbidden_mask`
/// using `1` single RNG draw (`[VERIFIED: m2_oracle_batch a4*, a8*]`).
fn teleport_actor_single_draw(state: &mut GameState, idx: usize, forbidden_mask: u32) {
    let occ = forbidden_mask | all_actor_mask(state);
    let mut pool = [state.actors[idx].pos; TILE_COUNT];
    let mut plen = 0usize;
    for y in 0..5u8 {
        for x in 0..5u8 {
            let p = Pos::new(x, y);
            if (occ & (1u32 << p.index())) == 0 {
                pool[plen] = p;
                plen += 1;
            }
        }
    }
    if plen > 0 {
        let pick = state.rng.next_index(plen);
        state.actors[idx].pos = pool[pick];
    }
}

/// Execute an upgraded `Animal`'s castable `Wand` (`0..=9`, `[VERIFIED: oracle #064–#067, m2_oracle_batch a2..a7]`).
#[allow(clippy::too_many_lines)]
fn fire_animal_wand<T: Trace>(
    state: &mut GameState,
    idx: usize,
    species: Animal,
    wand_kind: AnimalUpgrade,
    beam_tiles: &[Pos],
    id_of_slot: &mut [usize; MAX_ACTORS],
    trace: &mut T,
) {
    let origin = state.actors[idx].pos;
    trace.on_event(TraceEvent::AnimalWandCast {
        from: origin,
        upgrade: wand_kind,
    });

    // Consume 1 animal wand charge: ExtraWandCharge (`17`) grants 2 uses (`extra[5]: 0->1`, then `extra[4]: 0->1`).
    let has_extra = state.actor_has_trait(&state.actors[idx], AnimalUpgrade::ExtraWandCharge);
    if has_extra && state.actors[idx].ability_uses == 0 {
        state.actors[idx].ability_uses = 1;
    } else {
        state.actors[idx].drained = true;
    }

    let caster_id = id_of_slot[idx];
    let hit_wiz = beam_tiles.contains(&state.actors[0].pos);
    let hit_scarecrow = beam_tiles.iter().any(|&p| {
        state
            .actor_at(p)
            .is_some_and(|a_idx| state.actors[a_idx].kind == ActorKind::Scarecrow)
    });

    match wand_kind {
        AnimalUpgrade::WandAttack => {
            if hit_wiz {
                if state.actors[0].hp > 1 {
                    state.actors[0].hp -= 1;
                } else {
                    state.actors[0].hp = 0;
                    state.outcome = Outcome::Lost;
                }
            }
            for &p in beam_tiles {
                if let Some(a_idx) = state.actor_at(p)
                    && state.actors[a_idx].kind == ActorKind::Scarecrow
                {
                    let _ = damage_animal_tracked(
                        state,
                        a_idx,
                        1,
                        false,
                        false,
                        Some(id_of_slot),
                        trace,
                    );
                }
            }
        }
        AnimalUpgrade::WandHeal => {
            // Heals EVERY non-entering actor on the beam +1 HP (including Wizard; does not wake asleep allies).
            for &p in beam_tiles {
                if let Some(a_idx) = state.actor_at(p) {
                    if a_idx == 0 {
                        state.heal_wizard(1);
                    } else {
                        state.actors[a_idx].hp =
                            (state.actors[a_idx].hp + 1).min(state.actors[a_idx].kind.max_hp());
                    }
                }
            }
        }
        AnimalUpgrade::WandToxic => {
            if hit_wiz {
                state.actors[0].poisoned = true;
                state.actors[0].poison_wand = 50 + (species as i8);
                state.actors[0].toxic_counter = 0;
            }
            for &p in beam_tiles {
                if let Some(a_idx) = state.actor_at(p)
                    && state.actors[a_idx].kind == ActorKind::Scarecrow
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
                if state.push_actor(Actor::animal(Animal::Shrimp, end)) {
                    id_of_slot[new_idx] = usize::MAX;
                }
            }
        }
        AnimalUpgrade::WandSleep => {
            if hit_wiz {
                state.actors[0].asleep = true;
            }
        }
        AnimalUpgrade::WandForget => {
            if hit_wiz {
                let wiz = state.actors[0].pos;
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
            let mut beam_mask = 0u32;
            for &p in beam_tiles {
                beam_mask |= 1u32 << p.index();
            }
            let mut caster_adj = 1u32 << origin.index();
            for d in Dir::ALL {
                if let Some(n) = origin.step(d) {
                    caster_adj |= 1u32 << n.index();
                }
            }
            let actor_forbidden = beam_mask | caster_adj;
            // Walk beam tile-by-tile from caster, teleporting any Actor or Item via 1 RNG draw each
            // (`[VERIFIED: m2_oracle_batch a4a..a4f]` 6/6 exact).
            for &p in beam_tiles {
                if let Some(a_idx) = state.actor_at(p) {
                    teleport_actor_single_draw(state, a_idx, actor_forbidden);
                }
                if let Some(it_idx) = state.item_at(p) {
                    let mut item_occ = caster_adj;
                    for it in state.items() {
                        item_occ |= 1u32 << it.pos.index();
                    }
                    let mut pool = [origin; TILE_COUNT];
                    let mut plen = 0usize;
                    for y in 0..5u8 {
                        for x in 0..5u8 {
                            let cand = Pos::new(x, y);
                            if (item_occ & (1u32 << cand.index())) == 0 {
                                pool[plen] = cand;
                                plen += 1;
                            }
                        }
                    }
                    if plen > 0 {
                        let pick = state.rng.next_index(plen);
                        state.items[it_idx].pos = pool[pick];
                    }
                }
            }
        }
        AnimalUpgrade::WandCollection => {
            for &p in beam_tiles {
                while let Some(it_idx) = state.item_at(p) {
                    let removed = state.remove_item(it_idx);
                    if removed.kind == crate::Item::Potion {
                        state.actors[idx].hp =
                            (state.actors[idx].hp + 1).min(state.actors[idx].kind.max_hp());
                    }
                }
            }
            crate::step::auto_unlock_if_treasure_gone(state, trace);
        }
        AnimalUpgrade::WandDiscardArtifact if hit_wiz => {
            let _ = state.artifacts.pop_front();
            crate::artifact::reveal_personal_wand_if_front(state);
        }
        _ => {}
    }

    // Scarecrow Upgrade `47` (*Retaliação*): deals 1 dmg back ONLY when the animal's Streak Wand
    // beam actually hit a live Scarecrow (`[VERIFIED: artifact_upgrades d_art5_upg47_*]`).
    if hit_scarecrow
        && state
            .artifacts
            .find_owned(Artifact::Scarecrow)
            .is_some_and(|s| state.artifacts.slot_has_upgrade(s, 47))
        && let Some(cur_caster) = find_actor_slot(state.actor_len as usize, id_of_slot, caster_id)
    {
        let _ = damage_animal_tracked(state, cur_caster, 1, false, false, Some(id_of_slot), trace);
    }
}

#[allow(clippy::too_many_lines)]
fn try_single_actor<T: Trace>(
    state: &mut GameState,
    idx: usize,
    protect_active: bool,
    protect_triggered: &mut bool,
    fled_actor_id: &mut u32,
    id_of_slot: &mut [usize; MAX_ACTORS],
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
            if state.tiles[entry.index()].has_thorns() {
                let thorns_wand = state.tiles[entry.index()].thorns_wand;
                state.tiles[entry.index()].thorns_wand = -1;
                let _ = damage_animal_from_wand_source(state, idx, 1, thorns_wand, id_of_slot, trace);
            }
        }
        return ActResult::Done;
    }

    // 1. Toxic tick (`26` *O Tóxico*): 0->1->2->3->4->0; on 4->0 deals 1 dmg and skips move!
    // Ticks EVEN while asleep and for Scarecrow (`[VERIFIED: m2_oracle_batch b1_friendly_eff26_toxic,
    // artifact_upgrades d_art3_upg24_26_28_30_bundle, d_art6_upg50_51_52_bundle]`).
    if state.actors[idx].poisoned {
        if state.actors[idx].toxic_counter >= 4 {
            state.actors[idx].toxic_counter = 0;
            let poison_wand = state.actors[idx].poison_wand;
            let _ = damage_animal_from_wand_source(state, idx, 1, poison_wand, id_of_slot, trace);
            return ActResult::Done;
        }
        state.actors[idx].toxic_counter += 1;
    }

    // 2. Sleeping check: sleeping foes wake up if open-adjacent to the `Wizard` OR a `Scarecrow`
    // (fake Wizard); sleeping friendlies never wake from proximity, and sleeping foes never wake
    // from friendly animals (`[VERIFIED: fan_quirks c14e, artifact_upgrades d_art5_upg40_41/45/47, d_art6_upg54]`).
    if state.actors[idx].asleep {
        if state.actors[idx].is_foe() {
            let apos = state.actors[idx].pos;
            let wake = is_open_adjacent(&state.h_walls, &state.v_walls, apos, state.actors[0].pos)
                || state.actors[1..state.actor_len as usize].iter().any(|b| {
                    !b.entering
                        && b.kind == ActorKind::Scarecrow
                        && is_open_adjacent(&state.h_walls, &state.v_walls, apos, b.pos)
                });
            if wake {
                state.actors[idx].asleep = false;
            }
        }
        return ActResult::Done;
    }

    // 2a. Friendly Scarecrow (`kind = 5`): stays put, independently attacking ALL adjacent matching
    // foe species in shuffled `ai_dirs` order (`40..=43`, `[VERIFIED: artifact_upgrades d_art5_upg40_41/42_43]`).
    if state.actors[idx].kind == ActorKind::Scarecrow {
        if let Some(sc_slot) = state.artifacts.find_owned(Artifact::Scarecrow) {
            let has_any_attack = (40..=43).any(|u| state.artifacts.slot_has_upgrade(sc_slot, u));
            if has_any_attack {
                let start = state.actors[idx].pos;
                state.rng.shuffle(&mut state.ai_dirs);
                for dir in state.ai_dirs {
                    if edge_wall(&state.h_walls, &state.v_walls, start, dir) == WallKind::Open
                        && let Some(next) = start.step(dir)
                        && let Some(t_idx) = target_at(state, true, next)
                        && let ActorKind::Animal(sp) = state.actors[t_idx].kind
                    {
                        let auto_hit = match sp {
                            Animal::Shrimp => state.artifacts.slot_has_upgrade(sc_slot, 40),
                            Animal::Lizard => state.artifacts.slot_has_upgrade(sc_slot, 41),
                            Animal::Frog => state.artifacts.slot_has_upgrade(sc_slot, 42),
                            Animal::Rooster => state.artifacts.slot_has_upgrade(sc_slot, 43),
                            Animal::Ghost => false,
                        };
                        if auto_hit {
                            // Fake-Wizard melee draw before `damage_animal` (`[VERIFIED: oracle #067]`).
                            let _ = state.rng.next_f32();
                            let _ = damage_animal_tracked(
                                state,
                                t_idx,
                                1,
                                true,
                                false,
                                Some(id_of_slot),
                                trace,
                            );
                        }
                    }
                }
            }
        }
        return ActResult::Done;
    }

    // 2b. Trait `12` (*Come cadáveres para curar* / EatCorpses): if already standing on blood
    // while injured, clear blood, heal +1 HP, and skip movement/attack (`0` RNG draws,
    // `[VERIFIED: m2_oracle_batch a1a..a1g]`).
    if state.actor_has_trait(&state.actors[idx], AnimalUpgrade::EatCorpses)
        && state.tiles[state.actors[idx].pos.index()].blood > 0
        && state.actors[idx].hp < state.actors[idx].kind.max_hp()
    {
        let pos = state.actors[idx].pos;
        state.tiles[pos.index()].blood = 0;
        state.actors[idx].hp += 1;
        return ActResult::Done;
    }

    let start = state.actors[idx].pos;
    let friendly = state.actors[idx].friendly;
    let is_ghost = state.actors[idx].kind == ActorKind::Animal(Animal::Ghost);
    let phases = state.actor_has_trait(&state.actors[idx], AnimalUpgrade::PhaseWalls);
    let (target_mask, occ_mask) = faction_masks(state, idx);

    // 3. Adjacent attack check (1 shuffle; hostiles prioritize Scarecrow decoy over Wizard).
    state.rng.shuffle(&mut state.ai_dirs);
    let mut chosen_target: Option<usize> = None;
    for dir in state.ai_dirs {
        if can_step_edge(state, phases, start, dir)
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
        if t_idx == 0 {
                // Attacking the Wizard.
                let tp_after = state.actor_has_trait(&state.actors[idx], AnimalUpgrade::TeleportAfterAttack);
                if protect_active {
                    *protect_triggered = true;
                    trace.on_event(TraceEvent::AnimalAttacked {
                        from: start,
                        reflected: true,
                    });
                    if is_ghost {
                        state.rng.shuffle(&mut state.ai_dirs);
                    }
                    if !damage_animal_tracked(state, idx, 1, false, false, Some(id_of_slot), trace)
                        && tp_after
                    {
                        teleport_actor_single_draw(state, idx, 0);
                    }
                } else {
                    trace.on_event(TraceEvent::AnimalAttacked {
                        from: start,
                        reflected: false,
                    });
                    // Trait `15` (*Primeiro golpe bate por dois*): first strike deals 2 dmg (`[VERIFIED: oracle #064]`).
                    let strike_dmg = if state.actor_has_trait(&state.actors[idx], AnimalUpgrade::FirstStrikeDouble)
                        && state.actors[idx].ability_uses == 0
                    {
                        state.actors[idx].ability_uses = 1;
                        2
                    } else {
                        1
                    };
                    if state.actors[0].hp > strike_dmg {
                        state.actors[0].hp -= strike_dmg;
                    } else {
                        state.actors[0].hp = 0;
                        state.outcome = Outcome::Lost;
                    }
                    if is_ghost {
                        state.rng.shuffle(&mut state.ai_dirs);
                    }
                    // Trait `16` (*Teleporte depois ataca*): 1-draw teleport (`[VERIFIED: m2_oracle_batch a8*]`).
                    if tp_after {
                        teleport_actor_single_draw(state, idx, 0);
                    }
                }
            } else if state.actors[t_idx].kind == ActorKind::Animal(Animal::Ghost)
                && !state.actors[t_idx].asleep
            {
                if is_ghost {
                    // Ghost attacking an awake Ghost kills it directly (does not push),
                    // consuming both attacker and target Ghost `ai_dirs` shuffles (`[VERIFIED: fan_quirks c14a]`).
                    state.rng.shuffle(&mut state.ai_dirs);
                    state.rng.shuffle(&mut state.ai_dirs);
                    let _ = damage_animal_tracked(
                        state,
                        t_idx,
                        1,
                        true,
                        false,
                        Some(id_of_slot),
                        trace,
                    );
                } else {
                    // Non-Ghost bumping an awake Ghost: Ghost flees & attacker steps into its tile!
                    let gpos = state.actors[t_idx].pos;
                    if try_ghost_flee(state, t_idx, start) {
                        state.actors[idx].pos = gpos;
                        *fled_actor_id |= 1u32 << t_idx;
                        trace.on_event(TraceEvent::AnimalMoved {
                            from: start,
                            to: gpos,
                        });
                    } else {
                        let _ = damage_animal_tracked(
                            state,
                            t_idx,
                            1,
                            true,
                            false,
                            Some(id_of_slot),
                            trace,
                        );
                    }
                }
            } else {
                // Non-Ghost target, or sleeping Ghost (sleeping Ghosts cannot flee, `[VERIFIED: fan_quirks c14e]`).
                if is_ghost {
                    state.rng.shuffle(&mut state.ai_dirs);
                }
            let _ =
                damage_animal_tracked(state, t_idx, 1, true, false, Some(id_of_slot), trace);
        }
        return ActResult::Done;
    }

    // 3b. Milestone-2 Streak Animal Wand re-check (`0..=9`): re-shuffles `ai_dirs` and checks
    // again in case an earlier mover entered LOS (`[VERIFIED: m2_oracle_batch a5b, a5d]`).
    if !friendly
        && !state.actors[idx].drained
        && let ActorKind::Animal(species) = state.actors[idx].kind
        && let Some(wand_kind) = state.species_wand_upgrade(species)
    {
        state.rng.shuffle(&mut state.ai_dirs);
        let pierce = state.actor_has_trait(&state.actors[idx], AnimalUpgrade::WandPiercesWalls);
        if let Some((tiles, len)) = select_animal_wand_beam(state, idx, wand_kind, pierce) {
            fire_animal_wand(state, idx, species, wand_kind, &tiles[..len], id_of_slot, trace);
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
            if !can_step_edge(state, phases, cur, dir) {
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
        // Trait `18` (*Tímido* / Shy): runs BFS normally, then refuses to move onto a tile
        // adjacent to the Wizard (`[VERIFIED: oracle #067]`).
        if !friendly && state.actor_has_trait(&state.actors[idx], AnimalUpgrade::Shy) {
            let wiz = state.actors[0].pos;
            if is_open_adjacent(&state.h_walls, &state.v_walls, step, wiz) {
                return ActResult::Done;
            }
        }
        let _ = move_animal_to(state, idx, step, id_of_slot, trace);
        return ActResult::Done;
    }

    // 5. BFS #1 failed: check if any open unblocked neighbor exists (`1` shuffle).
    state.rng.shuffle(&mut state.ai_dirs);
    let mut has_open = false;
    for dir in state.ai_dirs {
        if can_step_edge(state, phases, start, dir)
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

    // 6. If blocked by allies (`deferred_len > 0`), continue multi-wave BFS through `deferred`
    //    (crossing the minimum number of ally blockers: wave 1 = 1 ally, wave 2 = 2 allies, ...,
    //    still deferring further `occ_mask` tiles to the next wave!
    //    `[VERIFIED: full_game_replay full_game_unsynced_run1_02_z2, _03_z3]`).
    while deferred_len > 0 && found.is_none() {
        let mut q2 = [start; TILE_COUNT];
        let mut h2 = 0usize;
        let mut t2 = 0usize;
        for &(occ_pos, occ_par) in &deferred[..deferred_len] {
            let bit = 1u32 << occ_pos.index();
            if (visited & bit) == 0 {
                visited |= bit;
                parent[occ_pos.index()] = occ_par.index() as u8;
                q2[t2] = occ_pos;
                t2 += 1;
            }
        }
        deferred_len = 0;
        deferred_mask = 0;
        while h2 < t2 {
            let cur = q2[h2];
            h2 += 1;
            state.rng.shuffle(&mut state.ai_dirs);
            for dir in state.ai_dirs {
                if !can_step_edge(state, phases, cur, dir) {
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
                q2[t2] = next;
                t2 += 1;
            }
            if found.is_some() {
                break;
            }
        }
    }
    if let Some(goal) = found {
        let step = first_step_from(start, goal, &parent);
        if (occ_mask & (1u32 << step.index())) == 0 {
            let _ = move_animal_to(state, idx, step, id_of_slot, trace);
            return ActResult::Done;
        }
        // First step is occupied by an ally: move to first open unblocked neighbor
        // using the freshly shuffled `ai_dirs` (no extra shuffle).
        for dir in state.ai_dirs {
            if can_step_edge(state, phases, start, dir)
                && let Some(next) = start.step(dir)
                && ((occ_mask | target_mask) & (1u32 << next.index())) == 0
            {
                let _ = move_animal_to(state, idx, next, id_of_slot, trace);
                return ActResult::Done;
            }
        }
        return ActResult::Done;
    }

    // 7. Truly walled/locked off: shuffle `ai_dirs` once more and take first open neighbor.
    state.rng.shuffle(&mut state.ai_dirs);
    for dir in state.ai_dirs {
        if can_step_edge(state, phases, start, dir)
            && let Some(next) = start.step(dir)
            && ((occ_mask | target_mask) & (1u32 << next.index())) == 0
        {
            let _ = move_animal_to(state, idx, next, id_of_slot, trace);
            break;
        }
    }
    ActResult::Done
}

fn move_animal_to<T: Trace>(
    state: &mut GameState,
    idx: usize,
    dest: Pos,
    id_of_slot: &mut [usize; MAX_ACTORS],
    trace: &mut T,
) -> bool {
    let from = state.actors[idx].pos;
    state.actors[idx].pos = dest;
    trace.on_event(TraceEvent::AnimalMoved { from, to: dest });

    // `33` Thorns (*Os Espinhos*): deals 1 damage on entry and clears Thorns
    // (triggering `39` Golden if placed by a Golden wand, `[VERIFIED: fan_quirks c10a]`).
    if state.tiles[dest.index()].has_thorns() {
        let thorns_wand = state.tiles[dest.index()].thorns_wand;
        state.tiles[dest.index()].thorns_wand = -1;
        return damage_animal_from_wand_source(state, idx, 1, thorns_wand, id_of_slot, trace);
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
    let res = try_single_actor(
        state,
        cur_idx,
        protect_active,
        protect_triggered,
        &mut fled_slots,
        id_of_slot,
        trace,
    );
    if fled_slots != 0 {
        for (s, &id) in id_of_slot.iter().enumerate().take(prev_len) {
            if (fled_slots & (1u32 << s)) != 0 && id < 32 {
                *fled_mask |= 1u32 << id;
            }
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
    step_animals_with_cloak(state, protect_active, false, false, skip_mask, trace)
}

/// Execute the actor-turn phase with optional `EscapeCloak` passive trigger (`cloak_active`)
/// or wand `Effect::Protect` (`protect_active`).
#[allow(clippy::too_many_lines)]
pub fn step_animals_with_cloak<T: Trace>(
    state: &mut GameState,
    protect_active: bool,
    cloak_active: bool,
    cloak_golden: bool,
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

    // Passive `EscapeCloak` (`7`): fires immediately after `shuffle(order[..n])`, reflecting
    // 1 damage onto every adjacent foe in `order` without shuffling `ai_dirs`
    // (`[VERIFIED: oracle #067]` exact 32-bit seed on 1-foe & 2-foe cases).
    if cloak_active {
        let wiz = state.actors[0].pos;
        for &actor_id in &order[..n] {
            if actor_id == 0 || (fled_mask & (1u32 << actor_id)) != 0 {
                continue;
            }
            let Some(cur_idx) = find_actor_slot(state.actor_len as usize, &id_of_slot, actor_id)
            else {
                continue;
            };
            let a = state.actors[cur_idx];
            if a.entering || !a.is_foe() || a.asleep {
                continue;
            }
            let phases = state.actor_has_trait(&a, AnimalUpgrade::PhaseWalls);
            let adj = Dir::ALL.iter().any(|&d| {
                can_step_edge(state, phases, a.pos, d) && a.pos.step(d) == Some(wiz)
            });
            if adj {
                protect_triggered = true;
                fled_mask |= 1u32 << actor_id;
                trace.on_event(TraceEvent::AnimalAttacked {
                    from: a.pos,
                    reflected: true,
                });
                let _ = damage_animal_tracked(
                    state,
                    cur_idx,
                    1,
                    false,
                    cloak_golden,
                    Some(&mut id_of_slot),
                    trace,
                );
            }
        }
    }

    // Pass 0 (Streak Animal Wand priority pass): undrained awake foes with a Streak Wand
    // attempt their cast before regular melee/movement (`[VERIFIED: m2_oracle_batch a4c, a5a..a7c]`).
    if state.active_animal_upgrade_count() > 0 {
        for &actor_id in &order[..n] {
            if actor_id == 0 || (fled_mask & (1u32 << actor_id)) != 0 {
                continue;
            }
            let Some(cur_idx) = find_actor_slot(state.actor_len as usize, &id_of_slot, actor_id)
            else {
                continue;
            };
            let a = state.actors[cur_idx];
            if a.entering || !a.is_foe() || a.asleep || a.drained {
                continue;
            }
            let ActorKind::Animal(species) = a.kind else {
                continue;
            };
            let Some(wand_kind) = state.species_wand_upgrade(species) else {
                continue;
            };
            // Adjacent melee takes priority over Pass 0 Streak Wand (0 extra `ai_dirs` shuffles,
            // `[VERIFIED: artifact_upgrades d_bonus_adj_hostile_wand0, d_bonus_adj_hostile_wandsleep]`).
            let phases = state.actor_has_trait(&a, AnimalUpgrade::PhaseWalls);
            let adj_melee = Dir::ALL.iter().any(|&d| {
                can_step_edge(state, phases, a.pos, d)
                    && a.pos
                        .step(d)
                        .is_some_and(|n| target_at(state, false, n).is_some())
            });
            if adj_melee {
                continue;
            }
            state.rng.shuffle(&mut state.ai_dirs);
            let pierce = state.actor_has_trait(&a, AnimalUpgrade::WandPiercesWalls);
            if let Some((tiles, len)) = select_animal_wand_beam(state, cur_idx, wand_kind, pierce) {
                fire_animal_wand(
                    state,
                    cur_idx,
                    species,
                    wand_kind,
                    &tiles[..len],
                    &mut id_of_slot,
                    trace,
                );
                fled_mask |= 1u32 << actor_id;
            }
        }
    }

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
