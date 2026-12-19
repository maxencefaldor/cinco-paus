"""Automated Live Differential Fuzzer & Exact Bit-for-Bit Verifier for Cinco Paus v1.10 (1.91).

Provides:
  1. Self-contained lossless `.monkeystate` codec & clean state builder matching
     `crates/cinco-oracle/src/save.rs` byte-for-byte.
  2. Exact bit-for-bit Rust parity verifier against `cinco_paus.Environment` (comparing
     every gameplay field, omniscient board/wand/global tensors, and 32-bit Monkey X LCG `Seed`,
     with exact cold-boot floor-`Item` shimmer handling so zero false positives occur).
  3. Three CLI modes:
       --dry-run
           Zero-GUI validation: byte-for-byte codec roundtrip across `spec/traces/*.jsonl`,
           verifier sanity check on historical traces, validation and simulation of every
           synthesized adversarial case, and a CPU-only `Environment` invariant fuzz loop.
       --mode adversarial --suite {effects|ai_artifacts|all}
           Live GUI differential execution of adversarial suites against `CincoPaus.app`,
           logging every run to `spec/traces/fuzz_adversarial.jsonl` and any mismatch to
           `spec/traces/fuzz_regressions.jsonl`.
       --mode live-games --policy {random|gofai} --games N --max-turns M
           Live GUI multi-turn differential fuzzing: launches `CincoPaus.app` once per game,
           reads `.monkeystate` live after every turn, verifies bit-for-bit in real time,
           logs complete trajectories to `spec/traces/fuzz_live_games.jsonl`, and extracts
           any 1-turn divergence to `spec/traces/fuzz_regressions.jsonl`.
"""

from __future__ import annotations

import argparse
import copy
import dataclasses
import importlib
import json
import pathlib
import random
import subprocess
import sys
import time
from typing import Any, Callable

import numpy as np

REPO = pathlib.Path("/Users/mf1022/cinco-paus")
SCRIPTS_DIR = REPO / "scripts"
TRACES_DIR = REPO / "spec/traces"

if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import cinco_paus  # noqa: E402
import oracle  # noqa: E402

# ---------------------------------------------------------------------------
# Monkey X 32-bit LCG primitives & UI coordinate table
# ---------------------------------------------------------------------------

LCG_A = 1664525
LCG_C = 1013904223
LCG_M = 1 << 32

DIRS: tuple[str, ...] = ("west", "north", "east", "south")
DIR_TO_IDX: dict[str, int] = {"west": 0, "north": 1, "east": 2, "south": 3}
DIR_DELTA: dict[str, tuple[int, int]] = {
    "west": (-1, 0),
    "north": (0, -1),
    "east": (1, 0),
    "south": (0, 1),
}

# Verified macOS CincoPaus.app window-relative coordinates (`oracle_driver.swift` / Batch D).
TILE_X: tuple[int, ...] = (107, 201, 295, 390, 484)
TILE_Y: tuple[int, ...] = (287, 381, 474, 567, 660)
WAND_X: tuple[int, ...] = (107, 201, 295, 390, 484)
SAFE_WAND_Y = 140  # Safely below the macOS Game Center notification banner and inside wand hitbox.
ART_X = 120
ART_Y = 755

ANIMAL_MAX_HP: dict[int, int] = {-1: 5, 0: 1, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5}


def to_i32(val: int) -> int:
    u = val & 0xFFFFFFFF
    return u - LCG_M if u >= 0x80000000 else u


def advance_lcg(seed: int, steps: int = 1) -> int:
    s = seed & 0xFFFFFFFF
    for _ in range(steps):
        s = (s * LCG_A + LCG_C) & 0xFFFFFFFF
    return to_i32(s)


def monkey_next_f32(seed: int) -> tuple[int, float]:
    s = (seed * LCG_A + LCG_C) & 0xFFFFFFFF
    raw = (s >> 8) & 0xFFFFFF
    return to_i32(s), raw / 16777216.0


def monkey_shuffle(seed: int, items: list[Any]) -> tuple[int, list[Any]]:
    arr = list(items)
    n = len(arr)
    s = seed
    for i in range(n):
        s, f = monkey_next_f32(s)
        j = int(f * n)
        arr[i], arr[j] = arr[j], arr[i]
    return s, arr


def lcg_delta(seed_a: int, seed_b: int, limit: int = 50_000) -> int | None:
    """Return signed step offset `k` such that `advance_lcg(seed_a, k) == seed_b` (or `None`)."""
    if seed_a == seed_b:
        return 0
    fwd = oracle.lcg_steps(seed_a, seed_b, limit=limit)
    if fwd is not None:
        return fwd
    rev = oracle.lcg_steps(seed_b, seed_a, limit=limit)
    if rev is not None:
        return -rev
    return None


def find_order_seed(
    n_actors: int,
    predicate: Callable[[list[int]], bool],
    *,
    start_seed: int = 920_000,
    pre_draws: int = 1,
    limit: int = 100_000,
) -> int:
    """Deterministically find a seed whose `Shuffle([0..n_actors])` (after `pre_draws`) matches `predicate`.

    Default `pre_draws=1` matches a standard `Move` turn (`1` move float before `Shuffle(order)`).
    Pass `pre_draws=0` for `Cast` or `UseArtifactTile` turns that consume 0 RNG floats before `step_animals`.
    """
    base = list(range(n_actors))
    for cand in range(start_seed, start_seed + limit):
        s = advance_lcg(cand, pre_draws)
        _, order = monkey_shuffle(s, base)
        if predicate(order):
            return cand
    raise RuntimeError(f"Could not find seed for n_actors={n_actors} within {limit} candidates")


# ---------------------------------------------------------------------------
# Lossless `.monkeystate` Codec (100% byte-for-byte mirror of `cinco-oracle/src/save.rs`)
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
    kind: int  # -1=Wizard, 0=Shrimp, 1=Ghost, 2=Lizard, 3=Frog, 4=Rooster, 5=Scarecrow
    x: int
    y: int
    hp: int
    # [asleep, poison_wand, toxic_counter, friendly, drained, ability_uses, rooted_wand]
    extra: list[int]


@dataclasses.dataclass
class ItemSave:
    kind: int  # 0=Key, 1=Gem, 2=Potion, 3=Book, 4=Chest
    x: int
    y: int


@dataclasses.dataclass
class ArtifactSlot:
    fields: list[int]  # 5 ints: [art_id, upg0, upg1, upg2, upg3]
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
    header_15_19: list[int]  # [reinf, strong_right_arm, protect_wand, extra_treasures, in_secret]
    zone_theme: int
    h_walls: list[list[int]]  # [5][6]
    v_walls: list[list[int]]  # [6][5]
    tiles: list[list[list[int]]]  # [5][5] x [thorns_wand, blood]
    wands: list[WandSave]  # 6 wands
    actors: list[ActorSave]
    warped_actors: list[ActorSave]
    items: list[ItemSave]
    warped_items: list[ItemSave]
    active_artifacts: list[int]
    modal: list[int]  # [offer_a, offer_b, upgrade_slot, modal_type]
    deck_a: list[int]
    remaining_themes: list[int]
    tail: int


@dataclasses.dataclass
class SaveState:
    meta: list[int]
    game: GameSave | None
    extra_2: list[int]
    extra_3: list[int]
    discovered_effects: list[int]  # 50 ints
    artifacts: list[ArtifactSlot]  # 5 slots
    extra_6: list[int]  # 10 ints (`animal_upgrades`)
    artifact_deck: list[int]  # 12 ints
    extra_8: list[int]
    extra_9: list[int]


def _split_csv(raw: str, trailing_comma: bool) -> list[str]:
    trimmed = raw[:-1] if trailing_comma and raw.endswith(",") else raw
    return [] if not trimmed else trimmed.split(",")


def _parse_ints(raw: str, trailing_comma: bool) -> list[int]:
    return [int(tok) for tok in _split_csv(raw, trailing_comma)]


def _fmt_ints(vals: list[int], trailing_comma: bool) -> str:
    if not vals:
        return ""
    s = ",".join(str(v) for v in vals)
    return s + "," if trailing_comma else s


def decode_save(raw: str) -> SaveState:
    """Decode any `.monkeystate` string losslessly into a structured `SaveState`."""
    parts = raw.strip().split(";")
    if len(parts) != 10:
        raise ValueError(f"Expected 10 ';'-delimited sections, got {len(parts)}")

    meta = _parse_ints(parts[0], trailing_comma=False)
    game = _decode_game(parts[1]) if parts[1] else None
    extra_2 = _parse_ints(parts[2], trailing_comma=True)
    extra_3 = _parse_ints(parts[3], trailing_comma=True)
    discovered = _parse_ints(parts[4], trailing_comma=True)
    if len(discovered) != 50:
        raise ValueError(f"Section 4 expected 50 ints, got {len(discovered)}")

    s5 = _parse_ints(parts[5], trailing_comma=True)
    if len(s5) != 40:
        raise ValueError(f"Section 5 expected 40 ints, got {len(s5)}")
    artifacts = [
        ArtifactSlot(fields=s5[i * 8 : i * 8 + 5], rgb=s5[i * 8 + 5 : i * 8 + 8])
        for i in range(5)
    ]

    extra_6 = _parse_ints(parts[6], trailing_comma=True)
    if len(extra_6) != 10:
        raise ValueError(f"Section 6 expected 10 ints, got {len(extra_6)}")
    artifact_deck = _parse_ints(parts[7], trailing_comma=True)
    if len(artifact_deck) != 12:
        raise ValueError(f"Section 7 expected 12 ints, got {len(artifact_deck)}")
    extra_8 = _parse_ints(parts[8], trailing_comma=True)
    extra_9 = _parse_ints(parts[9], trailing_comma=True)

    return SaveState(
        meta=meta,
        game=game,
        extra_2=extra_2,
        extra_3=extra_3,
        discovered_effects=discovered,
        artifacts=artifacts,
        extra_6=extra_6,
        artifact_deck=artifact_deck,
        extra_8=extra_8,
        extra_9=extra_9,
    )


def _decode_game(raw: str) -> GameSave:
    toks = _split_csv(raw, trailing_comma=True)
    pos = 0

    def ni() -> int:
        nonlocal pos
        v = int(toks[pos])
        pos += 1
        return v

    def ns() -> str:
        nonlocal pos
        v = toks[pos]
        pos += 1
        return v

    def narr(n: int) -> list[int]:
        return [ni() for _ in range(n)]

    seed = ni()
    zone = ni()
    score = ni()
    gems = ni()
    keys = ni()
    entrance = (ni(), ni())
    exit_door = (ni(), ni())
    secret_door = (ni(), ni())
    treasure_pos = (ni(), ni())
    header_13 = ni()
    action_counter = ni()
    header_15_19 = narr(5)
    zone_theme = ni()

    h_walls = [narr(6) for _ in range(5)]
    v_walls = [narr(5) for _ in range(6)]
    tiles = [[[ni(), ni()] for _ in range(5)] for _ in range(5)]

    wands: list[WandSave] = []
    for _ in range(6):
        slots = [[ni(), ni()] for _ in range(5)]
        charges = ni()
        sprite = ni()
        rgb = narr(6)
        hue_raw = ns()
        wands.append(WandSave(slots=slots, charges=charges, sprite=sprite, rgb=rgb, hue_raw=hue_raw))

    n_actors = ni()
    n_warped_actors = ni()
    actors = [ActorSave(kind=ni(), x=ni(), y=ni(), hp=ni(), extra=narr(7)) for _ in range(n_actors)]
    warped_actors = [
        ActorSave(kind=ni(), x=ni(), y=ni(), hp=ni(), extra=narr(7)) for _ in range(n_warped_actors)
    ]

    n_items = ni()
    n_warped_items = ni()
    items = [ItemSave(kind=ni(), x=ni(), y=ni()) for _ in range(n_items)]
    warped_items = [ItemSave(kind=ni(), x=ni(), y=ni()) for _ in range(n_warped_items)]

    active_artifacts = narr(ni())
    modal = narr(4)
    deck_a = narr(ni())
    remaining_themes = narr(ni())
    tail = ni()

    if pos != len(toks):
        raise ValueError(f"Trailing tokens in section 1: consumed {pos} / {len(toks)}")

    return GameSave(
        seed=seed,
        zone=zone,
        score=score,
        gems=gems,
        keys=keys,
        entrance=entrance,
        exit=exit_door,
        secret_door=secret_door,
        treasure_pos=treasure_pos,
        header_13=header_13,
        action_counter=action_counter,
        header_15_19=header_15_19,
        zone_theme=zone_theme,
        h_walls=h_walls,
        v_walls=v_walls,
        tiles=tiles,
        wands=wands,
        actors=actors,
        warped_actors=warped_actors,
        items=items,
        warped_items=warped_items,
        active_artifacts=active_artifacts,
        modal=modal,
        deck_a=deck_a,
        remaining_themes=remaining_themes,
        tail=tail,
    )


def encode_save(state: SaveState) -> str:
    """Encode a `SaveState` back to an exact `.monkeystate` string."""
    s5_vals: list[int] = []
    for art in state.artifacts:
        s5_vals.extend(art.fields)
        s5_vals.extend(art.rgb)

    return ";".join(
        [
            _fmt_ints(state.meta, trailing_comma=False),
            _encode_game(state.game) if state.game is not None else "",
            _fmt_ints(state.extra_2, trailing_comma=True),
            _fmt_ints(state.extra_3, trailing_comma=True),
            _fmt_ints(state.discovered_effects, trailing_comma=True),
            _fmt_ints(s5_vals, trailing_comma=True),
            _fmt_ints(state.extra_6, trailing_comma=True),
            _fmt_ints(state.artifact_deck, trailing_comma=True),
            _fmt_ints(state.extra_8, trailing_comma=True),
            _fmt_ints(state.extra_9, trailing_comma=True),
        ]
    )


def _encode_game(g: GameSave) -> str:
    toks: list[str] = [
        str(g.seed),
        str(g.zone),
        str(g.score),
        str(g.gems),
        str(g.keys),
        str(g.entrance[0]),
        str(g.entrance[1]),
        str(g.exit[0]),
        str(g.exit[1]),
        str(g.secret_door[0]),
        str(g.secret_door[1]),
        str(g.treasure_pos[0]),
        str(g.treasure_pos[1]),
        str(g.header_13),
        str(g.action_counter),
        *(str(v) for v in g.header_15_19),
        str(g.zone_theme),
    ]
    for col in g.h_walls:
        toks.extend(str(v) for v in col)
    for col in g.v_walls:
        toks.extend(str(v) for v in col)
    for col in g.tiles:
        for pair in col:
            toks.append(str(pair[0]))
            toks.append(str(pair[1]))
    for w in g.wands:
        for eff, rev in w.slots:
            toks.append(str(eff))
            toks.append(str(rev))
        toks.append(str(w.charges))
        toks.append(str(w.sprite))
        toks.extend(str(v) for v in w.rgb)
        toks.append(w.hue_raw)
    toks.append(str(len(g.actors)))
    toks.append(str(len(g.warped_actors)))
    for a in g.actors + g.warped_actors:
        toks.extend([str(a.kind), str(a.x), str(a.y), str(a.hp), *(str(v) for v in a.extra)])
    toks.append(str(len(g.items)))
    toks.append(str(len(g.warped_items)))
    for it in g.items + g.warped_items:
        toks.extend([str(it.kind), str(it.x), str(it.y)])
    toks.append(str(len(g.active_artifacts)))
    toks.extend(str(v) for v in g.active_artifacts)
    toks.extend(str(v) for v in g.modal)
    toks.append(str(len(g.deck_a)))
    toks.extend(str(v) for v in g.deck_a)
    toks.append(str(len(g.remaining_themes)))
    toks.extend(str(v) for v in g.remaining_themes)
    toks.append(str(g.tail))
    return ",".join(toks) + ","


def normalize_save(raw: str) -> str:
    """Zero wall-clock visual-only wand `rgb`/`hue_raw` fields for change detection."""
    st = decode_save(raw)
    if st.game is not None:
        for w in st.game.wands:
            w.rgb = [0] * 6
            w.hue_raw = ""
    return encode_save(st)


# ---------------------------------------------------------------------------
# Clean Self-Contained State Builder & Case Schema
# ---------------------------------------------------------------------------

_BASELINE_CACHE: SaveState | None = None


def _baseline_template() -> SaveState:
    global _BASELINE_CACHE
    if _BASELINE_CACHE is None:
        _BASELINE_CACHE = decode_save(oracle.load_baseline_state())
    return copy.deepcopy(_BASELINE_CACHE)


def make_actor(
    kind: int,
    x: int,
    y: int,
    *,
    hp: int | None = None,
    asleep: int = 0,
    poison_wand: int = -1,
    toxic_counter: int = 0,
    friendly: int = 0,
    drained: int = 0,
    ability_uses: int = 0,
    rooted_wand: int = -1,
) -> ActorSave:
    default_hp = ANIMAL_MAX_HP[kind]
    if kind == 5 and friendly == 0:
        friendly = 1
    return ActorSave(
        kind=kind,
        x=x,
        y=y,
        hp=default_hp if hp is None else hp,
        extra=[asleep, poison_wand, toxic_counter, friendly, drained, ability_uses, rooted_wand],
    )


def make_state(
    *,
    seed: int = 920_001,
    zone: int = 0,
    score: int = 0,
    gems: int = 0,
    keys: int = 0,
    streak: int = 0,
    streak_score: int = 0,
    entrance: tuple[int, int] = (-1, 0),
    exit_door: tuple[int, int] = (5, 0),
    secret_door: tuple[int, int] = (-4, -4),
    treasure_pos: tuple[int, int] = (-5, -5),
    action_counter: int | None = None,
    reinforcements_spawned: int = 0,
    strong_right_arm_wand: int = -1,
    protect_wand: int = -1,
    extra_treasures_spawned: int = 0,
    in_secret_room: int = 0,
    h_walls_inner: list[tuple[int, int, int]] | None = None,
    v_walls_inner: list[tuple[int, int, int]] | None = None,
    tiles_spec: list[tuple[int, int, int, int]] | None = None,
    wands_spec: list[tuple[list[int], int, list[int] | None]] | None = None,
    wiz_pos: tuple[int, int] = (0, 0),
    wiz_hp: int = 5,
    wiz_asleep: int = 0,
    wiz_poison_wand: int = -1,
    wiz_toxic_counter: int = 0,
    wiz_rooted_wand: int = -1,
    animals: list[ActorSave] | None = None,
    warped_actors: list[ActorSave] | None = None,
    items: list[ItemSave] | None = None,
    warped_items: list[ItemSave] | None = None,
    owned_artifacts: list[tuple[int, list[int]]] | None = None,
    active_artifacts: list[int] | None = None,
    artifact_deck_perm: list[int] | None = None,
    modal: list[int] | None = None,
    deck_a: list[int] | None = None,
    remaining_themes: list[int] | None = None,
    animal_upgrades: list[int] | None = None,
    tail: int = 4,
) -> SaveState:
    """Build a clean, valid `.monkeystate` `SaveState` with all 50 effects discovered."""
    st = _baseline_template()
    assert st.game is not None
    g = st.game

    # Clean meta (preserve format=40 & settings tail; zero streak/scores cleanly).
    st.meta[1] = streak_score
    st.meta[2] = streak
    st.meta[12] = gems
    st.meta[13] = keys
    st.meta[17] = 50  # Suppress the "New Streak Animal Upgrade" banner on boot.
    st.extra_2 = [0]
    st.extra_3 = [0]
    st.discovered_effects = [1] * 50

    g.seed = seed
    g.zone = zone
    g.score = score
    g.gems = gems
    g.keys = keys
    g.entrance = entrance
    g.exit = exit_door
    g.secret_door = secret_door
    g.treasure_pos = treasure_pos
    g.header_13 = 0
    # Avoid `zone == 0 && action_counter == 24` when `streak >= 5`, which opens
    # the start-of-Game Streak Animal Upgrade splash screen in `CincoPaus.app`.
    g.action_counter = (23 if streak >= 5 and zone == 0 else 24) if action_counter is None else action_counter
    g.header_15_19 = [
        reinforcements_spawned,
        strong_right_arm_wand,
        protect_wand,
        extra_treasures_spawned,
        in_secret_room,
    ]
    g.zone_theme = (zone + 1) % 5

    # Open interior with solid outer border walls.
    g.h_walls = [[1 if y in (0, 5) else 0 for y in range(6)] for _ in range(5)]
    g.v_walls = [[1 if x in (0, 5) else 0 for y in range(5)] for x in range(6)]
    if h_walls_inner:
        for x, y, val in h_walls_inner:
            g.h_walls[x][y] = val
    if v_walls_inner:
        for x, y, val in v_walls_inner:
            g.v_walls[x][y] = val

    g.tiles = [[[-1, 0] for _ in range(5)] for _ in range(5)]
    if tiles_spec:
        for x, y, thorns_wand, blood in tiles_spec:
            g.tiles[x][y] = [thorns_wand, blood]

    default_wands = [
        ([0, 1, 2, 3, 4], 1),
        ([5, 6, 7, 8, 9], 1),
        ([10, 11, 12, 13, 14], 1),
        ([15, 16, 17, 18, 19], 1),
        ([20, 21, 22, 23, 24], 1),
        ([0, 7, 14, 16, 46], 2),
    ]
    for wi in range(6):
        if wands_spec is not None and wi < len(wands_spec):
            effs, chg, revs = wands_spec[wi]
            rv = [1] * 5 if revs is None else list(revs)
            g.wands[wi].slots = [[effs[j], rv[j]] for j in range(5)]
            g.wands[wi].charges = chg
        else:
            effs, chg = default_wands[wi]
            g.wands[wi].slots = [[effs[j], 1 if wi < 5 else 0] for j in range(5)]
            g.wands[wi].charges = chg

    wiz = make_actor(
        -1,
        wiz_pos[0],
        wiz_pos[1],
        hp=wiz_hp,
        asleep=wiz_asleep,
        poison_wand=wiz_poison_wand,
        toxic_counter=wiz_toxic_counter,
        rooted_wand=wiz_rooted_wand,
    )
    g.actors = [wiz] + (list(animals) if animals else [])
    g.warped_actors = list(warped_actors) if warped_actors else []
    g.items = list(items) if items else []
    g.warped_items = list(warped_items) if warped_items else []

    # Artifacts (sec[5], sec[7], active_artifacts).
    owned = owned_artifacts or []
    total_upgs = 0
    palette = [(210, 140, 110), (120, 200, 150), (140, 130, 220), (220, 190, 110), (200, 120, 190)]
    for i in range(5):
        if i < len(owned):
            aid, upgs = owned[i]
            u4 = (list(upgs) + [-1, -1, -1, -1])[:4]
            total_upgs += len(upgs)
            st.artifacts[i] = ArtifactSlot(fields=[aid, *u4], rgb=list(palette[i]))
        else:
            st.artifacts[i] = ArtifactSlot(fields=[-1, -1, -1, -1, -1], rgb=[128, 128, 128])
    perm = list(artifact_deck_perm) if artifact_deck_perm is not None else [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
    st.artifact_deck = [len(owned), total_upgs, *perm]
    if active_artifacts is not None:
        g.active_artifacts = list(active_artifacts)
    else:
        g.active_artifacts = list(range(len(owned)))

    g.modal = list(modal) if modal is not None else [-1, -1, -1, 0]
    g.deck_a = list(deck_a) if deck_a is not None else [1, 2, 3, 4]
    g.remaining_themes = list(remaining_themes) if remaining_themes is not None else [1, 2, 3, 4]
    st.extra_6 = list(animal_upgrades) if animal_upgrades is not None else [0] * 10
    g.tail = tail
    return st


@dataclasses.dataclass
class FuzzCase:
    """One self-contained adversarial differential fuzz test case."""

    id: str
    family: str
    note: str
    before: str
    actions: list[dict[str, Any]]
    expect_noop: bool = False
    suspect: str = ""


# ---------------------------------------------------------------------------
# Exact Bit-for-Bit Parity Comparator (`cinco-core` via `cinco_paus.Environment`)
# ---------------------------------------------------------------------------


def _with_adjusted_seed(raw: str, lcg_offset: int) -> str:
    if lcg_offset == 0:
        return raw
    st = decode_save(raw)
    assert st.game is not None
    st.game.seed = advance_lcg(st.game.seed, lcg_offset)
    return encode_save(st)


def step_environment(
    environment: cinco_paus.Environment,
    action: dict[str, Any],
) -> tuple[list[dict[str, Any]], bool]:
    """Execute one canonical `cinco_oracle::Action` dict on `Environment`."""
    kind = action["kind"]
    if kind == "move":
        return environment.step_with_trace(DIR_TO_IDX[action["dir"]])
    if kind == "cast":
        wand = action["wand"]
        if wand == 5:
            return environment.cast_personal_wand(direction=action["dir"])
        return environment.step_with_trace(4 + wand * 4 + DIR_TO_IDX[action["dir"]])
    if kind == "use_artifact_tile":
        return environment.use_artifact_tile(action["x"], action["y"])
    if kind == "use_artifact_wand":
        return environment.use_artifact_wand(action["wand"])
    if kind == "use_artifact_slot":
        return environment.use_artifact_slot(action["slot"])
    if kind == "cast_personal_wand":
        return environment.cast_personal_wand(direction=action["dir"])
    if kind == "choose_modal":
        return environment.choose_modal(action["choice"])
    raise ValueError(f"Unknown action kind: {kind!r}")


def compare_environment_against_save(
    environment_predicted: cinco_paus.Environment,
    actual_raw: str,
    *,
    extra_seed_steps: int = 0,
) -> list[str]:
    """Compare a stepped `Environment` bit-for-bit against an actual post-action `.monkeystate`."""
    sa = decode_save(actual_raw)
    pred = environment_predicted.summary()
    diffs: list[str] = []

    if sa.game is None:
        # Terminal screen (Victory or Defeat): verify outcome & Victory carryover fields.
        if pred["outcome"] == "Playing":
            diffs.append("outcome Playing != Terminal (save.game is None)")
            return diffs
        if pred["outcome"] == "Won" and len(sa.meta) >= 19:
            if pred["streak"] != sa.meta[2]:
                diffs.append(f"streak {pred['streak']} != {sa.meta[2]}")
            if pred["gems"] != sa.meta[12]:
                diffs.append(f"gems {pred['gems']} != {sa.meta[12]}")
            if pred["keys"] != sa.meta[13]:
                diffs.append(f"keys {pred['keys']} != {sa.meta[13]}")
        return diffs

    environment_actual = cinco_paus.Environment.from_monkeystate(
        actual_raw,
        observation_mode="omniscient",
    )
    act = environment_actual.summary()

    pred_seed = advance_lcg(pred["seed"], extra_seed_steps) if extra_seed_steps else pred["seed"]
    if pred_seed != act["seed"]:
        delta = lcg_delta(pred_seed, act["seed"])
        diffs.append(f"seed {pred_seed} != {act['seed']} (lcg_delta={delta})")

    for key in (
        "zone",
        "score",
        "health",
        "gems",
        "keys",
        "action_counter",
        "wizard_position",
        "exit",
        "streak",
        "active_artifacts",
        "modal",
        "owned_artifacts",
        "wands",
    ):
        if pred[key] != act[key]:
            diffs.append(f"{key} {pred[key]!r} != {act[key]!r}")

    # Full spatial & global tensor check (`board[5,5,31]`, `wands[5,5,51]`, `globals[29]`, `mask[24]`).
    pb, pw, pg, pm = environment_predicted.observe("omniscient")
    ab, aw, ag, am = environment_actual.observe("omniscient")
    if not np.array_equal(pb, ab):
        coords = np.argwhere(pb != ab)
        sample = [(int(y), int(x), int(c), float(pb[y, x, c]), float(ab[y, x, c])) for y, x, c in coords[:8]]
        diffs.append(f"board_obs({len(coords)} diffs, sample y,x,ch,pred,act={sample})")
    if not np.array_equal(pw, aw):
        diffs.append("wands_obs mismatch")
    if not np.array_equal(pg, ag):
        g_idx = np.argwhere(pg != ag).flatten().tolist()
        diffs.append(f"globals_obs diffs at {g_idx[:8]}: pred={[float(pg[i]) for i in g_idx[:8]]} != act={[float(ag[i]) for i in g_idx[:8]]}")
    if not np.array_equal(pm, am):
        diffs.append("legal_mask mismatch")

    return diffs


def verify_trace_against_core(
    before_raw: str,
    actions: list[dict[str, Any]],
    after_raw: str,
    *,
    cold_boot: bool = True,
) -> list[str]:
    """Replay `(before_raw, actions)` in `cinco-core` and compare bit-for-bit to `after_raw`.

    Honors exact Frame-1 lazy floor-`Item` shimmer draws on cold `Load()` (and cold `warped_items`
    on `Zone` transitions) matching `crates/cinco-oracle/tests/full_step_parity.rs`.
    """
    sb = decode_save(before_raw)
    if sb.game is None:
        return ["before save has no active Game"]

    is_noop = normalize_save(before_raw) == normalize_save(after_raw)
    shimmer_draws = len(sb.game.items) if (cold_boot and not is_noop) else 0
    cold_warped_items = len(sb.game.warped_items) if cold_boot else 0

    adjusted = _with_adjusted_seed(before_raw, shimmer_draws)
    environment = cinco_paus.Environment.from_monkeystate(adjusted, observation_mode="omniscient")
    zone_before = environment.summary()["zone"]
    for act in actions:
        step_environment(environment, act)

    extra_seed = (
        cold_warped_items
        if (environment.summary()["zone"] != zone_before and cold_warped_items > 0)
        else 0
    )
    return compare_environment_against_save(environment, after_raw, extra_seed_steps=extra_seed)


# ---------------------------------------------------------------------------
# Live UI Command Translation (`Action` -> `oracle_driver.swift`)
# ---------------------------------------------------------------------------


def _find_wizard(g: GameSave) -> ActorSave:
    for a in g.actors:
        if a.kind == -1:
            return a
    raise ValueError("No Wizard (kind == -1) found in actors")


def action_to_driver_cmds(state: SaveState, action: dict[str, Any], *, fast: bool = False) -> list[str]:
    """Translate a canonical `cinco_oracle::Action` dict into `oracle_driver.swift` commands."""
    assert state.game is not None
    g = state.game
    wiz = _find_wizard(g)
    kind = action["kind"]

    if kind == "move":
        prefix = "fastmove" if fast else "move"
        return [f"{prefix}:{action['dir']}"]

    if kind == "cast":
        wand = action["wand"]
        d = action["dir"]
        if wand == 5:
            dx, dy = DIR_DELTA[d]
            tx = max(0, min(4, wiz.x + dx))
            ty = max(0, min(4, wiz.y + dy))
            return [f"drag:{ART_X}:{ART_Y}:{TILE_X[tx]}:{TILE_Y[ty]}"]
        prefix = "fastcast" if fast else "cast"
        return [f"{prefix}:{wand}:{d}:{wiz.x}:{wiz.y}"]

    if kind == "use_artifact_tile":
        return [f"drag:{ART_X}:{ART_Y}:{TILE_X[action['x']]}:{TILE_Y[action['y']]}"]

    if kind == "use_artifact_wand":
        return [f"drag:{ART_X}:{ART_Y}:{WAND_X[action['wand']]}:{SAFE_WAND_Y}"]

    if kind == "use_artifact_slot":
        slot = action["slot"]
        owned_n = state.artifact_deck[0]
        front_aid = state.artifacts[g.active_artifacts[0]].fields[0] if g.active_artifacts else -1
        if front_aid == 9:  # TrashRod: right tray lists discarded owned slots in slot order
            targets = [i for i in range(owned_n) if i not in g.active_artifacts]
        else:  # Trocar: right tray lists other active slots `active[1:]`
            targets = list(g.active_artifacts[1:])
        pos_idx = targets.index(slot) if slot in targets else 0
        # Verified coordinates: 1st tray target at x=295, 2nd at x=385, 3rd at x=470.
        slot_xs = (295, 385, 470, 510)
        tx = slot_xs[min(pos_idx, len(slot_xs) - 1)]
        return [f"drag:{ART_X}:{ART_Y}:{tx}:775"]

    if kind == "cast_personal_wand":
        dx, dy = DIR_DELTA[action["dir"]]
        tx = max(0, min(4, wiz.x + dx))
        ty = max(0, min(4, wiz.y + dy))
        return [f"drag:{ART_X}:{ART_Y}:{TILE_X[tx]}:{TILE_Y[ty]}"]

    if kind == "choose_modal":
        c = action["choice"]
        if g.modal[0] == 25 and g.modal[1] < 0:  # 3-option Treasure Choice (fresh or Stage 2->3 chained)
            y = (380, 510, 630)[c]
            return ["wait:1200", f"drag:140:{y}:120:770", "wait:400"]
        if g.modal[3] == 1 and g.modal[2] >= 0:  # Upgrade Step 2 (2 options)
            y = (405, 560)[min(c, 1)]
            return ["wait:1200", f"drag:350:{y}:118:774", "wait:400"]
        # 5-Gem Artifact Choice or Upgrade Step 1 (2 options)
        y = (400, 560)[min(c, 1)]
        return ["wait:1200", f"drag:140:{y}:118:774", "wait:400"]

    raise ValueError(f"Unsupported action kind: {kind!r}")


# ---------------------------------------------------------------------------
# Dynamic Suite Loader (`fuzzer_cases_ai_and_artifacts`, `fuzzer_cases_effects`, adversarial)
# ---------------------------------------------------------------------------


def _coerce_case(obj: Any, default_family: str) -> FuzzCase:
    if isinstance(obj, FuzzCase):
        return obj
    if isinstance(obj, dict):
        cid = obj.get("id") or obj.get("case_id") or obj.get("name")
        if not cid:
            raise ValueError(f"Case dict missing id: {obj.keys()}")
        before = obj["before"]
        if isinstance(before, SaveState):
            before = encode_save(before)
        return FuzzCase(
            id=str(cid),
            family=str(obj.get("family") or obj.get("category") or default_family),
            note=str(obj.get("note") or obj.get("description") or cid),
            before=str(before),
            actions=list(obj["actions"]),
            expect_noop=bool(obj.get("expect_noop", False)),
            suspect=str(obj.get("suspect", "")),
        )
    # Generic dataclass / object duck typing.
    before = getattr(obj, "before")
    if isinstance(before, SaveState):
        before = encode_save(before)
    return FuzzCase(
        id=str(getattr(obj, "id", getattr(obj, "case_id", "unknown"))),
        family=str(getattr(obj, "family", getattr(obj, "category", default_family))),
        note=str(getattr(obj, "note", getattr(obj, "description", ""))),
        before=str(before),
        actions=list(getattr(obj, "actions")),
        expect_noop=bool(getattr(obj, "expect_noop", False)),
        suspect=str(getattr(obj, "suspect", "")),
    )


def _load_module_cases(mod_name: str, default_family: str, *, required: bool) -> list[FuzzCase]:
    try:
        mod = importlib.import_module(mod_name)
    except ModuleNotFoundError:
        if required:
            raise
        print(f"[info] Optional suite module `{mod_name}` not found yet; skipping.")
        return []

    raw_cases: Any = None
    for attr in ("build_cases", "generate_cases", "get_cases", "all_cases"):
        fn = getattr(mod, attr, None)
        if callable(fn):
            raw_cases = fn()
            break
    if raw_cases is None:
        raw_cases = getattr(mod, "CASES", None)
    if raw_cases is None:
        raise RuntimeError(f"Module `{mod_name}` exports none of build_cases/generate_cases/get_cases/CASES")
    return [_coerce_case(c, default_family) for c in raw_cases]


def _load_json_cases(suite_name: str, default_family: str, *, required: bool) -> list[FuzzCase]:
    json_path = REPO / "spec" / "oracle_cases" / f"{suite_name}.json"
    if not json_path.exists():
        if required:
            raise FileNotFoundError(f"JSON suite `{json_path}` not found")
        return []
    raw_payload = json.loads(json_path.read_text(encoding="utf-8"))
    raw_cases = raw_payload["cases"] if isinstance(raw_payload, dict) and "cases" in raw_payload else raw_payload
    return [_coerce_case(c, default_family) for c in raw_cases]


def load_suite(suite: str) -> list[FuzzCase]:
    cases: list[FuzzCase] = []
    if suite in ("ai_artifacts", "all"):
        cases.extend(
            _load_module_cases(
                "fuzzer_cases_ai_and_artifacts",
                "ai_artifacts",
                required=(suite == "ai_artifacts"),
            )
        )
    if suite in ("effects", "all"):
        cases.extend(
            _load_module_cases(
                "fuzzer_cases_effects",
                "effects",
                required=(suite == "effects"),
            )
        )
    adversarial_modules = {
        "adversarial_cast": "fuzzer_cases_adversarial_cast",
        "adversarial_ai": "fuzzer_cases_adversarial_ai",
        "adversarial_streak": "fuzzer_cases_adversarial_streak",
        "adversarial_artifacts": "fuzzer_cases_adversarial_artifacts",
    }
    for suite_name, module_name in adversarial_modules.items():
        if suite in (suite_name, "adversarial"):
            cases.extend(_load_module_cases(module_name, suite_name, required=(suite == suite_name)))
    if suite == "redteam_wave2":
        cases.extend(_load_json_cases("redteam_wave2", "redteam_wave2", required=True))
    return cases


# ---------------------------------------------------------------------------
# Policy Selection for Live Games (`random` or `Environment.solve_action` / GOFAI fallback)
# ---------------------------------------------------------------------------


def _index_to_action_dict(idx: int) -> dict[str, Any]:
    if idx < 4:
        return {"kind": "move", "dir": DIRS[idx]}
    rem = idx - 4
    return {"kind": "cast", "wand": rem // 4, "dir": DIRS[rem % 4]}


def pick_policy_action(
    environment: cinco_paus.Environment,
    state: SaveState,
    policy: str,
    rng: random.Random,
) -> dict[str, Any] | None:
    """Pick the next legal canonical action for `environment` under `random` or `gofai`."""
    assert state.game is not None
    g = state.game

    # Always resolve open modals first.
    if g.modal[0] >= 0:
        n_opts = 3 if (g.modal[0] == 25 and g.modal[1] < 0) else 2
        choice = rng.randrange(n_opts) if policy == "random" else 0
        return {"kind": "choose_modal", "choice": choice}

    legal = environment.legal_actions()
    if not legal:
        return None

    if policy == "random":
        return _index_to_action_dict(rng.choice(legal))

    # Prefer `Environment.solve_action(...)` when available in `cinco-python`.
    if hasattr(environment, "solve_action"):
        raw_act = environment.solve_action()
        if isinstance(raw_act, int) and raw_act in legal:
            return _index_to_action_dict(raw_act)
        if isinstance(raw_act, dict):
            ak = raw_act.get("action_kind") or raw_act.get("kind")
            if ak == "move":
                return {"kind": "move", "dir": raw_act["direction"]}
            if ak == "cast":
                return {"kind": "cast", "wand": int(raw_act["wand"]), "dir": raw_act["direction"]}
            if ak == "use_artifact_tile":
                px, py = (
                    raw_act["position"] if "position" in raw_act else (raw_act["x"], raw_act["y"])
                )
                return {"kind": "use_artifact_tile", "x": int(px), "y": int(py)}
            if ak == "use_artifact_wand":
                return {"kind": "use_artifact_wand", "wand": int(raw_act["wand"])}
            if ak == "use_artifact_slot":
                return {"kind": "use_artifact_slot", "slot": int(raw_act["slot"])}
            if ak == "cast_personal_wand":
                return {"kind": "cast_personal_wand", "dir": raw_act["direction"]}
            if ak == "choose_modal":
                return {"kind": "choose_modal", "choice": int(raw_act["choice"])}

    # Clean 1-ply lookahead GOFAI fallback using zero-overhead `environment.copy()`.
    cur = environment.summary()
    ex_x, ex_y = g.exit
    exit_tile = (
        0 if ex_x == -1 else (4 if ex_x == 5 else ex_x),
        0 if ex_y == -1 else (4 if ex_y == 5 else ex_y),
    )
    best_score = -1e9
    best_idx = legal[0]
    for a_idx in legal:
        sim = environment.copy()
        _, _, _, _, _, _, info = sim.step(a_idx)
        nxt = sim.summary()
        sc = 0.0
        if nxt["outcome"] == "Won":
            sc += 5000.0
        elif nxt["outcome"] == "Lost":
            sc -= 5000.0
        sc += 250.0 * (nxt["zone"] - cur["zone"])
        sc += 18.0 * (nxt["score"] - cur["score"])
        sc += 12.0 * (nxt["gems"] - cur["gems"])
        sc += 10.0 * (nxt["keys"] - cur["keys"])
        sc -= 45.0 * max(0, cur["health"] - nxt["health"])
        sc += 20.0 * max(0, nxt["health"] - cur["health"])
        wx, wy = nxt["wizard_position"]
        sc -= 1.5 * (abs(wx - exit_tile[0]) + abs(wy - exit_tile[1]))
        if a_idx >= 4:  # Slight preference for saving wand charges when tied
            sc -= 2.0
        sc += rng.uniform(0.0, 0.25)
        if sc > best_score:
            best_score = sc
            best_idx = a_idx
    return _index_to_action_dict(best_idx)


# ---------------------------------------------------------------------------
# Mode 1: `--dry-run` (ZERO GUI!)
# ---------------------------------------------------------------------------


def run_dry_run(suite: str, cpu_games: int, cpu_max_turns: int) -> int:
    print("=== 1. LOSSLESS .MONKEYSTATE CODEC ROUNDTRIP ACROSS spec/traces/*.jsonl ===")
    trace_files = sorted(TRACES_DIR.glob("*.jsonl"))
    total_records = 0
    for path in trace_files:
        for lineno, line in enumerate(path.read_text().splitlines(), 1):
            if not line.strip():
                continue
            rec = json.loads(line)
            for field in ("before", "after"):
                raw = rec.get(field)
                if not raw:
                    continue
                reencoded = encode_save(decode_save(raw))
                if reencoded != raw.strip():
                    print(f"[FAIL] Roundtrip mismatch in {path.name}:{lineno} ({rec.get('id')}) [{field}]")
                    return 1
            total_records += 1
    print(f"[PASS] {total_records} trace records across {len(trace_files)} files roundtripped 100% byte-for-byte.")

    print("\n=== 2. VERIFIER SANITY CHECK ON EXISTING TRACES (COLD-BOOT SHIMMER PARITY) ===")
    sanity_checked = 0
    for fname in ("turn_basics.jsonl", "artifact_upgrades.jsonl"):
        p = TRACES_DIR / fname
        if not p.exists():
            continue
        prev_after: str | None = None
        for line in p.read_text().splitlines():
            if not line.strip():
                continue
            rec = json.loads(line)
            # Only check fresh cold-boot records (continued sessions carry `ai_dirs` across records).
            continued = prev_after == rec["before"].strip()
            prev_after = rec["after"].strip()
            if continued:
                continue
            diffs = verify_trace_against_core(rec["before"], rec["actions"], rec["after"], cold_boot=True)
            if diffs:
                print(f"[FAIL] Verifier sanity divergence in {fname} {rec['id']}: {diffs}")
                return 1
            sanity_checked += 1
    print(f"[PASS] {sanity_checked} cold-boot historical traces verified 100% bit-for-bit via `Environment`.")

    print(f"\n=== 3. ADVERSARIAL SUITE VALIDATION (--suite {suite}) ===")
    cases = load_suite(suite)
    if not cases:
        print(f"[FAIL] No adversarial cases loaded for suite={suite!r}")
        return 1

    seen_ids: set[str] = set()
    by_family: dict[str, int] = {}
    for c in cases:
        if c.id in seen_ids:
            print(f"[FAIL] Duplicate case id: {c.id}")
            return 1
        seen_ids.add(c.id)
        by_family[c.family] = by_family.get(c.family, 0) + 1

        # Validate lossless codec + oracle trace schema + live driver command translation.
        st = decode_save(c.before)
        if encode_save(st) != c.before.strip():
            print(f"[FAIL] Case {c.id} failed codec roundtrip")
            return 1
        oracle.validate_trace(
            {"id": c.id, "note": c.note, "before": c.before, "actions": c.actions, "after": c.before}
        )
        if st.game is None:
            print(f"[FAIL] Case {c.id} has empty game section")
            return 1
        # Verify action_to_driver_cmds succeeds on the first action.
        _ = action_to_driver_cmds(st, c.actions[0])

        # Load into `Environment` and step all actions cleanly.
        environment = cinco_paus.Environment.from_monkeystate(c.before, observation_mode="omniscient")
        any_exec = False
        for act in c.actions:
            _, executed = step_environment(environment, act)
            any_exec = any_exec or executed
        if c.expect_noop and any_exec:
            print(f"[FAIL] Case {c.id} expected no-op, but `cinco-core` executed an action")
            return 1
        if not c.expect_noop and not any_exec:
            print(f"[FAIL] Case {c.id} expected execution, but `cinco-core` rejected all actions: {c.actions}")
            return 1
        # Verify post-step observation tensors are finite.
        b, w, g_obs, m = environment.observe("omniscient")
        if not (np.isfinite(b).all() and np.isfinite(w).all() and np.isfinite(g_obs).all()):
            print(f"[FAIL] Case {c.id} produced non-finite observation tensors")
            return 1
        if m.shape != (24,):
            print(f"[FAIL] Case {c.id} mask shape {m.shape} != (24,)")
            return 1

    print(f"[PASS] {len(cases)} adversarial cases decoded, validated, and stepped cleanly: {by_family}")

    print(f"\n=== 4. CPU-ONLY `Environment` INVARIANT FUZZ LOOP ({cpu_games} games x {cpu_max_turns} turns) ===")
    py_rng = random.Random(20261214)
    total_steps = 0
    wins = 0
    losses = 0
    for gi in range(cpu_games):
        environment = cinco_paus.Environment(seed=10_000 + gi * 97, observation_mode="belief")
        for _ in range(cpu_max_turns):
            legal = environment.legal_actions()
            if not legal:
                break
            act = py_rng.choice(legal)
            # Verify clone determinism on every 5th turn.
            check_clone = (total_steps % 5 == 0)
            clone = environment.copy() if check_clone else None
            b, w, g_obs, m, _, done, info = environment.step(act)
            if not info["executed"]:
                print(f"[FAIL] Legal action {act} returned executed=False on game {gi}")
                return 1
            if check_clone and clone is not None:
                clone.step(act)
                if clone.summary() != environment.summary():
                    print(f"[FAIL] Non-deterministic clone step on game {gi} action {act}")
                    return 1
            sm = environment.summary()
            if not (0 <= sm["health"] <= 5 and 0 <= sm["zone"] <= 4):
                print(f"[FAIL] Invariant violation on game {gi}: {sm}")
                return 1
            if not (np.isfinite(b).all() and np.isfinite(w).all() and np.isfinite(g_obs).all()):
                print(f"[FAIL] Non-finite obs on game {gi}")
                return 1
            total_steps += 1
            if done:
                if sm["outcome"] == "Won":
                    wins += 1
                elif sm["outcome"] == "Lost":
                    losses += 1
                break
    print(f"[PASS] CPU fuzz loop completed {total_steps} steps ({wins} wins, {losses} losses), 0 invariant violations.")
    return 0


# ---------------------------------------------------------------------------
# Mode 2: `--mode adversarial` (Live GUI — only run when user requests!)
# ---------------------------------------------------------------------------


def _append_regression(path: pathlib.Path, record: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(record) + "\n")


def _load_existing_ids(path: pathlib.Path) -> set[str]:
    if not path.exists():
        return set()
    ids: set[str] = set()
    for line in path.read_text().splitlines():
        if line.strip():
            ids.add(json.loads(line)["id"])
    return ids


def _send_repl(proc: subprocess.Popen[str], cmd: str) -> None:
    assert proc.stdin is not None and proc.stdout is not None
    proc.stdin.write(cmd + "\n")
    proc.stdin.flush()
    reply = proc.stdout.readline().strip()
    if reply != "OK":
        raise RuntimeError(f"REPL driver failed on `{cmd}`: got {reply!r}")


def _wait_for_save_change(prev_raw: str, timeout: float = 3.5) -> tuple[str, bool]:
    prev_norm = normalize_save(prev_raw)
    t0 = time.monotonic()
    while time.monotonic() - t0 < timeout:
        cur = oracle.read_state()
        if normalize_save(cur) != prev_norm:
            time.sleep(0.15)
            return oracle.read_state(), True
        time.sleep(0.06)
    return oracle.read_state(), False


def run_adversarial_live(
    suite: str,
    *,
    name_filter: str | None,
    resume: bool,
    boot_wait: float,
    post_wait: float,
) -> int:
    cases = load_suite(suite)
    if name_filter:
        cases = [c for c in cases if name_filter in c.id or name_filter in c.family]
    out_traces = TRACES_DIR / "fuzz_adversarial.jsonl"
    out_regs = TRACES_DIR / "fuzz_regressions.jsonl"
    done_ids = _load_existing_ids(out_traces) if resume else set()

    oracle.ensure_driver()
    passed = 0
    diverged = 0
    try:
        for idx, c in enumerate(cases, 1):
            if c.id in done_ids:
                print(f"[{idx}/{len(cases)}] SKIP {c.id} (already recorded)")
                continue
            st_before = decode_save(c.before)
            needs_streak_dismiss = st_before.meta[2] >= 5
            active_upgs = (st_before.meta[2] + 1) // 5
            has_wandsleep = any(
                (u // 5) == 4 for u in st_before.extra_6[: min(active_upgs, 10)]
            )
            if len(c.actions) == 1:
                cmds = action_to_driver_cmds(st_before, c.actions[0])
                if needs_streak_dismiss:
                    cmds = ["tap:295:474", "wait:300", *cmds]
                if has_wandsleep:
                    cmds = [*cmds, "wait:5000"]
                oracle.quit_app()
                oracle.write_state(c.before.strip())
                subprocess.run(["open", "-a", "CincoPaus"], check=True)
                time.sleep(boot_wait)
                res = subprocess.run([str(oracle.DRIVER_BIN), *cmds])
                if res.returncode != 0:
                    time.sleep(1.2)
                    subprocess.run([str(oracle.DRIVER_BIN), *cmds], check=True)
                # Poll until CincoPaus finishes animating and writes the post-turn save
                # (multi-effect casts, 4-upgrade Artifacts, and Zone exits can animate > 1s).
                after, changed = _wait_for_save_change(c.before, timeout=3.2)
                if not changed and not c.expect_noop:
                    # Retry once in case splash/GameCenter banner intercepted the first input.
                    subprocess.run([str(oracle.DRIVER_BIN), *cmds], check=False)
                    after, _ = _wait_for_save_change(c.before, timeout=2.5)
                time.sleep(post_wait)
                oracle.quit_app()
                after = oracle.read_state()
            else:
                # Multi-action adversarial sequence inside one clean app session.
                oracle.quit_app()
                oracle.write_state(c.before.strip())
                subprocess.run(["open", "-a", "CincoPaus"], check=True)
                time.sleep(boot_wait)
                repl = subprocess.Popen(
                    [str(oracle.DRIVER_BIN), "repl"],
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    text=True,
                )
                try:
                    if needs_streak_dismiss:
                        _send_repl(repl, "tap:295:474")
                        time.sleep(0.35)
                    cur = oracle.read_state()
                    for act in c.actions:
                        cur_st = decode_save(cur)
                        if cur_st.game is None:
                            break
                        for cmd in action_to_driver_cmds(cur_st, act):
                            _send_repl(repl, cmd)
                        cur, _ = _wait_for_save_change(cur, timeout=3.8)
                    time.sleep(post_wait)
                finally:
                    if repl.stdin:
                        try:
                            repl.stdin.write("quit\n")
                            repl.stdin.flush()
                        except Exception:
                            pass
                    repl.wait(timeout=3)
                    oracle.quit_app()
                after = oracle.read_state()

            oracle.log_trajectory(c.id, c.note, c.before, c.actions, after, dest=out_traces)
            diffs = verify_trace_against_core(c.before, c.actions, after, cold_boot=True)
            if diffs:
                diverged += 1
                print(f"[{idx}/{len(cases)}] DIVERGED {c.id}: {' | '.join(diffs)}")
                _append_regression(
                    out_regs,
                    {
                        "id": c.id,
                        "family": c.family,
                        "note": c.note,
                        "suspect": c.suspect,
                        "before": c.before.strip(),
                        "actions": c.actions,
                        "after": after.strip(),
                        "diffs": diffs,
                    },
                )
            else:
                passed += 1
                print(f"[{idx}/{len(cases)}] PASS {c.id}")
    finally:
        oracle.quit_app()
        oracle.restore_backup()

    print(f"\n=== ADVERSARIAL LIVE SUMMARY: {passed} passed, {diverged} diverged ===")
    return 0 if diverged == 0 else 2


# ---------------------------------------------------------------------------
# Mode 3: `--mode live-games` (Live GUI — only run when user requests!)
# ---------------------------------------------------------------------------


def _make_title_menu_save(seed: int) -> str:
    st = _baseline_template()
    st.discovered_effects = [1] * 50
    st.meta[1] = 0
    st.meta[2] = 0
    st.meta[12] = 0
    st.meta[13] = 0
    st.game = None
    return encode_save(st)


def run_live_games(
    policy: str,
    games: int,
    max_turns: int,
    *,
    seed: int,
    boot_wait: float,
) -> int:
    out_games = TRACES_DIR / "fuzz_live_games.jsonl"
    out_regs = TRACES_DIR / "fuzz_regressions.jsonl"
    py_rng = random.Random(seed)
    oracle.ensure_driver()

    total_turns = 0
    total_divergences = 0

    try:
        for gi in range(games):
            game_id = f"live_{policy}_g{gi:03d}_{seed + gi}"
            # Start a genuinely generated CincoPaus.app Zone-1 game from the Title Menu,
            # then re-launch once cleanly on that Zone-1 save so `ai_dirs == Direction::ALL` and
            # Frame-1 floor-item shimmers match `full_step_parity.rs` identically.
            title_save = _make_title_menu_save(seed + gi)
            z1_save = oracle.run_driver_step(
                title_save, ["hold:295:515:150", "wait:1800"], boot_wait=max(boot_wait, 2.8), post_wait=0.5
            )
            st_z1 = decode_save(z1_save)
            if st_z1.game is None:
                print(f"[warn] {game_id}: Title Menu tap did not start a Game; skipping.")
                continue

            oracle.quit_app()
            oracle.write_state(z1_save)
            subprocess.run(["open", "-a", "CincoPaus"], check=True)
            time.sleep(boot_wait)

            repl = subprocess.Popen(
                [str(oracle.DRIVER_BIN), "repl"],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                text=True,
            )

            # Initialize live Rust mirror with exact cold-boot Frame-1 item shimmers.
            cold_shimmers = len(st_z1.game.items)
            cold_warped = len(st_z1.game.warped_items)
            environment = cinco_paus.Environment.from_monkeystate(
                _with_adjusted_seed(z1_save, cold_shimmers), observation_mode="omniscient"
            )
            applied_warped_shimmers = False
            cur_raw = z1_save
            taken_actions: list[dict[str, Any]] = []
            diverged_this_game = False

            try:
                for turn in range(max_turns):
                    cur_st = decode_save(cur_raw)
                    if cur_st.game is None:
                        break
                    act = pick_policy_action(environment, cur_st, policy, py_rng)
                    if act is None:
                        break

                    zone_before = environment.summary()["zone"]
                    _, executed = step_environment(environment, act)
                    if not executed:
                        break
                    extra_seed = 0
                    if not applied_warped_shimmers and environment.summary()["zone"] != zone_before and cold_warped > 0:
                        extra_seed = cold_warped
                        applied_warped_shimmers = True

                    cmds = action_to_driver_cmds(cur_st, act, fast=(act["kind"] == "move"))
                    for cmd in cmds:
                        _send_repl(repl, cmd)
                    timeout = 3.8 if act["kind"] in ("cast", "cast_personal_wand") else 2.4
                    nxt_raw, changed = _wait_for_save_change(cur_raw, timeout=timeout)
                    if not changed:
                        # Retry once in case macOS dropped a single HID drag.
                        for cmd in cmds:
                            _send_repl(repl, cmd)
                        nxt_raw, changed = _wait_for_save_change(cur_raw, timeout=timeout)
                    if act["kind"] in ("cast", "cast_personal_wand"):
                        time.sleep(0.35)
                        nxt_raw = oracle.read_state()

                    taken_actions.append(act)
                    total_turns += 1
                    diffs = compare_environment_against_save(
                        environment, nxt_raw, extra_seed_steps=extra_seed
                    )
                    if diffs:
                        total_divergences += 1
                        diverged_this_game = True
                        print(f"[DIVERGED] {game_id} turn {turn} ({act}): {' | '.join(diffs)}")
                        _append_regression(
                            out_regs,
                            {
                                "id": f"{game_id}_t{turn:03d}",
                                "family": f"live_{policy}",
                                "note": f"Live turn {turn} divergence on {act}",
                                "before": cur_raw.strip(),
                                "actions": [act],
                                "after": nxt_raw.strip(),
                                "diffs": diffs,
                            },
                        )
                        cur_raw = nxt_raw
                        break

                    cur_raw = nxt_raw
                    if decode_save(cur_raw).game is None:
                        break
            finally:
                if repl.stdin:
                    try:
                        repl.stdin.write("quit\n")
                        repl.stdin.flush()
                    except Exception:
                        pass
                repl.wait(timeout=3)
                oracle.quit_app()

            if taken_actions:
                oracle.log_trajectory(
                    game_id,
                    f"Live differential game (policy={policy}, turns={len(taken_actions)}, diverged={diverged_this_game})",
                    z1_save,
                    taken_actions,
                    cur_raw,
                    dest=out_games,
                )
            status = "DIVERGED" if diverged_this_game else "PASS"
            print(f"[{gi + 1}/{games}] {status} {game_id}: {len(taken_actions)} turns verified.")
    finally:
        oracle.quit_app()
        oracle.restore_backup()

    print(f"\n=== LIVE GAMES SUMMARY: {total_turns} turns across {games} games, {total_divergences} divergences ===")
    return 0 if total_divergences == 0 else 2


# ---------------------------------------------------------------------------
# CLI Entrypoint
# ---------------------------------------------------------------------------


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Cinco Paus v1.10 Differential Fuzzer & Exact Verifier")
    p.add_argument("--dry-run", action="store_true", help="Zero-GUI validation of codec, verifier, cases, and CPU invariants")
    p.add_argument("--mode", choices=("adversarial", "live-games"), help="Live GUI fuzzing mode (requires free screen)")
    p.add_argument(
        "--suite",
        choices=(
            "effects",
            "ai_artifacts",
            "all",
            "adversarial_cast",
            "adversarial_ai",
            "adversarial_streak",
            "adversarial_artifacts",
            "adversarial",
            "redteam_wave2",
        ),
        default="all",
        help="Adversarial case suite",
    )
    p.add_argument("--policy", choices=("random", "gofai"), default="gofai", help="Action policy for --mode live-games")
    p.add_argument("--games", type=int, default=5, help="Number of games for --mode live-games")
    p.add_argument("--max-turns", type=int, default=60, help="Max turns per game for --mode live-games")
    p.add_argument("--cpu-games", type=int, default=25, help="CPU invariant fuzz games during --dry-run")
    p.add_argument("--cpu-max-turns", type=int, default=60, help="Max turns per CPU fuzz game during --dry-run")
    p.add_argument("--seed", type=int, default=202601, help="Base RNG seed for live-games / random policy")
    p.add_argument("--filter", dest="name_filter", default=None, help="Substring filter for adversarial case IDs/families")
    p.add_argument("--resume", action="store_true", help="Skip adversarial cases already in fuzz_adversarial.jsonl")
    p.add_argument("--boot-wait", type=float, default=2.6, help="Seconds to wait after launching CincoPaus.app (>=2.4)")
    p.add_argument("--post-wait", type=float, default=0.45, help="Seconds to wait after actions before quitting app")
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if args.dry_run:
        return run_dry_run(args.suite, args.cpu_games, args.cpu_max_turns)
    if args.mode == "adversarial":
        return run_adversarial_live(
            args.suite,
            name_filter=args.name_filter,
            resume=args.resume,
            boot_wait=args.boot_wait,
            post_wait=args.post_wait,
        )
    if args.mode == "live-games":
        return run_live_games(
            args.policy,
            args.games,
            args.max_turns,
            seed=args.seed,
            boot_wait=args.boot_wait,
        )
    build_parser().print_help()
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
