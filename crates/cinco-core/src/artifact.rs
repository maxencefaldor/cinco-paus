//! Milestone-2 `Artifact`s (`0..=9`), `Artifact` Upgrades (`0..=79`),
//! `SecretDoor` / Secret Room modals, and multi-`Game` `Streak` transitions
//! for *Cinco Paus* v1.10 (`1.91`).

use crate::ai::damage_animal;
use crate::beam::edge_wall;
use crate::effect::sample_slot;
use crate::state::{
    Actor, ActorKind, FloorItem, GameState, MAX_ACTORS, MAX_EXTRA_TREASURES, OwnedArtifact, Tile,
    Trace, TraceEvent, WIZARD_MAX_HP, WandSlot,
};
use crate::step::{
    MAX_SAVINGS_CHARGES, apply_collected_item, auto_unlock_if_treasure_gone, is_isolated_wall,
    nearest_free_tile, new_game_with_entrance, recharge_wand, resolve_wizard_sleep,
    reveal_random_slot, run_animal_phase, spawn_extra_treasure, step_cast, tick_action_counter,
    unlock_all_locks,
};
use crate::zone;
use crate::{Animal, AnimalUpgrade, Artifact, Dir, Door, Item, Outcome, Pos, TILE_COUNT, WallKind};

/// Sentinel source index (`6`, outside `wands[0..6]`) used when an `Artifact` upgrade arms
/// `strong_right_arm_wand` (`header_15_19[1] = 6`, upgrades `14, 21, 30, 32, 63, 76`,
/// `[VERIFIED: artifact_upgrades d_art1_upg12_13_14_chest_locked, d_art1_upg14_strongarm_melee]`)
/// or inflicts `O Tóxico` (`26, 50`, avoiding false `wands[0]` `Golden` attribution).
pub(crate) const ARTIFACT_SOURCE_SENTINEL: i8 = 6;

/// Execute [`crate::Action::UseArtifactTile`] targeting board tile `pos`.
#[allow(clippy::too_many_lines)]
pub fn use_artifact_tile<T: Trace>(state: &mut GameState, pos: Pos, trace: &mut T) -> bool {
    let Some((slot, owned)) = state.artifacts.front() else {
        return false;
    };
    let Some(kind) = owned.kind else {
        return false;
    };

    let mut keep_active = false;
    let mut skip_mask = 0u32;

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
            // Upgrade `1` (*Tesouro Escondido*): 3 walls around `pos` -> spawn treasure.
            if owned.has_upgrade(1) {
                let walls = Dir::ALL
                    .iter()
                    .filter(|&&d| {
                        edge_wall(&state.h_walls, &state.v_walls, pos, d) != WallKind::Open
                    })
                    .count();
                if walls == 3 {
                    let _ = spawn_extra_treasure(state, pos);
                }
            }
            // Upgrade `4` (*Alvo Preciso*): kill animal standing on `pos` (skips `Wizard`).
            if owned.has_upgrade(4)
                && let Some(idx) = state.actor_at(pos)
                && idx > 0
            {
                let _ = damage_animal(state, idx, u8::MAX, false, false, trace);
            }
            // Upgrade `5` (*Abrir*): open all locks.
            if owned.has_upgrade(5) {
                unlock_all_locks(state, trace);
            }
            // Upgrade `6` (*O Terremoto*): targeting center `(2, 2)` consumes 18 shake floats BEFORE
            // hitting all non-Wizard actors (including Friendly & Scarecrow) for 1 dmg
            // (`[VERIFIED: artifact_upgrades d_art0_upg6_quake_center]`).
            if owned.has_upgrade(6) && pos == Pos::new(2, 2) {
                let has_target = state.actors[1..state.actor_len as usize]
                    .iter()
                    .any(|a| !a.entering);
                if has_target {
                    for _ in 0..18 {
                        let _ = state.rng.next_f32();
                    }
                    let mut i = 1usize;
                    while i < state.actor_len as usize {
                        if !state.actors[i].entering
                            && damage_animal(state, i, 1, false, false, trace)
                        {
                            continue;
                        }
                        i += 1;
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
            // Lift any pre-existing item off `pos` before killing the Rooster so a Rooster standing
            // on an item still drops its own Treasure onto `pos`, then collect BOTH
            // (`[VERIFIED: artifact_upgrades d_art1_upg8_rooster_empty, d_art1_upg8_rooster_on_gem]`).
            let existing_item = existing.map(|i| state.remove_item(i));
            // Upgrade `8` (*Morte de Galo*): kill Rooster on `pos` before collecting.
            if rooster_target
                && let Some(idx) = state.actor_at(pos)
            {
                let _ = damage_animal(state, idx, u8::MAX, false, false, trace);
            }
            let dropped_item = state.item_at(pos).map(|i| state.remove_item(i));
            if let Some(item) = existing_item {
                apply_long_hand_item(state, item, owned, trace);
            }
            if let Some(item) = dropped_item {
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
            // Upgrade `14` (*Braço Forte*): strengthen next melee strike (`header_15_19[1] = 6`).
            if owned.has_upgrade(14) {
                state.strong_right_arm_wand = ARTIFACT_SOURCE_SENTINEL;
            }
        }

        Artifact::PermutationSphere => {
            let Some(idx) = state.actor_at(pos) else {
                return false;
            };
            if idx == 0 {
                return false;
            }
            let wiz_pos = state.actors[0].pos;
            let anim_pos = state.actors[idx].pos;
            let anim_kind = state.actors[idx].kind;

            // Swap Wizard and Animal positions (and relocate any floor Item on Animal's tile to Wizard's old tile).
            state.actors[0].pos = anim_pos;
            state.actors[idx].pos = wiz_pos;
            if let Some(it_idx) = state.item_at(anim_pos)
                && state.item_at(wiz_pos).is_none()
            {
                state.items[it_idx].pos = wiz_pos;
            }
            trace.on_event(TraceEvent::WizardMoved {
                from: wiz_pos,
                to: anim_pos,
            });

            if owned.has_upgrade(24) {
                state.heal_wizard(1);
            }
            if owned.has_upgrade(26) {
                state.actors[idx].poisoned = true;
                state.actors[idx].poison_wand = ARTIFACT_SOURCE_SENTINEL;
                state.actors[idx].toxic_counter = 0;
            }
            if owned.has_upgrade(27) {
                kill_mirror_species(state, idx, anim_kind, trace);
            }
            if owned.has_upgrade(28) {
                recharge_random_wand(state);
            }
            // Upgrade `29` (*O Pilar*): make treasure behind any isolated wall bordering `anim_pos`.
            if owned.has_upgrade(29) {
                for dir in Dir::ALL {
                    if is_isolated_wall(&state.h_walls, &state.v_walls, anim_pos, dir)
                        && let Some(behind) = anim_pos.step(dir)
                    {
                        let _ = spawn_extra_treasure(state, behind);
                    }
                }
            }
            if owned.has_upgrade(30) {
                state.strong_right_arm_wand = ARTIFACT_SOURCE_SENTINEL;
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
                state.strong_right_arm_wand = ARTIFACT_SOURCE_SENTINEL;
            }
            if owned.has_upgrade(36) {
                kill_mirror_species(state, idx, anim_kind, trace);
            }
            // Re-lookup live index of the charmed friend in case Upgrade `36` removed an earlier slot.
            if owned.has_upgrade(37)
                && let Some(cur_idx) = state.actor_at(pos)
            {
                // Duplicate new friend into a free orthogonal open neighbor.
                for d in Dir::ALL {
                    if edge_wall(&state.h_walls, &state.v_walls, pos, d) == WallKind::Open
                        && let Some(n) = pos.step(d)
                        && state.actor_at(n).is_none()
                    {
                        let mut copy = state.actors[cur_idx];
                        copy.pos = n;
                        let new_idx = state.actor_len as usize;
                        if state.push_actor(copy) {
                            skip_mask |= 1u32 << new_idx;
                        }
                        break;
                    }
                }
            }
            if owned.has_upgrade(38) {
                // TimeWarp the new friend (and any floor Item on `pos`, `"Move coisas para próxima zona."`) into next Zone.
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
            if owned.has_upgrade(39) {
                recharge_random_wand(state);
            }
        }

        Artifact::Scarecrow => {
            if state.actor_at(pos).is_some() {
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
            let allow_empty = owned.has_upgrade(49) && state.gems > 0;
            let start_has_animal = state.actor_at(pos).is_some_and(|i| i > 0);
            if !start_has_animal && !allow_empty {
                return false;
            }
            let through_walls = owned.has_upgrade(48);

            // Flood-fill connected component of living Animals starting at `pos`.
            let mut visited = 1u32 << pos.index();
            let mut queue = [pos; TILE_COUNT];
            let mut head = 0usize;
            let mut tail = 1usize;
            let mut hit_tiles = [pos; TILE_COUNT];
            let mut hit_len = 0usize;

            while head < tail {
                let cur = queue[head];
                head += 1;
                if state.actor_at(cur).is_some_and(|i| i > 0) {
                    hit_tiles[hit_len] = cur;
                    hit_len += 1;
                }
                for dir in Dir::ALL {
                    if !through_walls
                        && edge_wall(&state.h_walls, &state.v_walls, cur, dir) != WallKind::Open
                    {
                        continue;
                    }
                    if let Some(next) = cur.step(dir) {
                        let bit = 1u32 << next.index();
                        if (visited & bit) == 0 && state.actor_at(next).is_some_and(|i| i > 0) {
                            visited |= bit;
                            queue[tail] = next;
                            tail += 1;
                        }
                    }
                }
            }
            if hit_len == 0 {
                return false;
            }
            if !start_has_animal {
                state.gems -= 1;
            }

            let heal_friends = owned.has_upgrade(54);
            let apply_toxic = owned.has_upgrade(50);
            let apply_sleep = owned.has_upgrade(51);

            for &tpos in &hit_tiles[..hit_len] {
                if let Some(idx) = state.actor_at(tpos)
                    && idx > 0
                {
                    if heal_friends && state.actors[idx].friendly {
                        state.actors[idx].hp =
                            (state.actors[idx].hp + 1).min(state.actors[idx].kind.max_hp());
                    } else if !damage_animal(state, idx, 1, false, false, trace) {
                        if apply_toxic {
                            state.actors[idx].poisoned = true;
                            state.actors[idx].poison_wand = ARTIFACT_SOURCE_SENTINEL;
                            state.actors[idx].toxic_counter = 0;
                        }
                        if apply_sleep {
                            state.actors[idx].asleep = true;
                            skip_mask |= 1u32 << idx;
                        }
                    }
                }
            }
            if owned.has_upgrade(52) {
                recharge_random_wand(state);
            }
            // Upgrade `53` (*Tesouro de Cinco*): 5+ animals -> 5 treasures.
            if owned.has_upgrade(53) && hit_len >= 5 {
                spawn_n_treasures_near(state, pos, 5);
            }
            // Upgrade `55` (*Tesouro de Um*): 1 animal -> 2 treasures (v1.10 official rule, `[VERIFIED: oracle #066]`).
            if owned.has_upgrade(55) && hit_len == 1 {
                spawn_n_treasures_near(state, pos, 2);
            }
        }

        Artifact::RechargeLantern
        | Artifact::EscapeCloak
        | Artifact::PersonalWand
        | Artifact::TrashRod => return false,
    }

    let _ = slot;
    if !keep_active {
        let _ = state.artifacts.pop_front();
        reveal_personal_wand_if_front(state);
    }
    trace.on_event(TraceEvent::ArtifactUsed { artifact: kind });
    auto_unlock_if_treasure_gone(state, trace);
    finish_artifact_turn(state, skip_mask, false, trace);
    true
}

/// Execute [`crate::Action::UseArtifactWand`] (`RechargeLantern` targeting wand `0..5`).
pub fn use_artifact_wand<T: Trace>(state: &mut GameState, wand_idx: u8, trace: &mut T) -> bool {
    let wi = wand_idx as usize;
    if wi >= 5 {
        return false;
    }
    let Some((_, owned)) = state.artifacts.front() else {
        return false;
    };
    if owned.kind != Some(Artifact::RechargeLantern) {
        return false;
    }

    // Upgrade `18` (*Identificar Caro*): Gem identifies a charged wand.
    let mut did_something = false;
    if owned.has_upgrade(18)
        && state.gems > 0
        && state.wands[wi].charges > 0
        && state.wands[wi].slots.iter().any(|s| !s.revealed)
    {
        state.gems -= 1;
        for s in &mut state.wands[wi].slots {
            s.revealed = true;
        }
        did_something = true;
    }

    // Base charge (+1, or +2 with Upgrade `16` *Poupança*).
    // Non-Savings wand is rechargeable ONLY at `charges == 0` (`0 -> 1` or `0 -> 2`; `1` is REJECTED).
    // Savings wand is rechargeable up to `MAX_SAVINGS_CHARGES = 6` (`4 -> 6`, `5 -> 6`)
    // (`[VERIFIED: artifact_upgrades d_art2_upg16_savings_0chg, d_art2_upg16_savings_on_sav4]`).
    let target_add = if owned.has_upgrade(16) { 2 } else { 1 };
    let is_savings = state.wands[wi].has_effect(crate::Effect::Savings);
    let can_charge = state.wands[wi].charges == 0
        || (is_savings && state.wands[wi].charges < MAX_SAVINGS_CHARGES);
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
        did_something = true;
    }
    if !did_something {
        return false;
    }

    if owned.has_upgrade(17) {
        recharge_random_wand(state);
    }
    if owned.has_upgrade(20) {
        state.heal_wizard(1);
    }
    if owned.has_upgrade(21) {
        state.strong_right_arm_wand = ARTIFACT_SOURCE_SENTINEL;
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
    finish_artifact_turn(state, 0, is_instant, trace);
    true
}

/// Execute [`crate::Action::UseArtifactSlot`] (`TrashRod` restore OR `Trocar` active swap).
pub fn use_artifact_slot<T: Trace>(state: &mut GameState, target_slot: u8, trace: &mut T) -> bool {
    let Some((_, owned)) = state.artifacts.front() else {
        return false;
    };
    let Some(kind) = owned.kind else {
        return false;
    };
    if target_slot >= state.artifacts.owned_count {
        return false;
    }

    // Case 1: `TrashRod` (`9`) restores a previously used owned slot into `active[0]`.
    if kind == Artifact::TrashRod {
        if state.artifacts.active_slots().contains(&target_slot) {
            return false;
        }
        let keep_with_gem = owned.has_upgrade(77) && state.gems > 0;
        if keep_with_gem {
            state.gems -= 1;
            // Insert restored slot at front while keeping TrashRod right behind it.
            let len = state.artifacts.active_len as usize;
            if len < 5 {
                for i in (0..len).rev() {
                    state.artifacts.active[i + 1] = state.artifacts.active[i];
                }
                state.artifacts.active[0] = target_slot;
                state.artifacts.active_len += 1;
            }
        } else {
            state.artifacts.active[0] = target_slot;
        }

        // If restoring `PersonalWand`, restore its base charges and reveal if newly front.
        if state.artifacts.owned[target_slot as usize].kind == Some(Artifact::PersonalWand) {
            state.wands[5].charges = personal_wand_max_charges(&state.artifacts.owned[target_slot as usize]);
            reveal_personal_wand_if_front(state);
        }

        if owned.has_upgrade(72) {
            state.heal_wizard(1);
        }
        if owned.has_upgrade(73) {
            let wiz = state.actors[0].pos;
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
            state.strong_right_arm_wand = ARTIFACT_SOURCE_SENTINEL;
        }
        let is_instant = owned.has_upgrade(78);
        trace.on_event(TraceEvent::ArtifactUsed {
            artifact: Artifact::TrashRod,
        });
        finish_artifact_turn(state, 0, is_instant, trace);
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
    finish_artifact_turn(state, 0, false, trace);
    true
}

/// Execute [`crate::Action::CastPersonalWand`] (`wands[5]`).
pub fn cast_personal_wand<T: Trace>(state: &mut GameState, dir: Dir, trace: &mut T) -> bool {
    let Some((_, owned)) = state.artifacts.front() else {
        return false;
    };
    if owned.kind != Some(Artifact::PersonalWand) || state.wands[5].charges == 0 {
        return false;
    }
    let ok = step_cast(state, 5, dir, trace);
    if ok
        && state.wands[5].charges == 0
        && state
            .artifacts
            .front()
            .is_some_and(|(_, o)| o.kind == Some(Artifact::PersonalWand))
    {
        let _ = state.artifacts.pop_front();
    }
    ok
}

/// Passive `Artifact::EscapeCloak` (`7`) check before `step_animals`.
///
/// Returns `(cloak_active, cloak_golden)` when `EscapeCloak` is at `active[0]` and
/// either `>= 2` foe `Animal`s are adjacent to the `Wizard`, OR upgrade `56` (*Amuleto*)
/// is owned and `wizard.hp == 1` with `>= 1` adjacent foe `Animal` (`[VERIFIED: oracle #057b, #067]`).
#[must_use]
pub fn escape_cloak_check(state: &GameState) -> (bool, bool) {
    let Some((_, owned)) = state.artifacts.front() else {
        return (false, false);
    };
    if owned.kind != Some(Artifact::EscapeCloak) {
        return (false, false);
    }
    let wiz = state.actors[0].pos;
    let mut adj_foes = 0usize;
    for a in &state.actors[1..state.actor_len as usize] {
        if a.entering || !a.is_foe() || a.asleep {
            continue;
        }
        let phases = state.actor_has_trait(a, AnimalUpgrade::PhaseWalls);
        let adj = Dir::ALL.iter().any(|&d| {
            (phases || edge_wall(&state.h_walls, &state.v_walls, a.pos, d) == WallKind::Open)
                && a.pos.step(d) == Some(wiz)
        });
        if adj {
            adj_foes += 1;
        }
    }
    let trigger =
        adj_foes >= 2 || (owned.has_upgrade(56) && state.actors[0].hp == 1 && adj_foes >= 1);
    (trigger, trigger && owned.has_upgrade(61))
}

/// Finalize passive `EscapeCloak` (`7`) after `step_animals` reflected attacks.
pub fn consume_escape_cloak<T: Trace>(state: &mut GameState, trace: &mut T) {
    let Some((_, owned)) = state.artifacts.front() else {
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
        state.strong_right_arm_wand = ARTIFACT_SOURCE_SENTINEL;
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
    state.keys = state.keys.saturating_sub(5);
    state.secret_door = None;
    state.in_secret_room = true;

    let entrance_side = secret.side.opposite();
    let entrance = Door::new(entrance_side, secret.pos);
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
    let mut next_wiz = Actor::wizard(new_wiz_pos, prev_wiz.hp);
    next_wiz.poisoned = prev_wiz.poisoned;
    next_wiz.poison_wand = prev_wiz.poison_wand;
    next_wiz.toxic_counter = prev_wiz.toxic_counter;
    state.actor_len = 0;
    state.push_actor(next_wiz);
    for (animal, pos) in generated.animals {
        state.push_actor(Actor::animal(animal, pos));
    }
    state.item_len = 0;
    state.push_item(FloorItem {
        kind: Item::Key,
        pos: generated.key,
    });
    let locked_kind = state.pop_extra_treasure();
    state.push_item(FloorItem {
        kind: locked_kind,
        pos: generated.treasure,
    });

    // Open Secret Room modal BEFORE the 2 item shimmer draws (`[VERIFIED: m2_oracle_batch b2_secret_enter_*]`):
    state.artifacts.secret_room_modal = true;
    open_upgrade_or_treasure_modal(state);

    let _ = state.rng.next_f32();
    let _ = state.rng.next_f32();
    trace.on_event(TraceEvent::SecretDoorEntered);
}

/// Resolve an open modal dialog (`ChooseModal(choice)`).
pub fn choose_modal<T: Trace>(state: &mut GameState, choice: u8, trace: &mut T) -> bool {
    let m = state.artifacts.modal;
    if m[0] < 0 {
        return false;
    }

    // Treasure Choice modal: `[25, -1, -1, 0]` (*Escolha tesouro*).
    // - 0-Artifact Secret Room: choice 2 = *Duas Gemas* (+2 gems, +2 score, ac 25->24).
    // - 5-Maxed-Artifacts 5-Gem Stage 3: choice 2 = *O Cofre* (+5 score, gems & ac unchanged)
    //   (`[VERIFIED: fan_quirks c3c_5gem_5maxed_opt0..2]`).
    if m[3] == 0 && m[0] == 25 {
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
        state.artifacts.modal = [-1, -1, -1, 0];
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
            // `PersonalWand` upgrades take immediate effect on `wands[5]`.
            if (64..=67).contains(&upg_id) {
                for s in &mut state.wands[5].slots {
                    if !s.revealed {
                        s.revealed = true;
                        break;
                    }
                }
            } else if (68..=71).contains(&upg_id) {
                state.wands[5].charges += 1;
            }
        }
        state.artifacts.modal[0] = -1;
        state.artifacts.modal[1] = -1;
        if state.artifacts.secret_room_modal {
            state.artifacts.secret_room_modal = false;
            state.action_counter = state.action_counter.saturating_sub(1);
        }
        trace.on_event(TraceEvent::ModalResolved { choice });
        return true;
    }

    false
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
    let animal_upgrades = state.animal_upgrades;
    let warped_actors = state.warped_actors;
    let warped_actor_len = state.warped_actor_len as usize;
    let warped_items = state.warped_items;
    let warped_item_len = state.warped_item_len as usize;
    let next_entrance = Door::new(state.exit.side.opposite(), state.exit.pos);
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

    // Materialize inter-game `warped_actors` and `warped_items` into Game `k+1` Zone 1.
    for a in warped_actors.iter().take(warped_actor_len) {
        let mut carried = *a;
        let mut occ = 0u32;
        for existing in next.actors() {
            occ |= 1u32 << existing.pos.index();
        }
        carried.pos = nearest_free_tile(&mut next.rng, carried.pos, occ);
        next.push_actor(carried);
    }
    for it in warped_items.iter().take(warped_item_len) {
        let mut carried = *it;
        let mut occ = 0u32;
        for existing in next.items() {
            occ |= 1u32 << existing.pos.index();
        }
        carried.pos = nearest_free_tile(&mut next.rng, carried.pos, occ);
        next.push_item(carried);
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
        state.artifacts.modal = [25, -1, -1, 0];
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
    let base = (kind as u8) * 8;
    let mut pool = [0u8; 8];
    let mut plen = 0usize;
    for k in 0..8u8 {
        let upg = base + k;
        if !state.artifacts.owned[slot as usize].has_upgrade(upg) {
            pool[plen] = upg;
            plen += 1;
        }
    }
    if plen >= 2 {
        state.rng.shuffle(&mut pool[..plen]);
        state.artifacts.modal = [pool[0] as i8, pool[1] as i8, slot as i8, 1];
    } else if plen == 1 {
        state.artifacts.modal = [pool[0] as i8, pool[0] as i8, slot as i8, 1];
    } else {
        state.artifacts.modal = [-1, -1, -1, 0];
    }
}

fn finish_artifact_turn<T: Trace>(
    state: &mut GameState,
    skip_mask: u32,
    is_instant: bool,
    trace: &mut T,
) {
    if state.outcome != Outcome::Playing {
        return;
    }
    if is_instant {
        check_five_gem_offer(state);
        return;
    }
    run_animal_phase(state, skip_mask, trace);
    tick_action_counter(state, trace);
    check_five_gem_offer(state);
    resolve_wizard_sleep(state, trace);
}

#[inline]
const fn rgb_chroma_l1_x3(c: [u16; 3]) -> u16 {
    let s = c[0] + c[1] + c[2];
    (3 * c[0]).abs_diff(s) + (3 * c[1]).abs_diff(s) + (3 * c[2]).abs_diff(s)
}

/// Open the 5-`Gem` progression modal at turn end (`gems >= 5` and no modal open):
/// - Stage 1 (`owned_count < 5`): offer next 2 `Artifact`s from `deck`, drawing contrasting RGB
///   card colors (`|r-m|+|g-m|+|b-m| >= 64` each and L1 distance `>= 128`, verified 28/28 across
///   `tb3_02`, `b2_fifth_gem_*`, and `fan_quirks c3a_*`).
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
        if rgb_chroma_l1_x3(c0) >= 192 && rgb_chroma_l1_x3(c1) >= 192 && l1 >= 128 {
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
        state.heal_wizard(WIZARD_MAX_HP);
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
    let mut cands = [0usize; 5];
    let mut clen = 0usize;
    for (i, w) in state.wands[..5].iter().enumerate() {
        if w.charges == 0 || (w.has_effect(crate::Effect::Savings) && w.charges < MAX_SAVINGS_CHARGES)
        {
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
    src_idx: usize,
    kind: ActorKind,
    trace: &mut T,
) {
    let mut cands = [0usize; MAX_ACTORS];
    let mut clen = 0usize;
    for (j, a) in state
        .actors
        .iter()
        .enumerate()
        .take(state.actor_len as usize)
        .skip(1)
    {
        if j != src_idx && !a.entering && a.is_foe() && a.kind == kind {
            cands[clen] = j;
            clen += 1;
        }
    }
    if clen > 0 {
        state.rng.shuffle(&mut cands[..clen]);
        let _ = damage_animal(state, cands[0], u8::MAX, false, false, trace);
    }
}

fn spawn_n_treasures_near(state: &mut GameState, origin: Pos, count: usize) {
    let count = count.min(usize::from(
        MAX_EXTRA_TREASURES.saturating_sub(state.extra_treasures_spawned),
    ));
    if count == 0 {
        return;
    }
    // Pick all `count` destination tiles BEFORE drawing item shimmers (`[VERIFIED: oracle #067]`).
    // Tile 0 is `origin` if free (0 shuffle draws); additional tiles search nearest free distances
    // via column-major `shuffle`, and items are popped in order with `origin` first in `items`.
    let mut occ = 0u32;
    for it in state.items() {
        occ |= 1u32 << it.pos.index();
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
            for x in 0..5u8 {
                for y in 0..5u8 {
                    let p = Pos::new(x, y);
                    let d = x.abs_diff(origin.x) + y.abs_diff(origin.y);
                    if d == dist && (occ & (1u32 << p.index())) == 0 {
                        pool[len] = p;
                        len += 1;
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
            pos: chosen[k],
        });
        state.extra_treasures_spawned += 1;
    }
}

fn move_exit_to_wizard(state: &mut GameState) {
    let wiz = state.actors[0].pos;
    // Prefer an outer border side touching the Wizard's tile that doesn't collide with
    // the Entrance or SecretDoor (e.g. when standing on a corner like `(0, 0)`).
    let mut fallback = None;
    for side in Dir::ALL {
        if wiz.step(side).is_none() {
            let slot = match side {
                Dir::West | Dir::East => wiz.y,
                Dir::North | Dir::South => wiz.x,
            };
            let cand = Door::new(side, slot);
            if cand != state.entrance && Some(cand) != state.secret_door {
                state.exit = cand;
                return;
            }
            if fallback.is_none() {
                fallback = Some(cand);
            }
        }
    }
    if let Some(cand) = fallback {
        state.exit = cand;
    }
}
