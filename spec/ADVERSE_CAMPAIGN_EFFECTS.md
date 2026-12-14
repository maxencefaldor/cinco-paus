# Adversarial Campaign I — Effects, Beams, Terrain, Statuses & Economy (`85` Cases)

> **Generator:** [`scripts/fuzz_cases_effects.py`](../scripts/fuzz_cases_effects.py) (`build_cases() -> list[dict]`, `85` unique cases).
> **Target:** Differential black-box verification of [`crates/cinco-core`](../crates/cinco-core/src/) (`step.rs`, `beam.rs`, `effect.rs`, `ai.rs`) against official `CincoPaus.app` v1.10 (`1.91`).
> **Ontology:** Strictly adheres to [`AGENTS.md`](../AGENTS.md) (`Game`, `Zone`, `Wizard`, `Animal`, `Friend`, `Foe`, `Scarecrow`, `Wand`, `Effect`, `Charge`, `Beam`, `Wall`, `Lock`, `Door`, `Thorns`, `Item`, `Treasure`, `Artifact`, `Health`, `Action`, `Score`, `Streak`).

---

## Top Red-Team Divergence Suspects Found in `cinco-core`

Line-by-line adversarial inspection of [`step.rs`](../crates/cinco-core/src/step.rs), [`beam.rs`](../crates/cinco-core/src/beam.rs), and [`ai.rs`](../crates/cinco-core/src/ai.rs) uncovered **10 highest-probability divergence surfaces** targeted directly by this campaign:

1. **`Forget (47)` Self-Slot Overwrite Re-Reveal (`step.rs:682-683` vs `step.rs:898-901`):** When `Forget (47)` overwrites its own slot `(0, 2)`, `apply_effect` writes `revealed: false` and returns `true`, after which `step_cast` immediately executes `state.wands[wi].slots[slot_idx].revealed = true`, re-revealing the freshly rolled replacement `Effect` (`adv_eff_meta_forget_self_slot`).
2. **`Forget (47)` Mid-Cast Pre-Loop Snapshots (`step.rs:611-613, 668`):** `step_cast` snapshots `slot_effects`, `has_golden`, `has_instant`, and `has_protect` before the 5-slot loop. If Monkey X reads `wand.slots` live during or after slot execution, overwriting `Attack (0)`, `Instant (44)`, or `Golden (39)` mid-cast will diverge (`adv_eff_meta_forget_later_*`).
3. **`Energy (18)` + `Reflection (42)` Column Selection (`step.rs:1098-1104`):** `apply_energy` chooses the **last** beam tile with `y == 0` (`.rev().find(|p| p.y == 0)`). When a `Reflection` beam bounces off the North outer border at `x = 1` and travels East along row `y = 0` to `(4, 0)`, `cinco-core` recharges `Wand 4` instead of `Wand 1` (`adv_eff_edge_energy_reflection_column`).
4. **`Explosion (3)` + `EarthHeal (16)` Dead-`Wizard` Healing (`step.rs:671-692, 830`):** `step_cast` does not abort the remaining slots when `Explosion (3)` sets `wiz.hp = 0` and `outcome = Outcome::Lost`. A subsequent `EarthHeal (16)` heals `hp: 0 -> 1` while `outcome` remains `Lost` (`adv_eff_edge_explosion_then_earthheal`).
5. **Lethal `Polymorph (23)` `old_kind` vs `new_kind` Death Checks (`step.rs:1250, 1282`, `ai.rs:84-86`):** `apply_polymorph` overwrites `actor.kind = new_kind` **before** calling `hit_animal_from_wand`, so `is_rooster` and `GhostOnDeath` (`Trait 10`) are checked against `new_kind` instead of `old_kind` (`adv_eff_poly_lethal_rooster_drop`, `adv_eff_poly_lethal_golden_ghost_add`).
6. **`Duplicate (24)` on a `Reflection (42)` L-Corner Tile (`beam.rs:262`, `step.rs:1303`):** `beam.dirs[step_idx]` stores the **entry** travel direction (`East`) rather than the post-reflection **exit** direction (`North`), causing a clone on the corner tile `(4, 2)` to spawn at `(4, 1)` rather than `(3, 2)` (`adv_eff_dup_reflection_corner`).
7. **`Toxic (26)` & Non-Lethal `Polymorph (23)` Missing `cur_affected_tiles` (`step.rs:1232, 1400` vs `step.rs:1224`):** `Sleep (22)` records `ctx.cur_affected_tiles`, blocking a following `Additional (29)` from targeting the same `Animal`, whereas `Toxic (26)` and non-lethal `Polymorph (23)` do not (`adv_eff_edge_toxic_then_additional`, `adv_eff_poly_nonlethal_additional`).
8. **`Golden (39)` + `RoosterDeath (9)` Reveal & Drop Rule (`step.rs:762`, `ai.rs:116`):** Killing a `Rooster` on a `Golden` wand triggers `is_rooster || golden` (single drop) and reveals `Golden (39)` even though the `Rooster` would have dropped a `Treasure` without `Golden` (`adv_eff_gold_rooster_death`).
9. **`Scarecrow` (`kind = 5`) Inconsistency Across Effects:** `Polymorph (23)` explicitly skips `Scarecrow` (`step.rs:1241`), while `Duplicate (24)`, `TeleportOther (21)`, `TimeWarp (27)`, `LostTreasure (36)`, `OddAndEven (12)`, `Instant (44)`, and `Golden (39)` treat `Scarecrow` identically to an `Animal` (`idx > 0`).
10. **`Teleport (20)` Item Pickup vs `Thorns` Ordering (`step.rs:1125-1126`):** `collect_item_at` runs before `apply_wizard_thorns`, letting a `1 HP` `Wizard` survive landing on `Potion` + `Thorns` (`adv_eff_tp_potion_thorns_hp1`).

---

## Family Summary

| # | Family | Cases | Primary Code Surfaces Tested |
|---:|---|---:|---|
| 1 | `polymorph` | 10 | `apply_polymorph`, `auto_unlock_if_treasure_gone`, `hit_animal_from_wand`, `apply_collection` |
| 2 | `duplicate` | 9 | `apply_duplicate`, `MAX_EXTRA_TREASURES`, `beam::trace` (`Wrap`, `Reflection`) |
| 3 | `teleport` | 16 | `apply_teleport`, `apply_teleport_other`, `initial_end_occupied`, `apply_wizard_thorns` |
| 4 | `time_warp` | 9 | `apply_time_warp`, `exit_zone`, `nearest_free_tile`, `apply_additional` |
| 5 | `terrain` | 10 | `apply_build`, `apply_demolition`, `apply_the_exit`, `apply_thorns`, `apply_hidden_treasure`, `apply_the_pillar` |
| 6 | `meta_wand` | 6 | `step_cast` pre-loop snapshots, `Effect::Forget`, `Effect::Identify`, `Effect::Password` |
| 7 | `golden` | 11 | `GoldenState`, `hit_animal_from_wand`, `damage_animal` across all 17+ kill sources + `Friend` + `Scarecrow` |
| 8 | `edge_combos` | 14 | Simultaneous lethality, `Instant (44)`, `LostTreasure (36)`, `OddAndEven (12)`, `ShortBeam (43)`, `LeftRoot (19)`, `Energy (18)`, `Toxic (26)` |
| | **Total** | **85** | |

---

## Detailed Case Catalog

### Family 1: `polymorph` — `Polymorph (23)` Torture Matrix (`10` Cases)

| ID | Setup & Actions | `cinco-core` Behavior & Hypothesis Under Test |
|---|---|---|
| `adv_eff_poly_locked_treasure` | `[Penetration(40), Polymorph(23)]` east into 1-tile `Lock` vault `(4,2)` with Locked `Gem` (seed `901986` rolls `Chest`). | Transforms `Gem -> Chest` in place and keeps `locked_treasure = Some((4,2))` sealed. Tests whether polymorphing the locked `Treasure` keeps `Lock`s intact. |
| `adv_eff_poly_locked_to_key` | `[Penetration(40), Polymorph(23)]` east into `Lock` vault `(4,2)` with Locked `Gem` (seed `900103` rolls `0 = Key` on both draw 0 and draw 1). | Transforms Locked `Gem -> Key` while keeping `Lock`s sealed. Tests whether `Polymorph` allows rolling `Key (0)` on a locked `Treasure` and whether doing so unlocks the vault. |
| `adv_eff_poly_key_while_locked` | `Polymorph(23)` east onto `Zone` `Key (0)` at `(2,2)` while `locked_treasure = (4,4)` is sealed (seed `901980` rolls `Chest`). | Transforms `Key -> Chest`, leaving `(4,4)` locked forever. Tests whether Monkey X skips the `Zone`'s `Key` or auto-unlocks. |
| `adv_eff_poly_scarecrow` | `Polymorph(23)` east hitting only `Scarecrow` (`kind=5, hp=4/5`) at `(2,2)`. | Skips `Scarecrow` (`rev = 0`). Tests whether `CincoPaus.app` ignores `Scarecrow`, transforms it, or errors. |
| `adv_eff_poly_statuses` | `Polymorph(23)` east on sleeping+poisoned wounded `Frog (2,2)` and friendly+drained `Frog (4,2)` (`streak=5`, seed `901986` rolls `Rooster`). | Mutates `.kind` and `.hp` in place, preserving `asleep`, `poison_wand`, `toxic_counter`, `friendly`, `drained`, and `ability_uses`. Tests which flags persist vs reset. |
| `adv_eff_poly_lethal_rooster_drop` | `Polymorph(23)` (no `Golden`) east on wounded `Rooster (1/4)` at `(2,2)` (seed `900400` rolls `0 = Shrimp`, `max_hp=1 <= dmg=3`). | Overwrites `kind = Shrimp` before death -> **no** `Rooster` treasure drop. Tests `old_kind` vs `new_kind` check on lethal polymorph. |
| `adv_eff_poly_lethal_golden_ghost_add` | `[Golden(39,rev=0), Polymorph(23), Additional(29)]` east on wounded `Frog (1/3)` (`GhostOnDeath` on `Frog`) and wounded `Lizard (1/2)`, plus off-beam `Rooster (4,4)` (seed `902496` rolls `Shrimp` for both). | Both die lethally, triggering `Golden` drops on `(2,2)` and `(3,2)`, skipping `GhostOnDeath` (because `new_kind = Shrimp`), then `Additional` hits `Rooster`. Tests exact RNG order, lethal `Polymorph` + `Golden`, `GhostOnDeath` species timing, and `Additional`. |
| `adv_eff_poly_nonlethal_additional` | `[Polymorph(23), Additional(29,rev=0)]` east on single full-HP `Frog (2,2)`. | Non-lethal `Polymorph` leaves `cur_affected_tiles = 0`, so `Additional` immediately damages the polymorphed `Animal`. Tests whether `Polymorph` excludes its target from `Additional`. |
| `adv_eff_poly_then_collect` | `[Polymorph(23), Collection(35)]` east on `Gem (2,2)` while `locked_treasure = (4,4)` is sealed (seed `902500` rolls `0 = Key`). | `Polymorph` turns `Gem -> Key`, then `Collection` picks up the new `Key` and unlocks all `Lock`s. |
| `adv_eff_collect_then_poly` | `[Collection(35), Polymorph(23,rev=0)]` east on single `Gem (2,2)`. | `Collection` removes the `Gem` first; `Polymorph` finds 0 targets and stays `rev = 0`. |

---

### Family 2: `duplicate` — `Duplicate (24)` Torture Matrix (`9` Cases)

| ID | Setup & Actions | `cinco-core` Behavior & Hypothesis Under Test |
|---|---|---|
| `adv_eff_dup_locked_across_lock` | `[Penetration(40), Duplicate(24,rev=0)]` east across 4-`Lock`-enclosed `Chest (2,2)`. | Perpendicular edges are `Lock` (`!= Open`), so 0 clones spawn and `Duplicate` stays `rev = 0`. Tests whether `Duplicate` can cross a `Lock`. |
| `adv_eff_dup_locked_inside_vault` | `[Penetration(40), Duplicate(24)]` east across `Chest (2,2)` inside 2-tile `Lock` vault `{(2,2), (2,1)}`. | Clones `Chest` onto `(2,1)` across the internal `Open` edge; `locked_treasure = (2,2)` stays sealed. |
| `adv_eff_dup_key_cap0` | `Duplicate(24)` east on `Key (0)` at `(2,2)` with `extra_treasures_spawned = 0`. | Clones `Key (0)` and increments `extra_treasures_spawned: 0 -> 1`. Tests whether `Key` is duplicable and counts toward the cap. |
| `adv_eff_dup_key_cap10` | `Duplicate(24,rev=0)` east on `Key (0)` at `(2,2)` with `extra_treasures_spawned = 10`. | Refuses to clone at cap (`rev = 0`). Tests whether `Key` duplication obeys the 10-`Treasure` cap. |
| `adv_eff_dup_scarecrow` | `Duplicate(24,rev=0)` east hitting only `Scarecrow` (`kind=5, hp=4/5`) at `(2,2)`. | Clones a second 4-HP `Scarecrow`. Tests whether `CincoPaus.app` duplicates or ignores `Scarecrow`. |
| `adv_eff_dup_statuses` | `Duplicate(24)` east on wounded+sleeping+poisoned `Frog (2,2)` (only North open) and friendly+drained+`ability_uses=1` `Frog (4,2)` (`streak=5`, only South open). | Copies all 7 `extra` fields and `hp` verbatim onto each clone. Tests exact cloned fields. |
| `adv_eff_dup_zero_perp_blocked` | `Duplicate(24,rev=0)` east on `Frog (1,2)` (walled North & South) and `Frog (3,2)` (sleeping `Shrimp`s on `(3,1)` and `(3,3)`). | Both have 0 free perpendicular tiles -> no clones spawned, `Duplicate` stays `rev = 0`. |
| `adv_eff_dup_shared_tile_wrap` | `[Wrap(41), Duplicate(24)]` east from `(2,0)` along top row `y=0`, wrapping onto shared `Frog` + `Gem` at `(0,0)`. | Duplicates `Frog` then `Gem` south to `(0,1)` (never wrapping perpendicular across top border). Tests shared-tile RNG order and `Wrap` interaction. |
| `adv_eff_dup_reflection_corner` | `[Reflection(42), Duplicate(24)]` east from `(0,2)` hitting `Frog` directly ON East->North L-corner `(4,2)` (`h_walls[4][3]=Wall`). | Uses entry dir `East` (perp = `{N,S}`) -> spawns clone at `(4,1)` with 0 RNG draws. If Monkey X uses exit dir `North` (perp = `{W,E}`), clone spawns at `(3,2)`. |

---

### Family 3: `teleport` — `Teleport (20)` & `TeleportOther (21)` Torture Matrix (`16` Cases)

| ID | Setup & Actions | `cinco-core` Behavior & Hypothesis Under Test |
|---|---|---|
| `adv_eff_tp_thorns_lethal_golden` | `Teleport(20)` east with `Wizard` `hp=1` onto `Thorns` at `(4,2)` placed by `Wand 1` (which holds `Golden(39,rev=0)`). | Kills `Wizard` (`hp=0, Outcome::Lost`), clears `Thorns`, and does **not** trigger `Golden` drop on `Wizard`. |
| `adv_eff_tp_potion_thorns_hp1` | `Teleport(20)` east with `Wizard` `hp=1` onto `(4,2)` containing both `Potion` and `Thorns`. | Collects `Potion` (`hp: 1 -> 2`) before applying `Thorns` (`2 -> 1`, survives). Reversed order kills `Wizard`. |
| `adv_eff_tp_onto_key_unlocks` | `Teleport(20)` east onto `Key (0)` at `(4,2)` while `locked_treasure = (4,4)` is sealed. | Collects `Key` and immediately unlocks all `Lock`s. |
| `adv_eff_tp_onto_book_order` | `Teleport(20)` east onto `Book (3)` at `(4,2)` with awake `Frog (0,4)` and 2 unrevealed slots. | Reveals random slot **immediately** during `Teleport` (before `Animal` phase `Shuffle(actors)`), unlike `Move` which defers `Book` reveals. |
| `adv_eff_tp_onto_5th_gem` | `Teleport(20)` east onto `Gem (1)` at `(4,2)` with `gems = 4`. | Increments `gems: 4 -> 5`, then `check_five_gem_offer` opens the 5-`Gem` `Artifact` modal (`gems -> 0`). |
| `adv_eff_tp_pen_locked_treasure` | `[Penetration(40), Teleport(20)]` east piercing `Lock` onto Locked `Chest` at `(4,2)`. | Teleports inside vault, collects Locked `Chest`, and auto-unlocks all `Lock`s. |
| `adv_eff_tp_pen_locked_empty` | `[Penetration(40), Teleport(20)]` east piercing `Lock` onto empty `(4,2)` inside 2-tile `Lock` vault `{(4,2), (4,3)}` (`Chest` at `(4,3)`). | `Wizard` lands adjacent to Locked `Chest` inside the vault; reachability check in `auto_unlock_if_treasure_gone` immediately unlocks all `Lock`s. |
| `adv_eff_tpother_then_tp` | `[TeleportOther(21), Teleport(20,rev=0)]` east with `Frog` at beam end `(4,2)`. | `TeleportOther` vacates `(4,2)`, yet `Teleport` still refuses due to pre-cast `initial_end_occupied` (`rev = 0`). Tests whether `TeleportOther` allows `Teleport` to land. |
| `adv_eff_tp_then_explosion` | `[Teleport(20), Explosion(3)]` east onto open `(4,2)` with `Frog` at `(4,3)`. | `Wizard` teleports to `(4,2)` first, then `Explosion` at `(4,2)` hits the freshly teleported `Wizard` (`hp: 5 -> 4`). |
| `adv_eff_explosion_then_tp` | `[Explosion(3), Teleport(20)]` east onto open `(4,2)` with `Frog` at `(4,3)`. | Reverse order control: `Explosion` fires while `Wizard` is at `(0,2)` (`hp` stays `5`), then `Teleport` moves `Wizard` to `(4,2)`. |
| `adv_eff_tp_then_fire_newshrimp` | `[Teleport(20), Fire(1,rev=0), NewShrimp(15,rev=0)]` east onto open `(4,2)` with `Rooster` at `(4,3)`. | After `Wizard` lands on `(4,2)`, occupying `(4,2)` suppresses `Fire` radiation to `(4,3)` (`rev = 0`) and blocks `NewShrimp` (`rev = 0`). |
| `adv_eff_tp_then_identify` | `[Teleport(20), Identify(46)]` east from `(0,2)` to `(4,2)` with both `wands[0].slots[2]` and `wands[4].slots[2]` unrevealed. | Uses post-teleport `Wizard` position `(4,2)` to reveal `wands[4].slots[2]`. Tests OLD vs NEW coordinate. |
| `adv_eff_tp_then_forget` | `[Teleport(20), Forget(47)]` east from `(0,2)` to `(4,2)` with both `wands[0].slots[2]` and `wands[4].slots[2]` revealed. | Uses post-teleport `Wizard` position `(4,2)` to re-roll `wands[4].slots[2]`. Tests OLD vs NEW coordinate. |
| `adv_eff_tpother_scarecrow` | `TeleportOther(21,rev=0)` east hitting only `Scarecrow` (`kind=5`) at `(2,2)`. | Teleports `Scarecrow` (`idx > 0`). Tests whether Monkey X teleports or ignores `Scarecrow`. |
| `adv_eff_tpother_locked_key_thorns` | `[Penetration(40), TeleportOther(21)]` east hitting `Key (2,2)`, Locked `Chest (4,2)`, and `Frog (3,2)` with 17 sleeping `Shrimp`s forcing `Frog` onto the sole open tile `(4,0)` carrying `Thorns`. | Teleports `Key`, teleports Locked `Chest` (auto-unlocking `Lock`s), and teleports `Frog` onto `(4,0)` **without** triggering `Thorns`. Tests all three interactions. |
| `adv_eff_tpother_board_full` | `TeleportOther(21,rev=0)` east on `Frog (2,2)` with all 18 tiles outside `beam | wiz_adj` occupied by sleeping `Shrimp`s. | Zero valid destinations -> graceful no-op (`rev = 0`, 0 RNG draws). |

---

### Family 4: `time_warp` — `TimeWarp (27)` Torture Matrix (`9` Cases)

| ID | Setup & Actions | `cinco-core` Behavior & Hypothesis Under Test |
|---|---|---|
| `adv_eff_tw_scarecrow` | `TimeWarp(27,rev=0)` east hitting only `Scarecrow` (`kind=5`) at `(2,2)`. | Warps `Scarecrow` into `warped_actors`. Tests whether Monkey X warps or ignores `Scarecrow`. |
| `adv_eff_tw_statuses_cast_exit` | 2 actions from `(4,2)` (`exit=(5,2)`): `cast west` `TimeWarp(27)` on sleeping+poisoned `Frog (2,2)` and friendly `Frog (1,2)`, then `move east` into `Zone 1`. | Preserves `asleep`, `poison_wand`, `toxic_counter`, and `friendly` both inside `warped_actors` and upon re-materializing in `Zone 1`. |
| `adv_eff_tw_key_while_locked` | `TimeWarp(27)` east on `Zone` `Key (0)` at `(2,2)` while `locked_treasure = (4,4)` is sealed. | Warps `Key` into `warped_items`, leaving `(4,4)` locked. Tests whether `Key` can be warped while locked. |
| `adv_eff_tw_locked_treasure` | `[Penetration(40), TimeWarp(27)]` east piercing `Lock` onto Locked `Chest (4,2)`. | Warps Locked `Chest` out and immediately unlocks all `Lock`s via `auto_unlock_if_treasure_gone`. |
| `adv_eff_tw_beam_vs_list_order` | `TimeWarp(27)` east with `Lizard(3,2)` stored before `Frog(1,2)` in `actors`, and `Chest(3,2)` stored before `Gem(1,2)` in `items`. | Appends to `warped_actors`/`warped_items` in **beam order** (`(1,2)` then `(3,2)`). Distinguishes beam order from list order. |
| `adv_eff_tw_additional_item_only` | `[TimeWarp(27), Additional(29,rev=0)]` east warping only `Gem (2,2)` (0 `Animal`s on beam) with off-beam `Frog (2,4)`. | Warping an `Item` sets `prev_triggered = true`, firing `Additional` onto `Frog (2,4)`. |
| `adv_eff_tw_then_dup` | `[TimeWarp(27), Duplicate(24,rev=0)]` east on shared `Frog` + `Gem` at `(2,2)`. | `TimeWarp` empties `(2,2)` first -> `Duplicate` stays `rev = 0`. |
| `adv_eff_dup_then_tw` | `[Duplicate(24), TimeWarp(27)]` east on shared `Frog` + `Gem` at `(2,2)`. | `Duplicate` places clones off-beam first, then `TimeWarp` warps the originals. |
| `adv_eff_tw_exit_collisions` | `move east` from `(4,2)` (`Zone 0 -> Zone 1`, seed `904000`, 0 `Zone 0` items) with `warped_actors` at `(0,2)` (`Wizard`), `(4,2)` (`Exit`), `(3,2)` (`Locked Treasure`) and `warped_items` at `(0,2)` (`Wizard`), `(0,3)` (`Key`), `(3,2)` (`Locked Treasure`). | Tests `nearest_free_tile` tie-breaks on `Wizard`/`Key`/`Locked Treasure` collisions, whether a warped `Animal` lands on `Exit` or inside the sealed `Lock` vault, and whether a warped `Key` on `Wizard`'s spawn tile is stood on vs auto-collected. |

---

### Family 5: `terrain` — Same-Wand Wall & Door Mutation Chains (`10` Cases)

| ID | Setup & Actions | `cinco-core` Behavior & Hypothesis Under Test |
|---|---|---|
| `adv_eff_terr_build_then_hidden` | `[Build(30), HiddenTreasure(37)]` east from `(0,2)` where `(1,2)` already has North & South `Wall`s. | `Build` places West `Wall` `v(1,2)`, turning `(1,2)` into a 3-wall niche; `HiddenTreasure` reads walls live and spawns a `Treasure` on `(1,2)`. |
| `adv_eff_terr_build_breaks_pillar` | `[Build(30), Reflection(42), ThePillar(38,rev=0)]` east from `(1,2)`, reflecting `(2,2)->(3,2)->(3,1)->(2,1)` into initially isolated `v(2,1)`. | `Build` adds `v(2,2)`, sharing vertex `(2,2)` with `v(2,1)` (degree `1 -> 2`); `ThePillar` checks isolation live and stays `rev = 0`. |
| `adv_eff_terr_demolish_then_thorns` | `[Demolition(31), Thorns(33)]` east from `(0,2)` with `h(1,2)=Wall` and `v(3,2)=Wall`. | `Demolition` destroys `v(3,2)`, giving `(2,2)` 4 open edges; `Thorns` immediately places `Thorns` on `(2,2)`. |
| `adv_eff_terr_build_then_demolish` | `[Build(30,rev=0), Demolition(31)]` east into 3-walled dead-end `(1,2)`. | `Build` checks connectivity before `Demolition`, refuses to isolate `(1,2)` (`rev = 0`), then `Demolition` opens `v(2,2)`. |
| `adv_eff_terr_demolish_then_build` | `[Demolition(31), Build(30)]` east into the identical dead-end `(1,2)`. | `Demolition` opens `v(2,2)` first, so `Build` keeps all 25 tiles connected and succeeds. |
| `adv_eff_terr_build_with_locked_room` | `Build(30)` east on open board with sealed 1-tile `Lock` vault `(4,4)` (`24` reachable tiles). | Compares `after == before` (`24 == 24`) and succeeds (rather than requiring `25` reachable tiles). |
| `adv_eff_terr_exit_onto_entrance` | `TheExit(32,rev=0)` west from `(2,2)` striking `(-1,2)` where `Entrance = (-1,2)` sits. | Moves `Exit` directly onto `(-1,2)`. Tests whether Monkey X permits co-locating `Exit` with `Entrance` or refuses (`rev = 0`). |
| `adv_eff_terr_exit_onto_secret_door` | `TheExit(32,rev=0)` north from `(2,2)` striking `(2,-1)` where `SecretDoor = (2,-1)` sits. | Moves `Exit` onto `(2,-1)`. Tests whether Monkey X permits overlapping `SecretDoor` or refuses (`rev = 0`). |
| `adv_eff_terr_exit_into_locked_vault` | `[Penetration(40), TheExit(32,rev=0)]` east piercing `Lock` into vault `(4,2)` and hitting `(5,2)`. | Moves `Exit` inside the sealed vault while keeping `Lock`s intact. |
| `adv_eff_terr_pillar_adj_lock` | `ThePillar(38,rev=0)` east hitting `Wall` `v(3,2)` whose endpoint `(3,2)` touches `Lock` `h(3,2)` around locked `(3,1)`. | `vertex_wall_degree` counts `Lock` (`!= Open`) as degree `2`, disqualifying `ThePillar` (`rev = 0`). Tests whether Monkey X counts `Lock`s for pillar isolation. |

---

### Family 6: `meta_wand` — `Forget (47)` & `Identify (46)` Self-Wand Mutation (`6` Cases)

| ID | Setup & Actions | `cinco-core` Behavior & Hypothesis Under Test |
|---|---|---|
| `adv_eff_meta_forget_earlier_slot` | `Wizard` at `(0,0)` casts `Wand 0` `[Attack(0,rev=1), ..., Forget(47), ...]` east at `Frog (2,0)`. | `Attack` hits `Frog`, then `Forget` re-rolls already-executed slot 0 (`rev: 1 -> 0`). Baseline self-wand control. |
| `adv_eff_meta_forget_self_slot` | `Wizard` at `(0,2)` casts `Wand 0` `[..., Forget(47,rev=1) at slot 2, ...]` east. | `Forget` overwrites its own slot 2 with a new `Effect`, then `step_cast` sets `slots[2].revealed = true`! Prime suspect: does `CincoPaus.app` keep the new slot unrevealed (`rev = 0`)? |
| `adv_eff_meta_forget_later_attack` | `Wizard` at `(0,4)` casts `Wand 0` `[..., Forget(47) at slot 1, ..., Attack(0,rev=1) at slot 4]` east at `Frog (2,4)`. | Because `slot_effects` is snapshotted, slot 4 still executes `Attack (0)` and re-reveals the freshly rolled slot 4! Tests snapshot vs live slot reading. |
| `adv_eff_meta_forget_later_instant` | `Wizard` at `(0,4)` casts `Wand 0` `[Forget(47) at slot 0, ..., Instant(44,rev=1) at slot 4]` east with `Frog (4,4)`. | `has_instant` is snapshotted pre-loop, so `Instant` still skips the `Animal` phase even after slot 4 is overwritten. Tests pre-loop vs post-loop `Instant` check. |
| `adv_eff_meta_forget_later_golden` | `Wizard` at `(0,3)` casts `Wand 0` `[Forget(47) at slot 0, Attack(0) at slot 1, ..., Golden(39,rev=1) at slot 3, ...]` east at `Shrimp (2,3)`. | `has_golden` is snapshotted pre-loop, so `Attack` still drops a `Golden` treasure after `Golden` is overwritten. Tests pre-loop vs live `Golden` check. |
| `adv_eff_meta_identify_later_password` | `Wizard` at `(0,4)` casts `Wand 0` `[Identify(46,rev=0) at slot 0, ..., Password(4,rev=0) at slot 4]` east at `Frog (2,4)`. | `was_revealed` is read live on slot 4, so `Identify` unlocks `Password (4)` to deal `2` dmg on the **same** cast. Tests live vs pre-cast reveal snapshot. |

---

### Family 7: `golden` — `Golden (39)` Exhaustive Kill-Source & Friendly-Fire Audit (`11` Cases)

Every case starts with `Golden (39)` **unrevealed (`rev = 0`)** and empty target tiles so each kill independently proves both `Treasure` spawning and `Golden` reveal.

| ID | Kill Source(s) Tested | `cinco-core` Behavior & Hypothesis Under Test |
|---|---|---|
| `adv_eff_gold_fire_debris` | `Fire (1)` at `(2,3)` + `Debris (2)` behind wall at `(3,1)` | Both off-beam 1-HP kills drop `Golden` `Treasure`s and reveal `Golden`. |
| `adv_eff_gold_explosion` | `Explosion (3)` off-beam diagonal at `(3,3)` | Diagonal 3×3 kill drops `Golden` `Treasure` and reveals `Golden`. |
| `adv_eff_gold_expensive_password` | `ExpensiveKill (48)` on `Frog (1,2)` (`gems=1`) + `Password (4,rev=1)` on `Lizard (3,2)` | Both kills drop `Golden` `Treasure`s on their respective tiles. |
| `adv_eff_gold_cocktail_earthquake` | `ShrimpCocktail (5)` eating `Shrimp (1,2)` (`wiz_hp=3`) + `TheEarthquake (49)` killing off-beam `Shrimp (4,4)` | Both eaten `Shrimp` and off-beam quake kill drop `Golden` `Treasure`s. |
| `adv_eff_gold_lizard_frog_death` | `LizardDeath (7)` at `(2,2)` + `FrogDeath (8)` at `(3,2)` | Both species instant-kills drop `Golden` `Treasure`s. |
| `adv_eff_gold_rooster_death` | `RoosterDeath (9)` on `Rooster (2,2)` | Drops **1** `Treasure` (`is_rooster || golden`) and reveals `Golden (rev: 0 -> 1)`. Tests single vs double drop and whether `Golden` stays unrevealed on a `Rooster` kill. |
| `adv_eff_gold_finish_goliath` | `FinishOff (10)` on wounded `Lizard (2,2)` + `Goliath (11)` on full `Frog (3,2)` (`wiz_hp=2`) | Both conditional kills drop `Golden` `Treasure`s. |
| `adv_eff_gold_odd_blood_exact` | `Blood (14)` on bloody `(1,2)` + `OddAndEven (12)` on `(2,2)` + `ExactTarget (13)` on `(4,2)` | All three kills drop `Golden` `Treasure`s on their respective tiles. |
| `adv_eff_gold_mirror_additional` | `TheMirror (28)` off-beam kill at `(4,4)` (triggered by Friendly `Frog (2,2)`) + `Additional (29)` off-beam kill at `(0,4)` | Both off-beam kills drop `Golden` `Treasure`s. |
| `adv_eff_gold_friendly` | `Attack (0)` killing 1-HP **Friendly `Frog`** at `(2,2)` | Drops `Golden` `Treasure` and reveals `Golden`. Tests friendly-fire `Golden` eligibility. |
| `adv_eff_gold_scarecrow` | `Attack (0)` destroying 1-HP **`Scarecrow`** (`kind=5`) at `(2,2)` | Drops `Golden` `Treasure` and reveals `Golden`. Tests whether destroying a decoy drops `Golden` `Treasure`. |

*(Lethal `Polymorph (23)` + `Golden (39)` is covered in Family 1: `adv_eff_poly_lethal_golden_ghost_add`.)*

---

### Family 8: `edge_combos` — Simultaneous Lethality, `Instant (44)` & Multi-Effect Combos (`14` Cases)

| ID | Setup & Actions | `cinco-core` Behavior & Hypothesis Under Test |
|---|---|---|
| `adv_eff_edge_explosion_mutual_kill` | `Explosion(3)` at `(4,2)` with `Wizard (3,2, hp=1)` and last `Shrimp (4,3, hp=1)`. | Sets `Wizard` `hp=0, Outcome::Lost` and still kills `Shrimp (4,3)` before returning. Tests exact mutual-kill persistence/end state. |
| `adv_eff_edge_explosion_then_earthheal` | `[Explosion(3), EarthHeal(16)]` south from `(2,3)` with `Wizard` `hp=1`. | `Explosion` drops `hp: 1 -> 0 (Lost)`, then `EarthHeal` heals `0 -> 1` while `outcome` stays `Lost`. Prime suspect: can `EarthHeal` rescue a `0 HP` `Wizard` mid-cast? |
| `adv_eff_edge_instant_5th_gem` | `[Collection(35), Instant(44,rev=0)]` east picking up 5th `Gem (2,2)` (`gems=4`) with living `Frog (4,4)`. | Opens 5-`Gem` `Artifact` modal (`modal=[7,8,-1,0]`) immediately while `Instant` reveals and skips the `Animal` phase (`ac=20`). |
| `adv_eff_edge_instant_only_friendly` | `Instant(44,rev=0)` east when only non-`Wizard` actor is Friendly `Frog (4,4)` (0 foes). | `actor_len > 1` -> reveals `Instant` and freezes `action_counter = 20`. Tests whether `Instant` counts `Friend`s or requires `Foe`s. |
| `adv_eff_edge_instant_only_scarecrow` | `Instant(44,rev=0)` east when only non-`Wizard` actor is `Scarecrow (4,4)` (0 foes). | `actor_len > 1` -> reveals `Instant` and freezes `action_counter = 20`. Tests whether `Instant` counts `Scarecrow`. |
| `adv_eff_edge_lost_treasure_friendly` | `LostTreasure(36,rev=0)` east passing only through Friendly `Frog (2,2)`. | `initial_beam_had_animals = true` -> blocks `LostTreasure` (`rev = 0`). Tests whether `Friend` blocks `LostTreasure`. |
| `adv_eff_edge_lost_treasure_scarecrow` | `LostTreasure(36,rev=0)` east passing only through `Scarecrow (2,2)`. | `initial_beam_had_animals = true` -> blocks `LostTreasure` (`rev = 0`). Tests whether `Scarecrow` blocks `LostTreasure`. |
| `adv_eff_edge_odd_even_friendly` | `OddAndEven(12)` east over `[Friend(1,2), Foe(2,2), Foe(3,2), Friend(4,2)]`. | Counts `Friend`s in parity sequence: spares #1 & #3, kills `Foe` #2 and `Friend` #4. |
| `adv_eff_edge_odd_even_scarecrow` | `OddAndEven(12)` east over `[Scarecrow(1,2), Foe(2,2), Foe(3,2), Scarecrow(4,2)]`. | Counts `Scarecrow`s in parity sequence: spares #1 & #3, kills `Foe` #2 and `Scarecrow` #4. |
| `adv_eff_edge_short_beam_reflection_corner` | `[Attack(0), Reflection(42,rev=0), ShortBeam(43,rev=0)]` east with `Frog` ON East->North L-corner `(4,2)` and `Lizard` at `(4,1)`. | Stops on `(4,2)` (`Lizard` unharmed), reveals `ShortBeam (43)`, and keeps `Reflection (42)` **unrevealed (`rev = 0`)**. |
| `adv_eff_edge_exact_wrap_short_pen` | `[Penetration(40,rev=0), Wrap(41,rev=0), ShortBeam(43,rev=0), ExactTarget(13,rev=0)]` east from `(2,2)` piercing `v(4,2)=Wall`, wrapping East border to `Frog (0,2)` with open `(1,2)` behind it. | All four modifiers/effects activate and reveal in one cast, terminating on `(0,2)` and instant-killing `Frog (0,2)`. |
| `adv_eff_edge_left_root_personal_wand` | `LeftRoot(19,rev=0)` west from `(2,2)` on `Wand 0`'s last charge (`wands[1..5]` all `0` charges), while active `PersonalWand` (`wands[5]`) has `2` charges. | Checks only `wands[..5]` -> refuses to root (`rev = 0`). Tests whether Monkey X counts `PersonalWand` charges. |
| `adv_eff_edge_energy_reflection_column` | `[Reflection(42), Energy(18)]` north from `(1,2)` bouncing off North outer border at `(1,0)` (`v(1,0)=Wall`) and stopping at `(4,0)` (`h(4,1)=Wall`), with `Wand 1` and `Wand 4` at `0` charges. | Recharges `Wand 4` (last beam tile with `y == 0`) rather than `Wand 1` (column where North border was struck). Prime bug suspect! |
| `adv_eff_edge_toxic_then_additional` | `[Toxic(26), Additional(29,rev=0)]` east on single `Frog (2,2)`. | `Toxic` leaves `cur_affected_tiles = 0`, so `Additional` hits the same `Frog (2,2)`. Tests whether `Toxic` marks its target as affected. |
