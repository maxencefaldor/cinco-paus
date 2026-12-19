"""Continuous Unsynced Live Streak-50 GOFAI + Adversarial Differential Fuzzer.

Drives official `CincoPaus.app` (v1.10 / 1.91) across multi-Zone and multi-Game
Streak-50 trajectories WITHOUT re-syncing `cinco-core` mid-trajectory, so even a
single 1-bit PRNG or hidden-field drift cascades and is caught immediately.

Safety:
  - Verifies `spec/oracle_cases/user_live_save_backup_20261216.plist` upfront.
  - ALWAYS restores the live plist byte-for-byte from that backup in `finally`
    and validates with `cmp` + `plutil -lint`.
  - Saves minimal reproducible divergence traces to `spec/traces/fuzz_streak_*.json`
    (clean `.monkeystate` strings only; zero personal plist keys).
"""

from __future__ import annotations

import argparse
import collections
import dataclasses
import json
import pathlib
import plistlib
import random
import shutil
import subprocess
import sys
import time
from typing import Any

REPO = pathlib.Path("/Users/mf1022/cinco-paus")
SCRIPTS_DIR = REPO / "scripts"
TRACES_DIR = REPO / "spec/traces"
USER_BACKUP = REPO / "spec/oracle_cases/user_live_save_backup_20261216.plist"
LIVE_PLIST = (
    pathlib.Path.home()
    / "Library/Containers/com.mightyvision.cinco/Data/Library/Preferences/com.mightyvision.cinco.plist"
)

if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import cinco_paus  # noqa: E402
import differential_fuzzer  # noqa: E402
import oracle  # noqa: E402


# ---------------------------------------------------------------------------
# Plist Safety & Screen-Lock Check
# ---------------------------------------------------------------------------


def verify_backup() -> None:
    if not USER_BACKUP.exists():
        raise FileNotFoundError(f"Mandatory user backup missing: {USER_BACKUP}")
    subprocess.run(["plutil", "-lint", str(USER_BACKUP)], check=True, stdout=subprocess.DEVNULL)


def restore_user_plist() -> None:
    oracle.quit_app()
    orig_ms = plistlib.loads(USER_BACKUP.read_bytes())[".monkeystate"]
    oracle.write_state(orig_ms)
    time.sleep(0.3)
    shutil.copy2(USER_BACKUP, LIVE_PLIST)
    subprocess.run(["cmp", str(USER_BACKUP), str(LIVE_PLIST)], check=True)
    subprocess.run(["plutil", "-lint", str(LIVE_PLIST)], check=True, stdout=subprocess.DEVNULL)
    print("[SAFE] Restored live plist byte-for-byte (cmp + plutil OK).", flush=True)


def is_screen_locked() -> bool:
    out = subprocess.check_output(
        [
            "swift",
            "-e",
            'import CoreGraphics; let d = CGSessionCopyCurrentDictionary() as? [String: Any] ?? [:]; print(d["CGSSessionScreenIsLocked"] ?? 0)',
        ],
        text=True,
    ).strip()
    return out not in ("0", "false", "False", "")


# ---------------------------------------------------------------------------
# Rich Streak-50 Scenario Bank (All 10 Artifacts, 80 Upgrades, 20 Animal Upgrades)
# ---------------------------------------------------------------------------


@dataclasses.dataclass
class Streak50Scenario:
    id: str
    description: str
    monkeystate: str


def _valid_animal_upgrades(pairs: list[tuple[int, int]]) -> list[int]:
    """Encode 10 `(species, upgrade_kind)` entries as `kind * 5 + species`."""
    assert len(pairs) == 10
    return [kd * 5 + sp for sp, kd in pairs]


def build_streak50_scenarios() -> list[Streak50Scenario]:
    """Construct 12 high-interaction Streak-50 scenarios covering every subsystem."""
    scenarios: list[Streak50Scenario] = []

    # 1. Game 50 (streak=49) Zone 1: Haruspex+2/3/6, MonsterRepellent, RechargeLantern+19,
    #    KeyRing, TrashRod+73/77/79; Secret Door open on Zone 1; gems=4 (1 gem -> 5-Gem modal!).
    st1 = differential_fuzzer.make_state(
        seed=500_001,
        zone=0,
        streak=49,
        streak_score=48_500,
        gems=4,
        keys=3,
        entrance=(-1, 2),
        exit_door=(5, 2),
        secret_door=(2, -1),
        treasure_pos=(4, 4),
        h_walls_inner=[(1, 2, 1), (3, 3, 1), (4, 4, 2)],
        v_walls_inner=[(2, 1, 1), (4, 4, 2)],
        tiles_spec=[(1, 1, 0, 1), (3, 2, -1, 1)],
        wands_spec=[
            ([0, 22, 33, 41, 46], 2, [1, 0, 1, 0, 0]),  # Attack, Sleep, Thorns, Wrap, Identify
            ([1, 26, 30, 39, 13], 1, [0, 1, 0, 0, 1]),  # Fire, Toxic, Build, Golden, ExactTarget
            ([2, 23, 31, 40, 44], 1, [0, 0, 1, 0, 0]),  # Debris, Polymorph, Demolition, Penet, Instant
            ([3, 25, 27, 42, 47], 1, [1, 1, 0, 0, 0]),  # Explosion, Drain, TimeWarp, Reflect, Forget
            ([6, 15, 29, 36, 45], 1, [0, 0, 0, 0, 1]),  # Mask, NewShrimp, Add, LostTreas, Protect
            ([0, 26, 33, 40, 49], 3, [1, 0, 0, 0, 0]),  # PersonalWand
        ],
        wiz_pos=(0, 2),
        wiz_hp=5,
        animals=[
            differential_fuzzer.make_actor(0, 2, 2, hp=1),  # Shrimp (W:Atk + T:Ghst)
            differential_fuzzer.make_actor(1, 3, 1, hp=1),  # Ghost  (W:Col + T:2x)
            differential_fuzzer.make_actor(2, 2, 3, hp=2),  # Lizard (W:Shr + T:Phas)
            differential_fuzzer.make_actor(3, 4, 1, hp=3),  # Frog   (W:Tox + T:Fol)
            differential_fuzzer.make_actor(4, 3, 4, hp=4),  # Rooster(W:Slp + T:TPAt)
        ],
        items=[differential_fuzzer.ItemSave(0, 1, 3), differential_fuzzer.ItemSave(1, 1, 2), differential_fuzzer.ItemSave(1, 4, 4)],
        owned_artifacts=[
            (0, [2, 3, 6]),    # Haruspex: Esquecer + Arquivo + Terremoto (3 upgs -> upgradable!)
            (1, [8, 12]),      # MonsterRepellent (2 upgs)
            (2, [16, 19]),     # RechargeLantern + Embaralhar 19 (2 upgs)
            (3, [24, 26, 30]), # KeyRing (3 upgs)
            (9, [73, 77, 79]), # TrashRod: Esquecer + ReciclarCaro + Embaralhar 79 (3 upgs)
        ],
        active_artifacts=[0, 1, 3, 2, 4],
        artifact_deck_perm=[0, 1, 2, 3, 9, 4, 5, 6, 7, 8],
        animal_upgrades=_valid_animal_upgrades([
            (0, 0), (1, 8), (2, 3), (3, 2), (4, 4),
            (0, 10), (1, 15), (2, 11), (3, 19), (4, 16),
        ]),
        remaining_themes=[2, 3, 4, 1],
        deck_a=[1, 2, 3, 4],
        tail=0,
    )
    scenarios.append(Streak50Scenario("s50_z1_haruspex_modal_secret", "Game 50 Zone 1: Haruspex+2/3/6, Secret Door, 4 Gems, W:Atk/Col/Shr/Tox/Slp", differential_fuzzer.encode_save(st1)))

    # 2. Game 50 (streak=49) Zone 1: FrogStatue, Scarecrow+44, TeleportRing, TimeAmulet, PersonalWand+64/68/69
    #    with warped_actor + warped_item + Friendly Ghost + Scarecrow!
    st2 = differential_fuzzer.make_state(
        seed=500_002,
        zone=0,
        streak=49,
        streak_score=49_100,
        gems=4,
        keys=4,
        entrance=(-1, 0),
        exit_door=(5, 4),
        secret_door=(4, -1),
        treasure_pos=(4, 2),
        h_walls_inner=[(2, 2, 1), (4, 2, 2)],
        v_walls_inner=[(1, 1, 1), (4, 2, 2)],
        tiles_spec=[(2, 1, 1, 0), (1, 3, 2, 1)],
        wands_spec=[
            ([0, 20, 25, 34, 48], 2, [0, 0, 1, 0, 0]),  # Attack, Teleport, Drain, Savings, ExpensiveKill
            ([5, 6, 21, 35, 43], 1, [0, 1, 0, 0, 0]),   # ShrimpCocktail, Mask, TpOther, Coll, ShortBeam
            ([7, 8, 22, 37, 46], 1, [0, 0, 1, 0, 0]),   # LizDeath, FrogDeath, Sleep, HidTreas, Identify
            ([10, 11, 24, 32, 38], 1, [0, 0, 0, 1, 0]), # FinishOff, Goliath, Duplicate, TheExit, ThePillar
            ([14, 16, 17, 28, 49], 1, [1, 0, 0, 0, 0]), # Blood, EarthHeal, StrongRightArm, Mirror, Quake
            ([0, 22, 26, 33, 41], 4, [1, 1, 0, 0, 0]),  # PersonalWand (4 charges, 2 revealed!)
        ],
        wiz_pos=(0, 0),
        wiz_hp=4,
        animals=[
            differential_fuzzer.make_actor(0, 2, 0, hp=1),               # Shrimp (W:Heal + T:Stop)
            differential_fuzzer.make_actor(1, 1, 2, hp=1, friendly=1),   # Friendly Ghost (W:Fgt + T:Shy)
            differential_fuzzer.make_actor(2, 3, 2, hp=2),               # Lizard (W:Root + T:Eat)
            differential_fuzzer.make_actor(3, 2, 4, hp=3),               # Frog   (W:DscA + T:Prc)
            differential_fuzzer.make_actor(4, 4, 3, hp=4),               # Rooster(W:Atk  + T:2Chg)
            differential_fuzzer.make_actor(5, 1, 1, hp=4),               # Scarecrow!
        ],
        warped_actors=[differential_fuzzer.make_actor(0, 3, 3, hp=1)],
        warped_items=[differential_fuzzer.ItemSave(1, 2, 2)],
        items=[differential_fuzzer.ItemSave(0, 0, 3), differential_fuzzer.ItemSave(1, 1, 0), differential_fuzzer.ItemSave(2, 4, 2)],
        owned_artifacts=[
            (8, [64, 65, 68, 69]), # PersonalWand (4/4 MAXED!)
            (4, [32, 35]),         # FrogStatue (2 upgs)
            (5, [40, 44]),         # Scarecrow + TimeWarp 44 (2 upgs)
            (6, [48, 52, 54]),     # TeleportRing (3 upgs)
            (7, [56, 61]),         # TimeAmulet (2 upgs)
        ],
        active_artifacts=[0, 1, 2, 3, 4],
        artifact_deck_perm=[8, 4, 5, 6, 7, 0, 1, 2, 3, 9],
        animal_upgrades=_valid_animal_upgrades([
            (0, 1), (1, 5), (2, 6), (3, 9), (4, 0),
            (0, 13), (1, 18), (2, 12), (3, 14), (4, 17),
        ]),
        remaining_themes=[1, 3, 4, 2],
        deck_a=[2, 1, 4, 3],
        tail=0,
    )
    scenarios.append(Streak50Scenario("s50_z1_pw_scarecrow_warped", "Game 50 Zone 1: PersonalWand/FrogStatue/Scarecrow/TpRing/TimeAmulet + Warped + Friend", differential_fuzzer.encode_save(st2)))

    # 3. Game 48 (streak=47) Zone 2: All 5 artifacts MAXED (4/4 upgs!) + 4 Gems -> tests [25,-1,-1,0] Treasure Choice modal!
    st3 = differential_fuzzer.make_state(
        seed=500_003,
        zone=1,
        streak=47,
        streak_score=46_200,
        gems=4,
        keys=5,
        entrance=(-1, 4),
        exit_door=(5, 0),
        secret_door=(-4, -4),
        treasure_pos=(3, 1),
        h_walls_inner=[(2, 3, 1), (3, 1, 2)],
        v_walls_inner=[(3, 2, 1), (3, 1, 2)],
        tiles_spec=[(2, 2, 0, 1)],
        wands_spec=[
            ([0, 1, 25, 26, 33], 2, [1, 1, 1, 0, 0]),
            ([3, 12, 18, 29, 41], 1, [0, 0, 0, 1, 0]),
            ([4, 15, 20, 31, 46], 1, [0, 1, 0, 0, 0]),
            ([9, 19, 22, 34, 45], 1, [0, 0, 1, 0, 0]),
            ([13, 23, 27, 39, 44], 1, [0, 0, 0, 0, 1]),
            ([0, 1, 3, 25, 40], 6, [1, 1, 1, 1, 1]),
        ],
        wiz_pos=(0, 4),
        wiz_hp=5,
        animals=[
            differential_fuzzer.make_actor(0, 1, 3, hp=1),
            differential_fuzzer.make_actor(1, 2, 1, hp=1),
            differential_fuzzer.make_actor(2, 3, 3, hp=2),
            differential_fuzzer.make_actor(3, 4, 2, hp=3),
            differential_fuzzer.make_actor(4, 4, 4, hp=4),
        ],
        items=[differential_fuzzer.ItemSave(0, 1, 4), differential_fuzzer.ItemSave(1, 0, 3), differential_fuzzer.ItemSave(3, 3, 1)],
        owned_artifacts=[
            (0, [0, 1, 2, 3]),
            (2, [16, 17, 18, 19]),
            (6, [48, 49, 50, 51]),
            (8, [64, 65, 68, 69]),
            (9, [72, 73, 74, 79]),
        ],
        active_artifacts=[0, 2, 3, 1, 4],
        artifact_deck_perm=[0, 2, 6, 8, 9, 1, 3, 4, 5, 7],
        animal_upgrades=_valid_animal_upgrades([
            (0, 7), (1, 1), (2, 8), (3, 4), (4, 2),
            (0, 16), (1, 11), (2, 15), (3, 13), (4, 19),
        ]),
        remaining_themes=[3, 4, 1],
        deck_a=[4, 3, 2, 1],
        tail=3,
    )
    scenarios.append(Streak50Scenario("s48_z2_maxed_arts_treasure_modal", "Game 48 Zone 2: All 5 Artifacts Maxed -> 5-Gem Treasure Choice Modal + W:TP/Col/Slp/Tox", differential_fuzzer.encode_save(st3)))

    # 4. Game 47 (streak=46) Zone 4 -> Zone 5 -> Victory! Tests multi-Zone + Victory transition with 3 owned arts (5-Gem NEW ARTIFACT modal!)
    st4 = differential_fuzzer.make_state(
        seed=500_004,
        zone=3,
        streak=46,
        streak_score=44_000,
        gems=4,
        keys=3,
        entrance=(-1, 1),
        exit_door=(5, 1),
        secret_door=(2, 5),
        treasure_pos=(4, 3),
        h_walls_inner=[(2, 2, 1)],
        v_walls_inner=[(3, 1, 1)],
        wands_spec=[
            ([0, 2, 22, 31, 40], 2, [1, 0, 1, 1, 0]),
            ([1, 5, 25, 33, 46], 2, [0, 0, 1, 0, 0]),
            ([3, 10, 26, 35, 42], 2, [0, 0, 0, 0, 0]),
            ([6, 14, 20, 39, 44], 1, [0, 0, 0, 0, 0]),
            ([7, 16, 27, 36, 48], 1, [0, 0, 0, 0, 0]),
            ([0, 25, 26, 41, 46], 3, [1, 0, 0, 0, 0]),
        ],
        wiz_pos=(0, 1),
        wiz_hp=5,
        animals=[
            differential_fuzzer.make_actor(0, 2, 1, hp=1),
            differential_fuzzer.make_actor(2, 3, 2, hp=2),
            differential_fuzzer.make_actor(3, 4, 0, hp=3),
            differential_fuzzer.make_actor(4, 3, 4, hp=4),
        ],
        items=[differential_fuzzer.ItemSave(0, 1, 2), differential_fuzzer.ItemSave(1, 1, 1), differential_fuzzer.ItemSave(4, 4, 3)],
        owned_artifacts=[
            (3, [24, 25]),     # KeyRing
            (5, [40, 44]),     # Scarecrow + 44
            (9, [72, 75, 77]), # TrashRod + 75/77
        ],
        active_artifacts=[0, 1, 2],
        artifact_deck_perm=[3, 5, 9, 0, 1, 2, 4, 6, 7, 8],
        animal_upgrades=_valid_animal_upgrades([
            (0, 5), (1, 6), (2, 7), (3, 3), (4, 8),
            (0, 14), (1, 17), (2, 10), (3, 16), (4, 15),
        ]),
        remaining_themes=[4],
        deck_a=[1, 3, 2, 4],
        tail=3,
    )
    scenarios.append(Streak50Scenario("s47_z4_new_art_modal_to_victory", "Game 47 Zone 4->5: 3 owned arts + 4 Gems -> New Artifact Modal + Secret Room + Victory", differential_fuzzer.encode_save(st4)))

    # 5-8. Procedurally generated varied Streak-50 Zone-1 boards (using Environment + injecting Streak-50 kit)
    art_kits = [
        ([(0, [0, 4, 5]), (4, [33, 36]), (6, [50, 53]), (7, [58, 62]), (9, [74, 78])], [0, 1, 2, 3, 4]),
        ([(1, [9, 11, 14]), (2, [17, 20, 22]), (5, [41, 43]), (8, [64, 68, 70]), (9, [76, 79])], [3, 0, 1, 2, 4]),
        ([(0, [1, 3]), (3, [27, 29, 31]), (4, [34, 38]), (6, [51, 55]), (7, [57, 60, 63])], [0, 1, 2, 3, 4]),
        ([(1, [10, 13, 15]), (2, [18, 21, 23]), (5, [42, 45, 47]), (8, [64, 66, 68]), (9, [72, 77])], [3, 0, 1, 2, 4]),
    ]
    upg_kits = [
        _valid_animal_upgrades([(0, 0), (1, 7), (2, 3), (3, 9), (4, 2), (0, 17), (1, 15), (2, 11), (3, 19), (4, 18)]),
        _valid_animal_upgrades([(0, 6), (1, 8), (2, 0), (3, 4), (4, 9), (0, 10), (1, 16), (2, 14), (3, 12), (4, 15)]),
        _valid_animal_upgrades([(0, 1), (1, 5), (2, 7), (3, 2), (4, 3), (0, 13), (1, 19), (2, 16), (3, 17), (4, 11)]),
        _valid_animal_upgrades([(0, 7), (1, 0), (2, 8), (3, 3), (4, 4), (0, 15), (1, 18), (2, 17), (3, 10), (4, 12)]),
    ]
    for idx in range(4):
        base_environment = cinco_paus.Environment(
            seed=510_100 + idx * 77,
            observation_mode="omniscient",
        )
        s_sum = base_environment.summary()
        # Generate a fresh Zone-1 board by grabbing wands & layout cleanly via make_state
        rng_loc = random.Random(510_100 + idx)
        wands_s = []
        for wi in range(5):
            es = [e for e, _ in s_sum["wands"][wi]["slots"]]
            wands_s.append((es, 2, [1 if rng_loc.random() < 0.4 else 0 for _ in range(5)]))
        wands_s.append(([0, 22, 25, 26, 40], 3, [1, 0, 0, 0, 0]))
        owned_a, active_a = art_kits[idx]
        used_ids = [a for a, _ in owned_a]
        deck_p = used_ids + [a for a in range(10) if a not in used_ids]
        st_k = differential_fuzzer.make_state(
            seed=520_000 + idx * 1009,
            zone=0,
            streak=45 + idx,
            streak_score=45_000 + idx * 1100,
            gems=3 + (idx % 2),
            keys=2 + (idx % 3),
            entrance=(-1, idx % 5),
            exit_door=(5, (idx + 2) % 5),
            secret_door=(2, -1) if idx % 2 == 0 else (-4, -4),
            treasure_pos=(4, (idx + 3) % 5),
            h_walls_inner=[(1, 2, 1), (3, 3, 1)],
            v_walls_inner=[(2, 2, 1), (4, 1, 1)],
            tiles_spec=[(2, 2, 0 if idx % 2 == 0 else -1, 1)],
            wands_spec=wands_s,
            wiz_pos=(0, idx % 5),
            wiz_hp=5,
            animals=[
                differential_fuzzer.make_actor(0, 2, 1, hp=1),
                differential_fuzzer.make_actor(1, 3, 2, hp=1),
                differential_fuzzer.make_actor(2, 2, 3, hp=2),
                differential_fuzzer.make_actor(3, 4, 2, hp=3),
                differential_fuzzer.make_actor(4, 3, 4, hp=4),
            ],
            items=[differential_fuzzer.ItemSave(0, 1, 1), differential_fuzzer.ItemSave(1, 1, (idx + 1) % 5), differential_fuzzer.ItemSave(1 + (idx % 4), 4, (idx + 3) % 5)],
            owned_artifacts=owned_a,
            active_artifacts=active_a,
            artifact_deck_perm=deck_p,
            animal_upgrades=upg_kits[idx],
            remaining_themes=[1, 2, 3, 4],
            deck_a=[1, 2, 3, 4],
            tail=0 if idx % 2 == 0 else 2,
        )
        scenarios.append(
            Streak50Scenario(
                f"s{46+idx}_z1_kit{idx}",
                f"Game {46+idx} Zone 1: Artifact kit {idx} + Animal Upgrade kit {idx}",
                differential_fuzzer.encode_save(st_k),
            )
        )

    return scenarios


# ---------------------------------------------------------------------------
# Mixed GOFAI + Deliberate Adversarial Exploration Policy
# ---------------------------------------------------------------------------


def _candidate_artifact_actions(
    environment: cinco_paus.Environment,
    rng: random.Random,
) -> list[dict[str, Any]]:
    """Enumerate genuinely executable, non-suicidal Artifact / PersonalWand actions."""
    cur = environment.summary()
    active = cur["active_artifacts"]
    if not active:
        return []
    front_slot = active[0]
    owned = cur["owned_artifacts"]
    if front_slot >= len(owned):
        return []
    aid = owned[front_slot]["artifact_id"]
    upgs = set(owned[front_slot]["upgrades"])
    cands: list[dict[str, Any]] = []

    if aid == 8:  # PersonalWand
        for d in differential_fuzzer.DIRS:
            cands.append({"kind": "cast_personal_wand", "dir": d})
    elif aid == 2:  # RechargeLantern
        for w in range(5):
            cands.append({"kind": "use_artifact_wand", "wand": w})
    elif aid == 9:  # TrashRod
        for s in range(len(owned)):
            if s not in active:
                cands.append({"kind": "use_artifact_slot", "slot": s})
    else:
        # Tile-targeting artifacts: Haruspex(0), Repellent(1), KeyRing(3), FrogStatue(4), Scarecrow(5), TpRing(6), TimeAmulet(7)
        coords = [(x, y) for x in range(5) for y in range(5)]
        rng.shuffle(coords)
        for x, y in coords[:10]:
            cands.append({"kind": "use_artifact_tile", "x": x, "y": y})
        # Also include center (2,2) if Haruspex has Quake (6)!
        if aid == 0 and 6 in upgs:
            cands.insert(0, {"kind": "use_artifact_tile", "x": 2, "y": 2})

    # Trocar upgrade check (21, 53, etc. - try slot swap if another active slot exists)
    valid: list[dict[str, Any]] = []
    for act in cands:
        sim = environment.copy()
        _, ok = differential_fuzzer.step_environment(sim, act)
        if not ok:
            continue
        nxt = sim.summary()
        if nxt["outcome"] == "Lost":
            continue
        valid.append(act)
    return valid


def choose_streak50_action(
    environment: cinco_paus.Environment,
    rng: random.Random,
    *,
    explore_prob: float = 0.35,
    step_num: int = 0,
) -> dict[str, Any] | None:
    """Mixed Rust GOFAI solver + deliberate exploration of Artifacts, Wands, Modals, Secret Rooms."""
    cur = environment.summary()
    if cur["outcome"] != "Playing":
        return None

    modal = cur["modal"]
    if modal[0] >= 0:
        n_opts = 3 if (modal[3] == 0 and modal[0] == 25) else 2
        return {"kind": "choose_modal", "choice": rng.randrange(n_opts)}

    # 1. With probability `explore_prob`, deliberately exercise Artifacts / PersonalWand / Wands
    #    (while checking via `environment.copy()` that the action is legal and doesn't immediately kill us!).
    if rng.random() < explore_prob:
        if rng.random() < 0.65:
            art_acts = _candidate_artifact_actions(environment, rng)
            if art_acts:
                return rng.choice(art_acts)
        # Otherwise try a non-suicidal Wand cast!
        legal = environment.legal_actions()
        wand_acts = [a for a in legal if a >= 4]
        rng.shuffle(wand_acts)
        for a in wand_acts:
            act = differential_fuzzer._index_to_action_dict(a)
            sim = environment.copy()
            _, ok = differential_fuzzer.step_environment(sim, act)
            if ok and sim.summary()["outcome"] != "Lost":
                return act

    # 2. Primary driver: Rust belief-aware GOFAI solver!
    solved = environment.solve_action(8, 2, 12, rng.randint(1, 1_000_000))
    ak = solved.get("action_kind")
    if ak == "move":
        return {"kind": "move", "dir": solved["direction"]}
    if ak == "cast":
        return {"kind": "cast", "wand": int(solved["wand"]), "dir": solved["direction"]}
    if ak == "use_artifact_tile":
        px, py = solved["position"]
        return {"kind": "use_artifact_tile", "x": int(px), "y": int(py)}
    if ak == "use_artifact_wand":
        return {"kind": "use_artifact_wand", "wand": int(solved["wand"])}
    if ak == "use_artifact_slot":
        return {"kind": "use_artifact_slot", "slot": int(solved["slot"])}
    if ak == "cast_personal_wand":
        return {"kind": "cast_personal_wand", "dir": solved["direction"]}
    if ak == "choose_modal":
        return {"kind": "choose_modal", "choice": int(solved["choice"])}

    # Fallback: any legal action
    legal = environment.legal_actions()
    return differential_fuzzer._index_to_action_dict(rng.choice(legal)) if legal else None


# ---------------------------------------------------------------------------
# Dry-Run CPU Stress Mode (ZERO GUI)
# ---------------------------------------------------------------------------


def run_dry_run(max_steps_per_scenario: int, seed: int) -> int:
    rng = random.Random(seed)
    scenarios = build_streak50_scenarios()
    counts: collections.Counter[str] = collections.Counter()
    zones_cleared = 0
    games_won = 0
    games_lost = 0
    total_steps = 0

    for sc in scenarios:
        # Validate lossless codec roundtrip first!
        reenc = differential_fuzzer.encode_save(differential_fuzzer.decode_save(sc.monkeystate))
        assert reenc == sc.monkeystate, f"Codec roundtrip failed on {sc.id}"
        environment = cinco_paus.Environment.from_monkeystate(
            sc.monkeystate,
            observation_mode="omniscient",
        )
        for t in range(max_steps_per_scenario):
            pre = environment.summary()
            act = choose_streak50_action(environment, rng, explore_prob=0.35, step_num=t)
            if act is None:
                break
            _, ok = differential_fuzzer.step_environment(environment, act)
            assert ok, f"Chosen action failed execution in {sc.id} step {t}: {act}"
            total_steps += 1
            counts[act["kind"]] += 1
            post = environment.summary()
            if post["zone"] > pre["zone"]:
                zones_cleared += 1
            if post["outcome"] == "Won":
                games_won += 1
                environment.start_next_streak_game()
            elif post["outcome"] == "Lost":
                games_lost += 1
                break

    print(
        f"[DRY-RUN PASS] {len(scenarios)} Streak-50 scenarios, {total_steps} CPU steps, "
        f"zones_cleared={zones_cleared}, won={games_won}, lost={games_lost}"
    )
    print(f"  action coverage: {dict(counts)}")
    return 0


# ---------------------------------------------------------------------------
# Live Unsynced Multi-Zone / Multi-Game Streak-50 Fuzzing Campaign
# ---------------------------------------------------------------------------


def _launch_and_wait_window(before_ms: str, max_wait: float = 22.0) -> subprocess.Popen[str]:
    oracle.quit_app()
    oracle.write_state(before_ms.strip())
    subprocess.run(["open", "-a", "CincoPaus"], check=True)
    t0 = time.time()
    while time.time() - t0 < max_wait:
        time.sleep(0.5)
        p = subprocess.run([str(oracle.DRIVER_BIN), "wait:10"], capture_output=True, text=True)
        if p.returncode == 0:
            time.sleep(0.4)
            return subprocess.Popen(
                [str(oracle.DRIVER_BIN), "repl"],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                text=True,
            )
    raise RuntimeError(f"CincoPaus window did not appear within {max_wait}s")


def _close_repl(repl: subprocess.Popen[str]) -> None:
    if repl.stdin:
        try:
            repl.stdin.write("quit\n")
            repl.stdin.flush()
        except Exception:
            pass
    try:
        repl.wait(timeout=3)
    except Exception:
        repl.kill()


def _save_divergence(
    sc_id: str,
    turn: int,
    before_raw: str,
    action: dict[str, Any],
    after_raw: str,
    diffs: list[str],
    prefix_actions: list[dict[str, Any]],
    start_raw: str,
) -> pathlib.Path:
    fname = TRACES_DIR / f"fuzz_streak_{sc_id}_t{turn:03d}.json"
    rec = {
        "id": f"fuzz_streak_{sc_id}_t{turn:03d}",
        "note": f"Unsynced Streak-50 live divergence at turn {turn} on {action}",
        "before": before_raw.strip(),
        "actions": [action],
        "after": after_raw.strip(),
        "diffs": diffs,
        "trajectory_start": start_raw.strip(),
        "trajectory_actions": prefix_actions,
    }
    fname.write_text(json.dumps(rec, indent=2) + "\n")
    return fname


def run_live_campaign(
    *,
    max_steps_per_scenario: int,
    explore_prob: float,
    seed: int,
    filter_sub: str | None = None,
    stop_on_div: bool = False,
) -> int:
    verify_backup()
    if is_screen_locked():
        print("[BLOCKED] macOS screen is locked (CGSSessionScreenIsLocked=1); cannot drive live GUI.", file=sys.stderr)
        return 3
    oracle.ensure_driver()

    rng = random.Random(seed)
    scenarios = build_streak50_scenarios()
    if filter_sub:
        scenarios = [s for s in scenarios if filter_sub in s.id]

    total_steps = 0
    total_zones = 0
    total_games_completed = 0
    total_divergences = 0
    action_counts: collections.Counter[str] = collections.Counter()

    try:
        for idx, sc in enumerate(scenarios, 1):
            print(f"\n[{idx}/{len(scenarios)}] LIVE UNSYNCED {sc.id}: {sc.description}", flush=True)
            st0 = differential_fuzzer.decode_save(sc.monkeystate)
            assert st0.game is not None
            cold_shimmers = len(st0.game.items)
            cold_warped = len(st0.game.warped_items)
            applied_warped = False

            # UNSYNCED mirror initialized ONCE at launch (never re-synced mid-trajectory!)
            environment = cinco_paus.Environment.from_monkeystate(
                differential_fuzzer._with_adjusted_seed(sc.monkeystate, cold_shimmers),
                observation_mode="omniscient",
            )
            repl = _launch_and_wait_window(sc.monkeystate)
            cur_raw = sc.monkeystate
            taken: list[dict[str, Any]] = []
            sc_steps = 0
            sc_zones = 0
            diverged = False

            try:
                # Dismiss Streak Animal Upgrade splash if streak >= 5 and zone == 0 and action_counter == 24
                if st0.meta[2] >= 5 and st0.game.zone == 0 and st0.game.action_counter == 24:
                    differential_fuzzer._send_repl(repl, "tap:295:474")
                    differential_fuzzer._send_repl(repl, "wait:350")

                for turn in range(max_steps_per_scenario):
                    cur_st = differential_fuzzer.decode_save(cur_raw)
                    if cur_st.game is None:
                        break
                    act = choose_streak50_action(environment, rng, explore_prob=explore_prob, step_num=turn)
                    if act is None:
                        break

                    zone_before = environment.summary()["zone"]
                    _, executed = differential_fuzzer.step_environment(environment, act)
                    if not executed:
                        break
                    extra_seed = 0
                    if not applied_warped and environment.summary()["zone"] != zone_before and cold_warped > 0:
                        extra_seed = cold_warped
                        applied_warped = True

                    cmds = differential_fuzzer.action_to_driver_cmds(cur_st, act, fast=(act["kind"] == "move"))
                    for cmd in cmds:
                        differential_fuzzer._send_repl(repl, cmd)

                    # Extra animation settle for WandSleep or multi-effect casts
                    timeout = 4.2 if act["kind"] in ("cast", "cast_personal_wand", "use_artifact_tile") else 2.6
                    nxt_raw, changed = differential_fuzzer._wait_for_save_change(cur_raw, timeout=timeout)
                    if not changed:
                        # Retry once in case macOS dropped one HID event
                        for cmd in cmds:
                            differential_fuzzer._send_repl(repl, cmd)
                        nxt_raw, changed = differential_fuzzer._wait_for_save_change(cur_raw, timeout=timeout)
                    if act["kind"] in ("cast", "cast_personal_wand", "use_artifact_tile", "use_artifact_wand", "use_artifact_slot"):
                        time.sleep(0.45)
                        nxt_raw = oracle.read_state()

                    taken.append(act)
                    sc_steps += 1
                    total_steps += 1
                    action_counts[act["kind"]] += 1

                    diffs = differential_fuzzer.compare_environment_against_save(
                        environment, nxt_raw, extra_seed_steps=extra_seed
                    )
                    if diffs:
                        total_divergences += 1
                        diverged = True
                        fpath = _save_divergence(sc.id, turn, cur_raw, act, nxt_raw, diffs, taken, sc.monkeystate)
                        print(f"  [DIVERGED] turn={turn} act={act} -> saved {fpath.name}", flush=True)
                        print(f"    diffs: {' | '.join(diffs)}", flush=True)
                        break

                    if environment.summary()["zone"] > zone_before:
                        sc_zones += 1
                        total_zones += 1
                        print(f"  [ZONE+] turn={turn} -> Zone {environment.summary()['zone']+1} (0 diffs!)", flush=True)

                    cur_raw = nxt_raw
                    if differential_fuzzer.decode_save(cur_raw).game is None:
                        if environment.summary()["outcome"] == "Won":
                            total_games_completed += 1
                            print(f"  [VICTORY] turn={turn} (0 diffs!)", flush=True)
                        else:
                            print(f"  [DEFEAT] turn={turn} (0 diffs!)", flush=True)
                        break
            finally:
                _close_repl(repl)
                oracle.quit_app()

            status = "DIVERGED" if diverged else "PASS"
            print(f"  => {status} {sc.id}: {sc_steps} unsynced steps, {sc_zones} zone transitions", flush=True)
            if diverged and stop_on_div:
                break
    finally:
        restore_user_plist()

    print(
        f"\n=== STREAK-50 UNSYNCED LIVE SUMMARY ===\n"
        f"  steps={total_steps}, zone_transitions={total_zones}, victories={total_games_completed}, "
        f"divergences={total_divergences}\n"
        f"  actions={dict(action_counts)}"
    )
    return 0 if total_divergences == 0 else 2


def main() -> int:
    p = argparse.ArgumentParser(description="Unsynced Live Streak-50 GOFAI + Adversarial Fuzzer")
    p.add_argument("--dry-run", action="store_true", help="CPU-only validation & stress test (no GUI)")
    p.add_argument("--live", action="store_true", help="Run live unsynced fuzzing against CincoPaus.app")
    p.add_argument("--max-steps", type=int, default=80, help="Max turns per scenario")
    p.add_argument("--explore-prob", type=float, default=0.35, help="Adversarial exploration probability")
    p.add_argument("--seed", type=int, default=202650, help="RNG seed")
    p.add_argument("--filter", default=None, help="Scenario ID substring filter")
    p.add_argument("--stop-on-div", action="store_true", help="Stop immediately on first divergence")
    args = p.parse_args()

    if args.dry_run:
        return run_dry_run(args.max_steps, args.seed)
    if args.live:
        return run_live_campaign(
            max_steps_per_scenario=args.max_steps,
            explore_prob=args.explore_prob,
            seed=args.seed,
            filter_sub=args.filter,
            stop_on_div=args.stop_on_div,
        )
    p.print_help()
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
