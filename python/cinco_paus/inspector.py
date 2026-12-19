"""Turn tracer, Wand belief inspector, and `.monkeystate` save inspector for Cinco Paus v1.10 (1.91).

Uses the compiled Rust simulation (`Environment`) and the official Portuguese and
English reference tables in `spec/tables/*.toml`.
"""

from __future__ import annotations

import argparse
import dataclasses
import pathlib
import tomllib
from typing import Any

import numpy as np

from cinco_paus import ACTION_NAMES, Environment

SPEC_TABLES_DIRECTORY = pathlib.Path(__file__).resolve().parents[2] / "spec" / "tables"


@dataclasses.dataclass(frozen=True, slots=True)
class Entry:
    """Bilingual official prose entry (verbatim Portuguese from v1.10 with English translation)."""

    id: int
    name_pt: str
    text_pt: str
    name_en: str
    text_en: str
    extra: dict[str, Any] = dataclasses.field(default_factory=dict)


@dataclasses.dataclass(frozen=True, slots=True)
class Catalog:
    """Complete Cinco Paus v1.10 reference catalog loaded from `spec/tables/`."""

    effects: dict[int, Entry]
    animals: dict[int, Entry]
    items: dict[int, Entry]
    artifacts: dict[int, Entry]
    artifact_upgrades: dict[int, Entry]
    animal_upgrades: dict[int, Entry]


def load_catalog(tables_directory: pathlib.Path = SPEC_TABLES_DIRECTORY) -> Catalog:
    """Load all official Portuguese and English tables from `spec/tables/*.toml`."""

    def _load(filename: str, key: str) -> dict[int, Entry]:
        raw = tomllib.loads((tables_directory / filename).read_text(encoding="utf-8"))
        entries: dict[int, Entry] = {}
        for row in raw[key]:
            entry_id = int(row["id"] if "id" in row else row["kind"])
            entries[entry_id] = Entry(
                id=entry_id,
                name_pt=str(row.get("name_pt", row.get("text_pt", ""))),
                text_pt=str(row.get("text_pt", "")),
                name_en=str(row.get("name_en", row.get("text_en", ""))),
                text_en=str(row.get("text_en", "")),
                extra={
                    field_name: field_value
                    for field_name, field_value in row.items()
                    if field_name not in {"id", "kind", "name_pt", "text_pt", "name_en", "text_en"}
                },
            )
        return entries

    return Catalog(
        effects=_load("effects.toml", "effect"),
        animals=_load("animals.toml", "animal"),
        items=_load("items.toml", "item"),
        artifacts=_load("artifacts.toml", "artifact"),
        artifact_upgrades=_load("artifact_upgrades.toml", "upgrade"),
        animal_upgrades=_load("animal_upgrades.toml", "animal_upgrade"),
    )


def slot_entropies(environment: Environment) -> np.ndarray:
    """Return Shannon entropy in bits (`[5, 5]` float64) for every active `Wand` slot."""
    probabilities = np.asarray(environment.slot_beliefs(), dtype=np.float64)
    safe = np.where(probabilities > 0.0, probabilities, 1.0)
    entropies = -np.sum(np.where(probabilities > 0.0, probabilities * np.log2(safe), 0.0), axis=-1)
    return np.maximum(entropies, 0.0)


def total_entropy(environment: Environment) -> float:
    """Return total Shannon entropy in bits across all 25 active `Wand` slots."""
    return float(np.sum(slot_entropies(environment)))


def format_event(event: dict[str, Any], catalog: Catalog) -> str:
    """Format one Rust `TraceEvent` dict as plain step-by-step narration."""
    kind = event["type"]
    if kind == "wizard_moved":
        return f"  Wizard moves {event['from']} -> {event['to']}"
    if kind == "wizard_melee":
        status = "KILLED" if event["killed"] else f"-{event['damage']} health"
        return f"  Wizard melee-strikes {event['target']} ({status})"
    if kind == "item_collected":
        return f"  Collect {event['item']} at {event['position']}"
    if kind == "locks_opened":
        return "  All Locks opened"
    if kind == "wand_cast":
        return (
            f"  Cast Wand {event['wand']} {event['direction']} "
            f"(beam length {event['beam_length']})"
        )
    if kind == "effect_triggered":
        effect_id = int(event["effect_id"])
        entry = catalog.effects.get(effect_id)
        label = f"{entry.name_en} / {entry.name_pt}" if entry else event["effect"]
        return f"    [slot {event['slot']}] Effect #{effect_id} ({label}) triggered"
    if kind == "animal_damaged":
        status = "KILLED" if event["killed"] else f"-{event['damage']} health"
        return f"    Animal at {event['position']} takes {event['damage']} damage ({status})"
    if kind == "animal_moved":
        return f"  Animal moves {event['from']} -> {event['to']}"
    if kind == "animal_attacked":
        verb = "reflected!" if event["reflected"] else "hits Wizard"
        return f"  Animal at {event['from']} attacks ({verb})"
    if kind == "animal_wand_cast":
        upgrade_id = int(event["upgrade_id"])
        entry = catalog.animal_upgrades.get(upgrade_id)
        label = f"{entry.text_en} / {entry.text_pt}" if entry else event["upgrade"]
        return f"  Animal at {event['from']} casts Streak Wand ({label})"
    if kind == "artifact_used":
        artifact_id = int(event["artifact_id"])
        entry = catalog.artifacts.get(artifact_id)
        label = f"{entry.name_en} / {entry.name_pt}" if entry else event["artifact"]
        return f"  Artifact activated: #{artifact_id} {label}"
    if kind == "secret_door_entered":
        return "  Entered SecretDoor (spent 5 Keys -> Secret Room)"
    if kind == "modal_resolved":
        return f"  Resolved modal choice #{event['choice']}"
    if kind == "reinforcement_spawned":
        return f"  Anti-stall reinforcement Frog queued at entrance {event['position']}"
    if kind == "zone_entered":
        return f"  Entered Zone {int(event['zone']) + 1}/5"
    return f"  {event}"


@dataclasses.dataclass(frozen=True, slots=True)
class TurnReport:
    """Complete trace and belief summary of one simulated turn."""

    action: int
    action_name: str
    executed: bool
    events: list[dict[str, Any]]
    lines: list[str]
    entropy_before: float
    entropy_after: float
    score_delta: int
    health_delta: int

    @property
    def information_gain_bits(self) -> float:
        """Exact Shannon entropy reduction in bits produced by this turn."""
        return max(0.0, self.entropy_before - self.entropy_after)

    def render(self) -> str:
        header = (
            f"Action {self.action_name} | score {self.score_delta:+d} | health {self.health_delta:+d} | "
            f"information gain {self.information_gain_bits:.2f} bits "
            f"({self.entropy_before:.2f} -> {self.entropy_after:.2f})"
        )
        return "\n".join([header, *self.lines])


def explain_turn(
    environment: Environment,
    action: int,
    catalog: Catalog | None = None,
) -> TurnReport:
    """Step `environment` by `action` and return a full trace and belief report."""
    loaded_catalog = catalog or load_catalog()
    before_summary = environment.summary()
    entropy_before = total_entropy(environment)
    events, executed = environment.step_with_trace(action)
    after_summary = environment.summary()
    entropy_after = total_entropy(environment)
    lines = [format_event(event, loaded_catalog) for event in events]
    return TurnReport(
        action=action,
        action_name=ACTION_NAMES[action],
        executed=executed,
        events=list(events),
        lines=lines,
        entropy_before=entropy_before,
        entropy_after=entropy_after,
        score_delta=int(after_summary["score"]) - int(before_summary["score"]),
        health_delta=int(after_summary["health"]) - int(before_summary["health"]),
    )


def describe_wand(
    environment: Environment,
    wand: int,
    *,
    top_k: int = 5,
    catalog: Catalog | None = None,
) -> str:
    """Render a Bayesian deduction report for one active `Wand` (`0..=4`)."""
    loaded_catalog = catalog or load_catalog()
    summary = environment.summary()
    wand_summary = summary["wands"][wand]
    probabilities = np.asarray(environment.slot_beliefs()[wand], dtype=np.float64)
    eliminated = environment.eliminated_masks()[wand]
    entropies = slot_entropies(environment)[wand]

    lines = [
        f"Wand {wand} (charges={wand_summary['charges']}, "
        f"entropy={float(np.sum(entropies)):.2f} bits):"
    ]
    for slot in range(5):
        effect_id, revealed = wand_summary["slots"][slot]
        if revealed:
            entry = loaded_catalog.effects[int(effect_id)]
            lines.append(
                f"  slot {slot}: [KNOWN] #{entry.id:02d} {entry.name_en} ({entry.name_pt}) — {entry.text_en}"
            )
            continue
        order = np.argsort(-probabilities[slot])
        nonzero = [int(index) for index in order if probabilities[slot, index] > 1e-6]
        eliminated_count = int(eliminated[slot]).bit_count()
        top_candidates = ", ".join(
            f"#{index:02d} {loaded_catalog.effects[index].name_en} ({100.0 * probabilities[slot, index]:.1f}%)"
            for index in nonzero[:top_k]
        )
        lines.append(
            f"  slot {slot}: [H={entropies[slot]:.2f}b | {len(nonzero)} candidates | "
            f"{eliminated_count} eliminated] {top_candidates}"
        )
    return "\n".join(lines)


@dataclasses.dataclass(frozen=True, slots=True)
class ActionEvaluation:
    """One legal action evaluated via counterfactual simulation (`Environment.copy()`)."""

    action: int
    action_name: str
    information_gain_bits: float
    revealed_delta: int
    score_delta: int
    health_delta: int
    survived: bool
    won: bool


def rank_actions(environment: Environment) -> list[ActionEvaluation]:
    """Evaluate every legal action via counterfactual cloning.

    Actions are ranked by victory, survival, avoiding health loss, Bayesian
    information gain (Shannon entropy reduction in bits), and score progress.
    """
    before_summary = environment.summary()
    entropy_before = total_entropy(environment)
    revealed_before = sum(
        1 for wand_data in before_summary["wands"] for _, revealed in wand_data["slots"] if revealed
    )

    evaluations: list[ActionEvaluation] = []
    for action in environment.legal_actions():
        clone = environment.copy()
        _, executed = clone.step_with_trace(action)
        if not executed:
            continue
        after_summary = clone.summary()
        entropy_after = total_entropy(clone)
        revealed_after = sum(
            1 for wand_data in after_summary["wands"] for _, revealed in wand_data["slots"] if revealed
        )
        outcome = str(after_summary["outcome"])
        evaluations.append(
            ActionEvaluation(
                action=action,
                action_name=ACTION_NAMES[action],
                information_gain_bits=max(0.0, entropy_before - entropy_after),
                revealed_delta=revealed_after - revealed_before,
                score_delta=int(after_summary["score"]) - int(before_summary["score"]),
                health_delta=int(after_summary["health"]) - int(before_summary["health"]),
                survived=(outcome != "Lost"),
                won=(outcome == "Won"),
            )
        )

    evaluations.sort(
        key=lambda evaluation: (
            evaluation.won,
            evaluation.survived,
            evaluation.health_delta >= 0,
            round(evaluation.information_gain_bits, 4),
            evaluation.score_delta,
        ),
        reverse=True,
    )
    return evaluations


def inspect_save(raw_monkeystate: str, *, catalog: Catalog | None = None) -> str:
    """Inspect a live `.monkeystate` save string: board, Artifacts, Wand beliefs, and action rankings."""
    loaded_catalog = catalog or load_catalog()
    environment = Environment.from_monkeystate(raw_monkeystate, observation_mode="belief")
    summary = environment.summary()
    sections = [environment.render_board().rstrip()]

    if summary["owned_artifacts"]:
        artifact_lines = [
            f"Streak: {summary['streak']} | Active Artifact queue: {summary['active_artifacts']}"
        ]
        for slot_index, owned_artifact in enumerate(summary["owned_artifacts"]):
            artifact_id = owned_artifact["artifact_id"]
            if artifact_id is None:
                continue
            artifact = loaded_catalog.artifacts[int(artifact_id)]
            upgrades = [
                loaded_catalog.artifact_upgrades[int(upgrade_id)].name_en
                for upgrade_id in owned_artifact["upgrades"]
            ]
            upgrades_suffix = f" [{', '.join(upgrades)}]" if upgrades else ""
            artifact_lines.append(
                f"  slot {slot_index}: #{artifact_id} {artifact.name_en} ({artifact.name_pt}){upgrades_suffix}"
            )
        sections.append("\n".join(artifact_lines))

    sections.append(
        "\n".join(describe_wand(environment, wand, top_k=3, catalog=loaded_catalog) for wand in range(5))
    )

    top_evaluations = rank_actions(environment)[:5]
    evaluation_lines = ["Top counterfactual actions (safe with highest Bayesian information gain):"]
    for evaluation in top_evaluations:
        status = "WIN" if evaluation.won else ("SAFE" if evaluation.survived else "LETHAL")
        evaluation_lines.append(
            f"  {evaluation.action_name:18s} [{status:6s}] information={evaluation.information_gain_bits:5.2f}b "
            f"revealed={evaluation.revealed_delta:+d} score={evaluation.score_delta:+d} "
            f"health={evaluation.health_delta:+d}"
        )
    sections.append("\n".join(evaluation_lines))
    return "\n\n".join(sections)


def _main() -> None:
    parser = argparse.ArgumentParser(
        description="Cinco Paus v1.10 turn tracer, Wand belief inspector, and save inspector"
    )
    parser.add_argument("--seed", type=int, default=1, help="Seed for a fresh Environment game")
    parser.add_argument(
        "--steps",
        type=int,
        default=3,
        help="Number of highest-information-gain turns to trace",
    )
    parser.add_argument(
        "--save",
        type=pathlib.Path,
        default=None,
        help="Path to a .monkeystate text file",
    )
    args = parser.parse_args()

    loaded_catalog = load_catalog()
    if args.save is not None:
        print(inspect_save(args.save.read_text(encoding="utf-8").strip(), catalog=loaded_catalog))
        return

    environment = Environment(seed=args.seed, observation_mode="belief")
    print(environment.render_board())
    for turn in range(args.steps):
        evaluations = rank_actions(environment)
        if not evaluations:
            break
        best = evaluations[0]
        print(
            f"--- Turn {turn + 1} (entropy={total_entropy(environment):.2f}b, "
            f"best={best.action_name}) ---"
        )
        print(explain_turn(environment, best.action, catalog=loaded_catalog).render())
    print()
    print(describe_wand(environment, 0, top_k=4, catalog=loaded_catalog))


if __name__ == "__main__":
    _main()
