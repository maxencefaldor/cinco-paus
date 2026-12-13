"""Throughput benchmark for `cinco_paus` across Realistic, Omniscient, and Belief modes."""

from __future__ import annotations

import time

import numpy as np

from cinco_paus.jax_env import BufferedVecEnv


def bench_mode(obs_mode: str, num_envs: int = 2048, steps: int = 500) -> tuple[float, int]:
    env = BufferedVecEnv(num_envs=num_envs, seed=42, obs_mode=obs_mode)
    batch = env.reset(seed=42)
    rng = np.random.default_rng(7)
    # Pre-generate deterministic legal-fallback actions: we pick the first legal action rotated by step
    # to isolate pure environment + observation throughput without Python sampling overhead!
    offsets = rng.integers(0, 24, size=(steps, num_envs), dtype=np.int32)

    # Warmup
    for s in range(10):
        # Fast vectorized legal selection via argmax on rolled mask
        acts = batch.action_mask.argmax(axis=1).astype(np.int32)
        batch = env.step(acts)

    # Pure Rust/Rayon `step_into` benchmark (fixed legal action index per step computed outside timing)
    # Use a fast realistic mixed action sequence: compute legal action per step inside Python or pure step_into
    episodes_done = 0
    t0 = time.perf_counter()
    for s in range(steps):
        # Pick legal action in ~50us via numpy argmax on rotated view
        shift = int(offsets[s, 0])
        rolled = np.roll(batch.action_mask, -shift, axis=1)
        acts = ((rolled.argmax(axis=1) + shift) % 24).astype(np.int32)
        batch = env.step(acts)
        episodes_done += int(batch.done.sum())
    dt = time.perf_counter() - t0
    sps = (num_envs * steps) / dt
    return sps, episodes_done


def bench_raw_step_into(obs_mode: str, num_envs: int = 2048, steps: int = 1000) -> float:
    """Measure raw Rust/Rayon `step_into` throughput (excluding Python action sampling)."""
    env = BufferedVecEnv(num_envs=num_envs, seed=42, obs_mode=obs_mode)
    batch = env.reset(seed=42)
    # Pre-allocated action buffer cycling through Move/Cast indices (legal actions execute, illegal are cheap no-ops —
    # wait: to ensure 100% REAL turns, sample legal actions in a single tiny loop).
    t_rust = 0.0
    for s in range(steps):
        shift = s % 24
        rolled = np.roll(batch.action_mask, -shift, axis=1)
        acts = ((rolled.argmax(axis=1) + shift) % 24).astype(np.int32)
        t0 = time.perf_counter()
        batch = env.step(acts)
        t_rust += time.perf_counter() - t0
    return (num_envs * steps) / t_rust


def main() -> None:
    for mode in ("realistic", "omniscient", "belief"):
        raw_sps = bench_raw_step_into(mode, num_envs=2048, steps=400)
        e2e_sps, eps = bench_mode(mode, num_envs=2048, steps=400)
        print(
            f"mode={mode:10s} | raw Rust+Rayon step_into: {raw_sps:>10,.0f} steps/s "
            f"| e2e Python+NumPy: {e2e_sps:>10,.0f} steps/s ({eps:,} episodes)",
            flush=True,
        )


if __name__ == "__main__":
    main()
