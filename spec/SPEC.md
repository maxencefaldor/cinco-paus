# *Cinco Paus* v1.10 (`1.91`) — Formal Game Specification

> **Epistemic Discipline Rule:** Every rule in this specification and in `crates/cinco-core` carries an explicit provenance tag grounded in `CincoPaus.app` v1.10 (`CFBundleShortVersionString = "1.91"`). Nothing is presented as verified unless confirmed from official game prose or a passing bit-for-bit differential oracle trace in [`spec/traces/`](traces/) (**`1,096 / 1,096` (100.000%)** `full_step_parity` live traces across all 16 trace suites — including adversarial Wave 1 & Wave 2, Pillar/Hidden terrain, effect combo, engine control, and high-streak terrain traces — plus **`1,256 / 1,256`** `wand_sampling` and **`60 / 60`** `levelgen` traces across all 50 `Effect`s, all 5 `Animal`s, all 5 `Zone`s + `SecretZone`, all 10 `Artifact`s, all `80 / 80` `Artifact` upgrades, and all `20 / 20` `Streak` `Animal` upgrades).
>
> **Canonical Ontology (`AGENTS.md`):** `Game` (*jogo*), `Zone` (*zona*), `Wizard` (*O Bruxo*), `Animal` (*animal*), `Friend` / `Foe` (*amigo* / *inimigo*), `Wand` (*varinha*), `Effect` (*efeito*), `Charge` (*carga*), `Beam` (*raio*), `Wall` / `Lock` (*parede* / *obstrução*), `Door` (*porta*), `Thorns` (*espinhos*), `Item`, `Treasure` (*tesouro*), `Artifact` (*artefato*), `Health` (*saúde*), `Action` (*ação*), `Score` (*pontos*), `Streak`.

## Status Tags

- `[VERIFIED: official]` — Confirmed directly from `CincoPaus.app` v1.10 official release notes or live in-game prose (`spec/tables/*.toml`).
- `[VERIFIED: oracle ...]` — Confirmed bit-for-bit (every board field and exact 32-bit Monkey X LCG `Seed`) against live `CincoPaus.app` v1.10 via permanent `(before, actions, after)` traces in `spec/traces/*.jsonl`.
- `[OPEN]` — End-to-end exact RNG sync not yet verified against live `CincoPaus.app`.

---

## 1. Core State Model & `.monkeystate` Serialization

### 1.1 High-Level Entities
- **Board:** 5×5 grid per `Zone`, `x ∈ 0..5`, `y ∈ 0..5`, `(0, 0)` top-left (`[VERIFIED: oracle #005, #007b]`). Cardinal `Dir` encoding matches `Door` sides: `0 = West`, `1 = North`, `2 = East`, `3 = South`.
- **`Game` (*Jogo*):** 5 main `Zone`s (`zone = 0..=4`) plus optional `SecretZone` (`in_secret_room = 1`, which preserves `zone` without incrementing it). Stepping through `Exit` triggers **Victory (`Outcome::Won`)** iff **`zone == 4 && zone_theme == 0`** (`zone_theme = (zone + 1) % 5`) (`[VERIFIED: official, fan_quirks c4_zone5_exit_victory]`).
- **`Wizard` (`O Bruxo`):** `kind = -1`, `max_hp = 5`, position `(x, y)`, `Health`, `asleep`, `poisoned`/`poison_wand`/`toxic_counter`, `rooted_wand`, `gems`, `keys (0..=5)`, `Score` (`[VERIFIED: oracle #001, #005]`).
- **Non-`Wizard` Actors:**
  - 5 `Animal` archetypes (`kind = 0..=4`: `Shrimp`, `Ghost`, `Lizard`, `Frog`, `Rooster`) with `friendly: bool` (`false` = `Foe`, `true` = `Friend`) (`[VERIFIED: official, oracle #001–#005]`).
  - `Scarecrow` (*Espantalho*, `kind = 5`, `max_hp = 5`, `friendly = true`), spawned by `Artifact 5` (`[VERIFIED: milestone2, oracle #068–#070]`).
- **`Wand`s:** 5 active `Wand`s (`wands[0..=4]`) + 1 extra `Wand` (`wands[5]` for `Artifact 8` *Varinha Pessoal*), each carrying 5 top-to-bottom `Effect` slots `(effect, revealed)`, `charges`, `sprite`, 6 RGB bytes, and visual float `hue_raw` (`[VERIFIED: oracle #001, #009b, #010]`).
- **`Item`s & `Treasure` Bags:** 5 floor `Item` kinds: `0 = Key`, `1 = Gem`, `2 = Potion`, `3 = Book`, `4 = Chest` (`[VERIFIED: official, oracle #012]`).
  - `extra_deck` (`deck_a`): shuffled 5-bag of `Treasure`s (`{1, 2, 3, 4}`, excluding `Key`). When empty, refills with `Shuffle([1 + Int(Rnd() * 4), 1, 2, 3, 4])` (`[VERIFIED: oracle #043b]`).
  - `zone_deck` (`remaining_themes`): per-`Game` bag initialized as `Shuffle([1, 2, 3, 3, 4])` (`Gem, Potion, Book, Book, Chest`), popped once per main `Zone` for the locked `Treasure`.

### 1.2 Lossless `.monkeystate` 10-Section Schema (`[VERIFIED: oracle #001–#070]`)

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
| **`sec[8]`** | `offered_upgrades` | `[count, id_0, ...]` — Streak-wide list of all non-`PersonalWand` `Artifact` upgrade IDs (`0..=79`) already offered in Upgrade Step 2 modals (**both chosen AND declined**). Every subsequent offer shuffles only unoffered IDs (`8 -> 6 -> 4 -> 2` draws across the 4 upgrade tiers), so a declined upgrade can never reappear in the same `Streak` (`[VERIFIED: rt_art_28, rt_art_31]`). |
| **`sec[9]`** | Auxiliary | Raw auxiliary metadata (`[0]`). |

**Decoded `GameSave` Header `header_15_19[0..=4]` (`[VERIFIED: oracle #043–#070]`):**
- `header_15_19[0]` = `reinforcements_spawned`: count of anti-stall `Frog` reinforcements spawned in the current `Zone` (resets to `0` on `Zone` / `SecretZone` entry).
- `header_15_19[1]` = `strong_right_arm_wand`: `-1` when inactive; `0..=5` when armed by `Effect 17` (*Braço Direito Forte*) on `wands[w]`; or **`6 + owned_slot` (`6..=10`)** unified `Artifact` source sentinel when armed by any of the 6 `Artifact` *Braço Forte* upgrades (`14 LongHand`, `21 RechargeLantern`, `30 PermutationSphere`, `32 FrogStatue`, `63 EscapeCloak`, `76 TrashRod`). Kills non-cornered awake `Ghost`s directly on melee bump, **persists across `Zone` exits**, and clears on melee strike or new `Game`.
- `header_15_19[2]` = `protect_wand`: `-1` when inactive; `0..=5` when armed by `Effect 45` (*Proteger*). **Persists across `Effect 44` (*Instante*)** skipped turns, clears after the next `Animal` phase, reveals `Protect (45)` on `wands[protect_wand]` if at least one attack is reflected, and triggers `Effect 39` (*Dourado*) on `wands[protect_wand]` when a reflected attack kills an attacker (`[VERIFIED: w2_sys_37]`).
- `header_15_19[3]` = `extra_treasures_spawned`: exact **10-`Treasure`-per-`Zone` cap** (`MAX_EXTRA_TREASURES = 10`) shared across ALL extra `Treasure` sources (`Rooster` drops, `Golden (39)`, `Duplicate (24)` on `Item`s, `LostTreasure (36)`, `HiddenTreasure (37)`, `ThePillar (38)`, and `Artifact` `Treasure` spawns; note `Mushrooms +53` checks `< 10` once and then spawns all 5, capable of crossing `7 -> 12` up to `9 -> 14`). Resets to `0` on `Zone` exit or `SecretDoor` entry.
- `header_15_19[4]` = `in_secret_room`: `0` in main `Zone`s `0..=4`, `1` while inside `SecretZone`.

**Decoded Per-Tile & Per-Actor Fields:**
- `tiles[x][y] = (thorns_wand, blood)`: `thorns_wand ∈ {-1, 0..=5}` records the originating `Wand` that placed `Thorns (33)` (enabling delayed `Golden (39)` drops & reveals); `blood ∈ 0..=8` (`0` = clean, `1..=8` = bloodstain sprite).
- `actor.extra[0..=6]`:
  - `[0]` = `asleep` (`0`/`1`)
  - `[1]` = `poison_wand` (`-1` clean; `0..=5` `Wand` index for delayed `Golden (39)` kills; **`6 + owned_slot` (`6..=10`)** for `Artifact` `O Tóxico` upgrades `26` & `50`; or `50 + species` for `Animal` `WandToxic`)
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
- **Lazy Floor-`Item` Shimmer:** Every newly spawned floor `Item` draws `1` shimmer float at creation. Cold-loading a `.monkeystate` save also draws `1` lazy shimmer float per on-screen `Item` on Frame 1 of `Load()` (and `1` per cold-loaded `warped_item` on Frame 1 of the next `Zone`, alongside the new `Key` and locked `Treasure` shimmers before `check_five_gem_offer`, `[VERIFIED: w2_modal_08]`).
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
   - `wands[5]` (*Varinha Pessoal*, `Artifact 8`) is sampled **independently** (`cross_counts = None`, `charges = 2`, **`0` revealed slots** until entering `active[0]`, at which point a single `5`-draw `Shuffle([0, 1, 2, 3, 4])` reveals `1 + count(64..=67)` slots) (`[VERIFIED: m2_oracle_batch, fan_quirks, oracle #068–#070]`).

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

**`SecretZone` Entry Differences (`artifact::enter_secret_door`, `[VERIFIED: m2_oracle_batch b2_secret_enter_*, rt_art_27, rt_art_28, rt_art_31]`):**
- Stepping through `SecretDoor` (legal iff `keys >= 5`) first carries living non-entering `FollowNextZone (19)` `Animal`s into `warped_actors` (**excluding** `Scarecrow +44`, which stays behind when entering a `SecretZone`), subtracts `keys -= 5`, clears `secret_door`, sets `in_secret_room = true`, preserves `zone`, resets `action_counter = 25`, `reinforcements_spawned = 0`, `extra_treasures_spawned = 0`, recharges `wands[0..5]` (not `wands[5]`), calls `zone::generate_secret`, draws the locked `Treasure` from **`extra_deck`** (not `zone_deck`), materializes `warped_actors` & `warped_items` **before** opening the Secret Room modal and **before** the 2 `Item` shimmer draws, and decrements `action_counter: 25 -> 24` when the Secret Room modal closes (immediately checking `check_five_gem_offer` on Upgrade Step 2 completion too!).
- Exiting a `SecretZone` (`in_secret_room == 1`): advances to `zone + 1` (clearing `in_secret_room = false`), or triggers Game Victory (`Outcome::Won`) directly when `zone >= 4` (`[VERIFIED: rt_art_29, rt_art_30]`).

---

## 4. Action Space & Turn Resolution Pipeline

`[VERIFIED: 1,096 / 1,096 bit-for-bit traces across all 16 full_step_parity suites — turn_basics (52), beam (21), animal_ai (128), effects (156), milestone2 (26), m2_oracle_batch (69), fan_quirks (40), artifact_upgrades (120), full_game_replay (6), fuzz_adversarial (288), fuzz_live_games (67), pillar_hidden_terrain (37), weird_effect_combos (35), redteam_wave2 (40), engine_controls (6), high_streak_terrain (5) — and 65+ continuous unsynced live GOFAI/random games (2,025+ live turns)]` (`crates/cinco-core/src/{beam,ai,step,artifact}.rs`)

### 4.1 Action Space
- **Single-`Game` Discrete Actions (`24`):**
  - `Move(Dir)` (`0..=3`): legal iff `wizard.rooted_wand < 0` and either stepping through `Exit`, stepping through `SecretDoor` (`keys >= 5`), or crossing `WallKind::Open` into an in-bounds tile. `WallKind::Lock` is always impassable to `Move`.
  - `Cast { wand: 0..5, dir }` (`4..24`): legal iff `wands[wand].charges > 0` and the edge immediately in front of `Wizard` is `WallKind::Open` leading in-bounds (even with `Penetration (40)`).
- **Milestone-2 Actions:** `UseArtifactTile(Pos)`, `UseArtifactWand(0..5)`, `UseArtifactSlot(0..5)`, `CastPersonalWand(Dir)`, `ChooseModal(0..=2)`.

### 4.2 Player `Move(Dir)`, Auto-Unlock & `Zone` Exit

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
            next_f32(); apply_animal_thorns_skipping_spawn(target, gdest); wizard.pos = next; collect_item(defer_book=true); apply_wizard_thorns(); skip(target)
        else:
            next_f32()                                                  // melee draw
            dmg = if strong_right_arm_wand >= 0 { strong_right_arm_wand = -1; MAX } else { 1 }
            killed = damage_animal_skipping_spawn(target, dmg, wake_if_asleep=true) // GhostOnDeath skips spawn turn!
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

- **Auto-Unlock Law (`auto_unlock_if_treasure_gone`, `[VERIFIED: oracle #068–#070]`):** Unlocks all `Lock`s (`locked_treasure = None`) whenever `item_at(locked_treasure).is_none()` **OR `locked_treasure` becomes reachable from `Wizard` over `WallKind::Open` edges without crossing any `Lock`** (e.g., via `Demolition (31)` or `PermutationSphere (3)`!).
- **Pickup Rules (`collect_item_at`):**
  - `Key`: `+1` `Score`; if `locked_treasure` active, unlocks all `Lock`s (`locked_treasure = None`), else increments `keys += 1` **capped at `5`** (`+1` `Score` preserved even at `keys == 5`, `[VERIFIED: fan_quirks c2_key_cap_at_5]`).
  - `Gem`: `+1` `Score`, `gems += 1` (5-`Gem` modal checked at turn end).
  - `Potion`: `+1` `Score`, `heal_wizard(1)` (`hp = min(hp + 1, 5)`, cures Wizard `Toxic`).
  - `Book`: `+1` `Score`, reveals 1 uniformly chosen unrevealed slot across `wands[0..5]`. Deferred until right after `Shuffle(order)` in `step_animals` (or immediately if `Instant` skips the `Animal` phase) on `Move`, unified end-of-cast `Wizard` pickup (`Teleport`, `Duplicate`, `ThePillar`), and unified end-of-artifact `Wizard` pickup (`Haruspex +1`, `FrogStatue +37`, `[VERIFIED: w2_beam_28, w2_beam_39, w2_art_13, w2_art_14]`); immediate mid-action on `Collection (35)` and `LongHand`.
  - `Chest`: `+5` `Score`.
- **`exit_zone` & Zone 5 Victory Carryover (`[VERIFIED: oracle #048, #053, #054a–d, #065, fan_quirks c4_zone5_exit_victory, c5b, artifact_upgrades d_art8_zone_exit_*, rt_stk_28, rt_stk_29, w2_modal_08]`):**
  1. Appends living **non-entering** `FollowNextZone (19)` `Animal`s and `Scarecrow +44` to `warped_actors` in **reverse actor index order** `(1..actor_len).rev()` (`entering` reinforcements are never carried).
  2. If **`zone == 4 && zone_theme == 0`**: adds `score` to `streak_score`, increments `streak += 1`, saves `gems`/`keys` (`sec[0][12..=13]`), `exit` (`sec[0][17..=18]` → opposite `entrance` in Game `k+1` Zone 1), `warped_actors` (`sec[2]`), and `warped_items` (`sec[3]`), clears `strong_right_arm_wand` on new `Game`, and ends with `Outcome::Won`.
  3. Otherwise increments `zone += 1`, runs `zone::generate`, resets `action_counter = 24`, `reinforcements_spawned = 0`, `protect_wand = -1`, `extra_treasures_spawned = 0`, `in_secret_room = false`, preserves `Wizard` `hp`, **`Wizard` `Toxic`**, and **`strong_right_arm_wand`**, recharges active `wands[0..5]` (`+1` capped at `1`, or **`6`** with `Savings (34)`; **`wands[5]` *PersonalWand* does NOT recharge on `Zone` exit**), materializes `warped_actors` then `warped_items` via `nearest_free_tile` (minimum Manhattan distance `0..=8`, column-major `Shuffle` tie-break), draws `2` shimmer floats for the new `Key` and locked `Treasure` (plus any cold-loaded `warped_items` shimmers), and immediately calls `check_five_gem_offer` (opening the 5-`Gem` modal on `Zone` entry if a warped `Gem` collected on `new_wiz_pos` crossed `5` `Gem`s, `[VERIFIED: w2_modal_08]`).

### 4.3 `Beam` Geometry & Player `Cast` Pipeline

```text
function beam_trace(origin, dir, mods, animal_mask):
    // Visited state is tracked per `(tile, axis)` (`Horizontal = 1`, `Vertical = 2`, with `origin`
    // blocking both axes `0x03`), so a reflected or wrapped beam may cross an earlier beam tile
    // perpendicularly (`[VERIFIED: live g004_202704_t011, pht_35]`), while stopping before
    // re-entering `origin` or any tile along the same OR opposite direction — aborting as
    // `STEP_STOPPED` WITHOUT triggering or revealing `Penetration`, `Wrap`, or `Reflection`
    // (`[VERIFIED: pht_17, pht_18, pht_36, w2_beam_29]`).
    // Priority at any blocked edge leaving `(cur, dir)`:
    //   1. Reflection (42): turn 90° iff exact L-corner (1 perpendicular open, 1 blocked) -> STEP_REFLECTION
    //   2. Penetration (40): pierce inner Wall or Lock -> STEP_PENETRATION
    //   3. Wrap (41): wrap across outer border -> STEP_WRAP
    //   4. Stop -> STEP_STOPPED
    // Outer-border contacts from Reflection bounces, Wrap crossings, and Stops all update:
    //   - `touched_outer` (for Effects 16..=19) and `north_hit_col` (for Energy 18)
    //   - `last_outer: Option<(Pos, Dir)>` (for TheExit 32, `[VERIFIED: live g001_202741_t000]`)
    // Trait 13 (StopBeams) terminates beam on that tile without triggering ShortBeam (43).
    // ShortBeam (43, v1.10): stops on first Animal iff beam would otherwise advance to an unvisited
    //                        `(tile, axis)` state -> STEP_SHORT (reveals ONLY when it shortened the beam).
```

**Slot Execution (`step_cast`):**
1. **Pre-beam (`Phase 0`):** Clears `rooted_wand = -1`, decrements `charges -= 1`, runs pre-beam meta effects at `wiz_pos` in strict two-pass order — **all `Forget (47)` slots first, then all `Identify (46)` slots** (`[VERIFIED: ec_01, ec_02]`) — before `slot_effects` is snapshotted (so `Forget` can mutate geometry modifiers, `Instant`, or itself on the same cast, `[VERIFIED: ec_03, ec_04]`), traces `Beam`, snapshots `initial_beam_had_animals` and `slot_effects[0..5]`, and fires trailing `Additional (29)` after any triggered pre-beam `Forget`/`Identify`.
2. **Beam-start edge (`Phase 2a`):** Runs `Build (30)` at `(wiz_pos, dir)` (+ trailing `Additional`), BEFORE any downstream `Demolition (31)` removes walls.
3. **Live beam walk & unified step-exit loop (`Phase 2b`):**
   - Checks the beam-entry edge `(wiz_pos, dir)` if blocked (e.g. just built by `Build (30)`) for `Debris (2)`, `ThePillar (38)`, and trailing `Additional (29)` (`[VERIFIED: live g003_t012, g005_202725_t005]`).
   - Walks `step_idx = 0..beam_len` at `(pos, step_dir)`:
     1. **On-tile effects (`slots[0..5]`):** Executes tile effects (`Attack`, `Fire`, `Debris`, `Password`, `ShrimpCocktail`, `Mask`, species deaths, `FinishOff`, `Goliath`, `OddAndEven`, `ExactTarget`, `Blood`, `TeleportOther`, `Sleep`, `Polymorph`, `Duplicate`, `Drain`, `Toxic`, `TimeWarp`, `TheMirror`, `Thorns`, `Collection`, `HiddenTreasure`, `ExpensiveKill`, `TheEarthquake`, and `Additional` excluding ONLY `Some(pos)` — off-beam `Fire`/`Debris` victims are NOT excluded!). Note: `Drain (25)` triggers trailing `Additional (29)` **once per drained upgrade** (`0..=2`, `[VERIFIED: rt_cast_10]`); lethal `Polymorph` marks `killed_mask` (`rt_cast_28`); `Duplicate` resolves `Thorns` on `Animal` clones (`rt_cast_24`) while any `Item` cloned onto `wiz_pos` waits for unified end-of-cast `Wizard` pickup (`w2_beam_28`); `TheEarthquake` sweeps in **reverse actor index order** (`rt_cast_27`).
     2. **Unified step-exit & end-of-beam loop (`slots[0..5]`):** Whenever `step_mods(step_idx) != 0 || outer_side.is_some() || is_end`, snapshots `end_blocked` (`non_wizard_at(pos) || killed_mask`) and `end_explosion_armed` (`has_explosion_target(pos)`) BEFORE the `0..5` slot pass, and executes in one unified pass (with `exclude_tile = Some(pos)`): `Demolition (31)` and `ThePillar (38)` on `hit_edge_at(step_idx) || is_end` (so `ShortBeam + Penetration` stopping before an isolated wall still triggers both, `[VERIFIED: ec_32]`), triggered beam modifiers (`Penetration`, `Wrap`, `Reflection`, `ShortBeam`), live per-step outer-border effects (`EarthHeal (16)`, `StrongRightArm (17)`, `Energy (18)`, `LeftRoot (19)`, `TheExit (32)` — firing live on the exact step an outer border is touched, `[VERIFIED: rt_cast_01, rt_cast_21]`), end-of-beam effects on `is_end` (`Explosion (3)` gated by `end_explosion_armed`, `NewShrimp (15)` and `Teleport (20)` gated by `!end_blocked` so `[NewShrimp, Teleport]` co-locate in either order and `NewShrimp` immediately triggers landing `Thorns`, `LostTreasure (36)` — `[VERIFIED: ec_05..ec_11, ctrl_03]`), and trailing `Additional (29)`. Corpses killed earlier in the same cast (`killed_mask`) still block both `Teleport (20)` and `NewShrimp (15)` (`[VERIFIED: live g001_202721_t005, c9]`).
4. **Breadth-first death cleanup & unified end-of-cast pickup (`Phase 3`):** Finalizes kills in a **breadth-first FIFO queue** (`splatter_blood`, Rooster/`Golden` drops, `GhostOnDeath` spawn with `skip_mask`, `Scarecrow +45` blast deaths queued to the back with `allow_golden = false`, removal — `[VERIFIED: w2_beam_40]`). Reveals `Golden (39)` if it dropped a `Treasure`, arms `protect_wand = wand_idx` if `Protect (45)` is present (persists across `Instant (44)`), runs **unified end-of-cast `Wizard` pickup** on the `Wizard`'s final tile (collecting `Duplicate`, `ThePillar`, or `Teleport` items there and deferring `Book` reveal until right after `Shuffle(order)`, `[VERIFIED: w2_beam_28, w2_beam_39]`), pops `PersonalWand` (`wands[5]`) immediately when its final charge drops to `0` (`[VERIFIED: rt_art_25]`), runs deferred `Wizard` mortality check (`apply_wizard_thorns` defers `Outcome::Lost`, so `EarthHeal (16)` or `PermutationSphere +24` can rescue a 1-HP `Wizard` who stepped on `Thorns`, `[VERIFIED: rt_cast_21, rt_art_11]`), and runs `auto_unlock_if_treasure_gone`.
5. **Turn handoff:** If `Instant (44)` is on the `Wand` and at least one non-`Scarecrow` `Animal` would actually act (`animal_can_act`: not in `skip_mask`, and either unblocked `entering`, `poisoned`, waking from pre-existing `asleep`, or awake with a passable edge / `PhaseWalls` / `EatCorpses` on blood — `[VERIFIED: live g004_202784_t005, rt_ai_06]`), reveals `Instant`, runs deferred `Book` reveal and `check_five_gem_offer`, and returns (skipping `Wizard` `Toxic`, `Animal` phase, and `action_counter`, `[VERIFIED: rt_art_01]`). Otherwise ticks `Wizard` `Toxic`, runs `run_animal_phase`, re-runs `auto_unlock_if_treasure_gone`, `tick_action_counter`, `check_five_gem_offer`, and `resolve_wizard_sleep` (waking the `Wizard` also wakes open-adjacent sleeping `Foe`s, `[VERIFIED: rt_stk_25]`).

### 4.4 Verified `Effect` & Combat Edge Cases

- **`animais` vs. `inimigos` Literal Split (`[VERIFIED: m2_oracle_batch b1_friendly_*]`):**
  - **Strictly `Foe`-only (`is_foe()`, skips `Friend`s & `Scarecrow`):** **`4 Password`**, **`28 TheMirror`** (off-beam victim selection; beam trigger may be a `Friend`), **`29 Additional`**, **`48 ExpensiveKill`**.
  - **ALL non-`Wizard` actors (affects `Friend`s & `Scarecrow` too!):** `0 Attack`, `1 Fire`, `2 Debris`, `3 Explosion`, `10 FinishOff`, `11 Goliath`, `12 OddAndEven`, `13 ExactTarget`, `14 Blood`, `22 Sleep`, `26 Toxic`, `49 TheEarthquake`, and `Haruspex +6`.
- **`Savings (34)` Hard Cap = `6` (`[VERIFIED: m2_oracle_batch b1/b2_eff34_*, oracle #068–#070]`):** `MAX_SAVINGS_CHARGES = 6` (`base 1 + 5`) on `Zone` exit, `Energy (18)`, and `RechargeLantern`. Non-`Savings` wands recharge only at `charges == 0` (`0 -> 1`, or `0 -> 2` with `RechargeLantern +16`); `Savings` wands recharge up to `6` (`4 -> 6` and `5 -> 6` with `RechargeLantern +16`).
- **Delayed `Golden (39)` on `Thorns (33)`, `Toxic (26)`, & `Protect (45)` (`[VERIFIED: fan_quirks c10a, c10b, w2_sys_37]`):** `tiles[pos].thorns_wand`, `actor.poison_wand`, and `state.protect_wand` preserve the originating `Wand` index (`0..=5`). When `Thorns`, `Toxic`, or a reflected `Protect` strike kills an `Animal`, if `wands[src]` has `Golden (39)`, it drops a `Treasure` (respecting the 10-cap and free tile) and reveals `Golden (39)` on `wands[src]`. (`Artifact`-sourced `Toxic` sets `poison_wand = 6 + owned_slot`, outside `0..=5`.)
- **Verified Cast & Beam Quirks (`[VERIFIED: fan_quirks c6–c14e, effects.jsonl, fuzz_live_games.jsonl, weird_effect_combos.jsonl, redteam_wave2.jsonl, engine_controls.jsonl]`):**
  - **`Fire (1)` & `Debris (2)` (`[VERIFIED: fan_quirks c13a–c13c, live g001_202781_t036, g003_202803_t020, g005_202725_t005]`):** `Fire (1)` radiates strictly along the two perpendicular sides (`step_dir.perp()`) from beam tiles empty of living actors AND just-killed `hp == 0` corpses (`killed_mask`) — and **CAN** hit Animals on another arm of a `Reflection`/`Wrap` beam! `Debris (2)` radiates across **all 4** blocking edges (`Dir::ALL`) around every beam tile (including behind pierced walls and across the beam-entry edge after `Build (30)`). At a `Reflection (42)` L-corner, both hit the inside corner tile twice (`2` dmg).
  - **`Explosion (3)` (`[VERIFIED: live g002_t007, g001_202801_t038, ec_08..ec_11, ctrl_03]`):** Pre-checks `end_explosion_armed` (any actor or `Thorns` in the 3×3 Chebyshev-1 neighborhood) BEFORE the beam-end slot loop: when empty, `[NewShrimp, Explosion]` leaves `Explosion` unarmed and unrevealed (`ec_08`); when armed by a pre-existing target, `[NewShrimp, Explosion]` kills the newly spawned `Shrimp` (triggering `Golden` if present, `ctrl_03`) and `[Teleport, Explosion]` hurts the newly teleported `Wizard` (`ec_10`). Clears all 3×3 `Thorns` and damages non-Wizard actors in exact **reverse column-major order** (`dx = +1, 0, -1`, `dy = +1, 0, -1`).
  - **`ShrimpCocktail (5)` & `EarthHeal (16)` (`[VERIFIED: w2_beam_34, ctrl_01]`):** Both check `wizard_can_heal()` (`wizard.hp < 5 || wizard.poisoned`) — triggering, revealing, and curing `Wizard` `Toxic` even at full `5/5` HP (fizzling only when clean AND at `5/5` HP).
  - **`Forget (47)` & `Identify (46)` (`[VERIFIED: ec_01, ec_02]`):** Phase 0 runs all `Forget` slots BEFORE all `Identify` slots (`[Identify, Forget]` on an unrevealed slot fizzles `Forget` and reveals `Identify`; `[Forget, Identify]` on a revealed slot re-rolls and immediately reveals the new effect). `Forget` on an unrevealed slot and `Identify` on an already-revealed slot both fizzle (`triggered = false`) and do **not** trigger a following `Additional (29)`.
  - **`Sleep (22)` & `Toxic (26)`:** Fizzle (do not trigger or reveal) when targeting an actor already `asleep` / already `poisoned`.
  - **`Thorns (33)`:** Places only on 0-wall tiles (outer borders always count as `Wall` for gameplay queries via `edge_wall`) that have no thorns AND are **unoccupied by any actor** (`Wizard` or `Animal`).
  - **`NewShrimp (15)` & `Teleport (20)` (`[VERIFIED: c9, live g001_202721_t005, ec_05..ec_07]`):** Both evaluate `!end_blocked` against the pre-end snapshot BEFORE Phase 3 corpse removal, so an `hp == 0` corpse killed on `end` earlier in the same cast still blocks BOTH, while `[NewShrimp, Teleport]` and `[Teleport, NewShrimp]` on an empty end tile BOTH fire and co-locate `Wizard` and `Shrimp` on `end`. `NewShrimp` immediately resolves landing `Thorns` (with `GhostOnDeath` skip-on-spawn). `Teleport` re-appends `Wizard` (`wizard_slot = actor_len - 1`), and any floor `Item` on the `Wizard`'s final tile is collected at unified end-of-cast pickup (`w2_beam_28`).
  - **`Energy (18)`:** Recharges `wands[col]` (including the cast wand itself if it just dropped to `0` charges!).
  - **`Demolition (31)`, `ThePillar (38)`, & `HiddenTreasure (37)` (`[VERIFIED: c12a, c12c, live g003_t012, g003_202763_t032, pht_01..pht_37, ec_32, w2_beam_39]`):**
    - `Build (30)` runs in Phase 2a before the beam walk regardless of slot order (`pht_02`, `rt_cast_15`), so its newly built beam-entry wall immediately triggers `ThePillar (38)` on the beam-entry edge (before `step 0`, so slot 0 `Collection (35)` immediately picks up a Treasure spawned there on an empty `tiles[0]`, `pht_05`, while an existing Item on `tiles[0]` blocks `ThePillar` before `Collection` clears it, `pht_10`) and adds to `tiles[0]`'s wall count for `HiddenTreasure (37)` (`adv_eff_terr_build_then_hidden`, `rt_cast_15`). `Demolition (31)` skips the beam-entry edge (`rt_cast_14`, `pht_15`), leaving `Build`'s wall intact.
    - On each step-exit edge, `Demolition (31)` and `ThePillar (38)` act on EVERY `hit_edge_at(step_idx) || is_end` inner wall edge — stopping walls, `Penetration`-pierced walls, `Reflection`-bounced walls, AND the exit edge of a `ShortBeam + Penetration` stop directly before an inner wall (`ec_32`). `Demolition` defers removing the wall until right after that step's `0..5` edge-effect loop (so `ThePillar` still triggers even if `Demolition` sits above it, `pht_12`, `pht_31`, while subsequent beam steps see the wall removed — letting `Demolition` create an isolated wall mid-beam for `ThePillar` (`pht_13`, `pht_14`) or drop a downstream tile's wall count (`4 -> 3` or `3 -> 2`) for `HiddenTreasure` (`pht_24`, `pht_25`)). If `ThePillar` spawns a `Treasure` onto `Wizard`'s own tile, unified end-of-cast pickup auto-collects it (`w2_beam_39`).
    - `HiddenTreasure (37)` (and `Haruspex` Upgrade `1`) checks **`walls >= 3`** (3 OR 4 blocked sides, counting Walls, Locks, and outer borders — `[VERIFIED: pht_23, pht_26, pht_37]`). On the same tile, `HiddenTreasure` runs in the on-tile pass BEFORE step-exit `Demolition`, so `[Demolition, HiddenTreasure]` still triggers on a 3-wall dead end (`pht_22`).
    - Only collecting a **`Key`** unlocks `Lock`s immediately mid-beam (`pht_33`); neither `Demolition` breaking a vault wall (`pht_16`, `pht_27`) nor `Collection` picking up the locked `Chest` (`pht_32`) unlocks `Lock`s mid-beam — both wait until Phase 3 `auto_unlock_if_treasure_gone`.
  - **`TheExit (32)` (`[VERIFIED: live g001_202741_t000, g000_t08_suffix_t12]`):** Uses `beam.last_outer` — the last outer border touched anywhere along the beam (including `Reflection` bounces and `Wrap` crossings), not only terminal stops.
  - **`Additional (29)` (`[VERIFIED: live g002_202742_t057/t070, g003_202743_t022, g004_202744_t014, g003_202763_t032]`):** Excludes ONLY `exclude_tile` (`Some(pos)` in Phase 2b; off-beam `Fire`/`Debris` victims are NOT excluded!) and chains from triggered beam modifiers (`Penetration`, `Wrap`, `Reflection`, `ShortBeam`) on EVERY step where they fire (e.g. 6 `Reflection` bounces -> 6 `Additional` strikes!).
  - **`Duplicate (24)`:** Uses per-step **local post-`Reflection` beam direction** in perpendicular order `[+90° CW, -90° CCW]` (`0` draws if `1` open neighbor, else `next_index(2)`). Enforces the 10-`Treasure` cap on `Item` copies (each copy draws `1` shimmer float). Hard-banned with `Drain (25)`.
  - **`TimeWarp (27)` (`[VERIFIED: live g002_202762_t009]`):** Removing an actor mid-cast shifts `skip_mask` and `just_slept_mask` so newly duplicated/slept actors at higher indices preserve their flags.
  - **`LeftRoot (19)`:** Refuses to root (and stays unrevealed) on the last remaining `Charge` across `wands[0..5]`.
  - **`Blood (14)`:** Resets triggering tile's `blood = 1` before `splatter_blood`.
  - **`TeleportOther (21)` (`[VERIFIED: live g000_t08, full_game_replay]`):** Processes **`Item`s BEFORE `Animal`s** in beam order, re-appending each moved `Item` and moved `Animal` to the end of its list; row-major free pool excluding beam, `Wizard` + orthogonal neighbors, and occupied tiles; `Shuffle(pool) -> pool[0]`.
  - **`Polymorph (23)`:** `Animal`s (`next_index(5) != old`, preserving damage taken), then `Item`s (`next_index(5) != old`, **can roll `Key = 0`** `[VERIFIED: effects eff_o71_23_poly_gem_roll0]`), then deaths of polymorphed `Animal`s.
  - **`TheEarthquake (49)`:** If beam touches `(2, 2)` and `>= 1` on-board non-`Wizard` actor exists, consumes **`18` fixed shake floats** before dealing `1` dmg to every non-`Wizard` actor.
- **Ghost & Sleeping Combat (`[VERIFIED: fan_quirks c5a, c14a–c14e, live T33, g000_202740_t025, S1..S8, fac_01..07]`):**
  - **Unified `acted_mask` Ghost Flee Law:** A `Ghost` flees non-`Ghost` melee iff `!asleep && !acted_this_turn`. Every completed action (entering, waking/sleeping, `Toxic`-skip, `EatCorpses`, melee, movement, Pass-0 `Wand`, or fleeing) sets `acted_mask`; ONLY a Foe `Ghost` yielding to an awake non-`Ghost` `Friend` leaves `acted_mask` unset. Consequently, a `Ghost` can flee at most once per turn, and a Foe `Ghost` that woke up or moved during the Foe phase is killed directly without fleeing during the `Friend` phase.
  - **Symmetric Sleeping Wake Law:** ANY sleeping `Animal` (including a sleeping `Ghost`) wakes up (`asleep = false`, setting `acted_mask`) on its faction turn if open-adjacent to any awake non-`Ghost` opposing-faction actor. Awake `Ghost`s are quiet (never wake sleepers); sleeping `Ghost`s are NOT deaf.
  - Hostile `Ghost` attacking awake Friendly `Ghost` **kills it directly** (no flee/push; consumes both attacker & target `ai_dirs` shuffles).
  - Charming a sleeping `Animal` (`Mask (6)` or `FrogStatue (4)`) sets `friendly = true` **without waking it**.
  - Sleeping `Ghost`s **cannot flee**: both `Wizard` melee and Friendly `Ghost` attacks kill a sleeping non-cornered hostile `Ghost` directly.

### 4.5 Actor Turn Phase, Pass 0 `Streak` `Wand`s & Wizard Statuses

`[VERIFIED: animal_ai 128/128, milestone2 26/26, m2_oracle_batch 69/69, 67 live games including Streak-50]` (`crates/cinco-core/src/ai.rs`, `step.rs`)

```text
function step_animals(protect_wand, skip_mask, just_slept_mask, deferred_book):
    order = [0..actor_len] (placing Wizard at wizard_slot); Shuffle(order)
    if deferred_book: reveal_random_slot()                              // runs right after Shuffle(order)!

    // Pre-Pass-0 Toxic tick: once per turn for already-poisoned non-entering non-skipped Animals.
    // tc < 4 increments even if casting a Pass-0 Wand or fleeing; tc == 4 sets toxic_triggered_mask
    // (preventing Pass-0 Wand casting & movement, queueing deferred damage on its faction wave);
    // actors poisoned mid-turn by WandToxic stay at tc = 0.
    for id in order where poisoned and !entering and !skipped:
        if tc >= 4: tc = 0; toxic_triggered_mask |= (1 << id)
        else:       tc += 1

    // Pass 0: Streak Animal Wands — Hostiles (2 passes) then Friendlies (1 pass) BEFORE movement!
    if active_animal_upgrade_count() > 0:
        for friendly_phase in [false, true]:
            for _ in 0..(1 if friendly_phase else 2):
                for id in order where awake, !wand_drained, matching faction, !skipped, !toxic_triggered:
                    if open-adjacent to ANY opposing actor (incl. hp==0 before flush, w2_stk_17):
                        continue                                        // adjacent melee takes priority (0 draws!)
                    Shuffle(ai_dirs)                                    // 1 shuffle per eligible holder
                    if select_animal_wand_beam(id, wand_kind, pierce, just_slept_mask) -> (beam, scanned_mask):
                        fire_animal_wand(id, beam, scanned_mask, &mut just_slept_mask)
                        skip_turn |= (1 << id); acted_mask |= (1 << id)

    // Unified movement/melee wave loop: enqueues Foes (friendly=false) in `order`, then Friends &
    // Scarecrow (friendly=true) in `order`, flushing deferred hazards at each wave boundary before
    // retrying trapped actors (`stalled < qlen`).
    // EscapeCloak checked AFTER Pass 0 (counting only awake non-entering non-skipped adjacent Foes),
    // applied BEFORE EatCorpses in `order` inside try_single_actor without shuffling `ai_dirs`.
    if protect_wand < 0:
        (cloak_active, cloak_golden) = escape_cloak_check(skip_turn | fled_mask | toxic_triggered_mask)
    queue = [id in order matching false] + [id in order matching true]
    wave_remaining = queue.len(); stalled = 0
    while queue non-empty and stalled < queue.len():
        id = queue.pop_front(); wave_remaining -= 1
        res = try_single_actor(id)                                      // queues Thorns/Toxic/FinalizeDeath hazards
        if res == Trapped: queue.push_back(id); stalled += 1
        else:              stalled = 0
        if wave_remaining == 0:
            // Ghost post-attack `ai_dirs` shuffles + Ghost TeleportAfterAttack run BEFORE deferred hazards flush!
            for (ghost_id, tp_after) in ghost_post_attacks:
                Shuffle(ai_dirs); if tp_after and alive: teleport_actor_single_draw(ghost_id)
            flush_deferred_hazards()                                    // FIFO Thorns, Toxic, FinalizeDeath (+ Scarecrow+45 blast queue, Protect Golden)
            if any actor died or moved/teleported: stalled = 0
            wave_remaining = queue.len()
    flush_deferred_hazards()

function try_single_actor(id):
    0. Entering reinforcement Frog: step onto pos (entrance.tile(), or exit.tile() if entrance already queued),
       queue Thorns if present, return Done (0 draws)
    1. Toxic (BEFORE sleep & fled_mask check!): counter 0->1->2->3->4->0; on 4->0 queue DeferredHazard::Toxic & return Done
       (ticks EVEN while asleep, while fled, and for Scarecrow!)
    1b. If id in fled_mask: return Done (already fled this turn; skips movement/attack)
    2. Asleep: if !just_slept and open-adjacent to awake non-Ghost opposing actor -> wake up (0 draws); return Done
    2a. Scarecrow: if upgraded (40..=43), 1 Shuffle(ai_dirs) and independently attack ALL adjacent matching Foes
        in upgrade-ID order (40 Shrimp -> 41 Lizard -> 42 Frog -> 43 Rooster; 1 fake-Wizard draw per hit,
        deferred death cleanup, never waking sleepers, `[VERIFIED: w2_stk_25, w2_beam_35]`); return Done
    2b. Passive EscapeCloak: runs BEFORE EatCorpses (`w2_stk_23`), reflecting full FirstStrikeDouble damage
        (`w2_modal_07`) via hit_animal_deferred (with cloak_golden), setting acted_mask, and firing
        TeleportAfterAttack on surviving attackers (`w2_stk_24`), with 0 ai_dirs shuffles; return Done
    2c. EatCorpses (12): BEFORE melee & BEFORE Shuffle(ai_dirs)! If on blood and hp < max_hp:
        clear blood, hp += 1 (cures Toxic), return Done (0 draws; never detours, skips melee!)
    3. Adjacent target check (1 Shuffle(ai_dirs); Foes STRICTLY prioritize Scarecrow over Wizard):
        - vs Wizard: if protect_wand >= 0 -> hit_animal_deferred(source_wand=protect_wand, full FirstStrike dmg)
                     (+ ghost_post_attacks / TeleportAfterAttack)
                     else -> strike (2 dmg on FirstStrikeDouble 1st hit), + ghost_post_attacks / TeleportAfterAttack
        - vs awake non-fled Ghost: Ghost kills Ghost (2 ghost_post_attacks + hit_animal_deferred); non-Ghost makes Ghost flee (1 shuffle, set fled_mask) & steps in
        - vs Scarecrow / other / sleeping or already-fled Ghost: hit_animal_deferred (+ ghost_post_attacks / TeleportAfterAttack)
    3b. Streak Animal Wand re-check (1 Shuffle(ai_dirs)) in case earlier mover entered LOS
    4. Unified wave-BFS (`cost`: +1 open, +25 awake ally, +55 asleep ally, +100 adj-ally penalty; FIFO waves, forward `first_step`):
       - Opposing hp==0 corpses before wave flush stay in target_mask (blocking d==0 step while remaining opposing targets at d>0, `[VERIFIED: w2_stk_17, w2_stk_18, w2_beam_32]`)
       - Trapped right after d=0 iff no open empty neighbor -> 1 Shuffle(ai_dirs), return Trapped
       - If target found: step toward `first_step` (Shy 18 refuses open-adjacent to any opposing target); if `first_step` occupied by ally, take first open free dir in `ai_dirs`
       - Otherwise (truly walled/locked off): 1 more Shuffle(ai_dirs) and take first open unblocked neighbor
```

- **End-of-Turn Reinforcement Counter (`tick_action_counter`, `[VERIFIED: oracle #068–#070, w2_sys_38]`):** Decrements `action_counter`; on `1 -> 0`, increments `reinforcements_spawned = cnt`, resets `action_counter = max(5, 25 - 5 * cnt)` (`20, 15, 10, 5, 5, ...`), and spawns an entering `Frog` (`hp = 3`) in `entrance.tile()` — **or in `exit.tile()` if an entering reinforcement `Frog` is already queued at `entrance.tile()`** (`d_art5_ai_reinforce_blocked_2`, `0` draws; cold-loaded saves decode off-board coordinates matching `exit.border_coordinates()` to `exit.tile()`, `w2_sys_38`).
- **Universal `Toxic` Cure on Heal (`heal_actor`, `[VERIFIED: m2_oracle_batch a2b–a2e, rt_stk_04, rt_stk_27, rt_art_18, w2_beam_34, ctrl_01]`):** Healing **any** actor (`Wizard`, `Animal`, or `Scarecrow`) — via `Potion`, `EarthHeal`, `ShrimpCocktail`, `Artifact` heals, `Mushrooms +54`, `WandHeal`, `WandCollection(Potion)`, or `EatCorpses` — universally cures `Toxic` on that actor (`ShrimpCocktail` and `EarthHeal` both trigger and cure `Wizard` `Toxic` even at `5/5` HP!).
- **Wizard `Toxic` (`WandToxic`, `2`, `[VERIFIED: m2_oracle_batch a2b–a2e, rt_art_01]`):** Ticks `0..=9 -> 0` (deals `1` dmg every **10** non-`Instant` player actions — including `Artifact` turns, skipped on `Instant` casts/Artifacts), **persists across `Zone` exits**, and is cured by ANY `Wizard` heal (even at `5/5` HP!).
- **Wizard `Sleep` (`WandSleep`, `4`, `[VERIFIED: m2_oracle_batch a3a–a3c, rt_stk_25, w2_stk_22]`):** Auto-executes up to **5** full `Animal` + `action_counter` turns, waking immediately upon any `Wizard` HP loss (and waking any open-adjacent sleeping `Foe`s when the `Wizard` wakes), and **pausing immediately if a modal is open** (e.g., a 5-`Gem` modal triggered on the same turn, `w2_stk_22`).
- **Blood Splatter (`[VERIFIED: oracle #046, #051b, live g000/g003/g006, rt_ai_28]`):** On a clean tile (`blood == 0`), sets `blood = 1 + Int(Rnd() * 8)`. On a bloody tile, finds the **nearest open-BFS ring `d >= 1`** containing at least one clean (`blood == 0`) tile, gathers all clean tiles at ring `d` in column-major `(x, y)` order, shuffles in-place, and splatters `pool[0]` (returning with **`0` RNG draws** if every reachable tile is already bloody).
- **Unified Deferred Combat Death & AI Edge Laws (`[VERIFIED: rt_ai_01..30, rt_art_23, w2_modal_07, w2_stk_17..25, w2_sys_37]`):**
  - `WandAttack`, `Protect (45)` reflection (reflecting actual strike damage — **`2`** for `FirstStrikeDouble` — and preserving `protect_wand` for `Golden (39)` drops & reveals, `w2_sys_37`), `EscapeCloak` reflection (preceding `EatCorpses`, reflecting `FirstStrikeDouble`'s `2` dmg, triggering `TeleportAfterAttack` on survivors, `w2_stk_23`, `w2_modal_07`, `w2_stk_24`), `Scarecrow +40..=43`/`+47`, and non-`Wizard` melee all decrement `hp` immediately (preventing overkill) while deferring lethal blood/Rooster/`Golden` drop/`GhostOnDeath`/`Scarecrow +45` blast queueing/corpse removal to the FIFO wave flush (`FinalizeDeath`).
  - `PhaseWalls (11)` `Ghost`s flee through `Wall`s and `Lock`s (deferring landing `Thorns` to wave flush); Wizard-bumped fleeing `Ghost`s still tick pre-Pass-0 `Toxic` (`rt_ai_23`); `Shy (18)` refuses stepping adjacent to **all** opposing targets (`Wizard`, `Scarecrow`, and `Friend`s, `rt_ai_16`); `EscapeCloak` reflects Wizard-adjacent `Foe`s even if they also border a `Scarecrow` (`rt_art_23`).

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
| `5` | — | O Espantalho | The Scarecrow | 5 | Friendly decoy spawned by `Artifact 5` | `[VERIFIED: milestone2, oracle #068–#070]` |

*(`Wizard` `O Bruxo` has `kind = -1` and `max_hp = 5`.)*

---

## 6. `Wand` `Effect`s Reference (`0..=49`)

- All **50** official `Wand` `Effect`s (`0..=49`) are stored verbatim in [`spec/tables/effects.toml`](tables/effects.toml) `[VERIFIED: official]`.
- All **50** `Effect`s (`0..=24, 26..=49` single-`Game` + `25 Drain` Milestone 2) are bit-for-bit oracle-verified in [`spec/traces/effects.jsonl`](traces/effects.jsonl), [`spec/traces/beam.jsonl`](traces/beam.jsonl), [`spec/traces/milestone2.jsonl`](traces/milestone2.jsonl), [`spec/traces/m2_oracle_batch.jsonl`](traces/m2_oracle_batch.jsonl), and [`spec/traces/fan_quirks.jsonl`](traces/fan_quirks.jsonl).
- Mandatory v1.10 regression locks `[VERIFIED: official, oracle]`:
  1. **`Raio Curto` (`43`, Short Beam):** Never revealed when not actually shortening the beam.
  2. **`Cogumelos: Tesouro de Um` (`Artifact 6`, Upgrade `55`):** Produces **two** `Treasure`s on a 1-`Animal` hit.

---

## 7. Milestone 2: 5-`Gem` Progression, All 10 `Artifact`s, All `80 / 80` Upgrades & All 20 `Streak` `Animal` Upgrades

Verbatim bilingual tables: [`artifacts.toml`](tables/artifacts.toml), [`artifact_upgrades.toml`](tables/artifact_upgrades.toml), [`animal_upgrades.toml`](tables/animal_upgrades.toml), [`items.toml`](tables/items.toml), [`prose.toml`](tables/prose.toml).

### 7.1 5-`Gem` Stages 1 / 2 / 3 & Exact RGB Contrast Loop (`[VERIFIED: m2_oracle_batch, fan_quirks c3a–c3c, oracle #068–#070]`)

Whenever `gems >= 5` and no modal is open at turn end, `gems -= 5` and `secret_room_modal = false`:

1. **Stage 1 (`owned_count < 5`):** Opens `[deck[2*k], deck[2*k + 1], -1, 0]` (*Escolha um artefato*) and draws two contrasting card RGB triples until both satisfy exact chroma `>= 64` and `L1 >= 128` (verified 31/31 bit-for-bit, including `d_bonus_5gem_rgb_s1..s3` on seeds `829001..829003`):
   ```text
   loop:
       c0 = [128 + next_index(128), 128 + next_index(128), 128 + next_index(128)]
       c1 = [128 + next_index(128), 128 + next_index(128), 128 + next_index(128)]
       // rgb_chroma_l1_x3(c) = |3r-s| + |3g-s| + |3b-s| >= 192  <=>  |r-m| + |g-m| + |b-m| >= 64
       if rgb_chroma_l1_x3(c0) >= 192 and rgb_chroma_l1_x3(c1) >= 192 and L1(c0, c1) >= 128: break
   ```
   Choosing `choice ∈ {0, 1}` assigns the `Artifact` to owned slot `k`: if `active` is empty, places it at `active[0]` (`0` draws); otherwise inserts at **`ins = 1 + Int(Rnd() * active.len())`** (never evicting `active[0]`).
2. **Stage 2 (`owned_count == 5`, `>= 1` unmaxed `Artifact`):** Opens the Artifact Upgrade modal (Step 1 `[slot_a, slot_b, -1, 1]` if `>= 2` unmaxed slots, else directly Step 2 `[upg_a, upg_b, slot, 1]`). Closing leaves `action_counter` **unchanged** (unlike Secret Room's `25 -> 24`).
3. **Stage 3 (`owned_count == 5`, all `20/20` upgrades maxed):** Opens `modal[0] == 25, modal[1] == -1` (*Escolha tesouro*; `modal[2..4]` stays `[-1, 0]` on fresh opens or retains `[slot, 1]` when chained directly from Stage 2 finishing the 20th upgrade, and closing clears `modal[0..2] = [-1, -1]`, `[VERIFIED: w2_modal_03]`):
   - Card `0` (*Duas Poções*): `heal_wizard(2)`, `+2` `Score`.
   - Card `1` (*Dois Livros*): `2` random slot reveals across `wands[0..5]`, `+2` `Score`.
   - Card `2` (***O Cofre***): **`+5` `Score`**, `0` RNG draws, `gems` & `action_counter` unchanged! *(Contrast with 0-`Artifact` Secret Room `[25, -1, -1, 0]`, where Card `2` is *Duas Gemas*: `+2` `gems`, `+2` `Score`, `ac: 25 -> 24`.)*

### 7.2 Shared Cross-`Artifact` Upgrade Laws (`[VERIFIED: oracle #068–#070]`)

- **Start-of-`Game` Queue Order (`Embaralhar`) & Mid-`Game` Reordering (`[VERIFIED: live A1/B1/B2/C1/E1/E2]`):**
  - At new `Game` start, pins `Haruspex (0)` to `active[0]`, `RechargeLantern (19)` to `active[n-2]`, and `TrashRod (79)` to `active[n-1]`, shuffling the rest in between. Even **without** Upgrade `79`, **`TrashRod (9)` NEVER lands at `active[0]`** whenever `owned_count >= 2` (`0/27` live trials).
  - There is **no manual drag-to-reorder** of the active queue. Only 4 mechanics change queue order: (a) start-of-`Game` `Embaralhar` pins (`0`, `19`, `79`), (b) active-turn `Trocar` (*Swap*) upgrades (`15`, `25`, `58`), (c) `TrashRod` restoring discarded artifact(s) to `active[0]` (and `active[1]` with `77`), and (d) upgrading a **discarded `PersonalWand (8)`** with *Poupança* (`68..=71`), which recharges `+1` Charge and prepends `PersonalWand` to `active[0]` (`0` draws). Upgrading any discarded **non-`PersonalWand`** `Artifact` NEVER recharges it.
  - Newly acquired 5-`Gem` `Artifact`s insert strictly behind `active[0]` (`ins = 1 + Int(Rnd() * active.len())`), so acquiring `TrashRod` as your 1st `Artifact` and then gaining later 5-`Gem` `Artifact`s in the same `Game` (or swapping with `Trocar`) is the only way `TrashRod` sits at `active[0]` with zero other `Artifact`s spent.
- **Unified `6 + owned_slot` (`6..=10`) Source Sentinel:** All 6 *Braço Forte* upgrades (`14, 21, 30, 32, 63, 76`) write `6 + owned_slot` to `strong_right_arm_wand` (`header_15_19[1]`), and both `Artifact` *O Tóxico* upgrades (`26, 50`) write `6 + owned_slot` to `actor.poison_wand` (`extra[1]`).
- **`A Energia` (`17, 28, 39, 52, 57`):** Strictly gathers **`0`-charge** active wands from `wands[0..5]` (never re-picking already-charged `Savings` wands!) and recharges `cands[next_index(clen)]` (`1` draw).
- **`O Espelho` (`27, 36`):** Single-draw `next_index(clen)` instant-kill over other living on-board `Foe`s of the same species.
- **`A Saída` (`59, 74`):** Works from **both border AND interior tiles** (`0` RNG draws), relocating `Exit` to the **nearest outer border** (`W = x`, `E = 4 - x`, `N = y`, `S = 4 - y`) with deterministic **`W > E > N > S`** tie-breaking, **skipping `state.entrance`** (`[VERIFIED: rt_art_26]`).
- **`Trocar` (`15, 25, 58`):** Swaps `active[0]` with any other active slot `active[1..]` without discarding (triggering `PersonalWand`'s 5-draw reveal if it enters `active[0]`).

### 7.3 Complete Live-Verified Reference for All 10 `Artifact`s & All `80 / 80` Upgrades (`[VERIFIED: oracle #068–#070]`)

All 10 `Artifact`s and all `80 / 80` upgrades (`0..=79`) are 100.000% bit-for-bit verified across `120 / 120` traces in [`spec/traces/artifact_upgrades.jsonl`](traces/artifact_upgrades.jsonl), `26 / 26` in [`spec/traces/milestone2.jsonl`](traces/milestone2.jsonl), and Streak `Embaralhar` (`0 / 19 / 79`) runs:

- **`0 Haruspex` (`0..=7`):** Base reveals unrevealed `wands[pos.x].slots[pos.y]` on any tile (`0` extra draws; rejects already-revealed slots unless owning `2`).
  - `0` *Embaralhar*: always first (`active[0]`).
  - `1` *Tesouro Escondido*: `>= 3` non-open edges around `pos` (3 or 4 blocked sides, `pht_37`) → spawn extra `Treasure` on `pos` (auto-collected at end-of-artifact if `pos == wiz_pos`, `w2_art_13`).
  - `2` *Esquecer*: re-rolls `wands[x].slots[y]` via `sample_slot` **only if ALREADY revealed**, keeping it revealed (`0` `sample_slot` draws on an unrevealed slot).
  - `3` *O Arquivo*: reveals all copies across `wands[0..5]` ONLY (never `wands[5]`); combined with `2` on an already-revealed slot, reveals copies of **both** old pre-forget AND new post-forget effects across `wands[0..5]`.
  - `4` *Alvo Preciso*: instant-kills any `Animal` on `pos` (skips `Wizard`, `GhostOnDeath` skips spawn turn); runs **after** `6` *O Terremoto*.
  - `5` *Abrir*: unlocks all `Lock`s.
  - `6` *O Terremoto*: targeting `(2, 2)` with `>= 1` non-entering non-`Wizard` actor consumes **`18` shake floats** and deals `1` dmg to all pre-existing non-`Wizard` actors (including `Friend`s and `Scarecrow`) in forward order, finalizing deaths in a breadth-first FIFO queue (sparing `GhostOnDeath` replacement `Ghost`s and marking them skipped, and queueing `Scarecrow +45` blast deaths FIFO, `[VERIFIED: w2_art_10]`), executing **before** `4` *Alvo Preciso*.
  - `7` *Curar*: `heal_wizard(1)`.
- **`1 LongHand` (`8..=15`):** Base collects floor `Item` at `pos` from anywhere on the board.
  - `8` *Morte de Galo*: legal on any `Rooster` tile; lifts any pre-existing `Item` off `pos`, kills the `Rooster` (so its drop spawns on `pos`), and collects **both** items.
  - `9` *Embriaguez*: `Potion` **full-heals `Wizard` to `5/5` HP** (curing Wizard `Toxic`) and does **NOT** heal `Animal`s or `Scarecrow`.
  - `10` *Estudo Profundo*: `Book` **replaces** normal 1-slot reveal with a single `1`-draw full-`Wand` reveal across `wands[0..5]`.
  - `11` *Gema Extra*: `Gem` stores `+2` `gems` (`+1` `Score`).
  - `12` *Riquezas*: doubles `Score` of collected `Item` (`Chest`: `+10`, others: `+2`).
  - `13` *A Chave*: unlocks all `Lock`s if `locked_treasure` active **AND** increments `keys += 1` (capped at `5`, no extra `Score`).
  - `14` *Braço Forte*: `strong_right_arm_wand = 6 + owned_slot`.
  - `15` *Trocar*: active swap.
- **`2 RechargeLantern` (`16..=23`):** Base charges a `0`-charge `Wand` (`0 -> 1`) or `Savings (34)` `Wand` below cap `6`; selecting it also reveals `Savings (34)` on all charged `Savings` wands in `wands[0..5]` with `0 < charges < 6`.
  - `16` *Poupança*: adds `+2` `Charge`s (normal `0 -> 2`; `Savings` `4 -> 6` or `5 -> 6`, capped at `6`).
  - `17` *A Energia*: `1`-draw random `0`-charge `Wand` recharge (`wands[0..5]`).
  - `18` *Identificar Caro*: `0`-charge `Wand` recharges **without spending a `Gem`**; `charges > 0` unrevealed `Wand` spends `1` `Gem` to reveal all 5 slots (`charges` unchanged on non-`Savings` wands).
  - `19` *Embaralhar*: always second-to-last (`active[n-2]`).
  - `20` *Curar*: `heal_wizard(1)`.
  - `21` *Braço Forte*: `strong_right_arm_wand = 6 + owned_slot`.
  - `22` *Abrir*: unlocks all `Lock`s.
  - `23` *Instante*: skips `Animal` phase and `action_counter`.
- **`3 PermutationSphere` (`24..=31`):** Base swaps `Wizard` and target non-`Wizard` actor at `anim_pos`, moves swapped `Animal` (and `Wizard` in `.monkeystate`) to end of `actors`, relocates any floor `Item` on `anim_pos` to `wiz_pos` (if free), and triggers floor **`Thorns` in both directions** (any `GhostOnDeath` replacement `Ghost` spawned from `Thorns` or `27` *O Espelho* skips its spawn turn, `[VERIFIED: w2_art_15]`).
  - `24` *Curar*: `heal_wizard(1)`.
  - `25` *Trocar*: active swap.
  - `26` *O Tóxico*: poisons surviving swapped `Animal` (`poison_wand = 6 + owned_slot`).
  - `27` *O Espelho*: `1`-draw kill of another same-species `Foe`.
  - `28` *A Energia*: `1`-draw random `0`-charge `Wand` recharge.
  - `29` *O Pilar*: spawns extra `Treasure` behind every isolated inner `Wall` bordering **`anim_pos` only** (never `wiz_pos`), respecting the 10-cap.
  - `30` *Braço Forte*: `strong_right_arm_wand = 6 + owned_slot`.
  - `31` *Cobrir Caro*: spends `1` `Gem` (if `gems > 0`) to stay active without discarding.
- **`4 FrogStatue` (`32..=39`):** Base converts hostile `Frog` to `friendly = true` (keeps asleep if sleeping; **rejects already-friendly `Animal`s**).
  - `32` *Braço Forte*: `strong_right_arm_wand = 6 + owned_slot`.
  - `33` *Opção de Fantasma*, `34` *Opção de Lagarto*, `35` *Galo Caro* (requires & spends `1` `Gem`): unlock species.
  - `36` *O Espelho*: `1`-draw kill of another same-species `Foe`.
  - `37` *Duplicar*: shuffles `Direction::ALL` and spawns a duplicate `Friend` (and clones any floor `Item` on `pos` onto the first open item-free neighbor; if an `Item` clones onto `wiz_pos`, unified end-of-artifact pickup collects it AFTER `39` *A Energia* and defers any `Book` reveal until right after `Shuffle(order)`, `[VERIFIED: w2_art_14]`).
  - `38` *Urdidura do Tempo*: warps the **original** charmed `Animal` (+ any floor `Item` on `pos`) to next `Zone`, **leaving any `37` duplicate on board**.
  - `39` *A Energia*: `1`-draw random `0`-charge `Wand` recharge.
- **`5 Scarecrow` (`40..=47`):** Base spawns friendly `Scarecrow` (`kind = 5`, `hp = 5`) on a **completely empty tile** (no actor, no floor `Item`, and no `Thorns`, even without `+46`, `[VERIFIED: rt_art_16]`).
  - `40..=43` *Ataca Camarão / Lagarto / Sapo / Galo*: independent multi-species attacks in upgrade-ID order (`40 -> 41 -> 42 -> 43`) across shuffled `ai_dirs` (`1` fake-`Wizard` draw per hit, deferred death cleanup, never waking sleeping targets, `[VERIFIED: w2_stk_25, w2_beam_35]`).
  - `44` *Urdidura do Tempo*: carries living `Scarecrow` to next `Zone` (and across Victory into Game `k+1`, **not** into `SecretZone`).
  - `45` *Explosão*: on `Scarecrow` death, matches `Effect::Explosion` — clears `Thorns` and deals `1` dmg (skipping already `hp == 0` corpses) in reverse column-major order across the **full 3×3 Moore neighborhood including `Wizard`, `Friend`s, and diagonals**, queueing newly fatal blast deaths to the back of the FIFO death queue (never triggering `Golden`, `[VERIFIED: rt_cast_06, w2_beam_40, w2_stk_19]`).
  - `46` *Tesouro*: spawns `1` extra `Treasure` on `Scarecrow`'s tile **ONLY on placement** (not kills or death).
  - `47` *Retaliação*: deals `1` deferred dmg back (`0` extra draws) **ONLY when a hostile `Streak` `Wand` hits a live `Scarecrow`** (`[VERIFIED: w2_stk_19]`).
- **`6 Mushrooms` (`48..=55`):** Base flood-fills connected `Animal`s from `pos` (`Dir::ALL`), dealing `1` dmg each (`Scarecrow` is excluded without `+54`; `+53` *Tesouro de Cinco* runs **before** damage so lethal `Rooster` drops cannot push `extra_treasures_spawned` to the cap first, `[VERIFIED: rt_art_21]`).
  - `48` *Condutividade*: connects across `Wall`s and `Lock`s.
  - `49` *Conectar Caro*: targets an **empty tile** (no `Wizard`/`Scarecrow`) iff `gems >= 1` and `>= 2` directly adjacent valid nodes (spends `1` `Gem`).
  - `50` *O Tóxico* & `51` *Dormir* with `54` *Curar* (`[VERIFIED: rt_art_18, w2_art_09, ctrl_02]`): surviving damaged `Foe`s gain `Toxic` (`poison_wand = 6 + owned_slot`, only if `!poisoned`). With `+54`, wounded `Friend`s (`hp < max_hp`) heal `+1` (curing `Toxic` and skipping `+50`), whereas **full-HP `Friend`s still receive `+50` `Toxic`**. Uniformly on **both `Animal`s AND `Scarecrow`**, `+51` `Sleep` checks **`hp_before > 1`** (pre-heal / pre-damage HP) — so a `2/5` `Scarecrow` or `2/4` wounded `Friend` healed by `+54` still falls asleep (`just_slept_mask`), while a `1/5` `Scarecrow` or `1/3` wounded `Friend` stays awake!
  - `52` *A Energia*: `1`-draw random `0`-charge `Wand` recharge.
  - `53` *Tesouro de Cinco*: fires on **`hit_len >= 5`** (before damage); shuffles all `hit_len` reversed-BFS hit-`Animal` tiles (`hit_len` draws **even when already at cap `>= 10`**), and if `extra_treasures_spawned < 10`, spawns **all 5** treasures on the first 5 shuffled tiles (**can cross `7 -> 12` up to `9 -> 14`!**).
  - `54` *Curar*: **bridges through `Wizard` & `Scarecrow`**, heals `Wizard`/`Scarecrow` `+1` HP & cures `Toxic` **without counting them in `hit_len`**, and heals connected wounded `Friend`s `+1` HP (**counted in `hit_len`**).
  - `55` *Tesouro de Um*: on `hit_len == 1`, spawns **2 `Treasure`s** (v1.10 rule) on nearest free tiles **excluding `Wizard`'s tile** (picks tiles before shimmers, popping `extra_deck` in reverse so `origin` sits at `items[0]`).
- **`7 EscapeCloak` (`56..=63`):** Passive trigger in `step_animals` after Pass 0 on `>= 2` awake adjacent `Foe`s (preceding `EatCorpses`, reflecting full `FirstStrikeDouble` `2` dmg via deferred deaths, setting `acted_mask`, and triggering `TeleportAfterAttack` on surviving reflected `Foe`s, with `0` `ai_dirs` shuffles, `[VERIFIED: w2_modal_07, w2_stk_23, w2_stk_24]`).
  - `56` *Amuleto*: also triggers at `hp == 1` with `>= 1` awake adjacent `Foe`.
  - `57` *A Energia*: `1`-draw random `0`-charge `Wand` recharge.
  - `58` *Trocar*: active swap.
  - `59` *A Saída*: moves `Exit` to nearest outer border (`W > E > N > S`, border & interior, `0` draws).
  - `60` *Cobrir Caro*: spends `1` `Gem` (if `gems > 0`) instead of discarding `EscapeCloak`.
  - `61` *Dourado*: drops `Treasure` on reflected kills (respecting 10-cap).
  - `62` *Curar*: `heal_wizard(1)`.
  - `63` *Braço Forte*: `strong_right_arm_wand = 6 + owned_slot`.
- **`8 PersonalWand` (`64..=71`):** Casts `wands[5]` (`charges = 2 + count(68..=71)`, discarded at `0` charges; **does NOT recharge on `Zone` exit within a `Game`**). Its upgrade modal deterministically offers `[64, 68]` (`0` draws) whenever unmaxed.
  - `64..=67` *Identificar* (×4): single `5`-draw `Shuffle([0..5])` upon entering `active[0]`, revealing **`1 + count(64..=67)`** slots (up to all 5); taking `64..=67` from a modal immediately reveals `1` slot **only if `PersonalWand` is currently at `active[0]`**.
  - `68..=71` *Poupança* (×4): `+1` max charge each (up to `6`, restored at `Game` start or via `TrashRod`); taking `68..=71` from a modal immediately adds `+1` charge — and if `PersonalWand` was already discarded (`charges == 0`), **re-inserts it at `active[0]`** (`0` draws)!
- **`9 TrashRod` (`72..=79`):** Consumes `TrashRod` and restores chosen discarded owned slot into `active[0]`.
  - `72` *Curar*: `heal_wizard(1)`.
  - `73` *Esquecer*: re-rolls `wands[wiz.x].slots[wiz.y]` via `sample_slot` **only if already revealed**, setting **`revealed = false`**.
  - `74` *A Saída*: moves `Exit` to nearest outer border (`W > E > N > S`, border & interior, `0` draws).
  - `75` *Abrir*: unlocks all `Lock`s.
  - `76` *Braço Forte*: `strong_right_arm_wand = 6 + owned_slot`.
  - `77` *Reciclar Caro*: **consumes `TrashRod`**, restores chosen discarded slot to `active[0]`, and when `gems >= 1` and another discarded `Artifact` exists, spends `1` `Gem` (`+1` draw `next_index`) to **also randomly recycle a second discarded `Artifact` into `active[1]`**.
  - `78` *Instante*: skips `Animal` phase and `action_counter`.
  - `79` *Embaralhar*: always last (`active[n-1]`).

#### Remaining `[OPEN]` Item
- **`[OPEN]`** — End-to-end exact Title-Menu-to-Zone-1 fresh-`Game` bootstrap RNG draw sequence replay (every gameplay subsystem — `Wand` slot sampling, `Zone` & `SecretZone` levelgen, turn resolution, all 50 `Effect`s, all 10 `Artifact`s & `80 / 80` upgrades, all 20 `Streak` upgrades, modals, and continuous multi-Zone play — is 100.000% bit-for-bit verified, while the single Title-Menu bootstrap draw order remains open for live trace capture).

### 7.4 All 20 `Streak` `Animal` Upgrades & `Effect 25` (*Esgotar* / Drain)

`[VERIFIED: milestone2.jsonl, m2_oracle_batch.jsonl 69/69, oracle #068–#070, live Streak-50 g0/g1, D1..D3, P0_1..P0_6, task-7125..7486]` (`crates/cinco-core/src/ai.rs`, `state.rs`)

- **Unlock Schedule & 50-Game Campaign Completion:** `active_upgrades = ((streak + 1) / 5).min(10)` (`0` on Games `1–4`; `1` on Game `5`, unlocking `Effect 25` *Esgotar*; ..., `10` on Game `50`). Each of the 5 species receives 1 `Wand` (`0..=9`) and 1 Trait (`10..=19`) across the shuffled 10-entry schedule (`sec[6]`). Winning Zone 5 with `streak + 1 >= 50` completes the 50-Game Streak campaign and resets `streak = 0, streak_score = 0, gems = 0, keys = 0`.
- **Two-Flag Drain Architecture (`extra[4]` + `extra[5]`) & `Effect 25` (*Esgotar* / Drain):**
  - `extra[4]` (`wand_drained`) tracks ONLY whether the species' **Wand (`0..=9`)** has been expended or drained.
  - `extra[5]` (`trait_drained`) tracks ONLY whether the species' **Trait (`10..=19`)** has been expended (`FirstStrikeDouble (15)`, 1st cast of `ExtraWandCharge (17)`) or drained. Spending a species' Wand NEVER strips its passive Trait (`FollowNextZone`, `PhaseWalls`, etc.).
  - `Effect 25` (*Esgotar* / Drain) sets `wand_drained = true` if the species has an undrained Wand AND sets `trait_drained = true` if the species has an undrained Trait, revealing iff either flag flipped.

| ID | Category | Canonical Name | Exact Verified Rule |
|---:|---|---|---|
| `0` | `Wand` | `WandAttack` | LOS to opposing target (Friendly casters refuse beams containing `Wizard`, `[VERIFIED: rt_stk_10]`); deals `1` dmg to **every** non-entering actor on the beam (deferring lethal deaths to wave flush, `[VERIFIED: rt_stk_26]`). |
| `1` | `Wand` | `WandHeal` | **Off-LOS:** fires down first `ai_dirs` beam containing an injured or poisoned ally (never solely for self); heals every non-entering actor on the beam `+1` HP and cures `Toxic` (`[VERIFIED: rt_stk_04]`). |
| `2` | `Wand` | `WandToxic` | LOS to non-poisoned opposing target (Friendly casters refuse beams containing `Wizard`); poisons every **unpoisoned** non-entering actor on the beam, skipping already-poisoned actors (10-action Wizard `Toxic` or 5-action `Animal`/`Scarecrow` `Toxic`, `poison_wand = 50 + species`, `tc = 0`, `[VERIFIED: w2_stk_21]`). |
| `3` | `Wand` | `WandShrimp` | **Off-LOS:** fires down first `ai_dirs` beam whose end tile is unoccupied; spawns a same-faction `Shrimp` there. |
| `4` | `Wand` | `WandSleep` | Two-part check (Friendly casters refuse beams containing `Wizard`): (a) opposing target not at max sleep (`Wizard` not just slept this Pass 0 via `just_slept_mask & 1 == 0`; `Animal` must be awake `!asleep`), AND (b) at least one awake living actor on the beam. Sleeps every awake non-entering actor on the beam and updates `just_slept_mask` live (`[VERIFIED: w2_stk_20, ctrl_04, ctrl_04b, ctrl_04c]`; 5-turn auto-skip if `Wizard`, wakes on any HP loss, pauses if modal opens, `w2_stk_22`). |
| `5` | `Wand` | `WandForget` | LOS to `Wizard` standing on a **revealed** slot; re-rolls `wands[wiz.x].slots[wiz.y]` via `sample_slot` (`revealed = false`). |
| `6` | `Wand` | `WandRoot` | LOS to `Wizard` when at least one active `Wand` has `charges > 0` (`[VERIFIED: rt_stk_15]`); sets `rooted_wand = 50 + species` (cleared on next `Wand` cast or `PermutationSphere` swap). |
| `7` | `Wand` | `WandTeleport` | LOS to opposing target (Friendly casters refuse beams containing `Wizard`); walks beam tile-by-tile, teleporting every `Actor` (open-only `caster_adj` + 3-tier fallback, resolving landing `Item` & `Thorns`, `[VERIFIED: rt_stk_07, rt_stk_24]`) and `Item` (excl. `scanned_mask` and `all_items`) via **`1` RNG draw** each in row-major free pool. |
| `8` | `Wand` | `WandCollection` | **Off-LOS:** fires down first `ai_dirs` beam containing any `Item`; when Friendly, collects all `Item`s on beam **for the `Wizard`** (`[VERIFIED: rt_stk_11]`); when Hostile, destroys them (`Potion` heals caster `+1` HP and cures `Toxic`; auto-unlock deferred to end of turn). |
| `9` | `Wand` | `WandDiscardArtifact` | LOS to `Wizard` when `active_len > 0` (`[VERIFIED: rt_stk_16]`); if `active[0]` is `PersonalWand`, decrements `wands[5].charges` before popping at `0`, else pops `active[0]` (triggering `PersonalWand` front reveal if newly exposed). |
| `10` | Trait | `GhostOnDeath` | Spawns a same-faction `Ghost` on death (protected from later slots of the same `Wand` cast; skips its spawn turn on all player kill paths — wand, melee, `Thorns`, `PermutationSphere`, `Haruspex`, `LongHand`, `O Espelho`, `Mushrooms`, `[VERIFIED: w2_art_10, w2_art_15, w2_art_16]`). |
| `11` | Trait | `PhaseWalls` | Moves **and flees (`Ghost`)** through inner `Wall`s and `Lock`s (wall crossing into occupied tiles adds `+2` BFS cost, `[VERIFIED: rt_ai_01, rt_ai_07]`), while melee attacks STILL strictly require `WallKind::Open`. |
| `12` | Trait | `EatCorpses` | Priority over normal melee & before `Shuffle(ai_dirs)` (`0` draws), but yields to passive `EscapeCloak` (`w2_stk_23`): if injured on blood, eats blood (`+1` HP and cures `Toxic`, `[VERIFIED: rt_stk_27]`) and skips turn; never eats at full HP, never detours. |
| `13` | Trait | `StopBeams` | Terminates BOTH player `Beam`s and `Animal` `Wand` beams (`[VERIFIED: rt_stk_12]`) on this `Animal`'s tile without triggering `ShortBeam (43)`. |
| `14` | Trait | `WandPiercesWalls` | This species's `Animal` `Wand` beams pierce inner `Wall`s and `Lock`s after the first open step out of `origin`. |
| `15` | Trait | `FirstStrikeDouble` | First melee strike against an opposing target deals `2` dmg (`trait_drained: false -> true`; both `Protect (45)` and `EscapeCloak` reflect all `2` dmg back, `[VERIFIED: rt_ai_12, w2_modal_07]`). |
| `16` | Trait | `TeleportAfterAttack` | After attacking (including surviving a `Protect` or `EscapeCloak` reflection, `w2_stk_24`), teleports via **`1` RNG draw** to a free row-major tile (`Ghost`s execute this during wave flush right after their deferred `ai_dirs` shuffle, `w2_stk_24`). |
| `17` | Trait | `ExtraWandCharge` | Grants a 2nd `Animal` `Wand` cast (`trait_drained: false -> true` on 1st cast, `wand_drained: false -> true` on 2nd). |
| `18` | Trait | `Shy` | Runs BFS normally, then refuses to step onto any tile open-adjacent to **any opposing target** (`Wizard`, `Scarecrow`, or `Friend`s, `[VERIFIED: rt_ai_16]`). |
| `19` | Trait | `FollowNextZone` | Appends living non-entering holder (unaffected by `wand_drained`) in reverse actor order to `warped_actors` on `exit_zone` AND `enter_secret_door` (including across Zone 5 Victory into Game `k+1`, `[VERIFIED: rt_stk_29, rt_art_27]`). |
