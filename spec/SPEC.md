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
- `[VERIFIED: oracle #003, #006]` **Exact PRNG confirmed bit-for-bit:** standard Monkey X 32-bit wrapping LCG:
  ```rust
  seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
  ```
  Verified on live transition `2011974430 -> 1741816473` (exact 32-bit match after 53 calls, false-positive probability $2^{-32}$).
- `[VERIFIED: oracle #004, #006]` **100% Wall-Clock Determinism:** Idle rendering & visual wand-hue shimmer (`hue0`: `60.0` vs. `288.0` vs. `124.0` vs. `266.0`) do **not** touch `Seed`. Repeating the exact same action after 2.5s vs. 6.5s pre-wait or 1.0s vs. 4.0s post-wait always yields the identical 32-bit post-step seed `1741816473`.
- `[VERIFIED: oracle #008]` **Zero startup RNG calls (`M_startup = 0`):** Empty open-board player steps advance `Seed` by **exactly 2 LCG calls per step** (`1 -> 2`, `2 -> 4`, `3 -> 6`).
- `[VERIFIED: oracle #009a]` **Unified enemy pathfinder RNG:** On an identical open 5×5 board (`player=(1,0)`, enemy at `(4,0)`), all 5 enemy archetypes (`0..=4`) execute the exact same movement and advance `Seed` by **exactly 21 LCG calls** (`23` total including the 2 player-step calls).
- `[VERIFIED: oracle #010]` Starting a new game from the Title Menu reseeds `Seed` (unlike zone transitions, which continue deterministically from `RunState.seed`).

---

## 3. Procedural Generation

### 3.1 Wand Generation
- `[VERIFIED: oracle #001, #009b, #010]` `RunState.wands` stores **6** wand records (`wands[0..=4]` are the 5 active wands; `wands[5]` is the extra wand reserved for Artifact #8 *Varinha Pessoal*).
- `[VERIFIED: oracle #010]` Wand sprites are 6 distinct IDs drawn from `0..=9`. Default fresh-game hues step `+71.0° mod 360` (`308.0, 19.0, 90.0, 161.0, 232.0`, plus `355.0` for `wands[5]`).
- `[VERIFIED: oracle #010]` Abilities within a single wand are distinct, while duplicates across different wands are permitted.
- `[OPEN]` Exact wand ability sampling loop, slot-ordering & mutual-exclusion rules (next: probe directly via ability `47` *Esquecer* + larger fresh-run corpus).

### 3.2 Zone / Room Generation
- `[VERIFIED: oracle #007b]` **Exact seed reproducibility:** Identical `(seed_in, entrance, zone)` reproduces the exact room, walls, exit, secret door, treasure, key, enemies, and `seed_out` bit-for-bit (`seed=2011974430` matched across Oracle #005 & #007b in exactly `116` LCG calls).
- `[VERIFIED: oracle #007b]` **Treasure enclosure & connectivity invariants (8/8 Zone 3 rooms):**
  - Every open edge adjacent to `treasure_pos` is converted into a locked door (`2`).
  - Treating locked doors as blocked, **exactly 24/25 tiles** are reachable from the player spawn (treasure tile is never an articulation point); treating locked doors as open, **25/25 tiles** are reachable.
  - Zone 3 enemy rosters in all 8 samples drew exclusively from two sorted 5-enemy templates: `[0, 1, 1, 3, 3]` (1 Shrimp, 2 Ghosts, 2 Frogs) or `[0, 1, 2, 2, 3]` (1 Shrimp, 1 Ghost, 2 Lizards, 1 Frog).
  - Retried room generations (`lcg_steps > 300`, seeds `1, 5, 100, 1000`) leave `0`s in outer-border `h_walls`/`v_walls` entries (rendered solid visually, key clue to the wall-carving/retry algorithm!).
- `[OPEN]` Exact minimal wall-generation, door-placement, and entity-placement loops matching `oracle_007_levelgen.jsonl` bit-for-bit.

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

Full verbatim Portuguese prose & English translations in [`spec/tables/enemies.toml`](tables/enemies.toml).

| Kind | Sound IDs | Portuguese Name | English Name | Max HP | Official Text | Status |
|---:|---|---|---|---:|---|---|
| 0 | `e_hit0`/`e_die0` | O Camarão | The Shrimp | 1 | *"Um crustáceo, delicioso para comer."* | `[VERIFIED: oracle #005, harvest]` |
| 1 | `e_hit1`/`e_die1` | A Fantasma | The Ghost | 1 | *"Uma alma maligna, foge quando ataca."* | `[VERIFIED: oracle #005, harvest]` |
| 2 | `e_hit2`/`e_die2` | O Lagarto | The Lizard | 2 | *"Um réptil perigoso e feroz."* | `[VERIFIED: harvest]` |
| 3 | `e_hit3`/`e_die3` | O Sapo | The Frog | 3 | *"Um anfíbio grande, segue você."* | `[VERIFIED: oracle #001, harvest]` |
| 4 | `e_hit4`/`e_die4` | O Galo | The Rooster | 4 | *"Um pássaro real, tem tesouro."* | `[VERIFIED: harvest]` |

*(Player `O Bruxo` has `kind = -1` and `max_hp = 5` `[VERIFIED: oracle #001, #005]`.)*

---

## 6. Wand Abilities & Edge-Case Matrix

- `[VERIFIED: harvest]` All **50** official wand abilities (`ability_id` `0..=49`) harvested verbatim from live v1.10 tooltips in [`spec/tables/wand_abilities.toml`](tables/wand_abilities.toml).
- `[VERIFIED: oracle #001]` Section 4 of `.monkeystate` is the 50-bit ever-discovered ability table indexed by `ability_id` (`0..=49`).

Known v1.10 official changes to lock as mandatory regression tests:
1. **`Raio Curto` (Short Beam):** Must **not** be revealed when not actually used `[VERIFIED: official]`.
2. **`Cogumelos: Tesouro de Um`:** Produces **two** treasures `[VERIFIED: official]`.

---

## 7. Lazy Artifact Interface (10 Artifacts) & Board Items

- `[VERIFIED: oracle #009b, harvest]` All **10** official Artifacts (`id` `0..=9`) harvested verbatim from the live 5-gem selection screen in [`spec/tables/artifacts.toml`](tables/artifacts.toml).
- `[VERIFIED: oracle #009b]` Section 7 (`artifact_deck`) holds a 2-int prefix followed by the shuffled permutation of `0..=9`; the 5-gem choice screen offers `artifact_deck[2]` and `artifact_deck[3]`.
- `[VERIFIED: help harvest]` All **5** board items (`kind` `0..=4`) harvested verbatim in [`spec/tables/items.toml`](tables/items.toml), and general UI/Help prose in [`spec/tables/prose.toml`](tables/prose.toml).
- `[OPEN]` Secret-room artifact upgrades & exact hook points (`OnTurnStart`, `OnBeamHit`, `OnEnemyKill`, `OnZoneEnter`, `OnActiveUse`) for Milestone 2.
