"""End-to-end tests for Environment artifact APIs and the inspector module."""

from __future__ import annotations

import json
import pathlib

import numpy as np

from cinco_paus import ACTION_NAMES, Environment
from cinco_paus.inspector import (
    ActionEvaluation,
    describe_wand,
    explain_turn,
    inspect_save,
    load_catalog,
    rank_actions,
    slot_entropies,
    total_entropy,
)

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
MILESTONE2_TRACES = REPO_ROOT / "spec" / "traces" / "milestone2.jsonl"


def test_official_bilingual_catalog_completeness() -> None:
    catalog = load_catalog()
    assert len(catalog.effects) == 50
    assert len(catalog.animals) == 5
    assert len(catalog.items) == 5
    assert len(catalog.artifacts) == 10
    assert len(catalog.artifact_upgrades) == 80
    assert len(catalog.animal_upgrades) == 20

    # Verify canonical v1.10 entries verbatim.
    assert catalog.effects[25].name_pt == "Esgotar"
    assert catalog.effects[43].name_pt == "Raio Curto"
    assert catalog.artifacts[0].name_pt == "Haruspex"
    assert catalog.artifacts[9].name_pt == "Bastão Lixo"
    assert catalog.artifact_upgrades[55].name_pt == "Tesouro de Um."
    assert "dois tesouros" in catalog.artifact_upgrades[55].text_pt
    assert catalog.animal_upgrades[19].text_pt == "Persegue para próxima zona."


def test_action_names_match_canonical_direction_order() -> None:
    assert ACTION_NAMES[:4] == ("Move(West)", "Move(North)", "Move(East)", "Move(South)")
    assert ACTION_NAMES[4:8] == (
        "Cast(w0, West)",
        "Cast(w0, North)",
        "Cast(w0, East)",
        "Cast(w0, South)",
    )


def test_explain_turn_wand_inspector_and_action_ranking() -> None:
    catalog = load_catalog()
    environment = Environment(seed=7, observation_mode="belief")
    initial_entropy = total_entropy(environment)
    assert initial_entropy > 100.0  # 25 hidden slots carry > 100 bits of initial entropy

    evaluations = rank_actions(environment)
    assert len(evaluations) == len(environment.legal_actions())
    best = evaluations[0]
    assert isinstance(best, ActionEvaluation)
    assert best.information_gain_bits > 0.0

    # Cloning must not mutate the original environment.
    assert np.isclose(total_entropy(environment), initial_entropy)

    report = explain_turn(environment, best.action, catalog=catalog)
    assert report.executed
    assert np.isclose(report.information_gain_bits, best.information_gain_bits, atol=1e-5)
    assert report.health_delta == best.health_delta
    rendered = report.render()
    assert best.action_name in rendered

    wand_text = describe_wand(environment, 0, top_k=4, catalog=catalog)
    assert "Wand 0" in wand_text
    assert slot_entropies(environment).shape == (5, 5)


def test_environment_from_monkeystate_milestone2_traces_and_inspect_save() -> None:
    catalog = load_catalog()
    rows = {
        row["id"]: row
        for row in (json.loads(line) for line in MILESTONE2_TRACES.read_text().splitlines())
    }

    # 1. Haruspex base trace: reveals (1, 1) and matches exact post-state.
    haruspex_trace = rows["art0_haruspex_base"]
    haruspex_environment = Environment.from_monkeystate(haruspex_trace["before"])
    events, executed = haruspex_environment.use_artifact_tile(1, 1)
    assert executed
    assert any(event["type"] == "artifact_used" and event["artifact"] == "Haruspex" for event in events)
    assert haruspex_environment.summary()["wands"][1]["slots"][1][1] is True
    assert haruspex_environment.summary()["active_artifacts"] == []

    # 2. LongHand + Riquezas (double points on Chest -> +10 score).
    long_hand_trace = rows["art1_longhand_upg_chest"]
    long_hand_environment = Environment.from_monkeystate(long_hand_trace["before"])
    _, executed_long_hand = long_hand_environment.use_artifact_tile(3, 0)
    assert executed_long_hand
    assert long_hand_environment.summary()["score"] == 10

    # 3. RechargeLantern + Savings + Instant (free turn: action_counter stays 99, wand 0 charges 0 -> 2).
    lantern_trace = rows["art2_lantern_savings_instant"]
    lantern_environment = Environment.from_monkeystate(lantern_trace["before"])
    _, executed_lantern = lantern_environment.use_artifact_wand(0)
    assert executed_lantern
    assert lantern_environment.summary()["action_counter"] == 99
    assert lantern_environment.summary()["wands"][0]["charges"] == 2

    # 4. PersonalWand cast East (charges 2 -> 1, stays active).
    personal_wand_trace = rows["art8_personalwand_cast"]
    personal_wand_environment = Environment.from_monkeystate(personal_wand_trace["before"])
    _, executed_personal_wand = personal_wand_environment.cast_personal_wand(direction="east")
    assert executed_personal_wand
    assert personal_wand_environment.summary()["active_artifacts"] == [0]

    # 5. TrashRod restores used slot 0.
    trash_rod_trace = rows["art9_trashrod_restore_0"]
    trash_rod_environment = Environment.from_monkeystate(trash_rod_trace["before"])
    _, executed_trash_rod = trash_rod_environment.use_artifact_slot(0)
    assert executed_trash_rod
    assert trash_rod_environment.summary()["active_artifacts"] == [0]

    # 6. inspect_save renders board, owned upgraded Artifacts, wand beliefs, and top actions.
    report = inspect_save(long_hand_trace["before"], catalog=catalog)
    assert "Mão Longa" in report
    assert "Riches" in report
    assert "Top counterfactual actions" in report

    # 7. start_next_streak_game increments streak and resets zone.
    long_hand_environment.start_next_streak_game()
    assert long_hand_environment.summary()["streak"] == 1
    assert long_hand_environment.summary()["zone"] == 0
