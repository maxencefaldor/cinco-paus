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

- `[VERIFIED: oracle #043–#052]` **Single-`Game` Action Space (`24` discrete actions):**
  - `Move(Dir)` (`0..=3`): legal iff not rooted (`19` *Raiz Esquerda*) and either stepping through `Exit` `Door` or moving across `WallKind::Open` into an in-bounds tile. `WallKind::Lock` is always impassable to `Move` (carried `Key`s open only `SecretDoor`).
  - `Cast { wand: 0..5, dir }` (`4..24`): legal iff `wand.charges > 0` and the edge immediately in front of the `Wizard` is `WallKind::Open` leading to an in-bounds tile (even with `40` Penetration).
- `[VERIFIED: oracle #043–#054d]` **Exact Step-by-Step Turn Pipeline (`crates/cinco-core/src/{beam,ai,step}.rs`, 353/353 full-step bit-for-bit parity):**
  1. **Player `Move(Dir)`:**
     - **Zone exit:** stepping through `Exit` in Zone `4` wins (`Outcome::Won`); otherwise runs `zone::generate` (`0` pre-draws), recharges active wands `+1` (capped at `1`, or `10` with `34` *Poupança*), resets `action_counter = 24` and `reinforcements_spawned = 0`, re-materializes `warped_actors` then `warped_items` (`27` *Teleporte Temporal*) via `nearest_free_tile` (minimum Manhattan distance `d = 0..=8`, ties broken by column-major `MonkeyRng::shuffle`, verified `11/11` in `#053–#054d`), and finally draws `2` shimmer floats for the newly spawned `Key` and locked `Treasure`.
     - **Melee bump vs `Ghost`:** shuffles persistent `ai_dirs` (`1` shuffle); if an open unoccupied tile `!= wizard_prev_pos` exists, Ghost flees there and skips its turn, while `Wizard` draws `1` move float and steps onto Ghost's tile. If cornered, `Wizard` draws `1` float and strikes the Ghost.
     - **Normal step / melee:** `1` player draw. Melee deals `1` dmg (or instant kill if `17` *Braço Direito Forte* is armed, consuming the buff) and wakes sleeping animals without them attacking back that turn. Floor `Item` pickup: `Key` (`+1` score; unlocks all `Lock`s if `locked_treasure` active, else `keys += 1`), `Gem` (`+1` score, `gems += 1`, at `5` resets to `0` & opens Artifact offer), `Potion` (`+1` score, `+1` HP max `5`), `Chest` (`+5` score), `Book` (`+1` score, reveals `unrev[Int(Rnd() * n)]` in wand-major order after actor turn). `Thorns` deals `1` dmg and clears.
  2. **Player `Cast { wand, dir }`:**
     - Clears `19` *Raiz Esquerda*, decrements `charges -= 1`, draws `1` cast float.
     - **`Beam` propagation (`40..=43`, wand-level priority):** at a blocked edge, checks **`42` Reflection** (turn 90° iff exact L-corner: 1 perpendicular open, 1 walled) **>** **`40` Penetration** (pierce inner `Wall`/`Lock`) **>** **`41` Wrap** (wrap outer border, stop before re-entering `Wizard`). Both `42` outer bounces and `41` outer wraps trigger `16..=19`. **`43` Short Beam (v1.10)** stops on the first `Animal` and reveals only if it actually shortened the beam.
     - **Slot execution (`slots[0..5]` top-to-bottom):** executes each `Effect`, revealing slots that actually triggered (except `4` *Senha*, which triggers only when already revealed), tracking `prev_triggered` and `prev_affected_tiles` for `29` *Adicional*. Exact verified RNG & side effects for all 49 single-`Game` `Effect`s include:
       - `14` *Sangue*: resets triggering tile's `blood = 1` before `splatter_blood` (`#046, #053`).
       - `21` *Teleporte Outro*: animals then items; row-major free pool excluding beam, `Wizard` + orthogonal neighbors, and occupied tiles; `MonkeyRng::shuffle` -> `pool[0]` (`#051, #052`).
       - `23` *Polimorfo*: animals (`next_index(5)` != old, preserving damage taken), then items (`next_index(5)` not in `{0, old}`), then deaths of polymorphed animals (`#047–#052`).
       - `24` *Duplicar*: perpendicular open neighbors (`[S,N]` or `[E,W]`), `0` draws if `1` candidate else `next_index(2)`; copied item draws `1` shimmer and increments `extra_treasures_spawned` (`#047, #051, #052`).
       - `28` *O Espelho* & `29` *Adicional*: `MonkeyRng::shuffle` of candidate list -> `cands[0]` (`#048, #051`).
       - `49` *O Terremoto*: when beam touches `(2, 2)` and hits `>= 1` animal, deals `1` dmg to all animals and consumes `18` fixed shake floats (`#046, #053`).
     - **Auto-unlock:** if `locked_treasure` is set and its tile no longer holds an `Item`, unlocks all `Lock`s automatically.
     - **`44` (*Instante*):** if present and at least 1 `Animal` remains alive, reveals `44` and skips the actor-turn phase & `action_counter` decrement.
  3. **Actor Turn Phase (`crates/cinco-core/src/ai.rs`, verified 100% across 150+ traces):**
     - Shuffles the entire living `actors` list (including `Wizard` at index `0`) in-place (`N` draws) using `MonkeyRng::shuffle`.
     - Iterates `order` in two faction passes: hostile `Enemy` actors first, then friendly `Animal`s (`6` *Máscara*).
     - Per actor: reinforcement Frogs in `entrance` step onto `entrance.tile()` (`0` draws); sleeping animals wake if adjacent to `Wizard` across an open edge (`0` draws); poisoned animals (`26` *O Tóxico*) increment `0->1->2->3->4->0`, taking `1` dmg and skipping movement on `4->0`.
     - Movement/Attack uses a single persistent `ai_dirs: [Dir; 4]` (initialized `[W, N, E, S]` on launch, shuffled in-place on every check/pop):
       1. Adjacent-target check (`1` shuffle): attacks (`1` dmg; Ghost takes `+1` shuffle on attack; hostile bumping a Friendly Ghost causes it to flee via `1` shuffle and skip its turn; `45` *Proteger* reflects `1` dmg onto every attacker during that cast's enemy phase).
       2. BFS avoiding occupied ally tiles (`occ`), deferring encountered `occ` tiles.
       3. If BFS fails: checks for any open unblocked neighbor (`1` shuffle). If none, defers to a second retry pass if unacted allies remain. If blocked by allies (`deferred` non-empty), continues BFS through `deferred` tiles; if the shortest path's first step is free, takes it, else takes the first open unblocked neighbor from the current `ai_dirs`. If truly walled/locked off, shuffles `ai_dirs` once more and steps to the first open neighbor.
  4. **End-of-turn Reinforcement Counter:**
     - Decrements `action_counter`; on `1 -> 0`, increments `reinforcements_spawned` (`cnt`), resets `action_counter = max(5, 25 - 5 * cnt)` (`20, 15, 10, 5, 5...`), and spawns a `Frog` (`hp = 3`) in `entrance` (`0` draws).
  5. **Death, Blood Splatter & `Treasure` Bags (`[VERIFIED: oracle #043b, #046, #048, #051b, #054d]`):**
     - `extra_deck` (`deck_a`): popped from front; when empty, refills via `[1 + Int(Rnd() * 4), 1, 2, 3, 4]` shuffled in-place.
     - `zone_deck` (`remaining_themes`): initialized per `Game` as `[1, 2, 3, 3, 4]` shuffled in-place (one locked `Treasure` per `Zone`).
     - Every floor `Item` has a lazy visual shimmer phase that consumes `1` `Rnd()` on its first on-screen appearance (on creation during live play, on Frame 1 of `Load()` for saved `items`, and on Frame 1 of the next `Zone` for cold-loaded `warped_items`).
     - Blood splatter: on a clean tile (`blood == 0`), sets `blood = 1 + Int(Rnd() * 8)`; on an already-bloody tile, gathers clean orthogonal neighbors in col-major order (`W, N, S, E`), shuffles in-place, and splatters `pool[0]`.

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

## 7. Milestone 2: `Artifact`s, `Artifact` Upgrades, `SecretDoor` & `Streak` `Animal` Upgrades

All Milestone-2 rules have been verified live against `CincoPaus.app` v1.10 (`1.91`) via Oracles `#056–#067` and locked as bit-for-bit existence proofs in [`spec/traces/milestone2.jsonl`](traces/milestone2.jsonl) (`26 / 26` passing exact 32-bit `Seed` parity alongside `356 / 356` Milestone-1 traces = **`382 / 382`**, total **`1,698 / 1,698` (100.000%)**).

### 7.1 `.monkeystate` Milestone-2 Schema (`[VERIFIED: oracle #056–#067]`)
- **Section 0 (`meta[20]`):** `meta[1]` = cumulative streak score; `meta[2]` = `streak` (games won `0..`).
- **Section 1 (`GameSave`):**
  - `active_artifacts: Vec<i32>` = ordered HUD queue of unused Section-5 slot indices (`0..5`). Only `active_artifacts[0]` is active in the bottom-left HUD tray.
  - `modal: [i32; 4]` = `[offer_a, offer_b, upgrade_slot, modal_type]`:
    - `[-1, -1, -1, 0]` — closed.
    - `[art_a, art_b, -1, 0]` — 5-`Gem` *Escolha um artefato* choice modal.
    - `[25, -1, -1, 0]` — 0-`Artifact` Secret Room (*Escolha tesouro*: `0` = *Duas Poções*, `1` = *Dois Livros*, `2` = *Duas Gemas*).
    - `[slot_a, slot_b, -1, 1]` — Secret Room Step 1 (*Melhora um artefato*: pick which owned `Artifact` slot to upgrade).
    - `[upg_a, upg_b, target_slot, 1]` — Secret Room Step 2 (*Melhora um artefato*: pick upgrade ID `upg_a` or `upg_b` for `target_slot`).
  - `actor.extra[4]` = `drained` (`1` = `Effect 25` *Esgotar* drained or `Animal` `Wand` expended); `actor.extra[5]` = `ability_uses` (`ExtraWandCharge` 1st cast or `FirstStrikeDouble` 1st strike); `actor.extra[6]` = `rooted_wand` (`0..=4` Wizard wand or `50 + species` Animal wand).
- **Section 5 (`artifacts[5]` × 8 ints):** `[art_id, upg0, upg1, upg2, upg3, r, g, b]` (`-1` when empty; up to 4 upgrades per `Artifact`).
- **Section 6 (`extra_6[10]`):** 10 pre-rolled `Streak` `Animal` upgrades (`u in 0..=99`), where **`species = u % 5`** (`0..=4`) and **`kind = u / 5`** (`0..=9` = `Wand` upgrade, `10..=19` = Passive/Trait upgrade).
- **Section 7 (`artifact_deck[12]`):** `[owned_count, total_upgrades_applied, perm[0..10]]`.

### 7.2 10 `Artifact`s & 80 Upgrades (`[VERIFIED: oracle #057–#067]`)
- All **10** `Artifact`s (`0..=9`) verbatim in [`spec/tables/artifacts.toml`](tables/artifacts.toml).
- All **80** `Artifact` Upgrades (`0..=79`, exactly 8 per `Artifact`: `8 * art_id + k`) verbatim in [`spec/tables/artifact_upgrades.toml`](tables/artifact_upgrades.toml).
- All **5** board `Item`s (`0..=4`) verbatim in [`spec/tables/items.toml`](tables/items.toml), and general UI/Help prose in [`spec/tables/prose.toml`](tables/prose.toml).
- Key verified exact rules:
  - **`Artifact::EscapeCloak` (`7`):** Passive trigger checked inside `step_animals` right after `Shuffle(order[..n])`; reflects `1` dmg onto every adjacent hostile in `order` order **without** calling `Shuffle(ai_dirs)` per enemy (`[VERIFIED: oracle #067]`). Triggers on `>= 2` adjacent hostiles, or `>= 1` at `hp == 1` with `56` (*Amuleto*). `60` (*Cobrir Caro*) spends `1` `Gem` instead of discarding. `61` (*Dourado*) drops a `Treasure` on kills.
  - **`Artifact::Scarecrow` (`5`):** Spawns friendly decoy (`ActorKind::Scarecrow`, `kind = 5`, `hp = 5`). Upgraded with `40..=43` (*Ataca ...*), it shuffles `ai_dirs` (`4` draws) and draws `1` fake-Wizard melee `Rnd()` before `damage_animal` (`[VERIFIED: oracle #067]`).
  - **`Artifact::Mushrooms` (`6`) + `55` (*Tesouro de Um*):** On a 1-`Animal` hit, produces **two** `Treasure`s (official v1.10 rule). Picks destination tiles before shimmer draws (`0` draws on center if free, `4`-neighbor shuffle on adjacent), popping `extra_deck` with center placed at `items[0]` (`[VERIFIED: oracle #067]`).
  - **`Artifact::TrashRod` (`9`):** Restores any previously used owned slot (`slot < owned_count && !active.contains(slot)`) back into `active[0]`.
  - **`Embaralhar` (`0`, `19`, `79`):** At the start of each `Game` in a `Streak`, pins `Haruspex` (`0`) first, `RechargeLantern` (`19`) second-to-last, and `TrashRod` (`79`) last, shuffling the rest in between (`[VERIFIED: oracle #066]`).
  - **`SecretDoor` (`keys == 5`):** Hidden and impassable while `keys < 5`; stepping through spends `5` `Key`s, clears `secret_door`, regenerates the current `Zone` without incrementing `zone`, and opens the Secret Room modal.

### 7.3 20 `Streak` `Animal` Upgrades & `Effect 25` (*Esgotar* / Drain) (`[VERIFIED: oracle #059–#067]`)
- All **20** `Streak` `Animal` upgrades (`0..=9` castable `Wand`s, `10..=19` passive traits) verbatim in [`spec/tables/animal_upgrades.toml`](tables/animal_upgrades.toml).
- **Exact unlock schedule:** `active_upgrades = ((streak + 1) / 5).min(10)` (`0` for `streak 0..=3`, `1` at `streak = 4` / Game 5, ..., `10` at `streak >= 49` / Game 50+).
- **Exact `Animal` `Wand` timing:** Checked in `try_single_actor` **after** the adjacent melee check and its `4`-draw `Shuffle(ai_dirs)` (`[VERIFIED: oracle #065, #067]` 6/6 exact). Without `17` (*Mais carga de varinha*), sets `extra[4] = 1` on 1st cast; with `17`, sets `extra[5] = 1` on 1st cast and `extra[4] = 1` on 2nd cast.
- **`Effect 25` (*Esgotar* / Drain):** Triggers on any non-drained `Animal` on the `Beam` with at least one active `Streak` upgrade, setting `extra[4] = 1` (`drained = true`) and revealing `Effect 25` (`[VERIFIED: oracle #059]`).
- **Traits verified bit-for-bit:** `10` *GhostOnDeath* (spawns Ghost protected from later wand slots & skips spawn turn), `11` *PhaseWalls*, `13` *StopBeams* (stops `Beam` without triggering `ShortBeam`), `14` *WandPiercesWalls*, `15` *FirstStrikeDouble* (`extra[5]: 0 -> 1`), `16` *TeleportAfterAttack*, `17` *ExtraWandCharge*, `18` *Shy* (runs BFS, then refuses to step adjacent to `Wizard`), `19` *FollowNextZone* (carries forward via `warped_actors` on `exit_zone`).
