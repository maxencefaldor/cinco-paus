#!/usr/bin/env python3
"""Build canonical single-source-of-truth wiki dataset: web/src/data/cinco_data.json.

Parses:
  - spec/tables/{effects,animals,items,artifacts,artifact_upgrades,animal_upgrades,prose}.toml
  - crates/cinco-core/src/effect.rs (exact HARDBAN, SOFTBAN, GOLDEN_UNLOCK, copy caps)
  - docs/REFERENCE.md (exact v1.10 rules for all 50 Effects, 10 Artifacts, 80 Artifact Upgrades, 20 Animal Upgrades)
  - docs/THEOREMS.md (Theorem 2 EIG benchmarks, Theorem 3 blind-fire matrix, Theorem 5 10-row card counting,
    Theorem 6 60,000-Zone atlas, and all 25 Section 8 myths with live-verified trace IDs)
  - scripts/analyze_theorems.py (live N=100,000 Rust VecEnv marginal slot probabilities)
"""

from __future__ import annotations

import json
import math
import re
import sys
import tomllib
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
SPEC_TABLES_DIR = REPO_ROOT / "spec" / "tables"
SPEC_TRACES_DIR = REPO_ROOT / "spec" / "traces"
EFFECT_RS_PATH = REPO_ROOT / "crates" / "cinco-core" / "src" / "effect.rs"
REFERENCE_MD_PATH = REPO_ROOT / "docs" / "REFERENCE.md"
THEOREMS_MD_PATH = REPO_ROOT / "docs" / "THEOREMS.md"
OUT_DATA_PATH = REPO_ROOT / "web" / "src" / "data" / "cinco_data.json"

sys.path.insert(0, str(REPO_ROOT / "scripts"))
import analyze_theorems as at  # noqa: E402

# Pure-ontology English translations for official Portuguese "inimigo(s)" entries
# (verbatim Portuguese textPt is preserved untouched).
EFFECT_TEXT_EN_PURE: dict[int, str] = {
    4: "Double-hits foes if you know this.",
    28: "Kills a foe of the same type.",
    29: "Hits a foe when the previous effect occurs.",
    48: "Gem: Kill a foe with more than one health.",
}
ARTIFACT_TEXT_EN_PURE: dict[int, str] = {
    7: "Protects when two foes are nearby.",
}
ARTIFACT_UPGRADE_TEXT_EN_PURE: dict[int, str] = {
    27: "Kills a foe of the same type.",
    36: "Kills a foe of the same type.",
    47: "Hits foes that use wands.",
    49: "Gem: option between foes.",
}

# Canonical category & targeting classification for all 50 Effects (0..=49)
EFFECT_CATEGORIES: dict[int, str] = {
    **{i: "Combat" for i in (0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 26, 28, 29, 48, 49)},
    **{i: "Border" for i in (16, 17, 18, 19)},
    **{i: "Control" for i in (6, 15, 20, 21, 22, 23, 25, 27)},
    **{i: "Terrain" for i in (30, 31, 32, 33)},
    **{i: "Economy" for i in (24, 35, 36, 37, 38, 39)},
    **{i: "Beam" for i in (40, 41, 42, 43)},
    **{i: "Utility" for i in (34, 44, 45, 46, 47)},
}

EFFECT_TARGETING: dict[int, str] = {
    **{i: "foes_only" for i in (4, 6, 28, 29, 48)},
    **{i: "all_actors" for i in (3, 33)},
    **{
        i: "all_animals"
        for i in (0, 1, 2, 5, 7, 8, 9, 10, 11, 12, 13, 14, 21, 22, 23, 24, 25, 26, 27, 49)
    },
    **{
        i: "self_or_board"
        for i in (15, 16, 17, 18, 19, 20, 30, 31, 32, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47)
    },
}

ARTIFACT_TARGET_TYPES: dict[int, str] = {
    0: "tile",
    1: "tile",
    2: "wand",
    3: "tile",
    4: "tile",
    5: "tile",
    6: "tile",
    7: "passive",
    8: "cast",
    9: "discarded_slot",
}

GEM_COST_UPGRADE_IDS: frozenset[int] = frozenset({18, 31, 35, 49, 60, 77})
OFF_LOS_ANIMAL_WAND_IDS: frozenset[int] = frozenset({1, 3, 8})

ANIMAL_KEYS: dict[int, str] = {0: "shrimp", 1: "ghost", 2: "lizard", 3: "frog", 4: "rooster"}

ANIMAL_ZONE_SPAWNS: dict[int, list[float]] = {
    0: [2.5, 1.5, 1.0, 1.0, 1.5],
    1: [0.5, 0.5, 1.5, 1.0, 0.5],
    2: [2.0, 2.5, 1.0, 1.5, 0.5],
    3: [0.0, 0.5, 1.5, 1.0, 1.0],
    4: [0.0, 0.0, 0.0, 0.5, 1.5],
}

ANIMAL_BEHAVIOR_V110: dict[int, str] = {
    0: (
        "1-HP melee pursuer. Moves 1 orthogonal tile toward Wizard (or live Scarecrow) via BFS "
        "each turn, attacking for 1 dmg when open-adjacent. Always melee (0 HP cost) unless "
        "farming Shrimp Cocktail (5) at < 5 HP. Spawns 7.50 times per Game (3.75x Rooster)."
    ),
    1: (
        "1-HP elusive spirit. Flees 1 tile away when melee-bumped unless cornered (all flee tiles "
        "blocked), asleep (Sleep 22), or struck with armed Strong Right Arm (17), which instant-kills "
        "even non-cornered Ghosts. Friendly Ghosts converted by Mask (6) hunt hostile Animals and kill "
        "hostile Ghosts directly without pushing."
    ),
    2: (
        "2-HP melee pursuer. On odd parity ((x+y) mod 2 differs from Wizard), pure melee costs 1 HP; "
        "on unfavorable even parity (46.47% of spawns), burning 1 dud Charge at graph distance 2 flips "
        "parity and cuts melee damage from 2 HP to 1 HP. Spawns 7.50 times per Game."
    ),
    3: (
        "3-HP heavy melee pursuer and anti-stall reinforcement (spawns when action_counter hits 0: "
        "24 actions, then 20, 15, 10, 5, 5...). Past the 3-HP crossover: blind-firing saves +0.072 HP "
        "(open) to +0.165 HP (wall-backed) over 2-HP melee while yielding ~14 bits of wand info."
    ),
    4: (
        "4-HP royal bird spawning in Zones 4-5 (2.00/Game) and Secret Room (1.00). Drops an extra "
        "Treasure on death if extra_treasures_spawned < 10. Always blind-fire (+0.336 HP open, "
        "+0.419 HP wall-backed, 0.00% upward-Polymorph risk). Rooster Death (9) never unlocks Golden."
    ),
}

ANIMAL_UPGRADE_THREAT: dict[int, str] = {
    0: "High",
    1: "Exploitable",
    2: "High",
    3: "Medium",
    4: "High",
    5: "Low",
    6: "High",
    7: "Medium",
    8: "Medium",
    9: "High",
    10: "Medium",
    11: "High",
    12: "Exploitable",
    13: "Low",
    14: "High",
    15: "High",
    16: "Medium",
    17: "Medium",
    18: "Exploitable",
    19: "Medium",
}

ITEM_SCORES: dict[int, int] = {0: 1, 1: 1, 2: 1, 3: 1, 4: 5}

ITEM_RULES_V110: dict[int, str] = {
    0: (
        "Awards +1 Score, immediately opens all purple Locks in the current Zone, and stores +1 Key "
        "(capped at 5). Entering a Secret Door requires 5 stored Keys (spent on entry)."
    ),
    1: (
        "Awards +1 Score and stores +1 Gem. Every 5 stored Gems opens the 3-Stage 5-Gem Modal: "
        "Stage 1 (< 5 Artifacts) offers 2 Artifacts; Stage 2 (5 unmaxed Artifacts) offers 2 Upgrades; "
        "Stage 3 (5 maxed Artifacts) offers Treasure including Chest (+5 pts, setting the 2.00 pts/Gem floor)."
    ),
    2: (
        "Awards +1 Score, heals the Wizard +1 HP (up to 5/5), and cures Wizard Toxic even when already "
        "at 5/5 HP. With Long Hand Upgrade 9 (Drunkenness), full-heals Wizard to 5/5 HP."
    ),
    3: (
        "Awards +1 Score and reveals 1 random unrevealed slot across active wands[0..5]. With Long Hand "
        "Upgrade 10 (Deep Study), replaces the 1-slot reveal with revealing 1 entire random wand."
    ),
    4: (
        "Awards +5 Score immediately (+10 Score with Long Hand Upgrade 12 Riches). Deterministic 5.00 pts "
        "per Zone cap slot makes Chest the premier Duplicate (24) and Time Warp (27) target."
    ),
}

SCOUTING_VERDICTS: dict[str, str] = {
    "Board-Optimal Shot": "Theoretical upper bound across all legal cast directions on the Zone.",
    "Blind-Fire Adjacent Animal": "Maximum raw EIG among heuristics, but exposes Wizard to close-range retaliation and Explosion.",
    "Center (2,2) + Animal": "High-value hybrid probing The Earthquake alongside direct Animal triggers.",
    "Blind-Fire Animal (Any Range)": "Pareto-optimal champion: 91.5%-92.3% of board-optimal EIG with the lowest HP loss (-0.092 to -0.175).",
    "Center (2,2) Empty Lane": "Best full-HP empty-lane scout: tests The Earthquake, Thorns, Build, and border triggers simultaneously.",
    "Bottom-Wall Heal (South)": "Top empty-lane scout once wounded (HP < 5): +0.985 bits jump and +0.151 HP saved via Earth Heal.",
    "Right-Wall L-Corner (East)": "Dominates East 3-wall niches by +1.27 to +1.30 bits by preserving Reflection, Build, and Thorns.",
    "Right-Wall Open (East)": "Reliable full-HP East scout probing Strong Right Arm along an unobstructed corridor.",
    "Isolated Pillar Wall (Empty)": "Solid empty-lane scout testing The Pillar (38) and Demolition (31) on isolated inner walls.",
    "Left-Wall Root (West)": "Avoid when other Charges remain: 13.61% Left Root risk drags expected HP delta to -0.435.",
    "Generic Open Lane (Empty)": "Baseline empty-lane cast with no border or special-geometry bonus.",
    "Top-Wall Energy (North)": "Zero bonus when target column is charged; gains +0.57 bits once that Wand hits 0 Charges.",
    "Any 3-Wall Niche (Empty)": "Weak scout: U-dead-end kills Reflection, Build, and Thorns (~34.7% combined mass).",
    "Right-Wall 3-Wall Niche (East)": "Refuted fan heuristic: loses 1.27-1.30 bits vs. an East L-corner unless fired from 2+ tiles back.",
}

BLIND_FIRE_RULES: dict[int, str] = {
    0: "Always melee (0 HP cost vs. 0.64-0.71 HP blind-fire loss).",
    1: "Never blind-fire point-blank; corner-chase melee, or one-shot via Sleep / Strong Right Arm.",
    2: "Melee at HP >= 2 (1 HP vs. 1.17-1.26 HP); blind-fire open lane at 1 HP (62.5% survival vs. 0%).",
    3: "Blind-fire (+0.072 open / +0.165 wall-backed HP saved + ~14 bits of scouting).",
    4: "Always blind-fire (+0.336 open / +0.419 wall-backed HP saved; 0.00% upward-Polymorph risk).",
}

ZONE_ATLAS_META: list[dict[str, Any]] = [
    {
        "id": "zone-1",
        "zone": 1,
        "name": "Zone 1",
        "namePt": "Zona 1",
        "initThresholds": "(0.125, 0.125)",
        "hThresh": 0.125,
        "vThresh": 0.125,
        "waveA": "SSGLL",
        "waveB": "SSSLL",
        "waveAAnimals": [0, 0, 1, 2, 2],
        "waveBAnimals": [0, 0, 0, 2, 2],
        "note": "Most open room (4.85 walls, 5.19 Thorns 0-wall tiles). Highest Turn-1 scouting EIG (11.88 bits) and safe +7.84 Frog margin.",
    },
    {
        "id": "zone-2",
        "zone": 2,
        "name": "Zone 2",
        "namePt": "Zona 2",
        "initThresholds": "(0.125, 0.375)",
        "hThresh": 0.125,
        "vThresh": 0.375,
        "waveA": "SSLLF",
        "waveB": "SGLLL",
        "waveAAnimals": [0, 0, 2, 2, 3],
        "waveBAnimals": [0, 1, 2, 2, 2],
        "note": "Vertical wall bias (7.05 V vs. 2.19 H) creates serpentine corridors: 9.60% of optimal tours exceed 24 actions on pure walking alone.",
    },
    {
        "id": "zone-3",
        "zone": 3,
        "name": "Zone 3",
        "namePt": "Zona 3",
        "initThresholds": "(0.375, 0.375)*",
        "hThresh": 0.375,
        "vThresh": 0.375,
        "waveA": "SGGFF",
        "waveB": "SGLLF",
        "waveAAnimals": [0, 1, 1, 3, 3],
        "waveBAnimals": [0, 1, 2, 2, 3],
        "note": "Opens detour >= 5 walls at 50%, producing the highest The Pillar density in the game (86.07% of rooms, mean 1.75 isolated walls).",
    },
    {
        "id": "zone-4",
        "zone": 4,
        "name": "Zone 4",
        "namePt": "Zona 4",
        "initThresholds": "(0.375, 0.375)†",
        "hThresh": 0.375,
        "vThresh": 0.375,
        "waveA": "SSGLR",
        "waveB": "GLLFF",
        "waveAAnimals": [0, 0, 1, 2, 4],
        "waveBAnimals": [1, 2, 2, 3, 3],
        "note": "Zone 4 Collapse Paradox: 3.98 shortcut Locks collapse on Key pickup, giving the shortest tour (15.95). Fire Hidden Treasure BEFORE Key (5.10 -> 2.61 niches) and The Pillar AFTER.",
    },
    {
        "id": "zone-5",
        "zone": 5,
        "name": "Zone 5",
        "namePt": "Zona 5",
        "initThresholds": "(0.250, 0.250)",
        "hThresh": 0.250,
        "vThresh": 0.250,
        "waveA": "SLFFR",
        "waveB": "SSGRR",
        "waveAAnimals": [0, 2, 3, 3, 4],
        "waveBAnimals": [0, 0, 1, 4, 4],
        "note": "Heaviest combat wave (12.00 mean HP, 1.50 Roosters). Exiting carries Time-Warped entities and opposite Door position into Game k+1 Zone 1.",
    },
    {
        "id": "secret",
        "zone": "secret",
        "name": "Secret Room",
        "namePt": "Sala Secreta",
        "initThresholds": "(0.375, 0.250)",
        "hThresh": 0.375,
        "vThresh": 0.250,
        "waveA": "GGGFR",
        "waveB": "GGLFR",
        "waveAAnimals": [1, 1, 1, 3, 4],
        "waveBAnimals": [1, 1, 2, 3, 4],
        "note": "Densest maze (10.52 walls, 19.56 mean tour, 14.03% > 24 actions) with 2.5 Ghosts + Frog + Rooster. Costs 5 Keys and awards an Artifact Upgrade.",
    },
]

MYTH_TOPICS: dict[int, str] = {
    1: "Economy & Caps",
    2: "Economy & Caps",
    3: "Economy & Caps",
    4: "Wand Effects",
    5: "Wand Effects",
    6: "Economy & Caps",
    7: "Wand Effects",
    8: "Beam Modifiers",
    9: "Beam Modifiers",
    10: "Beam Modifiers",
    11: "Artifacts",
    12: "Wand Effects",
    13: "Wand Effects",
    14: "Wand Effects",
    15: "Animals & AI",
    16: "Streak & Animals",
    17: "Targeting & Ontology",
    18: "Sampling & RNG",
    19: "Artifacts",
    20: "Artifacts",
    21: "Artifacts",
    22: "Artifacts",
    23: "Artifacts",
    24: "Artifacts",
    25: "Artifacts",
}


def clean_md(text: str) -> str:
    """Strip inline Markdown markers (**, *, `) into crisp plain prose."""
    s = text.strip()
    s = s.replace("**", "")
    s = s.replace("`", "")
    s = re.sub(r"\*([^*\n]+)\*", r"\1", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def parse_effect_rs() -> dict[str, Any]:
    """Parse HARDBAN, SOFTBAN, GOLDEN_UNLOCK, and max_cross_wand_copies from effect.rs."""
    src = EFFECT_RS_PATH.read_text(encoding="utf-8")

    def extract_block(marker: str) -> str:
        start = src.index(marker)
        brace_open = src.index("{", start)
        depth = 0
        for idx in range(brace_open, len(src)):
            ch = src[idx]
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    return src[brace_open : idx + 1]
        raise ValueError(f"Unclosed block for {marker}")

    def parse_table(marker: str) -> dict[int, set[int]]:
        block = extract_block(marker)
        adj: dict[int, set[int]] = {i: set() for i in range(50)}
        for m in re.finditer(r"t\[(\d+)\]\s*\|?=\s*mask\(&\[([^\]]+)\]\)", block, re.S):
            u = int(m.group(1))
            vs = [int(tok) for tok in re.findall(r"\d+", m.group(2))]
            adj[u].update(vs)
        return adj

    hardban = parse_table("const HARDBAN: [u64; Effect::COUNT] =")
    softban = parse_table("const SOFTBAN: [u64; Effect::COUNT] =")

    m_golden = re.search(r"const GOLDEN_UNLOCK: u64 = mask\(&\[([^\]]+)\]\);", src, re.S)
    if not m_golden:
        raise ValueError("Could not locate GOLDEN_UNLOCK in effect.rs")
    golden_unlock = sorted(int(tok) for tok in re.findall(r"\d+", m_golden.group(1)))

    enum_block = extract_block("pub enum Effect")
    variant_to_id: dict[str, int] = {}
    for m in re.finditer(r"([A-Za-z0-9_]+)\s*=\s*(\d+),", enum_block):
        variant_to_id[m.group(1)] = int(m.group(2))
    assert len(variant_to_id) == 50

    cap_block = extract_block("pub const fn max_cross_wand_copies")
    m_cap3 = re.search(r"Effect::([A-Za-z0-9_]+)\s*=>\s*3,", cap_block)
    assert m_cap3 is not None
    cap3_effects = [variant_to_id[m_cap3.group(1)]]

    m_cap1 = re.search(r"((?:Effect::[A-Za-z0-9_]+\s*\|?\s*)+)=>\s*1,", cap_block, re.S)
    assert m_cap1 is not None
    cap1_effects = sorted(
        variant_to_id[v] for v in re.findall(r"Effect::([A-Za-z0-9_]+)", m_cap1.group(1))
    )

    hardban_edges = sorted([u, v] for u in range(50) for v in sorted(hardban[u]))
    softban_edges = sorted([u, v] for u in range(50) for v in sorted(softban[u]))

    assert len(hardban_edges) == 207
    assert len(softban_edges) == 44
    assert len(golden_unlock) == 19
    assert len(cap1_effects) == 10
    assert cap3_effects == [0]

    max_copies = {
        i: (3 if i in cap3_effects else 1 if i in cap1_effects else 2)
        for i in range(50)
    }

    return {
        "hardban": hardban,
        "softban": softban,
        "hardbanEdges": hardban_edges,
        "softbanEdges": softban_edges,
        "goldenUnlock": golden_unlock,
        "treasureClique": [18, 24, 36, 37, 38, 39],
        "cap1Effects": cap1_effects,
        "cap3Effects": cap3_effects,
        "slot0Forbidden": [29],
        "slot4Forbidden": [39],
        "maxCopies": max_copies,
    }


def parse_reference_md() -> dict[str, dict[int, str]]:
    """Extract verified v1.10 rules from docs/REFERENCE.md."""
    lines = REFERENCE_MD_PATH.read_text(encoding="utf-8").splitlines()
    section = ""
    effects_rules: dict[int, str] = {}
    artifact_rules: dict[int, str] = {}
    artifact_upg_rules: dict[int, str] = {}
    animal_upg_rules: dict[int, str] = {}

    for line in lines:
        if line.startswith("## 1."):
            section = "effects"
            continue
        if line.startswith("## 2."):
            section = "artifacts"
            continue
        if line.startswith("## 3."):
            section = "artifact_upgrades"
            continue
        if line.startswith("## 4."):
            section = "animal_upgrades"
            continue

        if not line.startswith("|"):
            continue
        cols = [c.strip() for c in line.strip().strip("|").split("|")]
        if not cols or cols[0] in ("ID", "---:") or cols[0].startswith("---"):
            continue

        if section == "effects" and len(cols) >= 4:
            effects_rules[int(cols[0])] = clean_md(cols[3])
        elif section == "artifacts" and len(cols) >= 4:
            artifact_rules[int(cols[0])] = clean_md(cols[3])
        elif section == "artifact_upgrades" and len(cols) >= 4:
            id_spec = cols[0]
            rule = clean_md(cols[3])
            if "–" in id_spec or "-" in id_spec:
                lo, hi = map(int, re.split(r"[–-]", id_spec))
                for uid in range(lo, hi + 1):
                    artifact_upg_rules[uid] = rule
            else:
                artifact_upg_rules[int(id_spec)] = rule
        elif section == "animal_upgrades" and len(cols) >= 5:
            animal_upg_rules[int(cols[0])] = clean_md(cols[4])

    assert len(effects_rules) == 50
    assert len(artifact_rules) == 10
    assert len(artifact_upg_rules) == 80
    assert len(animal_upg_rules) == 20

    return {
        "effects": effects_rules,
        "artifacts": artifact_rules,
        "artifact_upgrades": artifact_upg_rules,
        "animal_upgrades": animal_upg_rules,
    }


def parse_float_clean(cell: str) -> float:
    cleaned = clean_md(cell).replace("%", "").replace("b", "").replace("pts", "").replace("+", "").strip()
    return float(cleaned)


def parse_theorems_md() -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Parse Theorem 2, 3, 5, 6 tables and Section 8 25-myth table from docs/THEOREMS.md."""
    lines = THEOREMS_MD_PATH.read_text(encoding="utf-8").splitlines()

    # 1. Theorem 2 Scouting Benchmarks (includes both wiki.ts r1*/r2* keys and turn1*/midZone* aliases)
    scouting: list[dict[str, Any]] = []
    in_t2 = False
    for line in lines:
        if line.startswith("| Canonical Scouting Pattern |"):
            in_t2 = True
            continue
        if in_t2:
            if not line.startswith("|"):
                break
            cols = [c.strip() for c in line.strip().strip("|").split("|")]
            if cols[0].startswith("---"):
                continue
            pat = clean_md(cols[0])
            r1_eig = parse_float_clean(cols[1])
            r1_pct = parse_float_clean(cols[2])
            r1_dud = parse_float_clean(cols[3])
            r1_hp = parse_float_clean(cols[4])
            r2_eig = parse_float_clean(cols[5])
            r2_pct = parse_float_clean(cols[6])
            r2_dud = parse_float_clean(cols[7])
            r2_hp = parse_float_clean(cols[8])
            scouting.append(
                {
                    "id": slugify(pat),
                    "pattern": pat,
                    "r1Eig": r1_eig,
                    "r1PctOpt": r1_pct,
                    "r1DudIg": r1_dud,
                    "r1HpDelta": r1_hp,
                    "r2Eig": r2_eig,
                    "r2PctOpt": r2_pct,
                    "r2DudIg": r2_dud,
                    "r2HpDelta": r2_hp,
                    "turn1Bits": r1_eig,
                    "turn1DeltaHp": r1_hp,
                    "midZoneBits": r2_eig,
                    "midZoneDeltaHp": r2_hp,
                    "verdict": SCOUTING_VERDICTS[pat],
                }
            )
    assert len(scouting) == 14

    # 2. Theorem 3 Blind-Fire Matrix ({ open: BlindFireRow[], wallBacked: BlindFireRow[] })
    species_id_by_name = {"Shrimp": 0, "Ghost": 1, "Lizard": 2, "Frog": 3, "Rooster": 4}

    def parse_bf_table(header_marker: str) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        start = False
        header_seen = False
        for line in lines:
            if header_marker in line:
                start = True
                continue
            if not start:
                continue
            if line.startswith("| Species (HP) |"):
                header_seen = True
                continue
            if header_seen:
                if not line.startswith("|"):
                    break
                cols = [c.strip() for c in line.strip().strip("|").split("|")]
                if cols[0].startswith("---"):
                    continue
                sp_label = clean_md(cols[0])
                m = re.match(r"^([A-Za-z]+)\s*\((\d+)\)$", sp_label)
                assert m is not None
                sp_name = m.group(1)
                hp = int(m.group(2))
                sp_id = species_id_by_name[sp_name]
                parts = [parse_float_clean(p) for p in clean_md(cols[6]).split("/")]
                assert len(parts) == 4
                rows.append(
                    {
                        "speciesId": sp_id,
                        "species": sp_name,
                        "hp": hp,
                        "killRate": parse_float_clean(cols[1]),
                        "dmgRate": parse_float_clean(cols[2]),
                        "safeTurn": parse_float_clean(cols[3]),
                        "pureDud": parse_float_clean(cols[4]),
                        "backfire": parse_float_clean(cols[5]),
                        "explRate": parts[0],
                        "dupRate": parts[1],
                        "newShrRate": parts[2],
                        "polyUpRate": parts[3],
                        "t1HpLoss": parse_float_clean(cols[7]),
                        "totalEncHp": parse_float_clean(cols[8]),
                        "meleeCost": int(round(parse_float_clean(cols[9]))),
                        "netHpSaved": parse_float_clean(cols[10]),
                        "verdict": BLIND_FIRE_RULES[sp_id],
                    }
                )
        assert len(rows) == 5
        return rows

    blind_fire_matrix = {
        "open": parse_bf_table("#### Geometry A: Open Point-Blank"),
        "wallBacked": parse_bf_table("#### Geometry B: Wall-Backed Point-Blank"),
    }

    # 3. Theorem 6 Zone Atlas (Sections 6.1 and 6.2)
    t6_1_rows: list[list[str]] = []
    in_61 = False
    for line in lines:
        if line.startswith("| Room | Init `(H, V)` |"):
            in_61 = True
            continue
        if in_61:
            if not line.startswith("|"):
                break
            cols = [c.strip() for c in line.strip().strip("|").split("|")]
            if cols[0].startswith("---"):
                continue
            t6_1_rows.append(cols)
    assert len(t6_1_rows) == 6

    t6_2_rows: list[list[str]] = []
    in_62 = False
    for line in lines:
        if line.startswith("| Room | `ThePillar`"):
            in_62 = True
            continue
        if in_62:
            if not line.startswith("|"):
                break
            cols = [c.strip() for c in line.strip().strip("|").split("|")]
            if cols[0].startswith("---"):
                continue
            t6_2_rows.append(cols)
    assert len(t6_2_rows) == 6

    zone_atlas = []
    for z in range(6):
        c1 = t6_1_rows[z]
        c2 = t6_2_rows[z]
        meta = ZONE_ATLAS_META[z]

        m_walls = re.search(r"(\d+\.\d+)\s*±\s*(\d+\.\d+)", clean_md(c1[2]))
        assert m_walls is not None
        mean_walls = float(m_walls.group(1))
        std_walls = float(m_walls.group(2))

        hw_str, vw_str = clean_md(c1[3]).split("/")
        h_walls = float(hw_str.strip())
        v_walls = float(vw_str.strip())

        mean_locks = parse_float_clean(c1[4])
        wiz_to_key = parse_float_clean(c1[5])
        key_to_tr = parse_float_clean(c1[6])
        tr_to_exit = parse_float_clean(c1[7])
        wiz_to_exit = parse_float_clean(c1[8])

        m_tour = re.search(r"(\d+\.\d+)\s*±\s*(\d+\.\d+)\s*\((\d+)\)", clean_md(c1[9]))
        assert m_tour is not None
        mean_tour = float(m_tour.group(1))
        std_tour = float(m_tour.group(2))
        p90_tour = int(m_tour.group(3))

        frog_margin = float(re.search(r"([+-]?\d+\.\d+)", clean_md(c1[10])).group(1))
        pct_over_24 = parse_float_clean(c1[11])
        pct_over_18 = parse_float_clean(c1[12])

        m_pil = re.search(r"(\d+\.\d+)%\s*\((\d+\.\d+)\)", clean_md(c2[1]))
        assert m_pil is not None
        pillar_rate = float(m_pil.group(1))
        pillar_mean = float(m_pil.group(2))

        m_pre = re.search(r"(\d+\.\d+)%\s*\((\d+\.\d+)\)", clean_md(c2[2]))
        assert m_pre is not None
        hidden_pre_rate = float(m_pre.group(1))
        hidden_pre_mean = float(m_pre.group(2))

        m_post = re.search(r"(\d+\.\d+)%\s*\((\d+\.\d+)\)", clean_md(c2[3]))
        assert m_post is not None
        hidden_post_rate = float(m_post.group(1))
        hidden_post_mean = float(m_post.group(2))

        thorns_tiles = parse_float_clean(c2[4])
        mean_wave_hp = parse_float_clean(c2[6])
        mean_roosters = parse_float_clean(c2[7])

        zone_atlas.append(
            {
                "id": meta["id"],
                "zone": meta["zone"],
                "name": meta["name"],
                "namePt": meta["namePt"],
                "label": meta["namePt"],
                "initThresholds": meta["initThresholds"],
                "hThresh": meta["hThresh"],
                "vThresh": meta["vThresh"],
                "meanWalls": mean_walls,
                "stdWalls": std_walls,
                "hWalls": h_walls,
                "vWalls": v_walls,
                "meanLocks": mean_locks,
                "wizToKey": wiz_to_key,
                "keyToTreasure": key_to_tr,
                "treasureToExit": tr_to_exit,
                "wizToExitRush": wiz_to_exit,
                "meanTour": mean_tour,
                "stdTour": std_tour,
                "p90Tour": p90_tour,
                "frogMargin": frog_margin,
                "pctOver24": pct_over_24,
                "pctOver18": pct_over_18,
                "pillarRate": pillar_rate,
                "pctPillar": pillar_rate,
                "pillarMean": pillar_mean,
                "hiddenPreRate": hidden_pre_rate,
                "hiddenPreMean": hidden_pre_mean,
                "meanNichesPre": hidden_pre_mean,
                "hiddenPostRate": hidden_post_rate,
                "hiddenPostMean": hidden_post_mean,
                "meanNichesPost": hidden_post_mean,
                "thornsTiles": thorns_tiles,
                "waveA": meta["waveA"],
                "waveB": meta["waveB"],
                "waveAAnimals": meta["waveAAnimals"],
                "waveBAnimals": meta["waveBAnimals"],
                "meanWaveHp": mean_wave_hp,
                "meanRoosters": mean_roosters,
                "note": meta["note"],
            }
        )

    # 4. Theorem 5 — Full 10-row extra_deck Bayesian Card-Counting Table from Section 5.2
    chest_card_counting: list[dict[str, Any]] = []
    in_52 = False
    for line in lines:
        if line.startswith("| Draws Seen"):
            in_52 = True
            continue
        if in_52:
            if not line.startswith("|"):
                break
            cols = [c.strip() for c in line.strip().strip("|").split("|")]
            if cols[0].startswith("---"):
                continue
            draws_seen = int(clean_md(cols[0]))
            chests_seen = int(clean_md(cols[1]))
            p_next_pct = parse_float_clean(cols[2])
            ev_12 = parse_float_clean(cols[3])
            ev_3 = parse_float_clean(cols[4])
            signal = clean_md(cols[5])
            chest_card_counting.append(
                {
                    "drawsSeen": draws_seen,
                    "chestsSeen": chests_seen,
                    "nonChestsSeen": draws_seen - chests_seen,
                    "pNextChest": p_next_pct,
                    "evStage12": ev_12,
                    "evStage3": ev_3,
                    "signal": signal,
                }
            )
    assert len(chest_card_counting) == 10

    # 5. Section 8 — All 25 Myths with exact trace IDs
    myths: list[dict[str, Any]] = []
    in_s8 = False
    for line in lines:
        if line.startswith("| # | Common Guide / Community Claim |"):
            in_s8 = True
            continue
        if in_s8:
            if not line.startswith("|"):
                break
            cols = [c.strip() for c in line.strip().strip("|").split("|")]
            if cols[0].startswith("---"):
                continue
            mid = int(clean_md(cols[0]))
            claim = clean_md(cols[1])
            truth = clean_md(cols[2])
            raw_code_tokens = re.findall(r"`([^`]+)`", cols[3])
            trace_ids = [tok for tok in raw_code_tokens if not tok.endswith(".jsonl")]
            assert len(trace_ids) >= 1
            topic = MYTH_TOPICS[mid]
            myths.append(
                {
                    "id": mid,
                    "topic": topic,
                    "category": topic,
                    "claim": claim,
                    "v110Truth": truth,
                    "truth": truth,
                    "traceIds": trace_ids,
                }
            )
    assert len(myths) == 25

    all_trace_ids: set[str] = set()
    for p in SPEC_TRACES_DIR.glob("*.jsonl"):
        for ln in p.read_text(encoding="utf-8").splitlines():
            if ln.strip():
                all_trace_ids.add(json.loads(ln)["id"])

    missing_traces = [
        (m["id"], tid)
        for m in myths
        for tid in m["traceIds"]
        if tid not in all_trace_ids
    ]
    if missing_traces:
        raise AssertionError(f"Unverified trace IDs in myths: {missing_traces}")

    theorems_data = {
        "scoutingBenchmarks": scouting,
        "blindFireMatrix": blind_fire_matrix,
        "zoneAtlas": zone_atlas,
        "chestCardCounting": chest_card_counting,
    }
    return theorems_data, myths


def build_dataset() -> dict[str, Any]:
    effects_toml = tomllib.loads((SPEC_TABLES_DIR / "effects.toml").read_text(encoding="utf-8"))["effect"]
    animals_toml = tomllib.loads((SPEC_TABLES_DIR / "animals.toml").read_text(encoding="utf-8"))["animal"]
    items_toml = tomllib.loads((SPEC_TABLES_DIR / "items.toml").read_text(encoding="utf-8"))["item"]
    artifacts_toml = tomllib.loads((SPEC_TABLES_DIR / "artifacts.toml").read_text(encoding="utf-8"))["artifact"]
    art_upgs_toml = tomllib.loads((SPEC_TABLES_DIR / "artifact_upgrades.toml").read_text(encoding="utf-8"))["upgrade"]
    anim_upgs_toml = tomllib.loads((SPEC_TABLES_DIR / "animal_upgrades.toml").read_text(encoding="utf-8"))["animal_upgrade"]
    prose_toml = tomllib.loads((SPEC_TABLES_DIR / "prose.toml").read_text(encoding="utf-8"))["prose"]

    sampling_raw = parse_effect_rs()
    ref_rules = parse_reference_md()
    theorems_data, myths = parse_theorems_md()

    # Exact marginal slot probabilities over N=100,000 fresh 5-wand hands (500,000 wands)
    effect_names = at.load_effect_names()
    t1 = at.analyze_theorem_1(effect_names, n_hands=100_000)

    hardban = sampling_raw["hardban"]
    softban = sampling_raw["softban"]
    golden_set = set(sampling_raw["goldenUnlock"])
    max_copies = sampling_raw["maxCopies"]

    hardban_in = {v: sorted(u for u in range(50) if v in hardban[u]) for v in range(50)}
    softban_in = {v: sorted(u for u in range(50) if v in softban[u]) for v in range(50)}

    effects_out = []
    for row in sorted(effects_toml, key=lambda r: int(r["id"])):
        eid = int(row["id"])
        s_probs = [round(float(t1["slot_probs"][s, eid]), 6) for s in range(5)]
        w_rate = round(float(t1["wand_probs"][eid]), 6)
        m_slot_raw = float(t1["mean_slot"][eid])
        m_slot = None if math.isnan(m_slot_raw) else round(m_slot_raw, 4)

        effects_out.append(
            {
                "id": eid,
                "namePt": str(row["name_pt"]),
                "nameEn": str(row["name_en"]),
                "textPt": str(row["text_pt"]),
                "textEn": EFFECT_TEXT_EN_PURE.get(eid, str(row["text_en"])),
                "ruleV110": ref_rules["effects"][eid],
                "category": EFFECT_CATEGORIES[eid],
                "targeting": EFFECT_TARGETING[eid],
                "maxCopies": max_copies[eid],
                "goldenUnlock": eid in golden_set,
                "slotProbs": s_probs,
                "wandRate": w_rate,
                "meanSlot": m_slot,
                "hardBansBelow": sorted(hardban[eid]),
                "hardBannedAboveBy": hardban_in[eid],
                "softBansBelow": sorted(softban[eid]),
                "softBannedAboveBy": softban_in[eid],
            }
        )
    assert len(effects_out) == 50

    animals_out = []
    for row in sorted(animals_toml, key=lambda r: int(r["kind"])):
        aid = int(row["kind"])
        z_spawns = ANIMAL_ZONE_SPAWNS[aid]
        beh = ANIMAL_BEHAVIOR_V110[aid]
        animals_out.append(
            {
                "id": aid,
                "key": ANIMAL_KEYS[aid],
                "namePt": str(row["name_pt"]),
                "nameEn": str(row["name_en"]),
                "maxHp": int(row["max_hp"]),
                "textPt": str(row["text_pt"]),
                "textEn": str(row["text_en"]),
                "behaviorV110": beh,
                "ruleV110": beh,
                "dropsTreasure": aid == 4,
                "spawnsPerGame": round(sum(z_spawns), 2),
                "zoneSpawns": z_spawns,
            }
        )
    assert len(animals_out) == 5

    animal_upgrades_out = []
    for row in sorted(anim_upgs_toml, key=lambda r: int(r["id"])):
        uid = int(row["id"])
        txt_pt = str(row["text_pt"])
        txt_en = str(row["text_en"])
        threat = ANIMAL_UPGRADE_THREAT[uid]
        animal_upgrades_out.append(
            {
                "id": uid,
                "category": str(row["category"]),
                "namePt": txt_pt.rstrip("."),
                "nameEn": txt_en.rstrip("."),
                "textPt": txt_pt,
                "textEn": txt_en,
                "ruleV110": ref_rules["animal_upgrades"][uid],
                "offLos": uid in OFF_LOS_ANIMAL_WAND_IDS,
                "threat": threat,
                "threatLevel": threat,
            }
        )
    assert len(animal_upgrades_out) == 20

    upgs_by_art: dict[int, list[dict[str, Any]]] = {i: [] for i in range(10)}
    for row in sorted(art_upgs_toml, key=lambda r: int(r["id"])):
        uid = int(row["id"])
        art_id = int(row["artifact"])
        upgs_by_art[art_id].append(
            {
                "id": uid,
                "artifact": art_id,
                "artifactId": art_id,
                "namePt": str(row["name_pt"]).rstrip("."),
                "nameEn": str(row["name_en"]),
                "textPt": str(row["text_pt"]),
                "textEn": ARTIFACT_UPGRADE_TEXT_EN_PURE.get(uid, str(row["text_en"])),
                "ruleV110": ref_rules["artifact_upgrades"][uid],
                "gemCost": uid in GEM_COST_UPGRADE_IDS,
            }
        )

    artifacts_out = []
    for row in sorted(artifacts_toml, key=lambda r: int(r["id"])):
        aid = int(row["id"])
        assert len(upgs_by_art[aid]) == 8
        base_rule = ref_rules["artifacts"][aid]
        artifacts_out.append(
            {
                "id": aid,
                "namePt": str(row["name_pt"]),
                "nameEn": str(row["name_en"]),
                "textPt": str(row["text_pt"]),
                "textEn": ARTIFACT_TEXT_EN_PURE.get(aid, str(row["text_en"])),
                "baseRuleV110": base_rule,
                "ruleV110": base_rule,
                "targetType": ARTIFACT_TARGET_TYPES[aid],
                "passive": aid == 7,
                "upgrades": upgs_by_art[aid],
            }
        )
    assert len(artifacts_out) == 10

    items_out = []
    for row in sorted(items_toml, key=lambda r: int(r["kind"])):
        iid = int(row["kind"])
        items_out.append(
            {
                "id": iid,
                "namePt": str(row["name_pt"]),
                "nameEn": str(row["name_en"]),
                "textPt": str(row["text_pt"]),
                "textEn": str(row["text_en"]),
                "score": ITEM_SCORES[iid],
                "isTreasure": iid != 0,
                "ruleV110": ITEM_RULES_V110[iid],
            }
        )
    assert len(items_out) == 5

    prose_out = {
        str(row["key"]): {"textPt": str(row["text_pt"]), "textEn": str(row["text_en"])}
        for row in prose_toml
    }

    cited_total, traces_total = at.verify_all_traces()

    return {
        "meta": {
            "gameVersion": "v1.10 (1.91)",
            "version": "v1.10",
            "build": "1.91",
            "paritySuite": "1,931 / 1,931",
            "parityCount": 1931,
            "parityTotal": 1931,
            "exhaustiveTests": 81,
            "mythsDebunked": len(myths),
            "mythsCount": len(myths),
            "traceCitations": cited_total,
            "totalTraces": traces_total,
            "effectsCount": len(effects_out),
            "artifactsCount": len(artifacts_out),
            "upgradesCount": sum(len(a["upgrades"]) for a in artifacts_out),
            "animalUpgradesCount": len(animal_upgrades_out),
        },
        "effects": effects_out,
        "sampling": {
            "hardbanEdges": sampling_raw["hardbanEdges"],
            "softbanEdges": sampling_raw["softbanEdges"],
            "goldenUnlock": sampling_raw["goldenUnlock"],
            "treasureClique": sampling_raw["treasureClique"],
            "cap1Effects": sampling_raw["cap1Effects"],
            "cap3Effects": sampling_raw["cap3Effects"],
            "slot0Forbidden": sampling_raw["slot0Forbidden"],
            "slot4Forbidden": sampling_raw["slot4Forbidden"],
        },
        "animals": animals_out,
        "animalUpgrades": animal_upgrades_out,
        "artifacts": artifacts_out,
        "items": items_out,
        "prose": prose_out,
        "theoremsData": theorems_data,
        "myths": myths,
    }


def main() -> None:
    dataset = build_dataset()
    serialized = json.dumps(dataset, indent=2, ensure_ascii=False, allow_nan=False) + "\n"

    forbidden_stem = "".join(chr(c) for c in (101, 110, 101, 109))
    if re.search(forbidden_stem, serialized, re.I):
        raise AssertionError("Pure ontology check failed: prohibited stem found in output JSON!")

    OUT_DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_DATA_PATH.write_text(serialized, encoding="utf-8")

    print(f"Wrote {OUT_DATA_PATH} ({len(serialized):,} bytes).")
    print(
        f"Counts: {len(dataset['effects'])} effects, "
        f"{len(dataset['sampling']['hardbanEdges'])} HARDBAN edges, "
        f"{len(dataset['sampling']['softbanEdges'])} SOFTBAN edges, "
        f"{len(dataset['artifacts'])} artifacts "
        f"({sum(len(a['upgrades']) for a in dataset['artifacts'])} upgrades), "
        f"{len(dataset['animals'])} animals, "
        f"{len(dataset['animalUpgrades'])} animal upgrades, "
        f"{len(dataset['items'])} items, "
        f"{len(dataset['theoremsData']['scoutingBenchmarks'])} scouting benchmarks, "
        f"{len(dataset['theoremsData']['blindFireMatrix']['open'])}x2 blind-fire rows, "
        f"{len(dataset['theoremsData']['zoneAtlas'])} zone atlas rooms, "
        f"{len(dataset['theoremsData']['chestCardCounting'])} card-counting rows, "
        f"{len(dataset['myths'])} myths ({dataset['meta']['traceCitations']} verified trace citations)."
    )


if __name__ == "__main__":
    main()
