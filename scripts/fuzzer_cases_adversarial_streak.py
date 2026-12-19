"""30 Red-Team Adversarial Audit Cases for Streak-50 Animal Upgrades (0..=19), Pass 0 & Status.

Targets genuinely untested interactions and high-suspect assumptions in
`crates/cinco-core/src/{ai.rs,step.rs,state.rs,artifact.rs}` without duplicating
`m2_oracle_batch.jsonl`, `milestone2.jsonl`, `fan_quirks.jsonl`, or
`scripts/fuzzer_cases_ai_and_artifacts.py`:

  - Group A (`rt_stk_01..06`): Friendly Animals carrying Streak Wands (`0..=9`),
    friendly-fire through the Wizard, full-HP poisoned Wizard & wounded Scarecrow
    `WandHeal`, and Friendly `WandForget`/`WandRoot`/`WandDiscardArtifact` gating.
  - Group B (`rt_stk_07..11`): `WandTeleport (7)` & `TeleportAfterAttack (16)` landing
    on floor `Item`s and `Thorns` (`Golden`), co-located Actor+Item order & list
    rotation, and 0-free-tile fallback pools.
  - Group C (`rt_stk_12..18`): `StopBeams (13)` vs Animal Wands, `WandPiercesWalls (14)`
    through purple `Lock`s, `WandDiscardArtifact (9)` at `active_len == 0` and on
    `PersonalWand`, `WandRoot (6)` 0-charge softlock guard, `WandCollection (8)` mid-Pass-0
    lock unlock & Key/Potion poison rules, `WandHeal (1)` & `WandToxic (2)` poison rules.
  - Group D (`rt_stk_19..21`): `Protect (45)` vs Pass-0 `WandAttack`, `Effect::Drain (25)`
    on `ExtraWandCharge (17)` + Friendly + `Additional (29)`, and Friendly Pass-0 1-vs-2 pass.
  - Group E (`rt_stk_22..24`): `Wizard` sleep (`WandSleep`) same-turn damage wakeup,
    auto-turn net-zero HP (`WandAttack` + Friendly `WandHeal`), Reinforcement Frog
    mid-sleep spawn, and 2nd `WandSleep` on already-asleep Wizard.
  - Group F (`rt_stk_25..30`): `FirstStrikeDouble (15)` vs `Protect` & fleeing Ghost,
    `GhostOnDeath (10)` spawned in Pass 0, `EatCorpses (12)` priority vs Pass-0 Wand /
    `tc=4` Toxic / Sleep / poison cure, `FollowNextZone (19)` on asleep / `entering` /
    drained animals & `SecretDoor`, and `Shy (18)` when adjacent / vs Scarecrow / vs Friend.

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

# Canonical Animal species IDs (`crates/cinco-core/src/types.rs`).
SHRIMP, GHOST, LIZARD, FROG, ROOSTER, SCARECROW = 0, 1, 2, 3, 4, 5

# Canonical Item IDs (`types.rs`).
KEY, GEM, POTION, BOOK, CHEST = 0, 1, 2, 3, 4

# Canonical Artifact IDs (`types.rs`).
ART_HARUSPEX, ART_PERSONAL_WAND = 0, 8

# Canonical AnimalUpgrade IDs (`types.rs`).
(
    WAND_ATTACK,
    WAND_HEAL,
    WAND_TOXIC,
    WAND_SHRIMP,
    WAND_SLEEP,
    WAND_FORGET,
    WAND_ROOT,
    WAND_TELEPORT,
    WAND_COLLECTION,
    WAND_DISCARD_ART,
    TRAIT_GHOST_ON_DEATH,
    TRAIT_PHASE_WALLS,
    TRAIT_EAT_CORPSES,
    TRAIT_STOP_BEAMS,
    TRAIT_WAND_PIERCES_WALLS,
    TRAIT_FIRST_STRIKE_DOUBLE,
    TRAIT_TP_AFTER_ATTACK,
    TRAIT_EXTRA_WAND_CHARGE,
    TRAIT_SHY,
    TRAIT_FOLLOW_NEXT_ZONE,
) = range(20)

# Harmless wand with 0-effect cast when firing East at 5/5 HP over full-HP actors (for 0-move turns).
NOOP_WAND = ([34, 4, 5, 10, 16], 2, [1, 0, 1, 1, 1])


def enc_upg(kind: int, species: int) -> int:
    """Encode `(AnimalUpgrade kind 0..=19, Animal species 0..=4)` into Section-6 raw ID."""
    return kind * 5 + species


def pad_upgs(*raw_upgs: int) -> list[int]:
    """Pad a sequence of encoded animal upgrades to Section 6's 10-int length."""
    return (list(raw_upgs) + [0] * 10)[:10]


def row_tube_walls(row: int) -> list[tuple[int, int, int]]:
    """Wall off `row` on both its north (`y = row`) and south (`y = row + 1`) edges."""
    walls: list[tuple[int, int, int]] = []
    for x in range(5):
        if 1 <= row <= 4:
            walls.append((x, row, 1))
        if 1 <= row + 1 <= 4:
            walls.append((x, row + 1, 1))
    return walls


def build_cases() -> list[FuzzCase]:
    """Return 30 high-yield red-team Streak-50 Animal Upgrade, Pass 0, and Status cases."""
    cases: list[FuzzCase] = []

    # =======================================================================
    # Group A: Friendly Animals x Streak Wands (0..=9) & Friendly-Fire (1..6)
    # =======================================================================

    # 1. Friendly wounded Frog with WandCollection (8) over Gem + Key (locked Chest intact) + Potion.
    st = make_state(
        seed=950_001,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_COLLECTION, FROG)),
        wiz_pos=(0, 0),
        treasure_pos=(4, 4),
        h_walls_inner=[(4, 4, 2)],
        v_walls_inner=[(4, 4, 2)],
        items=[
            ItemSave(GEM, 2, 2),
            ItemSave(KEY, 3, 2),
            ItemSave(POTION, 4, 2),
            ItemSave(CHEST, 4, 4),
        ],
        animals=[
            make_actor(FROG, 1, 2, hp=2, friendly=1),
            make_actor(ROOSTER, 0, 4, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_01_friend_wand_collection_8_gem_key_potion",
            family="redteam_streak",
            note="Friendly wounded Frog(1,2) casts WandCollection(8) across Gem(2,2), Key(3,2), Potion(4,2) with locked Chest(4,4)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:644-655 destroys Gem/Key (0 score/gem/unlock for Wizard) and heals Frog on Potion; verify if Friend collects for Wizard!",
        )
    )

    # 2. Friendly Frog WandAttack (0) [row 2] AND Friendly Lizard WandToxic (2) [col 2] through Wizard(2,2)!
    st = make_state(
        seed=950_002,
        streak=10,
        animal_upgrades=pad_upgs(enc_upg(WAND_ATTACK, FROG), enc_upg(WAND_TOXIC, LIZARD)),
        wiz_pos=(2, 1),
        wiz_hp=5,
        animals=[
            make_actor(FROG, 0, 2, hp=3, friendly=1),  # WandAttack east through Wizard(2,2) -> Rooster(4,2)
            make_actor(LIZARD, 2, 0, hp=2, friendly=1),  # WandToxic south through Wizard(2,2) -> Shrimp(2,4)
            make_actor(ROOSTER, 4, 2, hp=4, asleep=1),
            make_actor(SHRIMP, 2, 4, hp=1, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_02_friend_wand_attack_0_and_toxic_2_ff_wiz",
            family="redteam_streak",
            note="Friendly Frog(WandAttack) & Friendly Lizard(WandToxic) fire through Wizard(2,2) toward sleeping Foes",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:522-566 lets Friendly WandAttack damage Wizard (5->4) AND Friendly WandToxic poison Wizard (pw=52)!",
        )
    )

    # 3. Friendly Frog WandSleep (4) shooting through Wizard(2,2) at awake Hostile Rooster(4,2)!
    st = make_state(
        seed=950_003,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_SLEEP, FROG)),
        wiz_pos=(2, 1),
        wiz_hp=5,
        h_walls_inner=row_tube_walls(2),  # open only at (2,2) north so Wizard steps in; keeps Frog/Rooster in row 2
        animals=[
            make_actor(FROG, 0, 2, hp=3, friendly=1),
            make_actor(ROOSTER, 4, 2, hp=4),  # awake Foe target; put to sleep if Frog shoots!
        ],
    )
    st.game.h_walls[2][2] = 0  # type: ignore[union-attr]
    cases.append(
        FuzzCase(
            id="rt_stk_03_friend_wand_sleep_4_ff_wiz",
            family="redteam_streak",
            note="Friendly Frog(0,2) casts WandSleep(4) east through Wizard(2,2) at awake Hostile Rooster(4,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:429-431,580-586 lets Friendly WandSleep put the intervening Wizard to sleep for 5 auto-turns!",
        )
    )

    # 4. Friendly Frog WandTeleport (7) shooting through Wizard(2,2) + Gem(3,2) at Hostile Rooster(4,2)!
    st = make_state(
        seed=950_004,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_TELEPORT, FROG)),
        wiz_pos=(2, 1),
        items=[ItemSave(GEM, 3, 2)],
        animals=[
            make_actor(FROG, 0, 2, hp=3, friendly=1),
            make_actor(ROOSTER, 4, 2, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_04_friend_wand_teleport_7_wiz_and_foe",
            family="redteam_streak",
            note="Friendly Frog(0,2) casts WandTeleport(7) east across Wizard(2,2), Gem(3,2), and Hostile Rooster(4,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:605-643 lets Friendly WandTeleport teleport the Wizard as well as Foe & Gem with caster_adj around Frog!",
        )
    )

    # 5. Friendly WandHeal (1) on two walled-apart rows: 5/5 full-HP poisoned Wizard vs wounded Scarecrow(3/5)!
    st = make_state(
        seed=950_005,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_HEAL, FROG)),
        wiz_pos=(3, 0),
        wiz_hp=5,
        wiz_poison_wand=54,
        wiz_toxic_counter=3,
        h_walls_inner=[(x, 1, 1) for x in range(5)] + [(x, 4, 1) for x in range(5)],
        animals=[
            make_actor(FROG, 0, 0, hp=3, friendly=1),  # Row 0: LOS ONLY to 5/5 poisoned Wizard(4,0)
            make_actor(FROG, 0, 4, hp=3, friendly=1),  # Row 4: LOS ONLY to wounded Scarecrow(4,4)
            make_actor(SCARECROW, 4, 4, hp=3, friendly=1),
            make_actor(ROOSTER, 2, 2, hp=4, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_05_friend_wand_heal_1_toxic_wiz_and_scarecrow",
            family="redteam_streak",
            note="Walled-apart Friendly WandHeal(1) Frogs: Row 0 faces 5/5 poisoned Wizard; Row 4 faces wounded Scarecrow(3/5)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:412-421 skips WandHeal on 5/5 poisoned Wizard (checks hp<max_hp only) AND triggers WandHeal on wounded Scarecrow!",
        )
    )

    # 6. Friendly Animals carrying WandForget (5), WandRoot (6), WandDiscardArtifact (9) in LOS of Wizard!
    st = make_state(
        seed=950_006,
        streak=15,
        animal_upgrades=pad_upgs(
            enc_upg(WAND_FORGET, ROOSTER),
            enc_upg(WAND_ROOT, LIZARD),
            enc_upg(WAND_DISCARD_ART, FROG),
        ),
        wiz_pos=(2, 1),
        owned_artifacts=[(ART_HARUSPEX, [])],
        active_artifacts=[0],
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [1] * 5),
            ([5, 6, 7, 8, 9], 1, [1] * 5),
            ([10, 11, 12, 13, 14], 1, [1] * 5),  # slot (2,2) REVEALED!
        ],
        animals=[
            make_actor(ROOSTER, 0, 2, hp=4, friendly=1),  # WandForget aligned with Wizard(2,2)
            make_actor(LIZARD, 4, 2, hp=2, friendly=1),  # WandRoot aligned with Wizard(2,2)
            make_actor(FROG, 2, 4, hp=3, friendly=1),  # WandDiscardArtifact aligned with Wizard(2,2)
            make_actor(SHRIMP, 0, 4, hp=1, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_06_friend_wand_forget_root_discard_gating",
            family="redteam_streak",
            note="3 Friendly Animals with WandForget(5), WandRoot(6), WandDiscardArtifact(9) in LOS of Wizard(2,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:424-434 blocks all 3 for Friendlies, yet ai.rs:1445 still burns 3x4=12 LCG ai_dirs shuffle draws!",
        )
    )

    # =======================================================================
    # Group B: WandTeleport (7) & TeleportAfterAttack (16) Extremes (7..11)
    # =======================================================================

    # 7. Deterministic (plen=1) Hostile WandTeleport (7) landing Wizard onto Gem + Thorns at (0,4)!
    fill_07 = [
        make_actor(SHRIMP, x, y, hp=1, asleep=1)
        for y in range(5)
        for x in range(5)
        if y != 2 and (x, y) != (0, 4)
    ]
    st = make_state(
        seed=950_007,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_TELEPORT, ROOSTER)),
        wiz_pos=(1, 2),
        wiz_hp=5,
        h_walls_inner=row_tube_walls(2),  # locks scanned_mask == row 2 and isolates all 19 sleeping Shrimps
        items=[ItemSave(GEM, 0, 4)],
        tiles_spec=[(0, 4, 0, 0)],  # Thorns from Wand 0 on the SOLE free tile (0,4)
        animals=[make_actor(ROOSTER, 4, 2, hp=4), *fill_07],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_07_wand_teleport_7_wiz_onto_gem_and_thorns",
            family="redteam_streak",
            note="Deterministic plen=1 WandTeleport(7): Rooster(4,2) teleports Wizard onto SOLE free tile (0,4) holding Gem + Thorns",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "west"}],
            suspect="HUGE SUSPECT: ai.rs:449-483 teleport_actor_single_draw NEVER collects floor Item OR triggers Thorns on Wizard landing!",
        )
    )

    # 8. Deterministic (plen=1) Hostile WandTeleport (7) landing 1-HP Friendly Shrimp onto Golden(39) Thorns at (0,4)!
    fill_08 = [
        make_actor(SHRIMP, x, y, hp=1, asleep=1)
        for y in range(5)
        for x in range(5)
        if y != 2 and (x, y) not in ((0, 0), (0, 4))
    ]
    st = make_state(
        seed=950_008,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_TELEPORT, ROOSTER)),
        wiz_pos=(0, 0),
        wands_spec=[
            NOOP_WAND,
            ([33, 39, 0, 46, 45], 1, [1, 0, 1, 1, 1]),  # Wand 1 has UNREVEALED Golden (39)!
        ],
        h_walls_inner=row_tube_walls(2),
        tiles_spec=[(0, 4, 1, 0)],  # Golden Thorns from Wand 1 on SOLE free tile (0,4)
        animals=[
            make_actor(ROOSTER, 4, 2, hp=4),
            make_actor(SHRIMP, 2, 2, hp=1, asleep=1, friendly=1),  # target teleported onto (0,4)!
            *fill_08,
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_08_wand_teleport_7_animal_onto_golden_thorns",
            family="redteam_streak",
            note="Deterministic plen=1 WandTeleport(7): Rooster(4,2) teleports 1-HP Friendly Shrimp onto Golden(39) Thorns(0,4)",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="HUGE SUSPECT: ai.rs:449-483 NEVER calls apply_animal_thorns on WandTeleport landing (unlike Effect 21 TeleportOther)!",
        )
    )

    # 9. Hostile WandTeleport (7) hitting co-located Actor+Item on (3,2) + Gem(2,2) + Potion(1,2) + Wizard(0,2)!
    st = make_state(
        seed=950_009,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_TELEPORT, ROOSTER)),
        wiz_pos=(0, 1),
        items=[
            ItemSave(KEY, 3, 2),  # CO-LOCATED with sleeping Lizard(3,2)!
            ItemSave(GEM, 2, 2),
            ItemSave(POTION, 1, 2),
        ],
        animals=[
            make_actor(ROOSTER, 4, 2, hp=4),
            make_actor(LIZARD, 3, 2, hp=2, asleep=1),  # CO-LOCATED with Key(3,2)!
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_09_wand_teleport_7_colocated_actor_item_order",
            family="redteam_streak",
            note="WandTeleport(7) beam over co-located Lizard+Key(3,2), Gem(2,2), Potion(1,2), and Wizard(0,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:617-642 teleports Actor BEFORE Item (opposite of Effect 21!) and never rotates teleported Items to back of state.items!",
        )
    )

    # 10. Hostile WandTeleport (7) when scanned_mask | caster_adj | all_actor_mask leaves 0 free tiles!
    fill_10 = [
        make_actor(SHRIMP, x, y, hp=1, asleep=1)
        for y in range(5)
        for x in range(5)
        if y != 2 and (x, y) not in ((4, 1), (4, 3))
    ]
    st = make_state(
        seed=950_010,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_TELEPORT, ROOSTER)),
        wiz_pos=(1, 2),
        h_walls_inner=row_tube_walls(2),  # locks scanned_mask == row 2; (4,1),(4,3) stay empty in caster_adj
        animals=[make_actor(ROOSTER, 4, 2, hp=4), *fill_10],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_10_wand_teleport_7_zero_free_pool_fallback",
            family="redteam_streak",
            note="WandTeleport(7) with 0 free tiles outside scanned_mask|caster_adj, while caster_adj (4,1),(4,3) & beam tiles are empty",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "west"}],
            suspect="ai.rs:467 does nothing (0 draws) when plen==0; Effect 21 (step.rs:1505) drops beam_mask then adj as tiered fallbacks!",
        )
    )

    # 11. Hostile 1-HP Lizard with TeleportAfterAttack (16) strikes Wizard when ALL 23 other tiles have Golden(39) Thorns!
    all_thorns_11 = [
        (x, y, 0, 0)
        for y in range(5)
        for x in range(5)
        if (x, y) not in ((1, 1), (2, 1), (2, 2))
    ] + [(1, 1, 0, 0)]  # Wizard vacates (1,1)->(2,1), so ALL 23 non-(2,1)/(2,2) tiles carry Golden Thorns!
    st = make_state(
        seed=950_011,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(TRAIT_TP_AFTER_ATTACK, LIZARD)),
        wiz_pos=(1, 1),
        wands_spec=[([33, 39, 0, 46, 45], 2, [1, 0, 1, 1, 1])],  # Wand 0 has UNREVEALED Golden (39)
        tiles_spec=all_thorns_11,
        animals=[make_actor(LIZARD, 2, 2, hp=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_11_tp_after_attack_16_lands_on_golden_thorns",
            family="redteam_streak",
            note="Hostile 1-HP Lizard(2,2) with TeleportAfterAttack(16) hits Wizard(2,1) when all 23 landing tiles have Golden(39) Thorns",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="HUGE SUSPECT: ai.rs:1026-1028 calls teleport_actor_single_draw with ZERO Thorns check, so 1-HP Lizard survives on Thorns!",
        )
    )

    # =======================================================================
    # Group C: StopBeams, WandPiercesWalls, DiscardArt, Root, Collection, Heal, Toxic (12..18)
    # =======================================================================

    # 12. Row 0: WandPiercesWalls(14) through purple Lock(2); Row 2: StopBeams(13) vs Animal WandAttack(0)!
    st = make_state(
        seed=950_012,
        zone=3,
        streak=20,
        animal_upgrades=pad_upgs(
            enc_upg(WAND_ATTACK, ROOSTER),
            enc_upg(TRAIT_STOP_BEAMS, FROG),
            enc_upg(WAND_ATTACK, LIZARD),
            enc_upg(TRAIT_WAND_PIERCES_WALLS, LIZARD),
        ),
        wiz_pos=(0, 1),
        treasure_pos=(4, 4),
        h_walls_inner=[(x, 1, 1) for x in range(5)] + [(4, 4, 2)],
        v_walls_inner=[(2, 0, 2), (4, 4, 2)],  # purple Lock at v_walls[2][0] on Row 0 (NO Lock on Row 2!)
        items=[ItemSave(CHEST, 4, 4)],
        animals=[
            make_actor(LIZARD, 4, 0, hp=2),  # Row 0: WandAttack+WandPiercesWalls through purple Lock -> Shrimp(0,0)
            make_actor(SHRIMP, 0, 0, hp=1, asleep=1, friendly=1),
            make_actor(ROOSTER, 4, 2, hp=4),  # Row 2: WandAttack through Friendly StopBeams Frog(2,2) -> Wizard(0,2)
            make_actor(FROG, 2, 2, hp=3, asleep=1, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_12_stop_beams_13_and_pierce_lock_animal_wand",
            family="redteam_streak",
            note="Row 0: Lizard WandAttack+WandPiercesWalls through purple Lock; Row 2: Rooster WandAttack through Friendly StopBeams Frog",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="HUGE SUSPECT: ai.rs:364-384 trace_animal_beam NEVER checks StopBeams(13) (hits Wizard behind Frog!) and pierces Locks!",
        )
    )

    # 13. Hostile WandDiscardArtifact (9) when Wizard has active_len == 0 (owned Haruspex already used)!
    st = make_state(
        seed=950_013,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_DISCARD_ART, ROOSTER)),
        wiz_pos=(0, 1),
        owned_artifacts=[(ART_HARUSPEX, [])],
        active_artifacts=[],  # active_len == 0!
        animals=[make_actor(ROOSTER, 4, 2, hp=4)],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_13_wand_discard_9_zero_active_artifacts",
            family="redteam_streak",
            note="Hostile Rooster(4,2) with WandDiscardArtifact(9) in LOS of Wizard(0,2) when active_artifacts is empty",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="HUGE SUSPECT: ai.rs:432-434 does NOT check active_len > 0, so Rooster burns wand_drained=1 and skips moving!",
        )
    )

    # 14. Hostile WandDiscardArtifact (9) 2-turn: Turn 1 exposes unrevealed PersonalWand; Turn 2 pops PersonalWand!
    st = make_state(
        seed=950_014,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_DISCARD_ART, ROOSTER)),
        wiz_pos=(0, 0),
        h_walls_inner=[(x, 1, 1) for x in range(1, 5)]
        + [(x, 2, 1) for x in range(1, 5)]
        + [(x, 3, 1) for x in range(1, 5)],
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [1] * 5),
            ([5, 6, 7, 8, 9], 1, [1] * 5),
            ([10, 11, 12, 13, 14], 1, [1] * 5),
            ([15, 16, 17, 18, 19], 1, [1] * 5),
            ([20, 21, 22, 23, 24], 1, [1] * 5),
            ([0, 7, 14, 16, 46], 2, [0, 0, 0, 0, 0]),  # PersonalWand: 2 charges, 0 revealed
        ],
        owned_artifacts=[(ART_HARUSPEX, []), (ART_PERSONAL_WAND, [])],
        active_artifacts=[0, 1],
        animals=[
            make_actor(ROOSTER, 4, 1, hp=4),  # Turn 1: pops Haruspex -> exposes PersonalWand at active[0]
            make_actor(ROOSTER, 4, 2, hp=4),  # Turn 2: pops PersonalWand directly off active[0]
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_14_wand_discard_9_personal_wand_expose_and_pop",
            family="redteam_streak",
            note="2-turn WandDiscardArtifact(9): Turn 1 exposes PersonalWand(0 rev) to active[0]; Turn 2 pops PersonalWand(chg=2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}, {"kind": "move", "dir": "south"}],
            suspect="ai.rs:656-659 calls reveal_personal_wand_if_front (5 draws) on Turn 1 and leaves wands[5].charges==2 on Turn 2!",
        )
    )

    # 15. Hostile WandRoot (6) firing at Wizard when ALL 5 active wands have 0 charges (softlock check!).
    st = make_state(
        seed=950_015,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_ROOT, ROOSTER)),
        wiz_pos=(0, 1),
        wands_spec=[
            ([0, 1, 2, 3, 4], 0, [1] * 5),
            ([5, 6, 7, 8, 9], 0, [1] * 5),
            ([10, 11, 12, 13, 14], 0, [1] * 5),
            ([15, 16, 17, 18, 19], 0, [1] * 5),
            ([20, 21, 22, 23, 24], 0, [1] * 5),
        ],
        animals=[make_actor(ROOSTER, 4, 2, hp=4)],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_15_wand_root_6_zero_wand_charges_softlock",
            family="redteam_streak",
            note="Hostile Rooster(4,2) with WandRoot(6) in LOS of Wizard(0,2) when ALL 5 active wands have 0 charges",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="HUGE SUSPECT: step.rs:908 guards LeftRoot against 0-charge softlock, but ai.rs:432,600 roots Wizard into 0 legal actions!",
        )
    )

    # 16. Hostile WandCollection (8) + WandPiercesWalls (14) grabs Locked Treasure in Pass 0 -> unlocks Lock for Foe movement!
    st = make_state(
        seed=950_016,
        zone=3,
        streak=10,
        animal_upgrades=pad_upgs(enc_upg(WAND_COLLECTION, ROOSTER), enc_upg(TRAIT_WAND_PIERCES_WALLS, ROOSTER)),
        wiz_pos=(0, 0),
        treasure_pos=(2, 2),
        h_walls_inner=[(2, 2, 2), (2, 3, 2), (0, 4, 2)],
        v_walls_inner=[(2, 2, 2), (3, 2, 2), (1, 4, 2)],  # Lizard(0,4) sealed ONLY by purple Locks!
        items=[ItemSave(CHEST, 2, 2)],
        animals=[
            make_actor(ROOSTER, 4, 2, hp=4),  # Pass 0: grabs locked Chest(2,2) through Lock v_walls[3][2]
            make_actor(LIZARD, 0, 4, hp=2),  # Should walk out through newly unlocked Lock on SAME turn!
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_16_wand_collection_8_locked_treasure_mid_turn",
            family="redteam_streak",
            note="Pass 0 Rooster(WandCollection+WandPiercesWalls) grabs locked Chest(2,2); checks if Locks open BEFORE Lizard(0,4) moves",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:654 calls auto_unlock_if_treasure_gone immediately in Pass 0 so locked Lizard(0,4) walks out in the SAME turn!",
        )
    )

    # 17. Row 0: Poisoned wounded Rooster WandCollection(8) grabs Potion+Key w/ locked Chest; Row 2: Frog WandHeal(1) on poisoned allies!
    st = make_state(
        seed=950_017,
        streak=10,
        animal_upgrades=pad_upgs(enc_upg(WAND_COLLECTION, ROOSTER), enc_upg(WAND_HEAL, FROG)),
        wiz_pos=(0, 4),
        treasure_pos=(4, 4),
        h_walls_inner=[(x, 1, 1) for x in range(5)] + [(x, 3, 1) for x in range(5)] + [(4, 4, 2)],
        v_walls_inner=[(4, 4, 2)],
        items=[
            ItemSave(POTION, 3, 0),
            ItemSave(KEY, 2, 0),
            ItemSave(CHEST, 4, 4),
        ],
        animals=[
            make_actor(ROOSTER, 4, 0, hp=2, poison_wand=0, toxic_counter=1),  # Row 0: grabs Potion(3,0) + Key(2,0)
            make_actor(FROG, 4, 2, hp=3),  # Row 2: WandHeal across wounded poisoned Lizard(2,2) + full poisoned Shrimp(1,2)
            make_actor(LIZARD, 2, 2, hp=1, asleep=1, poison_wand=0, toxic_counter=1),
            make_actor(SHRIMP, 1, 2, hp=1, asleep=1, poison_wand=0, toxic_counter=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_17_wand_collection_key_and_heal_poisoned_foe",
            family="redteam_streak",
            note="Row 0: Poisoned Rooster WandCollection grabs Potion+Key (locked Chest intact); Row 2: Frog WandHeal hits poisoned Foes",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:553,649 never cure Animal poison on WandHeal or WandCollection(Potion), and Key destruction keeps Locks shut!",
        )
    )

    # 18. Hostile WandToxic (2) firing at an ALREADY-poisoned Wizard (pw=53, tc=6)!
    st = make_state(
        seed=950_018,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_TOXIC, ROOSTER)),
        wiz_pos=(0, 1),
        wiz_poison_wand=53,
        wiz_toxic_counter=6,
        animals=[make_actor(ROOSTER, 4, 2, hp=4)],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_18_wand_toxic_2_already_poisoned_wizard",
            family="redteam_streak",
            note="Hostile Rooster(4,2) with WandToxic(2) in LOS of ALREADY-poisoned Wizard(0,2) at toxic_counter=6->7",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:435,559 fires WandToxic at already-poisoned Wizard & resets tc 7->0 (pw 53->54), unlike WandSleep/Effect 26!",
        )
    )

    # =======================================================================
    # Group D: Protect vs Pass 0, Drain (25), Friendly Pass-0 Chaining (19..21)
    # =======================================================================

    # 19. Wizard casts unrevealed Protect (45) while Hostile Frog(4,2) fires WandAttack (0) in Pass 0!
    st = make_state(
        seed=950_019,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_ATTACK, FROG)),
        wiz_pos=(0, 2),
        wiz_hp=5,
        wands_spec=[([45, 34, 40, 41, 16], 2, [0, 1, 1, 1, 1])],  # UNREVEALED Protect (45), no Identify!
        animals=[make_actor(FROG, 4, 2, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_19_protect_45_vs_animal_wand_attack_0",
            family="redteam_streak",
            note="Wizard(0,2) casts unrevealed Protect(45) north while Hostile Frog(4,2) casts WandAttack(0) west in Pass 0",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "north"}],
            suspect="HUGE SUSPECT: ai.rs:522-545 NEVER checks protect_active on Animal WandAttack (deals 1 dmg & never reflects/reveals Protect)!",
        )
    )

    # 20. Unrevealed [Drain(25), Additional(29)] on spent-1-charge ExtraWandCharge, fresh ExtraWandCharge, & Friendly GhostOnDeath!
    st = make_state(
        seed=950_020,
        streak=15,
        animal_upgrades=pad_upgs(
            enc_upg(WAND_ATTACK, FROG),
            enc_upg(TRAIT_EXTRA_WAND_CHARGE, FROG),
            enc_upg(TRAIT_GHOST_ON_DEATH, LIZARD),
        ),
        wiz_pos=(0, 2),
        wands_spec=[([25, 29, 34, 46, 45], 2, [0, 0, 1, 1, 1])],  # UNREVEALED Drain(25) + Additional(29)!
        animals=[
            make_actor(FROG, 1, 2, hp=3, asleep=1, drained=0, ability_uses=1),  # spent 1st charge (trait_drained=1, wand_drained=0)
            make_actor(FROG, 2, 2, hp=3, asleep=1, drained=0, ability_uses=0),  # fresh (both 0 -> tests draining BOTH at once!)
            make_actor(LIZARD, 3, 2, hp=2, asleep=1, friendly=1),  # Friendly with GhostOnDeath(10)!
            make_actor(SHRIMP, 4, 4, hp=1, asleep=1),  # off-beam target for Additional(29)
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_20_drain_25_extra_charge_friendly_additional",
            family="redteam_streak",
            note="Unrevealed [Drain(25), Additional(29)] hits spent-1-chg ExtraWandCharge, fresh ExtraWandCharge, and Friendly GhostOnDeath",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="step.rs:1296-1316 drains both flags in 1 hit, triggers on trait_drained=1/wand_drained=0, drains Friends, and chains Additional!",
        )
    )

    # 21. Friendly Pass-0 1-vs-2 pass test: Frog(WandAttack) earlier than Lizard(WandTeleport, plen=1 -> (3,4))!
    # Actor list: 0=Wiz(0,0), 1=Friendly Frog(0,4), 2=Friendly Lizard(4,2), 3=Hostile Shrimp(2,2), 4..20=17 sleeping Friendly Shrimps.
    fill_21 = [
        make_actor(SHRIMP, x, y, hp=1, asleep=1, friendly=1)
        for y in range(5)
        for x in range(5)
        if y != 2 and (x, y) not in ((0, 0), (0, 4), (3, 4))
    ]
    n_actors_21 = 4 + len(fill_21)  # 21 actors total (<= 25)
    sd_21 = find_order_seed(
        n_actors_21,
        lambda o: o.index(1) < o.index(2),  # Friendly Frog acts BEFORE Friendly Lizard in Pass 0!
        start_seed=950_021,
        pre_draws=0,  # Cast turn with 0 items -> 0 pre-draws!
    )
    st = make_state(
        seed=sd_21,
        streak=10,
        animal_upgrades=pad_upgs(enc_upg(WAND_ATTACK, FROG), enc_upg(WAND_TELEPORT, LIZARD)),
        wiz_pos=(0, 0),
        wands_spec=[NOOP_WAND],
        h_walls_inner=row_tube_walls(2) + [(x, 4, 1) for x in range(5)],
        animals=[
            make_actor(FROG, 0, 4, hp=3, friendly=1),  # idx 1: WandAttack on row 4 (no Hostile initially!)
            make_actor(LIZARD, 4, 2, hp=2, friendly=1),  # idx 2: WandTeleport -> lands Shrimp(2,2) on SOLE free (3,4)!
            make_actor(SHRIMP, 2, 2, hp=1, asleep=1),  # idx 3: Hostile target teleported into Frog's row-4 LOS!
            *fill_21,
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_21_pass0_friendly_wand_chain_1_vs_2_passes",
            family="redteam_streak",
            note="Friendly Frog(WandAttack) ordered before Friendly Lizard(WandTeleport, plen=1->(3,4)): tests Friendly 1 vs 2 wand passes",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="ai.rs:1412 hardcodes wand_passes=1 for Friendlies (vs 2 for Hostiles), so Frog never retries after Lizard teleports Foe into LOS!",
        )
    )

    # =======================================================================
    # Group E: Wizard Sleep (WandSleep 4) Nuclear Edge Cases (22..24)
    # =======================================================================

    # 22. Turn-0 same-turn damage after Pass-0 WandSleep: Frog sleeps Wizard in Pass 0, adjacent Lizard hits Wizard on Turn 0!
    st = make_state(
        seed=950_022,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(WAND_SLEEP, FROG)),
        wiz_pos=(1, 1),
        wiz_hp=5,
        animals=[
            make_actor(FROG, 4, 2, hp=3),  # Pass 0: puts Wizard(1,2) to sleep!
            make_actor(LIZARD, 1, 3, hp=2),  # Turn 0 movement: immediately hits sleeping Wizard(1,2) (5->4)!
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_22_wandsleep_same_turn_melee_wakes_wiz",
            family="redteam_streak",
            note="Frog(4,2) casts WandSleep in Pass 0, then adjacent Lizard(1,3) hits Wizard(1,2) on Turn 0: wakes immediately or sleeps?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="HUGE SUSPECT: ai.rs:1017 NEVER clears actors[0].asleep on Turn-0 damage, so step.rs:262 runs an extra auto-turn (hp 3 vs 4)!",
        )
    )

    # 23. Auto-turn 1 net-zero HP: Hostile Pass 0 WandAttack hits sleeping Wizard (5->4), Friendly Pass 0 WandHeal heals (4->5)!
    st = make_state(
        seed=950_023,
        streak=20,
        animal_upgrades=pad_upgs(
            enc_upg(WAND_SLEEP, FROG),
            enc_upg(TRAIT_WAND_PIERCES_WALLS, FROG),
            enc_upg(WAND_ATTACK, LIZARD),
            enc_upg(WAND_HEAL, ROOSTER),
        ),
        wiz_pos=(1, 1),
        wiz_hp=5,
        h_walls_inner=[
            (2, 4, 1),  # force Lizard(2,4) west to (1,4) on Turn 0
        ],
        v_walls_inner=[
            (1, 0, 1),
            (2, 0, 1),  # keep Friendly Rooster(1,0) in col 1 (NOT on row 2, so Frog's WandSleep misses it!)
            (1, 1, 1),
            (2, 1, 1),  # Rooster steps (1,0)->(1,1) on Turn 0, aligned north of Wizard(1,2)
            *[(3, y, 1) for y in range(5)],  # wall at x=3 so Frog fires WandSleep through wall & stays walled
        ],
        animals=[
            make_actor(FROG, 4, 2, hp=3),  # Turn 0 Pass 0: WandSleep west along row 2 -> Wizard sleeps!
            make_actor(LIZARD, 2, 4, hp=2),  # Turn 0: (2,4)->(1,4); Auto-turn 1 Pass 0: WandAttack north (Wiz 5->4)!
            make_actor(ROOSTER, 1, 0, hp=4, friendly=1),  # Turn 0: (1,0)->(1,1); Auto-turn 1 Friendly Pass 0: WandHeal south (4->5)!
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_23_wandsleep_autoturn_dmg_plus_friend_heal",
            family="redteam_streak",
            note="Sleeping Wizard(5/5): Auto-turn 1 Hostile WandAttack(5->4) + Friendly WandHeal(4->5) gives net 0 HP delta",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="HUGE SUSPECT: step.rs:273 checks `hp < hp_before` (5 < 5 is FALSE!) instead of waking immediately on hit -> sleeps extra turns!",
        )
    )

    # 24. WandSleep with action_counter=2 (Reinforcement Frog spawns & enters mid-sleep) + 2nd WandSleep Foe entering LOS!
    st = make_state(
        seed=950_024,
        streak=15,
        animal_upgrades=pad_upgs(
            enc_upg(WAND_SLEEP, FROG),
            enc_upg(TRAIT_WAND_PIERCES_WALLS, FROG),
            enc_upg(WAND_SLEEP, LIZARD),
        ),
        wiz_pos=(0, 1),
        wiz_hp=5,
        entrance=(-1, 0),
        action_counter=2,  # Turn 0: 2->1; Auto-turn 1: 1->20 spawns Reinforcement Frog; Auto-turn 2: enters (0,0)!
        h_walls_inner=[(1, 4, 1), (2, 4, 1)],  # guides Lizard(2,4)->(1,4)->(0,4) into col-0 LOS of sleeping Wizard!
        v_walls_inner=[(3, y, 1) for y in range(5)],
        animals=[
            make_actor(FROG, 4, 2, hp=3),  # Turn 0 Pass 0: WandSleep through wall x=3
            make_actor(LIZARD, 2, 4, hp=2),  # Reaches (0,4) on Auto-turn 1 -> Auto-turn 2 LOS of already-asleep Wizard!
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_24_wandsleep_reinforcement_and_2nd_sleep",
            family="redteam_streak",
            note="WandSleep at action_counter=2 (spawns/moves Reinforcement Frog mid-sleep) + 2nd WandSleep Lizard entering LOS while asleep",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="Tests step.rs:272 Reinforcement Frog spawn/entry during sleep auto-turns AND ai.rs:430 2nd WandSleep skip on asleep Wizard!",
        )
    )

    # =======================================================================
    # Group F: Traits 10 / 12 / 15 / 16 / 18 / 19 Extreme Edge Cases (25..30)
    # =======================================================================

    # 25. FirstStrikeDouble(15) vs Protect(45), PLUS TeleportAfterAttack(16) & FirstStrikeDouble(15) bumping fleeing Friendly Ghosts!
    st = make_state(
        seed=950_025,
        streak=10,
        animal_upgrades=pad_upgs(
            enc_upg(TRAIT_FIRST_STRIKE_DOUBLE, LIZARD),
            enc_upg(TRAIT_TP_AFTER_ATTACK, FROG),
        ),
        wiz_pos=(0, 0),
        wands_spec=[([45, 34, 40, 41, 16], 2, [0, 1, 1, 1, 1])],  # UNREVEALED Protect(45), no Identify!
        h_walls_inner=[(0, 2, 1), (1, 2, 1), (3, 3, 1), (4, 3, 1)],
        v_walls_inner=[(2, 0, 1), (2, 1, 1), (2, 3, 1), (2, 4, 1)],
        animals=[
            make_actor(LIZARD, 0, 1, hp=2),  # Pocket 1: FirstStrikeDouble strikes Protected Wizard(0,0)!
            make_actor(LIZARD, 0, 4, hp=2),  # Pocket 2: FirstStrikeDouble bumps fleeing Friendly Ghost(0,3)!
            make_actor(GHOST, 0, 3, hp=1, friendly=1),
            make_actor(FROG, 4, 4, hp=3),  # Pocket 3: TeleportAfterAttack bumps fleeing Friendly Ghost(3,4)!
            make_actor(GHOST, 3, 4, hp=1, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_25_first_strike_15_protect_and_fleeing_ghost",
            family="redteam_streak",
            note="FirstStrikeDouble(15) Lizard vs Protected Wizard(0,0), PLUS FirstStrikeDouble(15) & TeleportAfterAttack(16) vs fleeing Ghosts",
            before=encode_save(st),
            actions=[{"kind": "cast", "wand": 0, "dir": "east"}],
            suspect="ai.rs:1001 never expends trait_drained (and reflects 1 not 2) on Protected Wizard; ai.rs:1067 skips both traits on Ghost flee!",
        )
    )

    # 26. GhostOnDeath(10) spawned DURING Pass 0: Hostile Ghost same-turn action + Friendly Ghost bumped by Hostile Frog!
    st = make_state(
        seed=950_026,
        streak=10,
        animal_upgrades=pad_upgs(
            enc_upg(WAND_ATTACK, ROOSTER),
            enc_upg(TRAIT_GHOST_ON_DEATH, LIZARD),
        ),
        wiz_pos=(0, 1),
        animals=[
            make_actor(ROOSTER, 4, 2, hp=4),  # Pass 0: WandAttack kills BOTH 1-HP Lizards(3,2) & (2,2)!
            make_actor(LIZARD, 3, 2, hp=1),  # Hostile -> spawns Hostile Ghost(3,2) in Pass 0 (acts same turn?)
            make_actor(LIZARD, 2, 2, hp=1, friendly=1),  # Friendly -> spawns Friendly Ghost(2,2) in Pass 0!
            make_actor(FROG, 2, 3, hp=3),  # Hostile movement: bumps newly spawned Friendly Ghost(2,2) -> flees or dies?
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_26_ghost_on_death_10_spawned_in_pass0",
            family="redteam_streak",
            note="Pass 0 Rooster WandAttack kills Hostile & Friendly 1-HP GhostOnDeath Lizards; Frog(2,3) bumps newly spawned Friendly Ghost(2,2)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:158 sets id_of_slot=usize::MAX so spawned Hostile Ghost skips movement, while ai.rs:1045 lets spawned Friendly Ghost FLEE!",
        )
    )

    # 27. EatCorpses(12) quad edge case: vs Pass-0 WandAttack, vs tc=4 Toxic, on asleep=1, and poison cure at tc=1!
    st = make_state(
        seed=950_027,
        streak=10,
        animal_upgrades=pad_upgs(
            enc_upg(WAND_ATTACK, FROG),
            enc_upg(TRAIT_EAT_CORPSES, FROG),
        ),
        wiz_pos=(0, 1),
        h_walls_inner=[(x, 2, 1) for x in range(1, 5)] + [(x, 3, 1) for x in range(5)],
        v_walls_inner=[(2, 3, 1), (2, 4, 1)],
        tiles_spec=[
            (4, 2, -1, 3),  # Frog A: injured on blood + in LOS of Wizard(0,2)
            (4, 4, -1, 4),  # Frog B: injured + poisoned tc=4 on blood
            (0, 4, -1, 5),  # Frog C: injured + asleep=1 on blood
            (3, 0, -1, 6),  # Frog D: injured + poisoned tc=1 on blood (does eating blood cure poison?)
        ],
        animals=[
            make_actor(FROG, 4, 2, hp=1),  # Pass 0 WandAttack vs EatCorpses!
            make_actor(FROG, 4, 4, hp=1, poison_wand=0, toxic_counter=4),  # tc=4 Toxic death vs EatCorpses!
            make_actor(FROG, 0, 4, hp=1, asleep=1),  # asleep vs EatCorpses!
            make_actor(FROG, 3, 0, hp=1, poison_wand=0, toxic_counter=1),  # EatCorpses cure poison check!
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_27_eat_corpses_12_wand_toxic_sleep_priority",
            family="redteam_streak",
            note="4 isolated injured Frogs on blood with EatCorpses(12)+WandAttack(0): Pass-0 Wand, tc=4 Toxic, asleep=1, and tc=1 poison cure",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:1450 fires WandAttack before EatCorpses; ai.rs:862 kills tc=4 before EatCorpses; ai.rs:919 leaves poison uncured!",
        )
    )

    # 28. FollowNextZone(19) Zone 0->1 exit with asleep=1, entering=1 Reinforcement Frog, and wand_drained=1 + poisoned!
    st = make_state(
        seed=950_028,
        zone=0,
        streak=10,
        animal_upgrades=pad_upgs(
            enc_upg(WAND_ATTACK, FROG),
            enc_upg(TRAIT_FOLLOW_NEXT_ZONE, FROG),
        ),
        wiz_pos=(4, 0),
        entrance=(-1, 0),
        exit_door=(5, 0),
        animals=[
            make_actor(FROG, 2, 2, hp=3, asleep=1),  # Frog A: asleep=1
            make_actor(FROG, -1, 0, hp=3),  # Frog B: entering=1 off-board Reinforcement Frog!
            make_actor(FROG, 2, 3, hp=2, drained=1, poison_wand=0, toxic_counter=2),  # Frog C: wand_drained=1 + poisoned
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_28_follow_next_zone_19_sleep_entering_drained",
            family="redteam_streak",
            note="Zone 0->1 exit with 3 FollowNextZone(19)+WandAttack Frogs: asleep=1, entering=1 Reinforcement Frog, and wand_drained=1+poisoned",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="HUGE SUSPECT: step.rs:427-442 carries asleep AND entering=1 Frogs (leaving entering=true on Zone 2!) and keeps wand_drained=1!",
        )
    )

    # 29. FollowNextZone(19) when Wizard steps into SecretDoor (keys=5)!
    st = make_state(
        seed=950_029,
        zone=0,
        streak=5,
        keys=5,
        animal_upgrades=pad_upgs(enc_upg(TRAIT_FOLLOW_NEXT_ZONE, FROG)),
        wiz_pos=(2, 0),
        secret_door=(2, -1),
        exit_door=(5, 2),
        animals=[make_actor(FROG, 2, 3, hp=2)],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_29_follow_next_zone_19_secret_door",
            family="redteam_streak",
            note="Hostile Frog(2,3) with FollowNextZone(19) when Wizard(2,0) enters SecretDoor(2,-1) with 5 Keys",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "north"}],
            suspect="artifact.rs:819-876 enter_secret_door NEVER calls carry_following_actors (drops Frog instead of following/warping)!",
        )
    )

    # 30. Shy(18) triple pocket: already open-adjacent to Wizard, stepping open-adjacent to Scarecrow, & open-adjacent to Friend!
    st = make_state(
        seed=950_030,
        streak=5,
        animal_upgrades=pad_upgs(enc_upg(TRAIT_SHY, FROG)),
        wiz_pos=(0, 0),
        h_walls_inner=[
            (0, 2, 1),
            (1, 2, 1),  # Seal Pocket 1 south
            (3, 1, 1),  # Force Frog B (3,0)->(4,0) open-adj to Scarecrow(4,1)
            (3, 2, 1),
            (4, 2, 1),  # Seal Pocket 2 south
            (0, 4, 1),
            (1, 4, 1),
            (2, 4, 1),  # Seal Pocket 3 north (row 4 corridor)
        ],
        v_walls_inner=[
            (2, 0, 1),
            (2, 1, 1),  # Separate Pocket 1 & Pocket 2
            (3, 0, 1),
            (3, 1, 1),
            (3, 4, 1),  # Seal Pocket 3 east
        ],
        animals=[
            make_actor(FROG, 1, 1, hp=3),  # Pocket 1: Shy Frog ALREADY open-adj to Wizard(0,1) -> attacks or retreats?
            make_actor(FROG, 3, 0, hp=3),  # Pocket 2: Shy Frog stepping to (4,0) open-adj to Scarecrow(4,1)!
            make_actor(SCARECROW, 4, 1, hp=5, friendly=1),
            make_actor(FROG, 0, 4, hp=3),  # Pocket 3: Shy Frog stepping to (1,4) open-adj to Friendly Lizard(2,4)!
            make_actor(LIZARD, 2, 4, hp=2, asleep=1, friendly=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_stk_30_shy_18_adjacent_scarecrow_and_fallback",
            family="redteam_streak",
            note="3 walled Shy(18) Frog pockets: already adj to Wizard(0,1), stepping adj to Scarecrow(4,1), and stepping adj to Friend(2,4)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:965 lets already-adj Shy attack Wizard; ai.rs:1255 checks ONLY actors[0].pos (ignores Scarecrow and Friendly targets)!",
        )
    )

    return cases


get_cases = build_cases


if __name__ == "__main__":
    all_cases = build_cases()
    print(f"Generated {len(all_cases)} redteam_streak adversarial cases.")
