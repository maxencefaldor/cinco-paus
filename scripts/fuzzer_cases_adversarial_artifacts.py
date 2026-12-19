"""30 Red-Team Adversarial Artifact, Upgrade, SecretDoor & Modal Breaker Cases.

Targets the highest-risk untested assumptions in `crates/cinco-core/src/artifact.rs`,
`crates/cinco-core/src/step.rs`, and `crates/cinco-core/src/ai.rs` across:
  - Global Artifact turn-end hooks (missing `tick_wizard_toxic`, `rooted_wand`,
    sleeping-only `Instante`).
  - All 10 `Artifact`s (`0..=9`) and high-collision upgrade interactions
    (`Haruspex`, `LongHand`, `RechargeLantern`, `PermutationSphere`, `FrogStatue`,
    `Scarecrow`, `Mushrooms`, `EscapeCloak`, `PersonalWand`, `TrashRod`, `Trocar`).
  - `SecretDoor` entry (`warped_actors`/`warped_items`, `FollowNextZone` + `Scarecrow +44`,
    `gems == 5` post-modal chaining, `PersonalWand [64, 68]` upgrade ID & reveal) and
    `SecretZone` exits from Zone 1 and Zone 5.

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

# Canonical Animal / Scarecrow IDs (`types.rs`).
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

FAMILY = "redteam_artifacts"


def enc_upg(kind: int, species: int) -> int:
    """Encode `(AnimalUpgrade kind 0..=19, Animal species 0..=4)` into Section-6 raw ID."""
    return kind * 5 + species


def build_cases() -> list[FuzzCase]:
    """Return 30 surgical red-team adversarial cases targeting Artifacts, Upgrades, SecretDoor & Modals."""
    cases: list[FuzzCase] = []

    # 1. Poisoned Wizard (tc=9, hp=3) uses base Haruspex (0): missing `tick_wizard_toxic` in `artifact.rs`!
    st = make_state(
        seed=940_001,
        wiz_pos=(0, 0),
        wiz_hp=3,
        wiz_poison_wand=53,
        wiz_toxic_counter=9,
        wands_spec=[([0, 1, 2, 3, 4], 1, [0, 1, 1, 1, 1])],
        owned_artifacts=[(ART_HARUSPEX, [])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_01_wizard_toxic_tick_on_artifact",
            family=FAMILY,
            note="Poisoned Wizard (hp=3, tc=9) uses base Haruspex: ticks Wizard Toxic (hp 3->2, tc 9->0) or skips?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 0, "y": 0}],
            suspect="HIGH: artifact.rs:527 finish_artifact_turn NEVER calls tick_wizard_toxic (only step_move/step_cast do)!",
        )
    )

    # 2. Haruspex [1 (HiddenTreasure), 5 (Open)] on tile bounded by 2 solid Walls + 1 purple Lock (3 walls pre-Open).
    st = make_state(
        seed=940_002,
        wiz_pos=(0, 0),
        treasure_pos=(3, 2),
        # Tile (2,2) has Walls on N (2,2) and W (2,2), plus a purple Lock on E (3,2) sealing Chest@(3,2).
        h_walls_inner=[(2, 2, 1), (3, 2, 2), (3, 3, 2)],
        v_walls_inner=[(2, 2, 1), (3, 2, 2), (4, 2, 2)],
        items=[ItemSave(CHEST, 3, 2)],
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [0] * 5),
            ([5, 6, 7, 8, 9], 1, [0] * 5),
            ([10, 11, 12, 13, 14], 1, [0] * 5),
        ],
        owned_artifacts=[(ART_HARUSPEX, [1, 5])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_02_haruspex_1_5_lock_3rd_wall_order",
            family=FAMILY,
            note="Haruspex+1+5 targets (2,2) with 2 Walls + 1 purple Lock (3 walls before +5 Open, 2 after)",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:76-86 runs +1 HiddenTreasure BEFORE +5 Open (line 103) and counts Lock as a wall.",
        )
    )

    # 3. Haruspex [1 (HiddenTreasure), 4 (ExactTarget)] on 3-walled tile holding a Rooster (blood vs shimmer RNG order).
    st = make_state(
        seed=940_003,
        wiz_pos=(0, 0),
        h_walls_inner=[(2, 2, 1), (2, 3, 1)],  # N & S walls on (2,2)
        v_walls_inner=[(2, 2, 1)],  # W wall on (2,2) -> exactly 3 walls!
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [0] * 5),
            ([5, 6, 7, 8, 9], 1, [0] * 5),
            ([10, 11, 12, 13, 14], 1, [0] * 5),
        ],
        owned_artifacts=[(ART_HARUSPEX, [1, 4])],
        active_artifacts=[0],
        animals=[make_actor(ROOSTER, 2, 2, hp=4, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_03_haruspex_1_4_3walls_rooster_order",
            family=FAMILY,
            note="Haruspex+1+4 on 3-walled (2,2) holding Rooster: tests +1 shimmer vs +4 blood/drop order",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:76-101 spawns +1 treasure BEFORE +4 kills Rooster (shimmer before blood vs blood before shimmer).",
        )
    )

    # 4. Haruspex [6 (Earthquake)] on center (2,2) with ZERO Animals on the board (18 vs 0 shake floats).
    st = make_state(
        seed=940_004,
        wiz_pos=(0, 0),
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [0] * 5),
            ([5, 6, 7, 8, 9], 1, [0] * 5),
            ([10, 11, 12, 13, 14], 1, [0] * 5),
        ],
        owned_artifacts=[(ART_HARUSPEX, [6])],
        active_artifacts=[0],
        animals=[],
    )
    cases.append(
        FuzzCase(
            id="rt_art_04_haruspex_6_quake_zero_animals",
            family=FAMILY,
            note="Haruspex+6 (Earthquake) on center (2,2) with ZERO Animals alive: 18 shake floats or 0?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:89-94 unconditionally draws 18 shake floats at (2,2) even with 0 animals (unlike step.rs:1917).",
        )
    )

    # 5. LongHand [8 (RoosterDeath)] targeting a FRIENDLY Rooster on an empty tile.
    st = make_state(
        seed=940_005,
        wiz_pos=(0, 0),
        owned_artifacts=[(ART_LONG_HAND, [8])],
        active_artifacts=[0],
        animals=[
            make_actor(ROOSTER, 2, 2, hp=4, asleep=1, friendly=1),
            make_actor(FROG, 4, 4, hp=3, asleep=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_05_longhand_8_friendly_rooster",
            family=FAMILY,
            note="LongHand+8 (RoosterDeath) targets Friendly Rooster@(2,2) on empty tile: kills Friend or rejects?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:126-129 omits !friendly check and kills Friendly Rooster to collect its drop.",
        )
    )

    # 6. LongHand [12 (Riches), 13 (TheKey)] collecting the Zone's Key while locked_treasure is still locked.
    st = make_state(
        seed=940_006,
        wiz_pos=(0, 0),
        keys=2,
        treasure_pos=(4, 4),
        h_walls_inner=[(4, 4, 2)],
        v_walls_inner=[(4, 4, 2)],
        items=[ItemSave(KEY, 2, 2), ItemSave(CHEST, 4, 4)],
        owned_artifacts=[(ART_LONG_HAND, [12, 13])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 0, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_06_longhand_12_13_on_locked_zone_key",
            family=FAMILY,
            note="LongHand+12+13 collects Zone Key@(2,2) while Chest@(4,4) is locked (keys=2): keys 2->3 and score +2?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:146,153-160 unlocks via floor Key then +13 stores +1 Key (keys 2->3); verify live matches.",
        )
    )

    # 7. LongHand [8, 12] (NO +10 DeepStudy) killing Rooster standing on Book & dropping a 2nd Book (Book reveal timing!).
    st = make_state(
        seed=940_007,
        wiz_pos=(0, 0),
        deck_a=[BOOK, GEM, POTION, CHEST, BOOK],
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [0] * 5),
            ([5, 6, 7, 8, 9], 1, [0] * 5),
            ([10, 11, 12, 13, 14], 1, [0] * 5),
            ([15, 16, 17, 18, 19], 1, [0] * 5),
            ([20, 21, 22, 23, 24], 1, [0] * 5),
        ],
        items=[ItemSave(BOOK, 2, 2)],
        owned_artifacts=[(ART_LONG_HAND, [8, 12])],
        active_artifacts=[0],
        animals=[
            make_actor(ROOSTER, 2, 2, hp=4, asleep=1),
            make_actor(FROG, 4, 0, hp=3),
            make_actor(FROG, 4, 4, hp=3),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_07_longhand_8_12_rooster_on_book_two_books",
            family=FAMILY,
            note="LongHand+8+12 (no +10) kills Rooster on Book@(2,2) dropping 2nd Book w/ 2 awake Frogs",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:1377 reveals BOTH Books immediately BEFORE Shuffle(actors) (defer_book_reveal=false).",
        )
    )

    # 8. Trocar (#58 on EscapeCloak) swapping active[0] with active[2] (PersonalWand [64,65]) while owning 57/59/62!
    st = make_state(
        seed=940_008,
        wiz_pos=(2, 2),
        wiz_hp=3,
        exit_door=(5, 0),
        wands_spec=[
            ([0, 1, 2, 3, 4], 0, [1] * 5),  # 0-charge target if +57 Energy erroneously fires
            ([5, 6, 7, 8, 9], 1, [1] * 5),
            ([10, 11, 12, 13, 14], 1, [1] * 5),
            ([15, 16, 17, 18, 19], 1, [1] * 5),
            ([20, 21, 22, 23, 24], 1, [1] * 5),
            ([0, 7, 14, 16, 46], 2, [0, 0, 0, 0, 0]),  # unrevealed PersonalWand at slot 2
        ],
        owned_artifacts=[
            (ART_CLOAK, [57, 58, 59, 62]),  # slot 0: Trocar + Energy + TheExit + Heal
            (ART_HARUSPEX, []),  # slot 1: stays in middle if swap(0, 2) vs shifts if rotate!
            (ART_PERSONAL_WAND, [64, 65]),  # slot 2: active[2] target -> 3-slot reveal on front!
        ],
        active_artifacts=[0, 1, 2],
        animals=[make_actor(FROG, 4, 4, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_08_trocar_58_swap_pos2_pw_passives",
            family=FAMILY,
            note="EscapeCloak[57,58,59,62] Trocar swaps active[0] with active[2] (PersonalWand[64,65])",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_slot", "slot": 2}],
            suspect="HIGH: artifact.rs:716 uses swap(0,2)->[2,1,0] (never tested for pos>=2 vs rotate [2,0,1]) and skips 57/59/62.",
        )
    )

    # 9. RechargeLantern [16, 18] on 1-charge Savings wand whose ONLY unrevealed slot is Effect::Savings!
    st = make_state(
        seed=940_009,
        wiz_pos=(0, 0),
        gems=2,
        wands_spec=[
            ([0, 1, 2, 4, 34], 1, [1, 1, 1, 1, 0]),  # ONLY Effect::Savings (34) is unrevealed!
            ([5, 6, 7, 8, 9], 1, [1] * 5),
        ],
        owned_artifacts=[(ART_LANTERN, [16, 18])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_09_lantern_18_only_savings_unrevealed",
            family=FAMILY,
            note="RechargeLantern+16+18 (gems=2) on 1-chg Savings wand where ONLY Savings(34) is unrevealed",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_wand", "wand": 0}],
            suspect="HIGH: artifact.rs:546 spends 1 Gem BEFORE line 585 reveals Savings; live reveals Savings on drag-start so +18 should save Gem!",
        )
    )

    # 10. RechargeLantern [23 (Instant)] with protect_wand=0 armed when ONLY Animal is a SLEEPING Frog!
    st = make_state(
        seed=940_010,
        wiz_pos=(0, 0),
        action_counter=20,
        protect_wand=0,
        wands_spec=[([45, 1, 2, 3, 4], 0, [1] * 5)],
        owned_artifacts=[(ART_LANTERN, [23])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_10_lantern_23_instant_sleeper_and_protect",
            family=FAMILY,
            note="RechargeLantern+23 (Instante) with protect_wand=0 armed when ONLY animal is sleeping Frog@(4,4)",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_wand", "wand": 0}],
            suspect="HIGH: artifact.rs:1294 skips ac & keeps protect_wand when only a sleeper exists (unlike step.rs:962 animal_can_act)!",
        )
    )

    # 11. PermutationSphere [24 (Heal), 27 (Mirror), 31 (ExpensiveCover)]: 1-HP Wizard + 1-HP Shrimp mutual Thorns!
    st = make_state(
        seed=940_011,
        wiz_pos=(0, 0),
        wiz_hp=1,
        gems=1,
        tiles_spec=[(0, 0, 0, 0), (2, 2, 0, 0)],
        wands_spec=[([33, 1, 2, 3, 4], 1, [1] * 5)],
        owned_artifacts=[(ART_SPHERE, [24, 27, 31])],
        active_artifacts=[0],
        animals=[
            make_actor(SHRIMP, 2, 2, hp=1, asleep=1),
            make_actor(SHRIMP, 4, 4, hp=1, asleep=1),  # 2nd same-species foe for +27 Mirror
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_11_sphere_24_lethal_thorns_and_27_mirror",
            family=FAMILY,
            note="PermutationSphere+24+27+31 (gems=1): 1-HP Wizard on Thorns swaps w/ 1-HP Shrimp on Thorns + 2nd Shrimp",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="HIGH: artifact.rs:197-202 sets Outcome::Lost on Thorns then +24 heals hp 0->1 (zombie); live may save Wizard like Explosion+EarthHeal!",
        )
    )

    # 12. PermutationSphere [26, 27, 28, 29] on already-poisoned Frog bordered by 2 isolated walls at cap=9.
    st = make_state(
        seed=940_012,
        wiz_pos=(0, 0),
        extra_treasures_spawned=9,
        v_walls_inner=[(2, 2, 1), (3, 2, 1)],  # two isolated walls on W and E of (2,2)!
        wands_spec=[
            ([0, 1, 2, 3, 4], 0, [1] * 5),  # 0-charge cand 1 for +28 Energy
            ([5, 6, 7, 8, 9], 0, [1] * 5),  # 0-charge cand 2 for +28 Energy
            ([10, 11, 12, 13, 14], 1, [1] * 5),
        ],
        owned_artifacts=[(ART_SPHERE, [26, 27, 28, 29])],
        active_artifacts=[0],
        animals=[
            make_actor(FROG, 2, 2, hp=3, asleep=1, poison_wand=0, toxic_counter=3),
            make_actor(FROG, 4, 0, hp=3, asleep=1),  # +27 Mirror cand 1
            make_actor(FROG, 4, 4, hp=3, asleep=1),  # +27 Mirror cand 2
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_12_sphere_26_27_28_29_poison_cap9_order",
            family=FAMILY,
            note="PermutationSphere+26+27+28+29 on poisoned Frog(tc=3) w/ 2 isolated walls at cap=9, 2 Frogs, 2 empty wands",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:203-246 overwrites poison(0->6,tc=0), clamps +29 at cap=9 (vs overshoot), and fixes 27->28->29 RNG order.",
        )
    )

    # 13. Base PermutationSphere used while Wizard is ROOTED (`wiz_rooted_wand = 0`).
    st = make_state(
        seed=940_013,
        wiz_pos=(0, 0),
        wiz_rooted_wand=0,
        owned_artifacts=[(ART_SPHERE, [])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 2, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_13_sphere_while_wizard_rooted",
            family=FAMILY,
            note="Rooted Wizard (rooted_wand=0) uses PermutationSphere on Frog@(2,2): legal? clears root?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="HIGH: artifact.rs NEVER checks or clears wiz.rooted_wand; verify legality and whether root clears or persists!",
        )
    )

    # 14. FrogStatue [36, 37, 39] on 1-HP Frog standing ON floor Gem with ONLY (3,2) open holding Thorns!
    st = make_state(
        seed=940_014,
        wiz_pos=(0, 0),
        h_walls_inner=[(2, 2, 1), (2, 3, 1)],  # block N & S of (2,2)
        v_walls_inner=[(2, 2, 1)],  # block W of (2,2) -> ONLY (3,2) is open!
        tiles_spec=[(3, 2, 0, 0)],  # Thorns on the ONLY duplicate landing tile (3,2)!
        items=[ItemSave(GEM, 2, 2)],  # Floor Gem under Frog@(2,2) for +37 ("Copia as coisas.")!
        wands_spec=[
            ([33, 1, 2, 3, 4], 0, [1] * 5),  # 0-charge cand 1 for +39 Energy
            ([5, 6, 7, 8, 9], 0, [1] * 5),  # 0-charge cand 2 for +39 Energy
            ([10, 11, 12, 13, 14], 1, [1] * 5),
        ],
        owned_artifacts=[(ART_FROG_STATUE, [36, 37, 39])],
        active_artifacts=[0],
        animals=[
            make_actor(FROG, 2, 2, hp=1, asleep=1),
            make_actor(FROG, 4, 0, hp=3, asleep=1),  # +36 Mirror cand 1
            make_actor(FROG, 4, 4, hp=3, asleep=1),  # +36 Mirror cand 2
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_14_frogstatue_36_37_39_item_thorns_order",
            family=FAMILY,
            note="FrogStatue+36+37+39 on 1-HP Frog on Gem@(2,2) with only open neighbor (3,2) holding Thorns",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="HIGH: artifact.rs:287-303 ('Copia as coisas.') NEVER duplicates floor Gem on pos, skips Thorns on clone, and fixes 37->36->39 order!",
        )
    )

    # 15. Scarecrow [46 (Treasure)] placed directly onto a tile holding BOTH Thorns AND a floor Gem!
    st = make_state(
        seed=940_015,
        wiz_pos=(0, 0),
        tiles_spec=[(2, 2, 0, 0)],
        items=[ItemSave(GEM, 2, 2)],
        wands_spec=[([33, 1, 2, 3, 4], 1, [1] * 5)],
        owned_artifacts=[(ART_SCARECROW, [46])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_15_scarecrow_46_on_item_and_thorns",
            family=FAMILY,
            note="Scarecrow+46 placed onto (2,2) holding BOTH Thorns and floor Gem: legal? Thorns hits? +46 spills?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            expect_noop=True,
            suspect="VERIFIED: Scarecrow requires a completely empty tile (!actor && !item && !thorns), even without +46.",
        )
    )

    # 16. Scarecrow [45 (Explosion)] dying next to 2 1-HP Shrimps (actor-list vs spatial order) + Thorns in 3x3 blast!
    st = make_state(
        seed=940_016,
        wiz_pos=(0, 0),
        tiles_spec=[(2, 1, 0, 0)],  # Thorns inside 3x3 Moore blast of (2,2)
        wands_spec=[([33, 1, 2, 3, 4], 1, [1] * 5)],
        owned_artifacts=[(ART_SCARECROW, [45])],
        active_artifacts=[],
        animals=[
            make_actor(SHRIMP, 1, 1, hp=1, asleep=1),  # idx 1: earlier in actor list, LAST in reverse col-major!
            make_actor(SHRIMP, 3, 3, hp=1, asleep=1),  # idx 2: later in actor list, FIRST in reverse col-major!
            make_actor(SCARECROW, 2, 2, hp=1, friendly=1),  # idx 3: killed by Frog@(3,2)
            make_actor(FROG, 3, 2, hp=3),  # idx 4: kills Scarecrow -> triggers +45 Explosion
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_16_scarecrow_45_explosion_order_and_thorns",
            family=FAMILY,
            note="1-HP Scarecrow+45 dies at (2,2) w/ 1-HP Shrimps@(1,1),(3,3) & Thorns@(2,1): kill order + Thorns clear?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="HIGH: ai.rs:179-198 iterates actor-list order & never clears Thorns, unlike Effect::Explosion (step.rs:1435)!",
        )
    )

    # 17. Scarecrow [47 (Retaliation)] hit by Pass-0 Lizard(WandSleep) then Frog(WandTeleport)!
    sd17 = find_order_seed(4, lambda o: o.index(2) < o.index(3), start_seed=940_017, pre_draws=1)
    st = make_state(
        seed=sd17,
        streak=10,
        animal_upgrades=[enc_upg(4, LIZARD), enc_upg(7, FROG)] + [0] * 8,
        wiz_pos=(0, 0),
        # Orthogonal corridors: Lizard(0,2) shoots East ONLY onto Scarecrow(2,2);
        # Frog(2,4) shoots North ONLY onto Scarecrow(2,2) (neither hits the other or Wizard!).
        h_walls_inner=[(0, 2, 1), (0, 3, 1)],
        v_walls_inner=[(2, 4, 1), (3, 4, 1)],
        owned_artifacts=[(ART_SCARECROW, [47])],
        active_artifacts=[],
        animals=[
            make_actor(SCARECROW, 2, 2, hp=5, friendly=1),  # idx 1
            make_actor(LIZARD, 0, 2, hp=2),  # idx 2: acts FIRST -> WandSleep (4) on Scarecrow
            make_actor(FROG, 2, 4, hp=3),  # idx 3: acts SECOND -> WandTeleport (7) on sleeping Scarecrow
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_17_scarecrow_47_wandsleep_and_wandteleport",
            family=FAMILY,
            note="Scarecrow+47 (Retaliacao) hit by Pass-0 WandSleep(Lizard) then WandTeleport(Frog)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="ai.rs:514,665 triggers +47 Retaliation on non-damaging WandSleep & WandTeleport (even post-teleport & asleep).",
        )
    )

    # 18. Mushrooms [50 (Toxic), 51 (Sleep), 54 (Heal)] hitting wounded Friend + poisoned Friend + poisoned Foe + Wizard!
    st = make_state(
        seed=940_018,
        wiz_pos=(2, 1),
        wiz_hp=3,
        owned_artifacts=[(ART_MUSHROOMS, [50, 51, 54])],
        active_artifacts=[0],
        animals=[
            make_actor(FROG, 1, 1, hp=1, friendly=1),  # wounded Friend: spared from 50+51?
            make_actor(FROG, 1, 2, hp=2, friendly=1, poison_wand=0, toxic_counter=3),  # poisoned Friend: cured?
            make_actor(FROG, 3, 1, hp=3),  # Hostile bridge to (4,1)
            make_actor(FROG, 4, 1, hp=3, poison_wand=0, toxic_counter=3),  # poisoned Foe far from Wizard/Friends
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_18_mushrooms_50_51_54_friends_and_poisoned",
            family=FAMILY,
            note="Mushrooms+50+51+54 hits wounded Friend, poisoned Friend, poisoned Foe, and wounded Wizard",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 1, "y": 1}],
            suspect="HIGH: artifact.rs:459-471 spares Friends from +50/+51, never cures Friend Toxic, and overwrites Foe poison_wand/tc!",
        )
    )

    # 19. Mushrooms [54 (Heal)] (WITHOUT +49) directly targeting Wizard's own tile (2,2) adj to Hostile Frog!
    st = make_state(
        seed=940_019,
        wiz_pos=(2, 2),
        wiz_hp=3,
        owned_artifacts=[(ART_MUSHROOMS, [54])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 3, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_19_mushrooms_54_direct_target_wizard",
            family=FAMILY,
            note="Mushrooms+54 (no +49) directly targets Wizard@(2,2) adj to Frog@(3,2): rejected or valid start?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            expect_noop=True,
            suspect="HIGH: artifact.rs:367 checks is_animal_at(pos) instead of is_valid_node(pos) for start tile even with +54!",
        )
    )

    # 20. Mushrooms [49 (ExpensiveConnect), 54 (Heal)] on empty (2,2) adj ONLY to Wizard + Scarecrow (ZERO Animals!).
    st = make_state(
        seed=940_020,
        wiz_pos=(2, 1),
        wiz_hp=3,
        gems=2,
        owned_artifacts=[(ART_MUSHROOMS, [49, 54])],
        active_artifacts=[0],
        animals=[make_actor(SCARECROW, 2, 3, hp=3, friendly=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_20_mushrooms_49_54_wiz_scarecrow_zero_animals",
            family=FAMILY,
            note="Mushrooms+49+54 (gems=2) targets empty (2,2) adj ONLY to Wizard & Scarecrow (0 Animals on board!)",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:375-385,429 permits 0-Animal Mushroom cast between Wizard & Scarecrow, spending 1 Gem and healing both.",
        )
    )

    # 21. Mushrooms [53 (Treasure of Five)] at cap=9 hitting 4 Frogs + 1-HP Rooster (Rooster drop pushes 9->10!).
    st = make_state(
        seed=940_021,
        wiz_pos=(0, 0),
        extra_treasures_spawned=9,
        owned_artifacts=[(ART_MUSHROOMS, [53])],
        active_artifacts=[0],
        animals=[
            make_actor(FROG, 2, 2, hp=3, asleep=1),
            make_actor(FROG, 1, 2, hp=3, asleep=1),
            make_actor(FROG, 3, 2, hp=3, asleep=1),
            make_actor(FROG, 2, 1, hp=3, asleep=1),
            make_actor(ROOSTER, 2, 3, hp=1, asleep=1),  # dies before +53 -> pushes cap 9->10!
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_21_mushrooms_53_cap9_1hp_rooster_order",
            family=FAMILY,
            note="Mushrooms+53 at cap=9 hits 4 Frogs + 1-HP Rooster: Rooster drop blocks +53 (10) vs +53 overshoots (14)?",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_tile", "x": 2, "y": 2}],
            suspect="artifact.rs:462 kills Rooster BEFORE line 487 checks extra_treasures<10 (suppressing all 5 +53 drops vs overshoot 9->14).",
        )
    )

    # 22. EscapeCloak sitting at active[1] (behind Haruspex at active[0]) with 2 adjacent awake Foes!
    st = make_state(
        seed=940_022,
        wiz_pos=(2, 1),
        wiz_hp=5,
        owned_artifacts=[(ART_HARUSPEX, []), (ART_CLOAK, [])],
        active_artifacts=[0, 1],  # Cloak is NOT at active[0]!
        animals=[
            make_actor(SHRIMP, 1, 2, hp=1),
            make_actor(SHRIMP, 3, 2, hp=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_22_cloak_active1_no_passive_trigger",
            family=FAMILY,
            note="EscapeCloak at active[1] (behind Haruspex) w/ 2 adjacent awake Shrimps: must NOT trigger passively",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="artifact.rs:756 checks only active[0]; verifies EscapeCloak at active[1] stays inactive.",
        )
    )

    # 23. EscapeCloak at active[0] with 2 adjacent awake Foes where Foe #1 is ALSO adjacent to Scarecrow!
    st = make_state(
        seed=940_023,
        wiz_pos=(2, 1),
        wiz_hp=5,
        owned_artifacts=[(ART_CLOAK, []), (ART_SCARECROW, [])],
        active_artifacts=[0],
        animals=[
            make_actor(SCARECROW, 3, 3, hp=5, friendly=1),
            make_actor(FROG, 2, 3, hp=3),  # open-adj to BOTH Wizard(2,2) AND Scarecrow(3,3) -> attacks Scarecrow!
            make_actor(FROG, 1, 2, hp=3),  # open-adj ONLY to Wizard(2,2)
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_23_cloak_2foes_one_adj_scarecrow",
            family=FAMILY,
            note="EscapeCloak at active[0] w/ 2 adj Frogs where Frog@(2,3) also borders Scarecrow@(3,3)",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="HIGH: artifact.rs:771 counts adj_foes=2 without excluding Scarecrow-redirected foes, triggering Cloak for 1 attacker!",
        )
    )

    # 24. EscapeCloak [56, 60, 61, 62] at hp=2, gems=1: Pass-0 WandAttack drops hp 2->1 + 1 adj awake Ghost!
    st = make_state(
        seed=940_024,
        streak=5,
        animal_upgrades=[enc_upg(0, LIZARD)] + [0] * 9,  # Lizard = WandAttack (0)
        wiz_pos=(1, 1),
        wiz_hp=2,
        gems=1,
        owned_artifacts=[(ART_CLOAK, [56, 60, 61, 62])],
        active_artifacts=[0],
        animals=[
            make_actor(LIZARD, 4, 2, hp=2),  # Pass 0 WandAttack West drops Wizard hp 2->1!
            make_actor(GHOST, 1, 3, hp=1),  # ONLY 1 adj foe to Wizard(1,2) -> tests Pass-0 Amuleto + Ghost shuffle!
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_24_cloak_56_pass0_hp2_to_1_ghost_60_61_62",
            family=FAMILY,
            note="EscapeCloak+56+60+61+62 (hp=2, gems=1): Pass-0 WandAttack drops hp 2->1 before 1 adj Ghost acts",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "south"}],
            suspect="ai.rs:1475 checks EscapeCloak+56 AFTER Pass-0 WandAttack (hp 2->1) and omits Ghost post-attack shuffle at ai.rs:946.",
        )
    )

    # 25. PersonalWand casting LAST charge (1->0) w/ Energy+Savings while EscapeCloak sits at active[1] & 2 adj Foes!
    st = make_state(
        seed=940_025,
        wiz_pos=(0, 2),
        wiz_hp=5,
        wands_spec=[
            ([0, 1, 2, 3, 4], 0, [1] * 5),  # 0-charge target for PersonalWand Energy(18) on col 0!
            ([5, 6, 7, 8, 9], 1, [1] * 5),
            ([10, 11, 12, 13, 14], 1, [1] * 5),
            ([15, 16, 17, 18, 19], 1, [1] * 5),
            ([20, 21, 22, 23, 24], 1, [1] * 5),
            ([18, 34, 7, 8, 9], 1, [0, 0, 1, 0, 0]),  # PersonalWand: 1 charge left, Energy(18) + Savings(34)!
        ],
        owned_artifacts=[(ART_PERSONAL_WAND, []), (ART_CLOAK, [])],
        active_artifacts=[0, 1],
        animals=[
            make_actor(SHRIMP, 1, 2, hp=1),
            make_actor(SHRIMP, 0, 3, hp=1),
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_25_pw_last_charge_energy_and_cloak_active1",
            family=FAMILY,
            note="PersonalWand (chg=1, Energy+Savings) casts north w/ EscapeCloak at active[1] & 2 adj Shrimps",
            before=encode_save(st),
            actions=[{"kind": "cast_personal_wand", "dir": "north"}],
            suspect="HIGH: artifact.rs:731-740 pops PersonalWand AFTER step_cast/run_animal_phase, blocking EscapeCloak from sliding into active[0]!",
        )
    )

    # 26. TrashRod [73 (Forget), 74 (TheExit), 77 (ExpensiveRecycle), 78 (Instant)] on entrance (0,0) restoring PW(64,68)!
    st = make_state(
        seed=940_026,
        wiz_pos=(0, 0),
        entrance=(-1, 0),  # Wizard is standing ON Entrance (-1, 0)!
        exit_door=(5, 4),
        gems=2,
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [1, 1, 1, 1, 1]),  # slot (0,0) REVEALED for +73 Forget!
            ([5, 6, 7, 8, 9], 1, [1] * 5),
            ([10, 11, 12, 13, 14], 1, [1] * 5),
            ([15, 16, 17, 18, 19], 1, [1] * 5),
            ([20, 21, 22, 23, 24], 1, [1] * 5),
            ([0, 7, 14, 16, 46], 0, [0, 0, 0, 0, 0]),  # discarded PersonalWand (0 chg, 0 rev)
        ],
        owned_artifacts=[
            (ART_PERSONAL_WAND, [64, 68]),  # slot 0: restored target -> 0->3 chg & 2-slot reveal
            (ART_HARUSPEX, []),  # slot 1: discarded cand 1 for +77
            (ART_LONG_HAND, []),  # slot 2: discarded cand 2 for +77
            (ART_TRASH_ROD, [73, 74, 77, 78]),  # slot 3: active[0]
        ],
        active_artifacts=[3],
        animals=[make_actor(FROG, 4, 4, hp=3)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_26_trashrod_73_74_77_78_entrance_and_pw",
            family=FAMILY,
            note="TrashRod+73+74+77+78 restores PW(64,68) + 2nd random discarded w/ Wizard ON entrance (0,0)",
            before=encode_save(st),
            actions=[{"kind": "use_artifact_slot", "slot": 0}],
            suspect="HIGH: artifact.rs:1544 move_exit_to_wizard overwrites entrance (-1,0) AND fixes 77->pw_reveal->73 RNG draw order!",
        )
    )

    # 27. SecretDoor entry w/ discarded PersonalWand[64,68] (0 rev) + FollowNextZone Frog + Scarecrow+44 + gems=5!
    st = make_state(
        seed=940_027,
        streak=5,
        animal_upgrades=[enc_upg(19, FROG)] + [0] * 9,  # Frog = FollowNextZone (19)
        keys=5,
        gems=5,
        secret_door=(2, -1),
        wiz_pos=(2, 0),
        wands_spec=[
            ([0, 1, 2, 3, 4], 1, [1] * 5),
            ([5, 6, 7, 8, 9], 1, [1] * 5),
            ([10, 11, 12, 13, 14], 1, [1] * 5),
            ([15, 16, 17, 18, 19], 1, [1] * 5),
            ([20, 21, 22, 23, 24], 1, [1] * 5),
            ([0, 7, 14, 16, 46], 0, [0, 0, 0, 0, 0]),  # discarded PersonalWand (0 chg, 0 rev)
        ],
        owned_artifacts=[
            (ART_PERSONAL_WAND, [64, 68]),  # slot 0: ONLY unmaxed slot (already has 64 & 68!)
            (ART_SCARECROW, [40, 41, 42, 44]),  # slot 1: maxed Scarecrow+44 at active[0]
        ],
        active_artifacts=[1],
        animals=[
            make_actor(FROG, 3, 3, hp=3),  # FollowNextZone (19)
            make_actor(SCARECROW, 1, 1, hp=5, friendly=1),  # Scarecrow+44
        ],
    )
    cases.append(
        FuzzCase(
            id="rt_art_27_secret_door_pw64_68_follow_gems5_chain",
            family=FAMILY,
            note="Enter SecretDoor(keys=5,gems=5) w/ Follow Frog, Scarecrow+44, discarded PW[64,68] -> pick Savings",
            before=encode_save(st),
            actions=[
                {"kind": "move", "dir": "north"},
                {"kind": "choose_modal", "choice": 1},
            ],
            suspect="QUAD BUG: (1) enter_secret_door skips Follow/Scarecrow+44, (2) modal hardcodes [64,68] vs [65,69], (3) +68 skips pw_reveal at active[0], (4) Step 2 skips check_five_gem_offer!",
        )
    )

    # 28. SecretDoor entry right after FrogStatue+38 TimeWarps a Frog AND a Gem (same session, 0 cold shimmers!).
    st = make_state(
        seed=940_028,
        keys=5,
        secret_door=(2, -1),
        wiz_pos=(2, 0),
        items=[ItemSave(GEM, 2, 2)],
        owned_artifacts=[(ART_FROG_STATUE, [38])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 2, 2, hp=3, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_28_secret_door_warped_actors_and_items",
            family=FAMILY,
            note="FrogStatue+38 warps Frog & Gem@(2,2), then Wizard enters SecretDoor(keys=5): materialize in SecretRoom?",
            before=encode_save(st),
            actions=[
                {"kind": "use_artifact_tile", "x": 2, "y": 2},
                {"kind": "move", "dir": "north"},
            ],
            suspect="HIGH: artifact.rs:819-876 enter_secret_door NEVER materializes warped_actors/warped_items inside SecretRoom!",
        )
    )

    # 29. Exiting a SecretRoom from Zone 1 (`zone=0, in_secret_room=1`) with a queued warped Friend Frog!
    st = make_state(
        seed=940_029,
        zone=0,
        in_secret_room=1,
        entrance=(-1, 0),
        exit_door=(5, 0),
        wiz_pos=(4, 0),
        deck_a=[GEM, POTION, BOOK, CHEST, GEM],
        remaining_themes=[CHEST, GEM, POTION, BOOK],
        warped_actors=[make_actor(FROG, 2, 2, hp=3, friendly=1)],
        animals=[make_actor(GHOST, 0, 4, hp=1, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_29_secret_room_exit_zone1_warped",
            family=FAMILY,
            note="Exit Zone-1 SecretRoom (zone=0, in_secret_room=1) w/ warped Friend Frog: advances zone 0->1?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="HIGH (0% prior coverage!): step.rs:465-491 exits SecretRoom directly to zone+1 clearing in_secret_room & materializing warped_actors.",
        )
    )

    # 30. Exiting a SecretRoom from Zone 5 (`zone=4, in_secret_room=1`): wins the Game or generates another Zone?!
    st = make_state(
        seed=940_030,
        zone=4,
        in_secret_room=1,
        score=25,
        gems=3,
        keys=2,
        entrance=(-1, 0),
        exit_door=(5, 0),
        wiz_pos=(4, 0),
        animals=[make_actor(GHOST, 0, 4, hp=1, asleep=1)],
    )
    cases.append(
        FuzzCase(
            id="rt_art_30_secret_room_exit_zone5_victory",
            family=FAMILY,
            note="Exit Zone-5 SecretRoom (zone=4, in_secret_room=1): triggers Victory (Outcome::Won) or next room?",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "east"}],
            suspect="HIGH (0% prior coverage!): step.rs:450 treats zone>=4 && in_secret_room==1 exit as immediate Game Victory!",
        )
    )

    # 31. SecretDoor upgrade offer excludes `.monkeystate` Section 8 `offered_upgrades` ([36, 34]) and appends new pair!
    st = make_state(
        seed=940_328,
        keys=5,
        secret_door=(2, -1),
        wiz_pos=(2, 0),
        owned_artifacts=[(ART_FROG_STATUE, [36])],
        active_artifacts=[0],
        animals=[make_actor(FROG, 4, 4, hp=3, asleep=1)],
    )
    st.extra_8 = [2, 36, 34]
    cases.append(
        FuzzCase(
            id="rt_art_31_offered_upgrades_section8_exclusion",
            family=FAMILY,
            note="SecretDoor upgrade offer excludes Section 8 offered_upgrades ([36,34]) and records both newly offered IDs",
            before=encode_save(st),
            actions=[{"kind": "move", "dir": "north"}],
            suspect="Section 8 `offered_upgrades` bitmask excludes BOTH chosen and declined offers across the Streak.",
        )
    )

    return cases


get_cases = build_cases


if __name__ == "__main__":
    all_cases = build_cases()
    print(f"Generated {len(all_cases)} red-team artifact/modal adversarial cases.")
