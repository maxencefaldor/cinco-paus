//! Canonical domain primitives for *Cinco Paus* v1.10 (`1.91`).
//!
//! All names follow the strict one-name-per-concept glossary in `AGENTS.md`.

/// Board width and height (`5x5` tiles).
pub const BOARD_SIZE: usize = 5;

/// Total tiles on a `Zone` board (`25`).
pub const TILE_COUNT: usize = BOARD_SIZE * BOARD_SIZE;

/// Cardinal direction matching Cinco Paus's official `Door` side encoding.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[repr(u8)]
pub enum Dir {
    /// Left border (`x = -1`).
    West = 0,
    /// Top border (`y = -1`).
    North = 1,
    /// Right border (`x = 5`).
    East = 2,
    /// Bottom border (`y = 5`).
    South = 3,
}

impl Dir {
    /// All four cardinal directions in canonical order (`0..=3`).
    pub const ALL: [Self; 4] = [Self::West, Self::North, Self::East, Self::South];

    /// Convert a numeric side ID (`0..=3`) into a [`Dir`].
    #[must_use]
    #[inline]
    pub const fn from_u8(id: u8) -> Option<Self> {
        match id {
            0 => Some(Self::West),
            1 => Some(Self::North),
            2 => Some(Self::East),
            3 => Some(Self::South),
            _ => None,
        }
    }

    /// Return the opposite cardinal direction.
    #[must_use]
    #[inline]
    pub const fn opposite(self) -> Self {
        match self {
            Self::West => Self::East,
            Self::North => Self::South,
            Self::East => Self::West,
            Self::South => Self::North,
        }
    }

    /// Return the two cardinal directions perpendicular to `self`.
    #[must_use]
    #[inline]
    pub const fn perp(self) -> [Self; 2] {
        match self {
            Self::West | Self::East => [Self::North, Self::South],
            Self::North | Self::South => [Self::West, Self::East],
        }
    }

    /// Return the `(dx, dy)` step vector (`(0, 0)` is top-left).
    #[must_use]
    #[inline]
    pub const fn delta(self) -> (i8, i8) {
        match self {
            Self::West => (-1, 0),
            Self::North => (0, -1),
            Self::East => (1, 0),
            Self::South => (0, 1),
        }
    }
}

/// In-bounds tile coordinate on the `5x5` board (`(0, 0)` is top-left).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Pos {
    /// Column (`0..5`).
    pub x: u8,
    /// Row (`0..5`).
    pub y: u8,
}

impl Pos {
    /// Construct a board position.
    #[must_use]
    #[inline]
    pub const fn new(x: u8, y: u8) -> Self {
        debug_assert!((x as usize) < BOARD_SIZE && (y as usize) < BOARD_SIZE);
        Self { x, y }
    }

    /// Column-major flat tile index (`x * 5 + y`, `0..25`).
    #[must_use]
    #[inline]
    pub const fn index(self) -> usize {
        (self.x as usize) * BOARD_SIZE + (self.y as usize)
    }

    /// Step one tile in `dir`, returning `None` if off-board.
    #[must_use]
    #[inline]
    pub const fn step(self, dir: Dir) -> Option<Self> {
        let (dx, dy) = dir.delta();
        let nx = self.x as i8 + dx;
        let ny = self.y as i8 + dy;
        if nx >= 0 && nx < BOARD_SIZE as i8 && ny >= 0 && ny < BOARD_SIZE as i8 {
            Some(Self {
                x: nx as u8,
                y: ny as u8,
            })
        } else {
            None
        }
    }
}

/// Outer-border portal (`Exit` or `SecretDoor`) on one side of a `Zone`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Door {
    /// Outer wall side carrying this `Door`.
    pub side: Dir,
    /// Slot along that side (`0..5`).
    pub pos: u8,
}

impl Door {
    /// Construct a `Door` from its side and slot (`0..5`).
    #[must_use]
    #[inline]
    pub const fn new(side: Dir, pos: u8) -> Self {
        debug_assert!((pos as usize) < BOARD_SIZE);
        Self { side, pos }
    }

    /// Parse a `.monkeystate` border coordinate (`(-1, p)`, `(p, -1)`, `(5, p)`, `(p, 5)`).
    #[must_use]
    #[inline]
    pub const fn from_coord(x: i32, y: i32) -> Option<Self> {
        if x == -1 && y >= 0 && y < 5 {
            Some(Self::new(Dir::West, y as u8))
        } else if y == -1 && x >= 0 && x < 5 {
            Some(Self::new(Dir::North, x as u8))
        } else if x == 5 && y >= 0 && y < 5 {
            Some(Self::new(Dir::East, y as u8))
        } else if y == 5 && x >= 0 && x < 5 {
            Some(Self::new(Dir::South, x as u8))
        } else {
            None
        }
    }

    /// Return the in-bounds tile immediately adjacent to this `Door`.
    #[must_use]
    #[inline]
    pub const fn tile(self) -> Pos {
        match self.side {
            Dir::West => Pos::new(0, self.pos),
            Dir::North => Pos::new(self.pos, 0),
            Dir::East => Pos::new(4, self.pos),
            Dir::South => Pos::new(self.pos, 4),
        }
    }

    /// Return the `.monkeystate` outer-border coordinate `(x, y)`.
    #[must_use]
    #[inline]
    pub const fn coord(self) -> (i32, i32) {
        let p = self.pos as i32;
        match self.side {
            Dir::West => (-1, p),
            Dir::North => (p, -1),
            Dir::East => (5, p),
            Dir::South => (p, 5),
        }
    }
}

/// Edge barrier state between adjacent tiles (or along the outer border).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[repr(u8)]
pub enum WallKind {
    /// Passable open edge (`0`).
    Open = 0,
    /// Solid `Wall` (`1`).
    Wall = 1,
    /// Purple `Lock` (`2`, opened by a `Key`).
    Lock = 2,
}

impl WallKind {
    /// Convert a raw `.monkeystate` edge integer (`0..=2`).
    #[must_use]
    #[inline]
    pub const fn from_i32(raw: i32) -> Option<Self> {
        match raw {
            0 => Some(Self::Open),
            1 => Some(Self::Wall),
            2 => Some(Self::Lock),
            _ => None,
        }
    }
}

/// One of the 5 non-player `Animal` archetypes (`0..=4`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[repr(u8)]
pub enum Animal {
    /// `0` — *O Camarão* (`1` HP).
    Shrimp = 0,
    /// `1` — *A Fantasma* (`1` HP).
    Ghost = 1,
    /// `2` — *O Lagarto* (`2` HP).
    Lizard = 2,
    /// `3` — *O Sapo* (`3` HP).
    Frog = 3,
    /// `4` — *O Galo* (`4` HP).
    Rooster = 4,
}

impl Animal {
    /// Convert a numeric archetype ID (`0..=4`) into an [`Animal`].
    #[must_use]
    #[inline]
    pub const fn from_u8(id: u8) -> Option<Self> {
        match id {
            0 => Some(Self::Shrimp),
            1 => Some(Self::Ghost),
            2 => Some(Self::Lizard),
            3 => Some(Self::Frog),
            4 => Some(Self::Rooster),
            _ => None,
        }
    }

    /// Return base maximum `Health` for this `Animal`.
    #[must_use]
    #[inline]
    pub const fn max_hp(self) -> u8 {
        match self {
            Self::Shrimp | Self::Ghost => 1,
            Self::Lizard => 2,
            Self::Frog => 3,
            Self::Rooster => 4,
        }
    }
}

/// Floor pickup `Item` kind (`0..=4`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[repr(u8)]
pub enum Item {
    /// `0` — *A Chave* (Key).
    Key = 0,
    /// `1` — *A Gema* (Gem).
    Gem = 1,
    /// `2` — *A Poção* (Potion).
    Potion = 2,
    /// `3` — *O Livro* (Book).
    Book = 3,
    /// `4` — *O Cofre* (Chest).
    Chest = 4,
}

impl Item {
    /// Convert a numeric `Item` ID (`0..=4`).
    #[must_use]
    #[inline]
    pub const fn from_u8(id: u8) -> Option<Self> {
        match id {
            0 => Some(Self::Key),
            1 => Some(Self::Gem),
            2 => Some(Self::Potion),
            3 => Some(Self::Book),
            4 => Some(Self::Chest),
            _ => None,
        }
    }
}

/// One of the 10 run-spanning `Artifact`s (`0..=9`, reserved Milestone 2 hook).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[repr(u8)]
pub enum Artifact {
    /// `0` — *Mochila* (Backpack).
    Backpack = 0,
    /// `1` — *Corpo Forte* (Strong Body).
    StrongBody = 1,
    /// `2` — *Chave Mestra* (Master Key).
    MasterKey = 2,
    /// `3` — *Arúspice* (Haruspex).
    Haruspex = 3,
    /// `4` — *Reciclagem* (Recycling).
    Recycling = 4,
    /// `5` — *Balança* (Scales).
    Scales = 5,
    /// `6` — *Armadilha* (Trap).
    Trap = 6,
    /// `7` — *Ímã* (Magnet).
    Magnet = 7,
    /// `8` — *Varinha Pessoal* (Personal Wand).
    PersonalWand = 8,
    /// `9` — *Cogumelos* (Mushrooms).
    Mushrooms = 9,
}

impl Artifact {
    /// Convert a numeric `Artifact` ID (`0..=9`).
    #[must_use]
    #[inline]
    pub const fn from_u8(id: u8) -> Option<Self> {
        match id {
            0 => Some(Self::Backpack),
            1 => Some(Self::StrongBody),
            2 => Some(Self::MasterKey),
            3 => Some(Self::Haruspex),
            4 => Some(Self::Recycling),
            5 => Some(Self::Scales),
            6 => Some(Self::Trap),
            7 => Some(Self::Magnet),
            8 => Some(Self::PersonalWand),
            9 => Some(Self::Mushrooms),
            _ => None,
        }
    }
}

/// Canonical single-`Game` player `Action` (`24` discrete actions: `4` moves + `5 x 4` casts).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Action {
    /// Move the `Wizard` one tile (or melee-bump an adjacent `Animal` / step through `Door`).
    Move(Dir),
    /// Cast `Wand` `wand` (`0..=4`, or `5` with *Varinha Pessoal*) in direction `dir`.
    Cast { wand: u8, dir: Dir },
}

impl Action {
    /// Total discrete single-`Game` action space (`4` moves + `5 * 4` wand casts = `24`).
    pub const COUNT: usize = 24;

    /// Convert a flat action index (`0..24`) into an [`Action`].
    #[must_use]
    #[inline]
    pub const fn from_index(idx: usize) -> Option<Self> {
        if idx < 4 {
            match Dir::from_u8(idx as u8) {
                Some(dir) => Some(Self::Move(dir)),
                None => None,
            }
        } else if idx < Self::COUNT {
            let rem = idx - 4;
            let wand = (rem / 4) as u8;
            match Dir::from_u8((rem % 4) as u8) {
                Some(dir) => Some(Self::Cast { wand, dir }),
                None => None,
            }
        } else {
            None
        }
    }

    /// Convert an [`Action`] into its flat index (`0..24`, or `None` for 6th wand).
    #[must_use]
    #[inline]
    pub const fn to_index(self) -> Option<usize> {
        match self {
            Self::Move(dir) => Some(dir as usize),
            Self::Cast { wand, dir } if wand < 5 => Some(4 + (wand as usize) * 4 + (dir as usize)),
            Self::Cast { .. } => None,
        }
    }
}

/// Terminal outcome of a single 5-`Zone` `Game`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Outcome {
    Playing,
    Won,
    Lost,
}
