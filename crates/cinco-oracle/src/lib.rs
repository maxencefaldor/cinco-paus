//! Black-box oracle codec, PRNG, and existence-proof trace corpus for Cinco Paus v1.10 (`1.91`).

pub mod rng;
pub mod save;
pub mod trace;

pub use rng::MonkeyRng;
pub use save::{
    ActorSave, ArtifactSlot, GameSave, ItemSave, SaveError, SaveState, WandSave, WandSlot,
};
pub use trace::{Action, Dir, Trace, TraceError, load_traces};
