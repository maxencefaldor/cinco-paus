"""End-to-end tests for Environment.solve_action() belief-aware determinized search solver."""

from __future__ import annotations

import json
import pathlib

import pytest

from cinco_paus import Environment

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
MILESTONE2_TRACES = REPO_ROOT / "spec" / "traces" / "milestone2.jsonl"


def execute_solved_action(environment: Environment, result: dict) -> bool:
    """Dispatch any solver result dict cleanly onto `Environment`."""
    kind = result["action_kind"]
    if kind in ("move", "cast"):
        _, executed = environment.step_with_trace(int(result["action"]))
        return executed
    if kind == "use_artifact_tile":
        x, y = result["position"]
        _, executed = environment.use_artifact_tile(x, y)
        return executed
    if kind == "use_artifact_wand":
        _, executed = environment.use_artifact_wand(int(result["wand"]))
        return executed
    if kind == "use_artifact_slot":
        _, executed = environment.use_artifact_slot(int(result["slot"]))
        return executed
    if kind == "cast_personal_wand":
        _, executed = environment.cast_personal_wand(direction=str(result["direction"]))
        return executed
    if kind == "choose_modal":
        _, executed = environment.choose_modal(int(result["choice"]))
        return executed
    return False


def test_solve_action_validation_and_determinism() -> None:
    environment = Environment(seed=7, observation_mode="belief")
    first_result = environment.solve_action()
    second_result = environment.solve_action(determinizations=8, depth=2, beam_width=6, seed=0)
    assert first_result == second_result
    assert first_result["action_kind"] in ("move", "cast")
    assert first_result["action"] in environment.legal_actions()
    assert first_result["legal_count"] == len(environment.legal_actions())
    assert isinstance(first_result["value"], float)

    with pytest.raises(ValueError):
        environment.solve_action(determinizations=0)
    with pytest.raises(ValueError):
        environment.solve_action(depth=0)
    with pytest.raises(ValueError):
        environment.solve_action(beam_width=0)


def test_solve_action_drives_realistic_pomdp_games_to_victory() -> None:
    wins = 0
    zone_sum = 0
    score_sum = 0
    num_games = 20

    for seed in range(1, num_games + 1):
        environment = Environment(seed=seed, observation_mode="belief")
        for _ in range(250):
            summary = environment.summary()
            if summary["outcome"] != "Playing":
                break
            result = environment.solve_action(determinizations=8, depth=2, beam_width=6, seed=0)
            assert result["legal_count"] > 0
            assert execute_solved_action(environment, result), (
                f"illegal action {result} on seed={seed}"
            )

        final_summary = environment.summary()
        assert final_summary["outcome"] != "Playing"
        if final_summary["outcome"] == "Won":
            wins += 1
        zone_sum += int(final_summary["zone"]) + 1
        score_sum += int(final_summary["score"])

        # Finished game returns clean `none` sentinel.
        done_result = environment.solve_action()
        assert done_result["action"] is None
        assert done_result["action_kind"] == "none"
        assert done_result["legal_count"] == 0

    assert wins >= 5, f"expected strong win count on 20 seeds, got {wins}/{num_games}"
    assert zone_sum / num_games > 3.0
    assert score_sum / num_games > 2.0


def test_solve_action_handles_milestone2_artifact_and_modal_saves() -> None:
    rows = {
        row["id"]: row
        for row in (json.loads(line) for line in MILESTONE2_TRACES.read_text().splitlines())
    }

    for trace_id in (
        "art0_haruspex_base",
        "art1_longhand_upg_chest",
        "art2_lantern_savings_instant",
        "art8_personalwand_cast",
        "art9_trashrod_restore_0",
    ):
        environment = Environment.from_monkeystate(
            rows[trace_id]["before"],
            observation_mode="belief",
        )
        result = environment.solve_action(determinizations=6, depth=2, beam_width=6, seed=0)
        assert result["legal_count"] > 0
        assert result["action_kind"] != "none"
        assert execute_solved_action(environment, result), (
            f"failed executing {result} on {trace_id}"
        )

    # Verify LongHand + Riches steals the high-value Chest (+10 score) immediately.
    long_hand_environment = Environment.from_monkeystate(
        rows["art1_longhand_upg_chest"]["before"],
        observation_mode="belief",
    )
    long_hand_result = long_hand_environment.solve_action(
        determinizations=8,
        depth=2,
        beam_width=6,
        seed=0,
    )
    assert long_hand_result["action_kind"] == "use_artifact_tile"
    assert long_hand_result["action"] is None
    assert execute_solved_action(long_hand_environment, long_hand_result)
    assert long_hand_environment.summary()["score"] >= 10
