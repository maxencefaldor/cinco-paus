# Adversarial Edge-Case Campaign II — `Animal` AI, Two-Faction `Streak` Traits, `Artifact`s & Statuses

> **Target:** *Cinco Paus* v1.10 (`1.91`) vs. `crates/cinco-core` (`ai.rs`, `artifact.rs`, `zone.rs`, `step.rs`, `state.rs`)
> **Generator:** [`scripts/fuzz_cases_ai_artifacts.py`](../scripts/fuzz_cases_ai_artifacts.py) (**81** deterministic `.monkeystate` cases)
> **Live Differential Fuzzer & Verifier:** [`scripts/diff_fuzzer.py`](../scripts/diff_fuzzer.py)
> **Canonical Ontology (`AGENTS.md`):** `Game`, `Zone`, `Wizard`, `Animal`, `Foe`, `Friend`, `Wand`, `Effect`, `Charge`, `Beam`, `Wall`, `Lock`, `Door`, `Thorns`, `Item`, `Treasure`, `Artifact`, `Health`, `Action`, `Score`, `Streak`.

---

## 1. Highest-Yield Code-Audit Bug Hypotheses

Line-by-line adversarial inspection of `crates/cinco-core/src/{ai.rs,artifact.rs,zone.rs,step.rs,state.rs}` plus CPU trace replay of the open Zone-4 replay divergence (`full_game_unsynced_run1_04_z4`, `-450` LCG delta) exposed **12 concrete, high-probability divergence candidates**:

| # | Suspect Hotspot | Current `cinco-core` Behavior | Red-Team Hypothesis | Target Cases |
|---:|---|---|---|---|
| 1 | `ai.rs:965–1017` (`BFS #2`) | Multi-wave `while deferred_len > 0` re-queuing `occ` tiles wave by wave (`4` LCG draws/pop) | `CincoPaus.app` may run flat ignore-`occ` `BFS #2` or differ on unacted/sleeping `occ` stacks (top suspect for `z4` `-450` LCG delta) | `z4_ai_01`, `z4_ai_02`, `z4_ai_04`–`08` |
| 2 | `ai.rs:1272–1308` (`Trapped` / `RETRY`) | `has_unacted` counts unacted sleeping & `entering` allies; `retry` executes strictly once | Sleeping allies may not trigger retry, OR multi-foe trapped chains may retry to fixpoint | `z4_ai_09`–`12` |
| 3 | `ai.rs:538–550` (`WandForget 5`) | Re-rolls `wands[wx].slots[wy]` **unconditionally** without checking `revealed` | Unlike `Effect::Forget (47)` and `TrashRod +73`, `WandForget` may no-op on unrevealed slots | `stk_05`, `stk_06` |
| 4 | `step.rs:262–278` (`resolve_wizard_sleep`) | Runs `5` animal + `action_counter` turns **without** calling `tick_wizard_toxic` | `Wizard` `Toxic` may tick during the `5` sleep auto-turns and wake the `Wizard` early on `1` HP damage | `stk_03`, `stk_04` |
| 5 | `step.rs:213–237` + `ai.rs:609–612` (`EscapeCloak` vs `WandDiscardArtifact`) | `EscapeCloak` reflects attacks before Pass 0, then `WandDiscardArtifact` pops `active[0]`, causing `consume_escape_cloak` to skip upgrades (`62 Curar`, etc.) | If `EscapeCloak` consumes before Pass 0, upgrade `62` fires AND `WandDiscardArtifact` pops `active[1]` instead | `stk_07` |
| 6 | `artifact.rs:457–477` (`Mushrooms +53`) | Prepends all `5` `Treasure`s onto `pool[0..5]` **without** checking `item_at(pool[k]).is_none()` | Existing floor `Item`s on hit `Animal` tiles may skip, spill, or overwrite instead of stacking two items on one tile | `art_14` |
| 7 | `artifact.rs:1216–1219` (`Instante` `23` / `78`) | Always skips `action_counter` even when `actor_len == 1` (`0` living `Animal`s) | May require `actor_len > 1` like `Wand` `Effect::Instant (44)` (`step.rs:712`), ticking `action_counter` on an empty board | `art_29`, `art_30` |
| 8 | `ai.rs:253`, `836–842` (`Ghost` flee & pursuer) | Neither `try_ghost_flee` nor non-`Ghost` pursuer stepping into `gpos` checks floor `Thorns` | Fleeing `Ghost` or pursuing `Animal` may trigger `Thorns` (and delayed `Golden 39`) | `fac_07` |
| 9 | `ai.rs:136–143` (`GhostOnDeath 10`) + `step.rs:1215` (`Sleep 22`) | Dying `Friend` spawns a **Hostile** `Ghost` (`friendly = false`); later non-damage `Sleep (22)` slot still sleeps the spawned `Ghost` | Dying `Friend` may spawn a `Friend` `Ghost`; `Sleep` may respect `ctx.skip_mask` | `fac_09`, `fac_10` |
| 10 | `ai.rs:794, 812, 861` (`FirstStrikeDouble 15`, `TeleportAfterAttack 16`) | Only triggers when `t_idx == 0` (`Foe` -> `Wizard`), never `Friend` -> `Foe` or `Foe` -> `Scarecrow` | `CincoPaus.app` may apply `15` (`2` dmg) and `16` (teleport) to `Scarecrow`/`Friend` melee strikes too | `fac_12`, `fac_13`, `fac_22` |
| 11 | `ai.rs:868, 1197` (`Friend` `Streak` `Wand`s) | Explicitly blocks `friendly == true` from casting species `Streak` `Wand`s (`0..=9`) | Charmed `Friend`s may still fire their species `Wand` (`WandAttack`, `WandHeal`, `WandShrimp`) | `fac_18`–`20` |
| 12 | `step.rs:213` (`Protect 45` + `EscapeCloak 7`) & `artifact.rs:88–119` (`Haruspex 4+6`) | `Protect` suppresses `EscapeCloak`; `Haruspex +4` kills center `Rooster` before `+6` checks `has_target` (`0` vs `18` shake draws) | Precedence or execution order may invert | `art_01`, `art_02`, `art_24` |

---

## 2. Family 1 — Zone-4 `Lock` AI, Multi-Wave `BFS #2`, `Trapped` & `RETRY` (`20` Cases)

| ID | Seed | Action(s) | Scenario & Exact Oracle Signal |
|---|---:|---|---|
| `z4_ai_01_exact_run1_z4_t0` | `-474407825` | `move:south` | Exact Turn 0 of `full_game_unsynced_run1_04_z4` (`Lock`s + `Lizard@(4,4)` trapped behind `Ghost@(3,4)`). Isolates Turn-0 parity immediately. |
| `z4_ai_02_exact_run1_z4_t0_to_t3` | `-474407825` | `move:south`, `cast w0/w1/w2 south` | Exact Turns 0–3 of `full_game_unsynced_run1_04_z4` (`Sleep`, `Demolition`, `Build`, `TeleportOther`, `Instant`). Bisects `z4` `-450` LCG delta. |
| `z4_ai_03_sleep_adj_cast_turn` | `920003` | `cast w0 south` | `Sleep (22)` cast onto open-adjacent awake `Frog@(2,2)`. Verifies `skip_mask` keeps `Frog` asleep on cast turn instead of proximity-waking. |
| `z4_ai_04_bfs2_wave1_unacted_awake_ally` | seeded order | `move:south` | 1-wide corridor: `Lizard@(1,2)` acts **before** awake `Frog@(2,2)` with open pocket `(0,2)`. Wave-1 `BFS #2` through unacted awake `occ`. |
| `z4_ai_05_bfs2_wave2_two_sleeping_allies` | `920005` | `move:south` | Corridor with **2** stacked sleeping `Frog`s `(2,2)+(3,2)` blocking `Lizard@(1,2)` with pocket `(0,2)`. Forces **Wave-2 `BFS #2`**. |
| `z4_ai_06_bfs2_wave3_three_sleeping_allies` | `920006` | `move:south` | Corridor with **3** stacked sleeping `Frog`s `(1..3,2)` blocking `Lizard@(0,2)` with pocket `(0,1)`. Forces **Wave-3 `BFS #2`** (maximum LCG sensitivity). |
| `z4_ai_07_bfs2_free_first_step` | `920007` | `move:south` | `Lizard@(1,2)` has empty first step `(2,2)` leading to sleeping `Frog@(3,2)` -> `Wizard`. Tests free-first-step branch (`ai.rs:1020`). |
| `z4_ai_08_bfs2_blocked_first_step_two_fallbacks` | `920008` | `move:south` | `Lizard@(1,2)` blocked at `(2,2)` with **2** open fallback dead-ends `(0,2)` & `(1,3)`. Verifies `0` extra `ai_dirs` shuffles (`ai.rs:1026`). |
| `z4_ai_09_trapped_retry_into_bfs2` | seeded order | `move:south` | `Shrimp@(0,2)` `Trapped` behind `Lizard@(1,2)` who ducks into `(1,3)` around sleeper `(2,2)`; `Shrimp` retries and enters `BFS #2`. |
| `z4_ai_10_trapped_behind_unacted_sleeper` | seeded order | `move:south` | `Shrimp@(0,2)` `Trapped` behind **unacted sleeping** `Frog@(1,2)`. Probes `ai.rs:1273` (`has_unacted` counting sleepers -> extra BFS LCG burn). |
| `z4_ai_11_trapped_chain_three_foes` | seeded order | `move:south` | 3 awake foes stacked `(0,2),(1,2),(2,2)` ordered `[Rear, Mid, Front]`. Distinguishes single `retry` pass (`ai.rs:1291`) vs fixpoint retry loop. |
| `z4_ai_12_trapped_unacted_entering_frog` | seeded order | `move:south` | `Shrimp@(0,2)` `Trapped` behind already-acted sleeper while `entering` `Frog@(-1,0)` is unacted. Tests whether `entering` counts in `has_unacted`. |
| `z4_ai_13_lock_blocks_short_path_detour` | `920013` | `move:south` | Zone-4 purple `Lock (2)` blocks direct 1-step path `(2,2)->(2,1)` while open detour around east exists. |
| `z4_ai_14_lock_seals_animal_pocket` | `920014` | `move:south` | `Frog@(1,1)` sealed inside 4-tile pocket strictly by purple `Lock`s (`2`). Verifies Step 7 random-walk (`+1` shuffle). |
| `z4_ai_15_phasewalls_bfs_through_lock` | `920015` | `move:west` | Hostile `Lizard` with `PhaseWalls (11)` separated from `Wizard` by a vertical purple `Lock (2)` barrier (`ai.rs:348`). |
| `z4_ai_16_phasewalls_melee_through_lock` | `920016` | `move:south` | Hostile `Lizard@(1,2)` with `PhaseWalls (11)` directly adjacent to `Wizard@(2,2)` across a purple `Lock (2)`. |
| `z4_ai_17_friendly_bfs2_through_friend` | `920017` | `move:east` | Friendly `Frog@(1,2)` runs `BFS #2` through sleeping Friendly `Lizard@(2,2)` chasing Hostile `Rooster@(4,2)`. |
| `z4_ai_18_shy_only_bfs1_adj_wizard` | `920018` | `move:south` | Hostile `Shy (18)` `Shrimp@(2,2)` whose only `BFS #1` step `(1,2)` is open-adjacent to `Wizard@(0,2)` -> refuses step. |
| `z4_ai_19_shy_bfs1_adj_across_wall` | `920019` | `move:south` | Hostile `Shy (18)` `Shrimp@(2,2)` whose `BFS #1` step `(1,2)` is Manhattan-adjacent to `Wizard@(0,2)` **across a solid `Wall`** (`ai.rs:937`). |
| `z4_ai_20_shy_bfs2_fallback_lock_adj_wizard` | `920020` | `move:south` | Hostile `Shy (18)` `Shrimp@(2,2)` enters `BFS #2` fallback onto `(1,2)` adjacent to `Wizard@(0,2)` across a `Lock` (`ai.rs:1018`). |

---

## 3. Family 2 — Two-Faction & Friendly-`Animal` × `Streak` Upgrade Matrix (`22` Cases)

| ID | Seed | Action(s) | Scenario & Exact Oracle Signal |
|---|---:|---|---|
| `fac_01_friend_frog_bumps_awake_foe_ghost` | `920101` | `move:east` | Friendly `Frog@(2,2)` bumps awake Hostile `Ghost@(3,2)` (open flee tile `(4,2)`). Verifies `Ghost` flee + Friendly step-in. |
| `fac_02_friend_frog_bumps_sleeping_foe_ghost` | `920102` | `move:east` | Friendly `Frog@(2,2)` bumps **sleeping** Hostile `Ghost@(3,2)` (open neighbors) -> direct kill, no flee. |
| `fac_03_friend_frog_bumps_cornered_foe_ghost` | `920103` | `move:east` | Friendly `Frog@(2,2)` bumps **cornered** awake Hostile `Ghost@(3,2)` -> 1 flee shuffle, direct kill. |
| `fac_04_foe_frog_bumps_awake_friend_ghost` | `920104` | `move:east` | Hostile `Frog@(2,2)` bumps awake Friendly `Ghost@(3,2)` -> `Ghost` flees & skips upcoming Friendly phase (`fled_mask`). |
| `fac_05_foe_frog_bumps_sleeping_friend_ghost` | `920105` | `move:east` | Hostile `Frog@(2,2)` bumps **sleeping** Friendly `Ghost@(3,2)` -> direct kill without fleeing. |
| `fac_06_foe_frog_bumps_cornered_friend_ghost` | `920106` | `move:east` | Hostile `Frog@(2,2)` bumps **cornered** awake Friendly `Ghost@(3,2)` -> 1 flee shuffle, direct kill. |
| `fac_07_ghost_flee_onto_thorns_and_pursuer_thorns` | `920107` | `move:east` | Friendly `Frog@(2,2)` bumps `Ghost@(3,2)` onto `Golden` `Thorns@(4,2)` AND steps onto `Thorns@(3,2)`. Probes `ai.rs:253` & `837`. |
| `fac_08_friend_steps_golden_thorns` | `920108` | `move:east` | Friendly `1`-HP `Frog@(1,2)` steps onto `Golden (39)` `Thorns@(2,2)`. Verifies `Treasure` drop + `Golden` reveal on `Friend` death. |
| `fac_09_friend_dies_ghost_on_death_melee` | `920109` | `move:east` | Friendly `1`-HP `Lizard` with `GhostOnDeath (10)` killed by Hostile `Frog`. Checks spawned `Ghost` alignment (`ai.rs:138`). |
| `fac_10_friend_dies_ghost_on_death_wand` | `920110` | `cast w0 east` | Friendly `1`-HP `Lizard` with `GhostOnDeath (10)` killed by `[Attack (0), Sleep (22)]`. Tests alignment + slot-1 `Sleep` skip (`step.rs:1215`). |
| `fac_11_friend_eat_corpses_12` | `920111` | `move:east` | Injured Friendly `Frog@(2,2)` on bloodstain with `EatCorpses (12)` adj to `Rooster`. Does `Friend` eat blood and skip melee? |
| `fac_12_friend_first_strike_double_15` | `920112` | `move:east` | Friendly `Lizard@(2,2)` with `FirstStrikeDouble (15)` strikes Hostile `Rooster@(3,2)`: `2` dmg vs `1` dmg (`ai.rs:794, 861`). |
| `fac_13_friend_teleport_after_attack_16` | `920113` | `move:east` | Friendly `Lizard@(2,2)` with `TeleportAfterAttack (16)` strikes Hostile `Rooster@(3,2)`: teleports or stays (`ai.rs:812, 861`)? |
| `fac_14_friend_phase_walls_11` | `920114` | `move:east` | Friendly `Lizard@(1,2)` with `PhaseWalls (11)` separated by a solid `Wall` from Hostile `Rooster@(2,2)`. |
| `fac_15_friend_shy_18` | `920115` | `move:south` | Friendly `Shrimp@(2,2)` with `Shy (18)` steps onto `(1,2)` open-adjacent to `Wizard@(0,2)` while chasing `Rooster` (`ai.rs:935`). |
| `fac_16_friend_stop_beams_13` | `920116` | `cast w0 east` | `Wizard` casts `Attack` East through Friendly `Frog@(2,2)` carrying `StopBeams (13)` (`state.rs:649`). |
| `fac_17_friend_follow_next_zone_19` | `920117` | `move:east` | Friendly wounded `Frog` carrying `FollowNextZone (19)` when `Wizard` steps through `Exit` into `Zone 2` (`step.rs:430`). |
| `fac_18_friend_streak_wand_attack_0` | `920118` | `move:east` | Friendly `Frog@(1,2)` with species `WandAttack (0)` in LOS of Hostile `Rooster@(4,2)` (`ai.rs:868, 1197`). |
| `fac_19_friend_streak_wand_heal_1` | `920119` | `move:south` | Friendly `Frog@(1,2)` with species `WandHeal (1)` in LOS of injured `Friend@(3,2)` & injured `Wizard@(4,2)`. |
| `fac_20_friend_streak_wand_shrimp_3` | `920120` | `move:east` | Friendly `Frog@(2,2)` with species `WandShrimp (3)` and open beam endpoints. |
| `fac_21_foe_priority_scarecrow_vs_friend_vs_wizard` | `920121` | `move:south` | Hostile `Lizard@(2,2)` simultaneously adjacent to `Scarecrow@(2,1)`, Friendly `Frog@(1,2)`, and `Wizard@(3,2)` (`ai.rs:758`). |
| `fac_22_foe_first_strike_and_tp_vs_scarecrow` | `920122` | `move:west` | Hostile `Lizard (15)` + Hostile `Frog (16)` both melee `Scarecrow@(1,2)`: tests `2` dmg & teleport vs `Scarecrow` (`ai.rs:861`). |

---

## 4. Family 3 — `Artifact` × `Wand` × `Lock` × `Status` × `Modal` Torture Matrix (`37` Cases)

| ID | Seed | Action(s) | Scenario & Exact Oracle Signal |
|---|---:|---|---|
| `art_01_protect_and_escape_cloak_2foes` | `920201` | `cast w0 north` | `Protect (45)` cast + `EscapeCloak (7)` at `active[0]` with `2` adjacent awake `Lizard`s. Probes `step.rs:213` precedence. |
| `art_02_protect_and_escape_cloak_amulet_hp1` | `920202` | `cast w0 north` | `Protect (45)` cast + `EscapeCloak + 56 (Amuleto)` at `1` HP with `1` adjacent awake `Lizard`. |
| `art_03_sphere_swap_lock_vault_treasure` | `920203` | `use_artifact_tile (2,2)` | `PermutationSphere (3)` swaps `Wizard` into purple `Lock` vault onto `Frog` on Locked `Chest` (`artifact.rs:186, 495`). |
| `art_04_sphere_swap_with_friend_26_27` | `920204` | `use_artifact_tile (2,2)` | `PermutationSphere + 26 + 27` swaps with Friendly `Frog@(2,2)` while Hostile `Frog@(4,4)` exists. |
| `art_05_sphere_swap_with_scarecrow` | `920205` | `use_artifact_tile (2,2)` | `PermutationSphere (3)` targeting `Scarecrow@(2,2)` (`kind = 5`, `artifact.rs:172`). |
| `art_06_sphere_swap_lethal_thorns_both` | `920206` | `use_artifact_tile (2,2)` | `PermutationSphere (3)` swaps `1`-HP `Wizard` on `Thorns` with `1`-HP `Shrimp` on `Golden` `Thorns` -> simultaneous lethal. |
| `art_07_frogstatue_37_38_wounded_poison_sleep` | `920207` | `use_artifact_tile (2,2)` | `FrogStatue + 37 + 38` on wounded (`1` HP), poisoned (`cnt=3`), sleeping `Frog`: duplicate & warp status inheritance. |
| `art_08_frogstatue_38_on_locked_treasure` | `920208` | `use_artifact_tile (2,2)` | `FrogStatue + 38` on `Frog` standing on Locked `Chest`: warps `Chest` & checks immediate `Lock` auto-unlock. |
| `art_09_frogstatue_37_zero_open_neighbors` | `920209` | `use_artifact_tile (2,2)` | `FrogStatue + 37` on `Frog` enclosed by `4` `Wall`s (`0` open neighbors -> `0` RNG draws). |
| `art_10_frogstatue_36_37_mirror_frees_tile` | `920210` | `use_artifact_tile (2,2)` | `FrogStatue + 36 + 37`: `36` kills `Frog@(3,2)` occupying the ONLY open neighbor -> tests `36`-before-`37` order. |
| `art_11_mushrooms_48_across_locks` | `920211` | `use_artifact_tile (1,2)` | `Mushrooms + 48 (Condutividade)` bridges `Frog@(1,2)` to `Frog@(2,2)` across a purple `Lock (2)`. |
| `art_12_mushrooms_49_54_wiz_toxic_friends_scarecrow` | `920212` | `use_artifact_tile (2,2)` | `Mushrooms + 49 + 54` (`gems=2`) on empty `(2,2)` adj to `5/5` poisoned `Wizard`, `2` full-HP `Friend`s, wounded `Scarecrow`. |
| `art_13_mushrooms_49_54_one_animal_plus_wiz_reject` | `920213` | `use_artifact_tile (2,2)` | `Mushrooms + 49 + 54` on empty `(2,2)` adj to ONLY `1` `Frog` + `Wizard` -> tests `expect_noop` (`artifact.rs:371`). |
| `art_14_mushrooms_53_fewer_than_5_free_item_tiles` | `920214` | `use_artifact_tile (2,2)` | `Mushrooms + 53` hitting `5` `Frog`s where `3` of `5` tiles **already hold floor `Item`s** (`artifact.rs:470` item-stacking suspect). |
| `art_15_mushrooms_55_solo_1hp_rooster_collision` | `920215` | `use_artifact_tile (2,2)` | `Mushrooms + 55` kills solo `1`-HP `Rooster@(2,2)` adj to `Wizard@(2,1)`: `Rooster` drop fills `(2,2)` before `55` spills `2` `Treasure`s. |
| `art_16_longhand_8_rooster_on_locked_treasure` | `920216` | `use_artifact_tile (2,2)` | `LongHand + 8` kills `Rooster` standing on Locked `Chest@(2,2)`: lifts Chest, kills Rooster, collects BOTH, auto-unlocks `Lock`s. |
| `art_17_longhand_8_rooster_at_cap10` | `920217` | `use_artifact_tile (2,2)` | `LongHand + 8` kills `Rooster@(2,2)` on empty tile at `extra_treasures_spawned == 10` (drop blocked by 10-cap). |
| `art_18_longhand_11_gem_4_to_6_modal` | `920218` | `use_artifact_tile (2,2)` | `LongHand + 11 (Gema Extra)` on `Gem` at `gems == 4` -> `4 + 2 = 6 -> 1` Gem remaining + 5-Gem modal opens. |
| `art_19_trashrod_77_only_1_discarded_gems2` | `920219` | `use_artifact_slot 0` | `TrashRod + 77` with `gems == 2` and ONLY `1` discarded `Artifact` -> verifies Gem saved (`gems == 2`, `artifact.rs:613`). |
| `art_20_trashrod_77_2_discarded_auto_pw` | `920220` | `use_artifact_slot 0` | `TrashRod + 77` restores slot `0` and auto-recycles `PersonalWand (64,68)` into `active[1]` (`charges=3`, slots stay unrevealed). |
| `art_21_trashrod_77_3_discarded_gems2` | `920221` | `use_artifact_slot 0` | `TrashRod + 77` with `3` discarded `Artifact`s restoring slot `0` -> `1` RNG draw `next_index(2)` over `{1, 2}`. |
| `art_22_trashrod_restore_pw_64_65_68_69` | `920222` | `use_artifact_slot 0` | `TrashRod` restores `PersonalWand (64,65,68,69)` to `active[0]`: `charges 0->4` and `5`-draw shuffle revealing `3` slots. |
| `art_23_haruspex_2_3_4_6_center_rooster` | `920223` | `use_artifact_tile (2,2)` | `Haruspex + 2 + 3 + 4 + 6` on already-revealed `(2,2)` with `Rooster` + `Shrimp@(4,4)`. |
| `art_24_haruspex_4_6_only_rooster_center` | `920224` | `use_artifact_tile (2,2)` | `Haruspex + 4 + 6` on `(2,2)` where `Rooster` is the **ONLY** `Animal` -> `0` vs `18` shake floats (`artifact.rs:88–119`). |
| `art_25_scarecrow_45_kills_wiz_and_last_foe` | `920225` | `move:north` | `1`-HP `Scarecrow + 45` killed by last `Foe` (`1`-HP `Shrimp`) -> `3×3` explosion kills `1`-HP `Wizard` & `Shrimp` simultaneously. |
| `art_26_scarecrow_47_kills_1hp_wand_caster` | `920226` | `move:south` | `1`-HP `Shrimp` casts `WandAttack (0)` hitting `Scarecrow + 47` & `Wizard`: beam completes before `47` kills caster. |
| `art_27_scarecrow_40_kills_ghost_on_death` | `920227` | `move:east` | `Scarecrow + 40` kills adjacent `Shrimp` carrying `GhostOnDeath (10)` -> spawned `Ghost` skips turn. |
| `art_28_lantern_16_17_18_23_savings_1chg` | `920228` | `use_artifact_wand 0` | `RechargeLantern + 16 + 17 + 18 + 23` on `1`-charge unrevealed `Savings (34)` wand (`gems=2`): both identifies (`-1` Gem) & adds `+2` charges? |
| `art_29_lantern_23_instant_empty_board` | `920229` | `use_artifact_wand 0` | `RechargeLantern + 23 (Instante)` with **`0` living `Animal`s**: skips `action_counter` (`artifact.rs:1216`) or ticks like `Wand` `Instant`? |
| `art_30_trashrod_78_instant_empty_board` | `920230` | `use_artifact_slot 0` | `TrashRod + 78 (Instante)` with **`0` living `Animal`s**: same empty-board `Instante` check. |
| `stk_01_wandsleep_plus_protect_cast_turn` | `920231` | `cast w0 north` | **Surgical #1a:** `WandSleep (4)` + `Wizard` `Protect (45)` reflects adjacent melee (`0` HP lost): wakes immediately (`ac -1`) or sleeps `5` (`ac -6`)? |
| `stk_02_wandsleep_plus_escape_cloak_auto` | `920232` | `move:south` | **Surgical #1b:** `WandSleep (4)` + `EscapeCloak (7)` blocks `2` foes during sleep auto-turn 1 (`0` HP lost): wakes early or finishes `5` auto-turns? |
| `stk_03_wandsleep_plus_wizard_toxic_dmg` | `920233` | `move:south` | **Surgical #2a:** `WandSleep (4)` + `Wizard` `Toxic` (`toxic_counter = 7 -> 8`): does `Toxic` tick during sleep, deal `1` dmg, & wake `Wizard` early? |
| `stk_04_wandsleep_plus_wizard_toxic_cnt3` | `920234` | `move:south` | **Surgical #2b:** `WandSleep (4)` + `Wizard` `Toxic` (`toxic_counter = 3 -> 4`): cleanly measures exact `toxic_counter` increment during sleep. |
| `stk_05_wandforget_unrevealed_slot` | `920235` | `move:south` | **Surgical #3:** `WandForget (5)` hits `Wizard` on **UNREVEALED** slot `wands[1].slots[2]` (`ai.rs:538` missing `if revealed` guard!). |
| `stk_06_wandforget_revealed_slot` | `920236` | `move:south` | **Surgical #4:** `WandForget (5)` hits `Wizard` on **REVEALED** slot `wands[1].slots[2]`: verifies both `revealed = 0` AND `sample_slot` re-roll. |
| `stk_07_wanddiscard_vs_escape_cloak` | `920237` | `move:south` | `EscapeCloak + 62 (Curar)` reflects `2` foes on the same turn Pass-0 `WandDiscardArtifact (9)` pops `active[0]` (`step.rs:235` race!). |
| `art_38_upgrade_discarded_secret` | `920238` | `move:north`, `choose_modal 0` | **User Live Run:** Enter `SecretDoor` (`keys = 5`) and upgrade a **used/discarded** `Haruspex` while `TrashRod` sits at `active[0]`: does upgrading recharge it into `active`? |
| `art_39_upgrade_discarded_5gem` | `920239` | `move:east`, `choose_modal 0` | **User Live Run:** 5-Gem Stage 2 upgrades a **used/discarded** `Haruspex` while `TrashRod` sits at `active[0]`: does upgrading recharge it into `active`? |

---

## 5. Differential Fuzzer CLI Usage (`scripts/diff_fuzzer.py`)

### Cold-Boot Floor-`Item` Shimmer Handling (Zero False Positives)
Matches `crates/cinco-oracle/tests/full_step_parity.rs` identically:
- On every cold `Load()` of a non-noop trace, `CincoPaus.app` initializes each on-screen floor `Item`'s lazy shimmer float on Frame 1 (`len(before.items)` Monkey X LCG draws).
- If the trace transitions `Zone`s on a cold boot with `warped_items`, `CincoPaus.app` draws `len(before.warped_items)` shimmer floats on Frame 1 of the new `Zone`.
- Inside `--mode live-games`, `CincoPaus.app` stays running for the entire `Game` (1 cold boot -> `len(z1.items)` initial shimmer draws, `0` extra draws on subsequent turns, and `SingleEnv` preserves `ai_dirs` across turns).

### Commands

```bash
# 1. Zero-GUI verification (codec roundtrip, verifier sanity check, all adversarial suites, CPU invariant fuzz loop)
.venv/bin/python scripts/diff_fuzzer.py --dry-run

# 2. Live GUI adversarial differential campaign (ONLY when user's screen is free!)
.venv/bin/python scripts/diff_fuzzer.py --mode adversarial --suite ai_artifacts
.venv/bin/python scripts/diff_fuzzer.py --mode adversarial --suite all --resume
.venv/bin/python scripts/diff_fuzzer.py --mode adversarial --suite ai_artifacts --filter stk_

# 3. Live GUI real-time multi-turn game fuzzing (ONLY when user's screen is free!)
.venv/bin/python scripts/diff_fuzzer.py --mode live-games --policy gofai --games 5 --max-turns 60
.venv/bin/python scripts/diff_fuzzer.py --mode live-games --policy random --games 5 --max-turns 40
```

- Permanent trace logs:
  - `spec/traces/fuzz_adversarial.jsonl` (every live adversarial run)
  - `spec/traces/fuzz_live_games.jsonl` (every live multi-turn game trajectory)
  - `spec/traces/fuzz_regressions.jsonl` (every 1-turn or case divergence with exact `lcg_delta` & structured state diffs)
- Backup guarantee: every live mode restores `spec/oracle_cases/initial_save_backup.plist` in a `finally:` block.
