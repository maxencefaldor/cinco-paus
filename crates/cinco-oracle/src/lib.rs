//! Black-box oracle utilities for Cinco Paus v1.10 (`1.91`).

pub mod rng;
pub mod save;

pub use rng::MonkeyRng;
pub use save::{
    ArtifactSlot, EntityRecord, ItemRecord, RunState, SaveError, SaveState, WandRecord, WandSlot,
};
