# `cinco-paus`

A **100% bit-for-bit faithful**, zero-allocation **Rust + PyO3** simulator, differential oracle suite, Bayesian deduction solver, and JAX-ready RL environment for Michael Brough's ***Cinco Paus*** (official v1.10 / `1.91`).

## Highlights

- **100.000% Bit-for-Bit Oracle Fidelity:** Verified against live `CincoPaus.app` v1.10 across **1,672 permanent `(before, actions, after)` traces** in `spec/traces/` — matching every wall, lock, actor, HP, status effect, bloodstain, item, wand slot, and exact 32-bit Monkey X LCG `Seed`:
  - `wand_sampling.jsonl`: **1,256 / 1,256** (`HardBan`, `SoftBan` 1/3 rolls, `Golden` & `Additional` rules)
  - `levelgen.jsonl`: **60 / 60** across all 5 `Zone`s
  - `turn_basics.jsonl` + `beam.jsonl` + `animal_ai.jsonl` + `effects.jsonl`: **356 / 356** (all 49 single-`Game` `Effect`s, `Beam` priority `42 > 40 > 41`, v1.10 `43` Short Beam, blocked-by-ally AI + retry, friendly Ghosts, `TimeWarp` collisions, `Blood`, `Earthquake`)
- **Blazingly Fast CPU Vectorization (Apple Silicon M-series, `num_envs = 2048`):**
  - `realistic` (strict POMDP): **3.13M steps/sec** raw Rust+Rayon (**2.69M steps/sec** e2e Python+NumPy)
  - `omniscient` (oracle critic): **2.93M steps/sec** raw Rust+Rayon (**2.68M steps/sec** e2e Python+NumPy)
  - `belief` (exact Bayesian POMDP): **2.16M steps/sec** raw Rust+Rayon (**1.96M steps/sec** e2e Python+NumPy)
- **Three Unified Observation Modes:** `omniscient`, `realistic`, and `belief` emit identical shapes (`board: [N, 5, 5, 31]`, `wands: [N, 5, 5, 51]`, `globals: [N, 29]`, `action_mask: [N, 24]`), enabling drop-in asymmetric actor-critic training in JAX (`env.observe("omniscient")`).
- **Sound Bayesian Deduction & Executable Pseudocode Tracing:** Compile-time `u64` ban bitmasks + mathematically sound negative-evidence tracking (stress-tested across 3,000+ full games with zero false eliminations) plus structured `SingleEnv.step_trace()` and ASCII rendering.

## Workspace Layout

- `crates/cinco-core/` — Pure, `Copy`, zero-allocation Rust simulation (`rng`, `effect`, `zone`, `beam`, `ai`, `state`, `step`, `belief`, `obs`). `#![forbid(unsafe_code)]`.
- `crates/cinco-oracle/` — Lossless `.monkeystate` codec & differential parity test suite against `spec/traces/*.jsonl`.
- `crates/cinco-py/` — PyO3 + `numpy` + Rayon GIL-free parallel Python bindings (`VecEnv`, `SingleEnv`).
- `python/cinco_paus/` — Python package + zero-allocation `BufferedVecEnv` wrapper for JAX.
- `spec/` — Complete verified specification (`SPEC.md`), official verbatim Portuguese prose + English translations (`tables/*.toml`), and permanent oracle traces (`traces/*.jsonl`).
- `AGENTS.md` — Engineering philosophy and strict canonical one-name-per-concept glossary.

## Quickstart

```bash
# 1. Run full Rust verification suite (1,672 oracle traces + 8,000 stress/soundness games)
cargo test --release
cargo clippy --all-targets -- -D warnings

# 2. Build Python extension & run Python/JAX tests
uv venv && uv pip install maturin numpy jax pytest
.venv/bin/maturin develop --release
.venv/bin/pytest -v

# 3. Benchmark throughput
.venv/bin/python scripts/bench_env.py
```

### Minimal JAX Rollout Example

```python
import jax.numpy as jnp
import numpy as np
from cinco_paus.jax_env import BufferedVecEnv

env = BufferedVecEnv(num_envs=1024, seed=0, obs_mode="belief")
batch = env.reset(seed=0)

for _ in range(100):
    # Feed contiguous arrays straight to JAX (zero per-step allocations)
    board, wands, glob, mask = map(jnp.asarray, (batch.board, batch.wands, batch.globals, batch.action_mask))
    actions = np.asarray(jnp.argmax(mask, axis=-1), dtype=np.int32)
    batch = env.step(actions)
```
