"""Adversarial edge-case suite I: Effects x Beams x Terrain x Statuses x Economy.

Generates 85 surgical, single-purpose `.monkeystate` scenarios probing potential
divergences between `cinco-core` and official `CincoPaus.app` v1.10 (1.91) across
8 adversarial families:

  1. polymorph   (10) — Polymorph (23) x Locks, Key, Scarecrow, statuses, lethal drops, Collection
  2. duplicate   ( 9) — Duplicate (24) x Locks, Key cap, Scarecrow, statuses, blocked, Wrap, Corner
  3. teleport    (16) — Teleport (20) & TeleportOther (21) x Thorns, pickups, Locks, same-wand chains
  4. time_warp   ( 9) — TimeWarp (27) x Scarecrow, statuses, Key, Lock, order, Duplicate, Zone exit
  5. terrain     (10) — Same-wand Build/Demolition/TheExit/Thorns/HiddenTreasure/ThePillar x Locks
  6. meta_wand   ( 6) — Forget (47) & Identify (46) self-wand & mid-cast snapshot mutation
  7. golden      (11) — Golden (39) exhaustive kill-source, Rooster, Friend, and Scarecrow audit
  8. edge_combos (14) — Simultaneous lethality, Instant (44), Friend/Scarecrow filters, beam combos

Usage:
    /Users/mf1022/cinco-paus/.venv/bin/python scripts/fuzzer_cases_effects.py --dry-run
"""

from __future__ import annotations

import argparse
import dataclasses
import pathlib
import sys
from typing import Any

SCRIPTS_DIR = pathlib.Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import oracle  # noqa: E402

# ---------------------------------------------------------------------------
# Canonical IDs (strictly matching crates/cinco-core/src/{types,effect}.rs)
# ---------------------------------------------------------------------------

DIR_TO_IDX = {"west": 0, "north": 1, "east": 2, "south": 3}

WIZARD = -1
SHRIMP = 0
GHOST = 1
LIZARD = 2
FROG = 3
ROOSTER = 4
SCARECROW = 5

DEFAULT_HP = {WIZARD: 5, SHRIMP: 1, GHOST: 1, LIZARD: 2, FROG: 3, ROOSTER: 4, SCARECROW: 5}

KEY = 0
GEM = 1
POTION = 2
BOOK = 3
CHEST = 4

OPEN = 0
WALL = 1
LOCK = 2

# Targeted MonkeyRng seeds verified for both warm Environment (draw 0) and cold-load
# CincoPaus.app (draw k after k on-screen Item shimmer draws).
SEED_1ITEM_KEY = 900103      # d[0]=0, d[1]=0 (Key)
SEED_1ITEM_CHEST = 901986    # d[0]=4, d[1]=4 (Chest / Rooster)
SEED_2ACT_ROOSTER = 901986   # d[0]=4, d[1]=4 (Rooster, Rooster)
SEED_1ACT_SHRIMP = 900400    # d[0]=0 (Shrimp)
SEED_2ACT_SHRIMP = 902496    # d[0]=0, d[1]=0 (Shrimp, Shrimp)
SEED_2ITEM_CHEST = 901980    # d[0]=4, d[2]=4 (Chest)
SEED_2ITEM_KEY = 902500      # d[0]=0, d[2]=0 (Key)
SEED_ZONE1_COLLIDE = 904000  # Exit (5,2) -> Zone 1: wiz=(0,2), exit=(4,2), key=(0,3), locked=(3,2)

# Benign filler effects safe on inactive Wand slots (distinct from active test slots).
_INERT_POOL = (34, 25, 6, 14, 16, 18, 19, 7, 8, 9, 5)

# Clean open 5x5 template (Zone 0, Wizard at (0,0), Exit at (5,0), no items/locks/artifacts).
_TEMPLATE_RAW = (
    "40,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,50,0,0;"
    "700000,0,0,0,0,-1,0,5,0,-4,-4,-5,-5,0,99,0,-1,-1,0,0,1,"
    "1,0,0,0,0,1,1,0,0,0,0,1,1,0,0,0,0,1,1,0,0,0,0,1,1,0,0,0,0,1,"
    "1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,"
    "-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,"
    "0,1,34,1,6,1,16,1,18,1,5,5,211,43,243,48,128,29,128.0,"
    "1,1,34,1,40,1,46,1,45,1,10,1,236,233,168,165,111,108,199.0,"
    "2,1,34,1,40,1,46,1,45,1,10,9,201,191,156,146,228,218,270.0,"
    "3,1,34,1,40,1,46,1,45,1,10,3,253,250,164,161,202,199,341.0,"
    "4,1,34,1,40,1,46,1,45,1,10,7,114,27,150,33,251,49,52.0,"
    "0,0,46,0,17,0,8,0,7,0,2,4,148,32,242,48,178,37,355.0,"
    "1,0,-1,0,0,5,0,-1,0,0,0,0,-1,"
    "0,0,0,-1,-1,-1,0,4,1,2,3,4,4,1,2,3,4,4,;"
    "0,;0,;1,1,0,1,0,1,0,1,1,0,0,0,0,0,0,1,0,1,0,1,1,1,1,0,0,0,1,0,0,1,1,0,0,0,0,1,1,0,0,0,1,0,1,1,1,0,1,0,0,1,;"
    "-1,-1,-1,-1,-1,128,128,128,-1,-1,-1,-1,-1,128,128,128,-1,-1,-1,-1,-1,128,128,128,-1,-1,-1,-1,-1,128,128,128,-1,-1,-1,-1,-1,128,128,128,;"
    "6,27,59,90,4,92,43,0,73,86,;0,0,7,8,1,0,6,2,5,9,3,4,;0,;0,"
)


# ---------------------------------------------------------------------------
# Minimal Lossless `.monkeystate` Codec (mirrors crates/cinco-oracle/src/save.rs)
# ---------------------------------------------------------------------------


@dataclasses.dataclass
class WandSave:
    slots: list[list[int]]  # 5 x [effect, revealed]
    charges: int
    sprite: int
    rgb: list[int]  # 6 ints
    hue_raw: str


@dataclasses.dataclass
class ActorSave:
    kind: int  # -1=Wizard, 0..4=Animal, 5=Scarecrow
    x: int
    y: int
    hp: int
    extra: list[int]  # [asleep, poison_wand, toxic_counter, friendly, drained, ability_uses, rooted_wand]


@dataclasses.dataclass
class ItemSave:
    kind: int  # 0=Key, 1=Gem, 2=Potion, 3=Book, 4=Chest
    x: int
    y: int


@dataclasses.dataclass
class ArtifactSlot:
    fields: list[int]  # [art_id, upg0, upg1, upg2, upg3]
    rgb: list[int]  # 3 ints


@dataclasses.dataclass
class GameSave:
    seed: int
    zone: int
    score: int
    gems: int
    keys: int
    entrance: tuple[int, int]
    exit: tuple[int, int]
    secret_door: tuple[int, int]
    treasure_pos: tuple[int, int]
    header_13: int
    action_counter: int
    header_15_19: list[int]  # [reinforcements, strong_right_arm, protect_wand, extra_treasures, in_secret]
    zone_theme: int
    h_walls: list[list[int]]  # [5][6]
    v_walls: list[list[int]]  # [6][5]
    tiles: list[list[list[int]]]  # [5][5][2] -> [thorns_wand, blood]
    wands: list[WandSave]  # 6
    actors: list[ActorSave]
    warped_actors: list[ActorSave]
    items: list[ItemSave]
    warped_items: list[ItemSave]
    active_artifacts: list[int]
    modal: list[int]  # 4
    deck_a: list[int]
    remaining_themes: list[int]
    tail: int


@dataclasses.dataclass
class SaveState:
    meta: list[int]
    game: GameSave | None
    extra_2: list[int]
    extra_3: list[int]
    discovered_effects: list[int]
    artifacts: list[ArtifactSlot]
    extra_6: list[int]
    artifact_deck: list[int]
    extra_8: list[int]
    extra_9: list[int]


def _split(raw: str, trailing_comma: bool) -> list[str]:
    if trailing_comma and raw.endswith(","):
        raw = raw[:-1]
    return [] if not raw else raw.split(",")


def decode_save(text: str) -> SaveState:
    parts = text.strip().split(";")
    if len(parts) != 10:
        raise ValueError(f"Expected 10 sections, got {len(parts)}")
    meta = [int(x) for x in _split(parts[0], False)]
    game: GameSave | None = None
    if parts[1]:
        toks = _split(parts[1], True)
        i = 0

        def ni() -> int:
            nonlocal i
            v = int(toks[i])
            i += 1
            return v

        def ns() -> str:
            nonlocal i
            v = toks[i]
            i += 1
            return v

        def narr(n: int) -> list[int]:
            return [ni() for _ in range(n)]

        def nlenvec() -> list[int]:
            return narr(ni())

        seed, zone, score, gems, keys = ni(), ni(), ni(), ni(), ni()
        entrance = (ni(), ni())
        exit_ = (ni(), ni())
        secret_door = (ni(), ni())
        treasure_pos = (ni(), ni())
        header_13, action_counter = ni(), ni()
        header_15_19 = narr(5)
        zone_theme = ni()
        h_walls = [narr(6) for _ in range(5)]
        v_walls = [narr(5) for _ in range(6)]
        tiles = [[[ni(), ni()] for _ in range(5)] for _ in range(5)]
        wands = [
            WandSave([[ni(), ni()] for _ in range(5)], ni(), ni(), narr(6), ns())
            for _ in range(6)
        ]
        n_actors, n_warped_actors = ni(), ni()
        actors = [ActorSave(ni(), ni(), ni(), ni(), narr(7)) for _ in range(n_actors)]
        warped_actors = [ActorSave(ni(), ni(), ni(), ni(), narr(7)) for _ in range(n_warped_actors)]
        n_items, n_warped_items = ni(), ni()
        items = [ItemSave(ni(), ni(), ni()) for _ in range(n_items)]
        warped_items = [ItemSave(ni(), ni(), ni()) for _ in range(n_warped_items)]
        active_artifacts = nlenvec()
        modal = narr(4)
        deck_a = nlenvec()
        remaining_themes = nlenvec()
        tail = ni()
        if i != len(toks):
            raise ValueError(f"Trailing tokens in sec1: {len(toks) - i}")
        game = GameSave(
            seed, zone, score, gems, keys, entrance, exit_, secret_door, treasure_pos,
            header_13, action_counter, header_15_19, zone_theme, h_walls, v_walls, tiles,
            wands, actors, warped_actors, items, warped_items, active_artifacts, modal,
            deck_a, remaining_themes, tail,
        )

    extra_2 = [int(x) for x in _split(parts[2], True)]
    extra_3 = [int(x) for x in _split(parts[3], True)]
    discovered_effects = [int(x) for x in _split(parts[4], True)]
    s5 = [int(x) for x in _split(parts[5], True)]
    artifacts = [ArtifactSlot(s5[k * 8: k * 8 + 5], s5[k * 8 + 5: k * 8 + 8]) for k in range(5)]
    extra_6 = [int(x) for x in _split(parts[6], True)]
    artifact_deck = [int(x) for x in _split(parts[7], True)]
    extra_8 = [int(x) for x in _split(parts[8], True)]
    extra_9 = [int(x) for x in _split(parts[9], True)]
    return SaveState(
        meta, game, extra_2, extra_3, discovered_effects, artifacts,
        extra_6, artifact_deck, extra_8, extra_9,
    )


def _fmt_ints(vals: list[int], trailing: bool) -> str:
    if not vals:
        return ""
    return ",".join(str(v) for v in vals) + ("," if trailing else "")


def encode_save(s: SaveState) -> str:
    secs: list[str] = [_fmt_ints(s.meta, False)]
    if s.game is None:
        secs.append("")
    else:
        g = s.game
        t: list[str] = [
            str(g.seed), str(g.zone), str(g.score), str(g.gems), str(g.keys),
            str(g.entrance[0]), str(g.entrance[1]),
            str(g.exit[0]), str(g.exit[1]),
            str(g.secret_door[0]), str(g.secret_door[1]),
            str(g.treasure_pos[0]), str(g.treasure_pos[1]),
            str(g.header_13), str(g.action_counter),
        ]
        t.extend(str(v) for v in g.header_15_19)
        t.append(str(g.zone_theme))
        for col in g.h_walls:
            t.extend(str(v) for v in col)
        for col in g.v_walls:
            t.extend(str(v) for v in col)
        for col in g.tiles:
            for a, b in col:
                t.extend((str(a), str(b)))
        for w in g.wands:
            for e, r in w.slots:
                t.extend((str(e), str(r)))
            t.extend((str(w.charges), str(w.sprite)))
            t.extend(str(v) for v in w.rgb)
            t.append(w.hue_raw)
        t.extend((str(len(g.actors)), str(len(g.warped_actors))))
        for a in g.actors + g.warped_actors:
            t.extend((str(a.kind), str(a.x), str(a.y), str(a.hp)))
            t.extend(str(v) for v in a.extra)
        t.extend((str(len(g.items)), str(len(g.warped_items))))
        for it in g.items + g.warped_items:
            t.extend((str(it.kind), str(it.x), str(it.y)))
        t.append(str(len(g.active_artifacts)))
        t.extend(str(v) for v in g.active_artifacts)
        t.extend(str(v) for v in g.modal)
        t.append(str(len(g.deck_a)))
        t.extend(str(v) for v in g.deck_a)
        t.append(str(len(g.remaining_themes)))
        t.extend(str(v) for v in g.remaining_themes)
        t.append(str(g.tail))
        secs.append(",".join(t) + ",")
    secs.append(_fmt_ints(s.extra_2, True))
    secs.append(_fmt_ints(s.extra_3, True))
    secs.append(_fmt_ints(s.discovered_effects, True))
    s5: list[int] = []
    for a in s.artifacts:
        s5.extend(a.fields)
        s5.extend(a.rgb)
    secs.append(_fmt_ints(s5, True))
    secs.append(_fmt_ints(s.extra_6, True))
    secs.append(_fmt_ints(s.artifact_deck, True))
    secs.append(_fmt_ints(s.extra_8, True))
    secs.append(_fmt_ints(s.extra_9, True))
    return ";".join(secs)


# ---------------------------------------------------------------------------
# Clean State & Geometry Builders
# ---------------------------------------------------------------------------


def actor(
    kind: int,
    x: int,
    y: int,
    hp: int | None = None,
    *,
    asleep: int = 0,
    poison_wand: int = -1,
    toxic_counter: int = 0,
    friendly: int | None = None,
    drained: int = 0,
    ability_uses: int = 0,
    rooted_wand: int = -1,
) -> ActorSave:
    fr = (1 if kind == SCARECROW else 0) if friendly is None else friendly
    return ActorSave(
        kind,
        x,
        y,
        DEFAULT_HP[kind] if hp is None else hp,
        [asleep, poison_wand, toxic_counter, fr, drained, ability_uses, rooted_wand],
    )


def pad_slots(
    specified: list[tuple[int, int]],
    *,
    exclude: set[int] | None = None,
    filler_rev: int = 1,
) -> list[list[int]]:
    """Pad `specified` `[(eff, rev), ...]` up to 5 distinct Wand slots using inert fillers."""
    used = {e for e, _ in specified} | (exclude or set())
    out = [[e, r] for e, r in specified]
    for cand in _INERT_POOL:
        if len(out) == 5:
            break
        if cand not in used:
            out.append([cand, filler_rev])
            used.add(cand)
    assert len(out) == 5, f"Could not pad slots: {specified}"
    return out


def set_wand(
    s: SaveState,
    idx: int,
    slots: list[tuple[int, int]],
    *,
    charges: int = 1,
    exclude: set[int] | None = None,
    filler_rev: int = 1,
) -> None:
    assert s.game is not None
    padded = pad_slots(slots, exclude=exclude, filler_rev=filler_rev)
    assert len({e for e, _ in padded}) == 5
    s.game.wands[idx].slots = padded
    s.game.wands[idx].charges = charges


def set_edge(g: GameSave, x: int, y: int, direction: str, wall_kind: int) -> None:
    """Set an inner edge leaving tile `(x, y)` in `direction` (`WALL=1`, `LOCK=2`, `OPEN=0`)."""
    if direction == "west":
        assert 1 <= x <= 4, f"Outer west edge at ({x},{y})"
        g.v_walls[x][y] = wall_kind
    elif direction == "east":
        assert 0 <= x <= 3, f"Outer east edge at ({x},{y})"
        g.v_walls[x + 1][y] = wall_kind
    elif direction == "north":
        assert 1 <= y <= 4, f"Outer north edge at ({x},{y})"
        g.h_walls[x][y] = wall_kind
    elif direction == "south":
        assert 0 <= y <= 3, f"Outer south edge at ({x},{y})"
        g.h_walls[x][y + 1] = wall_kind
    else:
        raise ValueError(f"Unknown direction: {direction}")


def seal_vault(g: GameSave, vault_tiles: set[tuple[int, int]], wall_kind: int = LOCK) -> None:
    """Enclose all inner boundary edges around `vault_tiles` with `wall_kind`."""
    deltas = (("west", -1, 0), ("east", 1, 0), ("north", 0, -1), ("south", 0, 1))
    for x, y in vault_tiles:
        for d, dx, dy in deltas:
            nx, ny = x + dx, y + dy
            if 0 <= nx <= 4 and 0 <= ny <= 4 and (nx, ny) not in vault_tiles:
                set_edge(g, x, y, d, wall_kind)


def make_state(
    seed: int = 910000,
    *,
    wiz_pos: tuple[int, int] = (0, 2),
    wiz_hp: int = 5,
    wiz_poison_wand: int = -1,
    wiz_toxic_counter: int = 0,
    actors: list[ActorSave] | None = None,
    warped_actors: list[ActorSave] | None = None,
    items: list[ItemSave] | None = None,
    warped_items: list[ItemSave] | None = None,
    locked_pos: tuple[int, int] | None = None,
    gems: int = 0,
    keys: int = 0,
    score: int = 0,
    zone: int = 0,
    zone_theme: int = 1,
    entrance: tuple[int, int] = (-1, 0),
    exit_door: tuple[int, int] = (5, 0),
    secret_door: tuple[int, int] = (-4, -4),
    action_counter: int = 20,
    extra_treasures_spawned: int = 0,
    streak: int = 0,
    animal_upgrades: list[int] | None = None,
    owned_artifacts: list[tuple[int, list[int]]] | None = None,
    active_artifacts: list[int] | None = None,
    wand0_slots: list[tuple[int, int]] | None = None,
    wand0_charges: int = 1,
    wand0_exclude: set[int] | None = None,
    other_wand_charges: int = 1,
) -> SaveState:
    s = decode_save(_TEMPLATE_RAW)
    g = s.game
    assert g is not None
    s.meta[2] = streak
    s.meta[17] = 50
    g.seed = seed
    g.zone = zone
    g.zone_theme = zone_theme
    g.score = score
    g.gems = gems
    g.keys = keys
    g.entrance = entrance
    g.exit = exit_door
    g.secret_door = secret_door
    g.treasure_pos = locked_pos if locked_pos is not None else (-5, -5)
    g.action_counter = action_counter
    g.header_15_19 = [0, -1, -1, extra_treasures_spawned, 0]

    # Reset all 5 active wands to clean inert defaults (5 distinct effects each).
    for wi in range(5):
        set_wand(
            s,
            wi,
            [(34, 1), (25, 1), (6, 1), (14, 1), (16, 1)],
            charges=wand0_charges if wi == 0 else other_wand_charges,
        )
    if wand0_slots is not None:
        set_wand(s, 0, wand0_slots, charges=wand0_charges, exclude=wand0_exclude)

    g.actors = [
        actor(
            WIZARD,
            wiz_pos[0],
            wiz_pos[1],
            wiz_hp,
            poison_wand=wiz_poison_wand,
            toxic_counter=wiz_toxic_counter,
        )
    ]
    if actors:
        g.actors.extend(actors)
    g.warped_actors = list(warped_actors) if warped_actors else []
    g.items = list(items) if items else []
    g.warped_items = list(warped_items) if warped_items else []

    if owned_artifacts:
        colors = [[200, 150, 120], [120, 200, 150], [150, 120, 200], [220, 200, 110], [110, 200, 220]]
        total_upgs = 0
        for idx, (aid, upgs) in enumerate(owned_artifacts):
            padded = list(upgs) + [-1] * (4 - len(upgs))
            s.artifacts[idx] = ArtifactSlot([aid] + padded, colors[idx])
            total_upgs += len(upgs)
        s.artifact_deck[0] = len(owned_artifacts)
        s.artifact_deck[1] = total_upgs
        g.active_artifacts = (
            list(range(len(owned_artifacts))) if active_artifacts is None else list(active_artifacts)
        )
    else:
        s.artifact_deck[0] = 0
        s.artifact_deck[1] = 0
        g.active_artifacts = []

    if animal_upgrades is not None:
        s.extra_6 = list(animal_upgrades) + [0] * (10 - len(animal_upgrades))

    return s


def make_cast_case(
    case_id: str,
    family: str,
    note: str,
    state: SaveState,
    direction: str = "east",
    wand: int = 0,
) -> dict[str, Any]:
    assert state.game is not None
    wiz = state.game.actors[0]
    return {
        "id": case_id,
        "family": family,
        "note": note,
        "before": encode_save(state),
        "actions": [{"kind": "cast", "wand": wand, "dir": direction}],
        "driver_cmds": [f"cast:{wand}:{direction}:{wiz.x}:{wiz.y}"],
    }


def make_move_case(
    case_id: str,
    family: str,
    note: str,
    state: SaveState,
    direction: str = "east",
) -> dict[str, Any]:
    return {
        "id": case_id,
        "family": family,
        "note": note,
        "before": encode_save(state),
        "actions": [{"kind": "move", "dir": direction}],
        "driver_cmds": [f"move:{direction}"],
    }


# ---------------------------------------------------------------------------
# Family 1: Polymorph (23) Torture Matrix (10 cases)
# ---------------------------------------------------------------------------


def _build_polymorph_cases() -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []

    # 1. Polymorph Locked Treasure -> ordinary Treasure (locks stay sealed?)
    s = make_state(
        seed=SEED_1ITEM_CHEST,
        wand0_slots=[(40, 1), (23, 0)],
        items=[ItemSave(GEM, 4, 2)],
        locked_pos=(4, 2),
    )
    seal_vault(s.game, {(4, 2)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_poly_locked_treasure",
        "polymorph",
        "Polymorph(23)+Penetration(40) on Locked Gem rolling Chest: stays locked with Locks intact?",
        s,
    ))

    # 2. Polymorph Locked Treasure -> Key (0)!!
    s = make_state(
        seed=SEED_1ITEM_KEY,
        wand0_slots=[(40, 1), (23, 0)],
        items=[ItemSave(GEM, 4, 2)],
        locked_pos=(4, 2),
    )
    seal_vault(s.game, {(4, 2)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_poly_locked_to_key",
        "polymorph",
        "Polymorph(23)+Penetration(40) on Locked Gem rolling Key(0): allows Key? Unlocks vault or stays locked?",
        s,
    ))

    # 3. Polymorph Zone Key (0) while locked_treasure is sealed
    s = make_state(
        seed=SEED_2ITEM_CHEST,
        wand0_slots=[(23, 0)],
        items=[ItemSave(KEY, 2, 2), ItemSave(GEM, 4, 4)],
        locked_pos=(4, 4),
    )
    seal_vault(s.game, {(4, 4)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_poly_key_while_locked",
        "polymorph",
        "Polymorph(23) on Zone Key(0) while locked_treasure=(4,4) is sealed: transforms Key and leaves vault locked?",
        s,
    ))

    # 4. Polymorph on Scarecrow (kind=5) alone
    s = make_state(
        seed=910104,
        wand0_slots=[(23, 0)],
        actors=[actor(SCARECROW, 2, 2, hp=4)],
    )
    cases.append(make_cast_case(
        "adv_eff_poly_scarecrow",
        "polymorph",
        "Polymorph(23) hitting only Scarecrow(kind=5, hp=4/5): ignored (rev=0), transformed, or crash?",
        s,
    ))

    # 5. Polymorph preserving vs resetting asleep, poison, friendly, drained
    s = make_state(
        seed=SEED_2ACT_ROOSTER,
        wand0_slots=[(23, 0)],
        wand0_exclude={25},
        streak=5,
        animal_upgrades=[88],  # ExtraWandCharge on Frog
        actors=[
            actor(FROG, 2, 2, hp=2, asleep=1, poison_wand=1, toxic_counter=2),
            actor(FROG, 4, 2, hp=3, friendly=1, drained=1, ability_uses=1),
        ],
    )
    cases.append(make_cast_case(
        "adv_eff_poly_statuses",
        "polymorph",
        "Polymorph(23) on sleeping+poisoned Frog and friendly+drained Frog rolling Rooster: which flags persist?",
        s,
    ))

    # 6. Lethal Polymorph on wounded Rooster (old_kind vs new_kind Rooster treasure drop!)
    s = make_state(
        seed=SEED_1ACT_SHRIMP,
        wand0_slots=[(23, 0)],
        actors=[actor(ROOSTER, 2, 2, hp=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_poly_lethal_rooster_drop",
        "polymorph",
        "Lethal Polymorph(23) (no Golden) on wounded Rooster(1/4) rolling Shrimp: old_kind or new_kind Rooster drop?",
        s,
    ))

    # 7. Lethal Polymorph + Golden (39) + GhostOnDeath (10) + Additional (29)
    s = make_state(
        seed=SEED_2ACT_SHRIMP,
        wand0_slots=[(39, 0), (23, 0), (29, 0)],
        wand0_exclude={25, 6},
        streak=5,
        animal_upgrades=[53],  # GhostOnDeath (10) on Frog (3) -> 10*5+3=53
        actors=[
            actor(FROG, 2, 2, hp=1),
            actor(LIZARD, 3, 2, hp=1),
            actor(ROOSTER, 4, 4, hp=4, asleep=1),
        ],
    )
    cases.append(make_cast_case(
        "adv_eff_poly_lethal_golden_ghost_add",
        "polymorph",
        "Lethal Polymorph(23)+Golden(39)+Additional(29) with GhostOnDeath on wounded Frog & Lizard: drop, trait, RNG order?",
        s,
    ))

    # 8. Non-lethal Polymorph + Additional (29) on single Frog
    s = make_state(
        seed=SEED_1ITEM_CHEST,
        wand0_slots=[(23, 0), (29, 0)],
        actors=[actor(FROG, 2, 2, hp=3, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_poly_nonlethal_additional",
        "polymorph",
        "[Polymorph(23), Additional(29)] on single Frog: does non-lethal Polymorph exclude tile from Additional?",
        s,
    ))

    # 9. [Polymorph (23), Collection (35)] rolling Key (0) while locked
    s = make_state(
        seed=SEED_2ITEM_KEY,
        wand0_slots=[(23, 0), (35, 0)],
        items=[ItemSave(GEM, 2, 2), ItemSave(CHEST, 4, 4)],
        locked_pos=(4, 4),
    )
    seal_vault(s.game, {(4, 4)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_poly_then_collect",
        "polymorph",
        "[Polymorph(23), Collection(35)] on Gem rolling Key(0) while locked_treasure=(4,4): collects new Key & unlocks?",
        s,
    ))

    # 10. [Collection (35), Polymorph (23)] reverse order
    s = make_state(
        seed=910110,
        wand0_slots=[(35, 0), (23, 0)],
        items=[ItemSave(GEM, 2, 2)],
    )
    cases.append(make_cast_case(
        "adv_eff_collect_then_poly",
        "polymorph",
        "[Collection(35), Polymorph(23)] on single Gem: Collection removes Gem first so Polymorph stays rev=0?",
        s,
    ))

    return cases


# ---------------------------------------------------------------------------
# Family 2: Duplicate (24) Torture Matrix (9 cases)
# ---------------------------------------------------------------------------


def _build_duplicate_cases() -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []

    # 11. Duplicate Locked Treasure surrounded on all 4 sides by Locks
    s = make_state(
        seed=910201,
        wand0_slots=[(40, 1), (24, 0)],
        items=[ItemSave(CHEST, 2, 2)],
        locked_pos=(2, 2),
    )
    seal_vault(s.game, {(2, 2)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_dup_locked_across_lock",
        "duplicate",
        "Duplicate(24)+Penetration(40) on 4-Lock-enclosed Locked Chest: cannot clone across Lock (rev=0)?",
        s,
    ))

    # 12. Duplicate Locked Treasure inside 2-tile locked vault (Open internal edge)
    s = make_state(
        seed=910202,
        wand0_slots=[(40, 1), (24, 0)],
        items=[ItemSave(CHEST, 2, 2)],
        locked_pos=(2, 2),
    )
    seal_vault(s.game, {(2, 2), (2, 1)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_dup_locked_inside_vault",
        "duplicate",
        "Duplicate(24)+Penetration(40) cloning Locked Chest onto open (2,1) inside 2-tile Lock vault: locks stay sealed?",
        s,
    ))

    # 13. Duplicate Key (0) at extra_treasures_spawned = 0
    s = make_state(
        seed=910203,
        wand0_slots=[(24, 0)],
        items=[ItemSave(KEY, 2, 2)],
        extra_treasures_spawned=0,
    )
    cases.append(make_cast_case(
        "adv_eff_dup_key_cap0",
        "duplicate",
        "Duplicate(24) on Key(0) with extra_treasures_spawned=0: clones Key and increments extra_treasures_spawned?",
        s,
    ))

    # 14. Duplicate Key (0) at extra_treasures_spawned = 10
    s = make_state(
        seed=910204,
        wand0_slots=[(24, 0)],
        items=[ItemSave(KEY, 2, 2)],
        extra_treasures_spawned=10,
    )
    cases.append(make_cast_case(
        "adv_eff_dup_key_cap10",
        "duplicate",
        "Duplicate(24) on Key(0) with extra_treasures_spawned=10: respects 10-Treasure cap (rev=0)?",
        s,
    ))

    # 15. Duplicate Scarecrow (kind=5) alone
    s = make_state(
        seed=910205,
        wand0_slots=[(24, 0)],
        actors=[actor(SCARECROW, 2, 2, hp=4)],
    )
    cases.append(make_cast_case(
        "adv_eff_dup_scarecrow",
        "duplicate",
        "Duplicate(24) hitting only Scarecrow(kind=5, hp=4/5): clones a 2nd Scarecrow or ignores it?",
        s,
    ))

    # 16. Duplicate sleeping, poisoned, wounded, friendly, drained, ability_uses Animals
    s = make_state(
        seed=910206,
        wand0_slots=[(24, 0)],
        wand0_exclude={25},
        streak=5,
        animal_upgrades=[88],  # ExtraWandCharge on Frog
        actors=[
            actor(FROG, 2, 2, hp=2, asleep=1, poison_wand=1, toxic_counter=3),
            actor(FROG, 4, 2, hp=3, friendly=1, drained=1, ability_uses=1),
        ],
    )
    # Deterministic single open side per Frog: (2,2)->North (2,1), (4,2)->South (4,3).
    set_edge(s.game, 2, 2, "south", WALL)
    set_edge(s.game, 4, 2, "north", WALL)
    cases.append(make_cast_case(
        "adv_eff_dup_statuses",
        "duplicate",
        "Duplicate(24) on wounded+sleeping+poisoned Frog and friendly+drained+used Frog: exact fields copied?",
        s,
    ))

    # 17. Duplicate with 0 perpendicular open/unoccupied tiles (Walls AND occupied by actors)
    s = make_state(
        seed=910207,
        wand0_slots=[(24, 0)],
        actors=[
            actor(FROG, 1, 2, hp=3, asleep=1),
            actor(FROG, 3, 2, hp=3, asleep=1),
            actor(SHRIMP, 3, 1, hp=1, asleep=1),
            actor(SHRIMP, 3, 3, hp=1, asleep=1),
        ],
    )
    set_edge(s.game, 1, 2, "north", WALL)
    set_edge(s.game, 1, 2, "south", WALL)
    cases.append(make_cast_case(
        "adv_eff_dup_zero_perp_blocked",
        "duplicate",
        "Duplicate(24) when perp tiles are walled (1,2) or actor-occupied (3,2): no clone spawned & stays rev=0?",
        s,
    ))

    # 18. Duplicate BOTH Animal + Item on same tile with Wrap (41) on top border row y=0
    s = make_state(
        seed=910208,
        wiz_pos=(2, 0),
        wand0_slots=[(41, 0), (24, 0)],
        actors=[actor(FROG, 0, 0, hp=3, asleep=1)],
        items=[ItemSave(GEM, 0, 0)],
    )
    cases.append(make_cast_case(
        "adv_eff_dup_shared_tile_wrap",
        "duplicate",
        "Wrap(41)+Duplicate(24) on row y=0 hitting shared Frog+Gem at (0,0): both clone south (no perp wrap) in exact RNG order?",
        s,
    ))

    # 19. Duplicate + Reflection (42) with Animal ON L-corner tile (4, 2)
    s = make_state(
        seed=910209,
        wand0_slots=[(42, 0), (24, 0)],
        actors=[actor(FROG, 4, 2, hp=3, asleep=1)],
    )
    set_edge(s.game, 4, 2, "south", WALL)  # East->North L-corner at (4,2)
    cases.append(make_cast_case(
        "adv_eff_dup_reflection_corner",
        "duplicate",
        "Reflection(42)+Duplicate(24) with Frog ON East->North L-corner (4,2): entry perp (4,1) vs exit perp (3,2)?",
        s,
    ))

    return cases


# ---------------------------------------------------------------------------
# Family 3: Teleport (20) & TeleportOther (21) Torture Matrix (16 cases)
# ---------------------------------------------------------------------------


def _build_teleport_cases() -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []

    # 20. Teleport (20) landing on lethal Thorns placed by a Golden (39) wand
    s = make_state(
        seed=910301,
        wiz_hp=1,
        wand0_slots=[(20, 0)],
    )
    set_wand(s, 1, [(39, 0), (33, 1)], charges=1)
    s.game.tiles[4][2][0] = 1  # Thorns owned by Wand 1 (which carries Golden 39)
    cases.append(make_cast_case(
        "adv_eff_tp_thorns_lethal_golden",
        "teleport",
        "Teleport(20) with Wizard hp=1 onto Golden-wand Thorns at (4,2): kills Wizard without Golden treasure drop?",
        s,
    ))

    # 21. Teleport (20) landing on BOTH Potion + Thorns at hp=1 (pickup vs Thorns order!)
    s = make_state(
        seed=910302,
        wiz_hp=1,
        wand0_slots=[(20, 0)],
        items=[ItemSave(POTION, 4, 2)],
    )
    s.game.tiles[4][2][0] = 1  # Thorns on same tile as Potion
    cases.append(make_cast_case(
        "adv_eff_tp_potion_thorns_hp1",
        "teleport",
        "Teleport(20) with Wizard hp=1 onto Potion+Thorns at (4,2): collects Potion (1->2) before Thorns (2->1) or dies?",
        s,
    ))

    # 22. Teleport (20) landing on Key (0) unlocking locked vault
    s = make_state(
        seed=910303,
        wand0_slots=[(20, 0)],
        items=[ItemSave(KEY, 4, 2), ItemSave(CHEST, 4, 4)],
        locked_pos=(4, 4),
    )
    seal_vault(s.game, {(4, 4)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_tp_onto_key_unlocks",
        "teleport",
        "Teleport(20) onto Key(0) at (4,2) while locked_treasure=(4,4): unlocks all Locks immediately?",
        s,
    ))

    # 23. Teleport (20) landing on Book (3) with awake Frog (immediate vs deferred reveal RNG order)
    s = make_state(
        seed=910304,
        wand0_slots=[(20, 0)],
        actors=[actor(FROG, 0, 4, hp=3)],
        items=[ItemSave(BOOK, 4, 2)],
    )
    s.game.wands[1].slots[0][1] = 0
    s.game.wands[2].slots[0][1] = 0
    cases.append(make_cast_case(
        "adv_eff_tp_onto_book_order",
        "teleport",
        "Teleport(20) onto Book(3) with awake Frog: reveals slot BEFORE Animal phase shuffle (unlike Move)?",
        s,
    ))

    # 24. Teleport (20) landing on 5th Gem (opens 5-Gem Artifact modal?)
    s = make_state(
        seed=910305,
        gems=4,
        wand0_slots=[(20, 0)],
        items=[ItemSave(GEM, 4, 2)],
    )
    cases.append(make_cast_case(
        "adv_eff_tp_onto_5th_gem",
        "teleport",
        "Teleport(20) onto 5th Gem (gems 4->5): opens 5-Gem Artifact offer modal at turn end?",
        s,
    ))

    # 25. [Penetration (40), Teleport (20)] landing ON Locked Treasure inside locked vault
    s = make_state(
        seed=910306,
        wand0_slots=[(40, 1), (20, 0)],
        items=[ItemSave(CHEST, 4, 2)],
        locked_pos=(4, 2),
    )
    seal_vault(s.game, {(4, 2)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_tp_pen_locked_treasure",
        "teleport",
        "Penetration(40)+Teleport(20) piercing Lock onto Locked Chest at (4,2): teleports inside, collects & unlocks all Locks?",
        s,
    ))

    # 26. [Penetration (40), Teleport (20)] landing on EMPTY tile inside 2-tile locked vault
    s = make_state(
        seed=910307,
        wand0_slots=[(40, 1), (20, 0)],
        items=[ItemSave(CHEST, 4, 3)],
        locked_pos=(4, 3),
    )
    seal_vault(s.game, {(4, 2), (4, 3)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_tp_pen_locked_empty",
        "teleport",
        "Penetration(40)+Teleport(20) onto empty (4,2) inside 2-tile Lock vault {(4,2),(4,3)}: reachability auto-unlocks Locks?",
        s,
    ))

    # 27. [TeleportOther (21), Teleport (20)] when TeleportOther vacates beam end
    s = make_state(
        seed=910308,
        wand0_slots=[(21, 0), (20, 0)],
        actors=[actor(FROG, 4, 2, hp=3, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_tpother_then_tp",
        "teleport",
        "[TeleportOther(21), Teleport(20)] with Frog on beam end (4,2): Teleport still blocked by pre-cast snapshot (rev=0)?",
        s,
    ))

    # 28. [Teleport (20), Explosion (3)] — Wizard teleports onto beam end right before Explosion
    s = make_state(
        seed=910309,
        wand0_slots=[(20, 0), (3, 0)],
        actors=[actor(FROG, 4, 3, hp=3, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_tp_then_explosion",
        "teleport",
        "[Teleport(20), Explosion(3)]: Wizard teleports to beam end (4,2) before Explosion — does Explosion damage Wizard?",
        s,
    ))

    # 29. [Explosion (3), Teleport (20)] — reverse order control
    s = make_state(
        seed=910310,
        wand0_slots=[(3, 0), (20, 0)],
        actors=[actor(FROG, 4, 3, hp=3, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_explosion_then_tp",
        "teleport",
        "[Explosion(3), Teleport(20)] reverse order: Explosion misses distant Wizard at (0,2), then Wizard teleports to (4,2).",
        s,
    ))

    # 30. [Teleport (20), Fire (1), NewShrimp (15)] — Wizard now occupies beam end (4,2)
    s = make_state(
        seed=910311,
        wand0_slots=[(20, 0), (1, 0), (15, 0)],
        actors=[actor(ROOSTER, 4, 3, hp=4, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_tp_then_fire_newshrimp",
        "teleport",
        "[Teleport(20), Fire(1), NewShrimp(15)]: Wizard occupying (4,2) suppresses Fire to (4,3) AND skips NewShrimp?",
        s,
    ))

    # 31. [Teleport (20), Identify (46)] — OLD (0,2) vs NEW (4,2) Wizard position!
    s = make_state(
        seed=910312,
        wand0_slots=[(20, 0), (46, 0), (34, 0), (25, 1), (6, 1)],
    )
    s.game.wands[4].slots[2][1] = 0  # NEW pos (4,2) unrevealed; OLD pos (0,2) also unrevealed (slot 2 = 34)
    cases.append(make_cast_case(
        "adv_eff_tp_then_identify",
        "teleport",
        "[Teleport(20), Identify(46)] from (0,2) to (4,2) with both slots unrevealed: reveals NEW (4,2) or OLD (0,2)?",
        s,
    ))

    # 32. [Teleport (20), Forget (47)] — OLD (0,2) vs NEW (4,2) Wizard position!
    s = make_state(
        seed=910313,
        wand0_slots=[(20, 0), (47, 0), (34, 1), (25, 1), (6, 1)],
    )
    s.game.wands[4].slots[2][1] = 1  # Both OLD (0,2) and NEW (4,2) revealed!
    cases.append(make_cast_case(
        "adv_eff_tp_then_forget",
        "teleport",
        "[Teleport(20), Forget(47)] from (0,2) to (4,2) with both slots revealed: forgets NEW (4,2) or OLD (0,2)?",
        s,
    ))

    # 33. TeleportOther (21) on Scarecrow (kind=5) alone
    s = make_state(
        seed=910314,
        wand0_slots=[(21, 0)],
        actors=[actor(SCARECROW, 2, 2, hp=5)],
    )
    cases.append(make_cast_case(
        "adv_eff_tpother_scarecrow",
        "teleport",
        "TeleportOther(21) hitting only Scarecrow(kind=5): teleports Scarecrow or ignores it (rev=0)?",
        s,
    ))

    # 34. TeleportOther (21) on Locked Treasure, Key (0), and Frog forced onto Thorns!
    forbidden = {(0, 2), (1, 2), (2, 2), (3, 2), (4, 2), (0, 1), (0, 3)}
    fillers = [
        actor(SHRIMP, x, y, hp=1, asleep=1)
        for x in range(5)
        for y in range(5)
        if (x, y) not in forbidden and (x, y) != (4, 0)
    ]
    s = make_state(
        seed=910315,
        wand0_slots=[(40, 1), (21, 0)],
        actors=[actor(FROG, 3, 2, hp=3, asleep=1), *fillers],
        items=[ItemSave(KEY, 2, 2), ItemSave(CHEST, 4, 2)],
        locked_pos=(4, 2),
    )
    seal_vault(s.game, {(4, 2)}, LOCK)
    s.game.tiles[4][0][0] = 1  # Thorns on the ONLY valid destination (4,0)!
    cases.append(make_cast_case(
        "adv_eff_tpother_locked_key_thorns",
        "teleport",
        "Penetration(40)+TeleportOther(21) on Key, Locked Chest (auto-unlocks?), and Frog forced onto Thorns(4,0) (no Thorns dmg?)",
        s,
    ))

    # 35. TeleportOther (21) when 0 valid empty tiles exist outside beam | wiz_adj
    all_fillers = [
        actor(SHRIMP, x, y, hp=1, asleep=1)
        for x in range(5)
        for y in range(5)
        if (x, y) not in forbidden
    ]
    s = make_state(
        seed=910316,
        wand0_slots=[(21, 0)],
        actors=[actor(FROG, 2, 2, hp=3, asleep=1), *all_fillers],
    )
    cases.append(make_cast_case(
        "adv_eff_tpother_board_full",
        "teleport",
        "TeleportOther(21) with 0 free tiles outside beam|wiz_adj: graceful no-op and stays rev=0?",
        s,
    ))

    return cases


# ---------------------------------------------------------------------------
# Family 4: TimeWarp (27) Torture Matrix (9 cases)
# ---------------------------------------------------------------------------


def _build_time_warp_cases() -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []

    # 36. TimeWarp (27) on Scarecrow (kind=5) alone
    s = make_state(
        seed=910401,
        wand0_slots=[(27, 0)],
        actors=[actor(SCARECROW, 2, 2, hp=5)],
    )
    cases.append(make_cast_case(
        "adv_eff_tw_scarecrow",
        "time_warp",
        "TimeWarp(27) hitting only Scarecrow(kind=5): warps Scarecrow into warped_actors or ignores it?",
        s,
    ))

    # 37. TimeWarp (27) on sleeping+poisoned Frog & friendly Frog, then Exit to Zone 1!
    s = make_state(
        seed=910402,
        wiz_pos=(4, 2),
        entrance=(-1, 2),
        exit_door=(5, 2),
        wand0_slots=[(27, 0)],
        actors=[
            actor(FROG, 2, 2, hp=2, asleep=1, poison_wand=1, toxic_counter=3),
            actor(FROG, 1, 2, hp=3, friendly=1),
        ],
    )
    cases.append({
        "id": "adv_eff_tw_statuses_cast_exit",
        "family": "time_warp",
        "note": "TimeWarp(27) west on sleeping+poisoned Frog & friendly Frog, then exit east into Zone 1: all statuses preserved?",
        "before": encode_save(s),
        "actions": [
            {"kind": "cast", "wand": 0, "dir": "west"},
            {"kind": "move", "dir": "east"},
        ],
        "driver_cmds": ["cast:0:west:4:2", "move:east"],
    })

    # 38. TimeWarp (27) on Zone Key (0) while locked_treasure is sealed
    s = make_state(
        seed=910403,
        wand0_slots=[(27, 0)],
        items=[ItemSave(KEY, 2, 2), ItemSave(CHEST, 4, 4)],
        locked_pos=(4, 4),
    )
    seal_vault(s.game, {(4, 4)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_tw_key_while_locked",
        "time_warp",
        "TimeWarp(27) on Zone Key(0) while locked_treasure=(4,4) is sealed: warps Key and leaves Locks sealed?",
        s,
    ))

    # 39. TimeWarp (27) + Penetration (40) on Locked Treasure
    s = make_state(
        seed=910404,
        wand0_slots=[(40, 1), (27, 0)],
        items=[ItemSave(CHEST, 4, 2)],
        locked_pos=(4, 2),
    )
    seal_vault(s.game, {(4, 2)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_tw_locked_treasure",
        "time_warp",
        "Penetration(40)+TimeWarp(27) on Locked Chest at (4,2): warps Locked Chest and auto-unlocks all Locks?",
        s,
    ))

    # 40. TimeWarp (27) beam order vs actors/items list order
    s = make_state(
        seed=910405,
        wand0_slots=[(27, 0)],
        actors=[
            actor(LIZARD, 3, 2, hp=2, asleep=1),
            actor(FROG, 1, 2, hp=3, asleep=1),
        ],
        items=[
            ItemSave(CHEST, 3, 2),
            ItemSave(GEM, 1, 2),
        ],
    )
    cases.append(make_cast_case(
        "adv_eff_tw_beam_vs_list_order",
        "time_warp",
        "TimeWarp(27) with actors/items stored at (3,2) before (1,2): warped_actors/warped_items in beam order or list order?",
        s,
    ))

    # 41. [TimeWarp (27), Additional (29)] warping ONLY an Item (0 animals on beam)
    s = make_state(
        seed=910406,
        wand0_slots=[(27, 0), (29, 0)],
        actors=[actor(FROG, 2, 4, hp=3, asleep=1)],
        items=[ItemSave(GEM, 2, 2)],
    )
    cases.append(make_cast_case(
        "adv_eff_tw_additional_item_only",
        "time_warp",
        "[TimeWarp(27), Additional(29)] warping only a Gem (0 animals on beam): does Additional still hit off-beam Frog?",
        s,
    ))

    # 42. [TimeWarp (27), Duplicate (24)]
    s = make_state(
        seed=910407,
        wand0_slots=[(27, 0), (24, 0)],
        actors=[actor(FROG, 2, 2, hp=3, asleep=1)],
        items=[ItemSave(GEM, 2, 2)],
    )
    cases.append(make_cast_case(
        "adv_eff_tw_then_dup",
        "time_warp",
        "[TimeWarp(27), Duplicate(24)] on Frog+Gem at (2,2): TimeWarp clears beam first so Duplicate stays rev=0?",
        s,
    ))

    # 43. [Duplicate (24), TimeWarp (27)]
    s = make_state(
        seed=910408,
        wand0_slots=[(24, 0), (27, 0)],
        actors=[actor(FROG, 2, 2, hp=3, asleep=1)],
        items=[ItemSave(GEM, 2, 2)],
    )
    cases.append(make_cast_case(
        "adv_eff_dup_then_tw",
        "time_warp",
        "[Duplicate(24), TimeWarp(27)] on Frog+Gem at (2,2): clones survive off-beam while originals warp?",
        s,
    ))

    # 44. Zone exit with warped_actors & warped_items colliding with Wizard, Exit, Key, Locked Treasure
    s = make_state(
        seed=SEED_ZONE1_COLLIDE,
        wiz_pos=(4, 2),
        entrance=(-1, 2),
        exit_door=(5, 2),
        zone=0,
        zone_theme=1,
        warped_actors=[
            actor(FROG, 0, 2, hp=3),     # collides with Zone 1 Wizard (0,2)
            actor(LIZARD, 4, 2, hp=2),   # lands on Zone 1 Exit tile (4,2)
            actor(ROOSTER, 3, 2, hp=4),  # lands inside Zone 1 Locked Treasure vault (3,2)
        ],
        warped_items=[
            ItemSave(KEY, 0, 2),         # lands directly under Zone 1 Wizard (0,2)
            ItemSave(GEM, 0, 3),         # collides with Zone 1 generated Key (0,3)
            ItemSave(CHEST, 3, 2),       # collides with Zone 1 Locked Treasure (3,2)
        ],
    )
    cases.append(make_move_case(
        "adv_eff_tw_exit_collisions",
        "time_warp",
        "Zone 0->1 exit (seed 904000): warped actors/items collide with Wizard(0,2), Exit(4,2), Key(0,3), and Locked Treasure(3,2).",
        s,
        direction="east",
    ))

    return cases


# ---------------------------------------------------------------------------
# Family 5: Same-Wand Terrain & Wall-Mutation Chains (10 cases)
# ---------------------------------------------------------------------------


def _build_terrain_cases() -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []

    # 45. [Build (30), HiddenTreasure (37)] — Build creates 3-wall niche on beam tile (1,2)
    s = make_state(
        seed=910501,
        wand0_slots=[(30, 0), (37, 0)],
    )
    set_edge(s.game, 1, 2, "north", WALL)
    set_edge(s.game, 1, 2, "south", WALL)
    cases.append(make_cast_case(
        "adv_eff_terr_build_then_hidden",
        "terrain",
        "[Build(30), HiddenTreasure(37)]: Build adds 3rd wall around (1,2) mid-cast — does HiddenTreasure immediately spawn Treasure?",
        s,
    ))

    # 46. [Build (30), Reflection (42), ThePillar (38)] — Build connects to isolated wall v(2,1)
    s = make_state(
        seed=910502,
        wiz_pos=(1, 2),
        wand0_slots=[(30, 0), (42, 0), (38, 0)],
    )
    # Beam: (1,2)->(2,2)->(3,2) [reflect N] -> (3,1) [reflect W] -> (2,1) [stops at isolated v(2,1)].
    set_edge(s.game, 3, 2, "east", WALL)
    set_edge(s.game, 3, 2, "south", WALL)
    set_edge(s.game, 3, 1, "north", WALL)
    set_edge(s.game, 3, 1, "east", WALL)
    set_edge(s.game, 2, 1, "west", WALL)  # v_walls[2][1]=1: isolated BEFORE Build places v_walls[2][2]=1!
    cases.append(make_cast_case(
        "adv_eff_terr_build_breaks_pillar",
        "terrain",
        "[Build(30), Reflection(42), ThePillar(38)]: Build attaches v(2,2) to isolated v(2,1) (deg 1->2) — ThePillar stays rev=0?",
        s,
    ))

    # 47. [Demolition (31), Thorns (33)] — Demolition opens 4th edge on (2,2)
    s = make_state(
        seed=910503,
        wand0_slots=[(31, 0), (33, 0)],
    )
    set_edge(s.game, 1, 2, "north", WALL)  # (1,2) has a wall so ONLY (2,2) can get Thorns after Demolition!
    set_edge(s.game, 2, 2, "east", WALL)   # demolished by Demolition(31) -> (2,2) becomes 0-wall!
    cases.append(make_cast_case(
        "adv_eff_terr_demolish_then_thorns",
        "terrain",
        "[Demolition(31), Thorns(33)]: Demolition clears (2,2)'s only wall — does Thorns immediately place thorns on (2,2)?",
        s,
    ))

    # 48. [Build (30), Demolition (31)] in 1-tile dead-end corridor
    s = make_state(
        seed=910504,
        wand0_slots=[(30, 0), (31, 0)],
    )
    set_edge(s.game, 1, 2, "north", WALL)
    set_edge(s.game, 1, 2, "south", WALL)
    set_edge(s.game, 1, 2, "east", WALL)
    cases.append(make_cast_case(
        "adv_eff_terr_build_then_demolish",
        "terrain",
        "[Build(30), Demolition(31)] into dead-end (1,2): Build refuses (would trap (1,2), rev=0), then Demolition opens v(2,2).",
        s,
    ))

    # 49. [Demolition (31), Build (30)] on exact same dead-end corridor
    s = make_state(
        seed=910505,
        wand0_slots=[(31, 0), (30, 0)],
    )
    set_edge(s.game, 1, 2, "north", WALL)
    set_edge(s.game, 1, 2, "south", WALL)
    set_edge(s.game, 1, 2, "east", WALL)
    cases.append(make_cast_case(
        "adv_eff_terr_demolish_then_build",
        "terrain",
        "[Demolition(31), Build(30)] into dead-end (1,2): Demolition opens v(2,2) first, so Build now succeeds!",
        s,
    ))

    # 50. Build (30) when a sealed Lock room exists (24 reachable tiles, after==before)
    s = make_state(
        seed=910506,
        wand0_slots=[(30, 0)],
        items=[ItemSave(CHEST, 4, 4)],
        locked_pos=(4, 4),
    )
    seal_vault(s.game, {(4, 4)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_terr_build_with_locked_room",
        "terrain",
        "Build(30) on open board while locked vault (4,4) leaves 24 reachable tiles: succeeds (24==24) rather than needing 25?",
        s,
    ))

    # 51. TheExit (32) hitting outer border tile already holding Entrance
    s = make_state(
        seed=910507,
        wiz_pos=(2, 2),
        entrance=(-1, 2),
        exit_door=(5, 0),
        wand0_slots=[(32, 0)],
        wand0_exclude={19},  # West cast: keep LeftRoot out of fillers!
    )
    cases.append(make_cast_case(
        "adv_eff_terr_exit_onto_entrance",
        "terrain",
        "TheExit(32) west striking (-1,2) where Entrance already sits: co-locates Exit on Entrance or refuses (rev=0)?",
        s,
        direction="west",
    ))

    # 52. TheExit (32) hitting outer border tile already holding SecretDoor
    s = make_state(
        seed=910508,
        wiz_pos=(2, 2),
        entrance=(-1, 0),
        exit_door=(5, 0),
        secret_door=(2, -1),
        wand0_slots=[(32, 0)],
        wand0_exclude={18},  # North cast: keep Energy out of fillers!
    )
    cases.append(make_cast_case(
        "adv_eff_terr_exit_onto_secret_door",
        "terrain",
        "TheExit(32) north striking (2,-1) where SecretDoor already sits: overlaps SecretDoor or refuses (rev=0)?",
        s,
        direction="north",
    ))

    # 53. [Penetration (40), TheExit (32)] hitting outer border inside Locked Treasure vault
    s = make_state(
        seed=910509,
        wand0_slots=[(40, 1), (32, 0)],
        items=[ItemSave(CHEST, 4, 2)],
        locked_pos=(4, 2),
    )
    seal_vault(s.game, {(4, 2)}, LOCK)
    cases.append(make_cast_case(
        "adv_eff_terr_exit_into_locked_vault",
        "terrain",
        "Penetration(40)+TheExit(32) piercing Lock into vault (4,2) striking (5,2): moves Exit inside sealed vault?",
        s,
    ))

    # 54. ThePillar (38) hitting an inner Wall sharing a vertex with a Lock
    s = make_state(
        seed=910510,
        wand0_slots=[(38, 0)],
        items=[ItemSave(CHEST, 3, 1)],
        locked_pos=(3, 1),
    )
    seal_vault(s.game, {(3, 1)}, LOCK)
    set_edge(s.game, 2, 2, "east", WALL)  # v_walls[3][2]=1 touches Lock h_walls[3][2]=2 at vertex (3,2)!
    cases.append(make_cast_case(
        "adv_eff_terr_pillar_adj_lock",
        "terrain",
        "ThePillar(38) hitting Wall v(3,2) whose vertex (3,2) touches Lock h(3,2): does Lock count as degree>=2 (rev=0)?",
        s,
    ))

    return cases


# ---------------------------------------------------------------------------
# Family 6: Forget (47) & Identify (46) Self-Wand / Mid-Cast Mutation (6 cases)
# ---------------------------------------------------------------------------


def _build_meta_wand_cases() -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []

    # 55. Forget (47) on Wand 0 targeting EARLIER slot (0, 0) (already executed)
    s = make_state(
        seed=910601,
        wiz_pos=(0, 0),
        wand0_slots=[(0, 1), (34, 1), (47, 1), (25, 1), (6, 1)],
        actors=[actor(FROG, 2, 0, hp=3, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_meta_forget_earlier_slot",
        "meta_wand",
        "Wizard at (0,0) casts Wand 0 with Attack(0) in slot 0 and Forget(47) in slot 2: Attack hits Frog, then slot 0 re-rolls (rev=0).",
        s,
    ))

    # 56. Forget (47) on Wand 0 targeting its OWN slot (0, 2)!!
    s = make_state(
        seed=910602,
        wiz_pos=(0, 2),
        wand0_slots=[(34, 1), (25, 1), (47, 1), (6, 1), (14, 1)],
    )
    cases.append(make_cast_case(
        "adv_eff_meta_forget_self_slot",
        "meta_wand",
        "Wizard at (0,2) casts Wand 0 with Forget(47) in its OWN slot 2: does freshly rolled slot 2 stay rev=0 or re-reveal rev=1?",
        s,
    ))

    # 57. Forget (47) on Wand 0 targeting LATER slot (0, 4) carrying Attack (0)
    s = make_state(
        seed=910603,
        wiz_pos=(0, 4),
        wand0_slots=[(34, 1), (47, 1), (25, 1), (6, 1), (0, 1)],
        actors=[actor(FROG, 2, 4, hp=3, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_meta_forget_later_attack",
        "meta_wand",
        "Wizard at (0,4) casts Wand 0 with Forget(47) in slot 1 overwriting Attack(0) in slot 4: snapshotted Attack or new effect executes?",
        s,
    ))

    # 58. Forget (47) overwriting Instant (44) in later slot (0, 4)
    s = make_state(
        seed=910604,
        wiz_pos=(0, 4),
        wand0_slots=[(47, 1), (34, 1), (25, 1), (6, 1), (44, 1)],
        actors=[actor(FROG, 4, 4, hp=3)],
    )
    cases.append(make_cast_case(
        "adv_eff_meta_forget_later_instant",
        "meta_wand",
        "Wizard at (0,4) casts Wand 0 with Forget(47) overwriting Instant(44) in slot 4: does Instant still skip Animal phase or cancel?",
        s,
    ))

    # 59. Forget (47) overwriting Golden (39) in later slot (0, 3) before Attack (0) kills Shrimp
    s = make_state(
        seed=910605,
        wiz_pos=(0, 3),
        wand0_slots=[(47, 1), (0, 1), (34, 1), (39, 1), (25, 1)],
        actors=[actor(SHRIMP, 2, 3, hp=1, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_meta_forget_later_golden",
        "meta_wand",
        "Wizard at (0,3) casts Wand 0 with Forget(47) overwriting Golden(39) in slot 3 before Attack(0): Golden still drops or cancels?",
        s,
    ))

    # 60. Identify (46) on Wand 0 revealing Password (4, rev=0) in later slot (0, 4)
    s = make_state(
        seed=910606,
        wiz_pos=(0, 4),
        wand0_slots=[(46, 0), (34, 1), (25, 1), (6, 1), (4, 0)],
        actors=[actor(FROG, 2, 4, hp=3, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_meta_identify_later_password",
        "meta_wand",
        "Wizard at (0,4) casts Wand 0 with Identify(46) in slot 0 revealing Password(4,rev=0) in slot 4: does Password trigger on THIS cast?",
        s,
    ))

    return cases


# ---------------------------------------------------------------------------
# Family 7: Golden (39) Exhaustive Kill-Source & Friendly-Fire Audit (11 cases)
# ---------------------------------------------------------------------------


def _build_golden_cases() -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []

    # 61. Golden (39) + Fire (1) + Debris (2) on two independent off-beam 1-HP Shrimps
    s = make_state(
        seed=910701,
        wand0_slots=[(39, 0), (1, 0), (2, 0)],
        actors=[
            actor(SHRIMP, 2, 3, hp=1, asleep=1),  # open-adj to empty (2,2) -> Fire only
            actor(SHRIMP, 3, 1, hp=1, asleep=1),  # behind wall h(3,2)=1 -> Debris only
        ],
    )
    set_edge(s.game, 3, 2, "north", WALL)
    cases.append(make_cast_case(
        "adv_eff_gold_fire_debris",
        "golden",
        "Golden(39) with Fire(1) killing (2,3) and Debris(2) killing (3,1): both off-beam kills drop Golden Treasure?",
        s,
    ))

    # 62. Golden (39) + Explosion (3) on off-beam diagonal 1-HP Shrimp
    s = make_state(
        seed=910702,
        wand0_slots=[(39, 0), (3, 0)],
        actors=[actor(SHRIMP, 3, 3, hp=1, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_gold_explosion",
        "golden",
        "Golden(39)+Explosion(3) killing off-beam diagonal Shrimp at (3,3): drops Golden Treasure & reveals Golden?",
        s,
    ))

    # 63. Golden (39) + ExpensiveKill (48) + Password (4, rev=1) on two independent foes
    s = make_state(
        seed=910703,
        gems=1,
        wand0_slots=[(39, 0), (48, 0), (4, 1)],
        actors=[
            actor(FROG, 1, 2, hp=3, asleep=1),    # killed by ExpensiveKill(48), spending the 1 Gem
            actor(LIZARD, 3, 2, hp=2, asleep=1),  # killed by Password(4, rev=1)
        ],
    )
    cases.append(make_cast_case(
        "adv_eff_gold_expensive_password",
        "golden",
        "Golden(39) with ExpensiveKill(48) on Frog(1,2) and Password(4) on Lizard(3,2): both kills drop Golden Treasure?",
        s,
    ))

    # 64. Golden (39) + ShrimpCocktail (5) + TheEarthquake (49) on two independent Shrimps
    s = make_state(
        seed=910704,
        wiz_hp=3,
        wand0_slots=[(39, 0), (5, 0), (49, 0)],
        actors=[
            actor(SHRIMP, 1, 2, hp=1, asleep=1),  # eaten by ShrimpCocktail(5) first
            actor(SHRIMP, 4, 4, hp=1, asleep=1),  # off-beam killed by TheEarthquake(49) second
        ],
    )
    cases.append(make_cast_case(
        "adv_eff_gold_cocktail_earthquake",
        "golden",
        "Golden(39) with ShrimpCocktail(5) eating Shrimp(1,2) and TheEarthquake(49) killing off-beam Shrimp(4,4): both drop Treasure?",
        s,
    ))

    # 65. Golden (39) + LizardDeath (7) + FrogDeath (8)
    s = make_state(
        seed=910705,
        wand0_slots=[(39, 0), (7, 0), (8, 0)],
        actors=[
            actor(LIZARD, 2, 2, hp=2, asleep=1),
            actor(FROG, 3, 2, hp=3, asleep=1),
        ],
    )
    cases.append(make_cast_case(
        "adv_eff_gold_lizard_frog_death",
        "golden",
        "Golden(39) with LizardDeath(7) on (2,2) and FrogDeath(8) on (3,2): both species-kill effects drop Golden Treasure?",
        s,
    ))

    # 66. Golden (39) + RoosterDeath (9) — single vs double drop & Golden reveal check!
    s = make_state(
        seed=910706,
        wand0_slots=[(39, 0), (9, 0)],
        actors=[actor(ROOSTER, 2, 2, hp=4, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_gold_rooster_death",
        "golden",
        "Golden(39,rev=0)+RoosterDeath(9) on Rooster(2,2): single or double drop, and does Golden reveal (rev 0->1)?",
        s,
    ))

    # 67. Golden (39) + FinishOff (10) + Goliath (11)
    s = make_state(
        seed=910707,
        wiz_hp=2,
        wand0_slots=[(39, 0), (10, 0), (11, 0)],
        actors=[
            actor(LIZARD, 2, 2, hp=1, asleep=1),  # wounded (1<2) & hp<=wiz_hp -> FinishOff only
            actor(FROG, 3, 2, hp=3, asleep=1),    # full HP (3==3) & hp>wiz_hp -> Goliath only
        ],
    )
    cases.append(make_cast_case(
        "adv_eff_gold_finish_goliath",
        "golden",
        "Golden(39) with FinishOff(10) on wounded Lizard(2,2) and Goliath(11) on Frog(3,2): both drop Golden Treasure?",
        s,
    ))

    # 68. Golden (39) + OddAndEven (12) + Blood (14) + ExactTarget (13)
    s = make_state(
        seed=910708,
        wand0_slots=[(39, 0), (12, 0), (14, 0), (13, 0)],
        actors=[
            actor(FROG, 1, 2, hp=3, asleep=1),  # 1st on bloody tile -> Blood(14) only
            actor(FROG, 2, 2, hp=3, asleep=1),  # 2nd on clean tile -> OddAndEven(12) only
            actor(FROG, 4, 2, hp=3, asleep=1),  # 3rd on beam end -> ExactTarget(13) only
        ],
    )
    s.game.tiles[1][2][1] = 3  # Bloodstain on (1,2)
    cases.append(make_cast_case(
        "adv_eff_gold_odd_blood_exact",
        "golden",
        "Golden(39) with OddAndEven(12) on (2,2), Blood(14) on (1,2), and ExactTarget(13) on (4,2): all three drop Golden Treasure?",
        s,
    ))

    # 69. Golden (39) + TheMirror (28) + Additional (29) (two independent off-beam kills!)
    s = make_state(
        seed=910709,
        wand0_slots=[(39, 0), (28, 0), (29, 0)],
        actors=[
            actor(FROG, 2, 2, hp=3, friendly=1, asleep=1),  # Friendly beam trigger -> spared by Additional
            actor(FROG, 4, 4, hp=3, asleep=1),              # off-beam Foe killed by TheMirror(28)
            actor(SHRIMP, 0, 4, hp=1, asleep=1),            # unique remaining off-beam Foe killed by Additional(29)
        ],
    )
    cases.append(make_cast_case(
        "adv_eff_gold_mirror_additional",
        "golden",
        "Golden(39) with off-beam TheMirror(28) kill at (4,4) and off-beam Additional(29) kill at (0,4): both drop Golden Treasure?",
        s,
    ))

    # 70. Golden (39) killing a 1-HP Friendly Animal
    s = make_state(
        seed=910710,
        wand0_slots=[(39, 0), (0, 0)],
        actors=[actor(FROG, 2, 2, hp=1, friendly=1, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_gold_friendly",
        "golden",
        "Golden(39,rev=0)+Attack(0) killing 1-HP Friendly Frog at (2,2): drops Golden Treasure & reveals Golden?",
        s,
    ))

    # 71. Golden (39) killing a 1-HP Scarecrow (kind=5)
    s = make_state(
        seed=910711,
        wand0_slots=[(39, 0), (0, 0)],
        actors=[actor(SCARECROW, 2, 2, hp=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_gold_scarecrow",
        "golden",
        "Golden(39,rev=0)+Attack(0) destroying 1-HP Scarecrow(kind=5) at (2,2): drops Golden Treasure & reveals Golden?",
        s,
    ))

    return cases


# ---------------------------------------------------------------------------
# Family 8: Simultaneous Lethality, Instant (44) & Multi-Effect Combos (14 cases)
# ---------------------------------------------------------------------------


def _build_edge_combo_cases() -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []

    # 72. Explosion (3) simultaneously killing Wizard (1 HP) AND the last Animal
    s = make_state(
        seed=910801,
        wiz_pos=(3, 2),
        wiz_hp=1,
        wand0_slots=[(3, 0)],
        actors=[actor(SHRIMP, 4, 3, hp=1, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_edge_explosion_mutual_kill",
        "edge_combos",
        "Explosion(3) at (4,2) simultaneously killing Wizard(3,2, hp=1) and last Shrimp(4,3, hp=1): exact death & board state?",
        s,
    ))

    # 73. [Explosion (3), EarthHeal (16)] when Explosion drops Wizard hp 1->0 mid-cast!
    s = make_state(
        seed=910802,
        wiz_pos=(2, 3),
        wiz_hp=1,
        wand0_slots=[(3, 0), (16, 0)],
        actors=[actor(FROG, 0, 0, hp=3, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_edge_explosion_then_earthheal",
        "edge_combos",
        "[Explosion(3), EarthHeal(16)] south with Wizard hp=1: does EarthHeal resurrect dead 0-HP Wizard or stay Lost?",
        s,
        direction="south",
    ))

    # 74. [Collection (35), Instant (44)] collecting 5th Gem while Frog is alive
    s = make_state(
        seed=910803,
        gems=4,
        wand0_slots=[(35, 0), (44, 0)],
        actors=[actor(FROG, 4, 4, hp=3)],
        items=[ItemSave(GEM, 2, 2)],
    )
    cases.append(make_cast_case(
        "adv_eff_edge_instant_5th_gem",
        "edge_combos",
        "[Collection(35), Instant(44)] picking up 5th Gem with living Frog: opens 5-Gem modal immediately while skipping Animal phase?",
        s,
    ))

    # 75. Instant (44) when ONLY non-Wizard actor alive is a Friendly Frog (0 foes)
    s = make_state(
        seed=910804,
        wand0_slots=[(44, 0)],
        actors=[actor(FROG, 4, 4, hp=3, friendly=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_edge_instant_only_friendly",
        "edge_combos",
        "Instant(44,rev=0) with 0 foes and only a Friendly Frog alive: reveals Instant & skips action_counter?",
        s,
    ))

    # 76. Instant (44) when ONLY non-Wizard actor alive is a Scarecrow (0 foes)
    s = make_state(
        seed=910805,
        wand0_slots=[(44, 0)],
        actors=[actor(SCARECROW, 4, 4, hp=5)],
    )
    cases.append(make_cast_case(
        "adv_eff_edge_instant_only_scarecrow",
        "edge_combos",
        "Instant(44,rev=0) with 0 foes and only a Scarecrow(kind=5) alive: reveals Instant & skips action_counter?",
        s,
    ))

    # 77. LostTreasure (36) when beam passes ONLY through a Friendly Frog
    s = make_state(
        seed=910806,
        wand0_slots=[(36, 0)],
        actors=[actor(FROG, 2, 2, hp=3, friendly=1, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_edge_lost_treasure_friendly",
        "edge_combos",
        "LostTreasure(36,rev=0) beam passing only through Friendly Frog at (2,2): blocked (rev=0) or spawns Treasure at (4,2)?",
        s,
    ))

    # 78. LostTreasure (36) when beam passes ONLY through a Scarecrow (kind=5)
    s = make_state(
        seed=910807,
        wand0_slots=[(36, 0)],
        actors=[actor(SCARECROW, 2, 2, hp=5)],
    )
    cases.append(make_cast_case(
        "adv_eff_edge_lost_treasure_scarecrow",
        "edge_combos",
        "LostTreasure(36,rev=0) beam passing only through Scarecrow(kind=5) at (2,2): blocked (rev=0) or spawns Treasure at (4,2)?",
        s,
    ))

    # 79. OddAndEven (12) with Friendly Frogs in 1st & 4th positions
    s = make_state(
        seed=910808,
        wand0_slots=[(12, 0)],
        actors=[
            actor(FROG, 1, 2, hp=3, friendly=1, asleep=1),
            actor(FROG, 2, 2, hp=3, asleep=1),
            actor(FROG, 3, 2, hp=3, asleep=1),
            actor(FROG, 4, 2, hp=3, friendly=1, asleep=1),
        ],
    )
    cases.append(make_cast_case(
        "adv_eff_edge_odd_even_friendly",
        "edge_combos",
        "OddAndEven(12) over [Friend(1,2), Foe(2,2), Foe(3,2), Friend(4,2)]: counts & kills Friends in parity sequence?",
        s,
    ))

    # 80. OddAndEven (12) with Scarecrows in 1st & 4th positions
    s = make_state(
        seed=910809,
        wand0_slots=[(12, 0)],
        actors=[
            actor(SCARECROW, 1, 2, hp=5),
            actor(FROG, 2, 2, hp=3, asleep=1),
            actor(FROG, 3, 2, hp=3, asleep=1),
            actor(SCARECROW, 4, 2, hp=5),
        ],
    )
    cases.append(make_cast_case(
        "adv_eff_edge_odd_even_scarecrow",
        "edge_combos",
        "OddAndEven(12) over [Scarecrow(1,2), Foe(2,2), Foe(3,2), Scarecrow(4,2)]: counts & kills Scarecrows in parity sequence?",
        s,
    ))

    # 81. ShortBeam (43) + Reflection (42) with Frog ON L-corner (4, 2)
    s = make_state(
        seed=910810,
        wand0_slots=[(0, 1), (42, 0), (43, 0)],
        actors=[
            actor(FROG, 4, 2, hp=3, asleep=1),
            actor(LIZARD, 4, 1, hp=2, asleep=1),
        ],
    )
    set_edge(s.game, 4, 2, "south", WALL)
    cases.append(make_cast_case(
        "adv_eff_edge_short_beam_reflection_corner",
        "edge_combos",
        "ShortBeam(43,rev=0)+Reflection(42,rev=0) with Frog ON East->North L-corner (4,2): ShortBeam reveals & Reflection stays rev=0?",
        s,
    ))

    # 82. ExactTarget (13) + Penetration (40) + Wrap (41) + ShortBeam (43)
    s = make_state(
        seed=910811,
        wiz_pos=(2, 2),
        wand0_slots=[(40, 0), (41, 0), (43, 0), (13, 0)],
        actors=[actor(FROG, 0, 2, hp=3, asleep=1)],
    )
    set_edge(s.game, 3, 2, "east", WALL)  # v_walls[4][2]=1 pierced before East wrap to (0,2)!
    cases.append(make_cast_case(
        "adv_eff_edge_exact_wrap_short_pen",
        "edge_combos",
        "Penetration(40)+Wrap(41)+ShortBeam(43)+ExactTarget(13) east from (2,2): pierces v(4,2), wraps to Frog(0,2), stops & kills it!",
        s,
    ))

    # 83. LeftRoot (19) when active wands[0..5] hit 0 charges, ONLY PersonalWand (wands[5]) has charges!
    s = make_state(
        seed=910812,
        wiz_pos=(2, 2),
        wand0_slots=[(19, 0)],
        wand0_charges=1,
        other_wand_charges=0,
        owned_artifacts=[(8, [])],  # PersonalWand (Artifact 8) active with wands[5].charges=2!
        active_artifacts=[0],
    )
    s.game.wands[5].charges = 2
    cases.append(make_cast_case(
        "adv_eff_edge_left_root_personal_wand",
        "edge_combos",
        "LeftRoot(19,rev=0) west on last active wand charge while PersonalWand(wands[5]) has 2 charges: roots Wizard or refuses?",
        s,
        direction="west",
    ))

    # 84. Energy (18) + Reflection (42) hitting North outer wall at x=1 then reflecting East to (4,0)!
    s = make_state(
        seed=910813,
        wiz_pos=(1, 2),
        wand0_slots=[(42, 0), (18, 0)],
        other_wand_charges=0,
    )
    set_edge(s.game, 1, 0, "west", WALL)   # (1,0) is North->East L-corner!
    set_edge(s.game, 4, 0, "south", WALL)  # Stop beam at (4,0) so it does not loop to (0,0)!
    cases.append(make_cast_case(
        "adv_eff_edge_energy_reflection_column",
        "edge_combos",
        "Reflection(42)+Energy(18) north from (1,2) bouncing North wall at x=1 then stopping at (4,0): recharges Wand 1 or Wand 4?",
        s,
        direction="north",
    ))

    # 85. [Toxic (26), Additional (29)] on single Frog (does Toxic mark tile affected?)
    s = make_state(
        seed=910814,
        wand0_slots=[(26, 0), (29, 0)],
        actors=[actor(FROG, 2, 2, hp=3, asleep=1)],
    )
    cases.append(make_cast_case(
        "adv_eff_edge_toxic_then_additional",
        "edge_combos",
        "[Toxic(26), Additional(29)] on single Frog(2,2): does Toxic exclude (2,2) from Additional or let Additional hit it?",
        s,
    ))

    return cases


# ---------------------------------------------------------------------------
# Public Entrypoint & Dry-Run Validator
# ---------------------------------------------------------------------------


def build_cases() -> list[dict[str, Any]]:
    """Return all 85 adversarial Effects/Beams/Terrain/Status/Economy cases."""
    return [
        *_build_polymorph_cases(),
        *_build_duplicate_cases(),
        *_build_teleport_cases(),
        *_build_time_warp_cases(),
        *_build_terrain_cases(),
        *_build_meta_wand_cases(),
        *_build_golden_cases(),
        *_build_edge_combo_cases(),
    ]


def _action_to_index(action: dict[str, Any]) -> int:
    kind = action["kind"]
    if kind == "move":
        return DIR_TO_IDX[action["dir"]]
    if kind == "cast":
        return 4 + action["wand"] * 4 + DIR_TO_IDX[action["dir"]]
    raise ValueError(f"Unsupported Environment discrete action: {action!r}")


def dry_run_validate(cases: list[dict[str, Any]], *, verbose: bool = False) -> None:
    import cinco_paus  # local import so `build_cases()` remains pure Python

    seen_ids: set[str] = set()
    by_family: dict[str, int] = {}
    ok_count = 0

    for case in cases:
        cid = case["id"]
        expected_keys = {"id", "family", "note", "before", "actions", "driver_cmds"}
        if set(case.keys()) != expected_keys:
            raise ValueError(f"{cid}: keys mismatch {set(case.keys())}")
        if cid in seen_ids:
            raise ValueError(f"Duplicate case id: {cid}")
        seen_ids.add(cid)

        before = case["before"]
        oracle.validate_monkeystate(before, f"{cid}.before")
        decoded = decode_save(before)
        if encode_save(decoded) != before:
            raise ValueError(f"{cid}: lossless roundtrip failed")
        assert decoded.game is not None
        for wi, w in enumerate(decoded.game.wands):
            if len({e for e, _ in w.slots}) != 5:
                raise ValueError(f"{cid}: wand {wi} has duplicate effects: {w.slots}")

        actions = case["actions"]
        cmds = case["driver_cmds"]
        if not actions or len(actions) != len(cmds):
            raise ValueError(f"{cid}: actions/driver_cmds mismatch")
        for a in actions:
            oracle.validate_action(a)

        environment = cinco_paus.Environment.from_monkeystate(before)
        all_events: list[dict[str, Any]] = []
        for step_index, action in enumerate(actions):
            events, executed = environment.step_with_trace(_action_to_index(action))
            if not executed:
                raise RuntimeError(f"{cid}: step {step_index} ({action}) returned executed=False")
            all_events.extend(events)

        by_family[case["family"]] = by_family.get(case["family"], 0) + 1
        ok_count += 1
        if verbose:
            triggered_effects = [
                f"{event['effect']}({event['effect_id']})"
                for event in all_events
                if event["type"] == "effect_triggered"
            ]
            summary = environment.summary()
            print(
                f"  [OK] {cid:42s} | out={summary['outcome']:7s} health={summary['health']} "
                f"score={summary['score']} zone={summary['zone']} triggered={triggered_effects}"
            )

    print(f"Dry-run validation passed: {ok_count} / {len(cases)} cases succeeded (unique IDs: {len(seen_ids)})")
    for family, count in by_family.items():
        print(f"  - {family:12s}: {count}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Adversarial Effects/Beams/Terrain case generator.")
    parser.add_argument("--dry-run", action="store_true", help="Validate all cases in oracle and Environment.")
    parser.add_argument("--verbose", action="store_true", help="Print per-case Environment trace summary.")
    args = parser.parse_args()

    cases = build_cases()
    if args.dry_run or args.verbose:
        dry_run_validate(cases, verbose=args.verbose)
    else:
        print(f"Generated {len(cases)} adversarial cases. Pass --dry-run to validate.")


if __name__ == "__main__":
    main()
