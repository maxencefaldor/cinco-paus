"""Zero-allocation pre-buffered vectorized wrapper for JAX training loops.

Allocates contiguous NumPy host buffers once and steps Rust/Rayon in-place via
`VecEnv.step_into`, then hands views directly to `jax.numpy.asarray` with zero
per-step Python/Rust heap allocation.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np

from cinco_paus._core import (
    ACTION_COUNT,
    BOARD_CHANNELS,
    GLOBAL_DIM,
    WAND_SLOT_DIM,
    VecEnv,
)


@dataclass(frozen=True)
class StepBatch:
    """Contiguous batch returned by `BufferedVecEnv` (ready for `jax.device_put`)."""

    board: np.ndarray        # (N, 5, 5, 31) float32
    wands: np.ndarray        # (N, 5, 5, 51) float32
    globals: np.ndarray      # (N, 29)       float32
    action_mask: np.ndarray  # (N, 24)       bool
    reward: np.ndarray       # (N,)          float32
    done: np.ndarray         # (N,)          bool
    truncated: np.ndarray    # (N,)          bool
    episode_score: np.ndarray  # (N,)        int32
    episode_zone: np.ndarray   # (N,)        uint8
    episode_won: np.ndarray    # (N,)        bool
    episode_steps: np.ndarray  # (N,)        uint32


class BufferedVecEnv:
    """Zero-allocation in-place vectorized Cinco Paus environment for JAX/NumPy RL."""

    def __init__(
        self,
        num_envs: int,
        seed: int = 0,
        obs_mode: str = "belief",
        max_steps: int = 500,
        win_bonus: float = 0.0,
        loss_penalty: float = 0.0,
        zone_bonus: float = 0.0,
        num_threads: int = 0,
    ) -> None:
        self._env = VecEnv(
            num_envs=num_envs,
            seed=seed,
            obs_mode=obs_mode,
            max_steps=max_steps,
            win_bonus=win_bonus,
            loss_penalty=loss_penalty,
            zone_bonus=zone_bonus,
            num_threads=num_threads,
        )
        self.num_envs = num_envs
        self.obs_mode = obs_mode

        self._board = np.empty((num_envs, 5, 5, BOARD_CHANNELS), dtype=np.float32)
        self._wands = np.empty((num_envs, 5, 5, WAND_SLOT_DIM), dtype=np.float32)
        self._globals = np.empty((num_envs, GLOBAL_DIM), dtype=np.float32)
        self._action_mask = np.empty((num_envs, ACTION_COUNT), dtype=np.bool_)
        self._reward = np.empty((num_envs,), dtype=np.float32)
        self._done = np.empty((num_envs,), dtype=np.bool_)
        self._truncated = np.empty((num_envs,), dtype=np.bool_)
        self._ep_score = np.empty((num_envs,), dtype=np.int32)
        self._ep_zone = np.empty((num_envs,), dtype=np.uint8)
        self._ep_won = np.empty((num_envs,), dtype=np.bool_)
        self._ep_steps = np.empty((num_envs,), dtype=np.uint32)

        self._batch = StepBatch(
            board=self._board,
            wands=self._wands,
            globals=self._globals,
            action_mask=self._action_mask,
            reward=self._reward,
            done=self._done,
            truncated=self._truncated,
            episode_score=self._ep_score,
            episode_zone=self._ep_zone,
            episode_won=self._ep_won,
            episode_steps=self._ep_steps,
        )

    def reset(self, seed: int | None = None) -> StepBatch:
        """Reset all environments and populate the pre-allocated buffers."""
        b, w, g, m = self._env.reset(seed)
        np.copyto(self._board, b)
        np.copyto(self._wands, w)
        np.copyto(self._globals, g)
        np.copyto(self._action_mask, m)
        self._reward.fill(0.0)
        self._done.fill(False)
        self._truncated.fill(False)
        self._ep_score.fill(0)
        self._ep_zone.fill(0)
        self._ep_won.fill(False)
        self._ep_steps.fill(0)
        return self._batch

    def step(self, actions: Any) -> StepBatch:
        """Step all environments in-place across Rayon threads with zero allocations."""
        act_arr = np.ascontiguousarray(actions, dtype=np.int32)
        self._env.step_into(
            act_arr,
            self._board,
            self._wands,
            self._globals,
            self._action_mask,
            self._reward,
            self._done,
            self._truncated,
            self._ep_score,
            self._ep_zone,
            self._ep_won,
            self._ep_steps,
        )
        return self._batch

    def observe(self, obs_mode: str) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """Observe current states under another mode (e.g. `'omniscient'` for asymmetric critics)."""
        return self._env.observe(obs_mode)
