//! High-throughput `PyO3` + Rayon bindings for *Cinco Paus* (`cinco-core`) feeding `NumPy` & JAX.
//!
//! Zero heap allocations inside the parallel Rayon step loop, GIL-free parallel stepping via
//! `py.detach`, and support for all three observation modes (`omniscient`, `realistic`, `belief`)
//! plus structured executable pseudocode traces (`SingleEnv::step_trace`).

use std::fmt::Write as _;

use cinco_core::beam::edge_wall;
use cinco_core::{
    ACTION_COUNT, Action, ActorKind, Animal, BOARD_CHANNELS, BOARD_FLAT, BOARD_SIZE, Dir, Effect,
    GLOBAL_DIM, GameState, Item, MonkeyRng, NoopTrace, ObsMode, Outcome, Pos, SolverConfig, Trace,
    TraceEvent, WAND_SLOT_DIM, WANDS_FLAT, WallKind, WandBelief, choose_action, evaluate,
    legal_actions_mask, step, write_action_mask, write_obs,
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
type BatchObs<'py> = (
    Bound<'py, PyArray4<f32>>,
    Bound<'py, PyArray4<f32>>,
    Bound<'py, numpy::PyArray2<f32>>,
    Bound<'py, numpy::PyArray2<bool>>,
);

type BatchStepOut<'py> = (
    Bound<'py, PyArray4<f32>>,
    Bound<'py, PyArray4<f32>>,
    Bound<'py, numpy::PyArray2<f32>>,
    Bound<'py, numpy::PyArray2<bool>>,
    Bound<'py, PyArray1<f32>>,
    Bound<'py, PyArray1<bool>>,
    Bound<'py, PyArray1<bool>>,
    Bound<'py, PyDict>,
);

type SingleObs<'py> = (
    Bound<'py, PyArray3<f32>>,
    Bound<'py, PyArray3<f32>>,
    Bound<'py, PyArray1<f32>>,
    Bound<'py, PyArray1<bool>>,
);

fn parse_obs_mode(mode: &str) -> PyResult<ObsMode> {
    match mode {
        "omniscient" => Ok(ObsMode::Omniscient),
        "realistic" => Ok(ObsMode::Realistic),
        "belief" => Ok(ObsMode::Belief),
        other => Err(PyValueError::new_err(format!(
            "unknown obs_mode '{other}': expected 'omniscient', 'realistic', or 'belief'"
        ))),
    }
}

/// Per-environment state + deterministic reset RNG + episode step counter.
#[derive(Debug, Clone)]
struct EnvSlot {
    state: GameState,
    belief: WandBelief,
    reset_rng: MonkeyRng,
    steps: u32,
}

impl EnvSlot {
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
        let ep_seed = next_episode_seed(&mut self.reset_rng);
        self.state = GameState::new(ep_seed);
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

/// Execute one step on a single `EnvSlot` (with optional auto-reset) and write outputs directly.
#[allow(clippy::too_many_arguments)]
#[inline]
fn step_one_env(
    slot: &mut EnvSlot,
    action_idx: i32,
    obs_mode: ObsMode,
    max_steps: u32,
    reward_cfg: RewardConfig,
    board_out: &mut [f32],
    wands_out: &mut [f32],
    globals_out: &mut [f32],
    mask_out: &mut [bool],
    reward_out: &mut f32,
    done_out: &mut bool,
    trunc_out: &mut bool,
    ep_score_out: &mut i32,
    ep_zone_out: &mut u8,
    ep_won_out: &mut bool,
    ep_steps_out: &mut u32,
) {
    let pre = slot.state;
    let action = usize::try_from(action_idx)
        .ok()
        .and_then(Action::from_index);

    if let Some(act) = action
        && step(&mut slot.state, act, &mut NoopTrace)
    {
        if obs_mode == ObsMode::Belief {
            slot.belief.observe_step(&pre, act, &slot.state);
        }
        slot.steps += 1;
    }

    let score_delta = f32::from(slot.state.score) - f32::from(pre.score);
    let zone_delta = if slot.state.zone > pre.zone {
        reward_cfg.zone_bonus
    } else {
        0.0
    };
    let terminal_bonus = match slot.state.outcome {
        Outcome::Won => reward_cfg.win_bonus,
        Outcome::Lost => -reward_cfg.loss_penalty,
        Outcome::Playing => 0.0,
    };
    *reward_out = score_delta + zone_delta + terminal_bonus;

    let done = slot.state.outcome != Outcome::Playing;
    let truncated = !done && max_steps > 0 && slot.steps >= max_steps;
    *done_out = done;
    *trunc_out = truncated;

    if done || truncated {
        *ep_score_out = i32::from(slot.state.score);
        *ep_zone_out = slot.state.zone;
        *ep_won_out = slot.state.outcome == Outcome::Won;
        *ep_steps_out = slot.steps;
        slot.reset_next();
    } else {
        *ep_score_out = 0;
        *ep_zone_out = 0;
        *ep_won_out = false;
        *ep_steps_out = 0;
    }

    write_obs(
        &slot.state,
        &slot.belief,
        obs_mode,
        board_out,
        wands_out,
        globals_out,
    );
    write_action_mask(&slot.state, mask_out);
}

/// High-throughput Rayon-parallelized vectorized *Cinco Paus* RL environment.
#[pyclass]
#[derive(Debug)]
struct VecEnv {
    envs: Vec<EnvSlot>,
    obs_mode: ObsMode,
    max_steps: u32,
    reward_cfg: RewardConfig,
    pool: Option<rayon::ThreadPool>,
}

fn run_in_pool<F: FnOnce() + Send>(pool: Option<&rayon::ThreadPool>, f: F) {
    if let Some(p) = pool {
        p.install(f);
    } else {
        f();
    }
}

fn observe_into_slices(
    envs: &[EnvSlot],
    pool: Option<&rayon::ThreadPool>,
    mode: ObsMode,
    board: &mut [f32],
    wands: &mut [f32],
    globals: &mut [f32],
    mask: &mut [bool],
) {
    run_in_pool(pool, || {
        envs.par_iter()
            .zip(board.par_chunks_exact_mut(BOARD_FLAT))
            .zip(wands.par_chunks_exact_mut(WANDS_FLAT))
            .zip(globals.par_chunks_exact_mut(GLOBAL_DIM))
            .zip(mask.par_chunks_exact_mut(ACTION_COUNT))
            .for_each(|((((slot, b), w), g), m)| {
                write_obs(&slot.state, &slot.belief, mode, b, w, g);
                write_action_mask(&slot.state, m);
            });
    });
}

#[pymethods]
impl VecEnv {
    #[new]
    #[pyo3(signature = (
        num_envs,
        seed = 0,
        obs_mode = "belief",
        max_steps = 500,
        win_bonus = 0.0,
        loss_penalty = 0.0,
        zone_bonus = 0.0,
        num_threads = 0,
    ))]
    #[allow(clippy::too_many_arguments)]
    fn new(
        num_envs: usize,
        seed: i32,
        obs_mode: &str,
        max_steps: u32,
        win_bonus: f32,
        loss_penalty: f32,
        zone_bonus: f32,
        num_threads: usize,
    ) -> PyResult<Self> {
        if num_envs == 0 {
            return Err(PyValueError::new_err("num_envs must be >= 1"));
        }
        let obs_mode = parse_obs_mode(obs_mode)?;
        let pool = if num_threads > 0 {
            Some(
                rayon::ThreadPoolBuilder::new()
                    .num_threads(num_threads)
                    .build()
                    .map_err(|e| PyValueError::new_err(format!("rayon pool error: {e}")))?,
            )
        } else {
            None
        };

        let mut master = MonkeyRng::new(seed.wrapping_add(1));
        let env_seeds: Vec<i32> = (0..num_envs)
            .map(|_| next_episode_seed(&mut master))
            .collect();
        let envs = env_seeds
            .into_par_iter()
            .map(EnvSlot::new)
            .collect::<Vec<_>>();

        Ok(Self {
            envs,
            obs_mode,
            max_steps,
            reward_cfg: RewardConfig {
                win_bonus,
                loss_penalty,
                zone_bonus,
            },
            pool,
        })
    }

    /// Number of parallel environments in this batch.
    #[getter]
    fn num_envs(&self) -> usize {
        self.envs.len()
    }

    /// Reset all environments (optionally from a new master `seed`) and return initial observations.
    #[pyo3(signature = (seed = None))]
    fn reset<'py>(&mut self, py: Python<'py>, seed: Option<i32>) -> PyResult<BatchObs<'py>> {
        let n = self.envs.len();
        let mut board = vec![0.0f32; n * BOARD_FLAT];
        let mut wands = vec![0.0f32; n * WANDS_FLAT];
        let mut globals = vec![0.0f32; n * GLOBAL_DIM];
        let mut mask = vec![false; n * ACTION_COUNT];
        let mode = self.obs_mode;

        let envs = &mut self.envs;
        let pool = self.pool.as_ref();

        py.detach(|| {
            if let Some(s) = seed {
                let mut master = MonkeyRng::new(s.wrapping_add(1));
                let seeds: Vec<i32> = (0..n).map(|_| next_episode_seed(&mut master)).collect();
                run_in_pool(pool, || {
                    envs.par_iter_mut()
                        .zip(seeds.par_iter())
                        .for_each(|(slot, &sd)| *slot = EnvSlot::new(sd));
                });
            } else {
                run_in_pool(pool, || {
                    envs.par_iter_mut().for_each(EnvSlot::reset_next);
                });
            }
            observe_into_slices(envs, pool, mode, &mut board, &mut wands, &mut globals, &mut mask);
        });

        Ok((
            PyArray1::from_vec(py, board).reshape([n, BOARD_SIZE, BOARD_SIZE, BOARD_CHANNELS])?,
            PyArray1::from_vec(py, wands).reshape([n, 5, 5, WAND_SLOT_DIM])?,
            PyArray1::from_vec(py, globals).reshape([n, GLOBAL_DIM])?,
            PyArray1::from_vec(py, mask).reshape([n, ACTION_COUNT])?,
        ))
    }

    /// Observe all environments under an explicit `obs_mode` (enables asymmetric actor-critic).
    #[pyo3(signature = (obs_mode = None))]
    fn observe<'py>(&self, py: Python<'py>, obs_mode: Option<&str>) -> PyResult<BatchObs<'py>> {
        let mode = match obs_mode {
            Some(m) => parse_obs_mode(m)?,
            None => self.obs_mode,
        };
        let n = self.envs.len();
        let mut board = vec![0.0f32; n * BOARD_FLAT];
        let mut wands = vec![0.0f32; n * WANDS_FLAT];
        let mut globals = vec![0.0f32; n * GLOBAL_DIM];
        let mut mask = vec![false; n * ACTION_COUNT];

        let envs = &self.envs;
        let pool = self.pool.as_ref();
        py.detach(|| {
            observe_into_slices(envs, pool, mode, &mut board, &mut wands, &mut globals, &mut mask);
        });

        Ok((
            PyArray1::from_vec(py, board).reshape([n, BOARD_SIZE, BOARD_SIZE, BOARD_CHANNELS])?,
            PyArray1::from_vec(py, wands).reshape([n, 5, 5, WAND_SLOT_DIM])?,
            PyArray1::from_vec(py, globals).reshape([n, GLOBAL_DIM])?,
            PyArray1::from_vec(py, mask).reshape([n, ACTION_COUNT])?,
        ))
    }

    /// Step all environments in parallel (releasing the GIL), auto-resetting completed episodes.
    fn step<'py>(
        &mut self,
        py: Python<'py>,
        actions: PyReadonlyArray1<'py, i32>,
    ) -> PyResult<BatchStepOut<'py>> {
        let n = self.envs.len();
        let acts = actions
            .as_slice()
            .map_err(|_| PyValueError::new_err("actions must be a contiguous 1D int32 array"))?;
        if acts.len() != n {
            return Err(PyValueError::new_err(format!(
                "actions length {} != num_envs {n}",
                acts.len()
            )));
        }

        let mut board = vec![0.0f32; n * BOARD_FLAT];
        let mut wands = vec![0.0f32; n * WANDS_FLAT];
        let mut globals = vec![0.0f32; n * GLOBAL_DIM];
        let mut mask = vec![false; n * ACTION_COUNT];
        let mut reward = vec![0.0f32; n];
        let mut done = vec![false; n];
        let mut truncated = vec![false; n];
        let mut ep_score = vec![0i32; n];
        let mut ep_zone = vec![0u8; n];
        let mut ep_won = vec![false; n];
        let mut ep_steps = vec![0u32; n];

        let obs_mode = self.obs_mode;
        let max_steps = self.max_steps;
        let reward_cfg = self.reward_cfg;
        let envs = &mut self.envs;
        let pool = &self.pool;

        py.detach(|| {
            run_in_pool(pool.as_ref(), || {
                envs.par_iter_mut()
                    .enumerate()
                    .zip(board.par_chunks_exact_mut(BOARD_FLAT))
                    .zip(wands.par_chunks_exact_mut(WANDS_FLAT))
                    .zip(globals.par_chunks_exact_mut(GLOBAL_DIM))
                    .zip(mask.par_chunks_exact_mut(ACTION_COUNT))
                    .zip(reward.par_iter_mut())
                    .zip(done.par_iter_mut())
                    .zip(truncated.par_iter_mut())
                    .zip(ep_score.par_iter_mut())
                    .zip(ep_zone.par_iter_mut())
                    .zip(ep_won.par_iter_mut())
                    .zip(ep_steps.par_iter_mut())
                    .for_each(
                        |(
                            (
                                ((((((((((i, slot), b), w), g), m), r), d), tr), es), ez),
                                ew,
                            ),
                            est,
                        )| {
                            step_one_env(
                                slot, acts[i], obs_mode, max_steps, reward_cfg, b, w, g, m, r, d,
                                tr, es, ez, ew, est,
                            );
                        },
                    );
            });
        });

        let info = PyDict::new(py);
        info.set_item("episode_score", PyArray1::from_vec(py, ep_score))?;
        info.set_item("episode_zone", PyArray1::from_vec(py, ep_zone))?;
        info.set_item("episode_won", PyArray1::from_vec(py, ep_won))?;
        info.set_item("episode_steps", PyArray1::from_vec(py, ep_steps))?;

        Ok((
            PyArray1::from_vec(py, board).reshape([n, BOARD_SIZE, BOARD_SIZE, BOARD_CHANNELS])?,
            PyArray1::from_vec(py, wands).reshape([n, 5, 5, WAND_SLOT_DIM])?,
            PyArray1::from_vec(py, globals).reshape([n, GLOBAL_DIM])?,
            PyArray1::from_vec(py, mask).reshape([n, ACTION_COUNT])?,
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
        mut ep_score: PyReadwriteArray1<'py, i32>,
        mut ep_zone: PyReadwriteArray1<'py, u8>,
        mut ep_won: PyReadwriteArray1<'py, bool>,
        mut ep_steps: PyReadwriteArray1<'py, u32>,
    ) -> PyResult<()> {
        let n = self.envs.len();
        let acts = actions
            .as_slice()
            .map_err(|_| PyValueError::new_err("actions must be contiguous"))?;
        if acts.len() != n
            || board.shape() != [n, BOARD_SIZE, BOARD_SIZE, BOARD_CHANNELS]
            || wands.shape() != [n, 5, 5, WAND_SLOT_DIM]
            || globals.shape() != [n, GLOBAL_DIM]
            || action_mask.shape() != [n, ACTION_COUNT]
            || reward.shape() != [n]
            || done.shape() != [n]
            || truncated.shape() != [n]
            || ep_score.shape() != [n]
            || ep_zone.shape() != [n]
            || ep_won.shape() != [n]
            || ep_steps.shape() != [n]
        {
            return Err(PyValueError::new_err("output buffer shape mismatch"));
        }

        let b_sl = board
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("board must be C-contiguous"))?;
        let w_sl = wands
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("wands must be C-contiguous"))?;
        let g_sl = globals
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("globals must be C-contiguous"))?;
        let m_sl = action_mask
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("action_mask must be C-contiguous"))?;
        let r_sl = reward
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("reward must be C-contiguous"))?;
        let d_sl = done
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("done must be C-contiguous"))?;
        let t_sl = truncated
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("truncated must be C-contiguous"))?;
        let es_sl = ep_score
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("ep_score must be C-contiguous"))?;
        let ez_sl = ep_zone
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("ep_zone must be C-contiguous"))?;
        let ew_sl = ep_won
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("ep_won must be C-contiguous"))?;
        let est_sl = ep_steps
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("ep_steps must be C-contiguous"))?;

        let obs_mode = self.obs_mode;
        let max_steps = self.max_steps;
        let reward_cfg = self.reward_cfg;
        let envs = &mut self.envs;
        let pool = &self.pool;

        py.detach(|| {
            run_in_pool(pool.as_ref(), || {
                envs.par_iter_mut()
                    .enumerate()
                    .zip(b_sl.par_chunks_exact_mut(BOARD_FLAT))
                    .zip(w_sl.par_chunks_exact_mut(WANDS_FLAT))
                    .zip(g_sl.par_chunks_exact_mut(GLOBAL_DIM))
                    .zip(m_sl.par_chunks_exact_mut(ACTION_COUNT))
                    .zip(r_sl.par_iter_mut())
                    .zip(d_sl.par_iter_mut())
                    .zip(t_sl.par_iter_mut())
                    .zip(es_sl.par_iter_mut())
                    .zip(ez_sl.par_iter_mut())
                    .zip(ew_sl.par_iter_mut())
                    .zip(est_sl.par_iter_mut())
                    .for_each(
                        |(
                            (
                                ((((((((((i, slot), b), w), g), m), r), d), tr), es), ez),
                                ew,
                            ),
                            est,
                        )| {
                            step_one_env(
                                slot, acts[i], obs_mode, max_steps, reward_cfg, b, w, g, m, r, d,
                                tr, es, ez, ew, est,
                            );
                        },
                    );
            });
        });

        Ok(())
    }
}

/// Collector implementing [`Trace`] for executable pseudocode step inspection.
#[derive(Debug, Default)]
struct VecTrace {
    events: Vec<TraceEvent>,
}

impl Trace for VecTrace {
    fn on_event(&mut self, event: TraceEvent) {
        self.events.push(event);
    }
}

fn event_to_pydict(py: Python<'_>, event: TraceEvent) -> PyResult<Bound<'_, PyDict>> {
    let d = PyDict::new(py);
    match event {
        TraceEvent::WizardMoved { from, to } => {
            d.set_item("type", "wizard_moved")?;
            d.set_item("from", (from.x, from.y))?;
            d.set_item("to", (to.x, to.y))?;
        }
        TraceEvent::WizardMelee {
            target,
            damage,
            killed,
        } => {
            d.set_item("type", "wizard_melee")?;
            d.set_item("target", (target.x, target.y))?;
            d.set_item("damage", damage)?;
            d.set_item("killed", killed)?;
        }
        TraceEvent::WandCast {
            wand,
            dir,
            beam_len,
        } => {
            d.set_item("type", "wand_cast")?;
            d.set_item("wand", wand)?;
            d.set_item("dir", format!("{dir:?}"))?;
            d.set_item("beam_len", beam_len)?;
        }
        TraceEvent::EffectTriggered { slot, effect } => {
            d.set_item("type", "effect_triggered")?;
            d.set_item("slot", slot)?;
            d.set_item("effect_id", effect as u8)?;
            d.set_item("effect", format!("{effect:?}"))?;
        }
        TraceEvent::AnimalDamaged {
            pos,
            damage,
            killed,
        } => {
            d.set_item("type", "animal_damaged")?;
            d.set_item("pos", (pos.x, pos.y))?;
            d.set_item("damage", damage)?;
            d.set_item("killed", killed)?;
        }
        TraceEvent::AnimalMoved { from, to } => {
            d.set_item("type", "animal_moved")?;
            d.set_item("from", (from.x, from.y))?;
            d.set_item("to", (to.x, to.y))?;
        }
        TraceEvent::AnimalAttacked { from, reflected } => {
            d.set_item("type", "animal_attacked")?;
            d.set_item("from", (from.x, from.y))?;
            d.set_item("reflected", reflected)?;
        }
        TraceEvent::ItemCollected { kind, pos } => {
            d.set_item("type", "item_collected")?;
            d.set_item("item", format!("{kind:?}"))?;
            d.set_item("pos", (pos.x, pos.y))?;
        }
        TraceEvent::LocksOpened => {
            d.set_item("type", "locks_opened")?;
        }
        TraceEvent::ReinforcementSpawned { pos } => {
            d.set_item("type", "reinforcement_spawned")?;
            d.set_item("pos", (pos.x, pos.y))?;
        }
        TraceEvent::ZoneEntered { zone } => {
            d.set_item("type", "zone_entered")?;
            d.set_item("zone", zone)?;
        }
        TraceEvent::AnimalWandCast { from, upgrade } => {
            d.set_item("type", "animal_wand_cast")?;
            d.set_item("from", (from.x, from.y))?;
            d.set_item("upgrade_id", upgrade as u8)?;
            d.set_item("upgrade", format!("{upgrade:?}"))?;
        }
        TraceEvent::ArtifactUsed { artifact } => {
            d.set_item("type", "artifact_used")?;
            d.set_item("artifact_id", artifact as u8)?;
            d.set_item("artifact", format!("{artifact:?}"))?;
        }
        TraceEvent::SecretDoorEntered => {
            d.set_item("type", "secret_door_entered")?;
        }
        TraceEvent::ModalResolved { choice } => {
            d.set_item("type", "modal_resolved")?;
            d.set_item("choice", choice)?;
        }
    }
    Ok(d)
}

/// Render a clean human-readable ASCII/Unicode board diagram for inspection and mastery study.
#[allow(clippy::too_many_lines)]
fn render_state_ascii(state: &GameState) -> String {
    let mut out = String::with_capacity(512);
    let _ = writeln!(
        out,
        "Zone {}/5 | Score {} | HP {}/5 | Gems {} | Keys {} | AC {} | Seed {} | {:?}",
        state.zone + 1,
        state.score,
        state.wizard().hp,
        state.gems,
        state.keys,
        state.action_counter,
        state.rng.seed(),
        state.outcome,
    );

    // Top outer border.
    out.push('+');
    for x in 0..5u8 {
        if state.exit.side == Dir::North && state.exit.pos == x {
            out.push_str("=E=");
        } else if state.entrance.side == Dir::North && state.entrance.pos == x {
            out.push_str("=I=");
        } else {
            out.push_str("---");
        }
        out.push('+');
    }
    out.push('\n');

    for y in 0..5u8 {
        // Cell row.
        if state.exit.side == Dir::West && state.exit.pos == y {
            out.push('E');
        } else if state.entrance.side == Dir::West && state.entrance.pos == y {
            out.push('I');
        } else {
            out.push('|');
        }

        for x in 0..5u8 {
            let pos = Pos::new(x, y);
            let cell = if let Some(idx) = state.actor_at(pos) {
                let a = state.actors[idx];
                match a.kind {
                    ActorKind::Wizard => " @ ".to_string(),
                    ActorKind::Scarecrow => format!(" X{}", a.hp.min(9)),
                    ActorKind::Animal(kind) => {
                        let ch = match kind {
                            Animal::Shrimp => 'S',
                            Animal::Ghost => 'G',
                            Animal::Lizard => 'L',
                            Animal::Frog => 'F',
                            Animal::Rooster => 'R',
                        };
                        let tag = if a.asleep {
                            'z'
                        } else if a.friendly {
                            '+'
                        } else if a.poisoned {
                            'p'
                        } else {
                            char::from(b'0' + a.hp.min(9))
                        };
                        format!("{ch}{tag} ")
                    }
                }
            } else if let Some(idx) = state.item_at(pos) {
                match state.items[idx].kind {
                    Item::Key => " k ".to_string(),
                    Item::Gem => " * ".to_string(),
                    Item::Potion => " ! ".to_string(),
                    Item::Book => " ? ".to_string(),
                    Item::Chest => " $ ".to_string(),
                }
            } else if state.tiles[pos.index()].has_thorns() {
                " # ".to_string()
            } else if state.tiles[pos.index()].blood > 0 {
                " , ".to_string()
            } else {
                " . ".to_string()
            };
            out.push_str(&cell);

            if x < 4 {
                match edge_wall(&state.h_walls, &state.v_walls, pos, Dir::East) {
                    WallKind::Open => out.push(' '),
                    WallKind::Wall => out.push('|'),
                    WallKind::Lock => out.push(':'),
                }
            } else if state.exit.side == Dir::East && state.exit.pos == y {
                out.push('E');
            } else if state.entrance.side == Dir::East && state.entrance.pos == y {
                out.push('I');
            } else {
                out.push('|');
            }
        }
        out.push('\n');

        // Horizontal divider below row `y`.
        out.push('+');
        for x in 0..5u8 {
            if y < 4 {
                match edge_wall(&state.h_walls, &state.v_walls, Pos::new(x, y), Dir::South) {
                    WallKind::Open => out.push_str("   "),
                    WallKind::Wall => out.push_str("---"),
                    WallKind::Lock => out.push_str(":::"),
                }
            } else if state.exit.side == Dir::South && state.exit.pos == x {
                out.push_str("=E=");
            } else if state.entrance.side == Dir::South && state.entrance.pos == x {
                out.push_str("=I=");
            } else {
                out.push_str("---");
            }
            out.push('+');
        }
        out.push('\n');
    }

    // Active wands summary.
    for (w, wand) in state.wands.iter().enumerate().take(5) {
        let _ = write!(out, "W{w} [chg={}]:", wand.charges);
        for sl in &wand.slots {
            if sl.revealed {
                let _ = write!(out, " {:>2}:{:?}", sl.effect as u8, sl.effect);
            } else {
                out.push_str("   ???");
            }
        }
        out.push('\n');
    }
    out
}

/// Single interactive *Cinco Paus* environment with executable pseudocode tracing and Bayesian solver access.
#[pyclass]
#[derive(Debug, Clone)]
struct SingleEnv {
    state: GameState,
    belief: WandBelief,
    obs_mode: ObsMode,
    steps: u32,
}

fn parse_dir_str(dir: &str) -> PyResult<Dir> {
    match dir.to_ascii_lowercase().as_str() {
        "west" | "w" | "left" => Ok(Dir::West),
        "north" | "n" | "up" => Ok(Dir::North),
        "east" | "e" | "right" => Ok(Dir::East),
        "south" | "s" | "down" => Ok(Dir::South),
        other => Err(PyValueError::new_err(format!(
            "unknown direction '{other}': expected west, north, east, or south"
        ))),
    }
}

const fn dir_str(dir: Dir) -> &'static str {
    match dir {
        Dir::West => "west",
        Dir::North => "north",
        Dir::East => "east",
        Dir::South => "south",
    }
}

#[pymethods]
impl SingleEnv {
    #[new]
    #[pyo3(signature = (seed = 1, obs_mode = "belief"))]
    fn new(seed: i32, obs_mode: &str) -> PyResult<Self> {
        let obs_mode = parse_obs_mode(obs_mode)?;
        Ok(Self {
            state: GameState::new(seed),
            belief: WandBelief::new(),
            obs_mode,
            steps: 0,
        })
    }

    /// Load any live `.monkeystate` save string directly into `SingleEnv` for exact simulation & analysis.
    #[staticmethod]
    #[pyo3(signature = (raw, obs_mode = "belief"))]
    fn from_monkeystate(raw: &str, obs_mode: &str) -> PyResult<Self> {
        let obs_mode = parse_obs_mode(obs_mode)?;
        let save = cinco_oracle::SaveState::decode(raw)
            .map_err(|e| PyValueError::new_err(format!("invalid .monkeystate: {e}")))?;
        let game = save
            .game
            .as_ref()
            .ok_or_else(|| PyValueError::new_err("save is on the Title Menu (no active Game)"))?;
        let state = cinco_oracle::save_to_game_state(&save, game, Dir::ALL);
        Ok(Self {
            state,
            belief: WandBelief::new(),
            obs_mode,
            steps: 0,
        })
    }

    /// Instant zero-overhead clone for counterfactual lookahead and information-gain probing.
    fn copy(&self) -> Self {
        self.clone()
    }

    #[pyo3(signature = (seed = 1))]
    fn reset<'py>(&mut self, py: Python<'py>, seed: i32) -> PyResult<SingleObs<'py>> {
        self.state = GameState::new(seed);
        self.belief = WandBelief::new();
        self.steps = 0;
        self.observe(py, None)
    }

    #[pyo3(signature = (obs_mode = None))]
    fn observe<'py>(&self, py: Python<'py>, obs_mode: Option<&str>) -> PyResult<SingleObs<'py>> {
        let mode = match obs_mode {
            Some(m) => parse_obs_mode(m)?,
            None => self.obs_mode,
        };
        let mut board = vec![0.0f32; BOARD_FLAT];
        let mut wands = vec![0.0f32; WANDS_FLAT];
        let mut globals = vec![0.0f32; GLOBAL_DIM];
        let mut mask = vec![false; ACTION_COUNT];
        write_obs(&self.state, &self.belief, mode, &mut board, &mut wands, &mut globals);
        write_action_mask(&self.state, &mut mask);
        Ok((
            PyArray1::from_vec(py, board).reshape([BOARD_SIZE, BOARD_SIZE, BOARD_CHANNELS])?,
            PyArray1::from_vec(py, wands).reshape([5, 5, WAND_SLOT_DIM])?,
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
        let act = Action::from_index(action)
            .ok_or_else(|| PyValueError::new_err(format!("invalid action index {action} (expected 0..24)")))?;
        let pre = self.state;
        let executed = step(&mut self.state, act, &mut NoopTrace);
        if executed {
            self.belief.observe_step(&pre, act, &self.state);
            self.steps += 1;
        }
        let reward = f32::from(self.state.score) - f32::from(pre.score);
        let done = self.state.outcome != Outcome::Playing;
        let (b, w, g, m) = self.observe(py, None)?;
        let info = PyDict::new(py);
        info.set_item("executed", executed)?;
        info.set_item("score", self.state.score)?;
        info.set_item("zone", self.state.zone)?;
        info.set_item("hp", self.state.wizard().hp)?;
        info.set_item("outcome", format!("{:?}", self.state.outcome))?;
        info.set_item("steps", self.steps)?;
        Ok((b, w, g, m, reward, done, info))
    }

    /// Execute one action and return `(events, executed)` where `events` is the exact
    /// structured pseudocode trace of everything that occurred during the turn.
    fn step_trace<'py>(
        &mut self,
        py: Python<'py>,
        action: usize,
    ) -> PyResult<(Bound<'py, PyList>, bool)> {
        let act = Action::from_index(action)
            .ok_or_else(|| PyValueError::new_err(format!("invalid action index {action} (expected 0..24)")))?;
        let pre = self.state;
        let mut trace = VecTrace::default();
        let executed = step(&mut self.state, act, &mut trace);
        if executed {
            self.belief.observe_step(&pre, act, &self.state);
            self.steps += 1;
        }
        let list = PyList::empty(py);
        for ev in trace.events {
            list.append(event_to_pydict(py, ev)?)?;
        }
        Ok((list, executed))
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
        self.run_action_trace(py, Action::UseArtifactTile(Pos::new(x, y)))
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

    /// Cast `PersonalWand` (`wands[5]`) in direction `dir` and return `(events, executed)`.
    fn cast_personal_wand<'py>(
        &mut self,
        py: Python<'py>,
        dir: &str,
    ) -> PyResult<(Bound<'py, PyList>, bool)> {
        let d = parse_dir_str(dir)?;
        self.run_action_trace(py, Action::CastPersonalWand(d))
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
            .filter(|&i| (mask & (1u32 << i)) != 0)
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
        let cfg = SolverConfig {
            determinizations,
            depth,
            beam_width,
            seed,
        };
        let solved = py.detach(|| choose_action(&state, &belief, cfg));

        let d = PyDict::new(py);
        let Some(res) = solved else {
            d.set_item("action", py.None())?;
            d.set_item("action_kind", "none")?;
            d.set_item("value", evaluate(&state, &belief))?;
            d.set_item("legal_count", 0usize)?;
            return Ok(d);
        };

        d.set_item("action", res.action.to_index())?;
        d.set_item("value", res.value)?;
        d.set_item("legal_count", res.legal_count)?;
        match res.action {
            Action::Move(dir) => {
                d.set_item("action_kind", "move")?;
                d.set_item("dir", dir_str(dir))?;
            }
            Action::Cast { wand, dir } => {
                d.set_item("action_kind", "cast")?;
                d.set_item("wand", wand)?;
                d.set_item("dir", dir_str(dir))?;
            }
            Action::UseArtifactTile(pos) => {
                d.set_item("action_kind", "use_artifact_tile")?;
                d.set_item("pos", (pos.x, pos.y))?;
            }
            Action::UseArtifactWand(wand) => {
                d.set_item("action_kind", "use_artifact_wand")?;
                d.set_item("wand", wand)?;
            }
            Action::UseArtifactSlot(slot) => {
                d.set_item("action_kind", "use_artifact_slot")?;
                d.set_item("slot", slot)?;
            }
            Action::CastPersonalWand(dir) => {
                d.set_item("action_kind", "cast_personal_wand")?;
                d.set_item("dir", dir_str(dir))?;
            }
            Action::ChooseModal(choice) => {
                d.set_item("action_kind", "choose_modal")?;
                d.set_item("choice", choice)?;
            }
        }
        Ok(d)
    }

    /// Return the exact Bayesian posterior tensor `[5, 5, 50]` over `Wand` `Effect`s.
    fn slot_beliefs<'py>(&self, py: Python<'py>) -> PyResult<Bound<'py, PyArray3<f32>>> {
        let mut out = vec![0.0f32; 5 * 5 * Effect::COUNT];
        for w in 0..5 {
            for s in 0..5 {
                let dist = self.belief.slot_distribution(&self.state, w, s);
                let base = (w * 5 + s) * Effect::COUNT;
                out[base..base + Effect::COUNT].copy_from_slice(&dist);
            }
        }
        PyArray1::from_vec(py, out).reshape([5, 5, Effect::COUNT])
    }

    /// Return the 5×5 per-slot 64-bit deductive elimination bitmasks.
    fn eliminated_masks(&self) -> [[u64; 5]; 5] {
        self.belief.eliminated
    }

    /// Render a compact ASCII board + wand summary.
    fn render_ascii(&self) -> String {
        render_state_ascii(&self.state)
    }

    /// Return a rich Python dict summarizing the current state (including omniscient wand IDs).
    fn summary<'py>(&self, py: Python<'py>) -> PyResult<Bound<'py, PyDict>> {
        let d = PyDict::new(py);
        d.set_item("seed", self.state.rng.seed())?;
        d.set_item("zone", self.state.zone)?;
        d.set_item("score", self.state.score)?;
        d.set_item("hp", self.state.wizard().hp)?;
        d.set_item("gems", self.state.gems)?;
        d.set_item("keys", self.state.keys)?;
        d.set_item("action_counter", self.state.action_counter)?;
        d.set_item("outcome", format!("{:?}", self.state.outcome))?;
        d.set_item("wizard_pos", (self.state.wizard().pos.x, self.state.wizard().pos.y))?;
        d.set_item("exit", (format!("{:?}", self.state.exit.side), self.state.exit.pos))?;
        let wands = PyList::empty(py);
        for wand in self.state.wands.iter().take(5) {
            let wd = PyDict::new(py);
            wd.set_item("charges", wand.charges)?;
            let slots: Vec<(u8, bool)> = wand
                .slots
                .iter()
                .map(|s| (s.effect as u8, s.revealed))
                .collect();
            wd.set_item("slots", slots)?;
            wands.append(wd)?;
        }
        d.set_item("wands", wands)?;
        d.set_item("streak", self.state.streak)?;
        d.set_item(
            "active_artifacts",
            self.state
                .artifacts
                .active_slots()
                .iter()
                .map(|&s| usize::from(s))
                .collect::<Vec<_>>(),
        )?;
        d.set_item("modal", self.state.artifacts.modal.to_vec())?;
        let owned = PyList::empty(py);
        for slot in &self.state.artifacts.owned[..self.state.artifacts.owned_count as usize] {
            let od = PyDict::new(py);
            od.set_item("artifact_id", slot.kind.map(|k| k as u8))?;
            od.set_item("artifact", slot.kind.map(|k| format!("{k:?}")))?;
            let upgs: Vec<usize> = slot.upgrades.iter().flatten().map(|&u| usize::from(u)).collect();
            od.set_item("upgrades", upgs)?;
            owned.append(od)?;
        }
        d.set_item("owned_artifacts", owned)?;
        Ok(d)
    }
}

impl SingleEnv {
    fn run_action_trace<'py>(
        &mut self,
        py: Python<'py>,
        act: Action,
    ) -> PyResult<(Bound<'py, PyList>, bool)> {
        let pre = self.state;
        let mut trace = VecTrace::default();
        let executed = step(&mut self.state, act, &mut trace);
        if executed {
            self.belief.observe_step(&pre, act, &self.state);
            self.steps += 1;
        }
        let list = PyList::empty(py);
        for ev in trace.events {
            list.append(event_to_pydict(py, ev)?)?;
        }
        Ok((list, executed))
    }
}

/// Native extension module `cinco_paus._core`.
#[pymodule]
#[allow(clippy::used_underscore_items)]
fn _core(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add("BOARD_CHANNELS", BOARD_CHANNELS)?;
    m.add("WAND_SLOT_DIM", WAND_SLOT_DIM)?;
    m.add("GLOBAL_DIM", GLOBAL_DIM)?;
    m.add("ACTION_COUNT", ACTION_COUNT)?;
    m.add("EFFECT_COUNT", Effect::COUNT)?;
    m.add_class::<VecEnv>()?;
    m.add_class::<SingleEnv>()?;
    Ok(())
}
