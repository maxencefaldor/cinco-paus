# *Cinco Paus* v1.10 (`1.91`) — Formal Game Specification

> **Epistemic Discipline Rule:** Nothing enters `crates/cinco-core` as "final" unless tagged `[VERIFIED: oracle #ID]` or `[VERIFIED: official]`. Any rule from memory or third-party guides must be explicitly tagged `[HYPOTHESIS]` or `[OPEN]` until confirmed against `CincoPaus.app` v1.10.

## Status Tags

- `[VERIFIED: official]` — Confirmed directly from `CincoPaus.app` assets, official release notes, or live in-game help text.
- `[VERIFIED: oracle #NNN]` — Confirmed by a reproducible differential experiment recorded in `spec/oracle_cases/`.
- `[HYPOTHESIS]` — Candidate behavior awaiting oracle test.
- `[OPEN]` — Unknown; requires oracle experiment or save-state inspection.

---

## 1. Core State Model

### 1.1 High-Level Structure
- **Board:** 5×5 grid per zone (`[OPEN]` exact coordinate convention & outer wall/door representation).
- **Single Game (*Jogo*):** 5 main zones (`zone0..zone4`) + optional secret room (`zone5` / `zona6`) `[VERIFIED: official]` (6 zone atlases/audio banks).
- **Player:** Position `(x, y)`, HP, max HP, statuses, keys (`0..5`), gems (`0..5`), score/treasures `[OPEN]`.
- **Wands:** 5 wands, each with charges and 5 vertical ability slots + revealed bitmask `[OPEN]`.
- **Enemies:** Up to `N` entities on the 5×5 grid, drawn from 5 archetypes (`0..4` `[VERIFIED: official]`), each with type, HP, status flags, facing/turn flags `[OPEN]`.
- **Lazy Artifact Hooks (Milestone 2 ready, reserved in `GameState` from Day 1):**
  - 10 unique artifacts (`art0..art9` `[VERIFIED: official]`).
  - Owned queue, upgrade flags, used/cooldown flags, and explicit hook call-sites in the turn/beam/death pipelines `[OPEN]`.

### 1.2 Save-State Serialization Mapping
- `[VERIFIED: oracle #001, #002]` `.monkeystate` inside `~/Library/Containers/com.mightyvision.cinco/Data/Library/Preferences/com.mightyvision.cinco.plist` is an unencrypted, checksum-free, semicolon-delimited (`;`) CSV of 10 sections.
- `[VERIFIED: oracle #002]` Editing `.monkeystate` via `defaults write` and relaunching `CincoPaus.app` injects arbitrary states cleanly with zero rejection.
- `[VERIFIED: oracle #001, #003]` Section 1 contains:
  - `[0]`: 32-bit signed Monkey X PRNG `Seed`
  - `[14]`: per-zone counter/timer (decremented `16 -> 15` on one step)
  - 6 wand records (5 active player wands + 1 extra), each encoding 5 pairs `(ability_id, revealed_flag)`, `charges`, `sprite_id`, 6 RGB color bytes, and float hue angle
  - Entity records including Wizard `y` at `[249]` and Frog `x` at `[259]`
  - `[OPEN]` Full field-by-field mapping of all 293 fields in Section 1 and Sections 0, 2–9.

---

## 2. PRNG & Determinism
- `[VERIFIED: oracle #003]` **Exact PRNG confirmed bit-for-bit:** standard Monkey X 32-bit wrapping LCG:
  ```rust
  seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
  ```
  Verified on live transition `2011974430 -> 1741816473` (exact 32-bit match after 53 calls, false-positive probability $2^{-32}$).
- `[OPEN]` Determine how many of the 53 RNG calls were visual/idle-frame shimmer vs. gameplay logic (and verify exact `Rnd(low, high)` float/int truncation formula in `monkey.random`).

---

## 3. Procedural Generation

### 3.1 Wand Generation
- `[OPEN]` Full list of wand properties, exact icon IDs (`icon-d-2`..`icon-d-87`), official Portuguese & German strings, slot ordering constraints, and mutual-exclusion rules.

### 3.2 Zone / Room Generation
- `[OPEN]` Wall layout generator, entrance/exit door placement, locked treasure/key/gem/item placement, and enemy composition per zone (zones 1–5 + secret room).

---

## 4. Action Space & Turn Resolution Pipeline

- `[OPEN]` Exact legal action set (4 cardinal steps/attacks, 5 wands × 4 cardinal directions, artifact activation, choice screens).
- `[OPEN]` Exact step-by-step turn order:
  1. Player action (move / melee bump / door transition / wand cast / artifact)
  2. Beam geometry propagation (`wand_wall`, `wand_corner`, `wand_wrap`, `Raio Curto`)
  3. Top-to-bottom wand ability resolution & secondary trigger queue
  4. Ability reveal rules (including v1.10 rule: *do not reveal `Raio Curto` when unused* `[VERIFIED: official]`)
  5. Status tick (poison, sleep, etc.)
  6. Enemy AI movement, attack order, and tie-breaking
  7. End-of-turn cleanup & win/loss checks

---

## 5. Enemy Archetypes (5 Types)

| Index | Sound IDs | Portuguese Name | HP | Behavior / Special Rules | Status |
|---:|---|---|---:|---|---|
| 0 | `e_hit0`/`e_die0` | `[OPEN]` | `[OPEN]` | `[OPEN]` | `[OPEN]` |
| 1 | `e_hit1`/`e_die1` | `[OPEN]` | `[OPEN]` | `[OPEN]` | `[OPEN]` |
| 2 | `e_hit2`/`e_die2` | `[OPEN]` | `[OPEN]` | `[OPEN]` | `[OPEN]` |
| 3 | `e_hit3`/`e_die3` | `[OPEN]` | `[OPEN]` | `[OPEN]` | `[OPEN]` |
| 4 | `e_hit4`/`e_die4` | `[OPEN]` | `[OPEN]` | `[OPEN]` | `[OPEN]` |

---

## 6. Wand Abilities & Edge-Case Matrix

To be populated in `spec/tables/wand_abilities.yaml` strictly from live official in-game text + oracle experiments.

Known v1.10 official changes to lock as mandatory regression tests:
1. **`Raio Curto` (Short Beam):** Must **not** be revealed when not actually used `[VERIFIED: official]`.
2. **`Cogumelos: Tesouro de Um`:** Produces **two** treasures `[VERIFIED: official]`.

---

## 7. Lazy Artifact Interface (10 Artifacts)

To be populated in `spec/tables/artifacts.yaml` with exact IDs (`art0..art9`) and hook points (`OnTurnStart`, `OnBeamHit`, `OnEnemyKill`, `OnZoneEnter`, `OnActiveUse`, etc.) so Milestone 2 slots in cleanly without changing `cinco-core` architecture.
