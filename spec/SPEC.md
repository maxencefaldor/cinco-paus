# *Cinco Paus* v1.10 (`1.91`) — Formal Game Specification

> **Epistemic Discipline Rule:** Every rule in this specification and in `crates/cinco-core` carries an explicit provenance tag grounded in `CincoPaus.app` v1.10 (`CFBundleShortVersionString = "1.91"`). Nothing is presented as verified unless confirmed from official game prose or a passing bit-for-bit differential oracle trace in [`spec/traces/`](traces/).
>
> **Canonical Ontology (`AGENTS.md`):** `Game` (*jogo*), `Zone` (*zona*), `Wizard` (*O Bruxo*), `Animal` (*animal*), `Friend` / `Foe` (*amigo* / *inimigo*), `Wand` (*varinha*), `Effect` (*efeito*), `Charge` (*carga*), `Beam` (*raio*), `Wall` / `Lock` (*parede* / *obstrução*), `Door` (*porta*), `Thorns` (*espinhos*), `Item`, `Treasure` (*tesouro*), `Artifact` (*artefato*), `Health` (*saúde*), `Action` (*ação*), `Score` (*pontos*), `Streak`.

## Status Tags

- `[VERIFIED: official]` — Confirmed directly from `CincoPaus.app` v1.10 official release notes or live in-game prose (`spec/tables/*.toml`).
- `[VERIFIED: oracle ...]` — Confirmed bit-for-bit (every board field and exact 32-bit Monkey X LCG `Seed`) against live `CincoPaus.app` v1.10 via permanent `(before, actions, after)` traces in `spec/traces/*.jsonl`.
- `[IMPLEMENTED — LIVE ORACLE VERIFICATION IN PROGRESS]` — Implemented in `crates/cinco-core` from official Portuguese prose and tested via unit tests, awaiting individual live-oracle trace parity in the ongoing Batch D pass.
- `[OPEN]` — End-to-end exact RNG sync not yet verified against live `CincoPaus.app`.

---

## 1. Core State Model & `.monkeystate` Serialization

### 1.1 High-Level Entities
- **Board:** 5×5 grid per `Zone`, `x ∈ 0..5`, `y ∈ 0..5`, `(0, 0)` top-left (`[VERIFIED: oracle #005, #007b]`). Cardinal `Dir` encoding matches `Door` sides: `0 = West`, `1 = North`, `2 = East`, `3 = South`.
- **`Game` (*Jogo*):** 5 main `Zone`s (`zone = 0..=4`) plus optional `SecretZone` (`in_secret_room = 1`, which preserves `zone` without incrementing it). Stepping through `Exit` triggers **Victory (`Outcome::Won`)** iff **`zone == 4 && zone_theme == 0`** (`zone_theme = (zone + 1) % 5`) (`[VERIFIED: official, fan_quirks c4_zone5_exit_victory]`).
- **`Wizard` (`O Bruxo`):** `kind = -1`, `max_hp = 5`, position `(x, y)`, `Health`, `asleep`, `poisoned`/`poison_wand`/`toxic_counter`, `rooted_wand`, `gems`, `keys (0..=5)`, `Score` (`[VERIFIED: oracle #001, #005]`).
- **Non-`Wizard` Actors:**
  - 5 `Animal` archetypes (`kind = 0..=4`: `Shrimp`, `Ghost`, `Lizard`, `Frog`, `Rooster`) with `friendly: bool` (`false` = `Foe`, `true` = `Friend`) (`[VERIFIED: official, oracle #001–#005]`).
  - `Scarecrow` (*Espantalho*, `kind = 5`, `max_hp = 5`, `friendly = true`), spawned by `Artifact 5` (`[VERIFIED: milestone2]`).
- **`Wand`s:** 5 active `Wand`s (`wands[0..=4]`) + 1 extra `Wand` (`wands[5]` for `Artifact 8` *Varinha Pessoal*), each carrying 5 top-to-bottom `Effect` slots `(effect, revealed)`, `charges`, `sprite`, 6 RGB bytes, and visual float `hue_raw` (`[VERIFIED: oracle #001, #009b, #010]`).
- **`Item`s & `Treasure` Bags:** 5 floor `Item` kinds: `0 = Key`, `1 = Gem`, `2 = Potion`, `3 = Book`, `4 = Chest` (`[VERIFIED: official, oracle #012]`).
  - `extra_deck` (`deck_a`): shuffled 5-bag of `Treasure`s (`{1, 2, 3, 4}`, excluding `Key`). When empty, refills with `Shuffle([1 + Int(Rnd() * 4), 1, 2, 3, 4])` (`[VERIFIED: oracle #043b]`).
  - `zone_deck` (`remaining_themes`): per-`Game` bag initialized as `Shuffle([1, 2, 3, 3, 4])` (`Gem, Potion, Book, Book, Chest`), popped once per main `Zone` for the locked `Treasure`.

### 1.2 Lossless `.monkeystate` 10-Section Schema (`[VERIFIED: oracle #001–#067, fan_quirks, artifact_upgrades]`)

Stored unencrypted and checksum-free as 10 semicolon-delimited (`;`) CSV sections inside `com.mightyvision.cinco.plist` (`crates/cinco-oracle/src/save.rs`):

| Section | Field(s) | Exact Verified Semantics |
|---:|---|---|
| **`sec[0]`** | `meta[20]` | `[0] = 40` (format); `[1] = streak_score`; `[2] = streak` (wins `0..`); **`[12] = gems`, `[13] = keys`** (carried across `Game`s; `keys` hard-capped at `5`, extra `Key`s when unlocked still award `+1` `Score`); **`[17..=18] = exit (x, y)`** saved on Zone 5 Victory → opposite `entrance` in Game `k+1` Zone 1. |
| **`sec[1]`** | `GameSave` | Empty on Title Menu; otherwise active `Game` & `Zone` (header `[0..21]`, `h_walls[5][6]`, `v_walls[6][5]`, `tiles[5][5]`, `wands[6]`, `actors`, `warped_actors`, `items`, `warped_items`, `active_artifacts`, `modal[4]`, `deck_a`, `remaining_themes`, `tail = secret_zone`). |
| **`sec[2]`** | Inter-`Game` `warped_actors` | Count `k` followed by `10` ints/actor (`kind, x, y, hp, asleep, poison_wand, toxic_counter, friendly, drained, rooted_wand`) carried across Zone 5 Victory into Game `k+1` Zone 1 (`TimeWarp`, `FollowNextZone`, `Scarecrow +44`). |
| **`sec[3]`** | Inter-`Game` `warped_items` | Count `k` followed by `3` ints/item (`kind, x, y`) carried across Zone 5 Victory into Game `k+1` Zone 1 (`TimeWarp`). |
| **`sec[4]`** | `discovered_effects[50]` | 50-bit ever-seen `Effect` flags indexed by `id = 0..=49`. |
| **`sec[5]`** | `artifacts[5]` | 5 owned `ArtifactSlot`s × 8 ints: `[art_id, upg0, upg1, upg2, upg3, r, g, b]` (`-1` when empty; up to 4 upgrades per `Artifact`). |
| **`sec[6]`** | `animal_upgrades[10]` | 10 pre-rolled `Streak` `Animal` upgrades (`u ∈ 0..=99`): `species = u % 5`, `kind = u / 5` (`0..=9` = `Wand`, `10..=19` = Trait). |
| **`sec[7]`** | `artifact_deck[12]` | `[owned_count, total_upgrades_applied, perm[0..10]]`. |
| **`sec[8..=9]`** | Auxiliary | Raw auxiliary metadata (`[0]`). |

**Decoded `GameSave` Header `header_15_19[0..=4]` (`[VERIFIED: oracle #043–#067, fan_quirks, artifact_upgrades]`):**
- `header_15_19[0]` = `reinforcements_spawned`: count of anti-stall `Frog` reinforcements spawned in the current `Zone` (resets to `0` on `Zone` / `SecretZone` entry).
- `header_15_19[1]` = `strong_right_arm_wand`: `-1` when inactive; `0..=5` when armed by `Effect 17` (*Braço Direito Forte*) on `wands[w]`; or **`6` (`Artifact` sentinel)** when armed by an `Artifact` *Braço Forte* upgrade (`LongHand +14`, etc.). Kills non-cornered awake `Ghost`s directly on melee bump, **persists across `Zone` exits**, and clears on melee strike or new `Game`.
- `header_15_19[2]` = `protect_wand`: `-1` when inactive; `0..=5` when armed by `Effect 45` (*Proteger*). **Persists across `Effect 44` (*Instante*)** skipped turns, clears after the next `Animal` phase, and reveals `Protect (45)` on `wands[protect_wand]` if at least one attack is reflected.
- `header_15_19[3]` = `extra_treasures_spawned`: exact **10-`Treasure`-per-`Zone` hard cap** (`MAX_EXTRA_TREASURES = 10`) shared across ALL extra `Treasure` sources (`Rooster` drops, `Golden (39)`, `Duplicate (24)` on `Item`s, `LostTreasure (36)`, `HiddenTreasure (37)`, `ThePillar (38)`, and `Artifact` `Treasure` spawns). Resets to `0` on `Zone` exit or `SecretDoor` entry.
- `header_15_19[4]` = `in_secret_room`: `0` in main `Zone`s `0..=4`, `1` while inside `SecretZone`.

**Decoded Per-Tile & Per-Actor Fields:**
- `tiles[x][y] = (thorns_wand, blood)`: `thorns_wand ∈ {-1, 0..=5}` records the originating `Wand` that placed `Thorns (33)` (enabling delayed `Golden (39)` drops & reveals); `blood ∈ 0..=8` (`0` = clean, `1..=8` = bloodstain sprite).
- `actor.extra[0..=6]`:
  - `[0]` = `asleep` (`0`/`1`)
  - `[1]` = `poison_wand` (`-1` clean, `0..=5` `Wand` index for delayed `Golden (39)` kills, or `50 + species` for `Animal` `WandToxic`)
  - `[2]` = `toxic_counter` (`0..=4` on `Animal`s & `Scarecrow`; `0..=9` on `Wizard`)
  - `[3]` = `friendly` (`0` = `Foe`, `1` = `Friend` via `Mask (6)`, `FrogStatue (4)`, or `Scarecrow (5)`)
  - `[4]` = `drained` (`1` = `Effect 25` *Esgotar* drained or `Animal` `Wand` expended)
  - `[5]` = `ability_uses` (`ExtraWandCharge (17)` 1st cast or `FirstStrikeDouble (15)` 1st strike)
  - `[6]` = `rooted_wand` (`-1` free, `0..=5` `Wizard` `Wand` via `LeftRoot (19)`, or `50 + species` via `Animal` `WandRoot`)

---

## 2. PRNG & Determinism

`[VERIFIED: oracle #003, #004, #006, #008, #009a]`

```text
function next_f32(seed: i32) -> f32:
    seed = (seed * 1664525 + 1013904223) mod 2^32   // wrapping 32-bit Monkey X LCG
    return ((seed >> 8) & 0x00FF_FFFF) / 16777216.0 // uniform float32 in [0.0, 1.0)

function next_index(n: usize) -> usize:
    return Int(next_f32() * n)                      // truncating cast in [0, n)

function shuffle(arr[0..n]):
    for i in 0..n:
        swap(arr[i], arr[next_index(n)])            // Monkey X naive full-range shuffle
```

- **100% Wall-Clock Determinism:** Idle rendering and `Wand` hue shimmer (`hue_raw`, `rgb`) never advance `Seed`.
- **Zero Startup Draws (`M_startup = 0`):** Empty open-board `Wizard` moves consume **exactly 2 LCG draws** per step (`1` player move draw + `1` `Shuffle([Wizard])`).
- **Lazy Floor-`Item` Shimmer:** Every newly spawned floor `Item` draws `1` shimmer float at creation. Cold-loading a `.monkeystate` save also draws `1` lazy shimmer float per on-screen `Item` on Frame 1 of `Load()` (and `1` per cold-loaded `warped_item` on Frame 1 of the next `Zone`).
- **Unified `Animal` Pathfinder RNG:** All 5 `Animal` archetypes share one pathfinder and one persistent `ai_dirs: [Dir; 4]` (initialized `[W, N, E, S]` on app launch and shuffled in-place on every check/pop).

---

## 3. Procedural Generation

### 3.1 Fresh 6-`Wand` Generation & `sample_slot`

`[VERIFIED: oracle #010–#039, wand_sampling.jsonl 1,256/1,256]` (`crates/cinco-core/src/effect.rs`, `step.rs::generate_wand`)

1. **Constraint Graphs (`effect.rs`):**
   - `HARDBAN(earlier, later)`: **207** directed edges (21 symmetric pairs + 165 asymmetric ordering bans), including the complete $K_6$ treasure-economy clique `{18 Energy, 24 Duplicate, 36 LostTreasure, 37 HiddenTreasure, 38 ThePillar, 39 Golden}`.
   - `SOFTBAN(earlier, later)`: **44** directed edges (11 symmetric pairs + 22 directed edges). Every matching edge **always** consumes `1` `next_f32()` draw without short-circuiting (including `HARDBAN`-shadowed edges `21 → 23` and `27 → 23`), setting `ok = false` unless `next_f32() < 1.0 / 3.0`.
   - `GOLDEN_UNLOCK` (19 damage/kill effects, excluding `9 RoosterDeath` since Roosters already drop `Treasure`): `{0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 26, 28, 29, 33, 48, 49}`.
2. **Fresh 6-`Wand` Cross-`Wand` Copy Caps (`wands[0..5]` vs. `wands[5]`):**
   - Active `wands[0..5]` (`charges = 1`) are sampled sequentially top-to-bottom (`slot = 0..5`) sharing one cross-wand counter `cross_counts[50]`:
     - **`max 3`:** `Attack (0)`
     - **`max 1` (10 unique effects):** `{4 Password, 9 RoosterDeath, 24 Duplicate, 25 Drain, 27 TimeWarp, 32 TheExit, 33 Thorns, 46 Identify, 47 Forget, 49 TheEarthquake}`
     - **`max 2`:** all remaining 39 effects
   - `wands[5]` (*Varinha Pessoal*, `Artifact 8`) is sampled **independently** (`cross_counts = None`, `charges = 2`, **`0` revealed slots** until entering `active[0]`, at which point a `5`-draw `Shuffle([0, 1, 2, 3, 4])` reveals `1 + IdentifyUpgrades` slots) (`[VERIFIED: m2_oracle_batch b2_cont_fifth_gem_choose_1, fan_quirks c4_*]`).

```text
function sample_slot(rng, slots[0..5], y, has_upgraded) -> Effect:  // Forget (47), Haruspex+2, TrashRod+73, WandForget
    allow_golden = (y < 4) and (slots[4] in GOLDEN_UNLOCK)           // v1.10 overwrites flag per i > y -> only slots[4] matters!
    pool = []
    for c in 0..50:
        ok = true
        if c == Drain(25) and not has_upgraded: ok = false
        if c == Additional(29) and y == 0:      ok = false
        if c == Golden(39) and not allow_golden: ok = false
        for i in 0..5:
            if c == slots[i]: ok = false
            if i == y: continue
            (earlier, later) = (slots[i], c) if i < y else (c, slots[i])
            if HARDBAN(earlier, later): ok = false
            if SOFTBAN(earlier, later) and rng.next_f32() >= 1.0 / 3.0: ok = false  // never short-circuits!
        if ok: pool.push(c)
    return pool[rng.next_index(pool.len)]
```

*(During fresh sequential generation in `generate_wand`, `slots[4]` does not exist yet so `Golden (39)` is simply excluded at `y == 4`, and `c` is additionally rejected when `cross_counts[c] >= max_cross_wand_copies(c)` for `wands[0..5]`.)*

### 3.2 `Zone` & `SecretZone` Generator (`zone::generate`, `zone::generate_secret`)

`[VERIFIED: levelgen.jsonl 60/60, m2_oracle_batch b2_secret_enter_*]` (`crates/cinco-core/src/zone.rs`)

| Room (`z`) | `WALL_THRESHOLDS (H, V)` | Wave A (`Rnd() < 0.5`) | Wave B (`Rnd() >= 0.5`) | Shortcut Pass (`detour >= 5`) |
|---|---|---|---|---|
| **Zone 1 (`0`)** | `(0.125, 0.125)` | `[S, S, G, L, L]` | `[S, S, S, L, L]` | None (`0` draws) |
| **Zone 2 (`1`)** | `(0.125, 0.375)` | `[S, S, L, L, F]` | `[S, G, L, L, L]` | None (`0` draws) |
| **Zone 3 (`2`)** | `(0.375, 0.375)` | `[S, G, G, F, F]` | `[S, G, L, L, F]` | Open non-`treasure` inner `Wall` w.p. `0.5` (live BFS) |
| **Zone 4 (`3`)** | `(0.375, 0.375)` | `[S, S, G, L, R]` | `[G, L, L, F, F]` | Convert inner `Wall` → `Lock` w.p. `0.5` (repeat until `>= 1`) |
| **Zone 5 (`4`)** | `(0.250, 0.250)` | `[S, L, F, F, R]` | `[S, S, G, R, R]` | None (`0` draws) |
| **`SecretZone` (`5`)** | **`(0.375, 0.250)`** | **`[G, G, G, F, R]`** | **`[G, G, L, F, R]`** | **None (`0` draws; no `SecretDoor`)** |

*(`S` = Shrimp, `G` = Ghost, `L` = Lizard, `F` = Frog, `R` = Rooster.)*

```text
function generate_inner(rng, z, entrance_side, wizard, has_secret):
    exit   = place_door(rng, side != entrance_side, tile != wizard)
    secret = if has_secret: place_door(rng, side not in {entrance_side, exit.side}, tile != wizard)
    (h_walls, v_walls) = init_outer_walls() + sample_inner_walls(Hcol_Vcol, WALL_THRESHOLDS[z])
    repair_connectivity(rng, root=(0,0), target=25, exclude=None)       // shuffles ALL Wall==1 (incl. outer!) in Hcol_Vcol
    wave   = ZONE_WAVES[z][0 if rng.next_f32() < 0.5 else 1]
    for kind in wave:
        pos = sample (Int(Rnd()*5), Int(Rnd()*5)) until free and BFS_dist(wizard, pos) > 2
    key      = Shuffle(col_major_free_non_exit)[0]
    treasure = Shuffle(col_major_argmax(2*d(key,p) + d(wizard,p) + d(exit,p)))[0]
    enclose_open_inner_edges_around(treasure, WallKind::Lock)
    repair_connectivity(rng, root=wizard, target=24, exclude=treasure)  // with Locks impassable
    apply_zone_shortcuts(rng, z, treasure)                              // Zone 3 open / Zone 4 lock / others no-op
```

**`SecretZone` Entry Differences (`artifact::enter_secret_door`, `[VERIFIED: m2_oracle_batch b2_secret_enter_*]`):**
- Stepping through `SecretDoor` (legal iff `keys >= 5`) subtracts `keys -= 5`, clears `secret_door`, sets `in_secret_room = true`, preserves `zone`, resets `action_counter = 25`, `reinforcements_spawned = 0`, `extra_treasures_spawned = 0`, recharges `wands[0..5]`, calls `zone::generate_secret`, draws the locked `Treasure` from **`extra_deck`** (not `zone_deck`), opens the Secret Room modal **before** the 2 `Item` shimmer draws, and decrements `action_counter: 25 -> 24` when the Secret Room modal closes.

---

## 4. Action Space & Turn Resolution Pipeline

`[VERIFIED: turn_basics 52/52, beam 21/21, animal_ai 128/128, effects 155/155, milestone2 26/26, m2_oracle_batch 69/69, fan_quirks 40/40]` (`crates/cinco-core/src/{beam,ai,step,artifact}.rs`)

### 4.1 Action Space
- **Single-`Game` Discrete Actions (`24`):**
  - `Move(Dir)` (`0..=3`): legal iff `wizard.rooted_wand < 0` and either stepping through `Exit`, stepping through `SecretDoor` (`keys >= 5`), or crossing `WallKind::Open` into an in-bounds tile. `WallKind::Lock` is always impassable to `Move`.
  - `Cast { wand: 0..5, dir }` (`4..24`): legal iff `wands[wand].charges > 0` and the edge immediately in front of `Wizard` is `WallKind::Open` leading in-bounds (even with `Penetration (40)`).
- **Milestone-2 Actions:** `UseArtifactTile(Pos)`, `UseArtifactWand(0..5)`, `UseArtifactSlot(0..5)`, `CastPersonalWand(Dir)`, `ChooseModal(0..=2)`.

### 4.2 Player `Move(Dir)` & `Zone` Exit

```text
function step_move(dir):
    if stepping through Exit:       exit_zone(); return
    if stepping through SecretDoor: enter_secret_door(); return
    if actor at next:
        if target is awake Ghost:
            if strong_right_arm_wand >= 0:
                Shuffle(ai_dirs); ghost_fled = false                    // bypasses flee -> instant kill!
            else:
                ghost_fled = try_ghost_flee(target, wizard.pos)         // 1 Shuffle(ai_dirs)
        if ghost_fled:
            next_f32(); wizard.pos = next; collect_item(defer_book=true); apply_wizard_thorns(); skip(target)
        else:
            next_f32()                                                  // melee draw
            dmg = if strong_right_arm_wand >= 0 { strong_right_arm_wand = -1; MAX } else { 1 }
            killed = damage_animal(target, dmg, wake_if_asleep=true)
            if not killed and target.was_asleep: skip(target)           // woken Animal skips counter-attack
    else:
        next_f32(); wizard.pos = next; collect_item(defer_book=true); apply_wizard_thorns()
    auto_unlock_if_treasure_gone()
    tick_wizard_toxic()
    if Playing:
        run_animal_phase(skip_mask)
        if deferred_book: reveal_random_slot()                          // unrev[Int(Rnd()*n)] in wand-major order
        tick_action_counter()
        check_five_gem_offer()
        resolve_wizard_sleep()
```

- **Pickup Rules (`collect_item_at`):**
  - `Key`: `+1` `Score`; if `locked_treasure` active, unlocks all `Lock`s (`locked_treasure = None`), else increments `keys += 1` **capped at `5`** (`+1` `Score` preserved even at `keys == 5`, `[VERIFIED: fan_quirks c2_key_cap_at_5]`).
  - `Gem`: `+1` `Score`, `gems += 1` (5-`Gem` modal checked at turn end).
  - `Potion`: `+1` `Score`, `heal_wizard(1)` (`hp = min(hp + 1, 5)`, cures Wizard `Toxic`).
  - `Book`: `+1` `Score`, reveals 1 uniformly chosen unrevealed slot across `wands[0..5]` (deferred after `Animal` phase on `Move`; immediate on `Collection (35)`, `Teleport (20)`, and `LongHand`).
  - `Chest`: `+5` `Score`.
- **`exit_zone` & Zone 5 Victory Carryover (`[VERIFIED: oracle #048, #053, #054a–d, #065, fan_quirks c4_zone5_exit_victory, c5b]`):**
  1. Appends living `FollowNextZone (19)` `Animal`s and `Scarecrow +44` to `warped_actors`.
  2. If **`zone == 4 && zone_theme == 0`**: adds `score` to `streak_score`, increments `streak += 1`, saves `gems`/`keys` (`sec[0][12..=13]`), `exit` (`sec[0][17..=18]` → opposite `entrance` in Game `k+1` Zone 1), `warped_actors` (`sec[2]`), and `warped_items` (`sec[3]`), clears `strong_right_arm_wand` on new `Game`, and ends with `Outcome::Won`.
  3. Otherwise increments `zone += 1`, runs `zone::generate`, resets `action_counter = 24`, `reinforcements_spawned = 0`, `protect_wand = -1`, `extra_treasures_spawned = 0`, `in_secret_room = false`, preserves `Wizard` `hp`, **`Wizard` `Toxic`**, and **`strong_right_arm_wand`**, recharges `wands[0..5]` (`+1` capped at `1`, or **`6`** with `Savings (34)`), materializes `warped_actors` then `warped_items` via `nearest_free_tile` (minimum Manhattan distance `0..=8`, column-major `Shuffle` tie-break), and draws `2` shimmer floats for the new `Key` and locked `Treasure`.

### 4.3 `Beam` Geometry & Player `Cast` Pipeline

```text
function beam_trace(origin, dir, mods, animal_mask):
    // Priority at any blocked edge:
    //   1. Reflection (42): turn 90° iff exact L-corner (1 perpendicular open, 1 blocked)
    //   2. Penetration (40): pierce inner Wall or Lock (records pierced_mask bit for Demolition / ThePillar)
    //   3. Wrap (41): wrap across outer border (stop before re-entering visited tile / Wizard)
    //   4. Stop (records end_outer if outer border struck)
    // Both 42 outer bounces and 41 outer wraps set touched_outer for Effects 16..=19.
    // Trait 13 (StopBeams) terminates beam on that tile without triggering ShortBeam (43).
    // ShortBeam (43, v1.10): stops on first Animal iff beam would otherwise advance to an unvisited tile;
    //                        reveals ONLY when it actually shortened the beam.
```

**Slot Execution (`step_cast`):**
1. Clears `rooted_wand = -1`, decrements `charges -= 1`, traces `Beam`, reveals any beam modifier (`40..=43`) that actually fired, and snapshots **`initial_beam_had_animals`** and **`initial_end_occupied`** (plus the 5 slot `Effect` IDs).
2. Executes `slots[0..5]` top-to-bottom, tracking `prev_triggered` and `prev_affected_tiles` for `Additional (29)`, revealing slots that triggered (except `Password (4)`, which triggers only if already revealed), and running `auto_unlock_if_treasure_gone` after each slot.
3. If `Golden (39)` dropped a `Treasure`, reveals `Golden`. If `Protect (45)` is on the `Wand`, sets `protect_wand = wand_idx` (persists across `Instant (44)`).
4. Ticks `Wizard` `Toxic`. If `Instant (44)` is on the `Wand` and `>= 1` living `Animal` remains, reveals `Instant`, runs `check_five_gem_offer`, and returns (skipping `Animal` phase and `action_counter`). Otherwise runs `run_animal_phase`, `tick_action_counter`, `check_five_gem_offer`, and `resolve_wizard_sleep`.

### 4.4 Verified `Effect` & Combat Edge Cases

- **`animais` vs. `inimigos` Literal Split (`[VERIFIED: m2_oracle_batch b1_friendly_*]`):**
  - **Strictly `Foe`-only (`is_foe()`, skips `Friend`s & `Scarecrow`):** **`4 Password`**, **`28 TheMirror`** (off-beam victim selection; beam trigger may be a `Friend`), **`29 Additional`**, **`48 ExpensiveKill`**.
  - **ALL non-`Wizard` actors (affects `Friend`s & `Scarecrow` too!):** `0 Attack`, `1 Fire`, `2 Debris`, `3 Explosion`, `10 FinishOff`, `11 Goliath`, `12 OddAndEven`, `13 ExactTarget`, `14 Blood`, `22 Sleep`, `26 Toxic`, `49 TheEarthquake`, and `Haruspex +6`.
- **`Savings (34)` Hard Cap = `6` (`[VERIFIED: m2_oracle_batch b1/b2_eff34_*, artifact_upgrades]`):** `MAX_SAVINGS_CHARGES = 6` (`base 1 + 5`) on both `Zone` exit and `Energy (18)`. `RechargeLantern (2)` rejects wands at `>= 5` `Charge`s — **except** Upgrade `16` (*Poupança*), which charges `Savings` `4 -> 6` and `5 -> 6` (and normal `0 -> 2`).
- **Delayed `Golden (39)` on `Thorns (33)` & `Toxic (26)` (`[VERIFIED: fan_quirks c10a, c10b]`):** `tiles[pos].thorns_wand` and `actor.poison_wand` preserve the originating `Wand` index (`0..=5`). When `Thorns` or `Toxic` kills an `Animal` turns later, if `wands[src]` has `Golden (39)`, it drops a `Treasure` (respecting the 10-cap and free tile) and reveals `Golden (39)` on `wands[src]`.
- **Verified Cast & Beam Quirks (`[VERIFIED: fan_quirks c6–c14e, effects.jsonl]`):**
  - **`ShrimpCocktail (5)`:** Fizzles completely (no kill, no reveal) when `wizard.hp >= 5`; triggers only while `hp < 5`.
  - **`Forget (47)` & `Identify (46)`:** `Forget` on an unrevealed slot and `Identify` on an already-revealed slot both fizzle (`triggered = false`) and do **not** trigger a following `Additional (29)`.
  - **`Thorns (33)`:** Places only on 0-wall tiles that have no thorns AND are **unoccupied by any actor** (`Wizard` or `Animal`).
  - **`[Attack (0), Teleport (20)]`:** `Teleport (20)` checks `initial_end_occupied` snapshotted **before** slot execution — killing an `Animal` on the end tile in an earlier slot does **not** allow `Teleport` onto that tile.
  - **`Penetration (40)` + `Demolition (31)` / `ThePillar (38)`:** Destroys **all** pierced inner `Wall`s along the beam (regardless of slot order), and `ThePillar` triggers behind every pierced isolated inner `Wall` as well as the beam-end isolated `Wall`.
  - **`Fire (1)` & `Debris (2)` on `Reflection (42)`:** `Fire (1)` radiates **only from beam tiles empty of actors** (occupied beam tiles do not radiate sideways). At a `Reflection (42)` L-corner, both `Fire` and `Debris` hit the inside corner tile **twice (`2` dmg)**.
  - **`Duplicate (24)`:** Uses per-step **local post-`Reflection` beam direction** in perpendicular order `[+90° CW, -90° CCW]` (`0` draws if `1` open neighbor, else `next_index(2)`). Enforces the 10-`Treasure` cap on `Item` copies (each copy draws `1` shimmer float).
  - **`LeftRoot (19)`:** Refuses to root (and stays unrevealed) on the last remaining `Charge` across `wands[0..5]`.
  - **`Blood (14)`:** Resets triggering tile's `blood = 1` before `splatter_blood`.
  - **`TeleportOther (21)`:** `Animal`s then `Item`s in beam order; row-major free pool excluding beam, `Wizard` + orthogonal neighbors, and occupied tiles; `Shuffle(pool) -> pool[0]`.
  - **`Polymorph (23)`:** `Animal`s (`next_index(5) != old`, preserving damage taken), then `Item`s (`next_index(5) not in {0, old}`), then deaths of polymorphed `Animal`s.
  - **`TheEarthquake (49)`:** If beam touches `(2, 2)` and `>= 1` on-board non-`Wizard` actor exists, consumes **`18` fixed shake floats** before dealing `1` dmg to every non-`Wizard` actor.
- **Ghost & Sleeping Combat (`[VERIFIED: fan_quirks c5a, c14a–c14e]`):**
  - Hostile `Ghost` attacking awake Friendly `Ghost` **kills it directly** (no flee/push; consumes both attacker & target `ai_dirs` shuffles).
  - Charming a sleeping `Animal` (`Mask (6)` or `FrogStatue (4)`) sets `friendly = true` **without waking it**.
  - Sleeping `Ghost`s **cannot flee**: both `Wizard` melee and Friendly `Ghost` attacks kill a sleeping non-cornered hostile `Ghost` directly.

### 4.5 Actor Turn Phase, Pass 0 `Streak` `Wand`s & Wizard Statuses

`[VERIFIED: animal_ai 128/128, milestone2 26/26, m2_oracle_batch 69/69]` (`crates/cinco-core/src/ai.rs`, `step.rs`)

```text
function step_animals_with_cloak(protect_active, cloak_active, cloak_golden, skip_mask):
    order = [0..actor_len]; Shuffle(order)                              // includes Wizard at index 0
    if cloak_active:
        for id in order where adjacent awake Foe:                       // NO ai_dirs shuffle!
            damage_animal(id, 1, golden=cloak_golden); skip(id)

    // Pass 0: Streak Animal Wands (undrained awake Foes with Wand upgrade 0..=9)
    if active_animal_upgrade_count() > 0:
        for id in order where awake, undrained, Foe, has Wand upgrade:
            Shuffle(ai_dirs)                                            // 1 shuffle per holder
            if select_animal_wand_beam(id, wand_kind, pierce) -> beam:
                fire_animal_wand(id, beam); skip(id)

    // Two faction passes: Foes (friendly=false) first, then Friends (friendly=true)
    for friendly_phase in [false, true]:
        for id in order matching friendly_phase (not skipped):
            res = try_single_actor(id)
            if res == Trapped and unacted same-faction allies remain:
                retry.push(id)
        for id in retry (not skipped):
            try_single_actor(id)

function try_single_actor(id):
    0. Entering reinforcement Frog: step onto entrance.tile() (0 draws), trigger Thorns, return Done
    1. Asleep: wake if open-adjacent to Wizard (0 draws), return Done
    2. Toxic: counter 0->1->2->3->4->0; on 4->0 deal 1 dmg (delayed Golden!) and return Done
    2a. Scarecrow: if upgraded (40..=43), Shuffle(ai_dirs) + 1 fake-Wizard draw on matching adj Foe; return Done
    2b. EatCorpses (12): BEFORE melee & BEFORE Shuffle(ai_dirs)! If on blood and hp < max_hp:
        clear blood, hp += 1, return Done (0 draws; never detours, skips melee even if adjacent to Wizard!)
    3. Adjacent target check (1 Shuffle(ai_dirs)):
        - vs Wizard: if protect_active -> reflect 1 dmg (+ Ghost shuffle, + TeleportAfterAttack if survives)
                     else -> strike (2 dmg on FirstStrikeDouble 1st hit), + Ghost shuffle, + TeleportAfterAttack
        - vs awake Ghost: Ghost kills Ghost (2 shuffles); non-Ghost makes Ghost flee (1 shuffle) & steps in
        - vs other / sleeping Ghost: 1 dmg (+ attacker Ghost shuffle)
    3b. Streak Animal Wand re-check (1 Shuffle(ai_dirs)) in case earlier mover entered LOS
    4. BFS #1 avoiding ally tiles (occ), deferring encountered occ tiles (1 Shuffle(ai_dirs) per popped node)
       - If found: step toward goal (Shy (18) runs BFS normally, then refuses to step adjacent to Wizard)
    5. If BFS #1 failed: check open unblocked neighbor (1 Shuffle(ai_dirs)); if none -> return Trapped
    6. If deferred ally tiles exist: continue BFS #2 through deferred; take free first step else first open dir
    7. Truly walled/locked off: 1 more Shuffle(ai_dirs) and take first open unblocked neighbor
```

- **End-of-Turn Reinforcement Counter (`tick_action_counter`):** Decrements `action_counter`; on `1 -> 0`, increments `reinforcements_spawned = cnt`, resets `action_counter = max(5, 25 - 5 * cnt)` (`20, 15, 10, 5, 5, ...`), and spawns an entering `Frog` (`hp = 3`) in `entrance` (`0` draws).
- **Wizard `Toxic` (`WandToxic`, `2`, `[VERIFIED: m2_oracle_batch a2b–a2e]`):** Ticks `0..=9 -> 0` (deals `1` dmg every **10** player actions), **persists across `Zone` exits**, and is **cured by ANY `Wizard` heal** (`Potion`, `EarthHeal`, `ShrimpCocktail`, `Artifact` heals, or even a foe's `WandHeal` beam — even at `5/5` HP!).
- **Wizard `Sleep` (`WandSleep`, `4`, `[VERIFIED: m2_oracle_batch a3a–a3c]`):** Auto-executes up to **5** full `Animal` + `action_counter` turns, waking immediately upon any `Wizard` HP loss.
- **Blood Splatter (`[VERIFIED: oracle #046, #051b]`):** On a clean tile (`blood == 0`), sets `blood = 1 + Int(Rnd() * 8)`. On a bloody tile, gathers clean orthogonal neighbors in column-major order (`W, N, S, E`), shuffles in-place, and splatters `pool[0]` (falling back to overwriting `pos`).

---

## 5. `Animal` Archetypes (5 Types + `Scarecrow`)

Verbatim official Portuguese prose & English translations in [`spec/tables/animals.toml`](tables/animals.toml).

| Kind | Sound IDs | Portuguese Name | English Name | Max HP | Official Text | Status |
|---:|---|---|---|---:|---|---|
| `0` | `e_hit0`/`e_die0` | O Camarão | The Shrimp | 1 | *"Um crustáceo, delicioso para comer."* | `[VERIFIED: oracle #005, official]` |
| `1` | `e_hit1`/`e_die1` | A Fantasma | The Ghost | 1 | *"Uma alma maligna, foge quando ataca."* | `[VERIFIED: oracle #005, official]` |
| `2` | `e_hit2`/`e_die2` | O Lagarto | The Lizard | 2 | *"Um réptil perigoso e feroz."* | `[VERIFIED: official]` |
| `3` | `e_hit3`/`e_die3` | O Sapo | The Frog | 3 | *"Um anfíbio grande, segue você."* | `[VERIFIED: oracle #001, official]` |
| `4` | `e_hit4`/`e_die4` | O Galo | The Rooster | 4 | *"Um pássaro real, tem tesouro."* | `[VERIFIED: official]` |
| `5` | — | O Espantalho | The Scarecrow | 5 | Friendly decoy spawned by `Artifact 5` | `[VERIFIED: milestone2]` |

*(`Wizard` `O Bruxo` has `kind = -1` and `max_hp = 5`.)*

---

## 6. `Wand` `Effect`s Reference (`0..=49`)

- All **50** official `Wand` `Effect`s (`0..=49`) are stored verbatim in [`spec/tables/effects.toml`](tables/effects.toml) `[VERIFIED: official]`.
- All **50** `Effect`s (`0..=24, 26..=49` single-`Game` + `25 Drain` Milestone 2) are bit-for-bit oracle-verified in [`spec/traces/effects.jsonl`](traces/effects.jsonl), [`spec/traces/beam.jsonl`](traces/beam.jsonl), [`spec/traces/milestone2.jsonl`](traces/milestone2.jsonl), [`spec/traces/m2_oracle_batch.jsonl`](traces/m2_oracle_batch.jsonl), and [`spec/traces/fan_quirks.jsonl`](traces/fan_quirks.jsonl).
- Mandatory v1.10 regression locks `[VERIFIED: official, oracle]`:
  1. **`Raio Curto` (`43`, Short Beam):** Never revealed when not actually shortening the beam.
  2. **`Cogumelos: Tesouro de Um` (`Artifact 6`, Upgrade `55`):** Produces **two** `Treasure`s on a 1-`Animal` hit.

---

## 7. Milestone 2: 5-`Gem` Progression, `Artifact`s (`0..=9`), 80 Upgrades & 20 `Streak` `Animal` Upgrades

Verbatim bilingual tables: [`artifacts.toml`](tables/artifacts.toml), [`artifact_upgrades.toml`](tables/artifact_upgrades.toml), [`animal_upgrades.toml`](tables/animal_upgrades.toml), [`items.toml`](tables/items.toml), [`prose.toml`](tables/prose.toml).

### 7.1 5-`Gem` Stages 1 / 2 / 3 & Exact RGB Contrast Loop (`[VERIFIED: m2_oracle_batch, fan_quirks c3a–c3c]`)

Whenever `gems >= 5` and no modal is open at turn end, `gems -= 5` and `secret_room_modal = false`:

1. **Stage 1 (`owned_count < 5`):** Opens `[deck[2*k], deck[2*k + 1], -1, 0]` (*Escolha um artefato*) and draws two contrasting card RGB triples until both satisfy exact chroma `>= 64` and `L1 >= 128` (verified 28/28 bit-for-bit):
   ```text
   loop:
       c0 = [128 + next_index(128), 128 + next_index(128), 128 + next_index(128)]
       c1 = [128 + next_index(128), 128 + next_index(128), 128 + next_index(128)]
       // chroma(c) = |r - mean| + |g - mean| + |b - mean| >= 64  <=>  |3r-s|+|3g-s|+|3b-s| >= 192
       if chroma(c0) >= 64 and chroma(c1) >= 64 and L1(c0, c1) >= 128: break
   ```
   Choosing `choice ∈ {0, 1}` assigns the `Artifact` to owned slot `k`: if `active` is empty, places it at `active[0]` (`0` draws); otherwise inserts at **`ins = 1 + Int(Rnd() * active.len())`** (never evicting `active[0]`).
2. **Stage 2 (`owned_count == 5`, `>= 1` unmaxed `Artifact`):** Opens the Artifact Upgrade modal (Step 1 `[slot_a, slot_b, -1, 1]` if `>= 2` unmaxed slots, else directly Step 2 `[upg_a, upg_b, slot, 1]`). Closing leaves `action_counter` **unchanged** (unlike Secret Room's `25 -> 24`).
3. **Stage 3 (`owned_count == 5`, all `20/20` upgrades maxed):** Opens `[25, -1, -1, 0]` (*Escolha tesouro*):
   - Card `0` (*Duas Poções*): `heal_wizard(2)`, `+2` `Score`.
   - Card `1` (*Dois Livros*): `2` random slot reveals across `wands[0..5]`, `+2` `Score`.
   - Card `2` (***O Cofre***): **`+5` `Score`**, `0` RNG draws, `gems` & `action_counter` unchanged! *(Contrast with 0-`Artifact` Secret Room `[25, -1, -1, 0]`, where Card `2` is *Duas Gemas*: `+2` `gems`, `+2` `Score`, `ac: 25 -> 24`.)*

### 7.2 Active `Artifact` Queue & Base `Artifact` Rules (`0..=9`)

- **Start-of-`Game` Queue Order (`[VERIFIED: oracle #066, fan_quirks]`):** `Embaralhar` upgrades pin `Haruspex (0)` to `active[0]`, `RechargeLantern (19)` to `active[n-2]`, and `TrashRod (79)` to `active[n-1]`, shuffling the rest in between. Even **without** Upgrade `79`, **`TrashRod (9)` NEVER lands at `active[0]`** whenever `owned_count >= 2`.
- **`PersonalWand (8)` Front-of-Tray Law (`[VERIFIED: m2_oracle_batch, fan_quirks, artifact_upgrades]`):** Starts each `Game` with `2 + SavingsUpgrades` charges and `0` revealed slots. Whenever it enters `active[0]` (via start-of-`Game`, consumption of the preceding `Artifact`, `Trocar`, or `TrashRod`), if `revealed < 1 + IdentifyUpgrades`, runs a `5`-draw `Shuffle([0, 1, 2, 3, 4])` to reveal the deficit.
- **All 10 Base `Artifact`s (`[VERIFIED: milestone2.jsonl 26/26]`):**
  - `0 Haruspex`: reveals `wands[x].slots[y]` for any board tile `(x, y)` (clean, bloody, occupied by `Animal`, or `Wizard` tile; `0` extra draws).
  - `1 LongHand`: collects floor `Item` at `pos` from anywhere on the board.
  - `2 RechargeLantern`: adds `+1` `Charge` to target `wands[0..5]` (rejects wands at `>= 5` `Charge`s unless Upgrade `16`).
  - `3 PermutationSphere`: swaps `Wizard` and `Animal` at `pos` (moving any floor `Item` under the `Animal` to `Wizard`'s former tile).
  - `4 FrogStatue`: sets target `Frog` to `friendly = true` (keeps it asleep if already sleeping).
  - `5 Scarecrow`: spawns friendly `Scarecrow` (`kind = 5`, `hp = 5`) on empty `pos`.
  - `6 Mushrooms`: flood-fills connected `Animal`s from `pos`, dealing `1` dmg to each.
  - `7 EscapeCloak`: passive trigger in `step_animals` right after `Shuffle(order)` when `>= 2` awake adjacent `Foe`s (or `>= 1` at `hp == 1` with Upgrade `56`), reflecting `1` dmg onto each without shuffling `ai_dirs`.
  - `8 PersonalWand`: casts `wands[5]`; discarded when `wands[5].charges == 0`.
  - `9 TrashRod`: restores any previously used owned slot back into `active[0]`.

### 7.3 `Artifact` Upgrades (`0..=79`) — Strict Epistemic Status

#### Live-Oracle Verified Upgrades (`[VERIFIED: artifact_upgrades.jsonl, milestone2.jsonl]`)

- **`Haruspex` (`0..=7`, ALL 8 upgrades live-verified in `artifact_upgrades.jsonl` + `#066`):**
  - `0` (*Embaralhar*): pins `Haruspex` to `active[0]` at `Game` start.
  - `1` (*Tesouro Escondido*): if `pos` has **3** non-open edges, spawns an extra `Treasure` on `pos` (`+1` shimmer, respects 10-cap).
  - `2` (*Esquecer*): re-rolls `wands[x].slots[y]` via `sample_slot` **only if that slot was ALREADY revealed**, then reveals the newly sampled slot (`0` `sample_slot` draws on an unrevealed slot!).
  - `3` (*O Arquivo*): reveals all copies of the revealed `Effect` across active `wands[0..5]` (never `wands[5]`). Combined with Upgrade `2` on an already-revealed slot, reveals copies of **both** the old pre-forget `Effect` AND the newly sampled post-forget `Effect` across `wands[0..5]`!
  - `4` (*Alvo Preciso*): instant-kills any `Animal` on `pos` (Rooster drops `Treasure` + blood); never harms `Wizard`.
  - `5` (*Abrir*): unlocks all `Lock`s (`locked_treasure -> None`).
  - `6` (*O Terremoto*): targeting `(2, 2)` consumes **`18` shake floats** and deals `1` dmg to **all** non-`Wizard` actors (including `Friend`s and `Scarecrow`); off-center is a no-op.
  - `7` (*Curar*): `heal_wizard(1)` (cures Wizard `Toxic`).
- **`LongHand` (`8..=15`, ALL 8 upgrades live-verified in `artifact_upgrades.jsonl`):**
  - `8` (*Morte de Galo*): legal on any `Rooster` tile; if an `Item` already sits under the `Rooster`, collects the existing `Item` first, kills the `Rooster` (spawning its dropped `Treasure` onto `pos`), and immediately collects the dropped `Treasure` too (**both** items collected!).
  - `9` (*Embriaguez*): collecting a `Potion` **fully heals the `Wizard` to `5/5` HP** (and cures Wizard `Toxic`) — does **not** heal `Animal`s or `Scarecrow`.
  - `10` (*Estudo Profundo*): collecting a `Book` **replaces** the 1-slot reveal with revealing **all 5 slots** of one randomly chosen unrevealed active `Wand` (`wands[0..5]`, `1` RNG draw).
  - `11` (*Gema Extra*): collecting a `Gem` stores **`+2` `gems`** (`+1` `Score`, triggering the 5-`Gem` modal if `gems >= 5`).
  - `12` (*Riquezas*): doubles `Score` of the collected `Item` (`Chest`: `+10`, others: `+2`).
  - `13` (*A Chave*): unlocks all `Lock`s if `locked_treasure` is active **AND** increments `keys += 1` (capped at `5`, without adding extra `Score`).
  - `14` (*Braço Forte*): sets `strong_right_arm_wand` (`header_15_19[1]`) to **`6` (`Artifact` sentinel)**, granting instant kill on the next melee strike.
  - `15` (*Trocar*): swaps `active[0]` with another active slot without discarding (triggering `PersonalWand`'s 5-draw reveal if it enters `active[0]`).
- **`RechargeLantern` (`16`, `19`, `23`, live-verified in `artifact_upgrades.jsonl` + `milestone2.jsonl`):**
  - `16` (*Poupança*): adds **`+2` `Charge`s** (charges a `0`-charge normal `Wand` `0 -> 2`, and a `Savings (34)` `Wand` `4 -> 6` or `5 -> 6`, capped at `6`).
  - `19` (*Embaralhar*): pins `RechargeLantern` to `active[n-2]`.
  - `23` (*Instante*): skips the `Animal` phase and `action_counter`.
- **Other Individually Live-Verified Upgrades (`milestone2.jsonl`):**
  - `Scarecrow`: `40` (*Ataca Camarão*, `1` `ai_dirs` shuffle + `1` fake-`Wizard` melee draw), `46` (*Tesouro*).
  - `Mushrooms`: `55` (*Tesouro de Um*: v1.10 **2 `Treasure`s** on 1-`Animal` hit; picks all tiles before shimmers, popping `extra_deck` with center placed at `items[0]`).
  - `EscapeCloak`: `56` (*Amuleto*, triggers at `hp == 1` with `>= 1` adj `Foe`), `59` (*A Saída*), `60` (*Cobrir Caro*, spends `1` `Gem` instead of discarding), `61` (*Dourado*, drops `Treasure` on reflected kills).
  - `TrashRod`: `79` (*Embaralhar*, pins `TrashRod` to `active[n-1]`).

#### Remaining Upgrades & Fresh-`Game` Sync

- **`[IMPLEMENTED — LIVE ORACLE VERIFICATION IN PROGRESS]`** — `Artifact` Upgrades **`17..=79`** *(excluding the individually live-verified Milestone-2 subset `{19, 23, 40, 46, 55, 56, 59, 60, 61, 79}` above)*: implemented in `crates/cinco-core/src/artifact.rs` from verbatim Portuguese prose (`spec/tables/artifact_upgrades.toml`) and covered by unit tests; live Batch D differential oracle verification against `CincoPaus.app` is currently underway in `spec/traces/artifact_upgrades.jsonl`.
- **`[OPEN]`** — End-to-end exact Title-Menu-to-Zone-1 fresh-`Game` RNG draw sequence replay (individual generators — `Wand` slot sampling, `Zone` levelgen, turn execution, modals, and Streak queue transitions — are each bit-for-bit verified, while the single combined Title-Menu bootstrap draw order awaits live trace capture).

### 7.4 All 20 `Streak` `Animal` Upgrades & `Effect 25` (*Esgotar* / Drain)

`[VERIFIED: milestone2.jsonl, m2_oracle_batch.jsonl 69/69]` (`crates/cinco-core/src/ai.rs`, `state.rs`)

- **Unlock Schedule:** `active_upgrades = ((streak + 1) / 5).min(10)` (`0` on Games `1–4`; `1` on Game `5`, unlocking `Effect 25` *Esgotar*; ..., `10` on Game `50+`). Each of the 5 species receives 1 `Wand` (`0..=9`) and 1 Trait (`10..=19`) across the shuffled 10-entry schedule (`sec[6]`).
- **`Effect 25` (*Esgotar* / Drain):** Sets `drained = true` (`extra[4] = 1`) on any non-drained `Animal` on the `Beam` carrying `>= 1` active `Streak` upgrade, stripping both its `Wand` and Trait.

| ID | Category | Canonical Name | Exact Verified Rule |
|---:|---|---|---|
| `0` | `Wand` | `WandAttack` | LOS to `Wizard`; deals `1` dmg to `Wizard`. |
| `1` | `Wand` | `WandHeal` | **Off-LOS:** fires down first `ai_dirs` beam containing an injured ally (never solely for self/full-HP); heals every actor on beam `+1` HP (including `Wizard`, curing Wizard `Toxic`). |
| `2` | `Wand` | `WandToxic` | LOS to `Wizard`; applies 10-action Wizard `Toxic` (`poison_wand = 50 + species`). |
| `3` | `Wand` | `WandShrimp` | **Off-LOS:** fires down first `ai_dirs` beam whose end tile is unoccupied; spawns a `Shrimp` there. |
| `4` | `Wand` | `WandSleep` | LOS to `Wizard`; applies 5-turn auto-skip Wizard `Sleep` (wakes on any HP loss). |
| `5` | `Wand` | `WandForget` | LOS to `Wizard`; re-rolls `wands[wiz.x].slots[wiz.y]` via `sample_slot` (`revealed = false`). |
| `6` | `Wand` | `WandRoot` | LOS to `Wizard`; sets `rooted_wand = 50 + species` (cleared on next `Wand` cast). |
| `7` | `Wand` | `WandTeleport` | LOS to `Wizard`; walks beam tile-by-tile, teleporting every `Actor` (excl. beam & caster's adj) and `Item` (excl. caster's adj & items) via **`1` RNG draw** each in row-major free pool. |
| `8` | `Wand` | `WandCollection` | **Off-LOS:** fires down first `ai_dirs` beam containing any `Item`, permanently destroying all `Item`s on beam (`Potion` heals caster `+1` HP; unlocks `Lock`s if locked `Treasure` is destroyed). |
| `9` | `Wand` | `WandDiscardArtifact` | LOS to `Wizard`; pops `active[0]` (triggering `PersonalWand` front reveal if newly exposed). |
| `10` | Trait | `GhostOnDeath` | Spawns a `Ghost` on death (protected from later slots of the same `Wand` cast; skips spawn turn). |
| `11` | Trait | `PhaseWalls` | Ignores inner `Wall`s and `Lock`s for movement and adjacent attacks. |
| `12` | Trait | `EatCorpses` | Start-of-turn priority over melee & before `Shuffle(ai_dirs)` (`0` draws): if injured on blood, eats blood (`+1` HP) and skips turn; never eats at full HP, never detours. |
| `13` | Trait | `StopBeams` | Terminates player `Beam`s on this `Animal`'s tile without triggering `ShortBeam (43)`. |
| `14` | Trait | `WandPiercesWalls` | This species's `Animal` `Wand` beams pierce inner `Wall`s and `Lock`s. |
| `15` | Trait | `FirstStrikeDouble` | First melee strike against `Wizard` deals `2` dmg (`extra[5]: 0 -> 1`). |
| `16` | Trait | `TeleportAfterAttack` | After attacking `Wizard` (including surviving a `Protect` reflection), teleports via **`1` RNG draw** to a free row-major tile. |
| `17` | Trait | `ExtraWandCharge` | Grants a 2nd `Animal` `Wand` cast (`extra[5]: 0 -> 1`, then `extra[4]: 0 -> 1`). |
| `18` | Trait | `Shy` | Runs BFS normally, then refuses to step onto any tile open-adjacent to `Wizard`. |
| `19` | Trait | `FollowNextZone` | Appends living holder to `warped_actors` on `exit_zone` (including across Zone 5 Victory into Game `k+1`). |
