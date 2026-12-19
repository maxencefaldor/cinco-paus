//! Milestone-2 `Artifact`s (`0..=9`), `Artifact` Upgrades (`0..=79`),
//! `SecretDoor` / Secret Room modals, and multi-`Game` `Streak` transitions
//! for *Cinco Paus* v1.10 (`1.91`).

use crate::ai::{
    apply_animal_thorns_skipping_spawn, damage_animal_skipping_spawn, finalize_death_with_blast,
    for_each_scarecrow_blast_victim,
};
use crate::beam::edge_wall;
use crate::effect::sample_slot;
use crate::state::{
    Actor, ActorKind, FloorItem, GameState, MAX_ACTORS, MAX_EXTRA_TREASURES, OwnedArtifact, Tile,
    Trace, TraceEvent, WIZARD_MAX_HEALTH, WandSlot,
};
use crate::step::{
    MAX_SAVINGS_CHARGES, animal_can_act, apply_collected_item, apply_wizard_thorns,
    auto_unlock_if_treasure_gone, carry_following_actors, collect_item_at, is_isolated_wall,
    materialize_warped, nearest_free_tile, new_game_with_entrance, recharge_wand,
    resolve_wizard_sleep, reveal_random_slot, run_animal_phase, spawn_extra_treasure, step_cast,
    tick_action_counter, tick_wizard_toxic, unlock_all_locks,
};
use crate::zone;
use crate::{Animal, Artifact, Direction, Door, Item, Outcome, Position, TILE_COUNT, WallKind};

/// Source index written to `strong_right_arm_wand` (`header_15_19[1]`) or `poison_wand` (`extra[1]`)
/// for an `Artifact` in owned `slot` (`0..5` -> `6..=10`, outside `wands[0..6]`,
/// `[VERIFIED: artifact_upgrades d_art3_upg26_slot1_sentinel, d_art9_upg72_75_76_78_bundle]`).
#[inline]
const fn artifact_source_sentinel(slot: u8) -> i8 {
    6 + slot as i8
}

/// Execute [`crate::Action::UseArtifactTile`] targeting board tile `pos`.
#[allow(clippy::too_many_lines)]
pub fn use_artifact_tile<T: Trace>(state: &mut GameState, pos: Position, trace: &mut T) -> bool {
    let Some((slot, owned)) = state.artifacts.front() else {
        return false;
    };
    let Some(kind) = owned.kind else {
        return false;
    };

    let mut keep_active = false;
    let mut skip_mask = 0u32;
    let mut just_slept_mask = 0u32;

    match kind {
        Artifact::Haruspex => {
            let (wx, wy) = (pos.x as usize, pos.y as usize);
            let was_revealed = state.wands[wx].slots[wy].revealed;
            // Base Haruspex rejects already-revealed slots unless owning Upgrade `2` (*Esquecer*).
            if was_revealed && !owned.has_upgrade(2) {
                return false;
            }
            let old_eff = state.wands[wx].slots[wy].effect;
            // Upgrade `2` (*Esquecer*): re-rolls ONLY an already-revealed slot, keeping it revealed
            // (`[VERIFIED: artifact_upgrades d_art0_upg2_forget, d_art0_upg2_forget_already_rev]`).
            if was_revealed {
                let cur_slots = state.wands[wx].slots.map(|s| s.effect);
                let next_eff =
                    sample_slot(&mut state.rng, cur_slots, wy, state.has_upgraded_animals);
                state.wands[wx].slots[wy] = WandSlot {
                    effect: next_eff,
                    revealed: true,
                };
            } else {
                state.wands[wx].slots[wy].revealed = true;
            }
            let new_eff = state.wands[wx].slots[wy].effect;

            // Upgrade `3` (*O Arquivo*): reveal all copies on `wands[0..5]` ONLY (never `wands[5]`).
            // Combined with Upgrade `2` on an already-revealed slot, reveals copies of BOTH old & new
            // (`[VERIFIED: artifact_upgrades d_art0_upg3_archive, d_art0_upg2_3_already_rev]`).
            if owned.has_upgrade(3) {
                for w in &mut state.wands[..5] {
                    w.reveal(old_eff);
                    w.reveal(new_eff);
                }
            }
            // Upgrade `1` (*Tesouro Escondido*): at least 3 walls around `pos` -> spawn treasure
            // (`[VERIFIED: pht_37_haruspex_upg1_hidden_4wall]`).
            if owned.has_upgrade(1) {
                let walls = Direction::ALL
                    .iter()
                    .filter(|&&d| {
                        edge_wall(&state.h_walls, &state.v_walls, pos, d) != WallKind::Open
                    })
                    .count();
                if walls >= 3 {
                    let _ = spawn_extra_treasure(state, pos);
                }
            }
            // Upgrade `6` (*O Terremoto*) on center `(2, 2)`: draws its 18 screen-shake floats
            // ONLY when at least one non-entering non-Wizard actor exists, BEFORE Upgrade `4` kills
            // the target animal (`[VERIFIED: art_23, art_24, rt_art_04]`).
            let has_quake_target = state.actors[1..state.actor_len as usize]
                .iter()
                .any(|a| !a.entering && a.health > 0);
            let trigger_quake = owned.has_upgrade(6) && pos == Position::new(2, 2) && has_quake_target;
            if trigger_quake {
                for _ in 0..18 {
                    let _ = state.rng.next_f32();
                }
            }
            // Upgrade `4` (*Alvo Preciso*): kill animal standing on `pos` (skips `Wizard`).
            if owned.has_upgrade(4)
                && let Some(idx) = state.actor_at(pos)
                && idx > 0
            {
                let _ = damage_animal_skipping_spawn(
                    state,
                    idx,
                    u8::MAX,
                    false,
                    false,
                    &mut skip_mask,
                    &mut just_slept_mask,
                    trace,
                );
            }
            // Upgrade `5` (*Abrir*): open all locks.
            if owned.has_upgrade(5) {
                unlock_all_locks(state, trace);
            }
            // Upgrade `6` (*O Terremoto*) damage sweep: hits all pre-existing non-Wizard actors
            // (including Friendly & Scarecrow) for 1 dmg in forward order, finalizing deaths in a
            // breadth-first queue so `GhostOnDeath` Ghosts survive and skip their spawn turn
            // (`[VERIFIED: d_art0_upg6_quake_center, art_23, art_24, w2_art_10]`).
            if trigger_quake {
                let mut dying = [pos; MAX_ACTORS];
                let mut dlen = 0usize;
                for i in 1..state.actor_len as usize {
                    if state.actors[i].entering || state.actors[i].health == 0 {
                        continue;
                    }
                    if state.actors[i].health > 1 {
                        state.actors[i].health -= 1;
                        trace.on_event(TraceEvent::AnimalDamaged {
                            position: state.actors[i].position,
                            damage: 1,
                            killed: false,
                        });
                    } else {
                        state.actors[i].health = 0;
                        if dlen < MAX_ACTORS {
                            dying[dlen] = state.actors[i].position;
                            dlen += 1;
                        }
                    }
                }
                let mut head = 0usize;
                while head < dlen {
                    let dpos = dying[head];
                    head += 1;
                    if let Some(idx) = (1..state.actor_len as usize).find(|&j| {
                        !state.actors[j].entering
                            && state.actors[j].health == 0
                            && state.actors[j].position == dpos
                    }) {
                        let actors_before = state.actor_len;
                        let mut blast_pos: Option<Position> = None;
                        let killed = finalize_death_with_blast(
                            state,
                            idx,
                            u8::MAX,
                            false,
                            false,
                            None,
                            |_, bpos| blast_pos = Some(bpos),
                            trace,
                        );
                        if killed {
                            let low = skip_mask & ((1u32 << idx) - 1);
                            let high = (skip_mask >> (idx + 1)) << idx;
                            skip_mask = low | high;
                            if state.actor_len >= actors_before {
                                skip_mask |= 1u32 << (state.actor_len as usize - 1);
                            }
                        }
                        if let Some(bpos) = blast_pos {
                            for_each_scarecrow_blast_victim(state, bpos, |state, victim_idx| {
                                if state.actors[victim_idx].health > 1 {
                                    state.actors[victim_idx].health -= 1;
                                    trace.on_event(TraceEvent::AnimalDamaged {
                                        position: state.actors[victim_idx].position,
                                        damage: 1,
                                        killed: false,
                                    });
                                } else {
                                    state.actors[victim_idx].health = 0;
                                    if dlen < MAX_ACTORS {
                                        dying[dlen] = state.actors[victim_idx].position;
                                        dlen += 1;
                                    }
                                }
                            });
                        }
                    }
                }
            }
            // Upgrade `7` (*Curar*): heal Wizard +1 HP (curing Wizard Toxic).
            if owned.has_upgrade(7) {
                state.heal_wizard(1);
            }
        }

        Artifact::LongHand => {
            let rooster_target = owned.has_upgrade(8)
                && state.actor_at(pos).is_some_and(|i| {
                    i > 0 && state.actors[i].kind == ActorKind::Animal(Animal::Rooster)
                });
            let existing = state.item_at(pos);
            if existing.is_none() && !rooster_target {
                return false;
            }
            // Collect any pre-existing item on `pos` FIRST (freeing `pos` for the Rooster drop and
            // drawing Book reveals before death blood/shimmer, `[VERIFIED: d_art1_upg8_*, rt_art_07]`),
            // then kill Rooster (+8), then collect its dropped Treasure.
            if let Some(i) = existing {
                let item = state.remove_item(i);
                apply_long_hand_item(state, item, owned, trace);
            }
            // Upgrade `8` (*Morte de Galo*): kill Rooster on `pos` and collect its dropped item.
            if rooster_target
                && let Some(idx) = state.actor_at(pos)
            {
                let _ = damage_animal_skipping_spawn(
                    state,
                    idx,
                    u8::MAX,
                    false,
                    false,
                    &mut skip_mask,
                    &mut just_slept_mask,
                    trace,
                );
            }
            if let Some(i) = state.item_at(pos) {
                let item = state.remove_item(i);
                apply_long_hand_item(state, item, owned, trace);
            }
            // Upgrade `13` (*A Chave*): unlocks all locks AND stores +1 Key (capped at 5)
            // (`[VERIFIED: artifact_upgrades d_art1_upg12_13_14_chest_locked, d_art1_upg13_keys0/5]`).
            if owned.has_upgrade(13) {
                if state.locked_treasure.is_some() {
                    unlock_all_locks(state, trace);
                }
                if state.keys < 5 {
                    state.keys += 1;
                }
            }
            // Upgrade `14` (*Braço Forte*): strengthen next melee strike (`header_15_19[1] = 6 + slot`).
            if owned.has_upgrade(14) {
                state.strong_right_arm_wand = artifact_source_sentinel(slot);
            }
        }

        Artifact::PermutationSphere => {
            let Some(idx) = state.actor_at(pos) else {
                return false;
            };
            if idx == 0 {
                return false;
            }
            let wiz_pos = state.actors[0].position;
            let anim_pos = state.actors[idx].position;
            let anim_kind = state.actors[idx].kind;

            // Swap Wizard and Animal positions (clearing LeftRoot and re-appending BOTH swapped
            // Animal and Wizard to the back of Monkey X's actor list) and relocate any floor Item.
            state.actors[0].rooted_wand = -1;
            let mut swapped = state.remove_actor(idx);
            swapped.position = wiz_pos;
            state.actors[0].position = anim_pos;
            let _ = state.push_actor(swapped);
            state.reappend_wizard();
            let mut swapped_idx = state.actor_len as usize - 1;
            if let Some(it_idx) = state.item_at(anim_pos)
                && state.item_at(wiz_pos).is_none()
            {
                state.items[it_idx].position = wiz_pos;
            }
            trace.on_event(TraceEvent::WizardMoved {
                from: wiz_pos,
                to: anim_pos,
            });

            // Floor Thorns on Wizard's landing tile runs before +24 Heal (deferred mortality);
            // swapped Animal's Thorns runs AFTER `+28/+29/+27` (`[VERIFIED: d_art3_*, rt_art_11, rt_art_12]`).
            apply_wizard_thorns(state, anim_pos);

            if owned.has_upgrade(24) {
                state.heal_wizard(1);
            }
            if owned.has_upgrade(26) && !state.actors[swapped_idx].poisoned {
                state.actors[swapped_idx].poisoned = true;
                state.actors[swapped_idx].poison_wand = artifact_source_sentinel(slot);
                state.actors[swapped_idx].toxic_counter = 0;
            }
            if owned.has_upgrade(28) {
                recharge_random_wand(state);
            }
            // Upgrade `29` (*O Pilar*): make treasure behind EVERY isolated wall bordering `anim_pos`
            // (`[VERIFIED: artifact_upgrades d_art3_upg29_pillar_two_walls, rt_art_12]`).
            if owned.has_upgrade(29) {
                let mut behinds = [anim_pos; 4];
                let mut blen = 0usize;
                for dir in Direction::ALL {
                    if is_isolated_wall(&state.h_walls, &state.v_walls, anim_pos, dir)
                        && let Some(behind) = anim_pos.step(dir)
                        && state.item_at(behind).is_none()
                    {
                        behinds[blen] = behind;
                        blen += 1;
                    }
                }
                let cap = usize::from(
                    MAX_EXTRA_TREASURES.saturating_sub(state.extra_treasures_spawned),
                );
                let n = blen.min(cap);
                let mut kinds = [Item::Gem; 4];
                for slot_kind in kinds.iter_mut().take(n) {
                    *slot_kind = state.pop_extra_treasure();
                }
                for k in (0..n).rev() {
                    let _ = state.rng.next_f32();
                    state.push_item(FloorItem {
                        kind: kinds[k],
                        position: behinds[k],
                    });
                    state.extra_treasures_spawned += 1;
                }
            }
            if owned.has_upgrade(27) {
                kill_mirror_species(
                    state,
                    Some(swapped_idx),
                    anim_kind,
                    &mut skip_mask,
                    &mut just_slept_mask,
                    trace,
                );
                let _ = &mut swapped_idx;
            }
            if let Some(cur_swapped) = state.actor_at(wiz_pos)
                && cur_swapped > 0
            {
                let _ = apply_animal_thorns_skipping_spawn(
                    state,
                    cur_swapped,
                    wiz_pos,
                    &mut skip_mask,
                    &mut just_slept_mask,
                    trace,
                );
            }
            if owned.has_upgrade(30) {
                state.strong_right_arm_wand = artifact_source_sentinel(slot);
            }
            // Upgrade `31` (*Cobrir Caro*): spend 1 Gem to avoid discarding this Artifact.
            if owned.has_upgrade(31) && state.gems > 0 {
                state.gems -= 1;
                keep_active = true;
            }
        }

        Artifact::FrogStatue => {
            let Some(idx) = state.actor_at(pos) else {
                return false;
            };
            if idx == 0 || state.actors[idx].friendly {
                return false;
            }
            let valid = match state.actors[idx].kind {
                ActorKind::Animal(Animal::Frog) => true,
                ActorKind::Animal(Animal::Ghost) => owned.has_upgrade(33),
                ActorKind::Animal(Animal::Lizard) => owned.has_upgrade(34),
                ActorKind::Animal(Animal::Rooster) if owned.has_upgrade(35) && state.gems > 0 => {
                    state.gems -= 1;
                    true
                }
                _ => false,
            };
            if !valid {
                return false;
            }
            let anim_kind = state.actors[idx].kind;
            state.actors[idx].friendly = true;

            if owned.has_upgrade(32) {
                state.strong_right_arm_wand = artifact_source_sentinel(slot);
            }
            // Upgrade `37` (*Duplicar*) -> `39` (*A Energia*) -> `36` (*O Espelho*) -> cloned
            // Animal `Thorns` -> `38` (*Distorção do Tempo*) (`[VERIFIED: art_07/09/10, rt_art_14]`).
            let mut cloned_pos: Option<Position> = None;
            if owned.has_upgrade(37) {
                let mut dirs = Direction::ALL;
                state.rng.shuffle(&mut dirs);
                for d in dirs {
                    if edge_wall(&state.h_walls, &state.v_walls, pos, d) == WallKind::Open
                        && let Some(n) = pos.step(d)
                        && state.actor_at(n).is_none()
                    {
                        let mut copy = state.actors[idx];
                        copy.position = n;
                        if state.push_actor(copy) {
                            cloned_pos = Some(n);
                        }
                        break;
                    }
                }
                if state.extra_treasures_spawned < MAX_EXTRA_TREASURES
                    && let Some(it_idx) = state.item_at(pos)
                {
                    let kind = state.items[it_idx].kind;
                    for d in dirs {
                        if edge_wall(&state.h_walls, &state.v_walls, pos, d) == WallKind::Open
                            && let Some(n) = pos.step(d)
                            && state.item_at(n).is_none()
                        {
                            let _ = state.rng.next_f32();
                            if state.push_item(FloorItem { kind, position: n }) {
                                state.extra_treasures_spawned += 1;
                            }
                            break;
                        }
                    }
                }
            }
            if owned.has_upgrade(39) {
                recharge_random_wand(state);
            }
            if owned.has_upgrade(36) {
                kill_mirror_species(
                    state,
                    Some(idx),
                    anim_kind,
                    &mut skip_mask,
                    &mut just_slept_mask,
                    trace,
                );
            }
            if let Some(cp) = cloned_pos
                && let Some(c_idx) = state.actor_at(cp)
                && c_idx > 0
                && apply_animal_thorns_skipping_spawn(
                    state,
                    c_idx,
                    cp,
                    &mut skip_mask,
                    &mut just_slept_mask,
                    trace,
                )
            {
                cloned_pos = None;
            }
            if owned.has_upgrade(38) {
                // TimeWarp the original friend (and any floor Item on `pos`, leaving any Upgrade 37 duplicate on board).
                if let Some(cur_idx) = state.actor_at(pos) {
                    let friend = state.remove_actor(cur_idx);
                    let wl = state.warped_actor_len as usize;
                    if wl < MAX_ACTORS {
                        state.warped_actors[wl] = friend;
                        state.warped_actor_len += 1;
                    }
                }
                if let Some(it_idx) = state.item_at(pos) {
                    let item = state.remove_item(it_idx);
                    let wl = state.warped_item_len as usize;
                    if wl < crate::state::MAX_ITEMS {
                        state.warped_items[wl] = item;
                        state.warped_item_len += 1;
                    }
                }
            }
            // Compute cloned actor's skip bit AFTER Upgrade 36/38/Thorns removals (`[VERIFIED: art_07]`).
            if let Some(cp) = cloned_pos
                && let Some(c_idx) = state.actor_at(cp)
            {
                skip_mask |= 1u32 << c_idx;
            }
        }

        Artifact::Scarecrow => {
            if state.actor_at(pos).is_some()
                || state.item_at(pos).is_some()
                || state.tiles[pos.index()].has_thorns()
            {
                return false;
            }
            if !state.push_actor(Actor::scarecrow(pos)) {
                return false;
            }
            // Upgrade `46` (*Tesouro*): spawn extra treasure on Scarecrow's tile.
            if owned.has_upgrade(46) {
                let _ = spawn_extra_treasure(state, pos);
            }
        }

        Artifact::Mushrooms => {
            // Without Upgrade `54` (*Curar*), `Scarecrow` & `Wizard` are excluded from Mushrooms
            // (`[VERIFIED: d_art6_core_scarecrow_bridge]`). With `54`, BOTH `Wizard` and `Scarecrow`
            // are traversable, count toward `49`'s `>= 2` adjacent targets, and are healed +1 HP
            // (`[VERIFIED: art_12, art_13]`).
            let is_animal_at = |s: &GameState, p: Position| {
                s.actor_at(p)
                    .is_some_and(|i| i > 0 && matches!(s.actors[i].kind, ActorKind::Animal(_)))
            };
            let through_walls = owned.has_upgrade(48);
            let heal_friends = owned.has_upgrade(54);
            let is_valid_node = |s: &GameState, p: Position| {
                is_animal_at(s, p)
                    || (heal_friends
                        && s.actor_at(p)
                            .is_some_and(|i| i == 0 || s.actors[i].kind == ActorKind::Scarecrow))
            };
            let start_has_animal = is_animal_at(state, pos);

            if !start_has_animal {
                // Upgrade `49` (*Conectar Caro*): empty tile with `gems >= 1` and `>= 2` directly
                // adjacent valid nodes (Animals, plus Wizard/Scarecrow when owning Upgrade `54`).
                if !owned.has_upgrade(49) || state.gems == 0 || state.actor_at(pos).is_some() {
                    return false;
                }
                let direct_adj = Direction::ALL
                    .iter()
                    .filter(|&&d| {
                        (through_walls
                            || edge_wall(&state.h_walls, &state.v_walls, pos, d) == WallKind::Open)
                            && pos.step(d).is_some_and(|n| is_valid_node(state, n))
                    })
                    .count();
                if direct_adj < 2 {
                    return false;
                }
            }

            // Flood-fill connected component in `Direction::ALL` (`W, N, E, S`) order.
            let mut visited = 1u32 << pos.index();
            let mut queue = [pos; TILE_COUNT];
            let mut head = 0usize;
            let mut tail = 1usize;
            let mut hit_tiles = [pos; TILE_COUNT];
            let mut hit_len = 0usize;
            let mut reached_wizard = false;
            let mut scarecrow_tiles = [pos; TILE_COUNT];
            let mut scarecrow_len = 0usize;

            while head < tail {
                let cur = queue[head];
                head += 1;
                if is_animal_at(state, cur) {
                    hit_tiles[hit_len] = cur;
                    hit_len += 1;
                } else if heal_friends && let Some(a_idx) = state.actor_at(cur) {
                    if a_idx == 0 {
                        reached_wizard = true;
                    } else if state.actors[a_idx].kind == ActorKind::Scarecrow {
                        scarecrow_tiles[scarecrow_len] = cur;
                        scarecrow_len += 1;
                    }
                }
                for dir in Direction::ALL {
                    if !through_walls
                        && edge_wall(&state.h_walls, &state.v_walls, cur, dir) != WallKind::Open
                    {
                        continue;
                    }
                    if let Some(next) = cur.step(dir) {
                        let bit = 1u32 << next.index();
                        if (visited & bit) == 0 && is_valid_node(state, next) {
                            visited |= bit;
                            queue[tail] = next;
                            tail += 1;
                        }
                    }
                }
            }
            if hit_len == 0 && !reached_wizard && scarecrow_len == 0 {
                return false;
            }
            if !start_has_animal {
                state.gems -= 1;
            }
            if reached_wizard {
                state.heal_wizard(1);
            }
            let apply_toxic = owned.has_upgrade(50);
            let apply_sleep = owned.has_upgrade(51);
            for &spos in &scarecrow_tiles[..scarecrow_len] {
                if let Some(idx) = state.actor_at(spos) {
                    let hp_before = state.actors[idx].health;
                    state.heal_actor(idx, 1);
                    if apply_sleep && hp_before > 1 {
                        state.actors[idx].asleep = true;
                        just_slept_mask |= 1u32 << idx;
                    }
                }
            }

            // Upgrade `55` (*Tesouro de Um*): 1 animal -> 2 treasures spawned BEFORE damage/deaths
            // (so a solo 1-HP Rooster dying on `pos` sees `pos` already occupied, `[VERIFIED: art_15]`).
            if owned.has_upgrade(55) && hit_len == 1 {
                spawn_n_treasures_near(state, pos, 2);
            }

            // Upgrade `53` (*Tesouro de Cinco*): `hit_len >= 5` spawns BEFORE damage/deaths
            // (so at `cap = 9` with a 1-HP Rooster it overshoots `9 -> 14`, blocking the Rooster's
            // own drop, `[VERIFIED: d_art6_upg53_*, art_14, rt_art_21]`).
            if owned.has_upgrade(53) && hit_len >= 5 {
                let mut pool = [pos; TILE_COUNT];
                for i in 0..hit_len {
                    pool[i] = hit_tiles[hit_len - 1 - i];
                }
                state.rng.shuffle(&mut pool[..hit_len]);
                if state.extra_treasures_spawned < MAX_EXTRA_TREASURES {
                    let mut free = [pos; 5];
                    let mut flen = 0usize;
                    for &p in &pool[..hit_len] {
                        if state.item_at(p).is_none() {
                            free[flen] = p;
                            flen += 1;
                            if flen == 5 {
                                break;
                            }
                        }
                    }
                    let mut kinds = [Item::Gem; 5];
                    for k in kinds.iter_mut().take(flen) {
                        *k = state.pop_extra_treasure();
                    }
                    for k in (0..flen).rev() {
                        let _ = state.rng.next_f32();
                        state.push_item(FloorItem {
                            kind: kinds[k],
                            position: free[k],
                        });
                        state.extra_treasures_spawned += 1;
                    }
                }
            }

            for &tpos in &hit_tiles[..hit_len] {
                if let Some(idx) = state.actor_at(tpos)
                    && idx > 0
                    && matches!(state.actors[idx].kind, ActorKind::Animal(_))
                {
                    // With `+54` (*Curar*), injured Friends heal +1 & cure Toxic (sparing `+50`);
                    // full-HP Friends still receive `+50` Toxic; and `+51` Sleep checks `hp_before > 1`
                    // (would survive base 1-dmg) BEFORE `+54` Heal (`[VERIFIED: rt_art_18, w2_art_09, ctrl_02]`).
                    // Already-poisoned Foes update `poison_wand` without resetting `toxic_counter`.
                    let hp_before = state.actors[idx].health;
                    let survived = if heal_friends && state.actors[idx].friendly {
                        if state.actors[idx].health < state.actors[idx].kind.max_health() {
                            state.heal_actor(idx, 1);
                        } else if apply_toxic {
                            if !state.actors[idx].poisoned {
                                state.actors[idx].toxic_counter = 0;
                            }
                            state.actors[idx].poisoned = true;
                            state.actors[idx].poison_wand = artifact_source_sentinel(slot);
                        }
                        true
                    } else if !damage_animal_skipping_spawn(
                        state,
                        idx,
                        1,
                        false,
                        false,
                        &mut skip_mask,
                        &mut just_slept_mask,
                        trace,
                    ) {
                        if apply_toxic {
                            if !state.actors[idx].poisoned {
                                state.actors[idx].toxic_counter = 0;
                            }
                            state.actors[idx].poisoned = true;
                            state.actors[idx].poison_wand = artifact_source_sentinel(slot);
                        }
                        true
                    } else {
                        false
                    };
                    if survived && apply_sleep && hp_before > 1 {
                        state.actors[idx].asleep = true;
                        just_slept_mask |= 1u32 << idx;
                    }
                }
            }
            if owned.has_upgrade(52) {
                recharge_random_wand(state);
            }
        }

        Artifact::RechargeLantern
        | Artifact::EscapeCloak
        | Artifact::PersonalWand
        | Artifact::TrashRod => return false,
    }

    if !keep_active {
        let _ = state.artifacts.pop_front();
        reveal_personal_wand_if_front(state);
    }
    // Unified end-of-artifact Wizard pickup (auto-collects items spawned onto `wiz_pos` by
    // `Haruspex +1`, `FrogStatue +37`, etc., deferring `Book` reveal until after `Shuffle(order)`,
    // `[VERIFIED: w2_art_13, w2_art_14]`).
    let deferred_book =
        collect_item_at(state, state.actors[0].position, true, trace) == Some(Item::Book);
    if state.actors[0].health == 0 {
        state.outcome = Outcome::Lost;
    }
    trace.on_event(TraceEvent::ArtifactUsed { artifact: kind });
    auto_unlock_if_treasure_gone(state, trace);
    finish_artifact_turn(state, skip_mask, just_slept_mask, deferred_book, false, trace);
    true
}

/// Execute [`crate::Action::UseArtifactWand`] (`RechargeLantern` targeting wand `0..5`).
pub fn use_artifact_wand<T: Trace>(state: &mut GameState, wand_idx: u8, trace: &mut T) -> bool {
    let wi = wand_idx as usize;
    if wi >= 5 {
        return false;
    }
    let Some((slot, owned)) = state.artifacts.front() else {
        return false;
    };
    if owned.kind != Some(Artifact::RechargeLantern) {
        return false;
    }

    // Check target validity BEFORE mutating wand reveals: rechargeable OR (with +18 & gem) has
    // an unrevealed non-Savings slot (since drag-start reveals Savings on charged Savings wands
    // first, `[VERIFIED: d_art2_upg18_ident_*, rt_art_09]`).
    let target_add = if owned.has_upgrade(16) { 2 } else { 1 };
    let is_savings = state.wands[wi].has_effect(crate::Effect::Savings);
    let can_charge = state.wands[wi].charges == 0
        || (is_savings && state.wands[wi].charges < MAX_SAVINGS_CHARGES);
    let savings_revealed_on_drag =
        state.wands[wi].charges > 0 && state.wands[wi].charges < MAX_SAVINGS_CHARGES;
    let has_other_unrevealed = state.wands[wi].slots.iter().any(|s| {
        !(s.revealed || (savings_revealed_on_drag && s.effect == crate::Effect::Savings))
    });
    let will_identify =
        owned.has_upgrade(18) && state.gems > 0 && state.wands[wi].charges > 0 && has_other_unrevealed;
    if !can_charge && !will_identify {
        return false;
    }

    // Selecting `RechargeLantern` highlights rechargeable charged `Savings` wands in `wands[0..5]`,
    // revealing their `Effect::Savings` slot BEFORE `+18` checks for unrevealed slots.
    for w in &mut state.wands[..5] {
        if w.charges > 0 && w.charges < MAX_SAVINGS_CHARGES {
            w.reveal(crate::Effect::Savings);
        }
    }

    // Upgrade `18` (*Identificar Caro*): Gem identifies an already-charged unrevealed wand.
    if will_identify {
        state.gems -= 1;
        for s in &mut state.wands[wi].slots {
            s.revealed = true;
        }
    }

    // Base charge (+1, or +2 with Upgrade `16` *Poupança*).
    if can_charge {
        let was_charged = state.wands[wi].charges > 0;
        let max_chg = if is_savings {
            MAX_SAVINGS_CHARGES
        } else {
            target_add
        };
        state.wands[wi].charges = (state.wands[wi].charges + target_add).min(max_chg);
        if was_charged {
            state.wands[wi].reveal(crate::Effect::Savings);
        }
    }

    if owned.has_upgrade(17) {
        recharge_random_wand(state);
    }
    if owned.has_upgrade(20) {
        state.heal_wizard(1);
    }
    if owned.has_upgrade(21) {
        state.strong_right_arm_wand = artifact_source_sentinel(slot);
    }
    if owned.has_upgrade(22) {
        unlock_all_locks(state, trace);
    }

    let is_instant = owned.has_upgrade(23);
    let _ = state.artifacts.pop_front();
    reveal_personal_wand_if_front(state);
    trace.on_event(TraceEvent::ArtifactUsed {
        artifact: Artifact::RechargeLantern,
    });
    finish_artifact_turn(state, 0, 0, false, is_instant, trace);
    true
}

/// Execute [`crate::Action::UseArtifactSlot`] (`TrashRod` restore OR `Trocar` active swap).
pub fn use_artifact_slot<T: Trace>(state: &mut GameState, target_slot: u8, trace: &mut T) -> bool {
    let Some((slot, owned)) = state.artifacts.front() else {
        return false;
    };
    let Some(kind) = owned.kind else {
        return false;
    };
    if target_slot >= state.artifacts.owned_count {
        return false;
    }

    // Case 1: `TrashRod` (`9`) consumes itself and restores a discarded owned slot into `active[0]`.
    if kind == Artifact::TrashRod {
        if state.artifacts.active_slots().contains(&target_slot) {
            return false;
        }
        // Upgrade `77` (*Reciclar Caro*): if `gems >= 1` and another discarded artifact exists,
        // spend 1 Gem (`1` RNG draw `next_index`) to also recycle a second random discarded
        // artifact right behind `target_slot` (`[VERIFIED: artifact_upgrades d_art9_upg77_recycle_gem2]`).
        let mut extra_recycled = None;
        if owned.has_upgrade(77) && state.gems > 0 {
            let mut others = [0u8; 5];
            let mut olen = 0usize;
            for s in 0..state.artifacts.owned_count {
                if s != target_slot && !state.artifacts.active_slots().contains(&s) {
                    others[olen] = s;
                    olen += 1;
                }
            }
            if olen > 0 {
                state.gems -= 1;
                extra_recycled = Some(others[state.rng.next_index(olen)]);
            }
        }
        state.artifacts.active[0] = target_slot;
        if let Some(extra_slot) = extra_recycled {
            let len = state.artifacts.active_len as usize;
            if len < 5 {
                for i in (1..len).rev() {
                    state.artifacts.active[i + 1] = state.artifacts.active[i];
                }
                state.artifacts.active[1] = extra_slot;
                state.artifacts.active_len += 1;
            }
            if state.artifacts.owned[extra_slot as usize].kind == Some(Artifact::PersonalWand) {
                state.wands[5].charges =
                    personal_wand_max_charges(&state.artifacts.owned[extra_slot as usize]);
            }
        }

        // If restoring `PersonalWand`, restore its base charges (front reveal runs AFTER Upgrade 73,
        // `[VERIFIED: rt_art_26]`).
        if state.artifacts.owned[target_slot as usize].kind == Some(Artifact::PersonalWand) {
            state.wands[5].charges = personal_wand_max_charges(&state.artifacts.owned[target_slot as usize]);
        }

        if owned.has_upgrade(72) {
            state.heal_wizard(1);
        }
        if owned.has_upgrade(73) {
            let wiz = state.actors[0].position;
            let (wx, wy) = (wiz.x as usize, wiz.y as usize);
            if state.wands[wx].slots[wy].revealed {
                let cur_slots = state.wands[wx].slots.map(|s| s.effect);
                let next_eff =
                    sample_slot(&mut state.rng, cur_slots, wy, state.has_upgraded_animals);
                state.wands[wx].slots[wy] = WandSlot {
                    effect: next_eff,
                    revealed: false,
                };
            }
        }
        if owned.has_upgrade(74) {
            move_exit_to_wizard(state);
        }
        if owned.has_upgrade(75) {
            unlock_all_locks(state, trace);
        }
        if owned.has_upgrade(76) {
            state.strong_right_arm_wand = artifact_source_sentinel(slot);
        }
        reveal_personal_wand_if_front(state);
        let is_instant = owned.has_upgrade(78);
        trace.on_event(TraceEvent::ArtifactUsed {
            artifact: Artifact::TrashRod,
        });
        finish_artifact_turn(state, 0, 0, false, is_instant, trace);
        return true;
    }

    // Case 2: `Trocar` upgrade (`15` on LongHand, `25` on Sphere, `58` on EscapeCloak) swaps with another active slot.
    let has_swap = owned.has_upgrade(15) || owned.has_upgrade(25) || owned.has_upgrade(58);
    if !has_swap {
        return false;
    }
    let Some(pos_in_active) = state.artifacts.active_slots()[1..]
        .iter()
        .position(|&s| s == target_slot)
        .map(|i| i + 1)
    else {
        return false;
    };
    state.artifacts.active.swap(0, pos_in_active);
    reveal_personal_wand_if_front(state);
    trace.on_event(TraceEvent::ArtifactUsed { artifact: kind });
    finish_artifact_turn(state, 0, 0, false, false, trace);
    true
}

/// Execute [`crate::Action::CastPersonalWand`] (`wands[5]`).
pub fn cast_personal_wand<T: Trace>(state: &mut GameState, dir: Direction, trace: &mut T) -> bool {
    let Some((_, owned)) = state.artifacts.front() else {
        return false;
    };
    if owned.kind != Some(Artifact::PersonalWand) || state.wands[5].charges == 0 {
        return false;
    }
    step_cast(state, 5, dir, trace)
}

/// Passive `Artifact::EscapeCloak` (`7`) check before `step_animals`.
///
/// Returns `(cloak_active, cloak_golden)` when `EscapeCloak` is at `active[0]` and
/// either `>= 2` active (awake, non-entering, non-skipped) foe `Animal`s are open-adjacent to the
/// `Wizard`, OR upgrade `56` (*Amuleto*) is owned and `wizard.health == 1` with `>= 1` such foe
/// (`[VERIFIED: oracle #057b, #067, live Streak-50 g1 Turn 9]`).
#[must_use]
pub fn escape_cloak_check(
    state: &GameState,
    skip_mask: u32,
    id_of_slot: &[usize],
) -> (bool, bool) {
    let Some((_, owned)) = state.artifacts.front() else {
        return (false, false);
    };
    if owned.kind != Some(Artifact::EscapeCloak) {
        return (false, false);
    }
    let wiz = state.actors[0].position;
    let mut adj_foes = 0usize;
    for idx in 1..state.actor_len as usize {
        let a = state.actors[idx];
        let aid = id_of_slot[idx];
        if a.entering
            || a.health == 0
            || !a.is_foe()
            || a.asleep
            || (aid < 32 && (skip_mask & (1u32 << aid)) != 0)
        {
            continue;
        }
        let adj = Direction::ALL.iter().any(|&d| {
            edge_wall(&state.h_walls, &state.v_walls, a.position, d) == WallKind::Open
                && a.position.step(d) == Some(wiz)
        });
        if adj {
            adj_foes += 1;
        }
    }
    let trigger =
        adj_foes >= 2 || (owned.has_upgrade(56) && state.actors[0].health == 1 && adj_foes >= 1);
    (trigger, trigger && owned.has_upgrade(61))
}

/// Finalize passive `EscapeCloak` (`7`) after `step_animals` reflected attacks.
pub fn consume_escape_cloak<T: Trace>(state: &mut GameState, trace: &mut T) {
    let Some((slot, owned)) = state.artifacts.front() else {
        return;
    };
    if owned.kind != Some(Artifact::EscapeCloak) {
        return;
    }
    if owned.has_upgrade(57) {
        recharge_random_wand(state);
    }
    if owned.has_upgrade(59) {
        move_exit_to_wizard(state);
    }
    if owned.has_upgrade(62) {
        state.heal_wizard(1);
    }
    if owned.has_upgrade(63) {
        state.strong_right_arm_wand = artifact_source_sentinel(slot);
    }
    // Upgrade `60` (*Cobrir Caro*): spend 1 Gem instead of consuming Escape Cloak.
    if owned.has_upgrade(60) && state.gems > 0 {
        state.gems -= 1;
    } else {
        let _ = state.artifacts.pop_front();
        reveal_personal_wand_if_front(state);
    }
    trace.on_event(TraceEvent::ArtifactUsed {
        artifact: Artifact::EscapeCloak,
    });
}

/// Step into the `SecretDoor` when `keys >= 5`: spends 5 keys, clears `secret_door`,
/// recharges active wands, generates `SecretZone`, opens Secret Room modal, and draws 2 item shimmers
/// (`[VERIFIED: m2_oracle_batch b2_secret_enter_*]`).
pub fn enter_secret_door<T: Trace>(state: &mut GameState, trace: &mut T) {
    let Some(secret) = state.secret_door else {
        return;
    };
    // Carry `FollowNextZone` animals (excluding Scarecrow +44) into the Secret Room
    // (`[VERIFIED: rt_stk_29, rt_art_27]`).
    carry_following_actors(state, false);
    state.keys = state.keys.saturating_sub(5);
    state.secret_door = None;
    state.in_secret_room = true;

    let entrance_side = secret.side.opposite();
    let entrance = Door::new(entrance_side, secret.position);
    let new_wiz_pos = entrance.tile();
    let generated = zone::generate_secret(&mut state.rng, entrance_side, new_wiz_pos);

    state.entrance = entrance;
    state.exit = generated.exit;
    state.locked_treasure = Some(generated.treasure);
    state.h_walls = generated.h_walls;
    state.v_walls = generated.v_walls;
    state.tiles = [Tile::default(); TILE_COUNT];
    state.action_counter = 25;
    state.reinforcements_spawned = 0;
    state.protect_wand = -1;
    state.extra_treasures_spawned = 0;

    for w in &mut state.wands[..5] {
        recharge_wand(w);
    }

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
    state.item_len = 0;
    state.push_item(FloorItem {
        kind: Item::Key,
        position: generated.key,
    });
    let locked_kind = state.pop_extra_treasure();
    state.push_item(FloorItem {
        kind: locked_kind,
        position: generated.treasure,
    });
    // Materialize carried `FollowNextZone` & `TimeWarp` actors/items BEFORE opening the
    // Secret Room modal and BEFORE the 2 item shimmer draws (`[VERIFIED: b2_secret_enter_*, rt_art_28]`).
    materialize_warped(state, trace);
    state.artifacts.secret_room_modal = true;
    open_upgrade_or_treasure_modal(state);

    let _ = state.rng.next_f32();
    let _ = state.rng.next_f32();
    for _ in 0..state.cold_warped_items {
        let _ = state.rng.next_f32();
    }
    state.cold_warped_items = 0;
    trace.on_event(TraceEvent::SecretDoorEntered);
}

/// Resolve an open modal dialog (`ChooseModal(choice)`).
pub fn choose_modal<T: Trace>(state: &mut GameState, choice: u8, trace: &mut T) -> bool {
    let m = state.artifacts.modal;
    if m[0] < 0 {
        return false;
    }

    // Treasure Choice modal: `modal[0] == 25` (*Escolha tesouro*; `modal[2..4]` stays `[-1, 0]` on
    // fresh opens or retains `[slot, 1]` when chained directly from Upgrade Step 2, `[VERIFIED: w2_modal_03]`).
    // - 0-Artifact Secret Room: choice 2 = *Duas Gemas* (+2 gems, +2 score, ac 25->24).
    // - 5-Maxed-Artifacts 5-Gem Stage 3: choice 2 = *O Cofre* (+5 score, gems & ac unchanged)
    //   (`[VERIFIED: fan_quirks c3c_5gem_5maxed_opt0..2]`).
    if m[0] == 25 {
        match choice {
            0 => {
                state.heal_wizard(2);
                state.score += 2;
            }
            1 => {
                reveal_random_slot(state);
                reveal_random_slot(state);
                state.score += 2;
            }
            2 => {
                if state.artifacts.owned_count >= 5 {
                    state.score += 5;
                } else {
                    state.gems += 2;
                    state.score += 2;
                }
            }
            _ => return false,
        }
        state.artifacts.modal[0] = -1;
        state.artifacts.modal[1] = -1;
        if state.artifacts.secret_room_modal {
            state.artifacts.secret_room_modal = false;
            state.action_counter = state.action_counter.saturating_sub(1);
        }
        check_five_gem_offer(state);
        trace.on_event(TraceEvent::ModalResolved { choice });
        return true;
    }

    // 5-Gem Stage 1 Artifact Choice: `[art_a, art_b, -1, 0]`.
    if m[3] == 0 && m[2] < 0 && choice < 2 {
        let art_id = m[choice as usize];
        let Some(art) = Artifact::from_u8(art_id as u8) else {
            return false;
        };
        let slot = state.artifacts.owned_count as usize;
        if slot < 5 {
            state.artifacts.owned[slot].kind = Some(art);
            state.artifacts.owned[slot].upgrades = [None; 4];
            state.artifacts.owned_count += 1;
            let alen = state.artifacts.active_len as usize;
            if alen == 0 {
                state.artifacts.active[0] = slot as u8;
                state.artifacts.active_len = 1;
            } else if alen < 5 {
                // Insert into `active[1..=alen]` (never evicting `active[0]`), 1 RNG draw
                // (`[VERIFIED: fan_quirks c3a_5gem_2owned_insert_*]`).
                let ins = 1 + state.rng.next_index(alen);
                for i in (ins..alen).rev() {
                    state.artifacts.active[i + 1] = state.artifacts.active[i];
                }
                state.artifacts.active[ins] = slot as u8;
                state.artifacts.active_len += 1;
            }
            if art == Artifact::PersonalWand {
                state.wands[5].charges = 2;
                reveal_personal_wand_if_front(state);
            }
        }
        state.artifacts.modal = [-1, -1, -1, 0];
        state.artifacts.pending_offer = None;
        trace.on_event(TraceEvent::ModalResolved { choice });
        return true;
    }

    // Upgrade Step 1: `[slot_a, slot_b, -1, 1]` -> pick which owned Artifact slot to upgrade.
    if m[3] == 1 && m[2] < 0 && choice < 2 {
        let target_slot = m[choice as usize] as u8;
        open_upgrade_offer_for_slot(state, target_slot);
        trace.on_event(TraceEvent::ModalResolved { choice });
        return true;
    }

    // Upgrade Step 2: `[upg_a, upg_b, target_slot, 1]` -> apply chosen upgrade ID (`0..=79`).
    // Secret Room modal decrements `action_counter` (`25 -> 24`); 5-Gem Stage 2 leaves it unchanged
    // (`[VERIFIED: m2_oracle_batch b2_cont_secret_*, fan_quirks c3b_5gem_5owned_unmaxed_upgrade]`).
    if m[3] == 1 && m[2] >= 0 && choice < 2 {
        let upg_id = m[choice as usize] as u8;
        let slot = m[2] as usize;
        if slot < 5 {
            let _ = state.artifacts.owned[slot].add_upgrade(upg_id);
            apply_personal_wand_upgrade(state, slot, upg_id);
        }
        state.artifacts.modal[0] = -1;
        state.artifacts.modal[1] = -1;
        if state.artifacts.secret_room_modal {
            state.artifacts.secret_room_modal = false;
            state.action_counter = state.action_counter.saturating_sub(1);
        }
        check_five_gem_offer(state);
        trace.on_event(TraceEvent::ModalResolved { choice });
        return true;
    }

    false
}

/// Apply immediate side effects of `PersonalWand` (*Varinha Pessoal*) upgrades (`[VERIFIED: live E1..E4]`):
/// - `64..=67` (*Identificar*): reveals 1 random unrevealed slot (`1` draw `next_index`)
///   ONLY when `PersonalWand` is currently at `active[0]`.
/// - `68..=71` (*Poupança*): increments `wands[5].charges` and, if `PersonalWand` was already
///   used (not in `active`), recharges it directly into `active[0]` (`0` draws).
fn apply_personal_wand_upgrade(state: &mut GameState, slot: usize, upg_id: u8) {
    if (64..=67).contains(&upg_id) {
        if state
            .artifacts
            .front()
            .is_some_and(|(front_slot, _)| front_slot as usize == slot)
        {
            let mut unrev = [0usize; 5];
            let mut ulen = 0usize;
            for (i, s) in state.wands[5].slots.iter().enumerate() {
                if !s.revealed {
                    unrev[ulen] = i;
                    ulen += 1;
                }
            }
            if ulen > 0 {
                let pick = unrev[state.rng.next_index(ulen)];
                state.wands[5].slots[pick].revealed = true;
            }
        }
    } else if (68..=71).contains(&upg_id) {
        state.wands[5].charges += 1;
        let s_u8 = slot as u8;
        let alen = state.artifacts.active_len as usize;
        if alen < 5 && !state.artifacts.active_slots().contains(&s_u8) {
            for i in (0..alen).rev() {
                state.artifacts.active[i + 1] = state.artifacts.active[i];
            }
            state.artifacts.active[0] = s_u8;
            state.artifacts.active_len += 1;
        }
    }
}

/// Start the next `Game` in a `Streak` after winning (`Outcome::Won`), preserving `gems`, `keys`,
/// cumulative `streak_score`, owned `Artifact`s, inter-`Game` `warped_actors`/`warped_items`,
/// opposite `entrance` from Zone 5 `exit`, shuffling `active` honoring `Embaralhar` (`0` first,
/// `19` second-to-last, `79` last) and non-front `TrashRod` (`9`), and applying the `PersonalWand`
/// front-of-tray reveal law (`[VERIFIED: oracle #066, fan_quirks c4_*]`).
pub fn start_next_streak_game(state: &mut GameState) {
    let (next_streak, next_streak_score) = if state.outcome == Outcome::Won {
        (state.streak, state.streak_score)
    } else {
        (
            state.streak.saturating_add(1),
            state.streak_score + u32::from(state.score),
        )
    };
    let gems = state.gems;
    let keys = state.keys;
    let owned = state.artifacts.owned;
    let owned_count = state.artifacts.owned_count;
    let deck = state.artifacts.deck;
    let offered_upgrades = state.artifacts.offered_upgrades;
    let animal_upgrades = state.animal_upgrades;
    let warped_actors = state.warped_actors;
    let warped_actor_len = state.warped_actor_len as usize;
    let warped_items = state.warped_items;
    let warped_item_len = state.warped_item_len as usize;
    let next_entrance = Door::new(state.exit.side.opposite(), state.exit.position);
    let has_upgraded = ((next_streak as usize + 1) / 5) > 0;

    let seed = state.rng.seed();
    let mut next = new_game_with_entrance(seed, next_entrance, has_upgraded);
    next.gems = gems;
    next.keys = keys;
    next.streak = next_streak;
    next.streak_score = next_streak_score;
    next.animal_upgrades = animal_upgrades;
    next.has_upgraded_animals = has_upgraded;
    next.artifacts.owned = owned;
    next.artifacts.owned_count = owned_count;
    next.artifacts.deck = deck;
    next.artifacts.offered_upgrades = offered_upgrades;

    // Materialize inter-game `warped_actors` and `warped_items` into Game `k+1` Zone 1.
    for a in warped_actors.iter().take(warped_actor_len) {
        let mut carried = *a;
        let mut occ = 0u32;
        for existing in next.actors() {
            occ |= 1u32 << existing.position.index();
        }
        carried.position = nearest_free_tile(&mut next.rng, carried.position, occ);
        next.push_actor(carried);
    }
    for it in warped_items.iter().take(warped_item_len) {
        let mut carried = *it;
        let mut occ = 0u32;
        for existing in next.items() {
            occ |= 1u32 << existing.position.index();
        }
        carried.position = nearest_free_tile(&mut next.rng, carried.position, occ);
        if carried.position == next.actors[0].position {
            apply_collected_item(&mut next, carried, false, &mut crate::state::DiscardTrace);
        } else {
            next.push_item(carried);
        }
    }

    // Recharge fresh `PersonalWand` (`wands[5]`, 0 revealed slots) if owned.
    if let Some(pw_slot) = next.artifacts.find_owned(Artifact::PersonalWand) {
        next.wands[5].charges = personal_wand_max_charges(&next.artifacts.owned[pw_slot as usize]);
    }

    shuffle_active_artifacts(&mut next);
    reveal_personal_wand_if_front(&mut next);
    *state = next;
}

/// Build ordered active `Artifact` queue honoring `Embaralhar` upgrades (`0` first, `19`
/// second-to-last, `79` last) and the non-front `TrashRod` (`9`) law (`owned_count >= 2`).
fn shuffle_active_artifacts(next: &mut GameState) {
    let owned = next.artifacts.owned;
    let owned_count = next.artifacts.owned_count as usize;
    let mut first_slot = None;
    let mut penult_slot = None;
    let mut last_slot = None;
    let mut middle = [0u8; 5];
    let mut mlen = 0usize;

    for (i, slot) in owned.iter().enumerate().take(owned_count) {
        let s = i as u8;
        if slot.has_upgrade(0) {
            first_slot = Some(s);
        } else if slot.has_upgrade(19) {
            penult_slot = Some(s);
        } else if slot.has_upgrade(79) {
            last_slot = Some(s);
        } else {
            middle[mlen] = s;
            mlen += 1;
        }
    }
    if mlen > 1 {
        next.rng.shuffle(&mut middle[..mlen]);
    }
    let mut idx = 0usize;
    if let Some(s) = first_slot {
        next.artifacts.active[idx] = s;
        idx += 1;
    }
    if last_slot.is_none() && penult_slot.is_some() && mlen >= 1 {
        for &s in &middle[..mlen - 1] {
            next.artifacts.active[idx] = s;
            idx += 1;
        }
        if let Some(s) = penult_slot {
            next.artifacts.active[idx] = s;
            idx += 1;
        }
        next.artifacts.active[idx] = middle[mlen - 1];
        idx += 1;
    } else {
        for &s in &middle[..mlen] {
            next.artifacts.active[idx] = s;
            idx += 1;
        }
        if let Some(s) = penult_slot {
            next.artifacts.active[idx] = s;
            idx += 1;
        }
        if let Some(s) = last_slot {
            next.artifacts.active[idx] = s;
            idx += 1;
        }
    }
    // Even without Upgrade `79`, `TrashRod (9)` NEVER lands at `active[0]` when `owned_count >= 2`
    // (can land at any valid `active[1..]`, preserving `Embaralhar` constraints).
    if idx >= 2 && owned[next.artifacts.active[0] as usize].kind == Some(Artifact::TrashRod) {
        let swap_hi = if last_slot.is_some() { idx - 1 } else { idx };
        let mut cands = [0usize; 4];
        let mut clen = 0usize;
        for pos in 1..swap_hi {
            if penult_slot.is_some() && pos == idx - 2 {
                continue;
            }
            cands[clen] = pos;
            clen += 1;
        }
        let target = if clen > 0 {
            cands[next.rng.next_index(clen)]
        } else {
            1
        };
        next.artifacts.active.swap(0, target);
    }
    next.artifacts.active_len = idx as u8;
}

/// Generate a valid 10-entry `Streak` `animal_upgrades` schedule (`5` Wand + `5` Trait,
/// 1 Wand and 1 Trait per species, shuffled).
pub fn generate_animal_upgrades(rng: &mut crate::MonkeyRng) -> [u8; 10] {
    let mut out = [0u8; 10];
    for sp in 0..5u8 {
        let wand_t = rng.next_index(10) as u8;
        let trait_t = 10 + rng.next_index(10) as u8;
        out[sp as usize] = wand_t * 5 + sp;
        out[5 + sp as usize] = trait_t * 5 + sp;
    }
    rng.shuffle(&mut out);
    out
}

/// Open either the Artifact Upgrade modal (if `>= 1` owned artifact has `< 4` upgrades)
/// or the `[25, -1, -1, 0]` (*Escolha tesouro*) modal (when 0 artifacts or all 5 maxed).
fn open_upgrade_or_treasure_modal(state: &mut GameState) {
    let mut upg_slots = [0u8; 5];
    let mut ulen = 0usize;
    for (i, slot) in state
        .artifacts
        .owned
        .iter()
        .enumerate()
        .take(state.artifacts.owned_count as usize)
    {
        if slot.kind.is_some() && slot.upgrade_count() < 4 {
            upg_slots[ulen] = i as u8;
            ulen += 1;
        }
    }
    if ulen == 0 {
        state.artifacts.modal[0] = 25;
        state.artifacts.modal[1] = -1;
    } else if ulen == 1 {
        open_upgrade_offer_for_slot(state, upg_slots[0]);
    } else {
        state.rng.shuffle(&mut upg_slots[..ulen]);
        state.artifacts.modal = [upg_slots[0] as i8, upg_slots[1] as i8, -1, 1];
    }
}

/// Whenever `PersonalWand` sits at `active[0]` with fewer revealed slots than `1 + IdentifyUpgrades`,
/// run a `5`-draw `rng.shuffle(&mut [0, 1, 2, 3, 4])` and reveal `wands[5].slots[arr[0]]` (etc.)
/// (`[VERIFIED: m2_oracle_batch b2_cont_fifth_gem_choose_1, fan_quirks c4_*]`).
pub(crate) fn reveal_personal_wand_if_front(state: &mut GameState) {
    let Some((_, owned)) = state.artifacts.front() else {
        return;
    };
    if owned.kind != Some(Artifact::PersonalWand) {
        return;
    }
    let extra_id = owned
        .upgrades
        .iter()
        .flatten()
        .filter(|&&u| (64..=67).contains(&u))
        .count();
    let target = (1 + extra_id).min(5);
    let cur = state.wands[5].slots.iter().filter(|s| s.revealed).count();
    if cur < target {
        let mut slots = [0usize, 1, 2, 3, 4];
        state.rng.shuffle(&mut slots);
        let mut rem = target - cur;
        for idx in slots {
            if !state.wands[5].slots[idx].revealed {
                state.wands[5].slots[idx].revealed = true;
                rem -= 1;
                if rem == 0 {
                    break;
                }
            }
        }
    }
}

fn open_upgrade_offer_for_slot(state: &mut GameState, slot: u8) {
    let Some(kind) = state.artifacts.owned[slot as usize].kind else {
        state.artifacts.modal = [-1, -1, -1, 0];
        return;
    };
    // `PersonalWand` (*Varinha Pessoal*) has 2 stackable upgrades (*Identificar* `64` and
    // *Poupança* `68`): always offers `[64, 68, slot, 1]` with `0` RNG draws (`[VERIFIED: live E1..E4]`).
    if kind == Artifact::PersonalWand {
        state.artifacts.modal = [64, 68, slot as i8, 1];
        return;
    }
    // Non-`PersonalWand` `Artifact`s exclude upgrades already recorded in `.monkeystate` Section 8
    // (`offered_upgrades`, which records both chosen AND declined offers across the `Streak`,
    // `[VERIFIED: rt_art_28, probe_u3, probe_u3b, probe_u3c]`).
    let base = (kind as u8) * 8;
    let mut pool = [0u8; 8];
    let mut plen = 0usize;
    for k in 0..8u8 {
        let upg = base + k;
        if (state.artifacts.offered_upgrades & (1u128 << upg)) == 0 {
            pool[plen] = upg;
            plen += 1;
        }
    }
    if plen >= 2 {
        state.rng.shuffle(&mut pool[..plen]);
        state.artifacts.modal = [pool[0] as i8, pool[1] as i8, slot as i8, 1];
        state.artifacts.offered_upgrades |= (1u128 << pool[0]) | (1u128 << pool[1]);
    } else if plen == 1 {
        state.artifacts.modal = [pool[0] as i8, pool[0] as i8, slot as i8, 1];
        state.artifacts.offered_upgrades |= 1u128 << pool[0];
    } else {
        state.artifacts.modal = [-1, -1, -1, 0];
    }
}

fn finish_artifact_turn<T: Trace>(
    state: &mut GameState,
    skip_mask: u32,
    just_slept_mask: u32,
    deferred_book: bool,
    is_instant: bool,
    trace: &mut T,
) {
    if state.outcome != Outcome::Playing {
        return;
    }
    let has_acting_animal = (1..state.actor_len as usize)
        .any(|i| animal_can_act(state, i, skip_mask, just_slept_mask));
    if is_instant && has_acting_animal {
        if deferred_book {
            reveal_random_slot(state);
        }
        check_five_gem_offer(state);
        return;
    }
    tick_wizard_toxic(state);
    if state.outcome != Outcome::Playing {
        return;
    }
    let _ = run_animal_phase(state, skip_mask, 0, just_slept_mask, deferred_book, trace);
    auto_unlock_if_treasure_gone(state, trace);
    tick_action_counter(state, trace);
    check_five_gem_offer(state);
    resolve_wizard_sleep(state, trace);
}

#[inline]
const fn rgb_chroma_l1_x3(c: [u16; 3]) -> u16 {
    let s = c[0] + c[1] + c[2];
    (3 * c[0]).abs_diff(s) + (3 * c[1]).abs_diff(s) + (3 * c[2]).abs_diff(s)
}

#[inline]
const fn rgb_chroma_diff_l1_x3(c0: [u16; 3], c1: [u16; 3]) -> u16 {
    let s0 = c0[0] + c0[1] + c0[2];
    let s1 = c1[0] + c1[1] + c1[2];
    let d0 = (3 * c0[0] as i32 - s0 as i32) - (3 * c1[0] as i32 - s1 as i32);
    let d1 = (3 * c0[1] as i32 - s0 as i32) - (3 * c1[1] as i32 - s1 as i32);
    let d2 = (3 * c0[2] as i32 - s0 as i32) - (3 * c1[2] as i32 - s1 as i32);
    (d0.unsigned_abs() + d1.unsigned_abs() + d2.unsigned_abs()) as u16
}

/// Open the 5-`Gem` progression modal at turn end (`gems >= 5` and no modal open):
/// - Stage 1 (`owned_count < 5`): offer next 2 `Artifact`s from `deck`, drawing contrasting RGB
///   card colors (`chroma >= 64` each, zero-mean chroma distance `>= 128`, and L1 distance `>= 128`,
///   verified across `tb3_02`, `b2_fifth_gem_*`, `fan_quirks c3a_*`, and `adv_eff_tp_onto_5th_gem`).
/// - Stage 2 (`owned_count == 5`, unmaxed): open Artifact Upgrade modal (`c3b`).
/// - Stage 3 (`owned_count == 5`, all 20/20 maxed): open `[25, -1, -1, 0]` (*Escolha tesouro*, `c3c`).
pub(crate) fn check_five_gem_offer(state: &mut GameState) {
    if state.gems < 5 || state.artifacts.modal_open() {
        return;
    }
    state.gems -= 5;
    state.artifacts.secret_room_modal = false;

    if state.artifacts.owned_count >= 5 {
        open_upgrade_or_treasure_modal(state);
        return;
    }

    let base = (state.artifacts.owned_count as usize) * 2;
    let a_raw = state.artifacts.deck[base];
    let b_raw = state.artifacts.deck[base + 1];
    state.artifacts.modal = [a_raw as i8, b_raw as i8, -1, 0];
    if let (Some(aa), Some(bb)) = (Artifact::from_u8(a_raw), Artifact::from_u8(b_raw)) {
        state.artifacts.pending_offer = Some((aa, bb));
    }
    loop {
        let c0 = [
            128 + state.rng.next_index(128) as u16,
            128 + state.rng.next_index(128) as u16,
            128 + state.rng.next_index(128) as u16,
        ];
        let c1 = [
            128 + state.rng.next_index(128) as u16,
            128 + state.rng.next_index(128) as u16,
            128 + state.rng.next_index(128) as u16,
        ];
        let l1 = c0[0].abs_diff(c1[0]) + c0[1].abs_diff(c1[1]) + c0[2].abs_diff(c1[2]);
        if rgb_chroma_l1_x3(c0) >= 192
            && rgb_chroma_l1_x3(c1) >= 192
            && rgb_chroma_diff_l1_x3(c0, c1) >= 384
            && l1 >= 128
        {
            break;
        }
    }
}

fn apply_long_hand_item<T: Trace>(
    state: &mut GameState,
    item: FloorItem,
    owned: OwnedArtifact,
    trace: &mut T,
) {
    let deep_study = owned.has_upgrade(10);
    apply_collected_item(state, item, deep_study, trace);
    // Upgrade `9` (*Embriaguez*): Potion full-heals the Wizard to max HP (5, curing Toxic)
    // and does NOT heal animals (`[VERIFIED: artifact_upgrades d_art1_upg9_potion_all]`).
    if owned.has_upgrade(9) && item.kind == Item::Potion {
        state.heal_wizard(WIZARD_MAX_HEALTH);
    }
    // Upgrade `10` (*Estudo Profundo*): replaces normal Book 1-slot reveal with a single 1-draw
    // full-wand reveal across `wands[0..5]` (`[VERIFIED: artifact_upgrades d_art1_upg10_book_s1/s2]`).
    if deep_study && item.kind == Item::Book {
        let mut cands = [0usize; 5];
        let mut clen = 0usize;
        for (wi, w) in state.wands[..5].iter().enumerate() {
            if w.slots.iter().any(|s| !s.revealed) {
                cands[clen] = wi;
                clen += 1;
            }
        }
        if clen > 0 {
            let chosen = cands[state.rng.next_index(clen)];
            for s in &mut state.wands[chosen].slots {
                s.revealed = true;
            }
        }
    }
    // Upgrade `11` (*Gema Extra*): Gem stores +1 more Gem (+2 total).
    if owned.has_upgrade(11) && item.kind == Item::Gem {
        state.gems += 1;
    }
    // Upgrade `12` (*Riquezas*): double points for the collected item.
    if owned.has_upgrade(12) {
        state.score += if item.kind == Item::Chest { 5 } else { 1 };
    }
}

fn personal_wand_max_charges(owned: &OwnedArtifact) -> u8 {
    let extra = owned
        .upgrades
        .iter()
        .flatten()
        .filter(|&&u| (68..=71).contains(&u))
        .count() as u8;
    2 + extra
}

fn recharge_random_wand(state: &mut GameState) {
    // `A Energia` (`17, 28, 39, 52, 57`) recharges 1 random **0-charge** wand from `wands[0..5]`
    // via 1 draw `next_index` (does NOT re-pick charged Savings wands,
    // `[VERIFIED: artifact_upgrades d_art2_upg17_energy_repick_self]`).
    let mut cands = [0usize; 5];
    let mut clen = 0usize;
    for (i, w) in state.wands[..5].iter().enumerate() {
        if w.charges == 0 {
            cands[clen] = i;
            clen += 1;
        }
    }
    if clen > 0 {
        let pick = cands[state.rng.next_index(clen)];
        let _ = recharge_wand(&mut state.wands[pick]);
    }
}

fn kill_mirror_species<T: Trace>(
    state: &mut GameState,
    exclude_idx: Option<usize>,
    kind: ActorKind,
    skip_mask: &mut u32,
    just_slept_mask: &mut u32,
    trace: &mut T,
) {
    // `O Espelho` (`27, 36`): 1 single draw `next_index(clen)` over other living foes of the same
    // species (`[VERIFIED: artifact_upgrades d_art3_upg27_mirror, d_art4_upg34_36_lizard_mirror]`).
    let mut cands = [0usize; MAX_ACTORS];
    let mut clen = 0usize;
    for (j, a) in state
        .actors
        .iter()
        .enumerate()
        .take(state.actor_len as usize)
        .skip(1)
    {
        if Some(j) != exclude_idx && !a.entering && a.is_foe() && a.kind == kind {
            cands[clen] = j;
            clen += 1;
        }
    }
    if clen > 0 {
        let pick = cands[state.rng.next_index(clen)];
        let _ = damage_animal_skipping_spawn(
            state,
            pick,
            u8::MAX,
            false,
            false,
            skip_mask,
            just_slept_mask,
            trace,
        );
    }
}

fn spawn_n_treasures_near(state: &mut GameState, origin: Position, count: usize) {
    let count = count.min(usize::from(
        MAX_EXTRA_TREASURES.saturating_sub(state.extra_treasures_spawned),
    ));
    if count == 0 {
        return;
    }
    // Pick all `count` destination tiles BEFORE drawing item shimmers (`[VERIFIED: oracle #067,
    // artifact_upgrades d_art6_upg54_55_wiz_count, d_art6_upg54_55_friendly_solo]`).
    // Tile 0 is `origin` if free (0 shuffle draws); additional tiles search nearest free distances
    // excluding existing items AND the `Wizard`'s tile via row-major `shuffle`.
    let mut occ = 1u32 << state.actors[0].position.index();
    for it in state.items() {
        occ |= 1u32 << it.position.index();
    }
    let mut chosen = [origin; TILE_COUNT];
    let mut clen = 0usize;
    if (occ & (1u32 << origin.index())) == 0 && clen < count {
        chosen[clen] = origin;
        clen += 1;
        occ |= 1u32 << origin.index();
    }
    while clen < count {
        let mut pool = [origin; TILE_COUNT];
        let mut placed = false;
        for dist in 1..=8u8 {
            let mut len = 0usize;
            if dist == 1 {
                for dir in Direction::ALL {
                    if let Some(p) = origin.step(dir)
                        && (occ & (1u32 << p.index())) == 0
                    {
                        pool[len] = p;
                        len += 1;
                    }
                }
            } else {
                for y in 0..5u8 {
                    for x in 0..5u8 {
                        let p = Position::new(x, y);
                        let d = x.abs_diff(origin.x) + y.abs_diff(origin.y);
                        if d == dist && (occ & (1u32 << p.index())) == 0 {
                            pool[len] = p;
                            len += 1;
                        }
                    }
                }
            }
            if len > 0 {
                state.rng.shuffle(&mut pool[..len]);
                chosen[clen] = pool[0];
                clen += 1;
                occ |= 1u32 << pool[0].index();
                placed = true;
                break;
            }
        }
        if !placed {
            break;
        }
    }
    // Pop extra treasures in reverse chosen order so `origin` receives the 2nd pop (`items[0]`)
    // and neighbor receives the 1st pop (`items[1]`) (`[VERIFIED: oracle #067 art6_mushrooms_upg_55]`).
    let mut kinds = [Item::Gem; TILE_COUNT];
    for k in (0..clen).rev() {
        kinds[k] = state.pop_extra_treasure();
    }
    for k in 0..clen {
        let _ = state.rng.next_f32();
        state.push_item(FloorItem {
            kind: kinds[k],
            position: chosen[k],
        });
        state.extra_treasures_spawned += 1;
    }
}

fn move_exit_to_wizard(state: &mut GameState) {
    // Nearest outer border (`W=x, E=4-x, N=y, S=4-y`), skipping `state.entrance`, tie-breaking
    // `W > E > N > S` (0 RNG draws, `[VERIFIED: d_art7_upg59_interior, d_art9_upg74_*, rt_art_26]`).
    let wiz = state.actors[0].position;
    let cands = [
        (wiz.x, Door::new(Direction::West, wiz.y)),
        (4 - wiz.x, Door::new(Direction::East, wiz.y)),
        (wiz.y, Door::new(Direction::North, wiz.x)),
        (4 - wiz.y, Door::new(Direction::South, wiz.x)),
    ];
    let mut best_dist = u8::MAX;
    let mut best_door = state.exit;
    for (dist, door) in cands {
        if door != state.entrance && dist < best_dist {
            best_dist = dist;
            best_door = door;
        }
    }
    state.exit = best_door;
}
