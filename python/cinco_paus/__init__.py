"""Cinco Paus simulator and reinforcement learning environment."""

from __future__ import annotations

from cinco_paus._core import (
    ACTION_COUNT,
    BOARD_CHANNELS,
    EFFECT_COUNT,
    GLOBAL_FEATURES,
    WAND_SLOT_FEATURES,
    Environment,
    VectorizedEnvironment,
)

ACTION_NAMES: tuple[str, ...] = (
    "Move(West)",
    "Move(North)",
    "Move(East)",
    "Move(South)",
    *(
        f"Cast(w{wand}, {direction})"
        for wand in range(5)
        for direction in ("West", "North", "East", "South")
    ),
)

__all__ = [
    "ACTION_COUNT",
    "ACTION_NAMES",
    "BOARD_CHANNELS",
    "EFFECT_COUNT",
    "GLOBAL_FEATURES",
    "WAND_SLOT_FEATURES",
    "Environment",
    "VectorizedEnvironment",
]
