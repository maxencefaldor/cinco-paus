"""Zero-allocation pre-buffered vectorized wrapper for JAX training loops.

Allocates contiguous NumPy host buffers once and steps Rust/Rayon in place via
`VectorizedEnvironment.step_into`, then hands views directly to
`jax.numpy.asarray` with zero per-step Python or Rust heap allocation.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np

from cinco_paus._core import (
    ACTION_COUNT,
    BOARD_CHANNELS,
    GLOBAL_FEATURES,
    WAND_SLOT_FEATURES,
    VectorizedEnvironment,
)


@dataclass(frozen=True)
class StepBatch:
    """Contiguous batch returned by `BufferedVectorizedEnvironment`."""

    board: np.ndarray          # (N, 5, 5, 31) float32
    wands: np.ndarray          # (N, 5, 5, 51) float32
    globals: np.ndarray        # (N, 29)       float32
    action_mask: np.ndarray    # (N, 24)       bool
    reward: np.ndarray         # (N,)          float32
    done: np.ndarray           # (N,)          bool
    truncated: np.ndarray      # (N,)          bool
    episode_score: np.ndarray  # (N,)          int32
    episode_zone: np.ndarray   # (N,)          uint8
    episode_won: np.ndarray    # (N,)          bool
    episode_steps: np.ndarray  # (N,)          uint32


class BufferedVectorizedEnvironment:
    """Zero-allocation in-place vectorized Cinco Paus environment for JAX and NumPy."""

    def __init__(
        self,
        num_environments: int,
        seed: int = 0,
        observation_mode: str = "belief",
        max_steps: int = 500,
        win_bonus: float = 0.0,
        loss_penalty: float = 0.0,
        zone_bonus: float = 0.0,
        num_threads: int = 0,
    ) -> None:
        self._environment = VectorizedEnvironment(
            num_environments=num_environments,
            seed=seed,
            observation_mode=observation_mode,
            max_steps=max_steps,
            win_bonus=win_bonus,
            loss_penalty=loss_penalty,
            zone_bonus=zone_bonus,
            num_threads=num_threads,
        )
        self.num_environments = num_environments
        self.observation_mode = observation_mode

        self._board = np.empty((num_environments, 5, 5, BOARD_CHANNELS), dtype=np.float32)
        self._wands = np.empty((num_environments, 5, 5, WAND_SLOT_FEATURES), dtype=np.float32)
        self._globals = np.empty((num_environments, GLOBAL_FEATURES), dtype=np.float32)
        self._action_mask = np.empty((num_environments, ACTION_COUNT), dtype=np.bool_)
        self._reward = np.empty((num_environments,), dtype=np.float32)
        self._done = np.empty((num_environments,), dtype=np.bool_)
        self._truncated = np.empty((num_environments,), dtype=np.bool_)
        self._episode_score = np.empty((num_environments,), dtype=np.int32)
        self._episode_zone = np.empty((num_environments,), dtype=np.uint8)
        self._episode_won = np.empty((num_environments,), dtype=np.bool_)
        self._episode_steps = np.empty((num_environments,), dtype=np.uint32)

        self._batch = StepBatch(
            board=self._board,
            wands=self._wands,
            globals=self._globals,
            action_mask=self._action_mask,
            reward=self._reward,
            done=self._done,
            truncated=self._truncated,
            episode_score=self._episode_score,
            episode_zone=self._episode_zone,
            episode_won=self._episode_won,
            episode_steps=self._episode_steps,
        )

    def reset(self, seed: int | None = None) -> StepBatch:
        """Reset all environments and populate the pre-allocated buffers."""
        board, wands, globals_array, action_mask = self._environment.reset(seed)
        np.copyto(self._board, board)
        np.copyto(self._wands, wands)
        np.copyto(self._globals, globals_array)
        np.copyto(self._action_mask, action_mask)
        self._reward.fill(0.0)
        self._done.fill(False)
        self._truncated.fill(False)
        self._episode_score.fill(0)
        self._episode_zone.fill(0)
        self._episode_won.fill(False)
        self._episode_steps.fill(0)
        return self._batch

    def step(self, actions: Any) -> StepBatch:
        """Step all environments in place across Rayon threads with zero allocations."""
        action_array = np.ascontiguousarray(actions, dtype=np.int32)
        self._environment.step_into(
            action_array,
            self._board,
            self._wands,
            self._globals,
            self._action_mask,
            self._reward,
            self._done,
            self._truncated,
            self._episode_score,
            self._episode_zone,
            self._episode_won,
            self._episode_steps,
        )
        return self._batch

    def observe(
        self,
        observation_mode: str,
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """Observe current states under another mode (for example, `'omniscient'`)."""
        return self._environment.observe(observation_mode)
