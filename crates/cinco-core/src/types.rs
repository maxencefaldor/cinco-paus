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
pub enum Direction {
    /// Left border (`x = -1`).
    West = 0,
    /// Top border (`y = -1`).
    North = 1,
    /// Right border (`x = 5`).
    East = 2,
    /// Bottom border (`y = 5`).
    South = 3,
}

impl Direction {
    /// All four cardinal directions in canonical order (`0..=3`).
    pub const ALL: [Self; 4] = [Self::West, Self::North, Self::East, Self::South];

    /// Convert a numeric side ID (`0..=3`) into a [`Direction`].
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
    pub const fn perpendicular(self) -> [Self; 2] {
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
pub struct Position {
    /// Column (`0..5`).
    pub x: u8,
    /// Row (`0..5`).
    pub y: u8,
}

impl Position {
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

    /// Step one tile in `direction`, returning `None` if off-board.
    #[must_use]
    #[inline]
    pub const fn step(self, direction: Direction) -> Option<Self> {
        let (dx, dy) = direction.delta();
        let next_x = self.x as i8 + dx;
        let next_y = self.y as i8 + dy;
        if next_x >= 0 && next_x < BOARD_SIZE as i8 && next_y >= 0 && next_y < BOARD_SIZE as i8 {
            Some(Self {
                x: next_x as u8,
                y: next_y as u8,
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
    pub side: Direction,
    /// Slot along that side (`0..5`).
    pub position: u8,
}

impl Door {
    /// Construct a `Door` from its side and slot (`0..5`).
    #[must_use]
    #[inline]
    pub const fn new(side: Direction, position: u8) -> Self {
        debug_assert!((position as usize) < BOARD_SIZE);
        Self { side, position }
    }

    /// Parse a `.monkeystate` border coordinate (`(-1, p)`, `(p, -1)`, `(5, p)`, `(p, 5)`).
    #[must_use]
    #[inline]
    pub const fn from_border_coordinates(x: i32, y: i32) -> Option<Self> {
        if x == -1 && y >= 0 && y < 5 {
            Some(Self::new(Direction::West, y as u8))
        } else if y == -1 && x >= 0 && x < 5 {
            Some(Self::new(Direction::North, x as u8))
        } else if x == 5 && y >= 0 && y < 5 {
            Some(Self::new(Direction::East, y as u8))
        } else if y == 5 && x >= 0 && x < 5 {
            Some(Self::new(Direction::South, x as u8))
        } else {
            None
        }
    }

    /// Return the in-bounds tile immediately adjacent to this `Door`.
    #[must_use]
    #[inline]
    pub const fn tile(self) -> Position {
        match self.side {
            Direction::West => Position::new(0, self.position),
            Direction::North => Position::new(self.position, 0),
            Direction::East => Position::new(4, self.position),
            Direction::South => Position::new(self.position, 4),
        }
    }

    /// Return the `.monkeystate` outer-border coordinate `(x, y)`.
    #[must_use]
    #[inline]
    pub const fn border_coordinates(self) -> (i32, i32) {
        let p = self.position as i32;
        match self.side {
            Direction::West => (-1, p),
            Direction::North => (p, -1),
            Direction::East => (5, p),
            Direction::South => (p, 5),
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
    /// `0` — *O Camarão* (`1` Health).
    Shrimp = 0,
    /// `1` — *A Fantasma* (`1` Health).
    Ghost = 1,
    /// `2` — *O Lagarto* (`2` Health).
    Lizard = 2,
    /// `3` — *O Sapo* (`3` Health).
    Frog = 3,
    /// `4` — *O Galo* (`4` Health).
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
    pub const fn max_health(self) -> u8 {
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

/// One of the 10 run-spanning `Artifact`s (`0..=9`, verified verbatim in `spec/tables/artifacts.toml`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[repr(u8)]
pub enum Artifact {
    /// `0` — *Haruspex* (Identifies an effect).
    Haruspex = 0,
    /// `1` — *Mão Longa* (Long Hand — takes a treasure).
    LongHand = 1,
    /// `2` — *Lampião Recarga* (Recharge Lantern — recharges a wand).
    RechargeLantern = 2,
    /// `3` — *Esfera de Permutação* (Permutation Sphere — swaps an animal and the Wizard).
    PermutationSphere = 3,
    /// `4` — *Estátua de Sapo* (Frog Statue — a Frog is your friend).
    FrogStatue = 4,
    /// `5` — *Espantalho* (Scarecrow — creates a fake Wizard).
    Scarecrow = 5,
    /// `6` — *Cogumelos* (Mushrooms — hits a connected group of animals).
    Mushrooms = 6,
    /// `7` — *Casaco de Escape* (Escape Cloak — protects when two foes are nearby).
    EscapeCloak = 7,
    /// `8` — *Varinha Pessoal* (Personal Wand — an additional wand).
    PersonalWand = 8,
    /// `9` — *Bastão Lixo* (Trash Rod — reuses an artifact).
    TrashRod = 9,
}

impl Artifact {
    /// Total number of `Artifact`s in *Cinco Paus* v1.10.
    pub const COUNT: usize = 10;

    /// Convert a numeric `Artifact` ID (`0..=9`).
    #[must_use]
    #[inline]
    pub const fn from_u8(id: u8) -> Option<Self> {
        match id {
            0 => Some(Self::Haruspex),
            1 => Some(Self::LongHand),
            2 => Some(Self::RechargeLantern),
            3 => Some(Self::PermutationSphere),
            4 => Some(Self::FrogStatue),
            5 => Some(Self::Scarecrow),
            6 => Some(Self::Mushrooms),
            7 => Some(Self::EscapeCloak),
            8 => Some(Self::PersonalWand),
            9 => Some(Self::TrashRod),
            _ => None,
        }
    }
}

/// Canonical `Action` space:
/// - Single-`Game` indices `0..24` (`4` `Move`s + `5 x 4` `Cast`s, unchanged for Milestone 1).
/// - Milestone-2 `Artifact` & modal actions (`UseArtifact*`, `CastPersonalWand`, `ChooseModal`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Action {
    /// Move the `Wizard` one tile (or melee-bump an adjacent `Animal` / step through `Door`).
    Move(Direction),
    /// Cast `Wand` `wand` (`0..=4`, or `5` with *Varinha Pessoal*) in direction `direction`.
    Cast { wand: u8, direction: Direction },
    /// Target board tile `position` with the active front `Artifact`
    /// (`Haruspex`, `LongHand`, `PermutationSphere`, `FrogStatue`, `Scarecrow`, `Mushrooms`).
    UseArtifactTile(Position),
    /// Target `Wand` `0..5` with `RechargeLantern`.
    UseArtifactWand(u8),
    /// Target owned `Artifact` slot `0..5` with `TrashRod` (restore used) or `Trocar` (swap active).
    UseArtifactSlot(u8),
    /// Cast `PersonalWand` (`wands[5]`) in direction `direction`.
    CastPersonalWand(Direction),
    /// Select option `choice` (`0..=2`) in an open modal (`Escolha um artefato`, `Melhora um artefato`, `Escolha tesouro`).
    ChooseModal(u8),
}

impl Action {
    /// Total discrete single-`Game` action space (`4` moves + `5 * 4` wand casts = `24`).
    pub const COUNT: usize = 24;

    /// Convert a flat action index (`0..24`) into an [`Action`].
    #[must_use]
    #[inline]
    pub const fn from_index(index: usize) -> Option<Self> {
        if index < 4 {
            match Direction::from_u8(index as u8) {
                Some(direction) => Some(Self::Move(direction)),
                None => None,
            }
        } else if index < Self::COUNT {
            let remainder = index - 4;
            let wand = (remainder / 4) as u8;
            match Direction::from_u8((remainder % 4) as u8) {
                Some(direction) => Some(Self::Cast { wand, direction }),
                None => None,
            }
        } else {
            None
        }
    }

    /// Convert an [`Action`] into its flat single-`Game` index (`0..24`), if applicable.
    #[must_use]
    #[inline]
    pub const fn to_index(self) -> Option<usize> {
        match self {
            Self::Move(direction) => Some(direction as usize),
            Self::Cast { wand, direction } if wand < 5 => {
                Some(4 + (wand as usize) * 4 + (direction as usize))
            }
            Self::Cast { .. }
            | Self::UseArtifactTile(_)
            | Self::UseArtifactWand(_)
            | Self::UseArtifactSlot(_)
            | Self::CastPersonalWand(_)
            | Self::ChooseModal(_) => None,
        }
    }
}

/// Streak `Animal` upgrade type (`0..=9` = Wand upgrade, `10..=19` = Passive/Trait upgrade).
///
/// Encoded in `.monkeystate` Section 6 as `raw = kind * 5 + species` (`0..=99`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[repr(u8)]
pub enum AnimalUpgrade {
    WandAttack = 0,
    WandHeal = 1,
    WandToxic = 2,
    WandShrimp = 3,
    WandSleep = 4,
    WandForget = 5,
    WandRoot = 6,
    WandTeleport = 7,
    WandCollection = 8,
    WandDiscardArtifact = 9,
    GhostOnDeath = 10,
    PhaseWalls = 11,
    EatCorpses = 12,
    StopBeams = 13,
    WandPiercesWalls = 14,
    FirstStrikeDouble = 15,
    TeleportAfterAttack = 16,
    ExtraWandCharge = 17,
    Shy = 18,
    FollowNextZone = 19,
}

impl AnimalUpgrade {
    /// Total distinct `Streak` `Animal` upgrade types (`0..=19`).
    pub const COUNT: usize = 20;

    /// Decode a `.monkeystate` Section 6 integer (`0..=99`) into `(species, upgrade)`.
    #[must_use]
    #[inline]
    pub const fn decode(raw: u8) -> Option<(Animal, Self)> {
        if raw >= 100 {
            return None;
        }
        let Some(species) = Animal::from_u8(raw % 5) else {
            return None;
        };
        let Some(kind) = Self::from_u8(raw / 5) else {
            return None;
        };
        Some((species, kind))
    }

    /// Encode `(species, upgrade)` into its `.monkeystate` Section 6 integer (`0..=99`).
    #[must_use]
    #[inline]
    pub const fn encode(species: Animal, kind: Self) -> u8 {
        (kind as u8) * 5 + (species as u8)
    }

    /// Convert a raw upgrade type ID (`0..=19`).
    #[must_use]
    #[inline]
    pub const fn from_u8(id: u8) -> Option<Self> {
        match id {
            0 => Some(Self::WandAttack),
            1 => Some(Self::WandHeal),
            2 => Some(Self::WandToxic),
            3 => Some(Self::WandShrimp),
            4 => Some(Self::WandSleep),
            5 => Some(Self::WandForget),
            6 => Some(Self::WandRoot),
            7 => Some(Self::WandTeleport),
            8 => Some(Self::WandCollection),
            9 => Some(Self::WandDiscardArtifact),
            10 => Some(Self::GhostOnDeath),
            11 => Some(Self::PhaseWalls),
            12 => Some(Self::EatCorpses),
            13 => Some(Self::StopBeams),
            14 => Some(Self::WandPiercesWalls),
            15 => Some(Self::FirstStrikeDouble),
            16 => Some(Self::TeleportAfterAttack),
            17 => Some(Self::ExtraWandCharge),
            18 => Some(Self::Shy),
            19 => Some(Self::FollowNextZone),
            _ => None,
        }
    }

    /// True if this upgrade grants an `Animal` a castable `Wand` (`0..=9`).
    #[must_use]
    #[inline]
    pub const fn is_wand(self) -> bool {
        (self as u8) < 10
    }
}

/// Terminal outcome of a single 5-`Zone` `Game`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Outcome {
    Playing,
    Won,
    Lost,
}
