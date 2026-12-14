"""Human-mastery executable pseudocode tracer, Bayesian Wand deduction solver,
and live `.monkeystate` save analyzer for Cinco Paus v1.10 (1.91).

Uses the exact Rust simulation (`SingleEnv`) and verbatim official Portuguese +
English reference tables in `spec/tables/*.toml`.
"""

from __future__ import annotations

import argparse
import dataclasses
import pathlib
import tomllib
from typing import Any

import numpy as np

from cinco_paus import ACTION_NAMES, SingleEnv

SPEC_TABLES_DIR = pathlib.Path(__file__).resolve().parents[2] / "spec" / "tables"


@dataclasses.dataclass(frozen=True, slots=True)
class Entry:
    """Bilingual official prose entry (`pt` verbatim from v1.10 + faithful `en`)."""

    id: int
    name_pt: str
    text_pt: str
    name_en: str
    text_en: str
    extra: dict[str, Any] = dataclasses.field(default_factory=dict)


@dataclasses.dataclass(frozen=True, slots=True)
class Catalog:
    """Complete verbatim Cinco Paus v1.10 reference catalog loaded from `spec/tables/`."""

    effects: dict[int, Entry]
    animals: dict[int, Entry]
    items: dict[int, Entry]
    artifacts: dict[int, Entry]
    artifact_upgrades: dict[int, Entry]
    animal_upgrades: dict[int, Entry]


def load_catalog(tables_dir: pathlib.Path = SPEC_TABLES_DIR) -> Catalog:
    """Load all official verbatim Portuguese + English tables from `spec/tables/*.toml`."""

    def _load(filename: str, key: str) -> dict[int, Entry]:
        raw = tomllib.loads((tables_dir / filename).read_text(encoding="utf-8"))
        out: dict[int, Entry] = {}
        for row in raw[key]:
            rid = int(row["id"] if "id" in row else row["kind"])
            out[rid] = Entry(
                id=rid,
                name_pt=str(row.get("name_pt", row.get("text_pt", ""))),
                text_pt=str(row.get("text_pt", "")),
                name_en=str(row.get("name_en", row.get("text_en", ""))),
                text_en=str(row.get("text_en", "")),
                extra={
                    k: v
                    for k, v in row.items()
                    if k not in {"id", "kind", "name_pt", "text_pt", "name_en", "text_en"}
                },
            )
        return out

    return Catalog(
        effects=_load("effects.toml", "effect"),
        animals=_load("animals.toml", "animal"),
        items=_load("items.toml", "item"),
        artifacts=_load("artifacts.toml", "artifact"),
        artifact_upgrades=_load("artifact_upgrades.toml", "upgrade"),
        animal_upgrades=_load("animal_upgrades.toml", "animal_upgrade"),
    )


def slot_entropies(env: SingleEnv) -> np.ndarray:
    """Return Shannon entropy in bits (`[5, 5]` float64) for every active `Wand` slot."""
    probs = np.asarray(env.slot_beliefs(), dtype=np.float64)
    safe = np.where(probs > 0.0, probs, 1.0)
    ent = -np.sum(np.where(probs > 0.0, probs * np.log2(safe), 0.0), axis=-1)
    return np.maximum(ent, 0.0)


def total_entropy(env: SingleEnv) -> float:
    """Return total Shannon entropy (in bits) across all 25 active `Wand` slots."""
    return float(np.sum(slot_entropies(env)))


def format_event(ev: dict[str, Any], catalog: Catalog) -> str:
    """Format one Rust `TraceEvent` dict as concise executable pseudocode narration."""
    kind = ev["type"]
    if kind == "wizard_moved":
        return f"  Wizard moves {ev['from']} -> {ev['to']}"
    if kind == "wizard_melee":
        status = "KILLED" if ev["killed"] else f"-{ev['damage']} HP"
        return f"  Wizard melee-strikes {ev['target']} ({status})"
    if kind == "item_collected":
        return f"  Collect {ev['item']} at {ev['pos']}"
    if kind == "locks_opened":
        return "  All Locks opened"
    if kind == "wand_cast":
        return f"  Cast Wand {ev['wand']} {ev['dir']} (beam length {ev['beam_len']})"
    if kind == "effect_triggered":
        eid = int(ev["effect_id"])
        e = catalog.effects.get(eid)
        label = f"{e.name_en} / {e.name_pt}" if e else ev["effect"]
        return f"    [slot {ev['slot']}] Effect #{eid} ({label}) triggered"
    if kind == "animal_damaged":
        status = "KILLED" if ev["killed"] else f"-{ev['damage']} HP"
        return f"    Animal at {ev['pos']} takes {ev['damage']} dmg ({status})"
    if kind == "animal_moved":
        return f"  Animal moves {ev['from']} -> {ev['to']}"
    if kind == "animal_attacked":
        verb = "reflected!" if ev["reflected"] else "hits Wizard"
        return f"  Animal at {ev['from']} attacks ({verb})"
    if kind == "animal_wand_cast":
        uid = int(ev["upgrade_id"])
        u = catalog.animal_upgrades.get(uid)
        label = f"{u.text_en} / {u.text_pt}" if u else ev["upgrade"]
        return f"  Animal at {ev['from']} casts Streak Wand ({label})"
    if kind == "artifact_used":
        aid = int(ev["artifact_id"])
        a = catalog.artifacts.get(aid)
        label = f"{a.name_en} / {a.name_pt}" if a else ev["artifact"]
        return f"  Artifact activated: #{aid} {label}"
    if kind == "secret_door_entered":
        return "  Entered SecretDoor (spent 5 Keys -> Secret Room)"
    if kind == "modal_resolved":
        return f"  Resolved modal choice #{ev['choice']}"
    if kind == "reinforcement_spawned":
        return f"  Anti-stall reinforcement Frog queued at entrance {ev['pos']}"
    if kind == "zone_entered":
        return f"  Entered Zone {int(ev['zone']) + 1}/5"
    return f"  {ev}"


@dataclasses.dataclass(frozen=True, slots=True)
class TurnReport:
    """Complete human-mastery explanation of one simulated turn."""

    action: int
    action_name: str
    executed: bool
    events: list[dict[str, Any]]
    lines: list[str]
    entropy_before: float
    entropy_after: float
    score_delta: int
    hp_delta: int

    @property
    def info_gain_bits(self) -> float:
        """Exact Shannon entropy reduction (in bits) produced by this turn."""
        return max(0.0, self.entropy_before - self.entropy_after)

    def render(self) -> str:
        header = (
            f"Action {self.action_name} | score {self.score_delta:+d} | hp {self.hp_delta:+d} | "
            f"info gain {self.info_gain_bits:.2f} bits "
            f"({self.entropy_before:.2f} -> {self.entropy_after:.2f})"
        )
        return "\n".join([header, *self.lines])


def explain_turn(env: SingleEnv, action: int, catalog: Catalog | None = None) -> TurnReport:
    """Step `env` by `action` and return a full executable-pseudocode + Bayesian report."""
    cat = catalog or load_catalog()
    pre = env.summary()
    h0 = total_entropy(env)
    events, executed = env.step_trace(action)
    post = env.summary()
    h1 = total_entropy(env)
    lines = [format_event(ev, cat) for ev in events]
    return TurnReport(
        action=action,
        action_name=ACTION_NAMES[action],
        executed=executed,
        events=list(events),
        lines=lines,
        entropy_before=h0,
        entropy_after=h1,
        score_delta=int(post["score"]) - int(pre["score"]),
        hp_delta=int(post["hp"]) - int(pre["hp"]),
    )


def describe_wand(
    env: SingleEnv,
    wand: int,
    *,
    top_k: int = 5,
    catalog: Catalog | None = None,
) -> str:
    """Render a Bayesian deduction report for one active `Wand` (`0..=4`)."""
    cat = catalog or load_catalog()
    summary = env.summary()
    w_info = summary["wands"][wand]
    probs = np.asarray(env.slot_beliefs()[wand], dtype=np.float64)
    elims = env.eliminated_masks()[wand]
    ent = slot_entropies(env)[wand]

    lines = [f"Wand {wand} (charges={w_info['charges']}, entropy={float(np.sum(ent)):.2f} bits):"]
    for s in range(5):
        eff_id, revealed = w_info["slots"][s]
        if revealed:
            e = cat.effects[int(eff_id)]
            lines.append(f"  slot {s}: [KNOWN] #{e.id:02d} {e.name_en} ({e.name_pt}) — {e.text_en}")
            continue
        order = np.argsort(-probs[s])
        nonzero = [int(i) for i in order if probs[s, i] > 1e-6]
        elim_count = int(elims[s]).bit_count()
        top_str = ", ".join(
            f"#{i:02d} {cat.effects[i].name_en} ({100.0 * probs[s, i]:.1f}%)"
            for i in nonzero[:top_k]
        )
        lines.append(
            f"  slot {s}: [H={ent[s]:.2f}b | {len(nonzero)} cands | {elim_count} elim] {top_str}"
        )
    return "\n".join(lines)


@dataclasses.dataclass(frozen=True, slots=True)
class ProbeRecommendation:
    """One legal action evaluated via counterfactual simulation (`SingleEnv.copy()`)."""

    action: int
    action_name: str
    info_gain_bits: float
    revealed_delta: int
    score_delta: int
    hp_delta: int
    survived: bool
    won: bool


def rank_probe_actions(env: SingleEnv) -> list[ProbeRecommendation]:
    """Evaluate every legal action via zero-cost counterfactual cloning, ranked by safety,
    score progress, and Bayesian information gain (Shannon entropy reduction in bits).
    """
    pre = env.summary()
    h0 = total_entropy(env)
    pre_rev = sum(1 for w in pre["wands"] for _, rev in w["slots"] if rev)

    recs: list[ProbeRecommendation] = []
    for act in env.legal_actions():
        sim = env.copy()
        _, executed = sim.step_trace(act)
        if not executed:
            continue
        post = sim.summary()
        h1 = total_entropy(sim)
        post_rev = sum(1 for w in post["wands"] for _, rev in w["slots"] if rev)
        outcome = str(post["outcome"])
        recs.append(
            ProbeRecommendation(
                action=act,
                action_name=ACTION_NAMES[act],
                info_gain_bits=max(0.0, h0 - h1),
                revealed_delta=post_rev - pre_rev,
                score_delta=int(post["score"]) - int(pre["score"]),
                hp_delta=int(post["hp"]) - int(pre["hp"]),
                survived=(outcome != "Lost"),
                won=(outcome == "Won"),
            )
        )

    recs.sort(
        key=lambda r: (
            r.won,
            r.survived,
            r.hp_delta >= 0,
            round(r.info_gain_bits, 4),
            r.score_delta,
        ),
        reverse=True,
    )
    return recs


def inspect_save(raw_monkeystate: str, *, catalog: Catalog | None = None) -> str:
    """Analyze any live `.monkeystate` save string: board, Artifacts, Wand beliefs & probe rankings."""
    cat = catalog or load_catalog()
    env = SingleEnv.from_monkeystate(raw_monkeystate, obs_mode="belief")
    s = env.summary()
    sections = [env.render_ascii().rstrip()]

    if s["owned_artifacts"]:
        art_lines = [f"Streak: {s['streak']} | Active Artifact queue: {s['active_artifacts']}"]
        for idx, oa in enumerate(s["owned_artifacts"]):
            aid = oa["artifact_id"]
            if aid is None:
                continue
            a = cat.artifacts[int(aid)]
            upgs = [cat.artifact_upgrades[int(u)].name_en for u in oa["upgrades"]]
            upg_str = f" [{', '.join(upgs)}]" if upgs else ""
            art_lines.append(f"  slot {idx}: #{aid} {a.name_en} ({a.name_pt}){upg_str}")
        sections.append("\n".join(art_lines))

    sections.append(
        "\n".join(describe_wand(env, w, top_k=3, catalog=cat) for w in range(5))
    )

    top_probes = rank_probe_actions(env)[:5]
    probe_lines = ["Top counterfactual actions (safe + highest Bayesian info gain):"]
    for r in top_probes:
        status = "WIN" if r.won else ("SAFE" if r.survived else "LETHAL")
        probe_lines.append(
            f"  {r.action_name:18s} [{status:6s}] info={r.info_gain_bits:5.2f}b "
            f"rev={r.revealed_delta:+d} score={r.score_delta:+d} hp={r.hp_delta:+d}"
        )
    sections.append("\n".join(probe_lines))
    return "\n\n".join(sections)


def _main() -> None:
    parser = argparse.ArgumentParser(description="Cinco Paus v1.10 mastery tracer & Bayesian solver")
    parser.add_argument("--seed", type=int, default=1, help="Seed for a fresh SingleEnv game")
    parser.add_argument("--steps", type=int, default=3, help="Number of highest-info-gain turns to trace")
    parser.add_argument("--save", type=pathlib.Path, default=None, help="Path to a .monkeystate text file")
    args = parser.parse_args()

    cat = load_catalog()
    if args.save is not None:
        print(inspect_save(args.save.read_text(encoding="utf-8").strip(), catalog=cat))
        return

    env = SingleEnv(seed=args.seed, obs_mode="belief")
    print(env.render_ascii())
    for turn in range(args.steps):
        recs = rank_probe_actions(env)
        if not recs:
            break
        best = recs[0]
        print(f"--- Turn {turn + 1} (entropy={total_entropy(env):.2f}b, best={best.action_name}) ---")
        print(explain_turn(env, best.action, catalog=cat).render())
    print()
    print(describe_wand(env, 0, top_k=4, catalog=cat))


if __name__ == "__main__":
    _main()
