//! Zero-allocation observation encoding (`Omniscient`, `Realistic`, `Belief`) for RL & JAX.
//!
//! All three [`ObsMode`]s emit identical tensor shapes so the exact same neural network
//! architecture (and asymmetric actor-critic setups) works across all modes with zero
//! shape branching:
//! - `board`: `[5, 5, BOARD_CHANNELS]` (`y`-major `[y, x, c]` for `(H, W, C)` conv nets)
//! - `wands`: `[5, 5, WAND_SLOT_DIM]` (`5` active wands × `5` slots × (`50` effect probs + `1` revealed flag))
//! - `globals`: `[GLOBAL_DIM]`
//! - `action_mask`: `[ACTION_COUNT]` (`bool`)

use crate::beam::edge_wall;
use crate::belief::WandBelief;
use crate::state::{ActorKind, GameState, WIZARD_MAX_HP};
use crate::step::legal_actions_mask;
use crate::{Action, BOARD_SIZE, Dir, Effect, Pos, WallKind};

/// Number of spatial channels per tile in `board` (`[5, 5, 31]`).
pub const BOARD_CHANNELS: usize = 31;
/// Flattened size of one `board` observation (`5 * 5 * 31 = 775`).
pub const BOARD_FLAT: usize = BOARD_SIZE * BOARD_SIZE * BOARD_CHANNELS;

/// Feature width per `Wand` slot (`50` `Effect` indicators/probabilities + `1` revealed flag).
pub const WAND_SLOT_DIM: usize = Effect::COUNT + 1;
/// Flattened size of one `wands` observation (`5 * 5 * 51 = 1275`).
pub const WANDS_FLAT: usize = 5 * 5 * WAND_SLOT_DIM;

/// Number of global scalar features per observation.
pub const GLOBAL_DIM: usize = 29;

/// Number of discrete single-`Game` actions (`4` moves + `20` casts).
pub const ACTION_COUNT: usize = Action::COUNT;

/// Information visibility mode for observation encoding.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ObsMode {
    /// Full ground-truth `Wand` `Effect`s exposed (useful for Oracle critics & upper-bound RL).
    Omniscient,
    /// Strict POMDP: unrevealed `Wand` slots are zeroed out (no belief computation).
    Realistic,
    /// Belief-augmented POMDP: unrevealed `Wand` slots contain exact Bayesian posteriors.
    Belief,
}

/// Write spatial `board` (`[5, 5, 31]`, row-major `[y, x, c]`), `wands` (`[5, 5, 51]`),
/// and `globals` (`[29]`) directly into caller-owned contiguous slices (zero allocations).
///
/// # Panics
/// Panics in debug builds if any output slice has the wrong length.
#[allow(clippy::too_many_lines)]
pub fn write_obs(
    state: &GameState,
    belief: &WandBelief,
    mode: ObsMode,
    board_out: &mut [f32],
    wands_out: &mut [f32],
    globals_out: &mut [f32],
) {
    debug_assert_eq!(board_out.len(), BOARD_FLAT);
    debug_assert_eq!(wands_out.len(), WANDS_FLAT);
    debug_assert_eq!(globals_out.len(), GLOBAL_DIM);

    board_out.fill(0.0);
    wands_out.fill(0.0);
    globals_out.fill(0.0);

    // 1. Spatial board tensor [y, x, c].
    for y in 0..BOARD_SIZE {
        for x in 0..BOARD_SIZE {
            let pos = Pos::new(x as u8, y as u8);
            let base = (y * BOARD_SIZE + x) * BOARD_CHANNELS;
            let tile = state.tiles[pos.index()];
            if tile.has_thorns() {
                board_out[base + 18] = 1.0;
            }
            if tile.blood > 0 {
                board_out[base + 19] = 1.0;
            }
            for (d_idx, dir) in Dir::ALL.iter().enumerate() {
                match edge_wall(&state.h_walls, &state.v_walls, pos, *dir) {
                    WallKind::Open => {}
                    WallKind::Wall => board_out[base + 20 + d_idx] = 1.0,
                    WallKind::Lock => board_out[base + 24 + d_idx] = 1.0,
                }
            }
        }
    }

    // Actors (Wizard + living Animals).
    for actor in state.actors() {
        let base = (actor.pos.y as usize * BOARD_SIZE + actor.pos.x as usize) * BOARD_CHANNELS;
        match actor.kind {
            ActorKind::Wizard => {
                board_out[base] = 1.0;
                board_out[base + 1] = f32::from(actor.hp) / f32::from(WIZARD_MAX_HP);
            }
            ActorKind::Scarecrow => {
                // Friendly decoy shares the friendly/hp channels cleanly.
                board_out[base + 7] = f32::from(actor.hp) / f32::from(WIZARD_MAX_HP);
                board_out[base + 11] = 1.0;
            }
            ActorKind::Animal(kind) => {
                board_out[base + 2 + kind as usize] = 1.0;
                board_out[base + 7] = f32::from(actor.hp) / 4.0;
                if actor.asleep {
                    board_out[base + 8] = 1.0;
                }
                if actor.poisoned {
                    board_out[base + 9] = 1.0;
                }
                board_out[base + 10] = f32::from(actor.toxic_counter) / 4.0;
                if actor.friendly {
                    board_out[base + 11] = 1.0;
                }
                if actor.entering {
                    board_out[base + 12] = 1.0;
                }
            }
        }
    }

    // Floor Items.
    for item in state.items() {
        let base = (item.pos.y as usize * BOARD_SIZE + item.pos.x as usize) * BOARD_CHANNELS;
        board_out[base + 13 + item.kind as usize] = 1.0;
    }

    // Doors and Locked Treasure spatial markers.
    let exit_tile = state.exit.tile();
    board_out[(exit_tile.y as usize * BOARD_SIZE + exit_tile.x as usize) * BOARD_CHANNELS + 28] =
        1.0;
    let ent_tile = state.entrance.tile();
    board_out[(ent_tile.y as usize * BOARD_SIZE + ent_tile.x as usize) * BOARD_CHANNELS + 29] = 1.0;
    if let Some(lt) = state.locked_treasure {
        board_out[(lt.y as usize * BOARD_SIZE + lt.x as usize) * BOARD_CHANNELS + 30] = 1.0;
    }

    // 2. Wands tensor [wand 0..5, slot 0..5, 51].
    for w in 0..5 {
        for s in 0..5 {
            let base = (w * 5 + s) * WAND_SLOT_DIM;
            let slot = state.wands[w].slots[s];
            if slot.revealed {
                wands_out[base + slot.effect as usize] = 1.0;
                wands_out[base + Effect::COUNT] = 1.0;
            } else {
                match mode {
                    ObsMode::Omniscient => {
                        wands_out[base + slot.effect as usize] = 1.0;
                    }
                    ObsMode::Realistic => {}
                    ObsMode::Belief => {
                        belief.write_slot_distribution(
                            state,
                            w,
                            s,
                            &mut wands_out[base..base + Effect::COUNT],
                        );
                    }
                }
            }
        }
    }

    // 3. Global scalars [29].
    for w in 0..5 {
        let c = state.wands[w].charges;
        globals_out[w] = f32::from(c) / 10.0;
        globals_out[5 + w] = if c > 0 { 1.0 } else { 0.0 };
    }
    if usize::from(state.zone) < 5 {
        globals_out[10 + usize::from(state.zone)] = 1.0;
    }
    globals_out[15] = f32::from(state.wizard().hp) / f32::from(WIZARD_MAX_HP);
    globals_out[16] = f32::from(state.score) / 50.0;
    globals_out[17] = f32::from(state.gems) / 5.0;
    globals_out[18] = f32::from(state.keys) / 5.0;
    globals_out[19] = f32::from(state.action_counter) / 24.0;
    globals_out[20] = f32::from(state.reinforcements_spawned) / 5.0;
    globals_out[21] = if state.wizard().rooted_wand >= 0 {
        1.0
    } else {
        0.0
    };
    globals_out[22] = if state.strong_right_arm_wand >= 0 {
        1.0
    } else {
        0.0
    };
    globals_out[23] = f32::from(state.warped_actor_len) / 5.0;
    globals_out[24] = f32::from(state.warped_item_len) / 5.0;
    globals_out[25 + state.exit.side as usize] = 1.0;
}

/// Write the 24-element legal action mask (`bool`) directly into `mask_out`.
#[inline]
pub fn write_action_mask(state: &GameState, mask_out: &mut [bool]) {
    debug_assert_eq!(mask_out.len(), ACTION_COUNT);
    let bits = legal_actions_mask(state);
    for (i, slot) in mask_out.iter_mut().enumerate().take(ACTION_COUNT) {
        *slot = (bits & (1u32 << i)) != 0;
    }
}

#[cfg(test)]
mod tests {
    use super::{
        ACTION_COUNT, BOARD_FLAT, GLOBAL_DIM, ObsMode, WANDS_FLAT, write_action_mask, write_obs,
    };
    use crate::belief::WandBelief;
    use crate::state::GameState;

    #[test]
    fn observation_modes_produce_finite_consistent_tensors() {
        let state = GameState::new(12345);
        let belief = WandBelief::new();
        let mut board = [0.0f32; BOARD_FLAT];
        let mut wands = [0.0f32; WANDS_FLAT];
        let mut globals = [0.0f32; GLOBAL_DIM];
        let mut mask = [false; ACTION_COUNT];

        for mode in [ObsMode::Omniscient, ObsMode::Realistic, ObsMode::Belief] {
            write_obs(&state, &belief, mode, &mut board, &mut wands, &mut globals);
            write_action_mask(&state, &mut mask);
            assert!(board.iter().all(|v| v.is_finite()));
            assert!(wands.iter().all(|v| v.is_finite()));
            assert!(globals.iter().all(|v| v.is_finite()));
            assert!(mask.iter().any(|&m| m));
        }
    }
}
