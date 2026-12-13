"""Cinco Paus: 100% faithful, blazingly fast Rust + PyO3 RL environment & mastery toolkit."""

from __future__ import annotations

from cinco_paus._core import (
    ACTION_COUNT,
    BOARD_CHANNELS,
    EFFECT_COUNT,
    GLOBAL_DIM,
    WAND_SLOT_DIM,
    SingleEnv,
    VecEnv,
)

ACTION_NAMES: tuple[str, ...] = (
    "Move(West)",
    "Move(North)",
    "Move(East)",
    "Move(South)",
    *(
        f"Cast(w{w}, {d})"
        for w in range(5)
        for d in ("West", "North", "East", "South")
    ),
)

__all__ = [
    "ACTION_COUNT",
    "ACTION_NAMES",
    "BOARD_CHANNELS",
    "EFFECT_COUNT",
    "GLOBAL_DIM",
    "WAND_SLOT_DIM",
    "SingleEnv",
    "VecEnv",
]
