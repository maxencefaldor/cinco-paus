//! Zero-allocation, bit-for-bit faithful core simulation for *Cinco Paus* v1.10 (`1.91`).

pub mod effect;
pub mod rng;
pub mod types;
pub mod zone;

pub use effect::Effect;
pub use rng::MonkeyRng;
pub use types::{Animal, BOARD_SIZE, Dir, Door, Item, Pos, TILE_COUNT, WallKind};
pub use zone::Zone;
