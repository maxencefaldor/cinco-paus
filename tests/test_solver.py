"""End-to-end tests for SingleEnv.solve_action() belief-aware GOFAI + determinized search solver."""

from __future__ import annotations

import json
import pathlib

import pytest

from cinco_paus import SingleEnv

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
M2_TRACES = REPO_ROOT / "spec" / "traces" / "milestone2.jsonl"


def execute_solved_action(env: SingleEnv, res: dict) -> bool:
    """Dispatch any solver result dict cleanly onto `SingleEnv`."""
    kind = res["action_kind"]
    if kind in ("move", "cast"):
        _, ok = env.step_trace(int(res["action"]))
        return ok
    if kind == "use_artifact_tile":
        x, y = res["pos"]
        _, ok = env.use_artifact_tile(x, y)
        return ok
    if kind == "use_artifact_wand":
        _, ok = env.use_artifact_wand(int(res["wand"]))
        return ok
    if kind == "use_artifact_slot":
        _, ok = env.use_artifact_slot(int(res["slot"]))
        return ok
    if kind == "cast_personal_wand":
        _, ok = env.cast_personal_wand(str(res["dir"]))
        return ok
    if kind == "choose_modal":
        _, ok = env.choose_modal(int(res["choice"]))
        return ok
    return False


def test_solve_action_validation_and_determinism() -> None:
    env = SingleEnv(seed=7, obs_mode="belief")
    r1 = env.solve_action()
    r2 = env.solve_action(determinizations=8, depth=2, beam_width=6, seed=0)
    assert r1 == r2
    assert r1["action_kind"] in ("move", "cast")
    assert r1["action"] in env.legal_actions()
    assert r1["legal_count"] == len(env.legal_actions())
    assert isinstance(r1["value"], float)

    with pytest.raises(ValueError):
        env.solve_action(determinizations=0)
    with pytest.raises(ValueError):
        env.solve_action(depth=0)
    with pytest.raises(ValueError):
        env.solve_action(beam_width=0)


def test_solve_action_drives_realistic_pomdp_games_to_victory() -> None:
    wins = 0
    zone_sum = 0
    score_sum = 0
    num_games = 20

    for seed in range(1, num_games + 1):
        env = SingleEnv(seed=seed, obs_mode="belief")
        for _ in range(250):
            summary = env.summary()
            if summary["outcome"] != "Playing":
                break
            res = env.solve_action(determinizations=8, depth=2, beam_width=6, seed=0)
            assert res["legal_count"] > 0
            assert execute_solved_action(env, res), f"illegal action {res} on seed={seed}"

        final = env.summary()
        assert final["outcome"] != "Playing"
        if final["outcome"] == "Won":
            wins += 1
        zone_sum += int(final["zone"]) + 1
        score_sum += int(final["score"])

        # Finished game returns clean `none` sentinel.
        done_res = env.solve_action()
        assert done_res["action"] is None
        assert done_res["action_kind"] == "none"
        assert done_res["legal_count"] == 0

    assert wins >= 5, f"expected strong win count on 20 seeds, got {wins}/{num_games}"
    assert zone_sum / num_games > 3.0
    assert score_sum / num_games > 2.0


def test_solve_action_handles_milestone2_artifact_and_modal_saves() -> None:
    rows = {r["id"]: r for r in (json.loads(line) for line in M2_TRACES.read_text().splitlines())}

    for trace_id in (
        "art0_haruspex_base",
        "art1_longhand_upg_chest",
        "art2_lantern_savings_instant",
        "art8_personalwand_cast",
        "art9_trashrod_restore_0",
    ):
        env = SingleEnv.from_monkeystate(rows[trace_id]["before"], obs_mode="belief")
        res = env.solve_action(determinizations=6, depth=2, beam_width=6, seed=0)
        assert res["legal_count"] > 0
        assert res["action_kind"] != "none"
        assert execute_solved_action(env, res), f"failed executing {res} on {trace_id}"

    # Verify LongHand + Riches steals the high-value Chest (+10 score!) immediately.
    env_lh = SingleEnv.from_monkeystate(rows["art1_longhand_upg_chest"]["before"], obs_mode="belief")
    res_lh = env_lh.solve_action(determinizations=8, depth=2, beam_width=6, seed=0)
    assert res_lh["action_kind"] == "use_artifact_tile"
    assert res_lh["action"] is None
    assert execute_solved_action(env_lh, res_lh)
    assert env_lh.summary()["score"] >= 10
