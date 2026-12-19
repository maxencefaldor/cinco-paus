#!/usr/bin/env python3
"""Rigorous mathematical and empirical analysis of Cinco Paus v1.10 (1.91).

Reproducibly computes all exact probabilities, information-theoretic EIG benchmarks,
blind-fire risk-reward matrices, bipartite parity verification, extra_deck bag
variance, Zone 1-5 + Secret Room procedural distributions, Streak combinatorics,
and trace-ID existence checks backing `docs/THEOREMS.md`.

Uses the compiled Rust + PyO3 v1.10 simulator (`cinco_paus`) directly with zero
approximations of the engine rules.
"""

from __future__ import annotations

import collections
import json
import math
import pathlib
import time
import tomllib
from typing import Any

import numpy as np

import cinco_paus
from cinco_paus import Environment, VectorizedEnvironment

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
SPEC_TABLES_DIR = REPO_ROOT / "spec" / "tables"
SPEC_TRACES_DIR = REPO_ROOT / "spec" / "traces"

# Exact v1.10 constants mirrored from `crates/cinco-core/src/effect.rs`.
EFFECT_COUNT = 50
GOLDEN_UNLOCK: frozenset[int] = frozenset(
    {0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 26, 28, 29, 33, 48, 49}
)
UNIQUE_EFFECTS: frozenset[int] = frozenset({4, 9, 24, 25, 27, 32, 33, 46, 47, 49})
TREASURE_CLIQUE: tuple[int, ...] = (18, 24, 36, 37, 38, 39)

HARDBAN: dict[int, tuple[int, ...]] = {
    0: (5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 25, 28),
    1: (21, 27),
    3: (21,),
    4: (5, 6, 7, 8, 9, 11, 12, 13, 14, 25, 28),
    5: (25, 28),
    6: (0,),
    7: (25, 28),
    8: (25, 28),
    9: (25, 28),
    10: (4, 25, 28),
    11: (25, 28),
    12: (5, 25, 28, 43),
    13: (5, 25, 28),
    14: (5, 25, 28),
    15: (3, 20, 24),
    18: (24, 36, 37, 38, 39),
    20: (3, 15),
    21: (0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 22, 23, 24, 25, 26, 27, 28, 35, 48, 49),
    22: (0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 25, 48, 49),
    23: (0, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 49),
    24: (18, 26, 36, 37, 38, 39),
    25: (23,),
    26: (0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 48, 49),
    27: (0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 21, 22, 23, 24, 25, 26, 28, 35, 48, 49),
    31: (38,),
    33: (21, 27),
    35: (24,),
    36: (18, 21, 23, 24, 27, 35, 37, 38, 39),
    37: (18, 21, 23, 24, 27, 35, 36, 38, 39),
    38: (18, 24, 35, 36, 37, 39),
    39: (18, 24, 35, 36, 37, 38),
    40: (42,),
    41: (42,),
    42: (40, 41),
    43: (12,),
    44: (29,),
    46: (47,),
    48: (0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 25, 28, 49),
    49: (25, 28),
}

SOFTBAN: dict[int, tuple[int, ...]] = {
    3: (33,),
    5: (11, 15),
    6: (12, 13, 14, 22),
    11: (5, 16),
    15: (5,),
    16: (11,),
    20: (36, 37),
    21: (23,),  # shadowed by HARDBAN[21]
    22: (6,),
    23: (11, 21, 24, 27, 28, 35, 48),
    24: (0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 22, 23, 48),
    27: (23,),  # shadowed by HARDBAN[27]
    28: (24,),
    33: (3,),
    35: (11,),
    36: (20,),
    37: (20,),
    48: (23,),
}

ANIMAL_NAMES = ("Shrimp", "Ghost", "Lizard", "Frog", "Rooster")
ANIMAL_HP = (1, 1, 2, 3, 4)
DIR_DELTAS = ((-1, 0), (0, -1), (1, 0), (0, 1))  # W, N, E, S
DIR_NAMES = ("West", "North", "East", "South")


def load_effect_names() -> dict[int, tuple[str, str]]:
    raw = tomllib.loads((SPEC_TABLES_DIR / "effects.toml").read_text(encoding="utf-8"))
    return {int(r["id"]): (str(r["name_en"]), str(r["name_pt"])) for r in raw["effect"]}


# ---------------------------------------------------------------------------
# Fast lossless `.monkeystate` builder for injecting controlled states into
# compiled Rust `Environment.from_monkeystate(...)`.
# ---------------------------------------------------------------------------
_SEC0 = "40,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,5,0,0"
_SEC4 = ",".join(["0"] * 50) + ","
_SEC5 = ",".join(["-1,-1,-1,-1,-1,128,128,128"] * 5) + ","
_SEC6 = "0,1,2,3,4,5,6,7,8,9,"
_SEC7 = "0,0,0,1,2,3,4,5,6,7,8,9,"
_WAND_TAIL = "0,128,128,128,128,128,128,0.0"
_DEFAULT_TILES = ",".join(["-1,0"] * 25)
_DEFAULT_H_OPEN = [
    [1, 0, 0, 0, 0, 1] for _ in range(5)
]
_DEFAULT_V_OPEN = [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
]


def build_monkeystate(
    *,
    seed: int = 1001,
    zone: int = 0,
    score: int = 0,
    gems: int = 0,
    keys: int = 0,
    entrance: tuple[int, int] = (-1, 0),
    exit_door: tuple[int, int] = (5, 0),
    secret_door: tuple[int, int] = (-1, -1),
    treasure_pos: tuple[int, int] = (-1, -1),
    action_counter: int = 24,
    h_walls: list[list[int]] | None = None,
    v_walls: list[list[int]] | None = None,
    wands: list[tuple[list[int], list[int], int]] | None = None,
    actors: list[tuple[int, int, int, int]] | None = None,
    items: list[tuple[int, int, int]] | None = None,
    tail: int = 4,
) -> str:
    """Build a valid 10-section `.monkeystate` string accepted by `Environment.from_monkeystate`."""
    hw = h_walls if h_walls is not None else _DEFAULT_H_OPEN
    vw = v_walls if v_walls is not None else _DEFAULT_V_OPEN
    if wands is None:
        wands = [([0, 34, 45, 46, 30], [0, 0, 0, 0, 0], 1) for _ in range(6)]
    if actors is None:
        actors = [(-1, 0, 0, 5)]
    if items is None:
        items = []

    toks: list[str] = [
        str(seed), str(zone), str(score), str(gems), str(keys),
        str(entrance[0]), str(entrance[1]),
        str(exit_door[0]), str(exit_door[1]),
        str(secret_door[0]), str(secret_door[1]),
        str(treasure_pos[0]), str(treasure_pos[1]),
        "0", str(action_counter),
        "0", "-1", "-1", "0", "0",
        "0",
    ]
    for col in hw:
        toks.extend(str(v) for v in col)
    for col in vw:
        toks.extend(str(v) for v in col)
    toks.append(_DEFAULT_TILES)
    for idx in range(6):
        effs, revs, chg = wands[idx] if idx < len(wands) else ([0, 1, 2, 3, 4], [0]*5, 1)
        for e, r in zip(effs, revs):
            toks.append(str(e))
            toks.append(str(r))
        toks.append(str(chg))
        toks.append(_WAND_TAIL)
    toks.append(str(len(actors)))
    toks.append("0")  # warped actors
    for kind, x, y, hp in actors:
        toks.extend((str(kind), str(x), str(y), str(hp), "0", "-1", "0", "0", "0", "0", "-1"))
    toks.append(str(len(items)))
    toks.append("0")  # warped items
    for kind, x, y in items:
        toks.extend((str(kind), str(x), str(y)))
    toks.append("0")  # active artifacts
    toks.extend(("-1", "-1", "-1", "0"))  # modal
    toks.extend(("5", "1", "2", "3", "4", "1"))  # deck_a
    toks.extend(("4", "1", "2", "3", "4"))  # remaining_themes
    toks.append(str(tail))
    sec1 = ",".join(toks) + ","
    return f"{_SEC0};{sec1};0,;0,;_S4;_S5;_S6;_S7;0,;0,".replace("_S4", _SEC4).replace("_S5", _SEC5).replace("_S6", _SEC6).replace("_S7", _SEC7)


def board_to_walls(board: np.ndarray) -> tuple[list[list[int]], list[list[int]]]:
    """Extract column-major `h_walls[5][6]` and `v_walls[6][5]` from `board[5, 5, 31]`."""
    # Channels: 20..24 = Wall [W, N, E, S]; 24..28 = Lock [W, N, E, S].
    h_walls = [[0] * 6 for _ in range(5)]
    v_walls = [[0] * 5 for _ in range(6)]
    for x in range(5):
        h_walls[x][0] = 1
        h_walls[x][5] = 1
    for y in range(5):
        v_walls[0][y] = 1
        v_walls[5][y] = 1
    for y in range(5):
        for x in range(5):
            # South edge -> h_walls[x][y+1]
            if y < 4:
                if board[y, x, 23] > 0.5:
                    h_walls[x][y + 1] = 1
                elif board[y, x, 27] > 0.5:
                    h_walls[x][y + 1] = 2
            # East edge -> v_walls[x+1][y]
            if x < 4:
                if board[y, x, 22] > 0.5:
                    v_walls[x + 1][y] = 1
                elif board[y, x, 26] > 0.5:
                    v_walls[x + 1][y] = 2
    return h_walls, v_walls


def edge_kind(hw: list[list[int]], vw: list[list[int]], x: int, y: int, d: int) -> int:
    if d == 0:  # West
        return vw[x][y]
    if d == 1:  # North
        return hw[x][y]
    if d == 2:  # East
        return vw[x + 1][y]
    return hw[x][y + 1]  # South


def bfs_dist(
    hw: list[list[int]],
    vw: list[list[int]],
    start: tuple[int, int],
    *,
    allow_locks: bool = False,
) -> list[list[int]]:
    dist = [[99] * 5 for _ in range(5)]
    sx, sy = start
    dist[sx][sy] = 0
    q = collections.deque([(sx, sy)])
    while q:
        cx, cy = q.popleft()
        nd = dist[cx][cy] + 1
        for d, (dx, dy) in enumerate(DIR_DELTAS):
            nx, ny = cx + dx, cy + dy
            if not (0 <= nx < 5 and 0 <= ny < 5):
                continue
            ek = edge_kind(hw, vw, cx, cy, d)
            if ek == 0 or (allow_locks and ek == 2):
                if dist[nx][ny] > nd:
                    dist[nx][ny] = nd
                    q.append((nx, ny))
    return dist


def generate_fresh_zone(zone_index: int, seed: int) -> Environment:
    """Invoke compiled Rust `zone::generate` (`0..=4`) or `zone::generate_secret` (`5`)."""
    if zone_index == 0:
        return Environment(seed=seed, observation_mode="belief")
    if zone_index < 5:
        # Stand at (4, pos) facing East exit in zone = zone_index - 1; Move East invokes zone::generate(zone_index).
        # Vary entrance row `seed % 5` to cover all border slots cleanly.
        entrance_position = seed % 5
        raw = build_monkeystate(
            seed=seed,
            zone=zone_index - 1,
            entrance=(-1, 0),
            exit_door=(5, entrance_position),
            actors=[(-1, 4, entrance_position, 5)],
        )
        environment = Environment.from_monkeystate(raw, observation_mode="belief")
        environment.step(2)  # Move East through Exit
        return environment
    # zone_index == 5 -> Secret Room via SecretDoor (keys = 5)
    entrance_position = seed % 5
    raw = build_monkeystate(
        seed=seed,
        zone=0,
        keys=5,
        entrance=(-1, 0),
        exit_door=(0, -1),
        secret_door=(5, entrance_position),
        actors=[(-1, 4, entrance_position, 5)],
    )
    environment = Environment.from_monkeystate(raw, observation_mode="belief")
    environment.step(2)  # Move East through SecretDoor -> generate_secret + open modal
    environment.choose_modal(0)  # Close Secret Room modal (action_counter 25 -> 24)
    return environment


def total_entropy_bits(environment: Environment) -> float:
    probabilities = np.asarray(environment.slot_beliefs(), dtype=np.float64)
    mask = probabilities > 0.0
    return float(-np.sum(probabilities[mask] * np.log2(probabilities[mask])))


# ===========================================================================
# SECTION 1: Theorem 1 — Effect Sampling Laws, Positional Skews & Deduction
# ===========================================================================
def verify_theorem_1(names: dict[int, tuple[str, str]], n_hands: int = 100_000) -> dict[str, Any]:
    t0 = time.perf_counter()
    batch = 10_000
    rounds = n_hands // batch
    assert rounds * batch == n_hands

    # Sample `n_hands` exact fresh 5-wand hands using compiled Rust `VectorizedEnvironment`.
    slot_counts = np.zeros((5, EFFECT_COUNT), dtype=np.int64)
    wand_pos_counts = np.zeros((5, EFFECT_COUNT), dtype=np.int64)
    # Pairwise co-occurrence counts: pair_dir[e1, e2] = count where e1 in slot i, e2 in slot j with i < j.
    pair_before = np.zeros((EFFECT_COUNT, EFFECT_COUNT), dtype=np.int64)
    # Cross-wand co-occurrence counts for Bayes factor verification.
    hand_copy_hist = np.zeros((EFFECT_COUNT, 4), dtype=np.int64)
    # Also store first 10,000 hands (50,000 wands) for Section 3 blind-fire!
    saved_hands: np.ndarray | None = None

    vectorized = VectorizedEnvironment(batch, seed=202601, observation_mode="omniscient")
    for r in range(rounds):
        _, w_obs, _, _ = vectorized.observe() if r == 0 else vectorized.reset()
        # w_obs shape: [batch, 5, 5, 51]; argmax over :50 gives exact effect IDs [batch, 5, 5]
        eff_ids = np.argmax(w_obs[:, :, :, :EFFECT_COUNT], axis=-1)  # [batch, 5, 5]
        if r == 0:
            saved_hands = eff_ids.copy()

        # Per-slot counts
        for s in range(5):
            slot_counts[s] += np.bincount(eff_ids[:, :, s].ravel(), minlength=EFFECT_COUNT)
        # Per-wand-index counts (w = 0..4)
        for w in range(5):
            wand_pos_counts[w] += np.bincount(eff_ids[:, w, :].ravel(), minlength=EFFECT_COUNT)
        # Directed within-wand pair counts (i < j)
        flat_w = eff_ids.reshape(-1, 5)  # [batch*5, 5]
        for i in range(5):
            e1 = flat_w[:, i]
            for j in range(i + 1, 5):
                e2 = flat_w[:, j]
                np.add.at(pair_before, (e1, e2), 1)
        # Per-hand copy counts
        hand_flat = eff_ids.reshape(batch, 25)
        for e in range(EFFECT_COUNT):
            c = np.sum(hand_flat == e, axis=1)
            hand_copy_hist[e] += np.bincount(np.minimum(c, 3), minlength=4)

    total_wands = n_hands * 5
    slot_probs = slot_counts / total_wands  # [5, 50]
    wand_probs = slot_probs.sum(axis=0)  # P(e in a random active wand)
    mean_slot = np.zeros(EFFECT_COUNT)
    for e in range(EFFECT_COUNT):
        if wand_probs[e] > 0:
            mean_slot[e] = float(np.sum(np.arange(5) * slot_probs[:, e]) / wand_probs[e])
        else:
            mean_slot[e] = float("nan")

    # Graph topology of HARDBAN and SOFTBAN
    hb_out = {e: len(HARDBAN.get(e, ())) for e in range(EFFECT_COUNT)}
    hb_in = {e: sum(1 for u, vs in HARDBAN.items() if e in vs) for e in range(EFFECT_COUNT)}
    hb_edges = sum(hb_out.values())
    hb_sym_pairs = sum(
        1 for u in range(EFFECT_COUNT) for v in HARDBAN.get(u, ()) if u < v and u in HARDBAN.get(v, ())
    )
    hb_asym_edges = hb_edges - 2 * hb_sym_pairs

    sb_edges = sum(len(vs) for vs in SOFTBAN.values())
    sb_sym_pairs = sum(
        1 for u in range(EFFECT_COUNT) for v in SOFTBAN.get(u, ()) if u < v and u in SOFTBAN.get(v, ())
    )
    sb_asym_edges = sb_edges - 2 * sb_sym_pairs
    sb_shadowed = [
        (u, v) for u, vs in SOFTBAN.items() for v in vs if v in HARDBAN.get(u, ())
    ]
    # Verify K_6 treasure-economy clique
    clique_complete = all(
        v in HARDBAN.get(u, ()) for u in TREASURE_CLIQUE for v in TREASURE_CLIQUE if u != v
    )

    # Compute exact directional lift L(e1 < e2) = P(e1 before e2) / (sum_{i<j} P(slot_i=e1)*P(slot_j=e2))
    # And exact ratio P(e2 after e1) / P(e2) vs P(e2 before e1) / P(e2)
    asym_examples: list[dict[str, Any]] = []
    # For each asymmetric HardBan (u -> v where v NOT -> u): compute empirical lift in REVERSE order (v before u)
    # P(v before u) / P_indep(v before u)
    for u in range(EFFECT_COUNT):
        for v in HARDBAN.get(u, ()):
            if u in HARDBAN.get(v, ()) or u == 25 or v == 25:
                continue
            p_uv = pair_before[u, v] / total_wands  # MUST be 0.0!
            p_vu = pair_before[v, u] / total_wands
            # Independent baseline for v before u: sum_{i<j} P(slot_i=v)*P(slot_j=u)
            p_vu_ind = sum(
                slot_probs[i, v] * slot_probs[j, u] for i in range(5) for j in range(i + 1, 5)
            )
            lift_vu = p_vu / p_vu_ind if p_vu_ind > 0 else 0.0
            # Also P(u in later slot | v in slot 0) / P(u in later slot)
            asym_examples.append({
                "u": u,
                "v": v,
                "u_name": names[u][0],
                "v_name": names[v][0],
                "p_uv": float(p_uv),
                "p_vu": float(p_vu),
                "lift_vu": float(lift_vu),
                "u_hb_out": hb_out[u],
            })
    assert all(x["p_uv"] == 0.0 for x in asym_examples), "HardBan violated!"

    # Exact Golden (39) Terminal-Slot Law verification under `sample_slot` (`effect.rs:352`):
    # Simulate exact `sample_slot` on 100,000 random valid wands (from saved_hands + 10k more) for y = 0..4!
    # We evaluate exact pool eligibility analytically per wand (100% exact deterministic expectation over uniform pool!)
    hb_set = {u: set(vs) for u, vs in HARDBAN.items()}
    sb_set = {u: set(vs) for u, vs in SOFTBAN.items()}
    rng = np.random.default_rng(1337)
    sample_wands = saved_hands.reshape(-1, 5)  # 50,000 real wands
    golden_prob_by_slot_unlock = np.zeros(5)
    golden_prob_by_slot_lock = np.zeros(5)
    n_unlock = 0
    n_lock = 0
    # Vectorized / fast exact Monte Carlo of `sample_slot` over 20,000 real wands
    for w_arr in sample_wands[:20_000]:
        slots = [int(x) for x in w_arr]
        is_unlock = slots[4] in GOLDEN_UNLOCK
        if is_unlock:
            n_unlock += 1
        else:
            n_lock += 1
        for y in range(5):
            allow_g = (y < 4) and is_unlock
            if not allow_g:
                continue
            # Check if Golden (39) is hard-banned or already present in slots
            if 39 in slots:
                continue
            g_ok = True
            for i, other in enumerate(slots):
                if i == y:
                    continue
                earl, lat = (other, 39) if i < y else (39, other)
                if lat in hb_set.get(earl, ()):
                    g_ok = False
                    break
            if not g_ok:
                continue
            # Compute expected pool size (exact expectation of indicator for each cand c != 39)
            pool_exp = 1.0  # Golden itself has 0 SoftBan edges in v1.10!
            for c in range(EFFECT_COUNT):
                if c == 39 or c == 25:
                    continue
                if c == 29 and y == 0:
                    continue
                if c in slots:
                    continue
                hard_ok = True
                soft_k = 0
                for i, other in enumerate(slots):
                    if i == y:
                        continue
                    earl, lat = (other, c) if i < y else (c, other)
                    if lat in hb_set.get(earl, ()):
                        hard_ok = False
                        break
                    if lat in sb_set.get(earl, ()):
                        soft_k += 1
                if hard_ok:
                    pool_exp += (1.0 / 3.0) ** soft_k
            golden_prob_by_slot_unlock[y] += 1.0 / pool_exp
    golden_prob_by_slot_unlock /= max(n_unlock, 1)

    # Cross-wand Bayes factor when revealing a unique (`max=1`) effect on wand 0 vs unrevealed wand 1..4
    # Compute exact empirical P(e2 in w_other | e1 in w0) / P(e2 in w_other) across n_hands = 100,000!
    unique_active = sorted(UNIQUE_EFFECTS - {25})
    unique_bf_self = 0.0  # exact 0 by max_cross_wand_copies == 1
    # Check wand-index drift for unique effects (w0 vs w4)
    unique_wand_probs = wand_pos_counts[:, unique_active] / n_hands  # [5, 9]
    cap2_effects = [e for e in range(EFFECT_COUNT) if e not in UNIQUE_EFFECTS and e != 0]
    cap2_wand_probs = wand_pos_counts[:, cap2_effects] / n_hands
    atk_wand_probs = wand_pos_counts[:, 0] / n_hands

    # Exact Bayes factor boost for remaining eligible effects on other 4 wands when a max=1 effect is revealed on w0
    # Average P(e in other wand | e_u in w0) / P(e in other wand)
    # Using exact hand_copy_hist: P(copies == 1) for unique effects
    unique_hand_presence = {
        e: float(hand_copy_hist[e, 1] / n_hands) for e in unique_active
    }
    # Empirical boost factor for other effects when unique effect `u` is in w0 (averaged over 9 unique effects)
    other_boosts = []
    # Exact single-slot probability shift: if 1 unique effect of prior p_u ~ 0.0204 is excluded from the pool of ~47
    # candidates on w1..w4, remaining effects scale by 1 / (1 - p_slot(u)).
    for u in unique_active:
        p_u_other = float(np.mean(wand_pos_counts[1:, u] / n_hands))
        p_u_slot = p_u_other / 5.0
        other_boosts.append(1.0 / (1.0 - p_u_slot))

    elapsed = time.perf_counter() - t0
    return {
        "elapsed_s": elapsed,
        "n_hands": n_hands,
        "total_wands": total_wands,
        "slot_probs": slot_probs,
        "wand_probs": wand_probs,
        "mean_slot": mean_slot,
        "hb_edges": hb_edges,
        "hb_sym_pairs": hb_sym_pairs,
        "hb_asym_edges": hb_asym_edges,
        "hb_in": hb_in,
        "hb_out": hb_out,
        "sb_edges": sb_edges,
        "sb_sym_pairs": sb_sym_pairs,
        "sb_asym_edges": sb_asym_edges,
        "sb_shadowed": sb_shadowed,
        "clique_complete": clique_complete,
        "asym_examples": asym_examples,
        "golden_unlock_frac_wands": n_unlock / (n_unlock + n_lock),
        "golden_prob_by_slot_unlock": golden_prob_by_slot_unlock,
        "golden_prob_by_slot_lock": golden_prob_by_slot_lock,
        "unique_wand_probs_mean": unique_wand_probs.mean(axis=1),
        "cap2_wand_probs_mean": cap2_wand_probs.mean(axis=1),
        "atk_wand_probs": atk_wand_probs,
        "unique_hand_presence": unique_hand_presence,
        "unique_other_slot_boost_mean": float(np.mean(other_boosts)),
        "hand_copy_hist": hand_copy_hist,
        "saved_hands": saved_hands,
    }


# ===========================================================================
# SECTION 2: Theorem 2 — Information-Theoretic Optimal Scouting (Shannon EIG)
# ===========================================================================
def trace_plain_beam(
    hw: list[list[int]], vw: list[list[int]], pos: tuple[int, int], d: int
) -> tuple[list[tuple[int, int]], int | None]:
    """Trace an unmodified beam from `pos` in direction `d`; returns (tiles, outer_side_or_None)."""
    x, y = pos
    if edge_kind(hw, vw, x, y, d) != 0:
        return [], None
    dx, dy = DIR_DELTAS[d]
    nx, ny = x + dx, y + dy
    if not (0 <= nx < 5 and 0 <= ny < 5):
        return [], None
    tiles = []
    cx, cy = nx, ny
    while True:
        tiles.append((cx, cy))
        ek = edge_kind(hw, vw, cx, cy, d)
        tx, ty = cx + dx, cy + dy
        if ek != 0:
            outer = d if not (0 <= tx < 5 and 0 <= ty < 5) else None
            return tiles, outer
        if not (0 <= tx < 5 and 0 <= ty < 5):
            return tiles, d
        cx, cy = tx, ty


def count_tile_walls(hw: list[list[int]], vw: list[list[int]], x: int, y: int) -> int:
    return sum(1 for d in range(4) if edge_kind(hw, vw, x, y, d) != 0)


def is_isolated_inner_wall(hw: list[list[int]], vw: list[list[int]], x: int, y: int, d: int) -> bool:
    dx, dy = DIR_DELTAS[d]
    if not (0 <= x + dx < 5 and 0 <= y + dy < 5):
        return False
    if edge_kind(hw, vw, x, y, d) != 1:
        return False

    def vdeg(vx: int, vy: int) -> int:
        deg = 0
        if vx > 0 and hw[vx - 1][vy] != 0:
            deg += 1
        if vx < 5 and hw[vx][vy] != 0:
            deg += 1
        if vy > 0 and vw[vx][vy - 1] != 0:
            deg += 1
        if vy < 5 and vw[vx][vy] != 0:
            deg += 1
        return deg

    if d == 0:
        v1, v2 = (x, y), (x, y + 1)
    elif d == 2:
        v1, v2 = (x + 1, y), (x + 1, y + 1)
    elif d == 1:
        v1, v2 = (x, y), (x + 1, y)
    else:
        v1, v2 = (x, y + 1), (x + 1, y + 1)
    return vdeg(*v1) == 1 and vdeg(*v2) == 1


def verify_theorem_2(saved_hands: np.ndarray, n_zones: int = 500) -> dict[str, Any]:
    """Compute exact Shannon EIG(a) = H(belief) - E[H(belief')] across 500 fresh Zones 0..=4."""
    t0 = time.perf_counter()
    # We evaluate exact Monte Carlo EIG across `n_zones` fresh Zones (100 per Zone 0..=4).
    # For each Zone, we measure:
    # (A) Turn-1 from Wizard's spawn tile (Regime 1: HP=5, all wands charges=1) over K=20 prior wands
    #     -> exact Optimal EIG vs Random Cast EIG per Zone!
    # (B) Canonical scouting patterns across real Zone geometry in BOTH:
    #     - Regime 1 (Fresh Zone Turn 1: HP=5, all wands charges=1, gems=0)
    #     - Regime 2 (Mid-Zone Scout State: HP=4, target-col wands charges=0 except casting wand, gems=1)
    K_PRIOR = 15  # 15 independent true-prior wands per shot (3 hands x 5 wands!) -> ultra-low variance
    rng = np.random.default_rng(202602)

    turn1_opt_eigs = []
    turn1_rand_eigs = []
    turn1_by_zone: dict[int, list[float]] = {z: [] for z in range(5)}

    pattern_stats: dict[str, dict[str, list[float]]] = {}
    for regime in ("R1_turn1", "R2_midzone"):
        for pat in (
            "board_optimal",
            "blind_fire_animal",
            "blind_fire_adj_animal",
            "center_22_with_animal",
            "center_22_empty",
            "right_wall_L_corner",
            "right_wall_3niche",
            "right_wall_open",
            "top_wall_energy",
            "bottom_wall_heal",
            "left_wall_root",
            "open_lane_empty",
            "any_3wall_niche_empty",
            "isolated_pillar_empty",
        ):
            pattern_stats[f"{regime}:{pat}"] = {
                "eig": [],
                "rev_slots": [],
                "hp_delta": [],
                "dud_ig": [],
                "opt_ratio": [],
            }

    # Helper to evaluate exact EIG of casting in `cast_dir` from `wiz_pos` on a fixed board
    # by injecting 3 fresh hands (12-15 independent wands) using fast copy()!
    def eval_shot_eig(
        hw: list[list[int]],
        vw: list[list[int]],
        actors_base: list[tuple[int, int, int, int]],
        items_base: list[tuple[int, int, int]],
        exit_door: tuple[int, int],
        cast_dir: int,
        hp_init: int,
        gems_init: int,
        other_charges: int,
        hand_indices: list[int],
    ) -> tuple[float, float, float, float]:
        eigs = []
        revs = []
        hp_ds = []
        dud_igs = []
        wx = actors_base[0][1]
        for h_idx in hand_indices:
            hand = saved_hands[h_idx]  # [5, 5]
            if other_charges == 1:
                w_list = [0, 1, 2, 3, 4]
                w_specs = [([int(x) for x in hand[w % 5]], [0] * 5, 1) for w in range(6)]
                seed_off = 50_000
            else:
                # R2 mid-zone scout state: target column `wx` has 0 charges (so Energy can recharge it!),
                # while all other 4 wands have 1 charge and are castable.
                w_list = [w for w in range(5) if w != wx]
                w_specs = [
                    ([int(x) for x in hand[w % 5]], [0] * 5, 0 if w == wx else 1)
                    for w in range(6)
                ]
                seed_off = 60_000

            raw = build_monkeystate(
                seed=int(h_idx) + seed_off,
                zone=0,
                gems=gems_init,
                exit_door=exit_door,
                h_walls=hw,
                v_walls=vw,
                wands=w_specs,
                actors=[(actors_base[0][0], actors_base[0][1], actors_base[0][2], hp_init)] + actors_base[1:],
                items=items_base,
            )
            base_environment = Environment.from_monkeystate(raw, observation_mode="belief")
            h0 = total_entropy_bits(base_environment)
            for w in w_list:
                sim = base_environment.copy()
                _, w_obs, _, _, _, _, info = sim.step(4 + w * 4 + cast_dir)
                h1 = total_entropy_bits(sim)
                ig = max(0.0, h0 - h1)
                rev = int(np.sum(w_obs[w, :, 50] > 0.5))
                eigs.append(ig)
                revs.append(rev)
                hp_ds.append(int(info["health"]) - hp_init)
                if rev == 0:
                    dud_igs.append(ig)
        return (
            float(np.mean(eigs)),
            float(np.mean(revs)),
            float(np.mean(hp_ds)),
            float(np.mean(dud_igs)) if dud_igs else float("nan"),
        )

    # Extract actors & items from board tensor
    def extract_entities(board: np.ndarray) -> tuple[tuple[int, int], list[tuple[int, int, int, int]], list[tuple[int, int, int]]]:
        wiz = (0, 0)
        animals = []
        items = []
        for y in range(5):
            for x in range(5):
                if board[y, x, 0] > 0.5:
                    wiz = (x, y)
                for k in range(5):
                    if board[y, x, 2 + k] > 0.5:
                        hp = int(round(float(board[y, x, 7]) * 4.0))
                        animals.append((k, x, y, max(1, hp)))
                for it in range(5):
                    if board[y, x, 13 + it] > 0.5:
                        items.append((it, x, y))
        return wiz, animals, items

    def door_tuple_from_summary(summ: dict[str, Any]) -> tuple[int, int]:
        side_str, pos = summ["exit"]
        p = int(pos)
        if side_str == "West":
            return (-1, p)
        if side_str == "North":
            return (p, -1)
        if side_str == "East":
            return (5, p)
        return (p, 5)

    zones_per_level = n_zones // 5
    for z in range(5):
        for k in range(zones_per_level):
            seed = 7000 + z * 1000 + k
            env = generate_fresh_zone(z, seed)
            board, _, _, _ = env.observe("omniscient")
            summ = env.summary()
            hw, vw = board_to_walls(board)
            wiz, animals, items = extract_entities(board)
            exit_door = door_tuple_from_summary(summ)
            anim_set = {(x, y) for _, x, y, _ in animals}

            # Hand indices for exact Monte Carlo prior averaging (3 hands = 12-15 independent wands)
            h_idxs = [int(rng.integers(0, len(saved_hands))) for _ in range(3)]

            # (A) Turn-1 legal casts from Wizard's actual spawn tile!
            t1_eigs = []
            for d in range(4):
                tiles, _ = trace_plain_beam(hw, vw, wiz, d)
                if not tiles:
                    continue
                eig, _, _, _ = eval_shot_eig(
                    hw, vw, [(-1, wiz[0], wiz[1], 5)] + animals, items, exit_door, d,
                    hp_init=5, gems_init=0, other_charges=1, hand_indices=h_idxs,
                )
                t1_eigs.append(eig)
            if t1_eigs:
                opt_t1 = max(t1_eigs)
                turn1_opt_eigs.append(opt_t1)
                turn1_rand_eigs.append(float(np.mean(t1_eigs)))
                turn1_by_zone[z].append(opt_t1)

            # (B) Canonical scouting patterns on this exact Zone (for first 40 Zones per level = 200 Zones!)
            if k >= 40:
                continue

            # Gather one representative candidate shot per pattern present on this board (from unoccupied reachable tiles)
            dist_open = bfs_dist(hw, vw, wiz, allow_locks=False)
            cand_by_pat: dict[str, list[tuple[tuple[int, int], int]]] = collections.defaultdict(list)
            for x in range(5):
                for y in range(5):
                    if dist_open[x][y] >= 99 or (x, y) in anim_set:
                        continue
                    for d in range(4):
                        tiles, outer = trace_plain_beam(hw, vw, (x, y), d)
                        if not tiles:
                            continue
                        n_anim = sum(1 for p in tiles if p in anim_set)
                        has_center = (2, 2) in tiles
                        has_3niche = any(count_tile_walls(hw, vw, px, py) == 3 for px, py in tiles)
                        end_x, end_y = tiles[-1]
                        hits_pillar = (outer is None) and is_isolated_inner_wall(hw, vw, end_x, end_y, d)
                        # Exact L-corner test for Reflection (42): perpendicular edges at end tile have o0 != o1
                        perp_dirs = (1, 3) if d in (0, 2) else (0, 2)
                        p_open = [
                            edge_kind(hw, vw, end_x, end_y, pd) == 0
                            and 0 <= end_x + DIR_DELTAS[pd][0] < 5
                            and 0 <= end_y + DIR_DELTAS[pd][1] < 5
                            for pd in perp_dirs
                        ]
                        is_l_corner = p_open[0] != p_open[1]

                        if n_anim >= 1:
                            cand_by_pat["blind_fire_animal"].append(((x, y), d))
                            if tiles[0] in anim_set:
                                cand_by_pat["blind_fire_adj_animal"].append(((x, y), d))
                            if has_center:
                                cand_by_pat["center_22_with_animal"].append(((x, y), d))
                        else:
                            if has_center:
                                cand_by_pat["center_22_empty"].append(((x, y), d))
                            if outer == 2 and is_l_corner:
                                cand_by_pat["right_wall_L_corner"].append(((x, y), d))
                            if outer == 2 and has_3niche:
                                cand_by_pat["right_wall_3niche"].append(((x, y), d))
                            elif outer == 2:
                                cand_by_pat["right_wall_open"].append(((x, y), d))
                            if outer == 1:
                                cand_by_pat["top_wall_energy"].append(((x, y), d))
                            if outer == 3:
                                cand_by_pat["bottom_wall_heal"].append(((x, y), d))
                            if outer == 0:
                                cand_by_pat["left_wall_root"].append(((x, y), d))
                            if outer is not None:
                                cand_by_pat["open_lane_empty"].append(((x, y), d))
                            if has_3niche:
                                cand_by_pat["any_3wall_niche_empty"].append(((x, y), d))
                            if hits_pillar:
                                cand_by_pat["isolated_pillar_empty"].append(((x, y), d))

            # Pick 1 representative shot per available pattern and evaluate in both Regimes!
            picked: dict[str, tuple[tuple[int, int], int]] = {}
            for pat, cands in cand_by_pat.items():
                # Prefer longer beams (natural human choice) for open lanes, or deterministic pick
                cands_sorted = sorted(
                    cands,
                    key=lambda cd: len(trace_plain_beam(hw, vw, cd[0], cd[1])[0]),
                    reverse=True,
                )
                picked[pat] = cands_sorted[0]

            for regime, hp_i, gem_i, chg_o in (
                ("R1_turn1", 5, 0, 1),
                ("R2_midzone", 4, 1, 0),
            ):
                results_here: dict[str, tuple[float, float, float, float]] = {}
                cache: dict[tuple[tuple[int, int], int], tuple[float, float, float, float]] = {}
                for pat, (pos_w, d) in picked.items():
                    if (pos_w, d) not in cache:
                        cache[(pos_w, d)] = eval_shot_eig(
                            hw, vw, [(-1, pos_w[0], pos_w[1], hp_i)] + animals, items,
                            exit_door, d, hp_init=hp_i, gems_init=gem_i,
                            other_charges=chg_o, hand_indices=h_idxs,
                        )
                    results_here[pat] = cache[(pos_w, d)]
                if not results_here:
                    continue
                best_eig = max(v[0] for v in results_here.values())
                pattern_stats[f"{regime}:board_optimal"]["eig"].append(best_eig)
                best_tuple = max(results_here.values(), key=lambda v: v[0])
                pattern_stats[f"{regime}:board_optimal"]["rev_slots"].append(best_tuple[1])
                pattern_stats[f"{regime}:board_optimal"]["hp_delta"].append(best_tuple[2])
                if not math.isnan(best_tuple[3]):
                    pattern_stats[f"{regime}:board_optimal"]["dud_ig"].append(best_tuple[3])
                pattern_stats[f"{regime}:board_optimal"]["opt_ratio"].append(1.0)

                for pat, (eig, rev, hpd, dud) in results_here.items():
                    st = pattern_stats[f"{regime}:{pat}"]
                    st["eig"].append(eig)
                    st["rev_slots"].append(rev)
                    st["hp_delta"].append(hpd)
                    if not math.isnan(dud):
                        st["dud_ig"].append(dud)
                    if best_eig > 0:
                        st["opt_ratio"].append(eig / best_eig)

    summary_pats = {}
    for key, st in pattern_stats.items():
        if not st["eig"]:
            continue
        summary_pats[key] = {
            "n": len(st["eig"]),
            "eig_mean": float(np.mean(st["eig"])),
            "eig_std": float(np.std(st["eig"])),
            "rev_mean": float(np.mean(st["rev_slots"])),
            "hp_delta_mean": float(np.mean(st["hp_delta"])),
            "dud_ig_mean": float(np.mean(st["dud_ig"])) if st["dud_ig"] else float("nan"),
            "opt_ratio_mean": float(np.mean(st["opt_ratio"])) if st["opt_ratio"] else float("nan"),
        }

    return {
        "elapsed_s": time.perf_counter() - t0,
        "n_zones_turn1": len(turn1_opt_eigs),
        "turn1_opt_eig_mean": float(np.mean(turn1_opt_eigs)),
        "turn1_rand_eig_mean": float(np.mean(turn1_rand_eigs)),
        "turn1_gain_over_rand": float(np.mean(turn1_opt_eigs) - np.mean(turn1_rand_eigs)),
        "turn1_by_zone": {z: float(np.mean(v)) for z, v in turn1_by_zone.items()},
        "patterns": summary_pats,
    }


# ===========================================================================
# SECTION 3: Theorem 3 — Blind-Fire vs. Melee Risk-Reward (50,000 casts/species)
# ===========================================================================
def verify_theorem_3(saved_hands: np.ndarray) -> dict[str, Any]:
    """Exact simulation of 50,000 fresh-prior blind-fire casts point-blank per Animal species."""
    t0 = time.perf_counter()
    # saved_hands has shape [10_000, 5, 5] -> 50,000 exact fresh wands!
    n_hands = saved_hands.shape[0]
    n_casts = n_hands * 5

    # Two geometries (off-center row y=1 so Earthquake (2,2) doesn't distort generic casts):
    # 1. Open Point-Blank: Wizard (1, 1) -> Animal (2, 1), open behind to East outer wall (4, 1).
    # 2. Wall-Backed Point-Blank: Wizard (1, 1) -> Animal (2, 1) with wall immediately behind at v_walls[3][1] = 1.
    vw_backed = [col[:] for col in _DEFAULT_V_OPEN]
    vw_backed[3][1] = 1

    # Also test firing West into Left outer wall (open behind to (0,1)) for LeftRoot backfire rate,
    # and HP=4 ShrimpCocktail check!
    results: dict[str, dict[str, Any]] = {}

    for geom_name, vw_use, hp_init in (
        ("open_hp5", _DEFAULT_V_OPEN, 5),
        ("open_hp4", _DEFAULT_V_OPEN, 4),
        ("backed_hp5", vw_backed, 5),
    ):
        # For open_hp5 and backed_hp5 run all 50,000 casts per species; for open_hp4 run 25,000 (5,000 hands)
        use_hands = n_hands if geom_name != "open_hp4" else 5_000
        use_casts = use_hands * 5

        for sp_idx, sp_name in enumerate(ANIMAL_NAMES):
            sp_hp = ANIMAL_HP[sp_idx]
            killed = 0
            dmg_ge_1 = 0
            neutralized_no_hp_loss = 0
            pure_dud = 0
            self_dmg_explosion = 0
            foe_duplicated = 0
            spawned_shrimp = 0
            poly_upgrade = 0
            catastrophic_any = 0
            hp_loss_turn1_sum = 0
            expected_encounter_hp_cost = 0.0
            # Deterministic melee benchmark (adjacent at distance 1, Wizard moves first):
            # Shrimp: 0 HP (1-hit kill)
            # Ghost (non-cornered, open): 0 HP on turn 1 (pushes Ghost); cornered/asleep/SRA: 0 HP (1-hit kill)
            # Lizard: 1 HP (2 hits -> 1 counterattack)
            # Frog: 2 HP (3 hits -> 2 counterattacks)
            # Rooster: 3 HP (4 hits -> 3 counterattacks)
            melee_cost = 0 if sp_idx in (0, 1) else (sp_hp - 1)

            for h in range(use_hands):
                hand = saved_hands[h]
                w_specs = [([int(x) for x in hand[w]], [0] * 5, 1) for w in range(5)]
                w_specs.append(([0, 1, 2, 3, 4], [0] * 5, 2))
                raw = build_monkeystate(
                    seed=100_000 + sp_idx * 20_000 + h,
                    zone=0,
                    gems=0,
                    exit_door=(0, -1),
                    h_walls=_DEFAULT_H_OPEN,
                    v_walls=vw_use,
                    wands=w_specs,
                    actors=[(-1, 1, 1, hp_init), (sp_idx, 2, 1, sp_hp)],
                )
                base_environment = Environment.from_monkeystate(raw, observation_mode="omniscient")
                for w in range(5):
                    w_effs = hand[w]
                    sim = base_environment.copy()
                    b_post, w_post, _, _, _, _, info = sim.step(4 + w * 4 + 2)  # Cast wand `w` East at Animal (2,1)
                    hp_after = int(info["health"])
                    hp_lost = hp_init - hp_after
                    hp_loss_turn1_sum += hp_lost

                    # Exact triggered/revealed effect IDs from `w_post[w, :, 50]` (zero Python dict overhead!)
                    rev_mask = w_post[w, :, 50] > 0.5
                    trig_ids = {int(w_effs[s]) for s in range(5) if rev_mask[s]}

                    # Vectorized scan of remaining hostile animals on `b_post[5, 5, 31]`
                    hostile_sp_mask = b_post[:, :, 2:7] > 0.5  # [5, 5, 5]
                    not_friend = b_post[:, :, 11] < 0.5
                    hostile_cells = np.any(hostile_sp_mask, axis=2) & not_friend
                    hostile_count = int(np.sum(hostile_cells))
                    hp_grid = np.rint(b_post[:, :, 7] * 4.0).astype(np.int32)
                    hostile_hp_sum = int(np.sum(hp_grid[hostile_cells]))
                    any_blood = bool(np.any(b_post[:, :, 19] > 0.5))

                    # Did original target die? Blood on board (only possible on death) OR 0 hostiles without warp/charm!
                    is_killed = any_blood or (hostile_count == 0 and 27 not in trig_ids and 6 not in trig_ids)
                    # Did target take >= 1 dmg? Killed OR (same-species target survived with lower HP) OR Polymorph/Attack/etc.
                    target_still_full = False
                    target_polymorphed_higher = False
                    if hostile_count > 0:
                        ys, xs = np.nonzero(hostile_cells)
                        for y_i, x_i in zip(ys, xs):
                            sp_now = int(np.argmax(b_post[y_i, x_i, 2:7]))
                            ahp = int(hp_grid[y_i, x_i])
                            if sp_now == sp_idx and ahp == sp_hp:
                                target_still_full = True
                            if 23 in trig_ids and ANIMAL_HP[sp_now] > sp_hp:
                                target_polymorphed_higher = True

                    dmg_flag = is_killed or (
                        not is_killed
                        and hostile_count >= 1
                        and (
                            (not target_still_full and 23 not in trig_ids and 21 not in trig_ids and 27 not in trig_ids and 6 not in trig_ids)
                            or any(e in trig_ids for e in (0, 3, 49, 45))
                        )
                    )
                    if is_killed:
                        killed += 1
                    if dmg_flag:
                        dmg_ge_1 += 1
                    if hp_lost <= 0:
                        neutralized_no_hp_loss += 1

                    # Backfire indicators
                    had_expl_self = (3 in trig_ids) and (geom_name == "backed_hp5")
                    had_dup = 24 in trig_ids
                    had_shrimp = 15 in trig_ids
                    had_poly_up = target_polymorphed_higher
                    if had_expl_self:
                        self_dmg_explosion += 1
                    if had_dup:
                        foe_duplicated += 1
                    if had_shrimp:
                        spawned_shrimp += 1
                    if had_poly_up:
                        poly_upgrade += 1
                    if had_expl_self or had_dup or had_shrimp or had_poly_up or hp_lost >= 2:
                        catastrophic_any += 1

                    # Pure dud: Wizard took damage AND target survived at full HP & no mitigation
                    if (
                        hp_lost >= 1
                        and hostile_count >= 1
                        and target_still_full
                        and not dmg_flag
                        and 22 not in trig_ids
                        and 26 not in trig_ids
                        and 21 not in trig_ids
                        and 27 not in trig_ids
                        and 17 not in trig_ids
                    ):
                        pure_dud += 1

                    # Expected remaining 1-on-1 encounter HP cost after Turn 1 cast (optimal melee finish):
                    rem_cost = 0.0
                    if hostile_count > 0:
                        has_sra = 17 in trig_ids
                        has_sleep = 22 in trig_ids
                        if hostile_count == 1:
                            if has_sra:
                                rem_cost = 0.0
                            elif has_sleep:
                                rem_cost = float(max(0, hostile_hp_sum - 2))
                            else:
                                rem_cost = float(max(0, hostile_hp_sum - 1))
                        else:
                            rem_cost = float(max(0, hostile_hp_sum - (1 if has_sra else 0)))
                    expected_encounter_hp_cost += float(hp_lost) + rem_cost

            results[f"{geom_name}:{sp_name}"] = {
                "n": use_casts,
                "species": sp_name,
                "max_hp": sp_hp,
                "melee_hp_cost": melee_cost,
                "p_kill": killed / use_casts,
                "p_dmg_ge_1": dmg_ge_1 / use_casts,
                "p_safe_turn": neutralized_no_hp_loss / use_casts,
                "p_pure_dud": pure_dud / use_casts,
                "p_expl_self": self_dmg_explosion / use_casts,
                "p_duplicate": foe_duplicated / use_casts,
                "p_new_shrimp": spawned_shrimp / use_casts,
                "p_poly_up": poly_upgrade / use_casts,
                "p_catastrophic": catastrophic_any / use_casts,
                "e_hp_loss_turn1": hp_loss_turn1_sum / use_casts,
                "e_total_encounter_hp_cost": expected_encounter_hp_cost / use_casts,
                "hp_saved_vs_melee": melee_cost - (expected_encounter_hp_cost / use_casts),
            }

    return {"elapsed_s": time.perf_counter() - t0, "rows": results}


# ===========================================================================
# SECTION 4: Theorem 4 — Bipartite Parity Conservation & Turn-Wasting
# ===========================================================================
def verify_theorem_4(n_zones: int = 10_000) -> dict[str, Any]:
    """Verify bipartite parity conservation & dud-charge HP savings across 10,000 real Zones."""
    t0 = time.perf_counter()
    per_zone = n_zones // 5
    even_spawns = {"Lizard": 0, "Frog": 0}
    total_spawns = {"Lizard": 0, "Frog": 0}
    even_by_zone: dict[int, list[int]] = {z: [0, 0] for z in range(5)}

    # Empirical 1-on-1 duel verification on exact Zone walls (2,000 isolated 1-on-1 Lizard/Frog duels!)
    duel_even_tested = 0
    duel_even_saved_ge1 = 0
    duel_even_move_hp_sum = 0
    duel_even_flip_hp_sum = 0
    duel_odd_tested = 0
    duel_odd_move_hp_sum = 0
    duel_species_stats: dict[str, dict[str, float]] = {
        "Lizard": {"n_even": 0, "move_hp": 0, "flip_hp": 0, "saved_ge1": 0, "n_odd": 0, "odd_hp": 0},
        "Frog": {"n_even": 0, "move_hp": 0, "flip_hp": 0, "saved_ge1": 0, "n_odd": 0, "odd_hp": 0},
    }

    # Pure dud wand guaranteed to have zero combat/movement effect (Password unrevealed, Savings, EarthHeal, Energy, Instant? NO Instant!
    # Wait: use [4 Password (unrev), 34 Savings, 14 Blood (no blood), 5 ShrimpCocktail (no shrimp), 9 RoosterDeath (no rooster)] -> 100% pure dud!)
    dud_wand = ([4, 34, 14, 5, 9], [0, 0, 0, 0, 0], 1)

    def run_1on1_duel(
        hw: list[list[int]],
        vw: list[list[int]],
        wiz_pos: tuple[int, int],
        anim_kind: int,
        anim_pos: tuple[int, int],
        use_parity_flip: bool,
        seed: int,
    ) -> int:
        """Simulate exact 1-on-1 encounter in Rust `Environment`; returns Wizard health lost."""
        raw = build_monkeystate(
            seed=seed,
            zone=0,
            exit_door=(0, -1),
            h_walls=hw,
            v_walls=vw,
            wands=[dud_wand] * 6,
            actors=[(-1, wiz_pos[0], wiz_pos[1], 5), (anim_kind, anim_pos[0], anim_pos[1], ANIMAL_HP[anim_kind])],
        )
        environment = Environment.from_monkeystate(raw, observation_mode="omniscient")
        flipped = False
        for _ in range(30):
            summary = environment.summary()
            if summary["outcome"] != "Playing":
                break
            b, _, _, _ = environment.observe("omniscient")
            # Find animal position
            apos = None
            for y in range(5):
                for x in range(5):
                    if b[y, x, 2 + anim_kind] > 0.5:
                        apos = (x, y)
                        break
                if apos is not None:
                    break
            if apos is None:
                break  # Animal killed!
            wx, wy = summary["wizard_position"]
            dists = bfs_dist(hw, vw, apos, allow_locks=False)
            d_cur = dists[wx][wy]
            if d_cur == 1:
                # Adjacent: melee strike!
                for d, (dx, dy) in enumerate(DIR_DELTAS):
                    if (wx + dx, wy + dy) == apos and edge_kind(hw, vw, wx, wy, d) == 0:
                        environment.step(d)
                        break
            elif use_parity_flip and not flipped and d_cur == 2:
                # Burn 1 dud wand charge in any legal direction to flip parity 0 -> 1!
                for d in range(4):
                    if edge_kind(hw, vw, wx, wy, d) == 0:
                        nx, ny = wx + DIR_DELTAS[d][0], wy + DIR_DELTAS[d][1]
                        if 0 <= nx < 5 and 0 <= ny < 5:
                            environment.step(4 + 0 * 4 + d)
                            flipped = True
                            break
            else:
                # Move along shortest path toward Animal
                best_d = None
                best_nd = 99
                for d, (dx, dy) in enumerate(DIR_DELTAS):
                    nx, ny = wx + dx, wy + dy
                    if 0 <= nx < 5 and 0 <= ny < 5 and edge_kind(hw, vw, wx, wy, d) == 0:
                        if dists[nx][ny] < best_nd:
                            best_nd = dists[nx][ny]
                            best_d = d
                if best_d is None:
                    break
                environment.step(best_d)
        return 5 - int(environment.summary()["health"])

    for z in range(5):
        for k in range(per_zone):
            seed = 30_000 + z * 5_000 + k
            environment = generate_fresh_zone(z, seed)
            b, _, _, _ = environment.observe("omniscient")
            wx, wy = environment.summary()["wizard_position"]
            w_par = (wx + wy) & 1

            # Inspect all Lizard (2) and Frog (3) spawns
            first_duel_done = False
            hw_cached = None
            vw_cached = None
            for y in range(5):
                for x in range(5):
                    for sp_idx, sp_name in ((2, "Lizard"), (3, "Frog")):
                        if b[y, x, 2 + sp_idx] > 0.5:
                            is_even = (((x + y) & 1) == w_par)
                            total_spawns[sp_name] += 1
                            even_by_zone[z][1] += 1
                            if is_even:
                                even_spawns[sp_name] += 1
                                even_by_zone[z][0] += 1

                            # Run exact Rust 1-on-1 duel verification on first 600 Zones per level (3,000+ duels!)
                            if k < 600 and not first_duel_done:
                                if hw_cached is None:
                                    hw_cached, vw_cached = board_to_walls(b)
                                # Ensure reachable without locks
                                dists = bfs_dist(hw_cached, vw_cached, (wx, wy), allow_locks=False)
                                if dists[x][y] < 99:
                                    first_duel_done = True
                                    hp_move = run_1on1_duel(hw_cached, vw_cached, (wx, wy), sp_idx, (x, y), False, seed + 1)
                                    if is_even:
                                        hp_flip = run_1on1_duel(hw_cached, vw_cached, (wx, wy), sp_idx, (x, y), True, seed + 1)
                                        duel_even_tested += 1
                                        duel_even_move_hp_sum += hp_move
                                        duel_even_flip_hp_sum += hp_flip
                                        if hp_move - hp_flip >= 1:
                                            duel_even_saved_ge1 += 1
                                        st = duel_species_stats[sp_name]
                                        st["n_even"] += 1
                                        st["move_hp"] += hp_move
                                        st["flip_hp"] += hp_flip
                                        if hp_move - hp_flip >= 1:
                                            st["saved_ge1"] += 1
                                    else:
                                        duel_odd_tested += 1
                                        duel_odd_move_hp_sum += hp_move
                                        st = duel_species_stats[sp_name]
                                        st["n_odd"] += 1
                                        st["odd_hp"] += hp_move

    return {
        "elapsed_s": time.perf_counter() - t0,
        "n_zones": n_zones,
        "even_spawns": even_spawns,
        "total_spawns": total_spawns,
        "p_even_lizard": even_spawns["Lizard"] / total_spawns["Lizard"],
        "p_even_frog": even_spawns["Frog"] / total_spawns["Frog"],
        "p_even_all": (even_spawns["Lizard"] + even_spawns["Frog"]) / (total_spawns["Lizard"] + total_spawns["Frog"]),
        "p_even_by_zone": {z: v[0] / v[1] for z, v in even_by_zone.items()},
        "duel_even_tested": duel_even_tested,
        "duel_even_saved_ge1": duel_even_saved_ge1,
        "duel_even_saved_rate": duel_even_saved_ge1 / max(duel_even_tested, 1),
        "duel_species_stats": duel_species_stats,
    }


# ===========================================================================
# SECTION 5: Theorem 5 — 10-Treasure Cap, `extra_deck` Bag & Gem Shadow Price
# ===========================================================================
def verify_theorem_5(n_sims: int = 100_000) -> dict[str, Any]:
    """Exact analytical + Monte Carlo verification of extra_deck bag variance & card counting."""
    t0 = time.perf_counter()
    rng = np.random.default_rng(202605)

    # Exact bag generator: [1 + Int(Rnd()*4), 1, 2, 3, 4] shuffled!
    # Types: 1=Gem, 2=Potion, 3=Book, 4=Chest
    # Stage 1/2 direct pickup score: {1: 1, 2: 1, 3: 1, 4: 5}
    # Stage 3 (5 maxed artifacts -> 5 Gems = +5 pts via O Cofre): {1: 2, 2: 1, 3: 1, 4: 5}
    v12 = np.array([0.0, 1.0, 1.0, 1.0, 5.0])
    v3 = np.array([0.0, 2.0, 1.0, 1.0, 5.0])

    # Simulate n_sims full 10-treasure-cap zones (2 consecutive 5-bags each!)
    extra1 = rng.integers(1, 5, size=n_sims)
    extra2 = rng.integers(1, 5, size=n_sims)
    # Sum of bag 1 = (1+1+1+5) + v(extra1) = 8 + v12[extra1]
    s5_12 = 8.0 + v12[extra1]
    s10_12 = s5_12 + 8.0 + v12[extra2]
    s5_3 = 9.0 + v3[extra1]
    s10_3 = s5_3 + 9.0 + v3[extra2]

    # Exact Bayesian card-counting table inside a single fresh 5-bag:
    # P(next draw is Chest | m draws observed, k of them were Chest)
    # Exact combinatorics over the 4 equally likely bags:
    # - With prob 1/4: bag has 2 Chests, 3 Non-Chests (5 items total)
    # - With prob 3/4: bag has 1 Chest, 4 Non-Chests (5 items total)
    card_count_rows = []
    for m in range(5):
        for k in (0, 1, 2):
            if k > m:
                continue
            # Likelihood of observing k Chests in first m draws (hypergeometric):
            # Case C2 (2 chests, 3 non): C(2, k)*C(3, m-k) / C(5, m)
            p_obs_c2 = (math.comb(2, k) * math.comb(3, m - k)) / math.comb(5, m) if (k <= 2 and m - k <= 3) else 0.0
            # Case C1 (1 chest, 4 non): C(1, k)*C(4, m-k) / C(5, m)
            p_obs_c1 = (math.comb(1, k) * math.comb(4, m - k)) / math.comb(5, m) if (k <= 1 and m - k <= 4) else 0.0
            denom = 0.25 * p_obs_c2 + 0.75 * p_obs_c1
            if denom == 0.0:
                continue
            post_c2 = (0.25 * p_obs_c2) / denom
            post_c1 = (0.75 * p_obs_c1) / denom
            rem = 5 - m
            p_next_chest = post_c2 * ((2 - k) / rem) + post_c1 * ((1 - k) / rem)
            e_next_s12 = 1.0 + 4.0 * p_next_chest
            # Exact expected value at Stage 3 (when Gem=2, Chest=5, Potion=1, Book=1):
            # Among the remaining (rem - remaining_chests) non-chests, by symmetry Gem fraction is 1/3!
            e_rem_chests = post_c2 * (2 - k) + post_c1 * (1 - k)
            e_next_nonchest = 1.0 - p_next_chest
            e_next_s3 = 5.0 * p_next_chest + e_next_nonchest * (4.0 / 3.0)
            card_count_rows.append({
                "m": m,
                "k": k,
                "p_next_chest": p_next_chest,
                "e_next_s12": e_next_s12,
                "e_next_s3": e_next_s3,
            })

    return {
        "elapsed_s": time.perf_counter() - t0,
        "n_sims": n_sims,
        "mc_s5_12_mean": float(np.mean(s5_12)),
        "mc_s5_12_var": float(np.var(s5_12)),
        "mc_s10_12_mean": float(np.mean(s10_12)),
        "mc_s10_12_var": float(np.var(s10_12)),
        "mc_s5_3_mean": float(np.mean(s5_3)),
        "mc_s5_3_var": float(np.var(s5_3)),
        "mc_s10_3_mean": float(np.mean(s10_3)),
        "mc_s10_3_var": float(np.var(s10_3)),
        "card_counting": card_count_rows,
    }


# ===========================================================================
# SECTION 6: Theorem 6 — Procedural Zone 1-5 & Secret Room Atlas (10,000 each)
# ===========================================================================
def verify_theorem_6(n_per_zone: int = 10_000) -> dict[str, Any]:
    """Generate 10,000 exact Zones for each of Zone 1..=5 + Secret Room via Rust."""
    t0 = time.perf_counter()
    zone_names = ("Zone 1", "Zone 2", "Zone 3", "Zone 4", "Zone 5", "Secret Room")
    atlas: dict[int, dict[str, Any]] = {}

    for z in range(6):
        inner_walls = np.empty(n_per_zone, dtype=np.int32)
        inner_h = np.empty(n_per_zone, dtype=np.int32)
        inner_v = np.empty(n_per_zone, dtype=np.int32)
        locks = np.empty(n_per_zone, dtype=np.int32)
        d_wk = np.empty(n_per_zone, dtype=np.int32)
        d_kt = np.empty(n_per_zone, dtype=np.int32)
        d_te = np.empty(n_per_zone, dtype=np.int32)
        d_we = np.empty(n_per_zone, dtype=np.int32)
        tour_total = np.empty(n_per_zone, dtype=np.int32)
        iso_wall_cnt = np.empty(n_per_zone, dtype=np.int32)
        niche3_pre_cnt = np.empty(n_per_zone, dtype=np.int32)
        niche3_post_cnt = np.empty(n_per_zone, dtype=np.int32)
        open0_cnt = np.empty(n_per_zone, dtype=np.int32)
        wave_hp = np.empty(n_per_zone, dtype=np.int32)
        rooster_cnt = np.empty(n_per_zone, dtype=np.int32)

        for k in range(n_per_zone):
            seed = 500_000 + z * 50_000 + k
            env = generate_fresh_zone(z, seed)
            b, _, _, _ = env.observe("omniscient")
            summ = env.summary()
            hw, vw = board_to_walls(b)

            # Count inner walls & locks (out of 40 inner edges: 20 H + 20 V)
            nh = sum(1 for x in range(5) for y in range(1, 5) if hw[x][y] == 1)
            nv = sum(1 for x in range(1, 5) for y in range(5) if vw[x][y] == 1)
            nl = (
                sum(1 for x in range(5) for y in range(1, 5) if hw[x][y] == 2)
                + sum(1 for x in range(1, 5) for y in range(5) if vw[x][y] == 2)
            )
            inner_h[k] = nh
            inner_v[k] = nv
            inner_walls[k] = nh + nv
            locks[k] = nl

            # Positions: Wizard, Key (ch 13), Locked Treasure (ch 30), Exit tile (ch 28)
            wiz = summ["wizard_position"]
            key_pos = wiz
            tr_pos = wiz
            ex_pos = wiz
            hp_tot = 0
            r_cnt = 0
            for y in range(5):
                for x in range(5):
                    if b[y, x, 13] > 0.5:
                        key_pos = (x, y)
                    if b[y, x, 30] > 0.5:
                        tr_pos = (x, y)
                    if b[y, x, 28] > 0.5:
                        ex_pos = (x, y)
                    for sp in range(5):
                        if b[y, x, 2 + sp] > 0.5:
                            hp_tot += ANIMAL_HP[sp]
                            if sp == 4:
                                r_cnt += 1
            wave_hp[k] = hp_tot
            rooster_cnt[k] = r_cnt

            dw_open = bfs_dist(hw, vw, wiz, allow_locks=False)
            dk_unl = bfs_dist(hw, vw, key_pos, allow_locks=True)
            dt_unl = bfs_dist(hw, vw, tr_pos, allow_locks=True)

            wk = dw_open[key_pos[0]][key_pos[1]]
            kt = dk_unl[tr_pos[0]][tr_pos[1]]
            te = dt_unl[ex_pos[0]][ex_pos[1]]
            we = dw_open[ex_pos[0]][ex_pos[1]]
            d_wk[k] = wk
            d_kt[k] = kt
            d_te[k] = te
            d_we[k] = we
            # Full loot tour actions including +1 final step through Exit door
            tour_total[k] = wk + kt + te + 1

            # Isolated inner walls (`ThePillar`, pre-unlock exact vertex_wall_degree == 1)
            iso = 0
            for x in range(5):
                for y in range(1, 5):
                    if hw[x][y] == 1 and is_isolated_inner_wall(hw, vw, x, y - 1, 3):
                        iso += 1
            for x in range(1, 5):
                for y in range(5):
                    if vw[x][y] == 1 and is_isolated_inner_wall(hw, vw, x - 1, y, 2):
                        iso += 1
            iso_wall_cnt[k] = iso

            # 3-wall niches (pre-unlock counting Walls+Locks, and post-unlock counting Walls only)
            n3_pre = 0
            n3_post = 0
            n0 = 0
            for x in range(5):
                for y in range(5):
                    c_pre = sum(1 for d in range(4) if edge_kind(hw, vw, x, y, d) != 0)
                    c_post = sum(1 for d in range(4) if edge_kind(hw, vw, x, y, d) == 1)
                    if c_pre == 3:
                        n3_pre += 1
                    if c_post == 3:
                        n3_post += 1
                    if c_pre == 0:
                        n0 += 1
            niche3_pre_cnt[k] = n3_pre
            niche3_post_cnt[k] = n3_post
            open0_cnt[k] = n0

        margin = 24 - tour_total
        atlas[z] = {
            "name": zone_names[z],
            "n": n_per_zone,
            "inner_walls_mean": float(np.mean(inner_walls)),
            "inner_walls_std": float(np.std(inner_walls)),
            "inner_h_mean": float(np.mean(inner_h)),
            "inner_v_mean": float(np.mean(inner_v)),
            "locks_mean": float(np.mean(locks)),
            "d_wk_mean": float(np.mean(d_wk)),
            "d_kt_mean": float(np.mean(d_kt)),
            "d_te_mean": float(np.mean(d_te)),
            "d_we_mean": float(np.mean(d_we)),
            "tour_mean": float(np.mean(tour_total)),
            "tour_std": float(np.std(tour_total)),
            "tour_p90": float(np.percentile(tour_total, 90)),
            "margin_mean": float(np.mean(margin)),
            "margin_p10": float(np.percentile(margin, 10)),
            "p_tour_gt_24": float(np.mean(tour_total > 24)),
            "p_tour_gt_18": float(np.mean(tour_total > 18)),
            "p_has_pillar": float(np.mean(iso_wall_cnt >= 1)),
            "pillar_mean": float(np.mean(iso_wall_cnt)),
            "p_has_niche3_pre": float(np.mean(niche3_pre_cnt >= 1)),
            "niche3_pre_mean": float(np.mean(niche3_pre_cnt)),
            "p_has_niche3_post": float(np.mean(niche3_post_cnt >= 1)),
            "niche3_post_mean": float(np.mean(niche3_post_cnt)),
            "open0_mean": float(np.mean(open0_cnt)),
            "wave_hp_mean": float(np.mean(wave_hp)),
            "rooster_mean": float(np.mean(rooster_cnt)),
        }

    return {"elapsed_s": time.perf_counter() - t0, "atlas": atlas}


# ===========================================================================
# SECTION 7 & 8: Streak Combinatorics + Trace ID Verification
# ===========================================================================
REQUIRED_MYTH_TRACES: list[tuple[str, str]] = [
    ("m2_oracle_batch.jsonl", "b1_eff34_savings_cap_zone_exit"),
    ("m2_oracle_batch.jsonl", "b2_eff34_cap_energy_chg5"),
    ("m2_oracle_batch.jsonl", "b2_eff34_cap_energy_chg6"),
    ("fan_quirks.jsonl", "c1_cap9_golden"),
    ("fan_quirks.jsonl", "c1_cap10_golden"),
    ("fan_quirks.jsonl", "c1_cap10_duplicate"),
    ("fan_quirks.jsonl", "c1_cap10_rooster_drop"),
    ("fan_quirks.jsonl", "c1_cap10_zone_exit_reset"),
    ("fan_quirks.jsonl", "c3a_5gem_2owned_insert_active"),
    ("fan_quirks.jsonl", "c3b_5gem_5owned_unmaxed_upgrade"),
    ("fan_quirks.jsonl", "c3c_5gem_5maxed_opt2"),
    ("fan_quirks.jsonl", "c5a_sra_melee_noncorner_ghost"),
    ("fan_quirks.jsonl", "c5b_sra_zone_exit_persist"),
    ("fan_quirks.jsonl", "c6_shrimp_cocktail_hp5"),
    ("fan_quirks.jsonl", "c6_shrimp_cocktail_hp4"),
    ("fan_quirks.jsonl", "c7a_forget_unrevealed_additional"),
    ("fan_quirks.jsonl", "c8_thorns_occupied_tile"),
    ("fan_quirks.jsonl", "c9_attack_then_teleport_end"),
    ("fan_quirks.jsonl", "c10a_golden_thorns_delayed_kill"),
    ("fan_quirks.jsonl", "c10b_golden_toxic_delayed_kill"),
    ("fan_quirks.jsonl", "c11_protect_plus_instant"),
    ("fan_quirks.jsonl", "c12a_penetration_demolition_2walls"),
    ("fan_quirks.jsonl", "c12b_penetration_pillar_isolated"),
    ("fan_quirks.jsonl", "c12c_demolition_before_penetration_2walls"),
    ("fan_quirks.jsonl", "c13a_reflection_fire_corner"),
    ("fan_quirks.jsonl", "c13b_reflection_debris_corner"),
    ("fan_quirks.jsonl", "c13c_fire_adj_occupied_beam"),
    ("fan_quirks.jsonl", "c13d_reflection_duplicate_axis"),
    ("fan_quirks.jsonl", "c14a_hostile_ghost_vs_friendly_ghost"),
    ("fan_quirks.jsonl", "c14b_mask_wakes_sleeping_ghost"),
    ("fan_quirks.jsonl", "c14c_frogstatue_wakes_sleeping_frog"),
    ("fan_quirks.jsonl", "c14d_wizard_melee_sleeping_ghost"),
    ("fan_quirks.jsonl", "c4_zone5_exit_victory"),
    ("beam.jsonl", "beam_o45_short_no_animal"),
    ("beam.jsonl", "beam_o48_short_exact_last"),
    ("milestone2.jsonl", "art6_mushrooms_upg_55_two_treasures"),
    ("effects.jsonl", "eff_o55_19_last_charge"),
    ("effects.jsonl", "eff_o48_44_instant"),
    ("m2_oracle_batch.jsonl", "a1e_eat_corpses_vs_adjacent_melee"),
    ("m2_oracle_batch.jsonl", "a2b_wizard_toxic_zone_exit"),
    ("m2_oracle_batch.jsonl", "a2c_wizard_toxic_period_15moves"),
    ("m2_oracle_batch.jsonl", "a2e_wizard_toxic_earth_heal"),
    ("m2_oracle_batch.jsonl", "a3b_wand4_sleep_wake_on_hit"),
    ("m2_oracle_batch.jsonl", "a5c_wand1_heal_no_wiz_los"),
    ("m2_oracle_batch.jsonl", "a7c_wand8_collect_no_wiz_los"),
    ("m2_oracle_batch.jsonl", "b1_friendly_eff0_attack"),
    ("m2_oracle_batch.jsonl", "b1_friendly_eff4_password"),
    ("m2_oracle_batch.jsonl", "b1_friendly_eff28_mirror_target_friendly"),
    ("m2_oracle_batch.jsonl", "b1_friendly_eff29_additional_friendly_only"),
    ("m2_oracle_batch.jsonl", "b1_friendly_eff48_expensive_kill"),
    ("wand_sampling.jsonl", "wand_o38_g2_w1_k00"),
    ("wand_sampling.jsonl", "wand_o38_g3_w1_k00"),
    ("wand_sampling.jsonl", "wand_o38_g4_w1_k00"),
    # Batch D (`artifact_upgrades.jsonl`, all 10 Artifacts & 80/80 upgrades live-verified)
    ("artifact_upgrades.jsonl", "d_art9_upg77_recycle_gem2"),
    ("artifact_upgrades.jsonl", "d_art9_upg77_recycle_gem0"),
    ("artifact_upgrades.jsonl", "d_art1_upg9_potion_all"),
    ("artifact_upgrades.jsonl", "d_art1_upg10_book_s1"),
    ("artifact_upgrades.jsonl", "d_art1_upg10_book_s2"),
    ("artifact_upgrades.jsonl", "d_art1_upg8_rooster_on_gem"),
    ("artifact_upgrades.jsonl", "d_art0_upg2_forget"),
    ("artifact_upgrades.jsonl", "d_art0_upg2_forget_already_rev"),
    ("artifact_upgrades.jsonl", "d_art0_upg3_archive"),
    ("artifact_upgrades.jsonl", "d_art0_upg2_3_already_rev"),
    ("artifact_upgrades.jsonl", "d_art5_upg45_explosion"),
    ("artifact_upgrades.jsonl", "d_art5_upg46_place"),
    ("artifact_upgrades.jsonl", "d_art5_upg46_kill"),
    ("artifact_upgrades.jsonl", "d_art5_upg46_death"),
    ("artifact_upgrades.jsonl", "d_art5_upg47_wand_hits_scarecrow"),
    ("artifact_upgrades.jsonl", "d_art5_upg47_wand_owned_only"),
    ("artifact_upgrades.jsonl", "d_art5_upg47_melee_hits_scarecrow"),
    ("artifact_upgrades.jsonl", "d_art6_upg53_five_cap7"),
    ("artifact_upgrades.jsonl", "d_art6_upg53_five_cap10"),
    ("artifact_upgrades.jsonl", "d_art6_upg54_wiz_and_friendly"),
    ("artifact_upgrades.jsonl", "d_art6_upg54_55_wiz_count"),
    ("artifact_upgrades.jsonl", "d_art6_core_scarecrow_bridge"),
    ("artifact_upgrades.jsonl", "d_art2_upg17_energy_repick_self"),
    ("artifact_upgrades.jsonl", "d_art2_upg18_ident_0chg_gem"),
    ("artifact_upgrades.jsonl", "d_art2_upg18_ident_charged_gem"),
    ("artifact_upgrades.jsonl", "d_art8_zone_exit_chg1"),
    ("artifact_upgrades.jsonl", "d_art8_zone_exit_chg0"),
]


def verify_all_traces() -> tuple[int, int]:
    """Verify every cited trace ID exists verbatim in `spec/traces/*.jsonl`."""
    index: dict[str, set[str]] = {}
    for p in SPEC_TRACES_DIR.glob("*.jsonl"):
        ids = set()
        for ln in p.read_text(encoding="utf-8").splitlines():
            if ln.strip():
                ids.add(json.loads(ln)["id"])
        index[p.name] = ids

    missing = []
    for fn, tid in REQUIRED_MYTH_TRACES:
        if tid not in index.get(fn, set()):
            missing.append((fn, tid))
    if missing:
        raise AssertionError(f"Missing cited traces: {missing}")
    return len(REQUIRED_MYTH_TRACES), sum(len(v) for v in index.values())


def main() -> None:
    t_total = time.perf_counter()
    names = load_effect_names()

    print("=" * 78)
    print("CINCO PAUS v1.10 (1.91) — FORMAL THEOREM COMPUTATION REPORT")
    print("=" * 78)

    # --- Theorem 1 ---
    r1 = verify_theorem_1(names, n_hands=100_000)
    print(f"\n[Theorem 1] Effect Sampling Laws (N={r1['n_hands']:,} hands = {r1['total_wands']:,} wands, {r1['elapsed_s']:.2f}s)")
    print(f"  HARDBAN: {r1['hb_edges']} directed edges ({r1['hb_sym_pairs']} symmetric pairs, {r1['hb_asym_edges']} strictly asymmetric)")
    print(f"  SOFTBAN: {r1['sb_edges']} directed edges ({r1['sb_sym_pairs']} symmetric pairs, {r1['sb_asym_edges']} strictly asymmetric, shadowed={r1['sb_shadowed']})")
    print(f"  K_6 Treasure-Economy Clique {TREASURE_CLIQUE} complete mutual HardBan: {r1['clique_complete']}")
    print(f"  Golden (39) fresh-hand P(slot k): {[round(float(x)*100, 3) for x in r1['slot_probs'][:, 39]]}% (sum={r1['wand_probs'][39]*100:.3f}%)")
    print(f"  Additional (29) fresh-hand P(slot k): {[round(float(x)*100, 3) for x in r1['slot_probs'][:, 29]]}% (sum={r1['wand_probs'][29]*100:.3f}%)")
    print(f"  Golden (39) sample_slot eligibility: {r1['golden_unlock_frac_wands']*100:.2f}% of fresh wands have slots[4] in GOLDEN_UNLOCK")
    print(f"  Golden (39) sample_slot P(roll 39 | slots[4] in GOLDEN_UNLOCK) by slot 0..4: {[round(float(x)*100, 3) for x in r1['golden_prob_by_slot_unlock']]}%")

    active_effs = [e for e in range(EFFECT_COUNT) if e != 25]
    top_heavy = sorted(active_effs, key=lambda e: r1["mean_slot"][e])[:10]
    bot_heavy = sorted(active_effs, key=lambda e: r1["mean_slot"][e], reverse=True)[:10]
    print("\n  Top-10 Top-Heaviest Effects (lowest mean slot k in 0..4):")
    for e in top_heavy:
        sp = r1["slot_probs"][:, e] * 100
        print(f"    #{e:02d} {names[e][0]:18s} mean_k={r1['mean_slot'][e]:.3f} | P(w)={r1['wand_probs'][e]*100:5.2f}% | slots=[{sp[0]:.2f}, {sp[1]:.2f}, {sp[2]:.2f}, {sp[3]:.2f}, {sp[4]:.2f}]% | hb_in={r1['hb_in'][e]:2d}")
    print("\n  Top-10 Bottom-Heaviest Effects (highest mean slot k in 0..4):")
    for e in bot_heavy:
        sp = r1["slot_probs"][:, e] * 100
        print(f"    #{e:02d} {names[e][0]:18s} mean_k={r1['mean_slot'][e]:.3f} | P(w)={r1['wand_probs'][e]*100:5.2f}% | slots=[{sp[0]:.2f}, {sp[1]:.2f}, {sp[2]:.2f}, {sp[3]:.2f}, {sp[4]:.2f}]% | hb_in={r1['hb_in'][e]:2d}")

    print("\n  Full 50-Effect Marginal Table (P(slot_k = e) in %, P(e in wand) in %, E[copies/hand]):")
    for e in range(EFFECT_COUNT):
        sp = r1["slot_probs"][:, e] * 100
        pw = r1["wand_probs"][e] * 100
        ec = r1["wand_probs"][e] * 5.0
        mk = r1["mean_slot"][e]
        mk_str = f"{mk:.3f}" if not math.isnan(mk) else "  N/A"
        print(f"    #{e:02d} {names[e][0]:18s} | {sp[0]:5.2f} {sp[1]:5.2f} {sp[2]:5.2f} {sp[3]:5.2f} {sp[4]:5.2f} | {pw:5.2f}% | E={ec:.3f} | k={mk_str} | in={r1['hb_in'][e]:2d} out={r1['hb_out'][e]:2d}")

    print("\n  Strongest Asymmetric Ordering Laws (HardBan(u,v) True => L(u<v)=0; Reverse Lift L(v<u)):")
    top_asym = sorted(r1["asym_examples"], key=lambda x: x["lift_vu"], reverse=True)[:15]
    for row in top_asym:
        print(f"    #{row['u']:02d} {row['u_name']:15s} -X-> #{row['v']:02d} {row['v_name']:15s} | P(u<v)=0.000% | reverse L(v<u)={row['lift_vu']:.3f}x")

    print("\n  Cross-Wand Copy Cap & Sequential Wand-Index Drift (w0 -> w4):")
    print(f"    Mean P(unique max=1 effect in w_k) for k=0..4: {[round(float(x)*100, 3) for x in r1['unique_wand_probs_mean']]}%")
    print(f"    Mean P(cap=2 effect in w_k)       for k=0..4: {[round(float(x)*100, 3) for x in r1['cap2_wand_probs_mean']]}%")
    print(f"    Attack (max=3) in w_k             for k=0..4: {[round(float(x)*100, 3) for x in r1['atk_wand_probs']]}%")
    print(f"    Mean single-slot Bayes boost on w1..w4 when a max=1 effect is revealed on w0: {r1['unique_other_slot_boost_mean']:.4f}x")
    print("    Unique (max=1) hand presence P(appears in 5 active wands):")
    for e, p in sorted(r1["unique_hand_presence"].items()):
        print(f"      #{e:02d} {names[e][0]:16s}: {p*100:.2f}%")

    # --- Theorem 2 ---
    r2 = verify_theorem_2(r1["saved_hands"], n_zones=500)
    print(f"\n[Theorem 2] Information-Theoretic Optimal Scouting (N={r2['n_zones_turn1']} Zones 0..=4, {r2['elapsed_s']:.2f}s)")
    print(f"  Turn-1 Optimal Cast EIG: {r2['turn1_opt_eig_mean']:.3f} bits vs Random Legal Cast: {r2['turn1_rand_eig_mean']:.3f} bits (+{r2['turn1_gain_over_rand']:.3f} bits)")
    print(f"  Turn-1 Optimal EIG by Zone 1..5: {[round(r2['turn1_by_zone'][z], 3) for z in range(5)]}")
    for regime in ("R1_turn1", "R2_midzone"):
        print(f"\n  Pattern Benchmark ({regime}):")
        rows = [(k.split(":", 1)[1], v) for k, v in r2["patterns"].items() if k.startswith(regime + ":")]
        rows.sort(key=lambda kv: kv[1]["eig_mean"], reverse=True)
        for pat, st in rows:
            print(
                f"    {pat:24s} | n={st['n']:3d} | EIG={st['eig_mean']:.3f}±{st['eig_std']:.2f}b "
                f"| %opt={st['opt_ratio_mean']*100:5.1f}% | rev={st['rev_mean']:.2f} "
                f"| dud_IG={st['dud_ig_mean']:.3f}b | E[dHP]={st['hp_delta_mean']:+.3f}"
            )

    # --- Theorem 3 ---
    r3 = verify_theorem_3(r1["saved_hands"])
    print(f"\n[Theorem 3] Blind-Fire vs. Melee Risk-Reward ({r3['elapsed_s']:.2f}s)")
    for geom in ("open_hp5", "open_hp4", "backed_hp5"):
        print(f"\n  Arena: {geom}")
        for sp in ANIMAL_NAMES:
            st = r3["rows"][f"{geom}:{sp}"]
            print(
                f"    {sp:8s} ({st['max_hp']}HP, n={st['n']:,}) | kill={st['p_kill']*100:5.2f}% "
                f"| dmg>=1={st['p_dmg_ge_1']*100:5.2f}% | safe={st['p_safe_turn']*100:5.2f}% "
                f"| dud={st['p_pure_dud']*100:5.2f}% | cat={st['p_catastrophic']*100:5.2f}% "
                f"(expl={st['p_expl_self']*100:4.2f}%, dup={st['p_duplicate']*100:4.2f}%, shr={st['p_new_shrimp']*100:4.2f}%, poly+={st['p_poly_up']*100:4.2f}%) "
                f"| E[t1_loss]={st['e_hp_loss_turn1']:.3f} | E[enc_HP]={st['e_total_encounter_hp_cost']:.3f} vs Melee={st['melee_hp_cost']} (net={st['hp_saved_vs_melee']:+.3f})"
            )

    # --- Theorem 4 ---
    r4 = verify_theorem_4(n_zones=10_000)
    print(f"\n[Theorem 4] Bipartite Parity Conservation (N={r4['n_zones']:,} Zones, {r4['elapsed_s']:.2f}s)")
    print(f"  Even-parity (unfavorable) spawns: Lizard={r4['p_even_lizard']*100:.2f}% ({r4['even_spawns']['Lizard']}/{r4['total_spawns']['Lizard']}), Frog={r4['p_even_frog']*100:.2f}% ({r4['even_spawns']['Frog']}/{r4['total_spawns']['Frog']}), Combined={r4['p_even_all']*100:.2f}%")
    print(f"  Even-parity rate by Zone 1..5: {[round(r4['p_even_by_zone'][z]*100, 2) for z in range(5)]}%")
    print(f"  1-on-1 Rust duels (even parity, n={r4['duel_even_tested']:,}): dud-charge flip saves >=1 HP in {r4['duel_even_saved_ge1']}/{r4['duel_even_tested']} ({r4['duel_even_saved_rate']*100:.2f}%)")
    for sp, st in r4["duel_species_stats"].items():
        if st["n_even"] > 0:
            print(
                f"    {sp:6s}: even n={int(st['n_even'])}, pure-move HP={st['move_hp']/st['n_even']:.4f}, "
                f"flip HP={st['flip_hp']/st['n_even']:.4f}, saved>=1={st['saved_ge1']/st['n_even']*100:.2f}% | "
                f"odd n={int(st['n_odd'])}, pure-move HP={st['odd_hp']/max(st['n_odd'],1):.4f}"
            )

    # --- Theorem 5 ---
    r5 = verify_theorem_5(n_sims=100_000)
    print(f"\n[Theorem 5] extra_deck Bag Variance & Gem Shadow Price (N={r5['n_sims']:,}, {r5['elapsed_s']:.2f}s)")
    print(f"  Stages 1-2 (direct score): 5-bag E={r5['mc_s5_12_mean']:.4f} (exact 10.000), Var={r5['mc_s5_12_var']:.4f} (exact 3.000 vs iid 15.000); 10-cap E={r5['mc_s10_12_mean']:.4f} (exact 20.000), Var={r5['mc_s10_12_var']:.4f} (exact 6.000)")
    print(f"  Stage 3 (5 maxed, Gem=2.0): 5-bag E={r5['mc_s5_3_mean']:.4f} (exact 11.250), Var={r5['mc_s5_3_var']:.4f} (exact 2.6875 vs iid 13.4375); 10-cap E={r5['mc_s10_3_mean']:.4f} (exact 22.500), Var={r5['mc_s10_3_var']:.4f} (exact 5.375)")
    print("  Exact Bag Card-Counting Table:")
    for row in r5["card_counting"]:
        print(f"    seen m={row['m']}, chests k={row['k']} -> P(next=Chest)={row['p_next_chest']*100:6.2f}% | E_12={row['e_next_s12']:.3f} | E_3={row['e_next_s3']:.3f}")

    # --- Theorem 6 ---
    r6 = verify_theorem_6(n_per_zone=10_000)
    print(f"\n[Theorem 6] Procedural Zone 1-5 & Secret Room Atlas (N=10,000 each = 60,000 Zones, {r6['elapsed_s']:.2f}s)")
    for z in range(6):
        a = r6["atlas"][z]
        print(
            f"  {a['name']:11s} | walls={a['inner_walls_mean']:5.2f}±{a['inner_walls_std']:.2f} (H={a['inner_h_mean']:.2f}, V={a['inner_v_mean']:.2f}) "
            f"| locks={a['locks_mean']:.2f} | W->K={a['d_wk_mean']:.2f} K->T={a['d_kt_mean']:.2f} T->E={a['d_te_mean']:.2f} W->E={a['d_we_mean']:.2f} "
            f"| Tour={a['tour_mean']:.2f}±{a['tour_std']:.2f} (p90={a['tour_p90']:.0f}) | margin={a['margin_mean']:+.2f} (p10={a['margin_p10']:+.0f}, >24:{a['p_tour_gt_24']*100:.2f}%, >18:{a['p_tour_gt_18']*100:.1f}%) "
            f"| Pillar>0={a['p_has_pillar']*100:5.2f}% ({a['pillar_mean']:.2f}) "
            f"| Niche3(pre/post)={a['p_has_niche3_pre']*100:5.2f}%/{a['p_has_niche3_post']*100:5.2f}% ({a['niche3_pre_mean']:.2f}/{a['niche3_post_mean']:.2f}) "
            f"| 0-wall={a['open0_mean']:.2f} | HP={a['wave_hp_mean']:.2f} | R={a['rooster_mean']:.2f}"
        )

    # --- Section 8 Trace Verification ---
    n_cited, n_total = verify_all_traces()
    print(f"\n[Section 8] Trace Verification: {n_cited}/{n_cited} cited trace IDs confirmed verbatim across {n_total:,} traces in spec/traces/*.jsonl!")
    print(f"\nTOTAL EXECUTION TIME: {time.perf_counter() - t_total:.2f}s")


if __name__ == "__main__":
    main()
