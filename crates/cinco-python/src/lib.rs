//! High-throughput `PyO3` + Rayon bindings for *Cinco Paus* (`cinco-core`) feeding `NumPy` & JAX.
//!
//! Zero heap allocations inside the parallel Rayon step loop, GIL-free parallel stepping via
//! `py.detach`, and support for all three observation modes (`omniscient`, `realistic`, `belief`)
//! plus structured turn event traces (`Environment::step_with_trace`).

use std::fmt::Write as _;

use cinco_core::beam::edge_wall;
use cinco_core::{
    ACTION_COUNT, Action, ActorKind, Animal, BOARD_CHANNELS, BOARD_FLAT_SIZE, BOARD_SIZE,
    Direction, DiscardTrace, Effect, GLOBAL_FEATURES, GameState, Item, MonkeyRng, ObservationMode,
    Outcome, Position, SolverConfig, Trace, TraceEvent, WAND_SLOT_FEATURES, WANDS_FLAT_SIZE,
    WallKind, WandBelief, choose_action, evaluate, legal_actions_mask, step, write_action_mask,
    write_observation,
};
use numpy::{
    PyArray1, PyArray3, PyArray4, PyArrayMethods, PyReadonlyArray1, PyReadwriteArray1,
    PyReadwriteArray2, PyReadwriteArray4, PyUntypedArrayMethods,
};
use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use pyo3::types::{PyDict, PyList};
use rayon::prelude::*;

// Clean exact type aliases for Python return values.
type BatchObservation<'py> = (
    Bound<'py, PyArray4<f32>>,
    Bound<'py, PyArray4<f32>>,
    Bound<'py, numpy::PyArray2<f32>>,
    Bound<'py, numpy::PyArray2<bool>>,
);

type BatchStepOutput<'py> = (
    Bound<'py, PyArray4<f32>>,
    Bound<'py, PyArray4<f32>>,
    Bound<'py, numpy::PyArray2<f32>>,
    Bound<'py, numpy::PyArray2<bool>>,
    Bound<'py, PyArray1<f32>>,
    Bound<'py, PyArray1<bool>>,
    Bound<'py, PyArray1<bool>>,
    Bound<'py, PyDict>,
);

type SingleObservation<'py> = (
    Bound<'py, PyArray3<f32>>,
    Bound<'py, PyArray3<f32>>,
    Bound<'py, PyArray1<f32>>,
    Bound<'py, PyArray1<bool>>,
);

fn parse_observation_mode(mode: &str) -> PyResult<ObservationMode> {
    match mode {
        "omniscient" => Ok(ObservationMode::Omniscient),
        "realistic" => Ok(ObservationMode::Realistic),
        "belief" => Ok(ObservationMode::Belief),
        other => Err(PyValueError::new_err(format!(
            "unknown observation_mode '{other}': expected 'omniscient', 'realistic', or 'belief'"
        ))),
    }
}

/// Per-environment state + deterministic reset RNG + episode step counter.
#[derive(Debug, Clone)]
struct EnvironmentSlot {
    state: GameState,
    belief: WandBelief,
    reset_rng: MonkeyRng,
    steps: u32,
}

impl EnvironmentSlot {
    fn new(seed: i32) -> Self {
        let mut reset_rng = MonkeyRng::new(seed);
        let first_seed = next_episode_seed(&mut reset_rng);
        Self {
            state: GameState::new(first_seed),
            belief: WandBelief::new(),
            reset_rng,
            steps: 0,
        }
    }

    fn reset_next(&mut self) {
        let episode_seed = next_episode_seed(&mut self.reset_rng);
        self.state = GameState::new(episode_seed);
        self.belief = WandBelief::new();
        self.steps = 0;
    }
}

#[inline]
fn next_episode_seed(rng: &mut MonkeyRng) -> i32 {
    let _ = rng.next_f32();
    rng.seed()
}

#[derive(Debug, Clone, Copy)]
struct RewardConfig {
    win_bonus: f32,
    loss_penalty: f32,
    zone_bonus: f32,
}

/// Execute one step on a single `EnvironmentSlot` (with optional auto-reset) and write outputs directly.
#[allow(clippy::too_many_arguments)]
#[inline]
fn step_environment(
    slot: &mut EnvironmentSlot,
    action_index: i32,
    observation_mode: ObservationMode,
    max_steps: u32,
    reward_config: RewardConfig,
    board_output: &mut [f32],
    wands_output: &mut [f32],
    globals_output: &mut [f32],
    mask_output: &mut [bool],
    reward_output: &mut f32,
    done_output: &mut bool,
    truncated_output: &mut bool,
    episode_score_output: &mut i32,
    episode_zone_output: &mut u8,
    episode_won_output: &mut bool,
    episode_steps_output: &mut u32,
) {
    let previous = slot.state;
    let action = usize::try_from(action_index)
        .ok()
        .and_then(Action::from_index);

    if let Some(action) = action
        && step(&mut slot.state, action, &mut DiscardTrace)
    {
        if observation_mode == ObservationMode::Belief {
            slot.belief.observe_step(&previous, action, &slot.state);
        }
        slot.steps += 1;
    }

    let score_delta = f32::from(slot.state.score) - f32::from(previous.score);
    let zone_delta = if slot.state.zone > previous.zone {
        reward_config.zone_bonus
    } else {
        0.0
    };
    let terminal_bonus = match slot.state.outcome {
        Outcome::Won => reward_config.win_bonus,
        Outcome::Lost => -reward_config.loss_penalty,
        Outcome::Playing => 0.0,
    };
    *reward_output = score_delta + zone_delta + terminal_bonus;

    let done = slot.state.outcome != Outcome::Playing;
    let truncated = !done && max_steps > 0 && slot.steps >= max_steps;
    *done_output = done;
    *truncated_output = truncated;

    if done || truncated {
        *episode_score_output = i32::from(slot.state.score);
        *episode_zone_output = slot.state.zone;
        *episode_won_output = slot.state.outcome == Outcome::Won;
        *episode_steps_output = slot.steps;
        slot.reset_next();
    } else {
        *episode_score_output = 0;
        *episode_zone_output = 0;
        *episode_won_output = false;
        *episode_steps_output = 0;
    }

    write_observation(
        &slot.state,
        &slot.belief,
        observation_mode,
        board_output,
        wands_output,
        globals_output,
    );
    write_action_mask(&slot.state, mask_output);
}

/// High-throughput Rayon-parallelized vectorized *Cinco Paus* environment.
#[pyclass]
#[derive(Debug)]
struct VectorizedEnvironment {
    environments: Vec<EnvironmentSlot>,
    observation_mode: ObservationMode,
    max_steps: u32,
    reward_config: RewardConfig,
    pool: Option<rayon::ThreadPool>,
}

fn run_in_pool<F: FnOnce() + Send>(pool: Option<&rayon::ThreadPool>, task: F) {
    if let Some(pool) = pool {
        pool.install(task);
    } else {
        task();
    }
}

fn observe_into_slices(
    environments: &[EnvironmentSlot],
    pool: Option<&rayon::ThreadPool>,
    mode: ObservationMode,
    board: &mut [f32],
    wands: &mut [f32],
    globals: &mut [f32],
    mask: &mut [bool],
) {
    run_in_pool(pool, || {
        environments
            .par_iter()
            .zip(board.par_chunks_exact_mut(BOARD_FLAT_SIZE))
            .zip(wands.par_chunks_exact_mut(WANDS_FLAT_SIZE))
            .zip(globals.par_chunks_exact_mut(GLOBAL_FEATURES))
            .zip(mask.par_chunks_exact_mut(ACTION_COUNT))
            .for_each(|((((slot, board_slice), wands_slice), globals_slice), mask_slice)| {
                write_observation(
                    &slot.state,
                    &slot.belief,
                    mode,
                    board_slice,
                    wands_slice,
                    globals_slice,
                );
                write_action_mask(&slot.state, mask_slice);
            });
    });
}

#[allow(clippy::too_many_arguments)]
fn step_into_slices(
    environments: &mut [EnvironmentSlot],
    pool: Option<&rayon::ThreadPool>,
    actions: &[i32],
    observation_mode: ObservationMode,
    max_steps: u32,
    reward_config: RewardConfig,
    board: &mut [f32],
    wands: &mut [f32],
    globals: &mut [f32],
    mask: &mut [bool],
    reward: &mut [f32],
    done: &mut [bool],
    truncated: &mut [bool],
    episode_score: &mut [i32],
    episode_zone: &mut [u8],
    episode_won: &mut [bool],
    episode_steps: &mut [u32],
) {
    run_in_pool(pool, || {
        environments
            .par_iter_mut()
            .enumerate()
            .zip(board.par_chunks_exact_mut(BOARD_FLAT_SIZE))
            .zip(wands.par_chunks_exact_mut(WANDS_FLAT_SIZE))
            .zip(globals.par_chunks_exact_mut(GLOBAL_FEATURES))
            .zip(mask.par_chunks_exact_mut(ACTION_COUNT))
            .zip(reward.par_iter_mut())
            .zip(done.par_iter_mut())
            .zip(truncated.par_iter_mut())
            .zip(episode_score.par_iter_mut())
            .zip(episode_zone.par_iter_mut())
            .zip(episode_won.par_iter_mut())
            .zip(episode_steps.par_iter_mut())
            .for_each(
                |(
                    (
                        ((((((((((index, slot), b), w), g), m), r), d), tr), es), ez),
                        ew,
                    ),
                    est,
                )| {
                    step_environment(
                        slot,
                        actions[index],
                        observation_mode,
                        max_steps,
                        reward_config,
                        b,
                        w,
                        g,
                        m,
                        r,
                        d,
                        tr,
                        es,
                        ez,
                        ew,
                        est,
                    );
                },
            );
    });
}

#[pymethods]
impl VectorizedEnvironment {
    #[new]
    #[pyo3(signature = (
        num_environments,
        seed = 0,
        observation_mode = "belief",
        max_steps = 500,
        win_bonus = 0.0,
        loss_penalty = 0.0,
        zone_bonus = 0.0,
        num_threads = 0,
    ))]
    #[allow(clippy::too_many_arguments)]
    fn new(
        num_environments: usize,
        seed: i32,
        observation_mode: &str,
        max_steps: u32,
        win_bonus: f32,
        loss_penalty: f32,
        zone_bonus: f32,
        num_threads: usize,
    ) -> PyResult<Self> {
        if num_environments == 0 {
            return Err(PyValueError::new_err("num_environments must be >= 1"));
        }
        let observation_mode = parse_observation_mode(observation_mode)?;
        let pool = if num_threads > 0 {
            Some(
                rayon::ThreadPoolBuilder::new()
                    .num_threads(num_threads)
                    .build()
                    .map_err(|error| PyValueError::new_err(format!("rayon pool error: {error}")))?,
            )
        } else {
            None
        };

        let mut master = MonkeyRng::new(seed.wrapping_add(1));
        let environment_seeds: Vec<i32> = (0..num_environments)
            .map(|_| next_episode_seed(&mut master))
            .collect();
        let environments = environment_seeds
            .into_par_iter()
            .map(EnvironmentSlot::new)
            .collect::<Vec<_>>();

        Ok(Self {
            environments,
            observation_mode,
            max_steps,
            reward_config: RewardConfig {
                win_bonus,
                loss_penalty,
                zone_bonus,
            },
            pool,
        })
    }

    /// Number of parallel environments in this batch.
    #[getter]
    fn num_environments(&self) -> usize {
        self.environments.len()
    }

    /// Reset all environments (optionally from a new master `seed`) and return initial observations.
    #[pyo3(signature = (seed = None))]
    fn reset<'py>(&mut self, py: Python<'py>, seed: Option<i32>) -> PyResult<BatchObservation<'py>> {
        let count = self.environments.len();
        let mut board = vec![0.0f32; count * BOARD_FLAT_SIZE];
        let mut wands = vec![0.0f32; count * WANDS_FLAT_SIZE];
        let mut globals = vec![0.0f32; count * GLOBAL_FEATURES];
        let mut mask = vec![false; count * ACTION_COUNT];
        let mode = self.observation_mode;

        let environments = &mut self.environments;
        let pool = self.pool.as_ref();

        py.detach(|| {
            if let Some(seed) = seed {
                let mut master = MonkeyRng::new(seed.wrapping_add(1));
                let seeds: Vec<i32> = (0..count).map(|_| next_episode_seed(&mut master)).collect();
                run_in_pool(pool, || {
                    environments
                        .par_iter_mut()
                        .zip(seeds.par_iter())
                        .for_each(|(slot, &slot_seed)| *slot = EnvironmentSlot::new(slot_seed));
                });
            } else {
                run_in_pool(pool, || {
                    environments
                        .par_iter_mut()
                        .for_each(EnvironmentSlot::reset_next);
                });
            }
            observe_into_slices(
                environments,
                pool,
                mode,
                &mut board,
                &mut wands,
                &mut globals,
                &mut mask,
            );
        });

        Ok((
            PyArray1::from_vec(py, board).reshape([count, BOARD_SIZE, BOARD_SIZE, BOARD_CHANNELS])?,
            PyArray1::from_vec(py, wands).reshape([count, 5, 5, WAND_SLOT_FEATURES])?,
            PyArray1::from_vec(py, globals).reshape([count, GLOBAL_FEATURES])?,
            PyArray1::from_vec(py, mask).reshape([count, ACTION_COUNT])?,
        ))
    }

    /// Observe all environments under an explicit `observation_mode` (enables asymmetric actor-critic).
    #[pyo3(signature = (observation_mode = None))]
    fn observe<'py>(
        &self,
        py: Python<'py>,
        observation_mode: Option<&str>,
    ) -> PyResult<BatchObservation<'py>> {
        let mode = match observation_mode {
            Some(mode) => parse_observation_mode(mode)?,
            None => self.observation_mode,
        };
        let count = self.environments.len();
        let mut board = vec![0.0f32; count * BOARD_FLAT_SIZE];
        let mut wands = vec![0.0f32; count * WANDS_FLAT_SIZE];
        let mut globals = vec![0.0f32; count * GLOBAL_FEATURES];
        let mut mask = vec![false; count * ACTION_COUNT];

        let environments = &self.environments;
        let pool = self.pool.as_ref();
        py.detach(|| {
            observe_into_slices(
                environments,
                pool,
                mode,
                &mut board,
                &mut wands,
                &mut globals,
                &mut mask,
            );
        });

        Ok((
            PyArray1::from_vec(py, board).reshape([count, BOARD_SIZE, BOARD_SIZE, BOARD_CHANNELS])?,
            PyArray1::from_vec(py, wands).reshape([count, 5, 5, WAND_SLOT_FEATURES])?,
            PyArray1::from_vec(py, globals).reshape([count, GLOBAL_FEATURES])?,
            PyArray1::from_vec(py, mask).reshape([count, ACTION_COUNT])?,
        ))
    }

    /// Step all environments in parallel (releasing the GIL), auto-resetting completed episodes.
    fn step<'py>(
        &mut self,
        py: Python<'py>,
        actions: PyReadonlyArray1<'py, i32>,
    ) -> PyResult<BatchStepOutput<'py>> {
        let count = self.environments.len();
        let action_slice = actions
            .as_slice()
            .map_err(|_| PyValueError::new_err("actions must be a contiguous 1D int32 array"))?;
        if action_slice.len() != count {
            return Err(PyValueError::new_err(format!(
                "actions length {} != num_environments {count}",
                action_slice.len()
            )));
        }

        let mut board = vec![0.0f32; count * BOARD_FLAT_SIZE];
        let mut wands = vec![0.0f32; count * WANDS_FLAT_SIZE];
        let mut globals = vec![0.0f32; count * GLOBAL_FEATURES];
        let mut mask = vec![false; count * ACTION_COUNT];
        let mut reward = vec![0.0f32; count];
        let mut done = vec![false; count];
        let mut truncated = vec![false; count];
        let mut episode_score = vec![0i32; count];
        let mut episode_zone = vec![0u8; count];
        let mut episode_won = vec![false; count];
        let mut episode_steps = vec![0u32; count];

        let observation_mode = self.observation_mode;
        let max_steps = self.max_steps;
        let reward_config = self.reward_config;
        let environments = &mut self.environments;
        let pool = &self.pool;

        py.detach(|| {
            step_into_slices(
                environments,
                pool.as_ref(),
                action_slice,
                observation_mode,
                max_steps,
                reward_config,
                &mut board,
                &mut wands,
                &mut globals,
                &mut mask,
                &mut reward,
                &mut done,
                &mut truncated,
                &mut episode_score,
                &mut episode_zone,
                &mut episode_won,
                &mut episode_steps,
            );
        });

        let info = PyDict::new(py);
        info.set_item("episode_score", PyArray1::from_vec(py, episode_score))?;
        info.set_item("episode_zone", PyArray1::from_vec(py, episode_zone))?;
        info.set_item("episode_won", PyArray1::from_vec(py, episode_won))?;
        info.set_item("episode_steps", PyArray1::from_vec(py, episode_steps))?;

        Ok((
            PyArray1::from_vec(py, board).reshape([count, BOARD_SIZE, BOARD_SIZE, BOARD_CHANNELS])?,
            PyArray1::from_vec(py, wands).reshape([count, 5, 5, WAND_SLOT_FEATURES])?,
            PyArray1::from_vec(py, globals).reshape([count, GLOBAL_FEATURES])?,
            PyArray1::from_vec(py, mask).reshape([count, ACTION_COUNT])?,
            PyArray1::from_vec(py, reward),
            PyArray1::from_vec(py, done),
            PyArray1::from_vec(py, truncated),
            info,
        ))
    }

    /// Zero-allocation in-place parallel step directly into pre-allocated contiguous `NumPy` arrays.
    #[allow(clippy::too_many_arguments, clippy::similar_names)]
    fn step_into<'py>(
        &mut self,
        py: Python<'py>,
        actions: PyReadonlyArray1<'py, i32>,
        mut board: PyReadwriteArray4<'py, f32>,
        mut wands: PyReadwriteArray4<'py, f32>,
        mut globals: PyReadwriteArray2<'py, f32>,
        mut action_mask: PyReadwriteArray2<'py, bool>,
        mut reward: PyReadwriteArray1<'py, f32>,
        mut done: PyReadwriteArray1<'py, bool>,
        mut truncated: PyReadwriteArray1<'py, bool>,
        mut episode_score: PyReadwriteArray1<'py, i32>,
        mut episode_zone: PyReadwriteArray1<'py, u8>,
        mut episode_won: PyReadwriteArray1<'py, bool>,
        mut episode_steps: PyReadwriteArray1<'py, u32>,
    ) -> PyResult<()> {
        let count = self.environments.len();
        let action_slice = actions
            .as_slice()
            .map_err(|_| PyValueError::new_err("actions must be contiguous"))?;
        if action_slice.len() != count
            || board.shape() != [count, BOARD_SIZE, BOARD_SIZE, BOARD_CHANNELS]
            || wands.shape() != [count, 5, 5, WAND_SLOT_FEATURES]
            || globals.shape() != [count, GLOBAL_FEATURES]
            || action_mask.shape() != [count, ACTION_COUNT]
            || reward.shape() != [count]
            || done.shape() != [count]
            || truncated.shape() != [count]
            || episode_score.shape() != [count]
            || episode_zone.shape() != [count]
            || episode_won.shape() != [count]
            || episode_steps.shape() != [count]
        {
            return Err(PyValueError::new_err("output buffer shape mismatch"));
        }

        let board_slice = board
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("board must be C-contiguous"))?;
        let wands_slice = wands
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("wands must be C-contiguous"))?;
        let globals_slice = globals
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("globals must be C-contiguous"))?;
        let mask_slice = action_mask
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("action_mask must be C-contiguous"))?;
        let reward_slice = reward
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("reward must be C-contiguous"))?;
        let done_slice = done
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("done must be C-contiguous"))?;
        let truncated_slice = truncated
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("truncated must be C-contiguous"))?;
        let episode_score_slice = episode_score
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("episode_score must be C-contiguous"))?;
        let episode_zone_slice = episode_zone
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("episode_zone must be C-contiguous"))?;
        let episode_won_slice = episode_won
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("episode_won must be C-contiguous"))?;
        let episode_steps_slice = episode_steps
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("episode_steps must be C-contiguous"))?;

        let observation_mode = self.observation_mode;
        let max_steps = self.max_steps;
        let reward_config = self.reward_config;
        let environments = &mut self.environments;
        let pool = &self.pool;

        py.detach(|| {
            step_into_slices(
                environments,
                pool.as_ref(),
                action_slice,
                observation_mode,
                max_steps,
                reward_config,
                board_slice,
                wands_slice,
                globals_slice,
                mask_slice,
                reward_slice,
                done_slice,
                truncated_slice,
                episode_score_slice,
                episode_zone_slice,
                episode_won_slice,
                episode_steps_slice,
            );
        });

        Ok(())
    }
}

/// Collector implementing [`Trace`] for structured step event inspection.
#[derive(Debug, Default)]
struct TraceCollector {
    events: Vec<TraceEvent>,
}

impl Trace for TraceCollector {
    fn on_event(&mut self, event: TraceEvent) {
        self.events.push(event);
    }
}

fn event_to_pydict(py: Python<'_>, event: TraceEvent) -> PyResult<Bound<'_, PyDict>> {
    let dict = PyDict::new(py);
    match event {
        TraceEvent::WizardMoved { from, to } => {
            dict.set_item("type", "wizard_moved")?;
            dict.set_item("from", (from.x, from.y))?;
            dict.set_item("to", (to.x, to.y))?;
        }
        TraceEvent::WizardMelee {
            target,
            damage,
            killed,
        } => {
            dict.set_item("type", "wizard_melee")?;
            dict.set_item("target", (target.x, target.y))?;
            dict.set_item("damage", damage)?;
            dict.set_item("killed", killed)?;
        }
        TraceEvent::WandCast {
            wand,
            direction,
            beam_length,
        } => {
            dict.set_item("type", "wand_cast")?;
            dict.set_item("wand", wand)?;
            dict.set_item("direction", format!("{direction:?}"))?;
            dict.set_item("beam_length", beam_length)?;
        }
        TraceEvent::EffectTriggered { slot, effect } => {
            dict.set_item("type", "effect_triggered")?;
            dict.set_item("slot", slot)?;
            dict.set_item("effect_id", effect as u8)?;
            dict.set_item("effect", format!("{effect:?}"))?;
        }
        TraceEvent::AnimalDamaged {
            position,
            damage,
            killed,
        } => {
            dict.set_item("type", "animal_damaged")?;
            dict.set_item("position", (position.x, position.y))?;
            dict.set_item("damage", damage)?;
            dict.set_item("killed", killed)?;
        }
        TraceEvent::AnimalMoved { from, to } => {
            dict.set_item("type", "animal_moved")?;
            dict.set_item("from", (from.x, from.y))?;
            dict.set_item("to", (to.x, to.y))?;
        }
        TraceEvent::AnimalAttacked { from, reflected } => {
            dict.set_item("type", "animal_attacked")?;
            dict.set_item("from", (from.x, from.y))?;
            dict.set_item("reflected", reflected)?;
        }
        TraceEvent::ItemCollected { kind, position } => {
            dict.set_item("type", "item_collected")?;
            dict.set_item("item", format!("{kind:?}"))?;
            dict.set_item("position", (position.x, position.y))?;
        }
        TraceEvent::LocksOpened => {
            dict.set_item("type", "locks_opened")?;
        }
        TraceEvent::ReinforcementSpawned { position } => {
            dict.set_item("type", "reinforcement_spawned")?;
            dict.set_item("position", (position.x, position.y))?;
        }
        TraceEvent::ZoneEntered { zone } => {
            dict.set_item("type", "zone_entered")?;
            dict.set_item("zone", zone)?;
        }
        TraceEvent::AnimalWandCast { from, upgrade } => {
            dict.set_item("type", "animal_wand_cast")?;
            dict.set_item("from", (from.x, from.y))?;
            dict.set_item("upgrade_id", upgrade as u8)?;
            dict.set_item("upgrade", format!("{upgrade:?}"))?;
        }
        TraceEvent::ArtifactUsed { artifact } => {
            dict.set_item("type", "artifact_used")?;
            dict.set_item("artifact_id", artifact as u8)?;
            dict.set_item("artifact", format!("{artifact:?}"))?;
        }
        TraceEvent::SecretDoorEntered => {
            dict.set_item("type", "secret_door_entered")?;
        }
        TraceEvent::ModalResolved { choice } => {
            dict.set_item("type", "modal_resolved")?;
            dict.set_item("choice", choice)?;
        }
    }
    Ok(dict)
}

/// Render a clean human-readable board diagram for inspection and strategy analysis.
#[allow(clippy::too_many_lines)]
fn render_state_board(state: &GameState) -> String {
    let mut output = String::with_capacity(512);
    let _ = writeln!(
        output,
        "Zone {}/5 | Score {} | Health {}/5 | Gems {} | Keys {} | Actions {} | Seed {} | {:?}",
        state.zone + 1,
        state.score,
        state.wizard().health,
        state.gems,
        state.keys,
        state.action_counter,
        state.rng.seed(),
        state.outcome,
    );

    // Top outer border.
    output.push('+');
    for x in 0..5u8 {
        if state.exit.side == Direction::North && state.exit.position == x {
            output.push_str("=E=");
        } else if state.entrance.side == Direction::North && state.entrance.position == x {
            output.push_str("=I=");
        } else {
            output.push_str("---");
        }
        output.push('+');
    }
    output.push('\n');

    for y in 0..5u8 {
        // Cell row.
        if state.exit.side == Direction::West && state.exit.position == y {
            output.push('E');
        } else if state.entrance.side == Direction::West && state.entrance.position == y {
            output.push('I');
        } else {
            output.push('|');
        }

        for x in 0..5u8 {
            let position = Position::new(x, y);
            let cell = if let Some(index) = state.actor_at(position) {
                let actor = state.actors[index];
                match actor.kind {
                    ActorKind::Wizard => " @ ".to_string(),
                    ActorKind::Scarecrow => format!(" X{}", actor.health.min(9)),
                    ActorKind::Animal(kind) => {
                        let ch = match kind {
                            Animal::Shrimp => 'S',
                            Animal::Ghost => 'G',
                            Animal::Lizard => 'L',
                            Animal::Frog => 'F',
                            Animal::Rooster => 'R',
                        };
                        let tag = if actor.asleep {
                            'z'
                        } else if actor.friendly {
                            '+'
                        } else if actor.poisoned {
                            'p'
                        } else {
                            char::from(b'0' + actor.health.min(9))
                        };
                        format!("{ch}{tag} ")
                    }
                }
            } else if let Some(index) = state.item_at(position) {
                match state.items[index].kind {
                    Item::Key => " k ".to_string(),
                    Item::Gem => " * ".to_string(),
                    Item::Potion => " ! ".to_string(),
                    Item::Book => " ? ".to_string(),
                    Item::Chest => " $ ".to_string(),
                }
            } else if state.tiles[position.index()].has_thorns() {
                " # ".to_string()
            } else if state.tiles[position.index()].blood > 0 {
                " , ".to_string()
            } else {
                " . ".to_string()
            };
            output.push_str(&cell);

            if x < 4 {
                match edge_wall(&state.h_walls, &state.v_walls, position, Direction::East) {
                    WallKind::Open => output.push(' '),
                    WallKind::Wall => output.push('|'),
                    WallKind::Lock => output.push(':'),
                }
            } else if state.exit.side == Direction::East && state.exit.position == y {
                output.push('E');
            } else if state.entrance.side == Direction::East && state.entrance.position == y {
                output.push('I');
            } else {
                output.push('|');
            }
        }
        output.push('\n');

        // Horizontal divider below row `y`.
        output.push('+');
        for x in 0..5u8 {
            if y < 4 {
                match edge_wall(
                    &state.h_walls,
                    &state.v_walls,
                    Position::new(x, y),
                    Direction::South,
                ) {
                    WallKind::Open => output.push_str("   "),
                    WallKind::Wall => output.push_str("---"),
                    WallKind::Lock => output.push_str(":::"),
                }
            } else if state.exit.side == Direction::South && state.exit.position == x {
                output.push_str("=E=");
            } else if state.entrance.side == Direction::South && state.entrance.position == x {
                output.push_str("=I=");
            } else {
                output.push_str("---");
            }
            output.push('+');
        }
        output.push('\n');
    }

    // Active wands summary.
    for (wand_index, wand) in state.wands.iter().enumerate().take(5) {
        let _ = write!(output, "W{wand_index} [charges={}]:", wand.charges);
        for slot in &wand.slots {
            if slot.revealed {
                let _ = write!(output, " {:>2}:{:?}", slot.effect as u8, slot.effect);
            } else {
                output.push_str("   ???");
            }
        }
        output.push('\n');
    }
    output
}

/// Single interactive *Cinco Paus* environment with structured step tracing and Bayesian solver access.
#[pyclass]
#[derive(Debug, Clone)]
struct Environment {
    state: GameState,
    belief: WandBelief,
    observation_mode: ObservationMode,
    steps: u32,
}

fn parse_direction_str(direction: &str) -> PyResult<Direction> {
    match direction.to_ascii_lowercase().as_str() {
        "west" | "w" | "left" => Ok(Direction::West),
        "north" | "n" | "up" => Ok(Direction::North),
        "east" | "e" | "right" => Ok(Direction::East),
        "south" | "s" | "down" => Ok(Direction::South),
        other => Err(PyValueError::new_err(format!(
            "unknown direction '{other}': expected west, north, east, or south"
        ))),
    }
}

const fn direction_str(direction: Direction) -> &'static str {
    match direction {
        Direction::West => "west",
        Direction::North => "north",
        Direction::East => "east",
        Direction::South => "south",
    }
}

#[pymethods]
impl Environment {
    #[new]
    #[pyo3(signature = (seed = 1, observation_mode = "belief"))]
    fn new(seed: i32, observation_mode: &str) -> PyResult<Self> {
        let observation_mode = parse_observation_mode(observation_mode)?;
        Ok(Self {
            state: GameState::new(seed),
            belief: WandBelief::new(),
            observation_mode,
            steps: 0,
        })
    }

    /// Load any live `.monkeystate` save string directly into `Environment` for exact simulation & analysis.
    #[staticmethod]
    #[pyo3(signature = (raw, observation_mode = "belief"))]
    fn from_monkeystate(raw: &str, observation_mode: &str) -> PyResult<Self> {
        let observation_mode = parse_observation_mode(observation_mode)?;
        let save = cinco_oracle::SaveState::decode(raw)
            .map_err(|error| PyValueError::new_err(format!("invalid .monkeystate: {error}")))?;
        let game = save
            .game
            .as_ref()
            .ok_or_else(|| PyValueError::new_err("save is on the Title Menu (no active Game)"))?;
        let state = cinco_oracle::save_to_game_state(&save, game, Direction::ALL);
        Ok(Self {
            state,
            belief: WandBelief::new(),
            observation_mode,
            steps: 0,
        })
    }

    /// Instant zero-overhead clone for counterfactual lookahead and information-gain probing.
    fn copy(&self) -> Self {
        self.clone()
    }

    #[pyo3(signature = (seed = 1))]
    fn reset<'py>(&mut self, py: Python<'py>, seed: i32) -> PyResult<SingleObservation<'py>> {
        self.state = GameState::new(seed);
        self.belief = WandBelief::new();
        self.steps = 0;
        self.observe(py, None)
    }

    #[pyo3(signature = (observation_mode = None))]
    fn observe<'py>(
        &self,
        py: Python<'py>,
        observation_mode: Option<&str>,
    ) -> PyResult<SingleObservation<'py>> {
        let mode = match observation_mode {
            Some(mode) => parse_observation_mode(mode)?,
            None => self.observation_mode,
        };
        let mut board = vec![0.0f32; BOARD_FLAT_SIZE];
        let mut wands = vec![0.0f32; WANDS_FLAT_SIZE];
        let mut globals = vec![0.0f32; GLOBAL_FEATURES];
        let mut mask = vec![false; ACTION_COUNT];
        write_observation(
            &self.state,
            &self.belief,
            mode,
            &mut board,
            &mut wands,
            &mut globals,
        );
        write_action_mask(&self.state, &mut mask);
        Ok((
            PyArray1::from_vec(py, board).reshape([BOARD_SIZE, BOARD_SIZE, BOARD_CHANNELS])?,
            PyArray1::from_vec(py, wands).reshape([5, 5, WAND_SLOT_FEATURES])?,
            PyArray1::from_vec(py, globals),
            PyArray1::from_vec(py, mask),
        ))
    }

    /// Execute one action and return `(board, wands, globals, action_mask, reward, done, info)`.
    #[allow(clippy::type_complexity)]
    fn step<'py>(
        &mut self,
        py: Python<'py>,
        action: usize,
    ) -> PyResult<(
        Bound<'py, PyArray3<f32>>,
        Bound<'py, PyArray3<f32>>,
        Bound<'py, PyArray1<f32>>,
        Bound<'py, PyArray1<bool>>,
        f32,
        bool,
        Bound<'py, PyDict>,
    )> {
        let parsed_action = Action::from_index(action).ok_or_else(|| {
            PyValueError::new_err(format!("invalid action index {action} (expected 0..24)"))
        })?;
        let previous = self.state;
        let executed = step(&mut self.state, parsed_action, &mut DiscardTrace);
        if executed {
            self.belief
                .observe_step(&previous, parsed_action, &self.state);
            self.steps += 1;
        }
        let reward = f32::from(self.state.score) - f32::from(previous.score);
        let done = self.state.outcome != Outcome::Playing;
        let (board, wands, globals, mask) = self.observe(py, None)?;
        let info = PyDict::new(py);
        info.set_item("executed", executed)?;
        info.set_item("score", self.state.score)?;
        info.set_item("zone", self.state.zone)?;
        info.set_item("health", self.state.wizard().health)?;
        info.set_item("outcome", format!("{:?}", self.state.outcome))?;
        info.set_item("steps", self.steps)?;
        Ok((board, wands, globals, mask, reward, done, info))
    }

    /// Execute one action and return `(events, executed)` where `events` is the exact
    /// structured trace of everything that occurred during the turn.
    fn step_with_trace<'py>(
        &mut self,
        py: Python<'py>,
        action: usize,
    ) -> PyResult<(Bound<'py, PyList>, bool)> {
        let parsed_action = Action::from_index(action).ok_or_else(|| {
            PyValueError::new_err(format!("invalid action index {action} (expected 0..24)"))
        })?;
        self.run_action_trace(py, parsed_action)
    }

    /// Execute a Milestone-2 `Artifact` tile target (`Haruspex`, `LongHand`, `PermutationSphere`,
    /// `FrogStatue`, `Scarecrow`, `Mushrooms`) and return `(events, executed)`.
    fn use_artifact_tile<'py>(
        &mut self,
        py: Python<'py>,
        x: u8,
        y: u8,
    ) -> PyResult<(Bound<'py, PyList>, bool)> {
        if x >= 5 || y >= 5 {
            return Err(PyValueError::new_err("tile coordinates must be in 0..5"));
        }
        self.run_action_trace(py, Action::UseArtifactTile(Position::new(x, y)))
    }

    /// Execute `RechargeLantern` on active `Wand` `0..5` and return `(events, executed)`.
    fn use_artifact_wand<'py>(
        &mut self,
        py: Python<'py>,
        wand: u8,
    ) -> PyResult<(Bound<'py, PyList>, bool)> {
        self.run_action_trace(py, Action::UseArtifactWand(wand))
    }

    /// Execute `TrashRod` (restore used slot) or `Trocar` (swap active slot) and return `(events, executed)`.
    fn use_artifact_slot<'py>(
        &mut self,
        py: Python<'py>,
        slot: u8,
    ) -> PyResult<(Bound<'py, PyList>, bool)> {
        self.run_action_trace(py, Action::UseArtifactSlot(slot))
    }

    /// Cast `PersonalWand` (`wands[5]`) in `direction` and return `(events, executed)`.
    fn cast_personal_wand<'py>(
        &mut self,
        py: Python<'py>,
        direction: &str,
    ) -> PyResult<(Bound<'py, PyList>, bool)> {
        let parsed = parse_direction_str(direction)?;
        self.run_action_trace(py, Action::CastPersonalWand(parsed))
    }

    /// Resolve an open modal dialog (`0..=2`) and return `(events, executed)`.
    fn choose_modal<'py>(
        &mut self,
        py: Python<'py>,
        choice: u8,
    ) -> PyResult<(Bound<'py, PyList>, bool)> {
        self.run_action_trace(py, Action::ChooseModal(choice))
    }

    /// Advance to the next `Game` in a `Streak` (preserving owned `Artifact`s & upgrades).
    fn start_next_streak_game(&mut self) {
        cinco_core::artifact::start_next_streak_game(&mut self.state);
        self.belief = WandBelief::new();
        self.steps = 0;
    }

    /// Return the list of currently legal action indices (`0..24`).
    fn legal_actions(&self) -> Vec<usize> {
        let mask = legal_actions_mask(&self.state);
        (0..ACTION_COUNT)
            .filter(|&index| (mask & (1u32 << index)) != 0)
            .collect()
    }

    /// Run belief-aware determinized lookahead search (GIL-free, strictly observable POMDP)
    /// and return a dict describing the chosen action (`Move`, `Cast`, `Artifact`, or `Modal`).
    #[pyo3(signature = (determinizations = 8, depth = 2, beam_width = 6, seed = 0))]
    fn solve_action<'py>(
        &self,
        py: Python<'py>,
        determinizations: usize,
        depth: usize,
        beam_width: usize,
        seed: i32,
    ) -> PyResult<Bound<'py, PyDict>> {
        if determinizations == 0 || depth == 0 || beam_width == 0 {
            return Err(PyValueError::new_err(
                "determinizations, depth, and beam_width must all be >= 1",
            ));
        }
        let state = self.state;
        let belief = self.belief;
        let config = SolverConfig {
            determinizations,
            depth,
            beam_width,
            seed,
        };
        let solved = py.detach(|| choose_action(&state, &belief, config));

        let dict = PyDict::new(py);
        let Some(result) = solved else {
            dict.set_item("action", py.None())?;
            dict.set_item("action_kind", "none")?;
            dict.set_item("value", evaluate(&state, &belief))?;
            dict.set_item("legal_count", 0usize)?;
            return Ok(dict);
        };

        dict.set_item("action", result.action.to_index())?;
        dict.set_item("value", result.value)?;
        dict.set_item("legal_count", result.legal_count)?;
        match result.action {
            Action::Move(direction) => {
                dict.set_item("action_kind", "move")?;
                dict.set_item("direction", direction_str(direction))?;
            }
            Action::Cast { wand, direction } => {
                dict.set_item("action_kind", "cast")?;
                dict.set_item("wand", wand)?;
                dict.set_item("direction", direction_str(direction))?;
            }
            Action::UseArtifactTile(position) => {
                dict.set_item("action_kind", "use_artifact_tile")?;
                dict.set_item("position", (position.x, position.y))?;
            }
            Action::UseArtifactWand(wand) => {
                dict.set_item("action_kind", "use_artifact_wand")?;
                dict.set_item("wand", wand)?;
            }
            Action::UseArtifactSlot(slot) => {
                dict.set_item("action_kind", "use_artifact_slot")?;
                dict.set_item("slot", slot)?;
            }
            Action::CastPersonalWand(direction) => {
                dict.set_item("action_kind", "cast_personal_wand")?;
                dict.set_item("direction", direction_str(direction))?;
            }
            Action::ChooseModal(choice) => {
                dict.set_item("action_kind", "choose_modal")?;
                dict.set_item("choice", choice)?;
            }
        }
        Ok(dict)
    }

    /// Return the exact Bayesian posterior tensor `[5, 5, 50]` over `Wand` `Effect`s.
    fn slot_beliefs<'py>(&self, py: Python<'py>) -> PyResult<Bound<'py, PyArray3<f32>>> {
        let mut output = vec![0.0f32; 5 * 5 * Effect::COUNT];
        for wand_index in 0..5 {
            for slot_index in 0..5 {
                let distribution = self
                    .belief
                    .slot_distribution(&self.state, wand_index, slot_index);
                let base = (wand_index * 5 + slot_index) * Effect::COUNT;
                output[base..base + Effect::COUNT].copy_from_slice(&distribution);
            }
        }
        PyArray1::from_vec(py, output).reshape([5, 5, Effect::COUNT])
    }

    /// Return the 5×5 per-slot 64-bit deductive elimination bitmasks.
    fn eliminated_masks(&self) -> [[u64; 5]; 5] {
        self.belief.eliminated
    }

    /// Render a compact board and wand summary.
    fn render_board(&self) -> String {
        render_state_board(&self.state)
    }

    /// Return a rich Python dict summarizing the current state (including omniscient wand IDs).
    fn summary<'py>(&self, py: Python<'py>) -> PyResult<Bound<'py, PyDict>> {
        let dict = PyDict::new(py);
        dict.set_item("seed", self.state.rng.seed())?;
        dict.set_item("zone", self.state.zone)?;
        dict.set_item("score", self.state.score)?;
        dict.set_item("health", self.state.wizard().health)?;
        dict.set_item("gems", self.state.gems)?;
        dict.set_item("keys", self.state.keys)?;
        dict.set_item("action_counter", self.state.action_counter)?;
        dict.set_item("outcome", format!("{:?}", self.state.outcome))?;
        dict.set_item(
            "wizard_position",
            (self.state.wizard().position.x, self.state.wizard().position.y),
        )?;
        dict.set_item(
            "exit",
            (format!("{:?}", self.state.exit.side), self.state.exit.position),
        )?;
        let wands = PyList::empty(py);
        for wand in self.state.wands.iter().take(5) {
            let wand_dict = PyDict::new(py);
            wand_dict.set_item("charges", wand.charges)?;
            let slots: Vec<(u8, bool)> = wand
                .slots
                .iter()
                .map(|slot| (slot.effect as u8, slot.revealed))
                .collect();
            wand_dict.set_item("slots", slots)?;
            wands.append(wand_dict)?;
        }
        dict.set_item("wands", wands)?;
        dict.set_item("streak", self.state.streak)?;
        dict.set_item(
            "active_artifacts",
            self.state
                .artifacts
                .active_slots()
                .iter()
                .map(|&slot| usize::from(slot))
                .collect::<Vec<_>>(),
        )?;
        dict.set_item("modal", self.state.artifacts.modal.to_vec())?;
        let owned = PyList::empty(py);
        for slot in &self.state.artifacts.owned[..self.state.artifacts.owned_count as usize] {
            let owned_dict = PyDict::new(py);
            owned_dict.set_item("artifact_id", slot.kind.map(|kind| kind as u8))?;
            owned_dict.set_item("artifact", slot.kind.map(|kind| format!("{kind:?}")))?;
            let upgrades: Vec<usize> = slot
                .upgrades
                .iter()
                .flatten()
                .map(|&upgrade| usize::from(upgrade))
                .collect();
            owned_dict.set_item("upgrades", upgrades)?;
            owned.append(owned_dict)?;
        }
        dict.set_item("owned_artifacts", owned)?;
        Ok(dict)
    }
}

impl Environment {
    fn run_action_trace<'py>(
        &mut self,
        py: Python<'py>,
        action: Action,
    ) -> PyResult<(Bound<'py, PyList>, bool)> {
        let previous = self.state;
        let mut trace = TraceCollector::default();
        let executed = step(&mut self.state, action, &mut trace);
        if executed {
            self.belief.observe_step(&previous, action, &self.state);
            self.steps += 1;
        }
        let list = PyList::empty(py);
        for event in trace.events {
            list.append(event_to_pydict(py, event)?)?;
        }
        Ok((list, executed))
    }
}

/// Native extension module `cinco_paus._core`.
#[pymodule]
#[allow(clippy::used_underscore_items)]
fn _core(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add("BOARD_CHANNELS", BOARD_CHANNELS)?;
    m.add("WAND_SLOT_FEATURES", WAND_SLOT_FEATURES)?;
    m.add("GLOBAL_FEATURES", GLOBAL_FEATURES)?;
    m.add("ACTION_COUNT", ACTION_COUNT)?;
    m.add("EFFECT_COUNT", Effect::COUNT)?;
    m.add_class::<VectorizedEnvironment>()?;
    m.add_class::<Environment>()?;
    Ok(())
}
