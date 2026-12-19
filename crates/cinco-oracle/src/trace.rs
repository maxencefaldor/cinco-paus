//! Canonical oracle existence-proof traces (`before + actions -> after`).
//!
//! Every recorded ground-truth run against official `CincoPaus.app` v1.10 (`1.91`)
//! lives as one JSONL line under `spec/traces/*.jsonl`.

use std::fs;
use std::path::Path;

use serde::{Deserialize, Serialize};
use thiserror::Error;

/// Cardinal direction on the 5×5 `Zone` grid.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Direction {
    North,
    South,
    East,
    West,
}

/// Canonical player `Action`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Action {
    /// Swipe the `Wizard` one tile (or melee-bump an adjacent `Animal` / exit `Door`).
    Move {
        #[serde(rename = "dir")]
        direction: Direction,
    },
    /// Fire `Wand` `wand` (`0..=4`, or `5` with *Varinha Pessoal*) in `direction`.
    Cast {
        wand: u8,
        #[serde(rename = "dir")]
        direction: Direction,
    },
    /// Target board tile `(x, y)` with the front active `Artifact`.
    UseArtifactTile { x: u8, y: u8 },
    /// Target `Wand` `0..5` with `RechargeLantern`.
    UseArtifactWand { wand: u8 },
    /// Target owned `Artifact` slot `0..5` with `TrashRod` or `Trocar`.
    UseArtifactSlot { slot: u8 },
    /// Cast `PersonalWand` (`wands[5]`) in `direction`.
    CastPersonalWand {
        #[serde(rename = "dir")]
        direction: Direction,
    },
    /// Select option `choice` (`0..=2`) in an open modal.
    ChooseModal { choice: u8 },
}

/// One reproducible ground-truth existence proof captured from `CincoPaus.app` v1.10 (`1.91`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Trace {
    pub id: String,
    pub note: String,
    pub before: String,
    pub actions: Vec<Action>,
    pub after: String,
}

/// Errors loading trace JSONL files.
#[derive(Debug, Error)]
pub enum TraceError {
    #[error("failed reading {path}: {source}")]
    Io {
        path: String,
        #[source]
        source: std::io::Error,
    },
    #[error("failed parsing {path} line {line}: {source}")]
    Json {
        path: String,
        line: usize,
        #[source]
        source: serde_json::Error,
    },
}

/// Load all [`Trace`] records from a JSONL file.
///
/// # Errors
/// Returns [`TraceError`] if the file cannot be read or any line is invalid JSON.
pub fn load_traces(path: &Path) -> Result<Vec<Trace>, TraceError> {
    let raw = fs::read_to_string(path).map_err(|source| TraceError::Io {
        path: path.display().to_string(),
        source,
    })?;
    let mut out = Vec::new();
    for (idx, line) in raw.lines().enumerate() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let trace: Trace = serde_json::from_str(trimmed).map_err(|source| TraceError::Json {
            path: path.display().to_string(),
            line: idx + 1,
            source,
        })?;
        out.push(trace);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;
    use crate::SaveState;

    #[test]
    fn all_recorded_traces_roundtrip_losslessly() {
        let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../spec/traces");
        if !dir.exists() {
            return;
        }
        let mut total = 0usize;
        for entry in fs::read_dir(&dir).expect("read spec/traces") {
            let path = entry.expect("dir entry").path();
            if path.extension().and_then(|s| s.to_str()) != Some("jsonl") {
                continue;
            }
            for trace in load_traces(&path).expect("load trace file") {
                let before = SaveState::decode(&trace.before)
                    .unwrap_or_else(|e| panic!("decode before {}: {e}", trace.id));
                assert_eq!(
                    before.encode(),
                    trace.before.trim(),
                    "lossless before {}",
                    trace.id
                );

                let after = SaveState::decode(&trace.after)
                    .unwrap_or_else(|e| panic!("decode after {}: {e}", trace.id));
                assert_eq!(
                    after.encode(),
                    trace.after.trim(),
                    "lossless after {}",
                    trace.id
                );
                total += 1;
            }
        }
        assert!(total > 0, "expected at least one recorded trace in spec/traces/");
    }
}
