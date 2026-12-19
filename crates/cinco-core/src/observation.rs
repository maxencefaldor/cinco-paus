//! Zero-allocation observation encoding (`Omniscient`, `Realistic`, `Belief`) for reinforcement
//! learning and JAX.
//!
//! All three [`ObservationMode`]s emit identical tensor shapes so the exact same neural network
//! architecture (and asymmetric actor-critic setups) works across all modes with zero
//! shape branching:
//! - `board`: `[5, 5, BOARD_CHANNELS]` (`y`-major `[y, x, c]` for `(height, width, channels)` conv nets)
//! - `wands`: `[5, 5, WAND_SLOT_FEATURES]` (`5` active wands × `5` slots × (`50` effect probabilities + `1` revealed flag))
//! - `globals`: `[GLOBAL_FEATURES]`
//! - `action_mask`: `[ACTION_COUNT]` (`bool`)

use crate::beam::edge_wall;
use crate::belief::WandBelief;
use crate::state::{ActorKind, GameState, WIZARD_MAX_HEALTH};
use crate::step::legal_actions_mask;
use crate::{Action, BOARD_SIZE, Direction, Effect, Position, WallKind};

/// Number of spatial channels per tile in `board` (`[5, 5, 31]`).
pub const BOARD_CHANNELS: usize = 31;
/// Flattened size of one `board` observation (`5 * 5 * 31 = 775`).
pub const BOARD_FLAT_SIZE: usize = BOARD_SIZE * BOARD_SIZE * BOARD_CHANNELS;

/// Feature width per `Wand` slot (`50` `Effect` indicators/probabilities + `1` revealed flag).
pub const WAND_SLOT_FEATURES: usize = Effect::COUNT + 1;
/// Flattened size of one `wands` observation (`5 * 5 * 51 = 1275`).
pub const WANDS_FLAT_SIZE: usize = 5 * 5 * WAND_SLOT_FEATURES;

/// Number of global scalar features per observation.
pub const GLOBAL_FEATURES: usize = 29;

/// Number of discrete single-`Game` actions (`4` moves + `20` casts).
pub const ACTION_COUNT: usize = Action::COUNT;

/// Information visibility mode for observation encoding.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ObservationMode {
    /// Full ground-truth `Wand` `Effect`s exposed (useful for Oracle critics & upper-bound training).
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
pub fn write_observation(
    state: &GameState,
    belief: &WandBelief,
    mode: ObservationMode,
    board_output: &mut [f32],
    wands_output: &mut [f32],
    globals_output: &mut [f32],
) {
    debug_assert_eq!(board_output.len(), BOARD_FLAT_SIZE);
    debug_assert_eq!(wands_output.len(), WANDS_FLAT_SIZE);
    debug_assert_eq!(globals_output.len(), GLOBAL_FEATURES);

    board_output.fill(0.0);
    wands_output.fill(0.0);
    globals_output.fill(0.0);

    // 1. Spatial board tensor [y, x, c].
    for y in 0..BOARD_SIZE {
        for x in 0..BOARD_SIZE {
            let position = Position::new(x as u8, y as u8);
            let base = (y * BOARD_SIZE + x) * BOARD_CHANNELS;
            let tile = state.tiles[position.index()];
            if tile.has_thorns() {
                board_output[base + 18] = 1.0;
            }
            if tile.blood > 0 {
                board_output[base + 19] = 1.0;
            }
            for (direction_index, direction) in Direction::ALL.iter().enumerate() {
                match edge_wall(&state.h_walls, &state.v_walls, position, *direction) {
                    WallKind::Open => {}
                    WallKind::Wall => board_output[base + 20 + direction_index] = 1.0,
                    WallKind::Lock => board_output[base + 24 + direction_index] = 1.0,
                }
            }
        }
    }

    // Actors (Wizard + living Animals).
    for actor in state.actors() {
        let base =
            (actor.position.y as usize * BOARD_SIZE + actor.position.x as usize) * BOARD_CHANNELS;
        match actor.kind {
            ActorKind::Wizard => {
                board_output[base] = 1.0;
                board_output[base + 1] = f32::from(actor.health) / f32::from(WIZARD_MAX_HEALTH);
            }
            ActorKind::Scarecrow => {
                // Friendly decoy shares the friendly/health channels cleanly.
                board_output[base + 7] = f32::from(actor.health) / f32::from(WIZARD_MAX_HEALTH);
                board_output[base + 11] = 1.0;
            }
            ActorKind::Animal(kind) => {
                board_output[base + 2 + kind as usize] = 1.0;
                board_output[base + 7] = f32::from(actor.health) / 4.0;
                if actor.asleep {
                    board_output[base + 8] = 1.0;
                }
                if actor.poisoned {
                    board_output[base + 9] = 1.0;
                }
                board_output[base + 10] = f32::from(actor.toxic_counter) / 4.0;
                if actor.friendly {
                    board_output[base + 11] = 1.0;
                }
                if actor.entering {
                    board_output[base + 12] = 1.0;
                }
            }
        }
    }

    // Floor Items.
    for item in state.items() {
        let base =
            (item.position.y as usize * BOARD_SIZE + item.position.x as usize) * BOARD_CHANNELS;
        board_output[base + 13 + item.kind as usize] = 1.0;
    }

    // Doors and Locked Treasure spatial markers.
    let exit_tile = state.exit.tile();
    board_output[(exit_tile.y as usize * BOARD_SIZE + exit_tile.x as usize) * BOARD_CHANNELS + 28] =
        1.0;
    let entrance_tile = state.entrance.tile();
    board_output
        [(entrance_tile.y as usize * BOARD_SIZE + entrance_tile.x as usize) * BOARD_CHANNELS + 29] =
        1.0;
    if let Some(locked_position) = state.locked_treasure {
        board_output[(locked_position.y as usize * BOARD_SIZE + locked_position.x as usize)
            * BOARD_CHANNELS
            + 30] = 1.0;
    }

    // 2. Wands tensor [wand 0..5, slot 0..5, 51].
    for wand_index in 0..5 {
        for slot_index in 0..5 {
            let base = (wand_index * 5 + slot_index) * WAND_SLOT_FEATURES;
            let slot = state.wands[wand_index].slots[slot_index];
            if slot.revealed {
                wands_output[base + slot.effect as usize] = 1.0;
                wands_output[base + Effect::COUNT] = 1.0;
            } else {
                match mode {
                    ObservationMode::Omniscient => {
                        wands_output[base + slot.effect as usize] = 1.0;
                    }
                    ObservationMode::Realistic => {}
                    ObservationMode::Belief => {
                        belief.write_slot_distribution(
                            state,
                            wand_index,
                            slot_index,
                            &mut wands_output[base..base + Effect::COUNT],
                        );
                    }
                }
            }
        }
    }

    // 3. Global scalars [29].
    for wand_index in 0..5 {
        let charges = state.wands[wand_index].charges;
        globals_output[wand_index] = f32::from(charges) / 10.0;
        globals_output[5 + wand_index] = if charges > 0 { 1.0 } else { 0.0 };
    }
    if usize::from(state.zone) < 5 {
        globals_output[10 + usize::from(state.zone)] = 1.0;
    }
    globals_output[15] = f32::from(state.wizard().health) / f32::from(WIZARD_MAX_HEALTH);
    globals_output[16] = f32::from(state.score) / 50.0;
    globals_output[17] = f32::from(state.gems) / 5.0;
    globals_output[18] = f32::from(state.keys) / 5.0;
    globals_output[19] = f32::from(state.action_counter) / 24.0;
    globals_output[20] = f32::from(state.reinforcements_spawned) / 5.0;
    globals_output[21] = if state.wizard().rooted_wand >= 0 {
        1.0
    } else {
        0.0
    };
    globals_output[22] = if state.strong_right_arm_wand >= 0 {
        1.0
    } else {
        0.0
    };
    globals_output[23] = f32::from(state.warped_actor_len) / 5.0;
    globals_output[24] = f32::from(state.warped_item_len) / 5.0;
    globals_output[25 + state.exit.side as usize] = 1.0;
}

/// Write the 24-element legal action mask (`bool`) directly into `mask_output`.
#[inline]
pub fn write_action_mask(state: &GameState, mask_output: &mut [bool]) {
    debug_assert_eq!(mask_output.len(), ACTION_COUNT);
    let bits = legal_actions_mask(state);
    for (index, slot) in mask_output.iter_mut().enumerate().take(ACTION_COUNT) {
        *slot = (bits & (1u32 << index)) != 0;
    }
}

#[cfg(test)]
mod tests {
    use super::{
        ACTION_COUNT, BOARD_FLAT_SIZE, GLOBAL_FEATURES, ObservationMode, WANDS_FLAT_SIZE,
        write_action_mask, write_observation,
    };
    use crate::belief::WandBelief;
    use crate::state::GameState;

    #[test]
    fn observation_modes_produce_finite_consistent_tensors() {
        let state = GameState::new(12345);
        let belief = WandBelief::new();
        let mut board = [0.0f32; BOARD_FLAT_SIZE];
        let mut wands = [0.0f32; WANDS_FLAT_SIZE];
        let mut globals = [0.0f32; GLOBAL_FEATURES];
        let mut mask = [false; ACTION_COUNT];

        for mode in [
            ObservationMode::Omniscient,
            ObservationMode::Realistic,
            ObservationMode::Belief,
        ] {
            write_observation(&state, &belief, mode, &mut board, &mut wands, &mut globals);
            write_action_mask(&state, &mut mask);
            assert!(board.iter().all(|v| v.is_finite()));
            assert!(wands.iter().all(|v| v.is_finite()));
            assert!(globals.iter().all(|v| v.is_finite()));
            assert!(mask.iter().any(|&m| m));
        }
    }
}
