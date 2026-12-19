//! Zero-allocation, bit-for-bit faithful core simulation for *Cinco Paus* v1.10 (`1.91`).

pub mod ai;
pub mod artifact;
pub mod beam;
pub mod belief;
pub mod effect;
pub mod observation;
pub mod rng;
pub mod solver;
pub mod state;
pub mod step;
pub mod types;
pub mod zone;

pub use beam::{Beam, BeamModifiers};
pub use belief::WandBelief;
pub use effect::Effect;
pub use observation::{
    ACTION_COUNT, BOARD_CHANNELS, BOARD_FLAT_SIZE, GLOBAL_FEATURES, ObservationMode,
    WAND_SLOT_FEATURES, WANDS_FLAT_SIZE, write_action_mask, write_observation,
};
pub use rng::MonkeyRng;
pub use solver::{
    MAX_LEGAL_ACTIONS, SolverConfig, SolverResult, choose_action, evaluate, legal_actions,
    sample_world,
};
pub use state::{
    Actor, ActorKind, ArtifactState, DiscardTrace, FloorItem, GameState, OwnedArtifact, Tile,
    Trace, TraceEvent, Wand, WandSlot,
};
pub use step::{legal_actions_mask, step};
pub use types::{
    Action, Animal, AnimalUpgrade, Artifact, BOARD_SIZE, Direction, Door, Item, Outcome, Position,
    TILE_COUNT, WallKind,
};
pub use zone::Zone;
