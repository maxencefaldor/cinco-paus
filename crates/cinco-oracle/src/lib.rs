//! Black-box oracle codec, PRNG, and existence-proof trace corpus for Cinco Paus v1.10 (`1.91`).

pub mod convert;
pub mod save;
pub mod trace;

pub use cinco_core::MonkeyRng;
pub use convert::save_to_game_state;
pub use save::{
    ActorSave, ArtifactSlot, GameSave, ItemSave, SaveError, SaveState, WandSave, WandSlot,
};
pub use trace::{Action, Direction, Trace, TraceError, load_traces};
