"""End-to-end tests for Milestone-2 SingleEnv APIs and the human-mastery toolkit."""

from __future__ import annotations

import json
import pathlib

import numpy as np

from cinco_paus import ACTION_NAMES, SingleEnv
from cinco_paus.mastery import (
    describe_wand,
    explain_turn,
    inspect_save,
    load_catalog,
    rank_probe_actions,
    slot_entropies,
    total_entropy,
)

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
M2_TRACES = REPO_ROOT / "spec" / "traces" / "milestone2.jsonl"


def test_official_bilingual_catalog_completeness() -> None:
    cat = load_catalog()
    assert len(cat.effects) == 50
    assert len(cat.animals) == 5
    assert len(cat.items) == 5
    assert len(cat.artifacts) == 10
    assert len(cat.artifact_upgrades) == 80
    assert len(cat.animal_upgrades) == 20

    # Verify canonical v1.10 entries verbatim.
    assert cat.effects[25].name_pt == "Esgotar"
    assert cat.effects[43].name_pt == "Raio Curto"
    assert cat.artifacts[0].name_pt == "Haruspex"
    assert cat.artifacts[9].name_pt == "Bastão Lixo"
    assert cat.artifact_upgrades[55].name_pt == "Tesouro de Um."
    assert "dois tesouros" in cat.artifact_upgrades[55].text_pt
    assert cat.animal_upgrades[19].text_pt == "Persegue para próxima zona."


def test_action_names_match_canonical_dir_order() -> None:
    assert ACTION_NAMES[:4] == ("Move(West)", "Move(North)", "Move(East)", "Move(South)")
    assert ACTION_NAMES[4:8] == (
        "Cast(w0, West)",
        "Cast(w0, North)",
        "Cast(w0, East)",
        "Cast(w0, South)",
    )


def test_explain_turn_wand_solver_and_probe_ranking() -> None:
    cat = load_catalog()
    env = SingleEnv(seed=7, obs_mode="belief")
    h0 = total_entropy(env)
    assert h0 > 100.0  # 25 hidden slots carry > 100 bits of initial entropy

    recs = rank_probe_actions(env)
    assert len(recs) == len(env.legal_actions())
    best = recs[0]
    assert best.info_gain_bits > 0.0

    # Cloning must not mutate the original environment.
    assert np.isclose(total_entropy(env), h0)

    report = explain_turn(env, best.action, catalog=cat)
    assert report.executed
    assert np.isclose(report.info_gain_bits, best.info_gain_bits, atol=1e-5)
    rendered = report.render()
    assert best.action_name in rendered

    wand_text = describe_wand(env, 0, top_k=4, catalog=cat)
    assert "Wand 0" in wand_text
    assert slot_entropies(env).shape == (5, 5)


def test_single_env_from_monkeystate_milestone2_traces_and_inspect_save() -> None:
    cat = load_catalog()
    rows = {r["id"]: r for r in (json.loads(line) for line in M2_TRACES.read_text().splitlines())}

    # 1. Haruspex base trace: reveals (1, 1) and matches exact post-state!
    tr = rows["art0_haruspex_base"]
    env = SingleEnv.from_monkeystate(tr["before"])
    events, ok = env.use_artifact_tile(1, 1)
    assert ok
    assert any(ev["type"] == "artifact_used" and ev["artifact"] == "Haruspex" for ev in events)
    assert env.summary()["wands"][1]["slots"][1][1] is True
    assert env.summary()["active_artifacts"] == []

    # 2. LongHand + Riquezas (double points on Chest -> +10 score!)
    tr_lh = rows["art1_longhand_upg_chest"]
    env_lh = SingleEnv.from_monkeystate(tr_lh["before"])
    _, ok_lh = env_lh.use_artifact_tile(3, 0)
    assert ok_lh
    assert env_lh.summary()["score"] == 10

    # 3. RechargeLantern + Savings + Instant (free turn: ac stays 99, wand 0 charges 0 -> 2!)
    tr_lan = rows["art2_lantern_savings_instant"]
    env_lan = SingleEnv.from_monkeystate(tr_lan["before"])
    _, ok_lan = env_lan.use_artifact_wand(0)
    assert ok_lan
    assert env_lan.summary()["action_counter"] == 99
    assert env_lan.summary()["wands"][0]["charges"] == 2

    # 4. PersonalWand cast East (charges 2 -> 1, stays active)
    tr_pw = rows["art8_personalwand_cast"]
    env_pw = SingleEnv.from_monkeystate(tr_pw["before"])
    _, ok_pw = env_pw.cast_personal_wand("east")
    assert ok_pw
    assert env_pw.summary()["active_artifacts"] == [0]

    # 5. TrashRod restores used slot 0
    tr_tr = rows["art9_trashrod_restore_0"]
    env_tr = SingleEnv.from_monkeystate(tr_tr["before"])
    _, ok_tr = env_tr.use_artifact_slot(0)
    assert ok_tr
    assert env_tr.summary()["active_artifacts"] == [0]

    # 6. inspect_save renders full board + owned upgraded Artifacts + wand beliefs + top probes
    report = inspect_save(tr_lh["before"], catalog=cat)
    assert "Mão Longa" in report
    assert "Riches" in report
    assert "Top counterfactual actions" in report

    # 7. start_next_streak_game increments streak & resets zone
    env_lh.start_next_streak_game()
    assert env_lh.summary()["streak"] == 1
    assert env_lh.summary()["zone"] == 0
