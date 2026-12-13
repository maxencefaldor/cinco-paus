//! Zero-allocation, bit-for-bit faithful core simulation for *Cinco Paus* v1.10 (`1.91`).

pub mod ai;
pub mod beam;
pub mod effect;
pub mod rng;
pub mod state;
pub mod step;
pub mod types;
pub mod zone;

pub use beam::{Beam, BeamModifiers};
pub use effect::Effect;
pub use rng::MonkeyRng;
pub use state::{
    Actor, ActorKind, ArtifactState, FloorItem, GameState, NoopTrace, Tile, Trace, TraceEvent,
    Wand, WandSlot,
};
pub use step::{legal_actions_mask, step};
pub use types::{
    Action, Animal, Artifact, BOARD_SIZE, Dir, Door, Item, Outcome, Pos, TILE_COUNT, WallKind,
};
pub use zone::Zone;
