//! Zero-allocation, bit-for-bit faithful core simulation for *Cinco Paus* v1.10 (`1.91`).

pub mod ai;
pub mod artifact;
pub mod beam;
pub mod belief;
pub mod effect;
pub mod obs;
pub mod rng;
pub mod solver;
pub mod state;
pub mod step;
pub mod types;
pub mod zone;

pub use beam::{Beam, BeamModifiers};
pub use belief::WandBelief;
pub use effect::Effect;
pub use obs::{
    ACTION_COUNT, BOARD_CHANNELS, BOARD_FLAT, GLOBAL_DIM, ObsMode, WAND_SLOT_DIM, WANDS_FLAT,
    write_action_mask, write_obs,
};
pub use rng::MonkeyRng;
pub use solver::{
    MAX_LEGAL_ACTIONS, SolverConfig, SolverResult, choose_action, evaluate, legal_actions,
    sample_world,
};
pub use state::{
    Actor, ActorKind, ArtifactState, FloorItem, GameState, NoopTrace, OwnedArtifact, Tile, Trace,
    TraceEvent, Wand, WandSlot,
};
pub use step::{legal_actions_mask, step};
pub use types::{
    Action, Animal, AnimalUpgrade, Artifact, BOARD_SIZE, Dir, Door, Item, Outcome, Pos, TILE_COUNT,
    WallKind,
};
pub use zone::Zone;
