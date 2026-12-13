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


def format_action(a: dict[str, Any], wizard_pos: tuple[int, int] | None = None) -> str:
    if a["kind"] == "move":
        return f"move:{a['dir']}"
    if a["kind"] == "cast":
        if wizard_pos is not None:
            return f"cast:{a['wand']}:{a['dir']}:{wizard_pos[0]}:{wizard_pos[1]}"
        return f"cast:{a['wand']}:{a['dir']}"
    raise ValueError(f"Unsupported action: {a}")


def extract_wizard_pos(state: str) -> tuple[int, int] | None:
    sec1 = state.split(";")[1]
    if not sec1:
        return None
    s1 = sec1.split(",")
    return (int(s1[248]), int(s1[249]))


def run_oracle(
    trace_id: str,
    note: str,
    before: str,
    actions: list[dict[str, Any]],
    *,
    boot_wait: float = 2.8,
    post_wait: float = 0.5,
    screenshot: str | None = None,
) -> dict[str, Any]:
    """Execute one deterministic oracle run and return a Trace dict."""
    ensure_driver()
    write_state(before)
    subprocess.run(["open", "-a", "CincoPaus"], check=True)
    time.sleep(boot_wait)

    wiz = extract_wizard_pos(before)
    cli_args: list[str] = []
    for a in actions:
        cli_args.append(format_action(a, wiz))
        if a["kind"] == "move" and wiz is not None:
            dx, dy = {"north": (0, -1), "south": (0, 1), "east": (1, 0), "west": (-1, 0)}[a["dir"]]
            wiz = (max(0, min(4, wiz[0] + dx)), max(0, min(4, wiz[1] + dy)))
    if screenshot:
        cli_args.append(f"shot:{screenshot}")
    subprocess.run([str(DRIVER_BIN), *cli_args], check=True)
    time.sleep(post_wait)
    quit_app()
    after = read_state()
    return {
        "id": trace_id,
        "note": note,
        "before": before,
        "actions": actions,
        "after": after,
    }


def append_trace(group: str, trace: dict[str, Any]) -> pathlib.Path:
    TRACES_DIR.mkdir(parents=True, exist_ok=True)
    path = TRACES_DIR / f"{group}.jsonl"
    # Replace existing trace with same id if re-recorded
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
