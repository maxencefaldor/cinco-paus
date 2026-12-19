"""81 High-Yield Adversarial Edge-Case Scenarios for Cinco Paus v1.10 (1.91).

Covers three red-team families targeting real code hotspots in `crates/cinco-core`:
  1. `z4_lock_ai` (20 cases): Zone-4 `Lock` AI, exact `full_game_unsynced_run1_04_z4`
     isolations, multi-wave `BFS #2` (Waves 1–3), `Trapped` & `RETRY` corner cases,
     `PhaseWalls` vs purple `Lock`, Friendly `BFS #2`, and `Shy` wall/`BFS #2` guards.
  2. `faction_streak` (22 cases): Two-faction Ghost bumping (awake/sleeping/cornered +
     `Thorns`), Friendly `Animal` on `Golden` `Thorns`, Friendly `GhostOnDeath (10)`,
     Friendly `Animal` x all species `Streak` upgrades (`0..=19`), and `Scarecrow` vs
     `Friend` vs `Wizard` targeting priority.
  3. `artifacts_status` (39 cases): `Protect` + `EscapeCloak`, `PermutationSphere`
     vault/Friend/Scarecrow/lethal `Thorns`, `FrogStatue` `36/37/38` order & locks,
     `Mushrooms` `48/49/53/54/55` item-stacking & Rooster collision, `LongHand`
     `8/11` locks/cap10/6-gem overflow, `TrashRod` `77/78` & `PersonalWand` restore,
     `Haruspex` `2/3/4/6`, `Scarecrow` `40/45/47`, `RechargeLantern` `16/17/18/23`
     empty-board `Instante`, and surgical `WandSleep`/`WandForget`/`WandDiscardArtifact`
     status torture cases.

Zero GUI side effects; imports codec/builder exclusively from `scripts/differential_fuzzer.py`.
"""

from __future__ import annotations

import json
import pathlib
import sys

SCRIPTS_DIR = pathlib.Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from differential_fuzzer import (  # noqa: E402
    FuzzCase,
    ItemSave,
    TRACES_DIR,
    encode_save,
    find_order_seed,
    make_actor,
    make_state,
)

# Canonical Animal species IDs (`types.rs`).
SHRIMP, GHOST, LIZARD, FROG, ROOSTER, SCARECROW = 0, 1, 2, 3, 4, 5

# Canonical Item IDs (`types.rs`).
KEY, GEM, POTION, BOOK, CHEST = 0, 1, 2, 3, 4

# Canonical Artifact IDs (`types.rs`).
(
    ART_HARUSPEX,
    ART_LONG_HAND,
    ART_LANTERN,
    ART_SPHERE,
    ART_FROG_STATUE,
    ART_SCARECROW,
    ART_MUSHROOMS,
    ART_CLOAK,
    ART_PERSONAL_WAND,
    ART_TRASH_ROD,
) = range(10)


def enc_upg(kind: int, species: int) -> int:
    """Encode `(AnimalUpgrade kind 0..=19, Animal species 0..=4)` into Section-6 raw ID."""
    return kind * 5 + species


def _load_z4_replay_trace() -> dict:
    path = TRACES_DIR / "full_game_replay.jsonl"
    for line in path.read_text().splitlines():
        if not line.strip():
            continue
        rec = json.loads(line)
        if rec["id"] == "full_game_unsynced_run1_04_z4":
            return rec
    raise RuntimeError("Missing `full_game_unsynced_run1_04_z4` in spec/traces/full_game_replay.jsonl")


def _corridor_row2_walls(*, open_h: set[tuple[int, int]] | None = None) -> list[tuple[int, int, int]]:
    """Wall off row y=2 (horizontal edges y=2 and y=3 across all 5 cols) except `open_h`."""
    ex = open_h or set()
    walls: list[tuple[int, int, int]] = []
    for x in range(5):
        for y in (2, 3):
            if (x, y) not in ex:
                walls.append((x, y, 1))
    return walls


# ===========================================================================
# Family 1: Zone-4 Lock AI, Multi-Wave BFS #2, Trapped & RETRY (20 cases)
# ===========================================================================


def build_z4_lock_ai_cases() -> list[FuzzCase]:
    cases: list[FuzzCase] = []
    z4 = _load_z4_replay_trace()

    # 1. Exact Turn 0 of open Zone-4 replay (`full_game_unsynced_run1_04_z4`).
    cases.append(
        FuzzCase(
            id="z4_ai_01_exact_run1_z4_t0",
            family="z4_lock_ai",
            note="Exact Zone-4 Turn 0 from full_game_unsynced_run1_04_z4 (move:south with Locks + Trapped L2@(4,4))",
            before=z4["before"],
            actions=[z4["actions"][0]],
            suspect="Isolates whether the -450 LCG delta in z4 begins on Turn 0 (Lock/Trapped/RETRY).",
        )
    )

    # 2. Exact Turns 0..=3 of Zone-4 replay (move, Sleep cast, Demolition cast, Build+TeleportOther+Instant).
    cases.append(
        FuzzCase(
            id="z4_ai_02_exact_run1_z4_t0_to_t3",
            family="z4_lock_ai",
            note="Exact Zone-4 Turns 0..=3 from full_game_unsynced_run1_04_z4 (bisects T0-T3 vs T4-T12)",
            before=z4["before"],
            actions=z4["actions"][:4],
            suspect="Bisects whether z4 divergence arises during cast turns (Sleep/Demolition/BFS#2) or later melee.",
        )
    )

    # 3. Cast-turn proximity wakeup: Sleep (22) cast onto open-adjacent awake Frog.
    st = make_state(
        seed=920_003,
        wiz_pos=(2, 1),
        animals=[make_actor(FROG, 2, 2, hp=3)],
        wands_spec=[([22, 34, 40, 46, 45], 2, [1, 1, 1, 1, 1])],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_03_sleep_adj_cast_turn",
            family="z4_lock_ai",
            note="Cast Sleep (22) onto open-adjacent awake Frog@(2,2): stays skipped/asleep or wakes on cast turn?",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "south"}],
            suspect="step.rs:1223 puts newly slept actor in skip_mask; verify CincoPaus.app does not proximity-wake on cast turn.",
        )
    )

    # 4. Wave-1 BFS #2 through an unacted awake ally in a 1-wide corridor.
    sd = find_order_seed(3, lambda o: o.index(2) < o.index(1), start_seed=920_004)
    st = make_state(
        seed=sd,
        wiz_pos=(4, 1),
        h_walls_inner=_corridor_row2_walls(open_h={(4, 2)}),
        animals=[
            make_actor(FROG, 2, 2, hp=3),  # idx 1: unacted awake blocker
            make_actor(LIZARD, 1, 2, hp=2),  # idx 2: acts FIRST -> BFS #2 through (2,2), falls back to (0,2)
        ],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_04_bfs2_wave1_unacted_awake_ally",
            family="z4_lock_ai",
            note="Corridor Wave-1 BFS #2: Lizard@(1,2) acts before awake Frog@(2,2) with open pocket (0,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Verifies BFS #2 treats unacted awake ally as occ and falls back to open pocket (0,2) with exact LCG draws.",
        )
    )

    # 5. Wave-2 BFS #2 through TWO stacked sleeping allies.
    st = make_state(
        seed=920_005,
        wiz_pos=(4, 0),
        h_walls_inner=_corridor_row2_walls(open_h={(4, 2)}),
        animals=[
            make_actor(FROG, 3, 2, hp=3, asleep=1),
            make_actor(FROG, 2, 2, hp=3, asleep=1),
            make_actor(LIZARD, 1, 2, hp=2),
        ],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_05_bfs2_wave2_two_sleeping_allies",
            family="z4_lock_ai",
            note="Corridor Wave-2 BFS #2: Lizard@(1,2) crosses two stacked sleeping Frogs (2,2)+(3,2) with open (0,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:965 multi-wave BFS #2 vs single-pass ignore-occ BFS #2 on 2 stacked blockers.",
        )
    )

    # 6. Wave-3 BFS #2 through THREE stacked sleeping allies.
    st = make_state(
        seed=920_006,
        wiz_pos=(4, 0),
        h_walls_inner=_corridor_row2_walls(open_h={(0, 2), (4, 2)}),
        v_walls_inner=[(1, 1, 1)],  # keep (0,1) an isolated dead-end pocket
        animals=[
            make_actor(FROG, 3, 2, hp=3, asleep=1),
            make_actor(FROG, 2, 2, hp=3, asleep=1),
            make_actor(FROG, 1, 2, hp=3, asleep=1),
            make_actor(LIZARD, 0, 2, hp=2),
        ],
    )
    # Seal (0,1) from (0,0) so (0,1) is strictly a 1-tile pocket.
    st.game.h_walls[0][1] = 1  # type: ignore[union-attr]
    cases.append(
        FuzzCase(
            id="z4_ai_06_bfs2_wave3_three_sleeping_allies",
            family="z4_lock_ai",
            note="Corridor Wave-3 BFS #2: Lizard@(0,2) with pocket (0,1) behind three stacked sleeping Frogs (1..3,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Max LCG amplification of multi-wave BFS #2 (3 waves) vs flat ignore-occ BFS #2.",
        )
    )

    # 7. BFS #2 where a free first step (2,2)->occ(3,2)->Wizard beats a blocked first step occ(1,1)->Wizard.
    st = make_state(
        seed=920_007,
        wiz_pos=(4, 0),
        h_walls_inner=[
            (0, 2, 1), (1, 2, 1), (2, 2, 1), (3, 2, 1),
            (0, 3, 1), (1, 3, 1), (2, 3, 1), (3, 3, 1), (4, 3, 1),
        ],
        v_walls_inner=[(1, 1, 1)],  # block (0,1)-(1,1)
        animals=[
            make_actor(FROG, 3, 2, hp=3, asleep=1),  # blocks 2nd step of east branch
            make_actor(FROG, 0, 2, hp=3, asleep=1),  # blocks west neighbor
            make_actor(LIZARD, 1, 2, hp=2),  # free first step east to (2,2)!
        ],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_07_bfs2_free_first_step",
            family="z4_lock_ai",
            note="BFS #2 with free first step (2,2) before sleeping Frog@(3,2) -> takes free step (2,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Tests ai.rs:1020 free-first-step branch inside BFS #2.",
        )
    )

    # 8. BFS #2 where first step is occupied AND two open fallback neighbors exist (verifies no extra shuffle).
    st = make_state(
        seed=920_008,
        wiz_pos=(4, 0),
        h_walls_inner=[
            (0, 2, 1), (1, 2, 1), (2, 2, 1), (3, 2, 1),
            (0, 3, 1), (2, 3, 1), (3, 3, 1), (4, 3, 1),
            (1, 4, 1),  # seal (1,3) south
        ],
        v_walls_inner=[(1, 3, 1), (2, 3, 1)],  # (1,3) open only north to (1,2)
        animals=[
            make_actor(FROG, 2, 2, hp=3, asleep=1),
            make_actor(LIZARD, 1, 2, hp=2),  # two open dead-end neighbors: (0,2) and (1,3)
        ],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_08_bfs2_blocked_first_step_two_fallbacks",
            family="z4_lock_ai",
            note="BFS #2 blocked first step (2,2) with 2 open fallback tiles (0,2) and (1,3): verifies 0 extra shuffles",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:1026 reuses ai_dirs from last BFS #2 pop with 0 extra shuffles.",
        )
    )

    # 9. TRAPPED -> RETRY into BFS #2 (rear Shrimp trapped behind Lizard who ducks sideways around sleeper).
    sd = find_order_seed(4, lambda o: o.index(1) < o.index(2), start_seed=920_009)
    st = make_state(
        seed=sd,
        wiz_pos=(4, 0),
        h_walls_inner=_corridor_row2_walls(open_h={(1, 3), (4, 2)}) + [(1, 4, 1)],
        v_walls_inner=[(1, 3, 1), (2, 3, 1)],  # (1,3) is a 1-tile pocket off (1,2)
        animals=[
            make_actor(SHRIMP, 0, 2, hp=1),  # idx 1: acts FIRST -> Trapped behind (1,2)
            make_actor(LIZARD, 1, 2, hp=2),  # idx 2: BFS #2 behind (2,2) -> ducks to (1,3)
            make_actor(FROG, 2, 2, hp=3, asleep=1),  # idx 3: sleeper
        ],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_09_trapped_retry_into_bfs2",
            family="z4_lock_ai",
            note="Trapped Shrimp@(0,2) retries after Lizard@(1,2) ducks to (1,3), then Shrimp enters BFS #2",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Tests TRAPPED -> RETRY -> BFS #2 chain matching Zone-4 congestion.",
        )
    )

    # 10. TRAPPED behind an UNACTED SLEEPING ally (tests whether `has_unacted` counts sleepers!).
    sd = find_order_seed(3, lambda o: o.index(1) < o.index(2), start_seed=920_010)
    st = make_state(
        seed=sd,
        wiz_pos=(4, 0),
        h_walls_inner=_corridor_row2_walls(open_h={(4, 2)}),
        animals=[
            make_actor(SHRIMP, 0, 2, hp=1),  # idx 1: acts BEFORE sleeping Frog -> Trapped!
            make_actor(FROG, 1, 2, hp=3, asleep=1),  # idx 2: asleep, will NOT move
        ],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_10_trapped_behind_unacted_sleeper",
            family="z4_lock_ai",
            note="Shrimp@(0,2) trapped in dead-end behind UNACTED sleeping Frog@(1,2): retries or skips retry?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:1273 counts unacted sleeping allies in has_unacted, burning a 2nd BFS #1 + open check on retry!",
        )
    )

    # 11. TRAPPED chain of 3 awake foes `[Rear, Mid, Front]` (single retry pass vs fixpoint retry loop!).
    sd = find_order_seed(4, lambda o: o.index(1) < o.index(2) < o.index(3), start_seed=920_011)
    st = make_state(
        seed=sd,
        wiz_pos=(4, 0),
        h_walls_inner=_corridor_row2_walls(open_h={(4, 2)}),
        animals=[
            make_actor(SHRIMP, 0, 2, hp=1),  # idx 1: Trapped
            make_actor(LIZARD, 1, 2, hp=2),  # idx 2: Trapped
            make_actor(FROG, 2, 2, hp=3),  # idx 3: moves (2,2)->(3,2)
        ],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_11_trapped_chain_three_foes",
            family="z4_lock_ai",
            note="3 stacked foes in tube ordered [Rear, Mid, Front]: tests 1 retry pass vs multi-pass fixpoint retry",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:1291 executes retry list exactly once (Rear stays at (0,2)); verify if CincoPaus.app loops retry!",
        )
    )

    # 12. TRAPPED behind sleeper while an `entering` reinforcement Frog is unacted at entrance.
    sd = find_order_seed(4, lambda o: o.index(1) < o.index(3) and o.index(2) < o.index(1), start_seed=920_012)
    st = make_state(
        seed=sd,
        wiz_pos=(4, 0),
        entrance=(-1, 0),
        h_walls_inner=_corridor_row2_walls(open_h={(4, 2)}),
        animals=[
            make_actor(SHRIMP, 0, 2, hp=1),  # idx 1: acts after Frog(1,2) slept, BEFORE entering Frog
            make_actor(FROG, 1, 2, hp=3, asleep=1),  # idx 2: already acted (slept)
            make_actor(FROG, -1, 0, hp=3),  # idx 3: entering off-board at entrance (-1,0)
        ],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_12_trapped_unacted_entering_frog",
            family="z4_lock_ai",
            note="Shrimp@(0,2) trapped behind already-acted sleeper while entering Frog@(-1,0) is unacted",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:1273 counts unacted entering Frog in has_unacted, forcing a retry pass for Shrimp.",
        )
    )

    # 13. Zone-4 Lock blocks 1-step direct path while a 5-step open detour exists.
    st = make_state(
        seed=920_013,
        zone=3,
        wiz_pos=(2, 0),
        treasure_pos=(0, 4),
        h_walls_inner=[(2, 2, 2), (1, 2, 1), (0, 4, 2)],  # Lock between (2,1)-(2,2) + Lock on treasure (0,4)
        v_walls_inner=[(1, 4, 2)],
        items=[ItemSave(CHEST, 0, 4)],
        animals=[make_actor(FROG, 2, 2, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_13_lock_blocks_short_path_detour",
            family="z4_lock_ai",
            note="Zone-4 Lock (2) blocks direct edge (2,1)-(2,2) while open detour around east exists",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Verifies BFS #1 treats Zone-4 shortcut Lock as solid and routes around detour.",
        )
    )

    # 14. Zone-4 Lock seals an Animal completely inside a 2-tile pocket (tests Step 7 random-walk).
    st = make_state(
        seed=920_014,
        zone=3,
        wiz_pos=(4, 0),
        treasure_pos=(4, 4),
        h_walls_inner=[(0, 2, 2), (1, 2, 2), (4, 4, 2)],  # Locks seal {(0,0),(1,0),(0,1),(1,1)} south
        v_walls_inner=[(2, 0, 2), (2, 1, 2), (4, 4, 2)],  # Locks seal east
        items=[ItemSave(CHEST, 4, 4)],
        animals=[make_actor(FROG, 1, 1, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_14_lock_seals_animal_pocket",
            family="z4_lock_ai",
            note="Frog@(1,1) sealed inside a pocket solely by purple Locks (2) -> Step 7 random walk (+1 shuffle)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Verifies Step 7 walled-off random walk handles pure Lock enclosures identically to Walls.",
        )
    )

    # 15. PhaseWalls (11) hostile Animal BFS path across a purple Lock (2).
    st = make_state(
        seed=920_015,
        zone=3,
        streak=5,
        animal_upgrades=[enc_upg(11, LIZARD)] + [0] * 9,
        wiz_pos=(4, 2),
        treasure_pos=(0, 4),
        h_walls_inner=[(0, 4, 2)],
        v_walls_inner=[(2, y, 2) for y in range(5)] + [(1, 4, 2)],  # vertical Lock barrier col 1|2
        items=[ItemSave(CHEST, 0, 4)],
        animals=[make_actor(LIZARD, 0, 2, hp=2)],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_15_phasewalls_bfs_through_lock",
            family="z4_lock_ai",
            note="Hostile Lizard with PhaseWalls (11) separated from Wizard by vertical purple Lock (2) barrier",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "west"}],
            suspect="ai.rs:348 lets PhaseWalls ignore BOTH Wall (1) and Lock (2); verify CincoPaus.app allows Lock phasing!",
        )
    )

    # 16. PhaseWalls (11) hostile Animal adjacent MELEE attack across a purple Lock (2).
    st = make_state(
        seed=920_016,
        zone=3,
        streak=5,
        animal_upgrades=[enc_upg(11, LIZARD)] + [0] * 9,
        wiz_pos=(2, 1),
        treasure_pos=(0, 4),
        h_walls_inner=[(0, 4, 2)],
        v_walls_inner=[(2, 2, 2), (1, 4, 2)],  # purple Lock directly between (1,2) and (2,2)
        items=[ItemSave(CHEST, 0, 4)],
        animals=[make_actor(LIZARD, 1, 2, hp=2)],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_16_phasewalls_melee_through_lock",
            family="z4_lock_ai",
            note="Hostile Lizard@(1,2) with PhaseWalls (11) adjacent to Wizard@(2,2) across purple Lock (2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Verifies whether PhaseWalls can melee-strike Wizard across a purple Lock.",
        )
    )

    # 17. Friendly Animal running BFS #2 through a sleeping Friendly blocker toward a Hostile Rooster.
    st = make_state(
        seed=920_017,
        wiz_pos=(0, 0),
        h_walls_inner=_corridor_row2_walls(),
        animals=[
            make_actor(ROOSTER, 4, 2, hp=4, asleep=1),  # sleeping Hostile target
            make_actor(LIZARD, 2, 2, hp=2, asleep=1, friendly=1),  # Friendly occ blocker
            make_actor(FROG, 1, 2, hp=3, friendly=1),  # Friendly mover with open pocket (0,2)
        ],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_17_friendly_bfs2_through_friend",
            family="z4_lock_ai",
            note="Friendly Frog@(1,2) runs BFS #2 through sleeping Friendly Lizard@(2,2) toward Hostile Rooster@(4,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="Verifies Friendly faction runs identical BFS #2 & fallback logic through Friendly occ blockers.",
        )
    )

    # 18. Shy (18) Animal whose ONLY BFS #1 step lands open-adjacent to Wizard.
    st = make_state(
        seed=920_018,
        streak=5,
        animal_upgrades=[enc_upg(18, SHRIMP)] + [0] * 9,
        wiz_pos=(0, 1),
        h_walls_inner=_corridor_row2_walls(open_h={(0, 2)}),
        animals=[make_actor(SHRIMP, 2, 2, hp=1)],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_18_shy_only_bfs1_adj_wizard",
            family="z4_lock_ai",
            note="Shy (18) Shrimp@(2,2) in 1-wide tube: only BFS #1 step (1,2) is open-adjacent to Wizard@(0,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Baseline confirmation that Shy runs BFS #1 and refuses to step open-adjacent to Wizard.",
        )
    )

    # 19. Shy (18) Animal whose BFS #1 step (1,2) is adjacent to Wizard ACROSS A WALL (not open-adjacent!).
    st = make_state(
        seed=920_019,
        streak=5,
        animal_upgrades=[enc_upg(18, SHRIMP)] + [0] * 9,
        wiz_pos=(0, 1),
        h_walls_inner=[(2, 2, 1), (2, 3, 1), (1, 3, 1)],  # force Shrimp west to (1,2) then north to (1,1)->(0,1)->(0,2)
        v_walls_inner=[(1, 2, 1)],  # solid Wall between (0,2) Wizard and (1,2) step!
        animals=[make_actor(SHRIMP, 2, 2, hp=1)],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_19_shy_bfs1_adj_across_wall",
            family="z4_lock_ai",
            note="Shy (18) Shrimp@(2,2): BFS #1 step (1,2) is Manhattan-adjacent to Wizard@(0,2) across solid Wall",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:937 checks is_open_adjacent (allows step across Wall); verify if CincoPaus.app checks Manhattan dist 1!",
        )
    )

    # 20. Shy (18) Animal forced into BFS #2 fallback onto a tile Lock-adjacent to Wizard.
    st = make_state(
        seed=920_020,
        zone=3,
        streak=5,
        animal_upgrades=[enc_upg(18, SHRIMP)] + [0] * 9,
        wiz_pos=(0, 1),
        treasure_pos=(4, 4),
        h_walls_inner=[(1, 2, 1), (1, 3, 1), (2, 3, 1), (4, 4, 2)],
        v_walls_inner=[(1, 2, 2), (3, 2, 1), (4, 4, 2)],  # Lock between (0,2)-(1,2); only detour via sleeping (2,1)
        items=[ItemSave(CHEST, 4, 4)],
        animals=[
            make_actor(FROG, 2, 1, hp=3, asleep=1),  # blocks BFS #1 open detour
            make_actor(SHRIMP, 2, 2, hp=1),  # enters BFS #2 -> falls back to (1,2) Lock-adjacent to Wizard!
        ],
    )
    cases.append(
        FuzzCase(
            id="z4_ai_20_shy_bfs2_fallback_lock_adj_wizard",
            family="z4_lock_ai",
            note="Shy (18) Shrimp@(2,2) blocked by sleeper (2,1): BFS #2 fallback steps to (1,2) Lock-adj to Wizard",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:1018-1049 has NO Shy guard on BFS #2 or Step 7; tests Shy + BFS #2 + Lock interaction.",
        )
    )

    return cases


# ===========================================================================
# Family 2: Two-Faction & Friendly-Animal x Streak Upgrade Matrix (22 cases)
# ===========================================================================


def build_faction_streak_cases() -> list[FuzzCase]:
    cases: list[FuzzCase] = []

    # 1. Friendly Frog bumps awake Hostile Ghost (open flee tile).
    st = make_state(
        seed=920_101,
        wiz_pos=(0, 0),
        animals=[
            make_actor(GHOST, 3, 2, hp=1),  # Hostile Ghost attacks Friendly Frog on Hostile phase, stays at (3,2)
            make_actor(FROG, 2, 2, hp=3, friendly=1),  # Friendly Frog bumps awake Ghost on Friendly phase!
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_01_friend_frog_bumps_awake_foe_ghost",
            family="faction_streak",
            note="Friendly Frog@(2,2) bumps awake Hostile Ghost@(3,2) with open flee tiles",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="Verifies Ghost flee + attacker step-in & RNG draw order during Friendly faction phase.",
        )
    )

    # 2. Friendly Frog bumps SLEEPING Hostile Ghost (open neighbors exist).
    st = make_state(
        seed=920_102,
        wiz_pos=(0, 0),
        animals=[
            make_actor(GHOST, 3, 2, hp=1, asleep=1),
            make_actor(FROG, 2, 2, hp=3, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_02_friend_frog_bumps_sleeping_foe_ghost",
            family="faction_streak",
            note="Friendly Frog@(2,2) bumps SLEEPING Hostile Ghost@(3,2) -> direct kill without fleeing",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="Confirms sleeping Hostile Ghost never wakes from Friendly Frog and dies directly without fleeing.",
        )
    )

    # 3. Friendly Frog bumps CORNERED awake Hostile Ghost.
    st = make_state(
        seed=920_103,
        wiz_pos=(0, 0),
        h_walls_inner=[(3, 2, 1), (3, 3, 1)],
        v_walls_inner=[(4, 2, 1)],  # (3,2) open only west to Friendly Frog (2,2)
        animals=[
            make_actor(GHOST, 3, 2, hp=1),
            make_actor(FROG, 2, 2, hp=3, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_03_friend_frog_bumps_cornered_foe_ghost",
            family="faction_streak",
            note="Friendly Frog@(2,2) bumps CORNERED awake Hostile Ghost@(3,2) -> flee fails, direct kill",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="Verifies cornered Ghost consumes 1 flee ai_dirs shuffle then dies to Friendly Frog.",
        )
    )

    # 4. Hostile Frog bumps awake Friendly Ghost (open flee tile -> Friendly Ghost skips Friendly phase!).
    st = make_state(
        seed=920_104,
        wiz_pos=(0, 0),
        animals=[
            make_actor(FROG, 2, 2, hp=3),  # Hostile Frog acts in Hostile phase first
            make_actor(GHOST, 3, 2, hp=1, friendly=1),  # Friendly Ghost flees and should skip Friendly phase
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_04_foe_frog_bumps_awake_friend_ghost",
            family="faction_streak",
            note="Hostile Frog@(2,2) bumps awake Friendly Ghost@(3,2) -> flees & skips Friendly turn",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="Verifies fled_mask carries across Hostile->Friendly phase boundary so fled Friendly Ghost skips its turn.",
        )
    )

    # 5. Hostile Frog bumps SLEEPING Friendly Ghost.
    st = make_state(
        seed=920_105,
        wiz_pos=(0, 0),
        animals=[
            make_actor(FROG, 2, 2, hp=3),
            make_actor(GHOST, 3, 2, hp=1, asleep=1, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_05_foe_frog_bumps_sleeping_friend_ghost",
            family="faction_streak",
            note="Hostile Frog@(2,2) bumps SLEEPING Friendly Ghost@(3,2) -> direct kill without fleeing",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="Confirms sleeping Friendly Ghost cannot flee from Hostile Frog.",
        )
    )

    # 6. Hostile Frog bumps CORNERED awake Friendly Ghost.
    st = make_state(
        seed=920_106,
        wiz_pos=(0, 0),
        h_walls_inner=[(3, 2, 1), (3, 3, 1)],
        v_walls_inner=[(4, 2, 1)],
        animals=[
            make_actor(FROG, 2, 2, hp=3),
            make_actor(GHOST, 3, 2, hp=1, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_06_foe_frog_bumps_cornered_friend_ghost",
            family="faction_streak",
            note="Hostile Frog@(2,2) bumps CORNERED awake Friendly Ghost@(3,2) -> flee fails, direct kill",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="Confirms cornered Friendly Ghost consumes 1 flee shuffle then dies directly.",
        )
    )

    # 7. Ghost flees onto Thorns AND bumping Frog steps into Ghost's Thorns tile!
    st = make_state(
        seed=920_107,
        wiz_pos=(0, 0),
        h_walls_inner=[(3, 2, 1), (3, 3, 1)],  # force Ghost flee strictly east to (4,2)
        tiles_spec=[
            (4, 2, 0, 0),  # Golden Thorns on Ghost's ONLY flee tile (4,2)!
            (3, 2, 0, 0),  # Golden Thorns on Ghost's starting tile (3,2) where Frog steps in!
        ],
        wands_spec=[([33, 39, 0, 46, 45], 2, [1, 0, 1, 1, 1])],  # Wand 0 has UNREVEALED Golden (39)!
        animals=[
            make_actor(GHOST, 3, 2, hp=1),
            make_actor(FROG, 2, 2, hp=2, friendly=1),  # loses 1 HP to Ghost -> 1 HP before stepping onto (3,2)!
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_07_ghost_flee_onto_thorns_and_pursuer_thorns",
            family="faction_streak",
            note="Friendly Frog@(2,2) bumps Ghost@(3,2) onto Golden Thorns@(4,2) and steps onto Thorns@(3,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="HIGH SUSPECT: ai.rs:253 & 837 NEVER check Thorns on Ghost flee or pursuer step-in!",
        )
    )

    # 8. Friendly 1-HP Frog steps onto Golden (39) Thorns while chasing a Hostile Rooster.
    st = make_state(
        seed=920_108,
        wiz_pos=(0, 0),
        h_walls_inner=_corridor_row2_walls(),
        tiles_spec=[(2, 2, 0, 0)],  # Thorns from Wand 0 (unrevealed Golden 39)
        wands_spec=[([33, 39, 0, 46, 45], 2, [1, 0, 1, 1, 1])],
        animals=[
            make_actor(FROG, 1, 2, hp=1, friendly=1),  # steps onto (2,2) Thorns and dies!
            make_actor(ROOSTER, 4, 2, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_08_friend_steps_golden_thorns",
            family="faction_streak",
            note="Friendly 1-HP Frog steps onto Golden (39) Thorns -> drops Treasure & reveals Golden on Wand 0?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="Verifies whether Friendly death on Golden Thorns triggers Treasure drop and Golden (39) reveal.",
        )
    )

    # 9. Friendly 1-HP Lizard with GhostOnDeath (10) dies in melee to Hostile Frog.
    st = make_state(
        seed=920_109,
        streak=5,
        animal_upgrades=[enc_upg(10, LIZARD)] + [0] * 9,
        wiz_pos=(0, 0),
        animals=[
            make_actor(FROG, 3, 2, hp=3),  # kills Friendly Lizard@(2,2)
            make_actor(LIZARD, 2, 2, hp=1, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_09_friend_dies_ghost_on_death_melee",
            family="faction_streak",
            note="Friendly 1-HP Lizard with GhostOnDeath (10) dies to Hostile Frog -> spawned Ghost Friendly or Hostile?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="HIGH SUSPECT: ai.rs:138 unconditionally spawns Hostile Ghost (friendly=false) even for dying Friends!",
        )
    )

    # 10. Friendly 1-HP Lizard with GhostOnDeath (10) killed by Wizard Wand [Attack (0), Sleep (22)].
    st = make_state(
        seed=920_110,
        streak=5,
        animal_upgrades=[enc_upg(10, LIZARD)] + [0] * 9,
        wiz_pos=(0, 2),
        wands_spec=[([0, 22, 34, 46, 45], 2, [1, 1, 1, 1, 1])],
        animals=[make_actor(LIZARD, 2, 2, hp=1, friendly=1)],
    )
    cases.append(
        FuzzCase(
            id="fac_10_friend_dies_ghost_on_death_wand",
            family="faction_streak",
            note="Friendly 1-HP Lizard with GhostOnDeath (10) killed by [Attack, Sleep] -> alignment + slot-1 protection",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="Tests spawned Ghost alignment AND whether later wand slot Sleep (22) skips newly spawned Ghost.",
        )
    )

    # 11. Friendly injured Frog on bloodstain with EatCorpses (12) adjacent to Hostile Rooster.
    st = make_state(
        seed=920_111,
        streak=5,
        animal_upgrades=[enc_upg(12, FROG)] + [0] * 9,
        wiz_pos=(0, 0),
        tiles_spec=[(2, 2, -1, 4)],  # blood sprite 4 under Friendly Frog
        animals=[
            make_actor(FROG, 2, 2, hp=1, friendly=1),
            make_actor(ROOSTER, 3, 2, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_11_friend_eat_corpses_12",
            family="faction_streak",
            note="Injured Friendly Frog@(2,2) on blood with EatCorpses (12) adj to sleeping Rooster: eats blood or attacks?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:733 applies EatCorpses to Friends too; verify if CincoPaus.app gates Streak traits to Foes!",
        )
    )

    # 12. Friendly Lizard with FirstStrikeDouble (15) attacking Hostile Rooster.
    st = make_state(
        seed=920_112,
        streak=5,
        animal_upgrades=[enc_upg(15, LIZARD)] + [0] * 9,
        wiz_pos=(0, 0),
        animals=[
            make_actor(LIZARD, 2, 2, hp=2, friendly=1),
            make_actor(ROOSTER, 3, 2, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_12_friend_first_strike_double_15",
            family="faction_streak",
            note="Friendly Lizard@(2,2) with FirstStrikeDouble (15) strikes Rooster@(3,2): 2 dmg or 1 dmg?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="HIGH SUSPECT: ai.rs:794 only checks FirstStrikeDouble vs Wizard (t_idx==0), never Friendly->Foe!",
        )
    )

    # 13. Friendly Lizard with TeleportAfterAttack (16) attacking Hostile Rooster.
    st = make_state(
        seed=920_113,
        streak=5,
        animal_upgrades=[enc_upg(16, LIZARD)] + [0] * 9,
        wiz_pos=(0, 0),
        animals=[
            make_actor(LIZARD, 2, 2, hp=2, friendly=1),
            make_actor(ROOSTER, 3, 2, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_13_friend_teleport_after_attack_16",
            family="faction_streak",
            note="Friendly Lizard@(2,2) with TeleportAfterAttack (16) strikes Rooster@(3,2): teleports or stays?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="HIGH SUSPECT: ai.rs:812 only triggers TeleportAfterAttack vs Wizard (t_idx==0), never Friendly->Foe!",
        )
    )

    # 14. Friendly Lizard with PhaseWalls (11) separated from Hostile Rooster by a solid Wall.
    st = make_state(
        seed=920_114,
        streak=5,
        animal_upgrades=[enc_upg(11, LIZARD)] + [0] * 9,
        wiz_pos=(0, 0),
        v_walls_inner=[(2, 2, 1)],  # wall between (1,2) and (2,2)
        h_walls_inner=[(1, 2, 1), (1, 3, 1)],  # force phasing east through wall
        animals=[
            make_actor(LIZARD, 1, 2, hp=2, friendly=1),
            make_actor(ROOSTER, 2, 2, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_14_friend_phase_walls_11",
            family="faction_streak",
            note="Friendly Lizard@(1,2) with PhaseWalls (11) separated by Wall from sleeping Rooster@(2,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:746 grants PhaseWalls to Friendly animals; verify CincoPaus.app matches.",
        )
    )

    # 15. Friendly Shrimp with Shy (18) stepping open-adjacent to Wizard while chasing Hostile Rooster.
    st = make_state(
        seed=920_115,
        streak=5,
        animal_upgrades=[enc_upg(18, SHRIMP)] + [0] * 9,
        wiz_pos=(0, 1),
        h_walls_inner=[(2, 2, 1), (2, 3, 1), (1, 2, 1)],  # Shrimp(2,2)->(1,2) [open-adj to Wizard(0,2)] -> (1,3) Rooster
        animals=[
            make_actor(SHRIMP, 2, 2, hp=1, friendly=1),
            make_actor(ROOSTER, 1, 4, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_15_friend_shy_18",
            family="faction_streak",
            note="Friendly Shrimp@(2,2) with Shy (18) steps onto (1,2) open-adjacent to Wizard@(0,2) chasing Rooster",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:935 disables Shy for Friendly animals (!friendly); verify whether Friendly Shy still avoids Wizard!",
        )
    )

    # 16. Friendly Frog with StopBeams (13) standing in Wizard's Wand beam path.
    st = make_state(
        seed=920_116,
        streak=5,
        animal_upgrades=[enc_upg(13, FROG)] + [0] * 9,
        wiz_pos=(0, 2),
        wands_spec=[([0, 34, 40, 46, 45], 2, [1, 1, 1, 1, 1])],
        animals=[
            make_actor(FROG, 2, 2, hp=3, asleep=1, friendly=1),  # Friendly StopBeams!
            make_actor(SHRIMP, 4, 2, hp=1, asleep=1),  # Behind Friendly Frog
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_16_friend_stop_beams_13",
            family="faction_streak",
            note="Wizard casts Attack East through Friendly Frog@(2,2) with StopBeams (13) toward Shrimp@(4,2)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="state.rs:649 lets Friendly StopBeams block Wizard beams; verify CincoPaus.app matches.",
        )
    )

    # 17. Friendly Frog with FollowNextZone (19) when Wizard exits Zone 1 -> Zone 2.
    st = make_state(
        seed=920_117,
        zone=0,
        streak=5,
        animal_upgrades=[enc_upg(19, FROG)] + [0] * 9,
        wiz_pos=(4, 0),
        exit_door=(5, 0),
        animals=[make_actor(FROG, 2, 3, hp=2, friendly=1)],
    )
    cases.append(
        FuzzCase(
            id="fac_17_friend_follow_next_zone_19",
            family="faction_streak",
            note="Friendly wounded Frog with FollowNextZone (19) when Wizard steps through Exit into Zone 2",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="step.rs:430 carries Friendly FollowNextZone animals into Zone 2 preserving friendly=1.",
        )
    )

    # 18. Friendly Frog with species Streak WandAttack (0) in LOS of Hostile Rooster.
    st = make_state(
        seed=920_118,
        streak=5,
        animal_upgrades=[enc_upg(0, FROG)] + [0] * 9,
        wiz_pos=(0, 0),
        animals=[
            make_actor(FROG, 1, 2, hp=3, friendly=1),
            make_actor(ROOSTER, 4, 2, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_18_friend_streak_wand_attack_0",
            family="faction_streak",
            note="Friendly Frog@(1,2) with species WandAttack (0) in LOS of sleeping Hostile Rooster@(4,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="HIGH SUSPECT: ai.rs:868 & 1197 forbid Friendly animals from casting species Streak Wands!",
        )
    )

    # 19. Friendly Frog with species Streak WandHeal (1) in LOS of injured Wizard & injured Friend.
    st = make_state(
        seed=920_119,
        streak=5,
        animal_upgrades=[enc_upg(1, FROG)] + [0] * 9,
        wiz_pos=(4, 1),
        wiz_hp=2,
        animals=[
            make_actor(FROG, 1, 2, hp=3, friendly=1),
            make_actor(LIZARD, 3, 2, hp=1, asleep=1, friendly=1),  # injured Friend on row 2
            make_actor(ROOSTER, 0, 4, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_19_friend_streak_wand_heal_1",
            family="faction_streak",
            note="Friendly Frog@(1,2) with species WandHeal (1) in LOS of injured Friend@(3,2) & Wizard@(4,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Tests whether Friendly animal can cast species WandHeal (1) at injured Friend/Wizard.",
        )
    )

    # 20. Friendly Frog with species Streak WandShrimp (3) and open beam end tiles.
    st = make_state(
        seed=920_120,
        streak=5,
        animal_upgrades=[enc_upg(3, FROG)] + [0] * 9,
        wiz_pos=(0, 0),
        animals=[
            make_actor(FROG, 2, 2, hp=3, friendly=1),
            make_actor(ROOSTER, 4, 4, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_20_friend_streak_wand_shrimp_3",
            family="faction_streak",
            note="Friendly Frog@(2,2) with species WandShrimp (3): spawns Friendly Shrimp, Hostile Shrimp, or blocked?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="Tests whether Friendly animal casts off-LOS WandShrimp (3) and checks spawned Shrimp alignment.",
        )
    )

    # 21. Hostile Lizard adjacent to ALL THREE: Scarecrow, Friendly Frog, AND Wizard!
    st = make_state(
        seed=920_121,
        wiz_pos=(3, 1),
        animals=[
            make_actor(LIZARD, 2, 2, hp=2),  # Hostile attacker
            make_actor(SCARECROW, 2, 1, hp=5, friendly=1),
            make_actor(FROG, 1, 2, hp=3, asleep=1, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_21_foe_priority_scarecrow_vs_friend_vs_wizard",
            family="faction_streak",
            note="Hostile Lizard@(2,2) adjacent to Scarecrow@(2,1), Friendly Frog@(1,2), and Wizard@(3,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:758 prioritizes Scarecrow strictly over Wizard and Friend; verify exact priority + ai_dirs tiebreak.",
        )
    )

    # 22. Hostile FirstStrikeDouble (15) + TeleportAfterAttack (16) attacking Scarecrow (not Wizard!).
    st = make_state(
        seed=920_122,
        streak=10,
        animal_upgrades=[enc_upg(15, LIZARD), enc_upg(16, FROG)] + [0] * 8,
        wiz_pos=(4, 0),
        animals=[
            make_actor(SCARECROW, 1, 2, hp=5, friendly=1),
            make_actor(LIZARD, 2, 2, hp=2),  # FirstStrikeDouble vs Scarecrow!
            make_actor(FROG, 1, 3, hp=3),  # TeleportAfterAttack vs Scarecrow!
        ],
    )
    cases.append(
        FuzzCase(
            id="fac_22_foe_first_strike_and_tp_vs_scarecrow",
            family="faction_streak",
            note="Hostile Lizard(15) & Frog(16) both melee Scarecrow@(1,2): checks 2-dmg & teleport vs Scarecrow",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "west"}],
            suspect="HIGH SUSPECT: ai.rs:861 deals 1 dmg & never teleports when Foe attacks Scarecrow/Friend instead of Wizard!",
        )
    )

    return cases


# ===========================================================================
# Family 3: Artifact x Wand x Lock x Status x Modal Torture Matrix (37 cases)
# ===========================================================================


def build_artifact_status_cases() -> list[FuzzCase]:
    cases: list[FuzzCase] = []

    # 1. Protect (45) + EscapeCloak (7) BOTH active simultaneously with 2 adjacent awake foes!
    st = make_state(
        seed=920_201,
        wiz_pos=(2, 2),
        wands_spec=[([45, 34, 40, 46, 18], 2, [0, 1, 1, 1, 1])],  # Unrevealed Protect (45)
        owned_artifacts=[(ART_CLOAK, [])],
        active_artifacts=[0],
        animals=[
            make_actor(LIZARD, 2, 3, hp=2),
            make_actor(LIZARD, 1, 2, hp=2),
        ],
    )
    cases.append(
        FuzzCase(
            id="art_01_protect_and_escape_cloak_2foes",
            family="artifacts_status",
            note="Protect (45) cast + EscapeCloak (7) at active[0] with 2 adjacent awake Lizards: which fires?",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "north"}],
            suspect="HIGH SUSPECT: step.rs:213 suppresses EscapeCloak whenever Protect is armed; verify CincoPaus.app priority!",
        )
    )

    # 2. Protect (45) + EscapeCloak (7) + Amulet (56) at 1 HP with 1 adjacent awake foe!
    st = make_state(
        seed=920_202,
        wiz_pos=(2, 2),
        wiz_hp=1,
        wands_spec=[([45, 34, 40, 46, 18], 2, [0, 1, 1, 1, 1])],
        owned_artifacts=[(ART_CLOAK, [56])],
        active_artifacts=[0],
        animals=[make_actor(LIZARD, 2, 3, hp=2)],
    )
    cases.append(
        FuzzCase(
            id="art_02_protect_and_escape_cloak_amulet_hp1",
            family="artifacts_status",
            note="Protect (45) + EscapeCloak+56 (Amuleto) at 1 HP with 1 adjacent awake Lizard",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "north"}],
            suspect="Verifies Protect vs EscapeCloak+Amuleto precedence at 1 HP.",
        )
    )

    # 3. PermutationSphere (3) swapping Wizard INSIDE purple Lock vault onto Frog standing on Locked Treasure!
    st = make_state(
        seed=920_203,
        wiz_pos=(0, 0),
        treasure_pos=(2, 2),
        h_walls_inner=[(2, 2, 2), (2, 3, 2)],
        v_walls_inner=[(2, 2, 2), (3, 2, 2)],
        items=[ItemSave(CHEST, 2, 2)],
        owned_artifacts=[(ART_SPHERE, [])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 2, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_03_sphere_swap_lock_vault_treasure",
            family="artifacts_status",
            note="PermutationSphere swaps Wizard into purple Lock vault (2,2) onto Frog standing on Locked Chest",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="HIGH SUSPECT: artifact.rs:186 relocates Chest to (0,0) (does not collect!) and auto-unlocks all Locks.",
        )
    )

    # 4. PermutationSphere (3) + 26 (Toxic) + 27 (Mirror) swapping with a Friendly Frog!
    st = make_state(
        seed=920_204,
        wiz_pos=(0, 0),
        owned_artifacts=[(ART_SPHERE, [26, 27])],
        active_artifacts=[0],
        animals=[
            make_actor(FROG, 2, 2, hp=3, asleep=1, friendly=1),
            make_actor(FROG, 4, 4, hp=3, asleep=1),  # Hostile same-species target for Mirror (27)
        ],
    )
    cases.append(
        FuzzCase(
            id="art_04_sphere_swap_with_friend_26_27",
            family="artifacts_status",
            note="PermutationSphere+26+27 swaps with Friendly Frog@(2,2): poisons Friend & Mirror-kills Hostile Frog?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Tests PermutationSphere legality on Friendly animal plus Toxic (26) & Mirror (27) side effects.",
        )
    )

    # 5. PermutationSphere (3) swapping Wizard with a Scarecrow (kind=5).
    st = make_state(
        seed=920_205,
        wiz_pos=(0, 0),
        owned_artifacts=[(ART_SPHERE, [])],
        active_artifacts=[0],
        animals=[
            make_actor(SCARECROW, 2, 2, hp=5, friendly=1),
            make_actor(FROG, 4, 4, hp=3, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="art_05_sphere_swap_with_scarecrow",
            family="artifacts_status",
            note="PermutationSphere targets Scarecrow@(2,2): legal swap or rejected?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:172 permits swapping with Scarecrow; verify CincoPaus.app accepts Scarecrow target.",
        )
    )

    # 6. PermutationSphere (3) swapping 1-HP Wizard on Thorns with 1-HP Shrimp on Golden Thorns!
    st = make_state(
        seed=920_206,
        wiz_pos=(0, 0),
        wiz_hp=1,
        tiles_spec=[(0, 0, 0, 0), (2, 2, 0, 0)],
        wands_spec=[([33, 39, 0, 46, 45], 2, [1, 0, 1, 1, 1])],
        owned_artifacts=[(ART_SPHERE, [])],
        active_artifacts=[0],
        animals=[
            make_actor(SHRIMP, 2, 2, hp=1, asleep=1),
            make_actor(FROG, 4, 4, hp=3, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="art_06_sphere_swap_lethal_thorns_both",
            family="artifacts_status",
            note="PermutationSphere swaps 1-HP Wizard on Thorns with 1-HP Shrimp on Golden Thorns (simultaneous lethal)",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Verifies lethal Thorns in both directions on PermutationSphere -> Outcome::Lost.",
        )
    )

    # 7. FrogStatue (4) + 37 (Duplicate) + 38 (TimeWarp) on wounded, poisoned, sleeping Frog!
    st = make_state(
        seed=920_207,
        wiz_pos=(0, 0),
        owned_artifacts=[(ART_FROG_STATUE, [37, 38])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 2, 2, hp=1, asleep=1, poison_wand=0, toxic_counter=3)],
    )
    cases.append(
        FuzzCase(
            id="art_07_frogstatue_37_38_wounded_poison_sleep",
            family="artifacts_status",
            note="FrogStatue+37+38 on wounded(1 HP)/poisoned(cnt=3)/sleeping Frog: duplicate & warp status inheritance",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Verifies 37 duplicate copies hp/asleep/poison_wand/toxic_counter verbatim while 38 warps original.",
        )
    )

    # 8. FrogStatue (4) + 38 (TimeWarp) on Frog standing ON Locked Treasure inside purple Locks!
    st = make_state(
        seed=920_208,
        wiz_pos=(0, 0),
        treasure_pos=(2, 2),
        h_walls_inner=[(2, 2, 2), (2, 3, 2)],
        v_walls_inner=[(2, 2, 2), (3, 2, 2)],
        items=[ItemSave(CHEST, 2, 2)],
        owned_artifacts=[(ART_FROG_STATUE, [38])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 2, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_08_frogstatue_38_on_locked_treasure",
            family="artifacts_status",
            note="FrogStatue+38 (Urdidura) on Frog standing on Locked Chest@(2,2): warps Chest & auto-unlocks Locks?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:323 warps item on pos and line 495 auto-unlocks Locks; verify CincoPaus.app matches.",
        )
    )

    # 9. FrogStatue (4) + 37 (Duplicate) on Frog boxed in with 0 open neighbors.
    st = make_state(
        seed=920_209,
        wiz_pos=(0, 0),
        h_walls_inner=[(2, 2, 1), (2, 3, 1)],
        v_walls_inner=[(2, 2, 1), (3, 2, 1)],
        owned_artifacts=[(ART_FROG_STATUE, [37])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 2, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_09_frogstatue_37_zero_open_neighbors",
            family="artifacts_status",
            note="FrogStatue+37 (Duplicar) on Frog@(2,2) enclosed by 4 Walls (0 open neighbors)",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Verifies 0 RNG draws when 37 has 0 open neighbors and charm still succeeds cleanly.",
        )
    )

    # 10. FrogStatue (4) + 36 (Mirror) + 37 (Duplicate): Mirror kills only open neighbor BEFORE 37 duplicates!
    st = make_state(
        seed=920_210,
        wiz_pos=(0, 0),
        h_walls_inner=[(2, 2, 1), (2, 3, 1)],
        v_walls_inner=[(2, 2, 1)],  # ONLY open edge of (2,2) is east to (3,2)
        owned_artifacts=[(ART_FROG_STATUE, [36, 37])],
        active_artifacts=[0],
        animals=[
            make_actor(FROG, 2, 2, hp=3, asleep=1),
            make_actor(FROG, 3, 2, hp=3, asleep=1),  # occupies ONLY open neighbor (3,2)!
        ],
    )
    cases.append(
        FuzzCase(
            id="art_10_frogstatue_36_37_mirror_frees_tile",
            family="artifacts_status",
            note="FrogStatue+36+37: Mirror kills Frog@(3,2) occupying ONLY open neighbor of Frog@(2,2) -> does 37 dup there?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Tests execution order: artifact.rs runs 36 BEFORE 37 so (3,2) becomes free for duplicate!",
        )
    )

    # 11. Mushrooms (6) + 48 (Conductivity) bridging across purple Lock (2).
    st = make_state(
        seed=920_211,
        wiz_pos=(0, 0),
        treasure_pos=(2, 2),
        h_walls_inner=[(2, 2, 2), (2, 3, 2)],
        v_walls_inner=[(2, 2, 2), (3, 2, 2)],
        items=[ItemSave(CHEST, 2, 2)],
        owned_artifacts=[(ART_MUSHROOMS, [48])],
        active_artifacts=[0],
        animals=[
            make_actor(FROG, 1, 2, hp=3, asleep=1),
            make_actor(FROG, 2, 2, hp=3, asleep=1),  # across purple Lock!
        ],
    )
    cases.append(
        FuzzCase(
            id="art_11_mushrooms_48_across_locks",
            family="artifacts_status",
            note="Mushrooms+48 (Condutividade) connects Frog@(1,2) to Frog@(2,2) across purple Lock (2)",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 1, "y": 2}],
            suspect="Confirms 48 bridges across purple Locks identically to solid Walls.",
        )
    )

    # 12. Mushrooms (6) + 49 (Connect) + 54 (Heal) bridging Wizard (5/5 HP + Toxic), 2 full-HP Friends, Scarecrow.
    st = make_state(
        seed=920_212,
        wiz_pos=(2, 1),
        wiz_hp=5,
        wiz_poison_wand=53,
        wiz_toxic_counter=4,
        gems=2,
        owned_artifacts=[(ART_MUSHROOMS, [49, 54])],
        active_artifacts=[0],
        animals=[
            make_actor(FROG, 1, 2, hp=3, asleep=1, friendly=1),  # full HP Friend
            make_actor(FROG, 3, 2, hp=3, asleep=1, friendly=1),  # full HP Friend
            make_actor(SCARECROW, 2, 3, hp=3, friendly=1),  # wounded Scarecrow (must be excluded!)
        ],
    )
    cases.append(
        FuzzCase(
            id="art_12_mushrooms_49_54_wiz_toxic_friends_scarecrow",
            family="artifacts_status",
            note="Mushrooms+49+54 on empty (2,2) adj to 5/5 poisoned Wizard, 2 full-HP Friends, wounded Scarecrow",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Verifies Wizard Toxic cured at 5/5 HP, 1 Gem spent, full-HP Friends untouched, Scarecrow excluded.",
        )
    )

    # 13. Mushrooms (6) + 49 + 54 on empty tile adj to ONLY 1 Animal + Wizard (tests if Wizard counts for 49!).
    st = make_state(
        seed=920_213,
        wiz_pos=(2, 1),
        wiz_hp=3,
        gems=2,
        owned_artifacts=[(ART_MUSHROOMS, [49, 54])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 1, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_13_mushrooms_49_54_one_animal_plus_wiz_reject",
            family="artifacts_status",
            note="Mushrooms+49+54 on empty (2,2) adj to ONLY 1 Frog + Wizard -> rejected (expect_noop)",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            expect_noop=True,
            suspect="artifact.rs:371 requires >=2 directly adjacent Animals (excluding Wizard even with 54 Curar).",
        )
    )

    # 14. Mushrooms (6) + 53 (Treasure of Five) when < 5 empty item tiles exist (3 of 5 tiles hold items!).
    st = make_state(
        seed=920_214,
        wiz_pos=(0, 0),
        owned_artifacts=[(ART_MUSHROOMS, [53])],
        active_artifacts=[0],
        items=[
            ItemSave(GEM, 1, 2),
            ItemSave(POTION, 2, 2),
            ItemSave(BOOK, 3, 2),
        ],
        animals=[
            make_actor(FROG, 0, 2, hp=3, asleep=1),
            make_actor(FROG, 1, 2, hp=3, asleep=1),
            make_actor(FROG, 2, 2, hp=3, asleep=1),
            make_actor(FROG, 3, 2, hp=3, asleep=1),
            make_actor(FROG, 4, 2, hp=3, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="art_14_mushrooms_53_fewer_than_5_free_item_tiles",
            family="artifacts_status",
            note="Mushrooms+53 (Tesouro de Cinco) hitting 5 Frogs where 3 of 5 tiles ALREADY hold floor Items!",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="HIGH SUSPECT: artifact.rs:470 does NOT check item_at(pool[k]).is_none() and stacks duplicate items on occupied tiles!",
        )
    )

    # 15. Mushrooms (6) + 55 (Treasure of One) killing 1-HP Rooster (Rooster drop occupies origin before 55 spawns 2!).
    st = make_state(
        seed=920_215,
        wiz_pos=(2, 1),  # adjacent to (2,2), must be excluded by spawn_n_treasures_near!
        owned_artifacts=[(ART_MUSHROOMS, [55])],
        active_artifacts=[0],
        animals=[make_actor(ROOSTER, 2, 2, hp=1, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_15_mushrooms_55_solo_1hp_rooster_collision",
            family="artifacts_status",
            note="Mushrooms+55 kills solo 1-HP Rooster@(2,2) adj to Wizard@(2,1): Rooster drops on (2,2), 55 spills 2!",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Verifies Rooster drop precedes 55 so both 55 treasures spill to free neighbors excluding Wizard.",
        )
    )

    # 16. LongHand (1) + 8 (RoosterDeath) targeting Rooster standing ON Locked Chest inside purple Locks!
    st = make_state(
        seed=920_216,
        wiz_pos=(0, 0),
        treasure_pos=(2, 2),
        h_walls_inner=[(2, 2, 2), (2, 3, 2)],
        v_walls_inner=[(2, 2, 2), (3, 2, 2)],
        items=[ItemSave(CHEST, 2, 2)],
        owned_artifacts=[(ART_LONG_HAND, [8])],
        active_artifacts=[0],
        animals=[make_actor(ROOSTER, 2, 2, hp=4, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_16_longhand_8_rooster_on_locked_treasure",
            family="artifacts_status",
            note="LongHand+8 kills Rooster standing on Locked Chest@(2,2): collects BOTH & auto-unlocks purple Locks",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Verifies lift-kill-drop-collect-both + auto-unlock Lock interaction on Locked Treasure.",
        )
    )

    # 17. LongHand (1) + 8 (RoosterDeath) targeting Rooster on empty tile at extra_treasures_spawned == 10!
    st = make_state(
        seed=920_217,
        wiz_pos=(0, 0),
        extra_treasures_spawned=10,
        owned_artifacts=[(ART_LONG_HAND, [8])],
        active_artifacts=[0],
        animals=[make_actor(ROOSTER, 2, 2, hp=4, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_17_longhand_8_rooster_at_cap10",
            family="artifacts_status",
            note="LongHand+8 kills Rooster@(2,2) at extra_treasures_spawned==10 (cap blocks drop): still succeeds?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Verifies LongHand+8 legally kills Rooster & consumes artifact even when 10-cap suppresses drop.",
        )
    )

    # 18. LongHand (1) + 11 (Extra Gem) collecting Gem when gems == 4 (4 + 2 = 6 -> 1 + 5-Gem modal!).
    st = make_state(
        seed=920_218,
        wiz_pos=(0, 0),
        gems=4,
        items=[ItemSave(GEM, 2, 2)],
        owned_artifacts=[(ART_LONG_HAND, [11])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_18_longhand_11_gem_4_to_6_modal",
            family="artifacts_status",
            note="LongHand+11 (Gema Extra) on Gem with gems==4: 4+2=6 -> opens 5-Gem modal with 1 Gem remaining",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Verifies 6-5=1 gem remainder (not zeroing gems) + exact RGB contrast loop draws.",
        )
    )

    # 19. TrashRod (9) + 77 (Expensive Recycle) with gems == 2 and ONLY 1 discarded artifact!
    st = make_state(
        seed=920_219,
        wiz_pos=(0, 0),
        gems=2,
        owned_artifacts=[(ART_HARUSPEX, []), (ART_TRASH_ROD, [77])],
        active_artifacts=[1],  # ONLY slot 0 is discarded!
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_19_trashrod_77_only_1_discarded_gems2",
            family="artifacts_status",
            note="TrashRod+77 (Reciclar Caro) with gems==2 and ONLY 1 discarded artifact: saves Gem or spends it?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_slot", "slot": 0}],
            suspect="artifact.rs:613 checks olen > 0 before spending Gem; verify CincoPaus.app saves the Gem!",
        )
    )

    # 20. TrashRod (9) + 77 with 2 discarded artifacts where 2nd is PersonalWand (64, 68) -> auto-recycles to active[1]!
    st = make_state(
        seed=920_220,
        wiz_pos=(0, 0),
        gems=2,
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [1] * 5),
            ([5, 6, 7, 8, 9], 1, [1] * 5),
            ([10, 11, 12, 13, 14], 1, [1] * 5),
            ([15, 16, 17, 18, 19], 1, [1] * 5),
            ([20, 21, 22, 23, 24], 1, [1] * 5),
            ([0, 7, 14, 16, 46], 0, [0] * 5),  # expended PersonalWand
        ],
        owned_artifacts=[(ART_HARUSPEX, []), (ART_PERSONAL_WAND, [64, 68]), (ART_TRASH_ROD, [77])],
        active_artifacts=[2],  # slots 0 and 1 are discarded
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_20_trashrod_77_2_discarded_auto_pw",
            family="artifacts_status",
            note="TrashRod+77 restores slot 0 (Haruspex) & auto-recycles PersonalWand(64,68) into active[1]",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_slot", "slot": 0}],
            suspect="Verifies auto-recycled PersonalWand restores charges=3 while staying unrevealed at active[1].",
        )
    )

    # 21. TrashRod (9) + 77 with 3 discarded artifacts (1 RNG draw choosing 2nd recycled slot from {1, 2}).
    st = make_state(
        seed=920_221,
        wiz_pos=(0, 0),
        gems=2,
        owned_artifacts=[
            (ART_HARUSPEX, []),
            (ART_LONG_HAND, []),
            (ART_LANTERN, []),
            (ART_TRASH_ROD, [77]),
        ],
        active_artifacts=[3],  # slots 0, 1, 2 discarded
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_21_trashrod_77_3_discarded_gems2",
            family="artifacts_status",
            note="TrashRod+77 with 3 discarded artifacts restoring slot 0 -> 1 RNG draw picking from {1, 2}",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_slot", "slot": 0}],
            suspect="Verifies exact next_index(2) selection & active queue insertion for 3 discarded artifacts.",
        )
    )

    # 22. TrashRod (9) directly restoring discarded PersonalWand (8) with [64, 65, 68, 69] into active[0]!
    st = make_state(
        seed=920_222,
        wiz_pos=(0, 0),
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [1] * 5),
            ([5, 6, 7, 8, 9], 1, [1] * 5),
            ([10, 11, 12, 13, 14], 1, [1] * 5),
            ([15, 16, 17, 18, 19], 1, [1] * 5),
            ([20, 21, 22, 23, 24], 1, [1] * 5),
            ([0, 7, 14, 16, 46], 0, [0] * 5),  # 0 charges, 0 revealed
        ],
        owned_artifacts=[(ART_PERSONAL_WAND, [64, 65, 68, 69]), (ART_TRASH_ROD, [])],
        active_artifacts=[1],
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="art_22_trashrod_restore_pw_64_65_68_69",
            family="artifacts_status",
            note="TrashRod restores PersonalWand(64,65,68,69) to active[0]: charges 0->4 & 5-draw reveal of 3 slots",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_slot", "slot": 0}],
            suspect="Verifies PersonalWand charge cap (2+2=4) and 1+2=3 slot reveal via 5-draw shuffle on TrashRod restore.",
        )
    )

    # 23. Haruspex (0) with 2 (Forget) + 3 (Archive) + 4 (ExactTarget) + 6 (Earthquake) on center (2,2) Rooster!
    st = make_state(
        seed=920_223,
        wiz_pos=(0, 0),
        wands_spec=[
            ([0, 1, 34, 3, 4], 1, [0, 0, 0, 0, 0]),
            ([5, 6, 7, 8, 9], 1, [0, 0, 0, 0, 0]),
            ([10, 11, 34, 13, 14], 1, [0, 0, 1, 0, 0]),  # slot (2,2) ALREADY REVEALED as Effect 34!
            ([15, 16, 17, 18, 19], 1, [0, 0, 0, 0, 0]),
            ([20, 21, 22, 23, 24], 1, [0, 0, 0, 0, 0]),
        ],
        owned_artifacts=[(ART_HARUSPEX, [2, 3, 4, 6])],
        active_artifacts=[0],
        animals=[
            make_actor(ROOSTER, 2, 2, hp=4, asleep=1),
            make_actor(SHRIMP, 4, 4, hp=1, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="art_23_haruspex_2_3_4_6_center_rooster",
            family="artifacts_status",
            note="Haruspex+2+3+4+6 on already-revealed center (2,2) Rooster + Shrimp@(4,4)",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="Tests simultaneous Forget+Archive(both old&new)+ExactTarget(Rooster drop)+Earthquake(18 shakes).",
        )
    )

    # 24. Haruspex (0) with 4 (ExactTarget) + 6 (Earthquake) on center (2,2) where Rooster is the ONLY actor!
    st = make_state(
        seed=920_224,
        wiz_pos=(0, 0),
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [0] * 5),
            ([5, 6, 7, 8, 9], 1, [0] * 5),
            ([10, 11, 12, 13, 14], 1, [0] * 5),
            ([15, 16, 17, 18, 19], 1, [0] * 5),
            ([20, 21, 22, 23, 24], 1, [0] * 5),
        ],
        owned_artifacts=[(ART_HARUSPEX, [4, 6])],
        active_artifacts=[0],
        animals=[make_actor(ROOSTER, 2, 2, hp=4, asleep=1)],  # ONLY actor on board!
    )
    cases.append(
        FuzzCase(
            id="art_24_haruspex_4_6_only_rooster_center",
            family="artifacts_status",
            note="Haruspex+4+6 on center (2,2) where Rooster is the ONLY animal -> 0 vs 18 shake floats!",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="HIGH SUSPECT: artifact.rs runs 4 BEFORE 6 so has_target becomes false (0 shake draws); 18-draw detector!",
        )
    )

    # 25. Scarecrow (5) + 45 (Explosion) killing Wizard AND last Foe simultaneously!
    st = make_state(
        seed=920_225,
        wiz_pos=(0, 1),
        wiz_hp=1,
        owned_artifacts=[(ART_SCARECROW, [45])],
        active_artifacts=[],  # Scarecrow already placed on board
        animals=[
            make_actor(SCARECROW, 1, 1, hp=1, friendly=1),  # 1-HP Scarecrow diagonal to Wizard (0,0)
            make_actor(SHRIMP, 2, 1, hp=1),  # Last foe; attacks Scarecrow -> triggers 45 Explosion!
        ],
    )
    cases.append(
        FuzzCase(
            id="art_25_scarecrow_45_kills_wiz_and_last_foe",
            family="artifacts_status",
            note="1-HP Scarecrow+45 (Explosao) dies to last Foe (Shrimp), killing 1-HP Wizard & Shrimp simultaneously",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "north"}],
            suspect="Verifies simultaneous Wizard death + last Foe death during Scarecrow+45 3x3 Moore explosion.",
        )
    )

    # 26. Scarecrow (5) + 47 (Retaliation) killing a 1-HP Streak WandAttack caster (does beam still hit Wizard?).
    st = make_state(
        seed=920_226,
        streak=5,
        animal_upgrades=[enc_upg(0, SHRIMP)] + [0] * 9,  # Shrimp WandAttack (0)
        wiz_pos=(4, 1),
        wiz_hp=5,
        owned_artifacts=[(ART_SCARECROW, [47])],
        active_artifacts=[],
        animals=[
            make_actor(SHRIMP, 0, 2, hp=1),  # 1-HP caster on row 2
            make_actor(SCARECROW, 2, 2, hp=5, friendly=1),  # Retaliation Scarecrow on row 2
        ],
    )
    cases.append(
        FuzzCase(
            id="art_26_scarecrow_47_kills_1hp_wand_caster",
            family="artifacts_status",
            note="Scarecrow+47 (Retaliacao) hit by 1-HP Shrimp casting WandAttack on Scarecrow & Wizard",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Verifies 1-HP caster finishes WandAttack (damaging both Scarecrow & Wizard) before 47 kills it.",
        )
    )

    # 27. Scarecrow (5) + 40 (Attacks Shrimp) killing a Hostile Shrimp with GhostOnDeath (10).
    st = make_state(
        seed=920_227,
        streak=5,
        animal_upgrades=[enc_upg(10, SHRIMP)] + [0] * 9,
        wiz_pos=(0, 0),
        owned_artifacts=[(ART_SCARECROW, [40])],
        active_artifacts=[],
        animals=[
            make_actor(SCARECROW, 2, 2, hp=5, friendly=1),
            make_actor(SHRIMP, 3, 2, hp=1, asleep=1),  # sleeping Shrimp killed by Scarecrow+40
        ],
    )
    cases.append(
        FuzzCase(
            id="art_27_scarecrow_40_kills_ghost_on_death",
            family="artifacts_status",
            note="Scarecrow+40 kills adjacent Shrimp carrying GhostOnDeath (10) -> spawned Ghost skips turn",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="Verifies Scarecrow+40 fake-Wizard draw + GhostOnDeath spawn + spawn-turn skip.",
        )
    )

    # 28. RechargeLantern (2) + 16 (Savings) + 17 (Energy) + 18 (Expensive Identify) + 23 (Instant) on 1-chg Savings wand!
    st = make_state(
        seed=920_228,
        wiz_pos=(0, 0),
        gems=2,
        wands_spec=[
            ([0, 34, 2, 3, 4], 1, [0, 0, 0, 0, 0]),  # 1-charge unrevealed Savings wand!
            ([5, 6, 7, 8, 9], 0, [1, 1, 1, 1, 1]),  # 0-charge target for Energy (17)
        ],
        owned_artifacts=[(ART_LANTERN, [16, 17, 18, 23])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 4, 4, hp=3)],  # awake Frog to verify Instant (23) skips movement
    )
    cases.append(
        FuzzCase(
            id="art_28_lantern_16_17_18_23_savings_1chg",
            family="artifacts_status",
            note="RechargeLantern+16+17+18+23 on 1-chg unrevealed Savings wand (gems=2): both identifies AND +2 chg?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_wand", "wand": 0}],
            suspect="HIGH SUSPECT: artifact.rs:515-547 BOTH spends 1 Gem to identify AND adds +2 charges (1->3)!",
        )
    )

    # 29. RechargeLantern (2) + 23 (Instant) on an EMPTY board (0 Animals alive!).
    st = make_state(
        seed=920_229,
        wiz_pos=(0, 0),
        action_counter=20,
        wands_spec=[([0, 1, 2, 3, 4], 0, [1] * 5)],
        owned_artifacts=[(ART_LANTERN, [23])],
        active_artifacts=[0],
        animals=[],  # 0 Animals alive!
    )
    cases.append(
        FuzzCase(
            id="art_29_lantern_23_instant_empty_board",
            family="artifacts_status",
            note="RechargeLantern+23 (Instante) with 0 Animals alive: skips action_counter or ticks like Wand Instant?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_wand", "wand": 0}],
            suspect="HIGH SUSPECT: artifact.rs:1216 skips ac even at actor_len==1, unlike Wand Instant (44) in step.rs:712!",
        )
    )

    # 30. TrashRod (9) + 78 (Instant) on an EMPTY board (0 Animals alive!).
    st = make_state(
        seed=920_230,
        wiz_pos=(0, 0),
        action_counter=20,
        owned_artifacts=[(ART_HARUSPEX, []), (ART_TRASH_ROD, [78])],
        active_artifacts=[1],
        animals=[],  # 0 Animals alive!
    )
    cases.append(
        FuzzCase(
            id="art_30_trashrod_78_instant_empty_board",
            family="artifacts_status",
            note="TrashRod+78 (Instante) with 0 Animals alive: skips action_counter or ticks like Wand Instant?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_slot", "slot": 0}],
            suspect="HIGH SUSPECT: Same artifact.rs:1216 empty-board Instante check for TrashRod+78.",
        )
    )

    # 31. [USER #1a] WandSleep (4) + Wizard Protect (45): blocked attack on sleep-inflicting turn (0 HP lost)!
    st = make_state(
        seed=920_231,
        streak=10,
        animal_upgrades=[enc_upg(4, FROG), enc_upg(14, FROG)] + [0] * 8,  # Frog WandSleep + WandPiercesWalls
        wiz_pos=(1, 2),
        wiz_hp=5,
        action_counter=23,
        v_walls_inner=[(3, y, 1) for y in range(5)],  # wall at x=3 (1 tile west of Frog so WandPiercesWalls fires!)
        wands_spec=[([45, 34, 40, 46, 18], 2, [0, 1, 1, 1, 1])],  # Protect (45)
        animals=[
            make_actor(FROG, 4, 2, hp=3),  # Pass 0: casts WandSleep (4) through wall -> wizard.asleep = true
            make_actor(LIZARD, 1, 3, hp=1),  # Regular pass: attacks Protected Wizard -> reflected (0 HP lost, dies!)
        ],
    )
    cases.append(
        FuzzCase(
            id="stk_01_wandsleep_plus_protect_cast_turn",
            family="artifacts_status",
            note="USER #1a: WandSleep (4) + Wizard Protect (45) reflects adjacent attack (0 HP lost): wakes or sleeps 5?",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "north"}],
            suspect="Tests whether a Protect-blocked melee attack (0 HP lost) wakes a Wizard put to sleep in Pass 0.",
        )
    )

    # 32. [USER #1b] WandSleep (4) + EscapeCloak (7) blocking 2 foes DURING sleep auto-turns (0 HP lost)!
    st = make_state(
        seed=920_232,
        streak=10,
        animal_upgrades=[enc_upg(4, FROG), enc_upg(14, FROG)] + [0] * 8,
        wiz_pos=(1, 1),
        wiz_hp=5,
        action_counter=23,
        v_walls_inner=[(3, y, 1) for y in range(5)],  # wall at x=3 so Frog fires WandSleep through wall
        owned_artifacts=[(ART_CLOAK, [])],
        active_artifacts=[0],
        animals=[
            make_actor(FROG, 4, 2, hp=3),  # puts Wizard to sleep when Wizard steps south to (1,2)
            make_actor(SHRIMP, 1, 4, hp=1),  # steps to (1,3) on Turn 0 -> adj on sleep auto-turn 1!
            make_actor(SHRIMP, 0, 3, hp=1),  # steps to (0,2)/(1,3) -> adj on sleep auto-turn 1!
        ],
    )
    # Constrain Shrimp(0,3) to step north to (0,2) so both Shrimps land adj to Wizard(1,2) on Turn 0.
    st.game.v_walls[1][3] = 1  # type: ignore[union-attr]
    cases.append(
        FuzzCase(
            id="stk_02_wandsleep_plus_escape_cloak_auto",
            family="artifacts_status",
            note="USER #1b: WandSleep (4) + EscapeCloak (7) reflects 2 foes during sleep auto-turn 1 (0 HP lost)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Tests whether EscapeCloak blocking attacks during resolve_wizard_sleep (0 HP lost) wakes Wizard early.",
        )
    )

    # 33. [USER #2a] WandSleep (4) + Wizard Toxic (toxic_counter=7 -> 8 after move; hits 9->0 mid-sleep if ticking!).
    st = make_state(
        seed=920_233,
        streak=10,
        animal_upgrades=[enc_upg(4, FROG), enc_upg(14, FROG)] + [0] * 8,
        wiz_pos=(1, 1),
        wiz_hp=5,
        wiz_poison_wand=53,
        wiz_toxic_counter=7,
        action_counter=23,
        v_walls_inner=[(3, y, 1) for y in range(5)],  # wall at x=3 so Frog fires WandSleep through wall
        animals=[make_actor(FROG, 4, 2, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="stk_03_wandsleep_plus_wizard_toxic_dmg",
            family="artifacts_status",
            note="USER #2a: WandSleep (4) + Wizard Toxic (cnt=7->8): ticks during sleep & wakes early on 1-HP dmg?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="HIGH SUSPECT: step.rs:266 resolve_wizard_sleep does NOT call tick_wizard_toxic during 5 sleep auto-turns!",
        )
    )

    # 34. [USER #2b] WandSleep (4) + Wizard Toxic (toxic_counter=3 -> 4 after move; measures exact counter delta).
    st = make_state(
        seed=920_234,
        streak=10,
        animal_upgrades=[enc_upg(4, FROG), enc_upg(14, FROG)] + [0] * 8,
        wiz_pos=(1, 1),
        wiz_hp=5,
        wiz_poison_wand=53,
        wiz_toxic_counter=3,
        action_counter=23,
        v_walls_inner=[(3, y, 1) for y in range(5)],
        animals=[make_actor(FROG, 4, 2, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="stk_04_wandsleep_plus_wizard_toxic_cnt3",
            family="artifacts_status",
            note="USER #2b: WandSleep (4) + Wizard Toxic (cnt=3->4): measures whether toxic_counter advances 4->9 during sleep",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Directly measures Wizard toxic_counter increment across 5 sleep auto-turns without crossing 10.",
        )
    )

    # 34b. [DISCOVERED LIVE] WandPiercesWalls (14) directly behind adjacent wall at x=4: refuses to cast!
    st = make_state(
        seed=920_240,
        streak=10,
        animal_upgrades=[enc_upg(4, FROG), enc_upg(14, FROG)] + [0] * 8,
        wiz_pos=(1, 1),
        wiz_hp=5,
        action_counter=23,
        v_walls_inner=[(4, y, 1) for y in range(5)],  # wall DIRECTLY adjacent to Frog(4,2)
        animals=[make_actor(FROG, 4, 2, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="stk_08_wandpierceswalls_adj_wall_blocks",
            family="artifacts_status",
            note="DISCOVERED LIVE: Frog(4,2) with WandSleep+WandPiercesWalls facing adjacent wall x=4 refuses to cast",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="CONFIRMED BUG: Animal WandPiercesWalls (14) cannot initiate a beam across an immediately adjacent wall!",
        )
    )

    # 35. [USER #3] WandForget (5) hitting Wizard standing on UNREVEALED slot wands[1].slots[2]!
    st = make_state(
        seed=920_235,
        streak=5,
        animal_upgrades=[enc_upg(5, FROG)] + [0] * 9,  # Frog WandForget (5)
        wiz_pos=(1, 1),
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [0] * 5),
            ([5, 6, 7, 8, 9], 1, [0, 0, 0, 0, 0]),  # slot (1,2) UNREVEALED!
        ],
        animals=[make_actor(FROG, 4, 2, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="stk_05_wandforget_unrevealed_slot",
            family="artifacts_status",
            note="USER #3: WandForget (5) hits Wizard on UNREVEALED slot (1,2): re-rolls or no-op?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="HIGH SUSPECT: ai.rs:538 omits `if revealed` check (unlike Effect 47 Forget and TrashRod+73)!",
        )
    )

    # 36. [USER #4] WandForget (5) hitting Wizard standing on REVEALED slot wands[1].slots[2]!
    st = make_state(
        seed=920_236,
        streak=5,
        animal_upgrades=[enc_upg(5, FROG)] + [0] * 9,
        wiz_pos=(1, 1),
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [1] * 5),
            ([5, 6, 7, 8, 9], 1, [1, 1, 1, 1, 1]),  # slot (1,2) REVEALED!
        ],
        animals=[make_actor(FROG, 4, 2, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="stk_06_wandforget_revealed_slot",
            family="artifacts_status",
            note="USER #4: WandForget (5) hits Wizard on REVEALED slot (1,2): verifies both revealed=0 AND effect re-roll",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Verifies WandForget hides revealed->0 AND consumes exact sample_slot draws to replace Effect 7.",
        )
    )

    # 37. WandDiscardArtifact (9) vs simultaneous EscapeCloak (7) + 62 (Curar) trigger!
    st = make_state(
        seed=920_237,
        streak=5,
        animal_upgrades=[enc_upg(9, FROG)] + [0] * 9,  # Frog WandDiscardArtifact (9)
        wiz_pos=(1, 1),
        wiz_hp=3,
        owned_artifacts=[(ART_CLOAK, [62]), (ART_HARUSPEX, [])],
        active_artifacts=[0, 1],
        animals=[
            make_actor(FROG, 4, 2, hp=3),  # Pass 0: WandDiscardArtifact pops active[0]!
            make_actor(SHRIMP, 1, 3, hp=1),  # adj to Wizard(1,2)
            make_actor(SHRIMP, 0, 2, hp=1),  # adj to Wizard(1,2) -> triggers EscapeCloak!
        ],
    )
    cases.append(
        FuzzCase(
            id="stk_07_wanddiscard_vs_escape_cloak",
            family="artifacts_status",
            note="EscapeCloak+62 (Curar) triggers vs 2 adj Shrimps on same turn Frog casts WandDiscardArtifact (9)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="HIGH SUSPECT: step.rs:235 consumes EscapeCloak AFTER Pass 0 WandDiscardArtifact popped active[0], dropping upgrade 62!",
        )
    )

    # 38. [USER LIVE RUN] Upgrading a USED/DISCARDED Artifact in a Secret Room: does it recharge into `active`?
    st = make_state(
        seed=920_238,
        keys=5,
        secret_door=(2, -1),
        wiz_pos=(2, 0),
        owned_artifacts=[
            (ART_HARUSPEX, []),               # slot 0: USED/DISCARDED (unmaxed -> auto-selected for upgrade!)
            (ART_TRASH_ROD, [72, 73, 74, 75]),  # slot 1: maxed at 4 upgrades, sitting at active[0]
        ],
        active_artifacts=[1],
        animals=[],
    )
    cases.append(
        FuzzCase(
            id="art_38_upgrade_discarded_secret",
            family="artifacts_status",
            note="USER LIVE: Enter SecretDoor (keys=5) & upgrade USED/DISCARDED slot 0 while TrashRod is active[0]: recharges?",
            before=encode_save(st),
            actions=[
                {"kind": "move", "dir": "north"},
                {"kind": "choose_modal", "choice": 0},
            ],
            suspect="HIGH SUSPECT: artifact.rs:928 never re-adds a discarded Artifact to `active` upon upgrading!",
        )
    )

    # 39. [USER LIVE RUN] Upgrading a USED/DISCARDED Artifact via 5-Gem Stage 2: does it recharge into `active`?
    st = make_state(
        seed=920_239,
        gems=4,
        wiz_pos=(0, 0),
        items=[ItemSave(GEM, 1, 0)],
        owned_artifacts=[
            (ART_HARUSPEX, []),               # slot 0: USED/DISCARDED (only unmaxed slot!)
            (ART_LONG_HAND, [8, 9, 10, 11]),
            (ART_LANTERN, [16, 17, 18, 19]),
            (ART_SPHERE, [24, 25, 26, 27]),
            (ART_TRASH_ROD, [72, 73, 74, 75]),
        ],
        active_artifacts=[4],                 # TrashRod at active[0], all others discarded
        animals=[],
    )
    cases.append(
        FuzzCase(
            id="art_39_upgrade_discarded_5gem",
            family="artifacts_status",
            note="USER LIVE: Pick up 5th Gem (Stage 2) & upgrade USED/DISCARDED slot 0 while TrashRod is active[0]: recharges?",
            before=encode_save(st),
            actions=[
                {"kind": "move", "dir": "east"},
                {"kind": "choose_modal", "choice": 0},
            ],
            suspect="HIGH SUSPECT: Same artifact.rs:928 check for 5-Gem Stage 2 upgrading a discarded Artifact.",
        )
    )

    return cases


def build_cases() -> list[FuzzCase]:
    """Return all 81 adversarial AI, faction, artifact, and status fuzz cases."""
    return [
        *build_z4_lock_ai_cases(),
        *build_faction_streak_cases(),
        *build_artifact_status_cases(),
    ]


get_cases = build_cases


if __name__ == "__main__":
    all_cases = build_cases()
    print(f"Generated {len(all_cases)} adversarial AI/faction/artifact cases.")
    counts: dict[str, int] = {}
    for c in all_cases:
        counts[c.family] = counts.get(c.family, 0) + 1
    for fam, n in counts.items():
        print(f"  {fam}: {n}")
