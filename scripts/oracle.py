"""Reusable black-box Oracle runner for Cinco Paus v1.10 (1.91).

Injects a `.monkeystate` string, drives official `CincoPaus.app` with canonical
`Action`s, captures the post-action `.monkeystate`, always restores the user's
original save backup, and appends verified `Trace` existence proofs to `spec/traces/`.
"""

from __future__ import annotations

import json
import pathlib
import plistlib
import subprocess
import time
from typing import Any

REPO = pathlib.Path("/Users/mf1022/cinco-paus")
TRACES_DIR = REPO / "spec/traces"
BACKUP_PLIST = REPO / "spec/oracle_cases/initial_save_backup.plist"
PLIST_DOMAIN = str(
    pathlib.Path.home()
    / "Library/Containers/com.mightyvision.cinco/Data/Library/Preferences/com.mightyvision.cinco"
)
DRIVER_SRC = REPO / "scripts/oracle_driver.swift"
DRIVER_BIN = pathlib.Path("/tmp/cinco_oracle_driver")


def ensure_driver() -> None:
    if not DRIVER_BIN.exists() or DRIVER_BIN.stat().st_mtime < DRIVER_SRC.stat().st_mtime:
        subprocess.run(["swiftc", "-O", str(DRIVER_SRC), "-o", str(DRIVER_BIN)], check=True)


def load_baseline_state() -> str:
    return plistlib.loads(BACKUP_PLIST.read_bytes())[".monkeystate"]


def write_state(state: str) -> None:
    subprocess.run(["defaults", "write", PLIST_DOMAIN, ".monkeystate", "-string", state], check=True)


def read_state() -> str:
    return subprocess.check_output(["defaults", "read", PLIST_DOMAIN, ".monkeystate"], text=True).strip()


def quit_app() -> None:
    subprocess.run(
        [
            "swift",
            "-e",
            'import AppKit; for a in NSWorkspace.shared.runningApplications where a.bundleIdentifier == "com.mightyvision.cinco" { a.terminate() }',
        ],
        check=True,
    )
    time.sleep(0.85)


VALID_DIRS = frozenset({"north", "south", "east", "west"})


def validate_action(a: dict[str, Any]) -> None:
    """Validate an action dict against `cinco_oracle::Action` serde schema."""
    if not isinstance(a, dict) or "kind" not in a:
        raise ValueError(f"Action must be a dict with 'kind': {a!r}")
    kind = a["kind"]
    if kind == "move":
        if set(a.keys()) != {"kind", "dir"} or a["dir"] not in VALID_DIRS:
            raise ValueError(f"Invalid move action: {a!r}")
    elif kind == "cast":
        if (
            set(a.keys()) != {"kind", "wand", "dir"}
            or not isinstance(a["wand"], int)
            or not (0 <= a["wand"] <= 5)
            or a["dir"] not in VALID_DIRS
        ):
            raise ValueError(f"Invalid cast action: {a!r}")
    elif kind == "use_artifact_tile":
        if (
            set(a.keys()) != {"kind", "x", "y"}
            or not isinstance(a["x"], int)
            or not isinstance(a["y"], int)
            or not (0 <= a["x"] <= 4 and 0 <= a["y"] <= 4)
        ):
            raise ValueError(f"Invalid use_artifact_tile action: {a!r}")
    elif kind == "use_artifact_wand":
        if (
            set(a.keys()) != {"kind", "wand"}
            or not isinstance(a["wand"], int)
            or not (0 <= a["wand"] <= 5)
        ):
            raise ValueError(f"Invalid use_artifact_wand action: {a!r}")
    elif kind == "use_artifact_slot":
        if (
            set(a.keys()) != {"kind", "slot"}
            or not isinstance(a["slot"], int)
            or not (0 <= a["slot"] <= 4)
        ):
            raise ValueError(f"Invalid use_artifact_slot action: {a!r}")
    elif kind == "cast_personal_wand":
        if set(a.keys()) != {"kind", "dir"} or a["dir"] not in VALID_DIRS:
            raise ValueError(f"Invalid cast_personal_wand action: {a!r}")
    elif kind == "choose_modal":
        if (
            set(a.keys()) != {"kind", "choice"}
            or not isinstance(a["choice"], int)
            or not (0 <= a["choice"] <= 2)
        ):
            raise ValueError(f"Invalid choose_modal action: {a!r}")
    else:
        raise ValueError(f"Unknown Action kind: {kind!r}")


def validate_monkeystate(state: str, label: str = "state") -> None:
    if not isinstance(state, str) or state != state.strip():
        raise ValueError(f"{label} must be a trimmed string")
    secs = state.split(";")
    if len(secs) != 10:
        raise ValueError(f"{label} expected 10 ';'-separated sections, got {len(secs)}")


def validate_trace(trace: dict[str, Any]) -> None:
    """Validate a Trace record against `cinco_oracle::Trace`."""
    if set(trace.keys()) != {"id", "note", "before", "actions", "after"}:
        raise ValueError(f"Trace keys mismatch: {set(trace.keys())!r}")
    if not isinstance(trace["id"], str) or not trace["id"]:
        raise ValueError("Trace id must be a non-empty string")
    if not isinstance(trace["note"], str):
        raise ValueError("Trace note must be a string")
    if not isinstance(trace["actions"], list):
        raise ValueError("Trace actions must be a list")
    for a in trace["actions"]:
        validate_action(a)
    validate_monkeystate(trace["before"], "before")
    validate_monkeystate(trace["after"], "after")


def format_action(action: dict[str, Any], wizard_position: tuple[int, int] | None = None) -> str:
    if action["kind"] == "move":
        return f"move:{action['dir']}"
    if action["kind"] == "cast":
        if wizard_position is not None:
            return f"cast:{action['wand']}:{action['dir']}:{wizard_position[0]}:{wizard_position[1]}"
        return f"cast:{action['wand']}:{action['dir']}"
    raise ValueError(f"Unsupported action for format_action: {action}")


def extract_wizard_position(state: str) -> tuple[int, int] | None:
    sec1 = state.split(";")[1]
    if not sec1:
        return None
    s1 = sec1.split(",")
    return (int(s1[248]), int(s1[249]))


def run_driver_step(
    before: str,
    cmds: list[str],
    *,
    boot_wait: float = 2.6,
    post_wait: float = 0.35,
) -> str:
    """Inject `before`, launch CincoPaus (>=2.4s splash wait), run driver cmds, quit, and read post-state."""
    if boot_wait < 2.4:
        raise ValueError(f"boot_wait={boot_wait} < 2.4 risks dropping inputs during splash fade-in")
    ensure_driver()
    quit_app()
    write_state(before.strip())
    subprocess.run(["open", "-a", "CincoPaus"], check=True)
    time.sleep(boot_wait)
    res = subprocess.run([str(DRIVER_BIN), *cmds])
    if res.returncode != 0:
        time.sleep(1.5)
        subprocess.run([str(DRIVER_BIN), *cmds], check=True)
    time.sleep(post_wait)
    quit_app()
    return read_state()


def run_oracle(
    trace_id: str,
    note: str,
    before: str,
    actions: list[dict[str, Any]],
    *,
    boot_wait: float = 2.8,
    post_wait: float = 0.5,
    screenshot: str | None = None,
    log_dest: str | pathlib.Path | None = None,
) -> dict[str, Any]:
    """Execute one deterministic oracle run and return a validated Trace dict."""
    if boot_wait < 2.4:
        raise ValueError(f"boot_wait={boot_wait} < 2.4 risks dropping inputs during splash fade-in")
    ensure_driver()
    before_clean = before.strip()
    write_state(before_clean)
    subprocess.run(["open", "-a", "CincoPaus"], check=True)
    time.sleep(boot_wait)

    wizard_position = extract_wizard_position(before_clean)
    cli_args: list[str] = []
    for action in actions:
        cli_args.append(format_action(action, wizard_position))
        if action["kind"] == "move" and wizard_position is not None:
            dx, dy = {"north": (0, -1), "south": (0, 1), "east": (1, 0), "west": (-1, 0)}[action["dir"]]
            wizard_position = (
                max(0, min(4, wizard_position[0] + dx)),
                max(0, min(4, wizard_position[1] + dy)),
            )
    if screenshot:
        cli_args.append(f"shot:{screenshot}")
    subprocess.run([str(DRIVER_BIN), *cli_args], check=True)
    time.sleep(post_wait)
    quit_app()
    after = read_state()
    trace = {
        "id": trace_id,
        "note": note,
        "before": before_clean,
        "actions": actions,
        "after": after,
    }
    validate_trace(trace)
    if log_dest is not None:
        log_trajectory(trace_id, note, before_clean, actions, after, dest=log_dest)
    return trace


def _resolve_trace_path(dest: str | pathlib.Path) -> pathlib.Path:
    p = pathlib.Path(dest)
    if p.is_absolute() or p.suffix == ".jsonl":
        return p
    return TRACES_DIR / f"{dest}.jsonl"


def log_trajectory(
    case_id: str,
    note: str,
    before: str,
    actions: list[dict[str, Any]],
    after: str,
    *,
    dest: str | pathlib.Path = "m2_oracle_batch",
) -> pathlib.Path:
    """Validate and permanently upsert a canonical `cinco_oracle::Trace` into JSONL."""
    trace = {
        "id": case_id,
        "note": note,
        "before": before.strip(),
        "actions": actions,
        "after": after.strip(),
    }
    validate_trace(trace)
    path = _resolve_trace_path(dest)
    path.parent.mkdir(parents=True, exist_ok=True)
    existing: list[dict[str, Any]] = []
    if path.exists():
        for line in path.read_text().splitlines():
            if not line.strip():
                continue
            rec = json.loads(line)
            if rec["id"] != trace["id"]:
                existing.append(rec)
    existing.append(trace)
    path.write_text("".join(json.dumps(r) + "\n" for r in existing))
    return path


def append_trace(group: str, trace: dict[str, Any]) -> pathlib.Path:
    return log_trajectory(
        trace["id"],
        trace["note"],
        trace["before"],
        trace["actions"],
        trace["after"],
        dest=group,
    )


def restore_backup() -> None:
    write_state(load_baseline_state())


def lcg_steps(seed_in: int, seed_out: int, limit: int = 200_000) -> int | None:
    if seed_in == seed_out:
        return 0
    s = seed_in & 0xFFFFFFFF
    for k in range(1, limit + 1):
        s = (s * 1664525 + 1013904223) & 0xFFFFFFFF
        signed = s - 0x100000000 if s >= 0x80000000 else s
        if signed == seed_out:
            return k
    return None
