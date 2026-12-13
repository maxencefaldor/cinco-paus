# `cinco-paus`

A **100% bit-for-bit faithful**, zero-allocation **Rust + PyO3** simulator, differential oracle suite, Bayesian deduction solver, human-mastery pseudocode tracer, and JAX-ready RL environment for Michael Brough's ***Cinco Paus*** (official v1.10 / `1.91`).

## Highlights

- **100.000% Bit-for-Bit Oracle Fidelity:** Verified against live `CincoPaus.app` v1.10 across **1,698 permanent `(before, actions, after)` traces** in `spec/traces/` — matching every wall, lock, actor, HP, status effect, bloodstain, item, wand slot, active `Artifact`, `Streak` Animal upgrade, and exact 32-bit Monkey X LCG `Seed`:
  - `wand_sampling.jsonl`: **1,256 / 1,256** (`HardBan`, `SoftBan` 1/3 rolls, `Golden` & `Additional` rules)
  - `levelgen.jsonl`: **60 / 60** across all 5 `Zone`s
  - `turn_basics.jsonl` + `beam.jsonl` + `animal_ai.jsonl` + `effects.jsonl`: **356 / 356** (all 49 single-`Game` `Effect`s, `Beam` priority `42 > 40 > 41`, v1.10 `43` Short Beam, blocked-by-ally AI + retry, friendly Ghosts, `TimeWarp` collisions, `Blood`, `Earthquake`)
  - `milestone2.jsonl`: **26 / 26** (all **10 `Artifact`s**, key upgrades including v1.10 `Mushrooms: Tesouro de Um` double treasure, `EscapeCloak` passive & upgrades, `Scarecrow` fake Wizard melee, `Trocar`, `TrashRod`, `PersonalWand`, `Effect 25` *Esgotar* / Drain, and `Streak` Animal Wands & Traits)
- **Complete Verbatim Bilingual Reference Tables (`spec/tables/`):** All **50** `Wand` `Effect`s, **5** `Animal`s, **5** `Item`s, **10** `Artifact`s, **80** `Artifact` Upgrades, and **20** `Streak` `Animal` Upgrades captured verbatim in official Portuguese alongside faithful English translations.
- **Blazingly Fast CPU Vectorization (Apple Silicon M-series, `num_envs = 2048`):**
  - `realistic` (strict POMDP): **3.13M steps/sec** raw Rust+Rayon (**2.69M steps/sec** e2e Python+NumPy)
  - `omniscient` (oracle critic): **2.93M steps/sec** raw Rust+Rayon (**2.68M steps/sec** e2e Python+NumPy)
  - `belief` (exact Bayesian POMDP): **2.16M steps/sec** raw Rust+Rayon (**1.96M steps/sec** e2e Python+NumPy)
- **Three Unified Observation Modes:** `omniscient`, `realistic`, and `belief` emit identical shapes (`board: [N, 5, 5, 31]`, `wands: [N, 5, 5, 51]`, `globals: [N, 29]`, `action_mask: [N, 24]`), enabling drop-in asymmetric actor-critic training in JAX (`env.observe("omniscient")`).
- **Human-Mastery Tracer, Bayesian `Wand` Solver & Live `.monkeystate` Analyzer:** Sound negative-evidence deduction (verified across 3,000+ full games with zero false eliminations), executable pseudocode turn narration, counterfactual probe ranking by Shannon information gain (bits), and direct `.monkeystate` loading via `SingleEnv.from_monkeystate(...)`.

## Workspace Layout

- `crates/cinco-core/` — Pure, `Copy`, zero-allocation Rust simulation (`rng`, `effect`, `zone`, `beam`, `ai`, `artifact`, `state`, `step`, `belief`, `obs`). `#![forbid(unsafe_code)]`.
- `crates/cinco-oracle/` — Lossless `.monkeystate` codec, `save_to_game_state` converter, and differential parity test suite against `spec/traces/*.jsonl`.
- `crates/cinco-py/` — PyO3 + `numpy` + Rayon GIL-free parallel Python bindings (`VecEnv`, `SingleEnv`).
- `python/cinco_paus/` — Python package, zero-allocation `BufferedVecEnv` wrapper for JAX (`jax_env.py`), and human-mastery tracer & Bayesian solver (`mastery.py`).
- `spec/` — Complete verified specification (`SPEC.md`), official verbatim Portuguese prose + English translations (`tables/*.toml`), and permanent oracle traces (`traces/*.jsonl`).
- `AGENTS.md` — Engineering philosophy and strict canonical one-name-per-concept glossary.

## Quickstart

```bash
# 1. Run full Rust verification suite (1,698 oracle traces + 8,000 stress/soundness games)
cargo test --release
cargo clippy --all-targets -- -D warnings

# 2. Build Python extension & run Python/JAX + mastery tests
uv venv && uv pip install maturin numpy jax pytest
.venv/bin/maturin develop --release
.venv/bin/pytest -v

# 3. Benchmark throughput
.venv/bin/python scripts/bench_env.py

# 4. Run the human-mastery pseudocode tracer & Bayesian Wand solver CLI
.venv/bin/python -m cinco_paus.mastery --seed 7 --steps 4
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

### Human-Mastery & Live `.monkeystate` Analysis

```python
from cinco_paus import SingleEnv
from cinco_paus.mastery import describe_wand, explain_turn, inspect_save, rank_probe_actions

env = SingleEnv(seed=7, obs_mode="belief")
best = rank_probe_actions(env)[0]
print(explain_turn(env, best.action).render())
print(describe_wand(env, 0, top_k=5))

# Or inspect any live Cinco Paus .monkeystate save directly:
# print(inspect_save(raw_monkeystate_str))
```
