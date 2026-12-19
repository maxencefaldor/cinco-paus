"""30 Red-Team Adversarial AI, Pathfinding, Combat & Two-Faction Cases for Cinco Paus v1.10 (1.91).

Targets the sharpest untested branches, static-analysis suspects, and subtle edge cases in
`crates/cinco-core/src/ai.rs` and `step_move` (`crates/cinco-core/src/step.rs`):
  - `PhaseWalls (11)` x `try_ghost_flee` (Walls & Locks), `Trapped`/retry, unreachable Step-5
    wander, BFS wall-bonus (`d=0` vs `d=1`, 2 walls vs 1 wall, wall+ally), and Wall-adj melee.
  - `Shy (18)` vs `Scarecrow` decoy.
  - Wave-BFS `25 / 55 / +100` extreme cost boundaries, `start`-revisit at `d=26`, and Friendly
    BFS obstacle weights for `Wizard` and stationary `Scarecrow`.
  - Ghost `acted_mask`, `fled_mask`, `ghost_post_shuffles` vs immediate shuffle on `Scarecrow`,
    double-bump in same wave, wake-then-bump, Ghost yielding to Friend while adj to Wizard,
    Wizard-bump onto Golden `Thorns` + `Book`, `GhostOnDeath` on `Thorns`, and poisoned Ghost
    `skip_mask` Toxic-tick asymmetry.
  - Circular trapped-actor retry queue: blocked entering Frog, wave-boundary `Toxic` conga-line
    unblocking, `TeleportAfterAttack` + `Protect` `stalled == qlen` retry bug (`ai.rs:1557`),
    and deferred `Melee` overkill bug (`ai.rs:1110 & 729`).
  - Multi-target melee priority (Foe & Friend) and `splatter_blood` Lock overflow + ring `d=2`.

Zero GUI side effects; imports codec/builder exclusively from `scripts/differential_fuzzer.py`.
"""

from __future__ import annotations

import pathlib
import sys

SCRIPTS_DIR = pathlib.Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from differential_fuzzer import (  # noqa: E402
    FuzzCase,
    ItemSave,
    encode_save,
    find_order_seed,
    make_actor,
    make_state,
)

# Canonical Animal species IDs (`types.rs`).
SHRIMP, GHOST, LIZARD, FROG, ROOSTER, SCARECROW = 0, 1, 2, 3, 4, 5

# Canonical Item IDs (`types.rs`).
KEY, GEM, POTION, BOOK, CHEST = 0, 1, 2, 3, 4


def enc_upg(kind: int, species: int) -> int:
    """Encode `(AnimalUpgrade kind 0..=19, Animal species 0..=4)` into Section-6 raw ID."""
    return kind * 5 + species


def _corridor_row2_walls(*, open_h: set[tuple[int, int]] | None = None) -> list[tuple[int, int, int]]:
    """Wall off row y=2 (horizontal edges y=2 and y=3 across all 5 cols) except `open_h`."""
    ex = open_h or set()
    walls: list[tuple[int, int, int]] = []
    for x in range(5):
        for y in (2, 3):
            if (x, y) not in ex:
                walls.append((x, y, 1))
    return walls


def build_cases() -> list[FuzzCase]:
    cases: list[FuzzCase] = []

    # -----------------------------------------------------------------------
    # Group 1: PhaseWalls (11) & Shy (18) Edge Cases (rt_ai_01 .. rt_ai_09)
    # -----------------------------------------------------------------------

    # 01. PhaseWalls Ghost cornered by solid Walls bumped by Wizard.
    st = make_state(
        seed=950_001,
        streak=5,
        animal_upgrades=[enc_upg(11, GHOST)] + [0] * 9,
        wiz_pos=(1, 2),
        h_walls_inner=[(2, 2, 1), (2, 3, 1)],
        v_walls_inner=[(3, 2, 1)],
        animals=[make_actor(GHOST, 2, 2, hp=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_01_phasewalls_ghost_flee_wall",
            family="redteam_ai",
            note="PhaseWalls (11) Ghost@(2,2) cornered on N/S/E by solid Walls, bumped by Wizard@(1,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:265 try_ghost_flee checks WallKind::Open and ignores PhaseWalls (11); CincoPaus.app may let it phase-flee through Walls.",
        )
    )

    # 02. PhaseWalls Ghost cornered by purple Locks bumped by Wizard.
    st = make_state(
        seed=950_002,
        zone=3,
        streak=5,
        animal_upgrades=[enc_upg(11, GHOST)] + [0] * 9,
        wiz_pos=(1, 2),
        treasure_pos=(0, 4),
        h_walls_inner=[(0, 4, 2), (2, 2, 2), (2, 3, 2)],
        v_walls_inner=[(1, 4, 2), (3, 2, 2)],
        items=[ItemSave(CHEST, 0, 4)],
        animals=[make_actor(GHOST, 2, 2, hp=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_02_phasewalls_ghost_flee_lock",
            family="redteam_ai",
            note="PhaseWalls (11) Ghost@(2,2) cornered on N/S/E by purple Locks (2), bumped by Wizard@(1,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:265 try_ghost_flee rejects Lock edges even with PhaseWalls (11); checks whether Ghost phase-flees through Locks.",
        )
    )

    # 03. PhaseWalls Foe enclosed in 1x1 Wall box surrounded by 4 allies -> Trapped -> retry through Wall.
    sd = find_order_seed(6, lambda o: o.index(1) < o.index(2), start_seed=950_003)
    st = make_state(
        seed=sd,
        streak=5,
        animal_upgrades=[enc_upg(11, LIZARD)] + [0] * 9,
        wiz_pos=(0, 0),
        h_walls_inner=[(2, 2, 1), (2, 3, 1)],
        v_walls_inner=[(2, 2, 1), (3, 2, 1)],
        animals=[
            make_actor(LIZARD, 2, 2, hp=2),  # idx 1: PhaseWalls, acts before Shrimp -> Trapped!
            make_actor(SHRIMP, 1, 2, hp=1),  # idx 2: awake ally across West Wall -> moves North to (1,1)
            make_actor(FROG, 3, 2, hp=3, asleep=1),
            make_actor(FROG, 2, 1, hp=3, asleep=1),
            make_actor(FROG, 2, 3, hp=3, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_03_phasewalls_trapped_by_allies_walls",
            family="redteam_ai",
            note="PhaseWalls Lizard@(2,2) inside 4-Wall box with all 4 neighbors occupied -> Trapped -> retries through Wall onto (1,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:1197,1224,1244 marks PhaseWalls actor Trapped when all 4 walled neighbors are occupied, then retries through Wall.",
        )
    )

    # 04. PhaseWalls unreachable Step-5 fallback wander through solid Walls.
    st = make_state(
        seed=950_004,
        streak=5,
        animal_upgrades=[enc_upg(11, LIZARD)] + [0] * 9,
        wiz_pos=(0, 0),
        h_walls_inner=[(3, 3, 1), (3, 4, 1)],
        v_walls_inner=[(3, 3, 1), (4, 3, 1)],
        animals=[
            make_actor(LIZARD, 3, 3, hp=2, friendly=1),  # 0 Foes -> target_mask==0 -> Step 5 wander
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_04_phasewalls_unreachable_wander_wall",
            family="redteam_ai",
            note="Friendly PhaseWalls Lizard@(3,3) sealed in 1x1 Wall box with 0 Foes -> Step 5 wander phases out through Wall",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:1292 lets Step 5 unreachable wander phase through Walls via can_step_edge; verify CincoPaus.app phases on fallback wander.",
        )
    )

    # 05. PhaseWalls BFS wall-bonus: 1 wall at d=0 (nw=0) vs 1 wall at d=1 (nw=-1), ai_dirs prefers West first.
    st = make_state(
        seed=950_005,
        streak=5,
        animal_upgrades=[enc_upg(11, LIZARD)] + [0] * 9,
        wiz_pos=(1, 1),
        h_walls_inner=[(3, 3, 1)],  # East path wall at d=1: (3,3)-(3,2)
        v_walls_inner=[(2, 3, 1)],  # West path wall at d=0: (2,3)-(1,3)
        animals=[
            make_actor(LIZARD, 2, 3, hp=2),  # PhaseWalls mover
            make_actor(FROG, 2, 2, hp=3, asleep=1),  # blocks middle column (+55)
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_05_phasewalls_bonus_d0_vs_d1",
            family="redteam_ai",
            note="PhaseWalls Lizard@(2,3): equal-len West (1 wall at d=0) vs East (1 wall at d=1) with ai_dirs favoring West",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:1226 gives wall tie-break bonus ONLY for d_cur > 0 (so East nw=-1 beats West nw=0 even when West is first in ai_dirs).",
        )
    )

    # 06. PhaseWalls BFS wall-bonus: 2 walls at d=1,2 (nw=-2) vs 1 wall at d=1 (nw=-1), ai_dirs prefers West first.
    st = make_state(
        seed=950_006,
        streak=5,
        animal_upgrades=[enc_upg(11, LIZARD)] + [0] * 9,
        wiz_pos=(1, 1),
        h_walls_inner=[
            (1, 3, 1),  # West path: 1 wall at d=1
            (3, 3, 1),  # East path: wall 1 at d=1
            (3, 2, 1),  # East path: wall 2 at d=2
        ],
        animals=[
            make_actor(LIZARD, 2, 3, hp=2),
            make_actor(FROG, 2, 2, hp=3, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_06_phasewalls_bonus_2walls_vs_1wall",
            family="redteam_ai",
            note="PhaseWalls Lizard@(2,3): equal-len West (1 wall at d=1) vs East (2 walls at d=1,2) with ai_dirs favoring West",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:1227 accumulates wall bonus cumulatively (-2 < -1) so 2-wall East beats 1-wall West; tests cumulative vs boolean/float wall cost.",
        )
    )

    # 07. PhaseWalls BFS: Wall + awake ally (nw=0 in ai.rs:1221) vs Open + awake ally, ai_dirs prefers East first.
    # Seed 950_009: order=[4,6,1,3,0,2,5] (Lizard before both Shrimps), d0_dirs=['north','east','west','south'] (east < west).
    st = make_state(
        seed=950_009,
        streak=5,
        animal_upgrades=[enc_upg(11, LIZARD)] + [0] * 9,
        wiz_pos=(1, 1),
        h_walls_inner=[(1, 3, 1)],  # Wall between (1,3) and awake Shrimp@(1,2); East (3,3)-(3,2) is Open!
        animals=[
            make_actor(LIZARD, 2, 3, hp=2),  # idx 1: PhaseWalls mover
            make_actor(SHRIMP, 1, 2, hp=1),  # idx 2: awake ally behind Wall
            make_actor(SHRIMP, 3, 2, hp=1),  # idx 3: awake ally across Open edge
            make_actor(FROG, 0, 2, hp=3, asleep=1),
            make_actor(FROG, 2, 2, hp=3, asleep=1),
            make_actor(FROG, 4, 2, hp=3, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_07_phasewalls_wall_ally_vs_open_ally",
            family="redteam_ai",
            note="PhaseWalls Lizard@(2,3): West crosses Wall into awake Shrimp@(1,2) vs East crosses Open into awake Shrimp@(3,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:1221 omits the PhaseWalls wall bonus when stepping onto an occupied ally tile; if CincoPaus.app applies it, West beats East.",
        )
    )

    # 08. PhaseWalls Foe adjacent across solid Wall to Wizard AND open-adjacent to sleeping Friend.
    # Seed 950_009: melee_dirs=['south','west','east','north'] (checks West Wizard-across-Wall before East open Friend).
    st = make_state(
        seed=950_009,
        streak=5,
        animal_upgrades=[enc_upg(11, LIZARD)] + [0] * 9,
        wiz_pos=(1, 1),
        v_walls_inner=[(2, 2, 1)],  # solid Wall between Wizard@(1,2) and Lizard@(2,2)
        animals=[
            make_actor(LIZARD, 2, 2, hp=2),
            make_actor(FROG, 3, 2, hp=3, asleep=1, friendly=1),  # open-adjacent East!
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_08_phasewalls_adj_wall_wizard_open_friend",
            family="redteam_ai",
            note="PhaseWalls Lizard@(2,2) adj across Wall to Wizard@(1,2) AND open-adj to Friend Frog@(3,2) with West-first ai_dirs",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:970 requires WallKind::Open for melee even with PhaseWalls, attacking Friend@(3,2) instead of Wizard across Wall.",
        )
    )

    # 09. Shy (18) Foe chasing Scarecrow (Wizard far away) — steps open-adjacent to Scarecrow?
    st = make_state(
        seed=950_009,
        streak=5,
        animal_upgrades=[enc_upg(18, SHRIMP)] + [0] * 9,
        wiz_pos=(4, 0),
        h_walls_inner=_corridor_row2_walls(open_h={(4, 2)}),
        animals=[
            make_actor(SHRIMP, 2, 2, hp=1),  # Shy Foe: BFS step (1,2) is open-adj to Scarecrow@(0,2)!
            make_actor(SCARECROW, 0, 2, hp=5, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_09_shy_foe_step_adj_scarecrow",
            family="redteam_ai",
            note="Shy (18) Shrimp@(2,2) in tube toward Scarecrow@(0,2) with Wizard far at (3,0): steps open-adj to Scarecrow?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "west"}],
            suspect="ai.rs:1255 checks Shy ONLY against actors[0] (Wizard), letting Shy step open-adj to Scarecrow (fake Wizard).",
        )
    )

    # -----------------------------------------------------------------------
    # Group 2: Wave-BFS 25/55/+100 Boundaries, start-Revisit & Friendly BFS
    # (rt_ai_10 .. rt_ai_15)
    # -----------------------------------------------------------------------

    # 10. Wave-BFS exact cost boundary: 2 awake allies (50 + 5 = 55) vs 1 sleeping ally (55 + 2 = 57).
    # Seed 950_011: order=[0,1,3,2,4], d0_dirs=['south','east','north','west'] (East tried before West, yet 55 < 57 picks West!).
    st = make_state(
        seed=950_011,
        wiz_pos=(2, 2),
        h_walls_inner=[
            (2, 3, 1),  # block (2,2)-(2,3)
            (2, 4, 1),  # block (2,3)-(2,4)
            (1, 3, 1),  # block (1,2)-(1,3)
            (1, 2, 1),  # block (1,1)-(1,2)
            (0, 1, 1),  # block (0,0)-(0,1)
            (1, 1, 1),  # block (1,0)-(1,1)
            (2, 1, 1),  # block (2,0)-(2,1)
            (3, 1, 1),  # block (3,0)-(3,1)
            (3, 4, 1),  # block (3,3)-(3,4)
        ],
        v_walls_inner=[
            (1, 3, 1),  # force West corridor through (1,3)->(1,4)->(0,4)->(0,3)->(0,2)->(0,1)->(1,1)->(2,1)
            (2, 2, 1),  # isolate (2,2)
            (3, 2, 1),  # isolate (2,2)
            (2, 4, 1),  # block (1,4)-(2,4)
            (4, 1, 1),
            (4, 2, 1),
            (4, 3, 1),
        ],
        animals=[
            make_actor(LIZARD, 2, 3, hp=2),  # idx 1: mover
            make_actor(SHRIMP, 0, 3, hp=1),  # idx 2: awake ally #1 on West corridor
            make_actor(SHRIMP, 0, 2, hp=1),  # idx 3: awake ally #2 on West corridor (total arrival 55)
            make_actor(FROG, 3, 2, hp=3, asleep=1),  # idx 4: 1 sleeping ally on shorter East corridor (arrival 57)
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_10_bfs_2_awake_50_vs_1_sleeping_55",
            family="redteam_ai",
            note="Lizard@(2,3): longer West corridor w/ 2 awake Shrimps (cost 55) vs shorter East corridor w/ 1 sleeping Frog (cost 57)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "north"}],
            suspect="ai.rs:29-30 COST_AWAKE=25 vs COST_ASLEEP=55 pushed to exact 2-point margin (55 < 57).",
        )
    )

    # 11. Wave-BFS start-revisit backdoor (51) vs 4 awake allies open-start corridor (103) vs adj awake (125).
    sd = find_order_seed(
        7,
        lambda o: all(o.index(1) < o.index(k) for k in range(2, 7)),
        start_seed=950_011,
    )
    st = make_state(
        seed=sd,
        wiz_pos=(0, 4),
        h_walls_inner=[
            (1, 1, 1), (2, 1, 1), (3, 1, 1),  # block row 0 above snake
            (1, 2, 1), (2, 2, 1),  # force snake East then South at col 3 then West
            (2, 3, 1), (3, 3, 1),  # seal snake south
            (1, 4, 1),  # seal (1,3) south
        ],
        v_walls_inner=[
            (1, 0, 1),  # (0,0) is 1-tile dead-end pocket
            (1, 2, 1),  # block (0,2)-(1,2)
            (4, 1, 1), (4, 2, 1),  # seal snake east
            (2, 3, 1),  # seal (1,3) east
        ],
        animals=[
            make_actor(LIZARD, 0, 1, hp=2),  # idx 1: mover (pocket=(0,0), adj awake=(0,2), snake East=(1,1))
            make_actor(SHRIMP, 0, 2, hp=1),  # idx 2: adj awake ally directly above Wizard@(0,3)
            make_actor(SHRIMP, 2, 1, hp=1),  # idx 3: snake awake #1
            make_actor(SHRIMP, 3, 1, hp=1),  # idx 4: snake awake #2
            make_actor(SHRIMP, 3, 2, hp=1),  # idx 5: snake awake #3
            make_actor(SHRIMP, 2, 2, hp=1),  # idx 6: snake awake #4 (snake total arrival 103)
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_11_bfs_adj_awake_bounce51_vs_4_awake_103",
            family="redteam_ai",
            note="Lizard@(0,1): dead-end (0,0)->start(26)->adj_awake(51)->Wiz vs 4-awake snake corridor (cost 103) vs direct adj_awake(125)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "north"}],
            suspect="ai.rs:1135,1179,1220 start-revisit at d=26 drops adj-awake cost from 125 to 51, stepping North into dead-end (0,0) instead of East into 4-awake corridor (103 < 125)!",
        )
    )

    # 12. Wave-BFS adjacent sleeping ally (155 / bounce 81) vs adjacent awake ally (125 / bounce 51).
    sd = find_order_seed(4, lambda o: o.index(1) < o.index(2), start_seed=950_012)
    st = make_state(
        seed=sd,
        wiz_pos=(4, 1),
        h_walls_inner=[
            (0, 2, 1), (1, 2, 1), (3, 2, 1),  # seal north of row 2 except (2,1) pocket and (4,1)->(4,2)
            (1, 3, 1), (3, 3, 1),  # seal south of (1,2) and (3,2); leave (0,2)->(0,3) and (2,2)->(2,3) open
            (2, 1, 1),  # seal (2,1) north
            (2, 4, 1),  # seal (2,3) south
            (1, 4, 1), (3, 4, 1),  # guide bottom corridor along row y=4
        ],
        v_walls_inner=[
            (2, 1, 1), (3, 1, 1),  # (2,1) is 1-tile pocket
            (2, 3, 1), (3, 3, 1),  # (2,3) is 1-tile pocket
            (1, 3, 1),  # guide (0,3) south to (0,4)
            (4, 3, 1),  # guide (4,4)->(4,3)->(4,2)
        ],
        animals=[
            make_actor(LIZARD, 2, 2, hp=2),  # idx 1: mover with pockets (2,1) & (2,3)
            make_actor(SHRIMP, 1, 2, hp=1),  # idx 2: adj awake ally -> 8-step bottom loop to Wiz@(4,2) (cost 59)
            make_actor(FROG, 3, 2, hp=3, asleep=1),  # idx 3: adj sleeping ally 1 step from Wiz@(4,2) (cost 81)
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_12_bfs_adj_sleeping_155_vs_adj_awake_125",
            family="redteam_ai",
            note="Lizard@(2,2): adj awake Shrimp@(1,2) w/ 8-step loop (cost 59/133) vs adj sleeping Frog@(3,2) 1 step from Wiz (cost 81/155)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:29-31 distinguishes adj awake (51/125) from adj sleeping (81/155); tests exact expansion order and RNG shuffle count.",
        )
    )

    # 13. Unreachable purple-Lock pocket with empty neighbor + awake ally -> start revisit at d=26 + Step 5 wander.
    sd = find_order_seed(3, lambda o: o.index(1) < o.index(2), start_seed=950_013)
    st = make_state(
        seed=sd,
        zone=3,
        wiz_pos=(4, 0),
        treasure_pos=(4, 4),
        h_walls_inner=[(0, 2, 2), (1, 1, 2), (4, 4, 2)],
        v_walls_inner=[(2, 0, 2), (1, 1, 2), (4, 4, 2)],
        items=[ItemSave(CHEST, 4, 4)],
        animals=[
            make_actor(LIZARD, 0, 0, hp=2),  # idx 1: sealed in {(0,0),(1,0),(0,1)} with awake Shrimp@(0,1)
            make_actor(SHRIMP, 0, 1, hp=1),  # idx 2: awake ally inside locked pocket
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_13_bfs_unreachable_lock_pocket_d26",
            family="redteam_ai",
            note="Lizard@(0,0) + awake Shrimp@(0,1) sealed inside 3-tile Lock pocket: start revisit at d=26, ally at d=51, Step 5 wander",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "west"}],
            suspect="ai.rs:1135,1179,1290 revisits start at d=26 and expands pocket ally at d=51 before Step 5 shuffle; exact LCG count check.",
        )
    )

    # 14. Friendly Animal BFS obstacle weight of Wizard (+25 in ai.rs) vs 2 awake Friends (+50).
    # Seed 950_014: order=[0,1,4,2,3], d0_dirs=['east','west','south','north'] (East tried before West).
    st = make_state(
        seed=950_014,
        wiz_pos=(0, 1),  # moves south to (0,2) right inside West corridor!
        h_walls_inner=[
            (2, 1, 1),  # seal Rooster@(2,0) south
            (1, 1, 1),  # seal (1,0)-(1,1)
            (1, 3, 1),  # seal (1,2)-(1,3)
            (2, 3, 1),  # seal (2,2)-(2,3)
            (2, 4, 1),
            (3, 4, 1),
        ],
        v_walls_inner=[
            (1, 1, 1), (1, 2, 1),  # West corridor: (2,3)->(1,3)->(0,3)->(0,2)[Wiz]->(0,1)->(0,0)->(1,0)->(2,0)
            (2, 1, 1), (2, 2, 1),
            (3, 1, 1), (3, 2, 1),
            (4, 0, 1), (4, 1, 1), (4, 2, 1), (4, 3, 1),  # seal East corridor col 3
        ],
        animals=[
            make_actor(FROG, 2, 3, hp=3, friendly=1),  # idx 1: Friendly mover
            make_actor(SHRIMP, 3, 2, hp=1, friendly=1),  # idx 2: awake Friend #1 (East)
            make_actor(SHRIMP, 3, 1, hp=1, friendly=1),  # idx 3: awake Friend #2 (East, total 52)
            make_actor(ROOSTER, 2, 0, hp=4, asleep=1),  # idx 4: Hostile target
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_14_friendly_bfs_wizard_vs_2friends",
            family="redteam_ai",
            note="Friendly Frog@(2,3): West corridor through Wizard@(0,2) (cost 30) vs East through 2 awake Friends (cost 52)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:327-336,1138 treats Wizard as COST_AWAKE (+25) in Friendly BFS; if CincoPaus.app treats Wizard as stationary (+55/blocked), Frog goes East!",
        )
    )

    # 15. Friendly Animal BFS obstacle weight of stationary Scarecrow (+25 in ai.rs) vs 2 awake Friends (+50).
    # Seed 950_018: order=[1,0,4,2,5,3], d0_dirs=['east','west','north','south'] (East tried before West).
    st = make_state(
        seed=950_018,
        wiz_pos=(4, 4),  # isolated in bottom-right corner
        h_walls_inner=[
            (2, 1, 1), (1, 1, 1), (1, 3, 1), (2, 3, 1), (2, 4, 1), (3, 4, 1), (4, 4, 1),
        ],
        v_walls_inner=[
            (1, 1, 1), (1, 2, 1),
            (2, 1, 1), (2, 2, 1),
            (3, 1, 1), (3, 2, 1),
            (4, 0, 1), (4, 1, 1), (4, 2, 1), (4, 3, 1),
            (3, 4, 1),  # isolate Wizard pocket {(3,4),(4,4)}
        ],
        animals=[
            make_actor(FROG, 2, 3, hp=3, friendly=1),  # idx 1: Friendly mover
            make_actor(SHRIMP, 3, 2, hp=1, friendly=1),  # idx 2: awake Friend #1 (East)
            make_actor(SHRIMP, 3, 1, hp=1, friendly=1),  # idx 3: awake Friend #2 (East, total 52)
            make_actor(ROOSTER, 2, 0, hp=4, asleep=1),  # idx 4: Hostile target
            make_actor(SCARECROW, 0, 2, hp=5, friendly=1),  # idx 5: stationary Scarecrow in West corridor
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_15_friendly_bfs_scarecrow_vs_2friends",
            family="redteam_ai",
            note="Friendly Frog@(2,3): West corridor through stationary Scarecrow@(0,2) (cost 30) vs East through 2 awake Friends (cost 52)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "west"}],
            suspect="ai.rs:327-336,1138 treats stationary Scarecrow as COST_AWAKE (+25); if CincoPaus.app charges +55 or impassable, Frog goes East!",
        )
    )

    # -----------------------------------------------------------------------
    # Group 3: Ghost acted_mask, fled_mask, ghost_post_shuffles & Hazards
    # (rt_ai_16 .. rt_ai_23)
    # -----------------------------------------------------------------------

    # 16. Two Foe Ghosts attacking Protect-ed Wizard on bloody tiles with mid-wave Lizard ordered between them.
    sd = find_order_seed(
        4,
        lambda o: o.index(1) < o.index(2) < o.index(3),
        start_seed=950_016,
        pre_draws=0,
    )
    st = make_state(
        seed=sd,
        wiz_pos=(2, 2),
        tiles_spec=[(1, 2, -1, 3), (3, 2, -1, 5)],  # both Ghosts stand on bloody tiles -> neighbor blood shuffle!
        wands_spec=[([45, 34, 40, 46, 43], 2, [0, 1, 1, 1, 1])],  # unrevealed Protect (45)
        animals=[
            make_actor(GHOST, 1, 2, hp=1),  # idx 1: attacks Protect-ed Wizard first
            make_actor(LIZARD, 4, 4, hp=2),  # idx 2: runs BFS BETWEEN Ghost 1 and Ghost 2
            make_actor(GHOST, 3, 2, hp=1),  # idx 3: attacks Protect-ed Wizard last
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_16_two_foe_ghosts_protect_blood_midwave",
            family="redteam_ai",
            note="Order [Ghost1, Lizard, Ghost2]: both Ghosts hit Protect-ed Wizard on bloody tiles -> ghost_post_shuffles vs Protect blood order",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "north"}],
            suspect="ai.rs:720-728 runs ALL ghost_post_shuffles at wave end BEFORE ANY Protect blood splatter (and AFTER mid-wave Lizard BFS).",
        )
    )

    # 17. Friendly Ghost bumped TWICE in the SAME Hostile wave (Foe 1 flees it next to Foe 2 -> Foe 2 acts later).
    sd = find_order_seed(4, lambda o: o.index(1) < o.index(2), start_seed=950_017)
    st = make_state(
        seed=sd,
        wiz_pos=(0, 0),
        h_walls_inner=[(2, 2, 1), (2, 3, 1)],  # force Friendly Ghost@(2,2) strictly East to (3,2)
        animals=[
            make_actor(FROG, 1, 2, hp=3),  # idx 1: bumps Friendly Ghost -> (3,2), steps into (2,2)
            make_actor(LIZARD, 3, 3, hp=2),  # idx 2: acts LATER in same Hostile wave, adj South of (3,2)!
            make_actor(GHOST, 2, 2, hp=1, friendly=1),  # idx 3: Friendly Ghost
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_17_friendly_ghost_bumped_twice_same_wave",
            family="redteam_ai",
            note="Foe Frog bumps Friendly Ghost@(2,2)->(3,2); Foe Lizard@(3,3) acts later in SAME Hostile wave -> kill vs 2nd flee",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:1045,1070 sets acted_mask on fled Ghost so Foe 2 kills it outright in same wave; verify CincoPaus.app does not flee twice!",
        )
    )

    # 18. Sleeping Foe Ghost woken in Hostile phase by awake Friend -> bumped by Friend in Friendly phase of SAME turn.
    st = make_state(
        seed=950_018,
        wiz_pos=(0, 0),
        animals=[
            make_actor(GHOST, 2, 2, hp=1, asleep=1),  # idx 1: wakes in Hostile phase from awake Friend Frog@(1,2)
            make_actor(FROG, 1, 2, hp=3, friendly=1),  # idx 2: bumps newly woken Ghost in Friendly phase (3 open flee tiles!)
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_18_sleeping_foe_ghost_wakes_bumped_same_turn",
            family="redteam_ai",
            note="Sleeping Foe Ghost@(2,2) wakes in Hostile phase from awake Friend@(1,2), then bumped by Friend in SAME turn (3 open flee tiles)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:839-841,1045 sets acted_mask on waking so Friend kills woken Ghost instead of making it flee across 3 open edges.",
        )
    )

    # 19. Wizard bumps Foe Ghost onto Golden Thorns AND steps onto Book with another Foe alive.
    st = make_state(
        seed=950_019,
        wiz_pos=(1, 2),
        h_walls_inner=[(2, 2, 1), (2, 3, 1)],  # force Ghost strictly East onto (3,2) Golden Thorns
        tiles_spec=[(3, 2, 0, 0)],
        wands_spec=[([33, 39, 0, 46, 45], 2, [1, 0, 1, 0, 1])],  # unrevealed Golden (39) + unrevealed slot 3 for Book
        items=[ItemSave(BOOK, 2, 2)],
        animals=[
            make_actor(GHOST, 2, 2, hp=1),  # idx 1: flees onto Golden Thorns@(3,2)
            make_actor(LIZARD, 4, 4, hp=2),  # idx 2: acts in step_animals after Shuffle(order)
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_19_wizard_bumps_ghost_golden_thorns_book",
            family="redteam_ai",
            note="Wizard@(1,2) bumps Ghost@(2,2) onto Golden Thorns@(3,2) and steps onto Book@(2,2) with Lizard@(4,4) alive",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="step.rs:148-161 resolves Ghost Golden Thorns + blood BEFORE Wizard move float, Shuffle(order) (n=2 vs 3), and deferred Book reveal.",
        )
    )

    # 20. Foe 1 bumps Friendly Ghost (GhostOnDeath 10) onto Thorns BEFORE Foe 2 runs BFS in same wave.
    sd = find_order_seed(4, lambda o: o.index(1) < o.index(2), start_seed=950_020)
    st = make_state(
        seed=sd,
        streak=5,
        animal_upgrades=[enc_upg(10, GHOST)] + [0] * 9,
        wiz_pos=(0, 0),
        h_walls_inner=[(2, 2, 1), (2, 3, 1)],
        tiles_spec=[(3, 2, 0, 0)],  # Thorns on Friendly Ghost's ONLY flee tile (3,2)
        animals=[
            make_actor(FROG, 1, 2, hp=3),  # idx 1: bumps Friendly Ghost onto Thorns@(3,2)
            make_actor(LIZARD, 4, 4, hp=2),  # idx 2: runs BFS AFTER Frog in same Hostile wave
            make_actor(GHOST, 2, 2, hp=1, friendly=1),  # idx 3: Friendly Ghost with GhostOnDeath (10)
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_20_friend_ghost_thorns_ghost_on_death",
            family="redteam_ai",
            note="Foe Frog bumps Friendly Ghost (GhostOnDeath 10) onto Thorns@(3,2) BEFORE Foe Lizard@(4,4) runs BFS in same wave",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:1076 resolves fleeing Ghost's Thorns + blood + GhostOnDeath spawn IMMEDIATELY (not deferred) before Lizard's BFS shuffles.",
        )
    )

    # 21. Foe Ghost attacks Scarecrow BEFORE Foe Lizard runs BFS in SAME Hostile wave (immediate vs deferred post-shuffle).
    sd = find_order_seed(4, lambda o: o.index(1) < o.index(2), start_seed=950_021)
    st = make_state(
        seed=sd,
        wiz_pos=(4, 0),
        animals=[
            make_actor(GHOST, 1, 2, hp=1),  # idx 1: attacks Scarecrow@(2,2) first
            make_actor(LIZARD, 0, 4, hp=2),  # idx 2: runs BFS AFTER Ghost in same Hostile wave
            make_actor(SCARECROW, 2, 2, hp=5, friendly=1),  # idx 3: survives (5->4 HP)
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_21_foe_ghost_attacks_scarecrow_shuffle_timing",
            family="redteam_ai",
            note="Order [Ghost, Lizard]: Foe Ghost@(1,2) attacks Scarecrow@(2,2) before Lizard@(0,4) runs BFS",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "west"}],
            suspect="ai.rs:1108 runs Ghost's post-attack ai_dirs shuffle IMMEDIATELY vs Scarecrow instead of deferring to ghost_post_shuffles like Ghost vs Wizard!",
        )
    )

    # 22. Foe Ghost open-adjacent to BOTH Wizard AND awake non-Ghost Friend (ai_dirs checks Friend BEFORE Wizard!).
    st = make_state(
        seed=950_022,
        wiz_pos=(3, 1),
        animals=[
            make_actor(GHOST, 2, 2, hp=1),  # idx 1: open-adj to Friend@(1,2) West AND Wizard@(3,2) East
            make_actor(FROG, 1, 2, hp=3, friendly=1),  # idx 2: awake non-Ghost Friend
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_22_foe_ghost_adj_wizard_and_friend_yield",
            family="redteam_ai",
            note="Foe Ghost@(2,2) open-adj to Wizard@(3,2) AND awake Friend Frog@(1,2), with ai_dirs checking West (Friend) first",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:979,1030-1042 picks Friend first in ai_dirs and YIELDS (0 dmg to Wizard!), ignoring the open-adjacent Wizard!",
        )
    )

    # 23. Wizard bumps poisoned Foe Ghost at tc=4 -> skip_mask SKIPS pre-Pass-0 Toxic tick!
    st = make_state(
        seed=950_023,
        wiz_pos=(1, 2),
        h_walls_inner=[(2, 2, 1), (2, 3, 1)],  # force Ghost East to (3,2)
        animals=[
            make_actor(GHOST, 2, 2, hp=1, poison_wand=0, toxic_counter=4),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_23_wizard_bumps_poisoned_ghost_tc4_skip_toxic",
            family="redteam_ai",
            note="Wizard@(1,2) bumps poisoned Foe Ghost@(2,2) at toxic_counter=4 -> flees to (3,2): skips Toxic tick or dies?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="step.rs:160 + ai.rs:1376 puts Wizard-fled Ghost in skip_mask, skipping pre-Pass-0 Toxic tick so Ghost survives at tc=4 (asymmetric vs ai.rs:1498!).",
        )
    )

    # -----------------------------------------------------------------------
    # Group 4: Circular Retry Queue, Entering Frog & Deferred-Hazard Bugs
    # (rt_ai_24 .. rt_ai_27)
    # -----------------------------------------------------------------------

    # 24. Entering Reinforcement Frog ordered BEFORE awake Foe standing on entrance.tile().
    sd = find_order_seed(3, lambda o: o.index(1) < o.index(2), start_seed=950_024)
    st = make_state(
        seed=sd,
        entrance=(-1, 2),
        wiz_pos=(4, 2),
        animals=[
            make_actor(FROG, -1, 2, hp=3),  # idx 1: entering Frog at entrance (-1,2), acts FIRST!
            make_actor(LIZARD, 0, 2, hp=2),  # idx 2: stands on (0,2), vacates East to (1,2) later in same turn
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_24_entering_frog_blocked_by_moving_foe",
            family="redteam_ai",
            note="Order [EnteringFrog@(-1,2), Lizard@(0,2)]: Lizard vacates entrance.tile() (0,2) later in same turn",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "north"}],
            suspect="ai.rs:806-822 returns ActResult::Done (not Trapped) when entrance.tile() is occupied, so entering Frog never retries after Lizard vacates!",
        )
    )

    # 25. Two trapped Foes [A1, A2] behind 1-HP poisoned blocker B (tc=4) ordered [B, A1, A2].
    sd = find_order_seed(4, lambda o: o.index(1) < o.index(3) < o.index(2), start_seed=950_025)
    st = make_state(
        seed=sd,
        wiz_pos=(4, 0),
        h_walls_inner=_corridor_row2_walls(open_h={(4, 2)}),
        animals=[
            make_actor(LIZARD, 2, 2, hp=1, poison_wand=0, toxic_counter=4),  # idx 1 (B): dies to DeferredHazard::Toxic
            make_actor(LIZARD, 1, 2, hp=2),  # idx 2 (A2): trapped behind B
            make_actor(SHRIMP, 0, 2, hp=1),  # idx 3 (A1): trapped behind A2
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_25_trapped_chain_behind_toxic_dying_blocker",
            family="redteam_ai",
            note="Order [B(1-HP Toxic tc=4), A1(rear), A2(mid)] in tube: B dies at wave boundary, unblocking multi-pass conga retry",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:1554-1560 flushes DeferredHazard::Toxic before retry and resets stalled=0 on actor_len drop so both A2 and A1 advance same turn.",
        )
    )

    # 26. STATIC-ANALYSIS BUG: Trapped Foe A behind 2-HP TeleportAfterAttack blocker B surviving Protect!
    sd = find_order_seed(3, lambda o: o.index(1) < o.index(2), start_seed=950_026, pre_draws=0)
    st = make_state(
        seed=sd,
        streak=5,
        animal_upgrades=[enc_upg(16, LIZARD)] + [0] * 9,
        wiz_pos=(2, 2),
        h_walls_inner=_corridor_row2_walls(open_h={(4, 2)}),
        wands_spec=[([45, 34, 40, 46, 43], 2, [0, 1, 1, 1, 1])],  # unrevealed Protect (45)
        animals=[
            make_actor(LIZARD, 1, 2, hp=2),  # idx 1 (B): hits Protect-ed Wiz, survives (2->1 HP) & teleports away!
            make_actor(SHRIMP, 0, 2, hp=1),  # idx 2 (A): trapped behind B in Wave 1
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_26_trapped_foe_behind_tp_protect_stalled_bug",
            family="redteam_ai",
            note="Order [B(2-HP TeleportAfterAttack), A(trapped)] vs Protect: B survives & teleports at flush, vacating (1,2)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="STATIC BUG ai.rs:1557: B teleports away without changing actor_len, so stalled==1==qlen exits loop and NEVER retries A into vacated (1,2)!",
        )
    )

    # 27. STATIC-ANALYSIS BUG: Two Foes overkill 1-HP Friendly Shrimp via DeferredHazard::Melee!
    sd = find_order_seed(4, lambda o: o.index(1) < o.index(2), start_seed=950_027)
    st = make_state(
        seed=sd,
        streak=5,
        animal_upgrades=[enc_upg(16, LIZARD)] + [0] * 9,
        wiz_pos=(4, 1),
        animals=[
            make_actor(FROG, 1, 2, hp=3),  # idx 1 (Foe 1): attacks 1-HP Friend Shrimp@(2,2) first
            make_actor(LIZARD, 2, 1, hp=2),  # idx 2 (Foe 2, TP after attack): adj South to Shrimp@(2,2) & East to Wiz@(3,1)
            make_actor(SHRIMP, 2, 2, hp=1, friendly=1),  # idx 3: 1-HP Friendly Shrimp
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_27_two_foes_overkill_deferred_melee_1hp_friend",
            family="redteam_ai",
            note="Order [Foe1, Foe2(TP)] around 1-HP Friend@(2,2) + Wiz@(3,1): Foe2 checks South(Friend) before East(Wiz)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "west"}],
            suspect="STATIC BUG ai.rs:1110 & 729: deferred Melee leaves 1-HP Friend alive during Wave 1 so Foe 2 overkills dead Friend (0 Wiz dmg & skips teleport)!",
        )
    )

    # -----------------------------------------------------------------------
    # Group 5: Multi-Target Melee Priority & splatter_blood Overflow
    # (rt_ai_28 .. rt_ai_30)
    # -----------------------------------------------------------------------

    # 28. Multi-target melee priority: Left arena = Foe adj to Wizard + Friend (Friend-first ai_dirs);
    #     Right arena = Friend adj to awake Foe Ghost + sleeping Foe Ghost + sleeping Foe Shrimp.
    # Seed 950_031: Left Lizard attacks Friend@(0,1) instead of Wizard@(1,0) (Wiz hp=5), AND Right Friend bumps awake Ghost@(4,2).
    st = make_state(
        seed=950_031,
        wiz_pos=(0, 0),
        v_walls_inner=[(2, y, 1) for y in range(5)],  # solid vertical divider separating two independent arenas
        animals=[
            make_actor(LIZARD, 1, 1, hp=2),  # idx 1 (Left Foe): adj North to Wiz@(1,0) & West to Friend@(0,1)
            make_actor(FROG, 0, 1, hp=3, asleep=1, friendly=1),  # idx 2 (Left Friend)
            make_actor(FROG, 3, 2, hp=3, friendly=1),  # idx 3 (Right Friend): adj to 3 Foes!
            make_actor(GHOST, 4, 2, hp=1),  # idx 4 (East): awake Foe Ghost
            make_actor(GHOST, 3, 1, hp=1, asleep=1),  # idx 5 (North): sleeping Foe Ghost
            make_actor(SHRIMP, 3, 3, hp=1, asleep=1),  # idx 6 (South): sleeping Foe Shrimp
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_28_melee_priority_foe_and_friend_targets",
            family="redteam_ai",
            note="Left: Foe adj to Wiz+Friend (Friend-first ai_dirs); Right: Friend adj to awake Ghost + sleeping Ghost + Shrimp",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:979-983 treats Wizard==Friend for Foes and awakeGhost==sleepGhost==Shrimp for Friends purely via ai_dirs order.",
        )
    )

    # 29. splatter_blood inside 2-tile purple-Lock cell where ALL open-reachable tiles are already bloody.
    st = make_state(
        seed=950_029,
        zone=3,
        wiz_pos=(0, 2),
        treasure_pos=(4, 4),
        h_walls_inner=[(2, 2, 2), (2, 4, 2), (4, 4, 2)],
        v_walls_inner=[(2, 2, 2), (3, 2, 2), (2, 3, 2), (3, 3, 2), (4, 4, 2)],
        tiles_spec=[(2, 2, -1, 2), (2, 3, -1, 5)],  # both tiles inside Lock cell are already bloody!
        wands_spec=[([0, 40, 34, 46, 45], 2, [1, 1, 1, 1, 1])],  # Attack + Penetration
        items=[ItemSave(CHEST, 4, 4)],
        animals=[make_actor(SHRIMP, 2, 2, hp=1, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_29_splatter_blood_lock_cell_overflow",
            family="redteam_ai",
            note="Penetration+Attack kills Shrimp@(2,2) inside 2-tile Lock cell {(2,2),(2,3)} where both tiles are already bloody",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="ai.rs:42-52 open-BFS stops at purple Locks -> best_d==u8::MAX overwrites (2,2) (1 RNG draw, no Lock spill).",
        )
    )

    # 30. splatter_blood at open-BFS ring d=2 with clean tile at Manhattan d=1 across a Wall (col-major pool check).
    # Seed 950_046 separates 4 distinct d=2 tiles: col_shuffle=(1,1), row_shuffle=(3,1), col_next_idx=(2,4), row_next_idx=(4,2).
    st = make_state(
        seed=950_046,
        wiz_pos=(0, 2),
        h_walls_inner=[(2, 2, 1)],  # Wall between (2,1) and (2,2): (2,1) is clean at Manhattan d=1 but open-BFS d=3!
        tiles_spec=[
            (2, 2, -1, 1),  # center bloody
            (1, 2, -1, 2),  # d=1 West bloody
            (3, 2, -1, 3),  # d=1 East bloody
            (2, 3, -1, 4),  # d=1 South bloody
        ],
        wands_spec=[([0, 34, 40, 46, 45], 2, [1, 1, 1, 1, 1])],
        animals=[make_actor(SHRIMP, 2, 2, hp=1, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_ai_30_splatter_blood_ring_d2_col_major",
            family="redteam_ai",
            note="Attack kills Shrimp@(2,2) with center + all d=1 bloody, clean (2,1) behind Wall (BFS d=3), and 7 clean BFS d=2 tiles",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="ai.rs:42-67 uses open-BFS (skipping Manhattan-1 across Wall) and shuffles ring d=2 in col-major (x,y) order.",
        )
    )

    return cases
