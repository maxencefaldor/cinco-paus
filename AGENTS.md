# `AGENTS.md` — Engineering Standards & Project Conventions

This repository (`cinco-paus`) builds a 100% faithful, blazingly fast Rust + PyO3 simulator, oracle test harness, and JAX-ready RL environment for Michael Brough's ***Cinco Paus*** (v1.10 / `1.91`).

## 1. Core Engineering Philosophy

- **Simplicity above all.** Minimize the total number of symbols (types, traits, functions, modules, macros) across the codebase. Every abstraction must pay for itself many times over.
- **Professional, idiomatic, modern.** Use industry-standard idioms and the latest stable versions of every tool and dependency (Rust Edition 2024, latest stable `rustc`, `uv`, latest compatible Python/PyO3/Rayon/JAX).
- **Crystal clear, clean, neat, lean, elegant.** Code should read like executable pseudocode—obvious at a glance, zero visual clutter, zero cleverness for its own sake.
- **Zero tolerance for technical debt.** Never ship hacks, duct tape, or "fix later" shortcuts. Invest upfront in clean, robust, futureproof designs.
- **Uniform, consistent, symmetric naming.** Mirror structure across modules, types, methods, and fields (e.g., identical coordinate order, identical directional enums, symmetric encode/decode names, uniform `snake_case` / `PascalCase`).
- **Strict one-name-per-concept glossary.** Every game concept has **exactly one** canonical English name grounded in Michael Brough's official Portuguese prose—never use synonyms (no mixing "ability/power/spell", "monster/creature", "level/floor/room", "turn/step", or "relic/artifact"):

| Official Portuguese | Canonical Name | Meaning |
|---|---|---|
| `jogo` | **`Game`** | Single 5-zone run (chain of up to 50 games = **`Streak`**) |
| `zona` | **`Zone`** | Single 5×5 room (`Zone 1..=5`, plus `SecretZone`) |
| `Bruxo` | **`Wizard`** | The player actor (`kind = -1`, max health `5`) |
| `animal` | **`Animal`** | One of the 5 non-player archetypes (`Shrimp`, `Ghost`, `Lizard`, `Frog`, `Rooster`) with alignment `friendly: bool` (friend vs foe) |
| `amigo` / `inimigo` | **`Friend`** / **`Foe`** | Alignment of an `Animal` (`friendly = true` vs `friendly = false`; the engine models `Animal`s generically rather than a distinct hostile entity type) |
| `varinha` | **`Wand`** | One of the 5 active wands (`0..=4`) plus optional 6th wand (`5`, *Varinha Pessoal*) |
| `efeito` | **`Effect`** | One of the 50 wand effects (`0..=49`) occupying the 5 slots of a `Wand` |
| `carga` | **`Charge`** | Remaining uses of a `Wand` |
| `raio` | **`Beam`** | Trajectory cast by firing a `Wand` in a `Dir` |
| `parede` / `obstrução` | **`Wall`** / **`Lock`** | Tile-edge barrier (`1` = `Wall`, `2` = purple `Lock` opened by `Key`) |
| `porta` | **`Door`** | Outer-wall portal (`Entrance`, `Exit`, `SecretDoor`) |
| `espinhos` | **`Thorns`** | Floor hazard created by `Effect` #33 (*Os Espinhos*) |
| *(floor object `0..=4`)* | **`Item`** | Floor pickup (`Key`, `Gem`, `Potion`, `Book`, `Chest`) |
| `tesouro` | **`Treasure`** | The official treasure subset of `Item` (exact scope oracle-verified via *Coleção*) |
| `artefato` | **`Artifact`** | One of the 10 run-spanning artifacts (`0..=9`) |
| `saúde` | **`Health`** (`hp`) | Hit points of the `Wizard` or an `Animal` |
| `ação` | **`Action`** | One player input (`Move(Dir)`, `Cast { wand, dir }`, etc.) |
| `pontos` | **`Score`** | Points accumulated in the current `Game` |

- **Best-in-class abstractions.** Separate core deterministic simulation (`cinco-core`), oracle codec/traces (`cinco-oracle`), and batched Python/JAX bindings (`cinco-py`) with crisp, minimal boundaries. Every oracle run is logged as a permanent `(before, actions, after)` `Trace` existence proof in `spec/traces/`.

## 2. Game Fidelity & Epistemic Rules

- **Canonical target version:** *Cinco Paus* iOS/Apple Silicon App Store **v1.10** (`CFBundleShortVersionString = "1.91"`, released `2022-01-02`).
- **100% faithful replication:** Match Michael Brough's exact rules, trigger order, edge cases, level generation (walls + `Animal`/`Item` placement), wand ability sampling, and PRNG bit-for-bit so the same seed produces the exact same run. Never invent or guess mechanics.
- **Minimal theory, never a bag of rules:** Always seek the cleanest, smallest generative theory that IS the official game's actual logic—never accumulate ad-hoc special cases or patched-over exceptions.
- **Zero unverified third-party guesses:** Blogposts and community guides may be used only to generate hypotheses. Every rule in `spec/SPEC.md` and `crates/cinco-core` must be backed by official in-game text or a passing differential oracle case (`[VERIFIED: oracle #NNN]`).
- **Scope discipline:**
  1. Single 5-zone game (*jogo*)—all 5 `Animal`s, map/wand generation, all wand abilities, synergies, and exact PRNG—must be 100% airtight first.
  2. Reserve clean, lazy, first-class hooks for the 10 Artifacts / Gems / Keys / Secret Room / 50-game meta-run in `GameState` from day 1 so Milestone 2 slots in with zero refactoring.
- **Sanctioned oracle only:** Never decrypt, patch, or tamper with `CincoPaus.app` or bypass macOS/App Store protections. Treat `CincoPaus.app` purely as a black-box oracle via `.monkeystate` serialization and native UI steps. Always preserve a backup of the user's save file.

## 3. Performance & RL Architecture Rules

- **Zero heap allocations per step** in `cinco-core`. Keep `GameState` fixed-size, compact (`Copy`), and cache-friendly.
- **Zero-cost tracing:** Use static dispatch (`trait Trace` with `NoopTrace` vs. `FullTrace`) so RL stepping pays zero overhead while debugging/human study gets exact step-by-step pseudocode traces.
- **CPU Rust → JAX pipeline:** Batch-step environments across CPU threads (`rayon`) writing directly into pre-allocated contiguous NumPy arrays (`uint8` / `int32` / `float32`) with strict legal-action masks—portable across Apple Silicon (`aarch64-apple-darwin`) and Linux compute nodes (`x86_64-unknown-linux-gnu`).
- **Observation modes:** Support Omniscient, Realistic POMDP, and Belief-Augmented POMDP views from the same core state.

## 4. Repository Hygiene

- **Never commit copyrighted game assets** (images, audio, binaries) from `CincoPaus.app`. Commit only clean-room specs, tables, code, and test fixtures.
- **Official prose + best English translation:** Store all verbatim official Portuguese game prose (`name_pt`, `text_pt`) alongside refined, accurate English translations (`name_en`, `text_en`) in `spec/tables/` so our tables double as both exact specs and a definitive human reference.
- **Never commit personal metadata** (e.g., Apple ID / Game Center plist keys) in oracle fixtures—store only clean `.monkeystate` strings and structured diffs.
- **Keep `AGENTS.md` living:** Whenever we agree on a new naming rule, invariant, or workflow convention, record it here immediately.
