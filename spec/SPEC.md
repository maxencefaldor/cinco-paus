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
- **Board:** 5×5 grid per `Zone` (`x ∈ 0..5`, `y ∈ 0..5`, `(0,0)` top-left `[VERIFIED: oracle #005, #007b]`).
- **Single `Game` (*Jogo*):** 5 main `Zone`s (`zone = 0..=4`) + optional secret room (`zone = 5`) `[VERIFIED: official]`.
- **`Wizard` (`O Bruxo`):** `kind = -1`, `max_hp = 5`, position `(x, y)`, `Health`, statuses, `keys (0..5)`, `gems (0..5)`, `Score` `[VERIFIED: oracle #001, #005]`.
- **`Wand`s:** 5 active `Wand`s (`wands[0..=4]`) + 1 extra (`wands[5]` for Artifact #8 *Varinha Pessoal*), each with 5 vertical `Effect` slots `(effect, revealed)`, `charges`, `sprite`, 6 RGB bytes, and float `hue_raw` `[VERIFIED: oracle #001, #009b, #010]`.
- **`Animal`s (`Enemy`):** Up to `N` entities on the 5×5 grid, drawn from 5 archetypes (`0..=4` `[VERIFIED: official]`), each encoded as 11 ints `[kind, x, y, hp, extra[7]]` `[VERIFIED: oracle #001, #005]`.
- **`Item`s / `Treasure`s:** 5 board `Item` kinds (`0=Key`, `1=Gem`, `2=Potion`, `3=Book`, `4=Chest` `[VERIFIED: harvest, oracle #012]`). `deck_a` in `GameSave` is the shuffled `Treasure` bag (`{1, 2, 3, 4}` excluding Key) popped with 1 LCG draw when spawning a `Treasure` (`wand_abl_k2_04000` popped `4` Chest via `Effect 36` *Tesouro Perdido*) `[VERIFIED: oracle #012]`.
- **Lazy `Artifact` Hooks (Milestone 2 ready, reserved in `GameState` from Day 1):**
  - 10 unique `Artifact`s (`0..=9` `[VERIFIED: official]`).
  - 5 owned `ArtifactSlot`s (`Section 5`, 8 ints each), deck permutation (`Section 7`), and explicit hook call-sites in the turn/beam/death pipelines `[OPEN]`.

### 1.2 Save-State Serialization Mapping
- `[VERIFIED: oracle #001, #002]` `.monkeystate` inside `~/Library/Containers/com.mightyvision.cinco/Data/Library/Preferences/com.mightyvision.cinco.plist` is an unencrypted, checksum-free, semicolon-delimited (`;`) CSV of 10 sections.
- `[VERIFIED: oracle #002]` Editing `.monkeystate` via `defaults write` and relaunching `CincoPaus.app` injects arbitrary states cleanly with zero rejection.
- `[VERIFIED: oracle #001–#012]` Lossless byte-for-byte codec implemented in `crates/cinco-oracle/src/save.rs` (`SaveState`, `GameSave`, `WandSave`, `WandSlot`, `ActorSave`, `ItemSave`, `ArtifactSlot`). All recorded existence-proof `Trace`s live in `spec/traces/*.jsonl`.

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

### 3.1 `Wand` Generation & `Effect` Sampling
- `[VERIFIED: oracle #001, #009b, #010]` `GameSave.wands` stores **6** `Wand` records (`wands[0..=4]` are the 5 active `Wand`s; `wands[5]` is the extra `Wand` reserved for Artifact #8 *Varinha Pessoal*).
- `[VERIFIED: oracle #010]` `Wand` sprites are 6 distinct IDs drawn from `0..=9`. Default fresh-game hues step `+71.0° mod 360` (`308.0, 19.0, 90.0, 161.0, 232.0`, plus `355.0` for `wands[5]`).
- `[VERIFIED: oracle #010, #011]` `Effect`s within a single `Wand` are distinct, while duplicates across different `Wand`s are permitted; sampling via `Effect 47` (*Esquecer*) is 100% independent of the other 4 `Wand`s (`wand_ctrl_other_wands_*`).
- `[VERIFIED: oracle #011–#039]` **100% Exact `Effect` Slot Sampling (`sample_slot`, verified bit-for-bit across 1,406 forget events in `spec/traces/wand_sampling.jsonl` and `crates/cinco-core/src/effect.rs`):**
  1. Iterates candidate `c = 0..50` in ascending order, building `pool`.
  2. **Unary constraints:**
     - `25` (*Esgotar* / Drain) is forbidden when no upgraded `Animal`s exist (`has_upgraded_animals == false`).
     - `29` (*Adicional* / Additional) is forbidden at `slot_idx == 0`.
     - `39` (*Dourado* / Golden) is eligible if and only if `slot_idx < 4` and `slots[4]` is in `GOLDEN_UNLOCK` (`{0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 26, 28, 29, 33, 48, 49}` — every damage/kill effect except `9` *Morte de Galo*, since Roosters already carry treasure). Because v1.10 overwrites its eligibility flag on each slot `i > slot_idx`, only the final slot `slots[4]` determines eligibility.
  3. **Pairwise directional loop (`i = 0..5`, no short-circuiting):**
     - `c == slots[i]` sets `ok = false` (including `i == slot_idx`, preventing re-rolling the forgotten slot).
     - For `i != slot_idx`, let `(earlier, later) = (slots[i], c)` if `i < slot_idx` else `(c, slots[i])`.
     - If `HardBan(earlier, later)` then `ok = false` (`crates/cinco-core/src/effect.rs::HARDBAN`).
     - If `SoftBan(earlier, later)` (exact 44-edge directed graph: 10 symmetric pairs + 24 directed edges in `SOFTBAN`), **always** consumes 1 `Rnd()` draw (even when `ok` is already `false`, e.g. shadowed edges `21->23` and `27->23`) and sets `ok = false` unless `Rnd() < 1.0 / 3.0`.
  4. Draws `pool[Int(Rnd() * pool.len())]` and resets `revealed = 0`. Casting a `Wand` draws 1 additional trailing LCG float after slot execution (`wand_sampling_parity`).
- `[OPEN]` Full 6-`Wand` fresh-`Game` generation loop and exact `25` (*Esgotar*) upgrade-unlock condition.

### 3.2 `Zone` Generation
- `[VERIFIED: oracle #007b, #039–#042]` **100% Exact `Zone` Generator (`crates/cinco-core/src/zone.rs::generate`, verified bit-for-bit across all 60 transitions in `spec/traces/levelgen.jsonl` covering Zones `0..=4` and all 4 entrance directions):**
  1. **Pre-transition draws:** Stepping through a `Door` consumes 2 `Rnd()` draws before `generate` and 2 trailing `Rnd()` draws after `generate`.
  2. **`Door` placement (`Dir`: `0=West, 1=North, 2=East, 3=South`):**
     - `Exit`: draw `side = Int(Rnd() * 4)` until `side != entrance_side`; draw `pos = Int(Rnd() * 5)` until `Door(side, pos).tile() != wizard`.
     - `SecretDoor` (when `zone == secret_zone`, stored in `GameSave.tail`): draw `side != entrance_side && side != exit.side`, then `pos` with `tile != wizard`.
  3. **Initial 40 inner `Wall`s (`Hcol_Vcol` order: `H[0..5][1..5]` then `V[1..5][0..5]`):**
     - Outer 20 border edges start as `Wall` (`1`); each inner edge becomes `Wall` if `Rnd() < threshold`:
       - Zone 1 (`z=0`): `(H=0.125, V=0.125)`
       - Zone 2 (`z=1`): `(H=0.125, V=0.375)` (independent of entrance direction)
       - Zone 3 (`z=2`): `(H=0.375, V=0.375)`
       - Zone 4 (`z=3`): `(H=0.375, V=0.375)`
       - Zone 5 (`z=4`): `(H=0.250, V=0.250)`
  4. **Initial connectivity repair (`25/25` reachable):** While `< 25` tiles reachable from `(0, 0)`, gather all `Wall == 1` edges (including outer walls!) in `Hcol_Vcol` order, shuffle in-place via `For i = 0 Until n: swap(i, Int(Rnd() * n))`, and remove the first edge whose removal connects all 25 tiles (falling back to `walls[0]`, which can knock out outer-border flags).
  5. **`Animal` wave & spawn:** Draw 1 float (`< 0.5` selects wave A, else wave B):
     - Zone 1: `[0,0,1,2,2]` / `[0,0,0,2,2]`
     - Zone 2: `[0,0,2,2,3]` / `[0,1,2,2,2]`
     - Zone 3: `[0,1,1,3,3]` / `[0,1,2,2,3]`
     - Zone 4: `[0,0,1,2,4]` / `[1,2,2,3,3]`
     - Zone 5: `[0,2,3,3,4]` / `[0,0,1,4,4]`
     - Each of the 5 `Animal`s repeatedly draws `(Int(Rnd()*5), Int(Rnd()*5))` until unoccupied and `BFS_dist(wizard, pos) > 2`.
  6. **`Key` placement:** Gather all unoccupied non-`exit.tile()` tiles in col-major order (`x=0..5, y=0..5`), shuffle in-place, and place `Key` at `kpool[0]`.
  7. **`Treasure` & `Lock` placement:** Over all unoccupied tiles `!= exit.tile()` and `!= key`, find all tiles maximizing `2 * d(Key, p) + d(Wizard, p) + d(Exit, p)` in col-major order, shuffle ties in-place, and pick `tpool[0]`. Convert every adjacent open inner edge to `Lock` (`2`).
  8. **Post-lock connectivity repair (`24/25` reachable):** While `< 24` tiles reachable from `wizard` (with `Lock`s blocked), run the identical connectivity repair over all `Wall == 1` edges not touching `treasure`.
  9. **Dense-maze shortcut pass (`Hcol_Vcol` inner `Wall == 1`):**
     - Zone 3 (`z=2`): for each non-`treasure` inner `Wall` whose sides have locked-BFS detour `>= 5`, remove (`1 -> 0`) if `Rnd() < 0.5` (updating BFS live).
     - Zone 4 (`z=3`): gather all inner `Wall`s (including those touching `treasure`) with detour `>= 5`; if non-empty, repeatedly sweep converting each to `Lock` (`1 -> 2`) if `Rnd() < 0.5` until at least 1 `Lock` is added.
     - Zones 1, 2, 5 (`z ∈ {0, 1, 4}`): skipped (`0` draws).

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

## 5. `Animal` Archetypes (5 Types)

Full verbatim Portuguese prose & English translations in [`spec/tables/animals.toml`](tables/animals.toml).

| Kind | Sound IDs | Portuguese Name | English Name | Max HP | Official Text | Status |
|---:|---|---|---|---:|---|---|
| 0 | `e_hit0`/`e_die0` | O Camarão | The Shrimp | 1 | *"Um crustáceo, delicioso para comer."* | `[VERIFIED: oracle #005, harvest]` |
| 1 | `e_hit1`/`e_die1` | A Fantasma | The Ghost | 1 | *"Uma alma maligna, foge quando ataca."* | `[VERIFIED: oracle #005, harvest]` |
| 2 | `e_hit2`/`e_die2` | O Lagarto | The Lizard | 2 | *"Um réptil perigoso e feroz."* | `[VERIFIED: harvest]` |
| 3 | `e_hit3`/`e_die3` | O Sapo | The Frog | 3 | *"Um anfíbio grande, segue você."* | `[VERIFIED: oracle #001, harvest]` |
| 4 | `e_hit4`/`e_die4` | O Galo | The Rooster | 4 | *"Um pássaro real, tem tesouro."* | `[VERIFIED: harvest]` |

*(`Wizard` `O Bruxo` has `kind = -1` and `max_hp = 5` `[VERIFIED: oracle #001, #005]`.)*

---

## 6. `Wand` `Effect`s & Edge-Case Matrix

- `[VERIFIED: harvest]` All **50** official `Wand` `Effect`s (`id = 0..=49`) harvested verbatim from live v1.10 tooltips in [`spec/tables/effects.toml`](tables/effects.toml).
- `[VERIFIED: oracle #001]` Section 4 of `.monkeystate` is the 50-bit ever-discovered `Effect` table (`discovered_effects`) indexed by `id` (`0..=49`).

Known v1.10 official changes to lock as mandatory regression tests:
1. **`Raio Curto` (Short Beam, `id = 43`):** Must **not** be revealed when not actually used `[VERIFIED: official]`.
2. **`Cogumelos: Tesouro de Um`:** Produces **two** `Treasure`s `[VERIFIED: official]`.

---

## 7. Lazy Artifact Interface (10 Artifacts) & Board Items

- `[VERIFIED: oracle #009b, harvest]` All **10** official Artifacts (`id` `0..=9`) harvested verbatim from the live 5-gem selection screen in [`spec/tables/artifacts.toml`](tables/artifacts.toml).
- `[VERIFIED: oracle #009b]` Section 7 (`artifact_deck`) holds a 2-int prefix followed by the shuffled permutation of `0..=9`; the 5-gem choice screen offers `artifact_deck[2]` and `artifact_deck[3]`.
- `[VERIFIED: help harvest]` All **5** board items (`kind` `0..=4`) harvested verbatim in [`spec/tables/items.toml`](tables/items.toml), and general UI/Help prose in [`spec/tables/prose.toml`](tables/prose.toml).
- `[OPEN]` Secret-room artifact upgrades & exact hook points (`OnTurnStart`, `OnBeamHit`, `OnEnemyKill`, `OnZoneEnter`, `OnActiveUse`) for Milestone 2.
