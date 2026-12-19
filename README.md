# `cinco-paus`

Bit-for-bit faithful, zero-allocation Rust and PyO3 simulator, differential oracle suite, Bayesian deduction solver, turn inspector, documentation site, and JAX-ready reinforcement learning environment for Michael Brough's ***Cinco Paus*** (official v1.10 / `1.91`).

## Highlights

- **100.000% Bit-for-Bit Oracle Fidelity (`1,931 / 1,931` Live Parity):** Verified against live `CincoPaus.app` v1.10 across permanent `(before, actions, after)` existence proofs in [`spec/traces/`](spec/traces/) — matching every `Wall`, `Lock`, actor, `Health`, status, bloodstain, `Item`, `Wand` slot, active `Artifact`, `Artifact` upgrade, `Streak` `Animal` upgrade, modal transition, and exact 32-bit Monkey X LCG `Seed`:
  - `wand_sampling.jsonl`: **1,256 / 1,256** (`HardBan`, non-short-circuiting `SoftBan` 1/3 rolls, terminal-slot `Golden` and `Additional` rules)
  - `levelgen.jsonl`: **60 / 60** across all 5 `Zone`s and all 4 entrance directions
  - `turn_basics.jsonl`, `beam.jsonl`, `animal_ai.jsonl`, `effects.jsonl`: **356 / 356** (all 49 single-`Game` `Effect`s, `Beam` priority `42 > 40 > 41`, v1.10 `43` Short Beam, blocked-by-ally AI with retry, friendly `Ghost`s, `TimeWarp` collisions, `Blood`, `Earthquake`)
  - `milestone2.jsonl`, `m2_oracle_batch.jsonl`, `fan_quirks.jsonl`: **135 / 135** (all **10 `Artifact`s**, all **20 `Streak` `Animal` upgrades**, `SecretZone` generation, 3-stage 5-`Gem` modals with RGB contrast loop, 10-`Treasure` cap, `Savings` cap `6`, delayed `Golden` on `Thorns`/`Toxic`, `animais` vs. `inimigos` split, Zone 5 Victory carryover, and every verified v1.10 combat/beam edge case)
  - `artifact_upgrades.jsonl`: **120 / 120** — all 10 `Artifact`s and all `80 / 80` official v1.10 `Artifact` upgrades (`0..=79`) verified bit-for-bit (including `6 + owned_slot` sentinels, `Scarecrow` melee/wand priority with 3×3 Moore `Explosão`, `Mushrooms +53` cap overshoot `7 → 12` and `+54` `Wizard` bridging, `TrashRod +77` double-recycle, `LongHand +9` full-heal and `+10` full-wand reveal, `Haruspex +2/+3`, `A Energia`, `A Saída`, and `auto_unlock_if_treasure_gone`)
  - `full_game_replay.jsonl`: **4 / 4** active continuous multi-Zone checkpoints passing (`26` consecutive un-synced turns across Zones `1 → 2 → 3 → 4` and Zone `5 → Victory`, proving silent-`Wrap`, multi-wave `BFS #2`, and `TeleportOther` re-append)
- **Canonical Game Ontology:** Built on Michael Brough's exact one-name-per-concept vocabulary (`Game`, `Zone`, `Wizard`, `Animal`, `Friend`/`Foe`, `Wand`, `Effect`, `Charge`, `Beam`, `Wall`/`Lock`, `Door`, `Item`, `Treasure`, `Artifact`, `Health`, `Action`, `Score`, `Streak` — see [`AGENTS.md`](AGENTS.md)), backed by exhaustive Rust unit tests, solver tests, Python/JAX/inspector tests, and randomized rollout invariants.
- **Formal Quantitative Theorems ([`docs/THEOREMS.md`](docs/THEOREMS.md), [`scripts/verify_theorems.py`](scripts/verify_theorems.py)):** Reproducible quantitative results computed directly from the compiled v1.10 simulator:
  - **Effect Sampling and `Golden (39)` Terminal-Slot Law:** `HARDBAN` (207 edges) includes a complete $K_6$ treasure-economy clique (`{18, 24, 36, 37, 38, 39}`), `ShrimpCocktail (5)` is **3.34×** more likely in `slot 0` than `slot 4`, and `Forget`-rolling `Golden (39)` is possible **iff** `slots[4] ∈ GOLDEN_UNLOCK` (**31.11%** of `Wand`s; strictly **0.00%** on the other 68.89%).
  - **Optimal Shannon EIG Scouting:** Safe-range `Animal` blind-fire (**13.49–14.40 bits**, `-0.092` health delta) Pareto-dominates every empty lane; East L-corners (**10.61–10.78 bits**) strictly beat East 3-wall U-niches (**9.31–9.51 bits**) by `> 1.1` bits because U-niches disable `Reflection`, `Build`, and `Thorns`.
  - **Blind-Fire vs. Melee Crossover and Bipartite Parity:** Exact crossover at **3 health** (`N = 50,000` casts per species) — melee Shrimps, Ghosts, and Lizards (`-0.71` to `-0.17` health blind-fire) and blind-fire Frogs and Roosters (`+0.07` to `+0.42` health). On unfavorable even $(x+y)\bmod 2$ parity (**46.49%** of Lizard/Frog spawns), burning 1 dud `Charge` at distance 2 saves **1.00 health** in **1,258 / 1,258 (100.00%)** 1-on-1 duels.
  - **10-`Treasure` Cap and `extra_deck` Bag Variance:** Shuffled 5-bag `extra_deck` cuts 5-draw score variance by **5× (80%)**, deterministic `Chest` `Duplicate` (**+5.00 pts/cap-slot**) beats random drops (`2.00–2.25` pts) by **2.22×–2.50×** (with `Mushrooms +53` uniquely able to overshoot the cap up to `9 → 14`), and **25** community-guide misconceptions are corrected with **80** exact live trace IDs.
- **Complete Verbatim Bilingual Tables ([`spec/tables/`](spec/tables/)):** All **50** `Wand` `Effect`s, **5** `Animal`s, **5** `Item`s, **10** `Artifact`s, **80** `Artifact` Upgrades, and **20** `Streak` `Animal` Upgrades captured verbatim in official Portuguese alongside English translations.
- **CPU Vectorization (Apple Silicon M-series, `num_environments = 2048`):**
  - `realistic` (strict POMDP): **3.13M steps/sec** raw Rust+Rayon (**2.69M steps/sec** end-to-end Python+NumPy)
  - `omniscient` (oracle critic): **2.93M steps/sec** raw Rust+Rayon (**2.68M steps/sec** end-to-end Python+NumPy)
  - `belief` (exact Bayesian POMDP): **2.16M steps/sec** raw Rust+Rayon (**1.96M steps/sec** end-to-end Python+NumPy)
- **Unified Observation Modes:** `omniscient`, `realistic`, and `belief` emit identical shapes (`board: [N, 5, 5, 31]`, `wands: [N, 5, 5, 51]`, `globals: [N, 29]`, `action_mask: [N, 24]`), enabling drop-in asymmetric actor-critic training in JAX (`environment.observe("omniscient")`).
- **Turn Inspector and Save Analysis:** Sound negative-evidence deduction, step-by-step turn narration, counterfactual action ranking by Shannon information gain (bits), belief-aware determinized search (`Environment.solve_action(...)`), and direct `.monkeystate` inspection via `Environment.from_monkeystate(...)`.

## Workspace

- `crates/cinco-core/` — Pure, `Copy`, zero-allocation Rust v1.10 simulation (`rng`, `types`, `effect`, `zone`, `beam`, `ai`, `artifact`, `state`, `step`, `belief`, `observation`, `solver`) with unit tests (`tests/exhaustive_mechanics.rs`, `tests/solver_tests.rs`). `#![forbid(unsafe_code)]`.
- `crates/cinco-oracle/` — Lossless `.monkeystate` codec, `save_to_game_state` converter, and bit-for-bit differential parity tests (`full_step_parity.rs`, `zone_generation_parity.rs`, `wand_sampling_parity.rs`) against `spec/traces/*.jsonl`.
- `crates/cinco-python/` — PyO3, `numpy`, and Rayon GIL-free parallel Python bindings (`VectorizedEnvironment`, `Environment`).
- `python/cinco_paus/` — Python package (`__init__.py`), zero-allocation `BufferedVectorizedEnvironment` wrapper for JAX (`jax_environment.py`), and turn tracer, Wand belief inspector, and `.monkeystate` save inspector (`inspector.py`).
- `tests/` — Python test suites for vectorized JAX stepping (`test_jax_environment.py`), turn/save inspection (`test_inspector.py`), and the determinized solver (`test_solver.py`).
- `spec/` — Complete v1.10 formal specification ([`SPEC.md`](spec/SPEC.md)), official verbatim Portuguese prose and English translations (`tables/*.toml`), and permanent live oracle traces (`traces/*.jsonl`).
- `docs/` — Complete bilingual quick-reference ([`REFERENCE.md`](docs/REFERENCE.md)) and formal quantitative theorems ([`THEOREMS.md`](docs/THEOREMS.md)).
- `web/` — Local *Cinco Paus* v1.10 documentation site built with Astro Starlight, React, TypeScript, and KaTeX, styled with extracted official sprites and Zone themes.
- `scripts/` — Reproducible theorem verification (`verify_theorems.py`), throughput benchmarks (`benchmark_environment.py`), official asset extraction (`extract_game_assets.py`), differential fuzzers (`differential_fuzzer.py`, `fuzz_streak.py`, `fuzzer_cases_*.py`), and black-box oracle harness (`oracle.py`, `oracle_driver.swift`).
- `AGENTS.md` — Engineering philosophy, naming conventions, documentation style, and strict canonical one-name-per-concept glossary.

## Quickstart

```bash
# 1. Run full Rust verification suite
cargo test --release
cargo clippy --all-targets -- -D warnings

# 2. Build Python extension and run Python tests
uv venv && uv pip install maturin numpy jax pytest
.venv/bin/maturin develop --release
.venv/bin/pytest -v

# 3. Reproduce all quantitative theorems in docs/THEOREMS.md
.venv/bin/python scripts/verify_theorems.py

# 4. Benchmark vectorized throughput
.venv/bin/python scripts/benchmark_environment.py

# 5. Run the turn tracer and Wand belief inspector CLI
.venv/bin/python -m cinco_paus.inspector --seed 7 --steps 4

# 6. Launch the local Astro Starlight documentation site
.venv/bin/python scripts/extract_game_assets.py   # extracts official sprites from /Applications/CincoPaus.app (gitignored)
cd web && pnpm install && pnpm dev                # opens http://127.0.0.1:5173
```

### JAX Rollout

```python
import jax.numpy as jnp
import numpy as np
from cinco_paus.jax_environment import BufferedVectorizedEnvironment

environment = BufferedVectorizedEnvironment(
    num_environments=1024,
    seed=0,
    observation_mode="belief",
)
batch = environment.reset(seed=0)

for _ in range(100):
    # Feed contiguous arrays straight to JAX with zero per-step allocations
    board, wands, globals_array, action_mask = map(
        jnp.asarray,
        (batch.board, batch.wands, batch.globals, batch.action_mask),
    )
    actions = np.asarray(jnp.argmax(action_mask, axis=-1), dtype=np.int32)
    batch = environment.step(actions)
```

### Turn Inspector

```python
from cinco_paus import Environment
from cinco_paus.inspector import describe_wand, explain_turn, inspect_save, rank_actions

environment = Environment(seed=7, observation_mode="belief")
best = rank_actions(environment)[0]
print(explain_turn(environment, best.action).render())
print(describe_wand(environment, 0, top_k=5))

# Or inspect any live Cinco Paus .monkeystate save directly:
# print(inspect_save(raw_monkeystate))
```
