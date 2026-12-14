# `cinco-paus`

A **100% bit-for-bit faithful**, zero-allocation **Rust + PyO3** simulator, differential oracle suite, Bayesian deduction solver, mathematical mastery atlas, human-mastery pseudocode tracer, and JAX-ready RL environment for Michael Brough's ***Cinco Paus*** (official v1.10 / `1.91`).

## Highlights

- **100.000% Bit-for-Bit Oracle Fidelity (`1,931 / 1,931` Live Parity):** Verified against live `CincoPaus.app` v1.10 across permanent `(before, actions, after)` existence proofs in [`spec/traces/`](spec/traces/) — matching every `Wall`, `Lock`, actor, `Health`, status, bloodstain, `Item`, `Wand` slot, active `Artifact`, `Artifact` upgrade, `Streak` `Animal` upgrade, modal transition, and exact 32-bit Monkey X LCG `Seed`:
  - `wand_sampling.jsonl`: **1,256 / 1,256** (`HardBan`, non-short-circuiting `SoftBan` 1/3 rolls, terminal-slot `Golden` & `Additional` rules)
  - `levelgen.jsonl`: **60 / 60** across all 5 `Zone`s and all 4 entrance directions
  - `turn_basics.jsonl` + `beam.jsonl` + `animal_ai.jsonl` + `effects.jsonl`: **356 / 356** (all 49 single-`Game` `Effect`s, `Beam` priority `42 > 40 > 41`, v1.10 `43` Short Beam, blocked-by-ally AI + retry, friendly `Ghost`s, `TimeWarp` collisions, `Blood`, `Earthquake`)
  - `milestone2.jsonl` + `m2_oracle_batch.jsonl` + `fan_quirks.jsonl`: **135 / 135** (all **10 `Artifact`s**, all **20 `Streak` `Animal` upgrades**, `SecretZone` generation, 3-stage 5-`Gem` modals & RGB contrast loop, 10-`Treasure` cap, `Savings` cap `6`, delayed `Golden` on `Thorns`/`Toxic`, `animais` vs. `inimigos` split, Zone 5 Victory carryover, and every verified v1.10 combat/beam edge case)
  - `artifact_upgrades.jsonl`: **120 / 120** — **ALL 10 `Artifact`s and ALL `80 / 80` official v1.10 `Artifact` upgrades (`0..=79`) 100.000% bit-for-bit verified** (including `6 + owned_slot` sentinels, `Scarecrow` melee/wand priority & 3×3 Moore `Explosão`, `Mushrooms +53` cap overshoot `7 → 12` & `+54` `Wizard` bridging, `TrashRod +77` double-recycle, `LongHand +9` full-heal & `+10` full-wand reveal, `Haruspex +2/+3`, `A Energia`, `A Saída`, and `auto_unlock_if_treasure_gone`)
  - `full_game_replay.jsonl`: **4 / 4** active continuous multi-Zone checkpoints passing (`26` consecutive un-synced turns across Zones `1 → 2 → 3 → 4` + Zone `5 → Victory`, proving silent-`Wrap`, multi-wave `BFS #2`, and `TeleportOther` re-append; 1 remaining Zone-4 multi-turn `Lock`/AI trace tracked explicitly via `#[ignore]` pending per-turn checkpoints)
- **Strict Pure Ontology & Exhaustive Unit Tests:** Built on Michael Brough's exact one-name-per-concept vocabulary (`Game`, `Zone`, `Wizard`, `Animal`, `Friend`/`Foe`, `Wand`, `Effect`, `Charge`, `Beam`, `Wall`/`Lock`, `Door`, `Item`, `Treasure`, `Artifact`, `Health`, `Action`, `Score`, `Streak` — see [`AGENTS.md`](AGENTS.md)), backed by **`81` exhaustive unit tests** (`81` in `crates/cinco-core/tests/exhaustive_mechanics.rs` + core/oracle/Python suites = `89` Rust tests and `10` Python/JAX/mastery tests, `0` warnings) and 5,000+ randomized rollout invariants.
- **Formal Mathematical Theorems & Mastery Atlas ([`docs/THEOREMS.md`](docs/THEOREMS.md), [`scripts/analyze_theorems.py`](scripts/analyze_theorems.py)):** Reproducible quantitative theorems derived directly from the compiled v1.10 simulator:
  - **Effect Sampling & `Golden (39)` Terminal-Slot Law:** `HARDBAN` (207 edges) includes a complete $K_6$ treasure-economy clique (`{18, 24, 36, 37, 38, 39}`), `ShrimpCocktail (5)` is **3.34×** more likely in `slot 0` than `slot 4`, and `Forget`-rolling `Golden (39)` is possible **iff** `slots[4] ∈ GOLDEN_UNLOCK` (**31.11%** of `Wand`s; strictly **0.00%** on the other 68.89%).
  - **Optimal Shannon EIG Scouting & Refutation of the East 3-Wall Niche Heuristic:** Safe-range `Animal` blind-fire (**13.49–14.40 bits**, `-0.092` HP delta) Pareto-dominates every empty lane; East L-corners (**10.61–10.78 bits**) strictly beat East 3-wall U-niches (**9.31–9.51 bits**) by `> 1.1` bits because U-niches kill `Reflection`, `Build`, and `Thorns`.
  - **Blind-Fire vs. Melee 3-HP Crossover & Bipartite Parity Conservation:** Exact crossover at **3 HP** (`N = 50,000` casts/species) — always melee Shrimps/Ghosts/Lizards (`-0.71` to `-0.17` HP blind-fire) and blind-fire Frogs/Roosters (`+0.07` to `+0.42` HP). On unfavorable even $(x+y)\bmod 2$ parity (**46.49%** of Lizard/Frog spawns), burning 1 dud `Charge` at distance 2 saves **1.00 HP** in **1,258 / 1,258 (100.00%)** 1-on-1 duels.
  - **10-`Treasure` Cap, `5×` Bag Variance Reduction & 25 v1.10 Myth Corrections:** Shuffled 5-bag `extra_deck` cuts 5-draw score variance by **5× (80%)**, deterministic `Chest` `Duplicate` (**+5.00 pts/cap-slot**) beats random drops (`2.00–2.25` pts) by **2.22×–2.50×** (with `Mushrooms +53` uniquely able to overshoot the cap up to `9 → 14`!), and **25** community-guide misconceptions are refuted with **80** exact live trace IDs.
- **Complete Verbatim Bilingual Reference Tables ([`spec/tables/`](spec/tables/)):** All **50** `Wand` `Effect`s, **5** `Animal`s, **5** `Item`s, **10** `Artifact`s, **80** `Artifact` Upgrades, and **20** `Streak` `Animal` Upgrades captured verbatim in official Portuguese alongside accurate English translations.
- **Blazingly Fast CPU Vectorization (Apple Silicon M-series, `num_envs = 2048`):**
  - `realistic` (strict POMDP): **3.13M steps/sec** raw Rust+Rayon (**2.69M steps/sec** e2e Python+NumPy)
  - `omniscient` (oracle critic): **2.93M steps/sec** raw Rust+Rayon (**2.68M steps/sec** e2e Python+NumPy)
  - `belief` (exact Bayesian POMDP): **2.16M steps/sec** raw Rust+Rayon (**1.96M steps/sec** e2e Python+NumPy)
- **Three Unified Observation Modes:** `omniscient`, `realistic`, and `belief` emit identical shapes (`board: [N, 5, 5, 31]`, `wands: [N, 5, 5, 51]`, `globals: [N, 29]`, `action_mask: [N, 24]`), enabling drop-in asymmetric actor-critic training in JAX (`env.observe("omniscient")`).
- **Human-Mastery Tracer, Bayesian `Wand` Solver & Live `.monkeystate` Analyzer:** Sound negative-evidence deduction, executable pseudocode turn narration, counterfactual probe ranking by Shannon EIG (bits), and direct `.monkeystate` inspection via `SingleEnv.from_monkeystate(...)`.

## Workspace Layout

- `crates/cinco-core/` — Pure, `Copy`, zero-allocation Rust v1.10 simulation (`rng`, `types`, `effect`, `zone`, `beam`, `ai`, `artifact`, `state`, `step`, `belief`, `obs`) + `81` exhaustive unit tests (`tests/exhaustive_mechanics.rs`). `#![forbid(unsafe_code)]`.
- `crates/cinco-oracle/` — Lossless `.monkeystate` codec, `save_to_game_state` converter, and bit-for-bit differential parity test suite against `spec/traces/*.jsonl`.
- `crates/cinco-py/` — PyO3 + `numpy` + Rayon GIL-free parallel Python bindings (`VecEnv`, `SingleEnv`).
- `python/cinco_paus/` — Python package, zero-allocation `BufferedVecEnv` wrapper for JAX (`jax_env.py`), and human-mastery tracer & Bayesian solver (`mastery.py`).
- `spec/` — Complete v1.10 formal specification ([`SPEC.md`](spec/SPEC.md)), official verbatim Portuguese prose + English translations (`tables/*.toml`), and permanent live oracle traces (`traces/*.jsonl`).
- `docs/` — Complete bilingual quick-reference ([`REFERENCE.md`](docs/REFERENCE.md)) and formal quantitative mastery atlas ([`THEOREMS.md`](docs/THEOREMS.md)).
- `web/` — Local *Cinco Paus* v1.10 Expert Wiki & Documentation Website (Vite + React + TypeScript + KaTeX + 5 interactive mastery widgets, styled with official extracted game sprites & Zone themes).
- `scripts/` — Reproducible theorem computation (`analyze_theorems.py`), wiki asset/data builders (`extract_wiki_assets.py`, `build_wiki_data.py`), throughput benchmarks (`bench_env.py`), and black-box oracle harness (`oracle.py`, `oracle_driver.swift`).
- `AGENTS.md` — Engineering philosophy and strict canonical one-name-per-concept glossary.

## Quickstart

```bash
# 1. Run full Rust verification suite (1,931/1,931 oracle traces + 81 exhaustive mechanics tests + 5,000-game stress test)
cargo test --release
cargo clippy --all-targets -- -D warnings

# 2. Build Python extension & run Python/JAX + mastery tests
uv venv && uv pip install maturin numpy jax pytest
.venv/bin/maturin develop --release
.venv/bin/pytest -v

# 3. Reproduce all quantitative theorems in docs/THEOREMS.md
.venv/bin/python scripts/analyze_theorems.py

# 4. Benchmark vectorized throughput
.venv/bin/python scripts/bench_env.py

# 5. Run the human-mastery pseudocode tracer & Bayesian Wand solver CLI
.venv/bin/python -m cinco_paus.mastery --seed 7 --steps 4

# 6. Launch the personal Cinco Paus v1.10 Expert Wiki & Interactive Mastery Website locally
.venv/bin/python scripts/extract_wiki_assets.py   # extracts official sprites from /Applications/CincoPaus.app (gitignored)
cd web && pnpm install && pnpm dev                # opens http://localhost:5173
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
