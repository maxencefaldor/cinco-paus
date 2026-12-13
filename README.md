# `cinco-paus` — Exact Specification, Oracle Harness, and High-Throughput RL Environment

A 100% faithful, blazingly fast Rust + PyO3 simulator and Reinforcement Learning environment for Michael Brough's ***Cinco Paus***, designed for:

1. **Exact mechanical & RNG fidelity** — every rule, trigger order, edge case, and RNG draw verified against the official binary as a black-box oracle (zero unverified third-party blogpost guesses).
2. **Executable pseudocode & human mastery** — zero-cost generic tracing (`NoopTrace` for RL vs. `FullTrace` for human-readable turn-by-turn resolution logs and Bayesian wand-deduction tooling).
3. **Maximum RL throughput** — zero-allocation Rust core (`cinco-core`) stepped across CPU threads via `rayon` and exposed through `PyO3` (`cinco-py`) into pre-allocated contiguous NumPy buffers for **JAX** training (locally on Apple Silicon and at scale on Linux compute nodes).

## Canonical Target Version

| Field | Value |
|---|---|
| Game | *Cinco Paus* (Michael Brough) |
| Bundle ID | `com.mightyvision.cinco` (App Store ID `1249999336`) |
| App Store Version | **v1.10** (released `2022-01-02T20:57:57Z`) |
| Internal `CFBundleShortVersionString` | `1.91` (`softwareVersionExternalIdentifier = 846291948`) |
| Engine | Monkey X / Cerberus X (`mojo`) compiled to native ARM64 |
| Local Oracle Path | `/Applications/CincoPaus.app` |

## Scope Roadmap

- **Phase 1A (Current):** Save-state format inspection & automated Oracle test harness against `CincoPaus.app`.
- **Phase 1B:** Complete formal specification (`spec/SPEC.md`) + verified tables for all 5 enemies, all wand abilities, generation rules, turn/beam/trigger pipeline, and PRNG — with lazy hooks reserved for the 10 Artifacts / Gems / Keys / Secret Room.
- **Phase 2:** `crates/cinco-core` deterministic zero-allocation Rust simulator + `FullTrace` pseudocode debugger.
- **Phase 3:** `crates/cinco-oracle` save-state codec & differential regression suite against `CincoPaus.app`.
- **Phase 4:** `crates/cinco-py` PyO3 + Rayon batched RL engine (Omniscient, Realistic POMDP, and Belief-Augmented POMDP modes) feeding JAX.
- **Phase 5:** Complete 10-Artifact / 50-game meta-run parity + human-improvement sandbox & Bayesian deduction tools.

## Directory Layout

```text
cinco-paus/
├── spec/
│   ├── ASSET_INVENTORY.md   # Verified official manifest scraped from CincoPaus.app/data/
│   ├── SPEC.md              # Canonical formal pseudocode (every rule provenance-tagged)
│   ├── ORACLE_PLAN.md       # Save-state oracle & macOS GUI automation protocol
│   ├── tables/              # Structured verified tables (abilities, enemies, artifacts)
│   └── oracle_cases/        # Ground-truth (pre-state, action, post-state) fixtures
├── crates/                  # Rust workspace (cinco-core, cinco-oracle, cinco-py)
└── python/                  # JAX-ready Python wrappers & analysis scripts
```
