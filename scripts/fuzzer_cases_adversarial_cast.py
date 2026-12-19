"""30 Ruthless Red-Team Adversarial Scenarios for Beam, Cast & Effect Ordering (Cinco Paus v1.10 / 1.91).

Targets untested branches, missing mask updates, pre-traced vs live beam assumptions,
Phase-0 self-mutation, deferred lethal `Polymorph` corpses, `Build`/`Demolition` entry edges,
mid-cast `Duplicate` spawns, lethal `Wizard` self-damage vs `EarthHeal`, `Energy`/`LeftRoot`
last-charge ordering, `Instant` `animal_can_act` edge cases, and Phase-3 multi-kill cleanup
in `crates/cinco-core/src/{beam.rs,step.rs,ai.rs}`.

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
    make_actor,
    make_state,
)

# Canonical Animal species IDs (`types.rs`).
SHRIMP, GHOST, LIZARD, FROG, ROOSTER, SCARECROW = 0, 1, 2, 3, 4, 5

# Canonical Item IDs (`types.rs`).
KEY, GEM, POTION, BOOK, CHEST = 0, 1, 2, 3, 4

# Canonical Artifact IDs (`types.rs`).
ART_SCARECROW = 5

# Canonical Effect IDs (`effect.rs`).
(
    EFF_ATTACK,
    EFF_FIRE,
    EFF_DEBRIS,
    EFF_EXPLOSION,
    EFF_PASSWORD,
    EFF_SHRIMP_COCKTAIL,
    EFF_MASK,
    EFF_LIZARD_DEATH,
    EFF_FROG_DEATH,
    EFF_ROOSTER_DEATH,
    EFF_FINISH_OFF,
    EFF_GOLIATH,
    EFF_ODD_AND_EVEN,
    EFF_EXACT_TARGET,
    EFF_BLOOD,
    EFF_NEW_SHRIMP,
    EFF_EARTH_HEAL,
    EFF_STRONG_RIGHT_ARM,
    EFF_ENERGY,
    EFF_LEFT_ROOT,
    EFF_TELEPORT,
    EFF_TELEPORT_OTHER,
    EFF_SLEEP,
    EFF_POLYMORPH,
    EFF_DUPLICATE,
    EFF_DRAIN,
    EFF_TOXIC,
    EFF_TIME_WARP,
    EFF_THE_MIRROR,
    EFF_ADDITIONAL,
    EFF_BUILD,
    EFF_DEMOLITION,
    EFF_THE_EXIT,
    EFF_THORNS,
    EFF_SAVINGS,
    EFF_COLLECTION,
    EFF_LOST_TREASURE,
    EFF_HIDDEN_TREASURE,
    EFF_THE_PILLAR,
    EFF_GOLDEN,
    EFF_PENETRATION,
    EFF_WRAP,
    EFF_REFLECTION,
    EFF_SHORT_BEAM,
    EFF_INSTANT,
    EFF_PROTECT,
    EFF_IDENTIFY,
    EFF_FORGET,
    EFF_EXPENSIVE_KILL,
    EFF_THE_EARTHQUAKE,
) = range(50)

# Safe inert filler effects when unused by a scenario.
_INERT_FILLERS = (EFF_SAVINGS, EFF_EXPENSIVE_KILL, EFF_BLOOD, EFF_MASK, EFF_LIZARD_DEATH)


def _enc_upg(kind: int, species: int) -> int:
    """Encode `(AnimalUpgrade kind 0..=19, Animal species 0..=4)` into Section-6 raw ID."""
    return kind * 5 + species


def _wand_spec(
    slots: list[tuple[int, int]],
    *,
    charges: int = 1,
    fillers: tuple[int, ...] = _INERT_FILLERS,
) -> tuple[list[int], int, list[int]]:
    """Pad `(effect_id, revealed)` pairs to 5 distinct slots using safe revealed inert fillers."""
    effs = [e for e, _ in slots]
    revs = [r for _, r in slots]
    used = set(effs)
    for f in fillers:
        if len(effs) == 5:
            break
        if f not in used:
            effs.append(f)
            revs.append(1)
            used.add(f)
    assert len(effs) == 5, f"Could not pad wand slots {slots!r}"
    return (effs, charges, revs)


def _walls(edges: list[tuple[int, int, str, int]]) -> tuple[list[tuple[int, int, int]], list[tuple[int, int, int]]]:
    """Convert `(x, y, side, wall_kind)` tile-edge specs into `(h_walls_inner, v_walls_inner)`."""
    h_walls: list[tuple[int, int, int]] = []
    v_walls: list[tuple[int, int, int]] = []
    for x, y, side, val in edges:
        if side == "west":
            v_walls.append((x, y, val))
        elif side == "east":
            v_walls.append((x + 1, y, val))
        elif side == "north":
            h_walls.append((x, y, val))
        elif side == "south":
            h_walls.append((x, y + 1, val))
        else:
            raise ValueError(f"Unknown edge side: {side!r}")
    return h_walls, v_walls


def _self_crossing_walls() -> tuple[list[tuple[int, int, int]], list[tuple[int, int, int]]]:
    """Walls creating a self-intersecting Reflection loop from (0,2) East crossing (2,2) twice.

    Path: (1,2) -> (2,2)[E] -> (3,2) -> (4,2)[N] -> (4,1) -> (4,0)[W] -> (3,0) -> (2,0)[S]
          -> (2,1) -> (2,2)[S] -> (2,3) -> (2,4)[stop].
    """
    return _walls([
        (4, 2, "south", 1),
        (2, 0, "west", 1),
    ])


def build_cases() -> list[FuzzCase]:
    """Return 30 surgical red-team differential cases targeting cast/beam/effect-ordering bugs."""
    cases: list[FuzzCase] = []

    # =========================================================================
    # Group 1: Self-Intersecting Reflection & Live-vs-Pretraced Beam Geometry
    # =========================================================================

    # 1. Self-intersecting Reflection + OddAndEven hitting a SOLO Frog twice on (2,2).
    hw, vw = _self_crossing_walls()
    st = make_state(
        seed=930_001,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_REFLECTION, 1), (EFF_ODD_AND_EVEN, 0)])],
        animals=[make_actor(FROG, 2, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_01_refl_cross_odd_and_even",
            family="redteam_cast",
            note="Self-intersecting Reflection + OddAndEven crossing (2,2) twice with solo Frog@(2,2)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:1204-1212 increments odd_even_seen per beam step without deduplicating actors, killing a solo Frog on a crossing tile.",
        )
    )

    # 2. Self-intersecting Reflection + [Attack, Fire] where pass 1 kills Shrimp@(2,2).
    hw, vw = _self_crossing_walls()
    st = make_state(
        seed=930_002,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_REFLECTION, 1), (EFF_ATTACK, 1), (EFF_FIRE, 0)])],
        animals=[
            make_actor(SHRIMP, 2, 2, hp=1, asleep=1),
            make_actor(ROOSTER, 3, 2, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_02_refl_cross_attack_fire_killed",
            family="redteam_cast",
            note="Self-intersecting Reflection + [Attack, Fire]: pass 1 kills Shrimp@(2,2), pass 2 crosses (2,2) perpendicularly beside Rooster@(3,2)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:1393-1396 keeps killed_mask set across pass 2 so Fire stays blocked on (2,2); checks whether live engine blocks or fires on pass 2.",
        )
    )

    # 3. [Reflection, Demolition, Attack]: pass-1 Demolition breaks wall that OPENS pass-2 corner!
    hw, vw = _walls([
        (2, 2, "east", 1),   # v(3,2): broken on step 1 when beam reflects North from (2,2)
        (2, 2, "south", 1),
        (2, 0, "west", 1),
        (3, 0, "east", 1),
        (3, 2, "south", 1),
        (3, 2, "east", 1),
    ])
    st = make_state(
        seed=930_003,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_REFLECTION, 1), (EFF_DEMOLITION, 0), (EFF_ATTACK, 1)])],
        animals=[make_actor(FROG, 2, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_03_refl_demolition_opens_corner",
            family="redteam_cast",
            note="[Reflection, Demolition, Attack]: pass-1 Demolition breaks v(3,2), opening West exit at (3,2) when beam returns South",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:685 pre-traces beam::trace BEFORE Phase-2b Demolition mutates walls; live beam walk would reflect West from (3,2) and hit Frog@(2,2) twice.",
        )
    )

    # 4. [Reflection, Energy, Additional, TheExit] striking North outer wall TWICE (x=1, then x=3 == entrance).
    hw, vw = _walls([
        (1, 0, "west", 1),
        (2, 0, "east", 1),
        (2, 1, "south", 1),
        (2, 1, "west", 1),
        (3, 1, "east", 1),
        (3, 1, "south", 1),
        (3, 0, "east", 1),
    ])
    st = make_state(
        seed=930_004,
        wiz_pos=(1, 2),
        entrance=(3, -1),
        exit_door=(5, 0),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[
            _wand_spec([(EFF_REFLECTION, 1), (EFF_ENERGY, 0), (EFF_ADDITIONAL, 0), (EFF_THE_EXIT, 0)]),
            _wand_spec([(EFF_ATTACK, 1)], charges=0),
            _wand_spec([(EFF_FIRE, 1)], charges=0),
            _wand_spec([(EFF_DEBRIS, 1)], charges=0),
            _wand_spec([(EFF_SLEEP, 1)], charges=0),
        ],
        animals=[make_actor(ROOSTER, 4, 4, hp=4, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_04_refl_energy_the_exit_two_north",
            family="redteam_cast",
            note="[Reflection, Energy, Additional, TheExit] hitting North wall at x=1 then x=3 (entrance=(3,-1))",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "north"}],
            suspect="beam.rs:138-144 overwrites single north_hit_col & last_outer (only Wand 3 recharges, Additional 1x, TheExit fails on entrance) instead of first/both live hits.",
        )
    )

    # 5. [Wrap, Penetration, Demolition] wrapping around to a wall immediately before Wizard.
    hw, vw = _walls([(2, 2, "west", 1)])
    st = make_state(
        seed=930_005,
        wiz_pos=(2, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_WRAP, 0), (EFF_PENETRATION, 0), (EFF_DEMOLITION, 0)])],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_05_wrap_pen_demolish_into_wizard",
            family="redteam_cast",
            note="[Wrap, Penetration, Demolition] east from (2,2) wraps to (1,2) facing Wall v(2,2) directly in front of Wizard",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="beam.rs:361-371 suppresses used_penetration (rev=0) while setting STEP_STOPPED so Demolition breaks v(2,2); untested Penetration-into-Wizard heuristic.",
        )
    )

    # 6. [TimeWarp, ShortBeam, Demolition, LostTreasure] on Frog@(1,2) before wall v(3,2).
    hw, vw = _walls([(2, 2, "east", 1)])
    st = make_state(
        seed=930_006,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_TIME_WARP, 0), (EFF_SHORT_BEAM, 0), (EFF_DEMOLITION, 0), (EFF_LOST_TREASURE, 0)])],
        animals=[make_actor(FROG, 1, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_06_timewarp_shortbeam_lost_demolish",
            family="redteam_cast",
            note="[TimeWarp, ShortBeam, Demolition, LostTreasure] with Frog@(1,2) and Wall v(3,2)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:685 & 712 snapshot animal_mask for ShortBeam and initial_beam_had_animals for LostTreasure before TimeWarp removes Frog@(1,2).",
        )
    )

    # =========================================================================
    # Group 2: Phase 0 Identify / Forget Self-Mutation & Pre-Beam Additional
    # =========================================================================

    # 7. Phase-0 Forget overwriting Penetration (slot 3) on the SAME wand before beam::trace.
    hw, vw = _walls([(1, 3, "east", 1)])
    st = make_state(
        seed=930_007,
        wiz_pos=(0, 3),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[
            (
                [EFF_FORGET, EFF_ATTACK, EFF_SAVINGS, EFF_PENETRATION, EFF_EXPENSIVE_KILL],
                1,
                [1, 1, 1, 1, 1],
            )
        ],
        animals=[make_actor(FROG, 3, 3, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_07_forget_mutates_penetration",
            family="redteam_cast",
            note="Wizard@(0,3) casts Wand 0 with [Forget(0), Attack(1), ..., Penetration(3,rev=1)] at Wall v(2,3) + Frog@(3,3)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:652-685 mutates slot 3 via Phase-0 Forget BEFORE Phase-1 beam::trace, blocking beam at v(2,3) instead of piercing with pre-cast Penetration.",
        )
    )

    # 8. Phase-0 self-forgetting Forget at (0,0) followed by Additional (29) in slot 1.
    st = make_state(
        seed=930_008,
        wiz_pos=(0, 0),
        wands_spec=[
            (
                [EFF_FORGET, EFF_ADDITIONAL, EFF_SAVINGS, EFF_MASK, EFF_EXPENSIVE_KILL],
                1,
                [1, 0, 1, 1, 1],
            )
        ],
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_08_forget_self_slot_additional",
            family="redteam_cast",
            note="Wizard@(0,0) casts Wand 0 with [Forget(0,rev=1), Additional(1,rev=0), ...] and Frog@(4,4)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:660-663 skips setting *pre_flag = true when Forget forgets its own slot (wx==wi && wy==slot_idx), suppressing trailing Additional (29).",
        )
    )

    # 9. [Identify(0), Additional(1), Attack(2)] on solo 1-HP Shrimp on the beam.
    st = make_state(
        seed=930_009,
        wiz_pos=(0, 4),
        wands_spec=[
            (
                [EFF_IDENTIFY, EFF_ADDITIONAL, EFF_ATTACK, EFF_SAVINGS, EFF_EXPENSIVE_KILL],
                1,
                [0, 0, 0, 1, 0],
            )
        ],
        animals=[make_actor(SHRIMP, 2, 4, hp=1, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_09_identify_additional_before_attack",
            family="redteam_cast",
            note="Wizard@(0,4) casts Wand 0 with [Identify(0), Additional(1), Attack(2), ..., ExpensiveKill(4,rev=0)] at solo Shrimp@(2,4)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:740-744 runs Identify's trailing Additional pre-beam (exclude_tile=None), killing Shrimp@(2,4) before Phase-2b Attack can trigger/reveal.",
        )
    )

    # =========================================================================
    # Group 3: Lethal Polymorph (hp=0, missing killed_mask!) vs Later Slots
    # =========================================================================

    # 10. [Polymorph, Teleport] on wounded Rooster (1/4 HP) at end=(4,2).
    st = make_state(
        seed=930_010,
        wiz_pos=(0, 2),
        wands_spec=[_wand_spec([(EFF_POLYMORPH, 1), (EFF_TELEPORT, 0)])],
        animals=[make_actor(ROOSTER, 4, 2, hp=1, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_10_poly_lethal_then_teleport",
            family="redteam_cast",
            note="[Polymorph, Teleport] on wounded Rooster(1/4 HP) at end=(4,2): 100% lethal Polymorph before Teleport",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="HIGH SUSPECT: step.rs:1597-1602 does NOT set ctx.killed_mask on lethal Polymorph and non_wizard_at checks hp>0, letting Teleport land ON the dying corpse!",
        )
    )

    # 11. [Polymorph, NewShrimp] on wounded Rooster (1/4 HP) at end=(4,2).
    st = make_state(
        seed=930_011,
        wiz_pos=(0, 2),
        wands_spec=[_wand_spec([(EFF_POLYMORPH, 1), (EFF_NEW_SHRIMP, 0)])],
        animals=[make_actor(ROOSTER, 4, 2, hp=1, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_11_poly_lethal_then_newshrimp",
            family="redteam_cast",
            note="[Polymorph, NewShrimp] on wounded Rooster(1/4 HP) at end=(4,2): 100% lethal Polymorph before NewShrimp",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="HIGH SUSPECT: step.rs:1597-1602 omits ctx.killed_mask, so step.rs:869-871 lets NewShrimp spawn ON TOP of the hp=0 lethally polymorphed corpse!",
        )
    )

    # 12. [Polymorph, Fire] on wounded Rooster (1/4 HP) at (2,2) adjacent to Frog@(2,1).
    hw, vw = _walls([(2, 2, "east", 1)])
    st = make_state(
        seed=930_012,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_POLYMORPH, 1), (EFF_FIRE, 0)])],
        animals=[
            make_actor(ROOSTER, 2, 2, hp=1, asleep=1),
            make_actor(FROG, 2, 1, hp=3, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_12_poly_lethal_then_fire",
            family="redteam_cast",
            note="[Polymorph, Fire] on wounded Rooster(1/4 HP) at (2,2) open-adjacent to Frog@(2,1)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="HIGH SUSPECT: step.rs:1597-1602 omits ctx.killed_mask, letting Fire (step.rs:1393) treat lethally polymorphed (2,2) as empty and burn Frog@(2,1)!",
        )
    )

    # 13. [Polymorph, Duplicate, TheMirror, Attack, Explosion] on wounded Rooster (1/4 HP) at end=(2,2).
    hw, vw = _walls([(2, 2, "east", 1)])
    st = make_state(
        seed=930_013,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[
            (
                [EFF_POLYMORPH, EFF_DUPLICATE, EFF_THE_MIRROR, EFF_ATTACK, EFF_EXPLOSION],
                1,
                [1, 0, 0, 0, 0],
            )
        ],
        animals=[
            make_actor(ROOSTER, 2, 2, hp=1, asleep=1),
            make_actor(SHRIMP, 4, 0, hp=1, asleep=1),
            make_actor(GHOST, 4, 1, hp=1, asleep=1),
            make_actor(LIZARD, 4, 3, hp=2, asleep=1),
            make_actor(FROG, 4, 4, hp=3, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_13_poly_lethal_dup_mirror_atk_expl",
            family="redteam_cast",
            note="[Polymorph, Duplicate, TheMirror, Attack, Explosion] on wounded Rooster(1/4 HP) at end=(2,2) with all 4 target species present",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:615 non_wizard_at requires hp>0, skipping Duplicate/TheMirror/Attack/Explosion on lethal-Polymorph corpse; tests if any live effect hits hp==0.",
        )
    )

    # =========================================================================
    # Group 4: Build (30) + Downstream Geometry Interactions
    # =========================================================================

    # 14. [Build, Demolition, Additional] on OPEN board where Build SUCCEEDS!
    st = make_state(
        seed=930_014,
        wiz_pos=(1, 2),
        wands_spec=[_wand_spec([(EFF_BUILD, 0), (EFF_DEMOLITION, 0), (EFF_ADDITIONAL, 0)])],
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_14_build_succeeds_then_demolition",
            family="redteam_cast",
            note="[Build, Demolition, Additional] on open board: Build places v(2,2) in front of Wizard — does Demolition immediately break it?",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="HIGH SUSPECT: step.rs:765-781 checks Debris & ThePillar on Build's newly placed entry wall, but COMPLETELY OMITS Effect::Demolition!",
        )
    )

    # 15. [HiddenTreasure(0), Debris(1), Fire(2), Savings(3), Build(4)] — reversed slot order vs Phase 2a!
    hw, vw = _walls([
        (1, 2, "north", 1),
        (1, 2, "south", 1),
    ])
    st = make_state(
        seed=930_015,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[
            (
                [EFF_HIDDEN_TREASURE, EFF_DEBRIS, EFF_FIRE, EFF_SAVINGS, EFF_BUILD],
                1,
                [0, 0, 0, 1, 0],
            )
        ],
        animals=[
            make_actor(FROG, 1, 2, hp=3, asleep=1),
            make_actor(LIZARD, 2, 1, hp=2, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_15_hidden_debris_before_build",
            family="redteam_cast",
            note="[HiddenTreasure(0), Debris(1), Fire(2), Savings(3), Build(4)] on 2-walled tiles[0]=(1,2) holding Frog",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:748-787 runs Phase-2a Build ahead of slot 0..1 so HiddenTreasure sees 3 walls and entry-edge Debris hits Frog@(1,2) even when Build is slot 4.",
        )
    )

    # =========================================================================
    # Group 5: Duplicate (24) Mid-Cast Creation Colliding with Later Slots & Hazards
    # =========================================================================

    # 16. Duplicate cloning 1-HP Shrimp onto Golden Thorns tile (2,1).
    hw, vw = _walls([(2, 2, "south", 1)])
    st = make_state(
        seed=930_016,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        tiles_spec=[(2, 1, 1, 0)],  # Thorns placed by Wand 1 (carrying Golden rev=0)
        wands_spec=[
            _wand_spec([(EFF_DUPLICATE, 1)]),
            _wand_spec([(EFF_THORNS, 1), (EFF_GOLDEN, 0)], charges=1),
        ],
        animals=[make_actor(SHRIMP, 2, 2, hp=1, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_16_dup_onto_thorns",
            family="redteam_cast",
            note="Duplicate cloning Shrimp@(2,2) onto Golden Thorns@(2,1) (h(2,3)=1 forces clone North)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="HIGH SUSPECT: step.rs:1662-1668 pushes the Duplicate clone onto (2,1) WITHOUT calling apply_animal_thorns (unlike TeleportOther at step.rs:1572)!",
        )
    )

    # 17. [Reflection, Duplicate] cloning a Gem onto Wizard's own standing tile (1,2)!
    hw, vw = _walls([
        (2, 2, "east", 1),
        (2, 2, "south", 1),
        (2, 1, "north", 1),
        (2, 1, "east", 1),
        (1, 1, "north", 1),
        (1, 1, "west", 1),
    ])
    st = make_state(
        seed=930_017,
        wiz_pos=(1, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_REFLECTION, 1), (EFF_DUPLICATE, 1)])],
        items=[ItemSave(GEM, 1, 1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_17_dup_item_onto_wizard",
            family="redteam_cast",
            note="[Reflection, Duplicate] reaches Gem@(1,1) going West with North walled — only perpendicular neighbor is wiz_pos=(1,2)!",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="HIGH SUSPECT: step.rs:1678-1698 neither excludes wiz_pos nor collects the duplicated Item, leaving a Gem uncollected under the Wizard's feet!",
        )
    )

    # 18. [Duplicate, TheEarthquake, Explosion] on Frog@(2,2) (end tile!).
    hw, vw = _walls([
        (2, 2, "east", 1),
        (2, 2, "south", 1),
    ])
    st = make_state(
        seed=930_018,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_DUPLICATE, 1), (EFF_THE_EARTHQUAKE, 0), (EFF_EXPLOSION, 0)])],
        animals=[
            make_actor(FROG, 2, 2, hp=3, asleep=1),
            make_actor(FROG, 4, 4, hp=3, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_18_dup_then_earthquake_explosion",
            family="redteam_cast",
            note="[Duplicate, TheEarthquake, Explosion] on Frog@(2,2)=end (clones North to (2,1)): do Earthquake & Explosion hit the brand-new clone?",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:1665 inserts Duplicate clone live in Phase 2b so both Phase-2b TheEarthquake and Phase-2c Explosion damage clone@(2,1) (3->2->1 HP).",
        )
    )

    # 19. [Duplicate, TheMirror, Additional] on SOLO Frog@(2,2).
    hw, vw = _walls([(2, 2, "south", 1)])
    st = make_state(
        seed=930_019,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_DUPLICATE, 1), (EFF_THE_MIRROR, 0), (EFF_ADDITIONAL, 0)])],
        animals=[make_actor(FROG, 2, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_19_dup_then_mirror_additional",
            family="redteam_cast",
            note="[Duplicate, TheMirror, Additional] on SOLO Frog@(2,2) (clones North to (2,1)): does TheMirror immediately kill the fresh clone?",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:1741-1759 lets TheMirror immediately target & kill the freshly duplicated Frog@(2,1) on the same tile step (depriving Additional of a target).",
        )
    )

    # 20. [Reflection, Duplicate, Mask, Collection] cloning Foe Ghost + Gem onto later beam tile (1,1).
    hw, vw = _walls([
        (1, 2, "south", 1),
        (2, 2, "east", 1),
        (2, 2, "south", 1),
        (2, 1, "north", 1),
        (2, 1, "east", 1),
        (1, 1, "west", 1),
    ])
    st = make_state(
        seed=930_020,
        wiz_pos=(0, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_REFLECTION, 1), (EFF_DUPLICATE, 1), (EFF_MASK, 0), (EFF_COLLECTION, 0)])],
        animals=[make_actor(GHOST, 1, 2, hp=1, asleep=1)],
        items=[ItemSave(GEM, 1, 2)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_20_dup_refl_mask_collection",
            family="redteam_cast",
            note="[Reflection, Duplicate, Mask, Collection] clones Foe Ghost + Gem from (1,2) onto later reflected beam tile (1,1)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="HIGH SUSPECT: step.rs:1172 checks (ctx.skip_mask & (1<<idx)) == 0 in Effect::Mask, refusing to convert the freshly duplicated Foe Ghost at (1,1)!",
        )
    )

    # =========================================================================
    # Group 6: Lethal Wizard Self-Damage + EarthHeal / Teleport / NewShrimp+Additional
    # =========================================================================

    # 21. Wizard at 1 HP casting South [Teleport, EarthHeal] landing on Thorns@(2,4).
    st = make_state(
        seed=930_021,
        wiz_pos=(2, 1),
        wiz_hp=1,
        tiles_spec=[(2, 4, 1, 0)],
        wands_spec=[_wand_spec([(EFF_TELEPORT, 1), (EFF_EARTH_HEAL, 0)])],
        animals=[make_actor(FROG, 0, 0, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_21_tp_thorns_hp1_then_earthheal",
            family="redteam_cast",
            note="Wizard(1 HP) casts South [Teleport, EarthHeal] landing on Thorns@(2,4): does EarthHeal save Wizard from lethal Thorns?",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "south"}],
            suspect="HIGH SUSPECT: apply_wizard_thorns (step.rs:304) sets Outcome::Lost immediately, then EarthHeal (step.rs:892) heals hp 0->1 leaving hp==1 with Outcome::Lost!",
        )
    )

    # 22. Wizard at 5 HP casting South [EarthHeal, Teleport] landing on Thorns@(2,4).
    st = make_state(
        seed=930_022,
        wiz_pos=(2, 1),
        wiz_hp=5,
        tiles_spec=[(2, 4, 1, 0)],
        wands_spec=[_wand_spec([(EFF_EARTH_HEAL, 0), (EFF_TELEPORT, 1)])],
        animals=[make_actor(FROG, 0, 0, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_22_earthheal_before_tp_thorns_hp5",
            family="redteam_cast",
            note="Wizard(5 HP) casts South [EarthHeal(0,rev=0), Teleport(1)] onto Thorns@(2,4): slot order vs separate outer-wall phase",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "south"}],
            suspect="step.rs:860-923 runs EarthHeal before Teleport in Phase-2c slot order (hp==5 -> rev=0, ends at 4 HP); if outer-wall runs after Teleport, ends at 5 HP (rev=1).",
        )
    )

    # 23. [NewShrimp, Additional] on an empty board (0 animals).
    st = make_state(
        seed=930_023,
        wiz_pos=(0, 2),
        wands_spec=[_wand_spec([(EFF_NEW_SHRIMP, 1), (EFF_ADDITIONAL, 0)])],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_23_newshrimp_then_additional_empty",
            family="redteam_cast",
            note="[NewShrimp, Additional] on empty board: does Additional immediately kill the Shrimp just spawned at end=(4,2)?",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:875 & 916 runs Phase-2c Additional with exclude_tile=None right after NewShrimp, immediately killing its own newborn Shrimp on end=(4,2).",
        )
    )

    # =========================================================================
    # Group 7: Energy (18) + LeftRoot (19) on Last Active Charge
    # =========================================================================

    # 24. [Reflection, Energy, LeftRoot] on last active charge, hitting West BEFORE North (x=0).
    hw, vw = _walls([
        (0, 2, "south", 1),
        (1, 0, "east", 1),
        (1, 0, "south", 1),
    ])
    st = make_state(
        seed=930_024,
        wiz_pos=(2, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[
            _wand_spec([(EFF_REFLECTION, 1), (EFF_ENERGY, 0), (EFF_LEFT_ROOT, 0)], charges=1),
            _wand_spec([(EFF_ATTACK, 1)], charges=0),
            _wand_spec([(EFF_FIRE, 1)], charges=0),
            _wand_spec([(EFF_DEBRIS, 1)], charges=0),
            _wand_spec([(EFF_SLEEP, 1)], charges=0),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_24_refl_energy_before_leftroot_west_first",
            family="redteam_cast",
            note="[Reflection, Energy(1), LeftRoot(2)] on last active charge hitting West@(0,2) BEFORE North@(0,0) (recharges Wand 0)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "west"}],
            suspect="step.rs:906-914 runs Energy before LeftRoot in Phase-2c slot order (recharging Wand 0 -> roots Wizard); live beam-walk hits West first when charges==0.",
        )
    )

    # 25. [Reflection, LeftRoot, Energy] on last active charge, hitting North (x=2) BEFORE West.
    hw, vw = _walls([
        (2, 0, "east", 1),
        (0, 0, "south", 1),
    ])
    st = make_state(
        seed=930_025,
        wiz_pos=(2, 2),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[
            _wand_spec([(EFF_REFLECTION, 1), (EFF_LEFT_ROOT, 0), (EFF_ENERGY, 0)], charges=1),
            _wand_spec([(EFF_ATTACK, 1)], charges=0),
            _wand_spec([(EFF_FIRE, 1)], charges=0),
            _wand_spec([(EFF_DEBRIS, 1)], charges=0),
            _wand_spec([(EFF_SLEEP, 1)], charges=0),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_25_refl_leftroot_before_energy_north_first",
            family="redteam_cast",
            note="[Reflection, LeftRoot(1), Energy(2)] on last active charge hitting North@(2,0) BEFORE West@(0,0)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "north"}],
            suspect="step.rs:906-914 runs LeftRoot before Energy in Phase-2c slot order (refusing root, rev=0); live beam-walk hits North first, recharging Wand 2 so LeftRoot roots.",
        )
    )

    # =========================================================================
    # Group 8: Instant (44) animal_can_act Edge Cases
    # =========================================================================

    # 26. Instant (44) with ONLY an awake Foe completely boxed inside 4 Walls (0 open edges).
    hw, vw = _walls([
        (4, 4, "north", 1),
        (4, 4, "west", 1),
    ])
    st = make_state(
        seed=930_026,
        wiz_pos=(0, 0),
        h_walls_inner=hw,
        v_walls_inner=vw,
        wands_spec=[_wand_spec([(EFF_INSTANT, 0)])],
        animals=[make_actor(FROG, 4, 4, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_26_instant_boxed_foe",
            family="redteam_cast",
            note="Instant(44,rev=0) with ONLY an awake Foe boxed inside 4 Walls at (4,4) (0 open edges)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:1375-1377 returns false when an awake Foe has 0 open edges (Instant stays rev=0 and action_counter ticks); verify if live engine skips it.",
        )
    )

    # 27. Instant (44) with ONLY an entering Reinforcement Frog blocked by Wizard on entrance.tile().
    st = make_state(
        seed=930_027,
        wiz_pos=(0, 0),
        entrance=(-1, 0),
        wands_spec=[_wand_spec([(EFF_INSTANT, 0)])],
        animals=[make_actor(FROG, -1, 0, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_27_instant_blocked_entering_frog",
            family="redteam_cast",
            note="Instant(44,rev=0) with ONLY an entering Frog@(-1,0) blocked by Wizard standing on entrance.tile()=(0,0)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:1347 unconditionally returns true for a.entering even when entrance.tile() is occupied by Wizard (Frog cannot enter in ai.rs:808).",
        )
    )

    # 28. Instant (44) with ONLY a sleeping Foe + sleeping Friend open-adjacent to each other.
    st = make_state(
        seed=930_028,
        wiz_pos=(0, 0),
        wands_spec=[_wand_spec([(EFF_INSTANT, 0)])],
        animals=[
            make_actor(FROG, 4, 4, hp=3, asleep=1, friendly=0),
            make_actor(FROG, 4, 3, hp=3, asleep=1, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_28_instant_sleeping_foe_and_friend",
            family="redteam_cast",
            note="Instant(44,rev=0) with ONLY sleeping Foe@(4,4) + sleeping Friend@(4,3) open-adjacent to each other",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:1350-1365 returns false when neither sleeping actor can wake; verifies live Instant matches sleeping non-wakeup rules.",
        )
    )

    # 29. [Teleport, Instant] landing on Book@(4,2) with awake Foe + poisoned Wizard (toxic_counter=8).
    st = make_state(
        seed=930_029,
        wiz_pos=(0, 2),
        wiz_hp=5,
        wiz_poison_wand=50,
        wiz_toxic_counter=8,
        wands_spec=[
            (
                [EFF_TELEPORT, EFF_INSTANT, EFF_SAVINGS, EFF_EXPENSIVE_KILL, EFF_BLOOD],
                1,
                [1, 0, 0, 0, 0],
            ),
            _wand_spec([(EFF_ATTACK, 1)]),
            _wand_spec([(EFF_FIRE, 1)]),
            _wand_spec([(EFF_DEBRIS, 1)]),
            _wand_spec([(EFF_SLEEP, 1)]),
        ],
        animals=[make_actor(FROG, 4, 4, hp=3)],
        items=[ItemSave(BOOK, 4, 2)],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_29_tp_instant_book_and_wiz_toxic",
            family="redteam_cast",
            note="[Teleport, Instant(rev=0)] landing on Book@(4,2) with awake Frog@(4,4) and poisoned Wizard (toxic_counter=8)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:952-967 ticks Wizard toxic_counter (8->9) BEFORE Instant AND reveals Instant BEFORE deferred Book reveal_random_slot (3 vs 4 unrevealed slots).",
        )
    )

    # =========================================================================
    # Group 9: Phase-3 Multi-Kill Order + Scarecrow +45 + Golden + GhostOnDeath
    # =========================================================================

    # 30. [Golden, TheEarthquake, Additional] killing 1-HP Scarecrow(+45)@(2,2), 1-HP Frog@(2,3) on blood,
    #     1-HP Rooster(GhostOnDeath)@(4,4), and 2-HP Lizard@(0,4)!
    st = make_state(
        seed=930_030,
        streak=5,
        animal_upgrades=[_enc_upg(10, ROOSTER)] + [0] * 9,
        wiz_pos=(0, 2),
        tiles_spec=[(2, 3, -1, 1)],  # existing blood forces ring splatter_blood shuffle on Frog@(2,3)
        deck_a=[GEM, POTION, BOOK, CHEST],
        owned_artifacts=[(ART_SCARECROW, [45])],
        active_artifacts=[],
        wands_spec=[_wand_spec([(EFF_GOLDEN, 0), (EFF_THE_EARTHQUAKE, 0), (EFF_ADDITIONAL, 0)])],
        animals=[
            make_actor(SCARECROW, 2, 2, hp=1),
            make_actor(FROG, 2, 3, hp=1, asleep=1),
            make_actor(ROOSTER, 4, 4, hp=1, asleep=1),
            make_actor(LIZARD, 0, 4, hp=2, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_cast_30_earthquake_golden_scarecrow45_ghost",
            family="redteam_cast",
            note="[Golden, TheEarthquake, Additional] killing Scarecrow(+45)@(2,2), bloody Frog@(2,3), GhostOnDeath Rooster@(4,4), and Lizard@(0,4)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="HIGH SUSPECT: Phase-3 Scarecrow(+45) explosion (ai.rs:179-198) hits already-hp==0 Frog@(2,3) with golden=false, stripping its Golden drop and shifting RNG/drop order!",
        )
    )

    return cases
