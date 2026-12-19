"""Throughput benchmark for `cinco_paus` across realistic, omniscient, and belief modes."""

from __future__ import annotations

import time

import numpy as np

from cinco_paus.jax_environment import BufferedVectorizedEnvironment


def benchmark_end_to_end(
    observation_mode: str,
    num_environments: int = 2048,
    steps: int = 500,
) -> tuple[float, int]:
    """Measure end-to-end Python, NumPy action selection, and Rust stepping throughput."""
    environment = BufferedVectorizedEnvironment(
        num_environments=num_environments,
        seed=42,
        observation_mode=observation_mode,
    )
    batch = environment.reset(seed=42)
    rng = np.random.default_rng(7)
    offsets = rng.integers(0, 24, size=(steps, num_environments), dtype=np.int32)

    for _ in range(10):
        actions = batch.action_mask.argmax(axis=1).astype(np.int32)
        batch = environment.step(actions)

    episodes_completed = 0
    start_time = time.perf_counter()
    for step_index in range(steps):
        shift = int(offsets[step_index, 0])
        rolled = np.roll(batch.action_mask, -shift, axis=1)
        actions = ((rolled.argmax(axis=1) + shift) % 24).astype(np.int32)
        batch = environment.step(actions)
        episodes_completed += int(batch.done.sum())
    elapsed_seconds = time.perf_counter() - start_time
    steps_per_second = (num_environments * steps) / elapsed_seconds
    return steps_per_second, episodes_completed


def benchmark_step_into(
    observation_mode: str,
    num_environments: int = 2048,
    steps: int = 1000,
) -> float:
    """Measure raw Rust and Rayon `step_into` throughput excluding Python action sampling."""
    environment = BufferedVectorizedEnvironment(
        num_environments=num_environments,
        seed=42,
        observation_mode=observation_mode,
    )
    batch = environment.reset(seed=42)
    rust_seconds = 0.0
    for step_index in range(steps):
        shift = step_index % 24
        rolled = np.roll(batch.action_mask, -shift, axis=1)
        actions = ((rolled.argmax(axis=1) + shift) % 24).astype(np.int32)
        start_time = time.perf_counter()
        batch = environment.step(actions)
        rust_seconds += time.perf_counter() - start_time
    return (num_environments * steps) / rust_seconds


def main() -> None:
    for observation_mode in ("realistic", "omniscient", "belief"):
        raw_steps_per_second = benchmark_step_into(
            observation_mode,
            num_environments=2048,
            steps=400,
        )
        end_to_end_steps_per_second, episodes_completed = benchmark_end_to_end(
            observation_mode,
            num_environments=2048,
            steps=400,
        )
        print(
            f"mode={observation_mode:10s} | raw Rust+Rayon step_into: {raw_steps_per_second:>10,.0f} steps/s "
            f"| end-to-end Python+NumPy: {end_to_end_steps_per_second:>10,.0f} steps/s "
            f"({episodes_completed:,} episodes)",
            flush=True,
        )


if __name__ == "__main__":
    main()
