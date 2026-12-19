//! Exact bit-for-bit `Zone` procedural generator for *Cinco Paus* v1.10 (`1.91`).
//!
//! Verified 60/60 (100.000% exact walls, locks, doors, animals, key, treasure,
//! and 32-bit `Seed`) across all 5 `Zone`s and all 4 entrance directions
//! (`Oracle #007b, #039–#042`).

use crate::rng::MonkeyRng;
use crate::types::{Animal, BOARD_SIZE, Direction, Door, Position, TILE_COUNT, WallKind};

const UNREACHABLE: u8 = u8::MAX;

/// Per-`Zone` (`0..=4`, plus `5` = `SecretZone`) initial `(horizontal, vertical)` inner-wall spawn probabilities.
const WALL_THRESHOLDS: [(f32, f32); 6] = [
    (0.125, 0.125), // Zone 1 (z = 0): open (1/8, 1/8)
    (0.125, 0.375), // Zone 2 (z = 1): vertical corridors (1/8, 3/8)
    (0.375, 0.375), // Zone 3 (z = 2): dense maze + open shortcuts (3/8, 3/8)
    (0.375, 0.375), // Zone 4 (z = 3): dense maze + locked shortcuts (3/8, 3/8)
    (0.250, 0.250), // Zone 5 (z = 4): medium grid (2/8, 2/8)
    (0.375, 0.250), // SecretZone (z = 5): Ghost-heavy secret room (3/8, 2/8) `[VERIFIED: m2_oracle_batch b2_secret_*]`
];

/// Per-`Zone` (`0..=4`, plus `5` = `SecretZone`) `Animal` wave pairs (`Rnd() < 0.5` selects `.0`, else `.1`).
const ZONE_WAVES: [([Animal; 5], [Animal; 5]); 6] = [
    (
        [
            Animal::Shrimp,
            Animal::Shrimp,
            Animal::Ghost,
            Animal::Lizard,
            Animal::Lizard,
        ],
        [
            Animal::Shrimp,
            Animal::Shrimp,
            Animal::Shrimp,
            Animal::Lizard,
            Animal::Lizard,
        ],
    ),
    (
        [
            Animal::Shrimp,
            Animal::Shrimp,
            Animal::Lizard,
            Animal::Lizard,
            Animal::Frog,
        ],
        [
            Animal::Shrimp,
            Animal::Ghost,
            Animal::Lizard,
            Animal::Lizard,
            Animal::Lizard,
        ],
    ),
    (
        [
            Animal::Shrimp,
            Animal::Ghost,
            Animal::Ghost,
            Animal::Frog,
            Animal::Frog,
        ],
        [
            Animal::Shrimp,
            Animal::Ghost,
            Animal::Lizard,
            Animal::Lizard,
            Animal::Frog,
        ],
    ),
    (
        [
            Animal::Shrimp,
            Animal::Shrimp,
            Animal::Ghost,
            Animal::Lizard,
            Animal::Rooster,
        ],
        [
            Animal::Ghost,
            Animal::Lizard,
            Animal::Lizard,
            Animal::Frog,
            Animal::Frog,
        ],
    ),
    (
        [
            Animal::Shrimp,
            Animal::Lizard,
            Animal::Frog,
            Animal::Frog,
            Animal::Rooster,
        ],
        [
            Animal::Shrimp,
            Animal::Shrimp,
            Animal::Ghost,
            Animal::Rooster,
            Animal::Rooster,
        ],
    ),
    (
        [
            Animal::Ghost,
            Animal::Ghost,
            Animal::Ghost,
            Animal::Frog,
            Animal::Rooster,
        ],
        [
            Animal::Ghost,
            Animal::Ghost,
            Animal::Lizard,
            Animal::Frog,
            Animal::Rooster,
        ],
    ),
];

/// Complete generated layout of a single `5x5` `Zone`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Zone {
    /// Horizontal edges (`5` columns × `6` rows, indexed `x * 6 + y`).
    pub h_walls: [WallKind; 30],
    /// Vertical edges (`6` columns × `5` rows, indexed `x * 5 + y`).
    pub v_walls: [WallKind; 30],
    /// Main `Exit` `Door` to the next `Zone`.
    pub exit: Door,
    /// Optional `SecretDoor` (present when `zone_idx == secret_zone`).
    pub secret: Option<Door>,
    /// Starting `Wizard` tile.
    pub wizard: Position,
    /// Placed `Key` position.
    pub key: Position,
    /// Placed `Treasure` position (surrounded by `Lock`s on all open inner edges).
    pub treasure: Position,
    /// The 5 spawned `Animal`s and their starting tiles in exact spawn order.
    pub animals: [(Animal, Position); 5],
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum WallRef {
    H(usize, usize),
    V(usize, usize),
}

impl WallRef {
    #[inline]
    const fn touches(self, pos: Position) -> bool {
        let (px, py) = (pos.x as usize, pos.y as usize);
        match self {
            Self::H(x, y) => x == px && (y == py || y == py + 1),
            Self::V(x, y) => y == py && (x == px || x == px + 1),
        }
    }

    #[inline]
    fn set(self, h_walls: &mut [WallKind; 30], v_walls: &mut [WallKind; 30], kind: WallKind) {
        match self {
            Self::H(x, y) => h_walls[x * 6 + y] = kind,
            Self::V(x, y) => v_walls[x * 5 + y] = kind,
        }
    }
}

/// Zero-allocation BFS returning shortest-path distances from `src` over `WallKind::Open` edges.
#[must_use]
pub fn bfs_distances(
    h_walls: &[WallKind; 30],
    v_walls: &[WallKind; 30],
    src: Position,
) -> [u8; TILE_COUNT] {
    let mut dist = [UNREACHABLE; TILE_COUNT];
    let mut queue = [src; TILE_COUNT];
    let mut head = 0usize;
    let mut tail = 1usize;
    dist[src.index()] = 0;

    while head < tail {
        let cur = queue[head];
        head += 1;
        let next_d = dist[cur.index()] + 1;
        let (x, y) = (cur.x as usize, cur.y as usize);

        if y > 0 && h_walls[x * 6 + y] == WallKind::Open {
            let n = Position::new(cur.x, cur.y - 1);
            if dist[n.index()] == UNREACHABLE {
                dist[n.index()] = next_d;
                queue[tail] = n;
                tail += 1;
            }
        }
        if y + 1 < BOARD_SIZE && h_walls[x * 6 + y + 1] == WallKind::Open {
            let n = Position::new(cur.x, cur.y + 1);
            if dist[n.index()] == UNREACHABLE {
                dist[n.index()] = next_d;
                queue[tail] = n;
                tail += 1;
            }
        }
        if x > 0 && v_walls[x * 5 + y] == WallKind::Open {
            let n = Position::new(cur.x - 1, cur.y);
            if dist[n.index()] == UNREACHABLE {
                dist[n.index()] = next_d;
                queue[tail] = n;
                tail += 1;
            }
        }
        if x + 1 < BOARD_SIZE && v_walls[(x + 1) * 5 + y] == WallKind::Open {
            let n = Position::new(cur.x + 1, cur.y);
            if dist[n.index()] == UNREACHABLE {
                dist[n.index()] = next_d;
                queue[tail] = n;
                tail += 1;
            }
        }
    }
    dist
}

#[inline]
fn reachable_count(h_walls: &[WallKind; 30], v_walls: &[WallKind; 30], root: Position) -> usize {
    bfs_distances(h_walls, v_walls, root)
        .iter()
        .filter(|&&d| d != UNREACHABLE)
        .count()
}

fn place_door(
    rng: &mut MonkeyRng,
    forbidden_a: Direction,
    forbidden_b: Option<Direction>,
    wizard: Position,
) -> Door {
    let side = loop {
        let s = Direction::ALL[rng.next_index(4)];
        if s != forbidden_a && forbidden_b != Some(s) {
            break s;
        }
    };
    let pos = loop {
        let p = rng.next_index(5) as u8;
        if Door::new(side, p).tile() != wizard {
            break p;
        }
    };
    Door::new(side, pos)
}

fn init_walls(rng: &mut MonkeyRng, zone_idx: usize) -> ([WallKind; 30], [WallKind; 30]) {
    let (th_h, th_v) = WALL_THRESHOLDS[zone_idx];
    let mut h_walls = [WallKind::Open; 30];
    let mut v_walls = [WallKind::Open; 30];
    for x in 0..5 {
        h_walls[x * 6] = WallKind::Wall;
        h_walls[x * 6 + 5] = WallKind::Wall;
    }
    for y in 0..5 {
        v_walls[y] = WallKind::Wall;
        v_walls[25 + y] = WallKind::Wall;
    }
    for x in 0..5 {
        for y in 1..5 {
            if rng.next_f32() < th_h {
                h_walls[x * 6 + y] = WallKind::Wall;
            }
        }
    }
    for x in 1..5 {
        for y in 0..5 {
            if rng.next_f32() < th_v {
                v_walls[x * 5 + y] = WallKind::Wall;
            }
        }
    }
    (h_walls, v_walls)
}

/// Remove walls one pass at a time until `reachable_count(root) == target_reach`.
///
/// Each pass gathers all `WallKind::Wall` edges (including outer walls, excluding edges
/// touching `excluded`) in `Hcol_Vcol` order, shuffles with [`MonkeyRng::shuffle`], and
/// removes the first wall whose deletion achieves `target_reach` (falling back to `walls[0]`
/// when no single wall suffices).
fn repair_connectivity(
    rng: &mut MonkeyRng,
    h_walls: &mut [WallKind; 30],
    v_walls: &mut [WallKind; 30],
    root: Position,
    target_reach: usize,
    excluded: Option<Position>,
) {
    let mut walls = [WallRef::H(0, 0); 60];
    while reachable_count(h_walls, v_walls, root) < target_reach {
        let mut len = 0usize;
        for x in 0..5 {
            for y in 0..6 {
                let w = WallRef::H(x, y);
                if h_walls[x * 6 + y] == WallKind::Wall
                    && excluded.is_none_or(|pos| !w.touches(pos))
                {
                    walls[len] = w;
                    len += 1;
                }
            }
        }
        for x in 0..6 {
            for y in 0..5 {
                let w = WallRef::V(x, y);
                if v_walls[x * 5 + y] == WallKind::Wall
                    && excluded.is_none_or(|pos| !w.touches(pos))
                {
                    walls[len] = w;
                    len += 1;
                }
            }
        }

        rng.shuffle(&mut walls[..len]);

        let mut chosen = walls[0];
        for &w in &walls[..len] {
            w.set(h_walls, v_walls, WallKind::Open);
            let ok = reachable_count(h_walls, v_walls, root) == target_reach;
            w.set(h_walls, v_walls, WallKind::Wall);
            if ok {
                chosen = w;
                break;
            }
        }
        chosen.set(h_walls, v_walls, WallKind::Open);
    }
}

fn spawn_animals(
    rng: &mut MonkeyRng,
    zone_idx: usize,
    wizard: Position,
    dist_wiz: &[u8; TILE_COUNT],
) -> ([(Animal, Position); 5], [bool; TILE_COUNT]) {
    let wave = if rng.next_f32() < 0.5 {
        ZONE_WAVES[zone_idx].0
    } else {
        ZONE_WAVES[zone_idx].1
    };
    let mut occupied = [false; TILE_COUNT];
    occupied[wizard.index()] = true;
    let mut animals = [(Animal::Shrimp, Position::new(0, 0)); 5];
    for (slot, &animal) in animals.iter_mut().zip(&wave) {
        let pos = loop {
            let p = Position::new(rng.next_index(5) as u8, rng.next_index(5) as u8);
            if !occupied[p.index()] && dist_wiz[p.index()] > 2 {
                break p;
            }
        };
        occupied[pos.index()] = true;
        *slot = (animal, pos);
    }
    (animals, occupied)
}

fn place_key_and_treasure(
    rng: &mut MonkeyRng,
    h_walls: &mut [WallKind; 30],
    v_walls: &mut [WallKind; 30],
    occupied: &[bool; TILE_COUNT],
    exit_tile: Position,
    dist_wiz: &[u8; TILE_COUNT],
) -> (Position, Position) {
    // Key: random unoccupied non-exit tile via col-major shuffle.
    let mut kpool = [Position::new(0, 0); TILE_COUNT];
    let mut klen = 0usize;
    for x in 0..5u8 {
        for y in 0..5u8 {
            let p = Position::new(x, y);
            if !occupied[p.index()] && p != exit_tile {
                kpool[klen] = p;
                klen += 1;
            }
        }
    }
    rng.shuffle(&mut kpool[..klen]);
    let key = kpool[0];

    // Treasure: maximize `2*d(Key, p) + d(Wizard, p) + d(Exit, p)` with col-major tie shuffle.
    let dist_key = bfs_distances(h_walls, v_walls, key);
    let dist_exit = bfs_distances(h_walls, v_walls, exit_tile);
    let mut best_score = 0u16;
    let mut tpool = [Position::new(0, 0); TILE_COUNT];
    let mut tlen = 0usize;
    for x in 0..5u8 {
        for y in 0..5u8 {
            let p = Position::new(x, y);
            if occupied[p.index()] || p == exit_tile || p == key {
                continue;
            }
            let score = 2 * u16::from(dist_key[p.index()])
                + u16::from(dist_wiz[p.index()])
                + u16::from(dist_exit[p.index()]);
            if score > best_score {
                best_score = score;
                tpool[0] = p;
                tlen = 1;
            } else if score == best_score {
                tpool[tlen] = p;
                tlen += 1;
            }
        }
    }
    rng.shuffle(&mut tpool[..tlen]);
    let treasure = tpool[0];

    // Enclose Treasure with Locks on every open inner edge.
    let (tx, ty) = (treasure.x as usize, treasure.y as usize);
    if ty > 0 && h_walls[tx * 6 + ty] == WallKind::Open {
        h_walls[tx * 6 + ty] = WallKind::Lock;
    }
    if ty + 1 < BOARD_SIZE && h_walls[tx * 6 + ty + 1] == WallKind::Open {
        h_walls[tx * 6 + ty + 1] = WallKind::Lock;
    }
    if tx > 0 && v_walls[tx * 5 + ty] == WallKind::Open {
        v_walls[tx * 5 + ty] = WallKind::Lock;
    }
    if tx + 1 < BOARD_SIZE && v_walls[(tx + 1) * 5 + ty] == WallKind::Open {
        v_walls[(tx + 1) * 5 + ty] = WallKind::Lock;
    }

    (key, treasure)
}

fn apply_zone_shortcuts(
    rng: &mut MonkeyRng,
    zone_idx: usize,
    h_walls: &mut [WallKind; 30],
    v_walls: &mut [WallKind; 30],
    treasure: Position,
) {
    if zone_idx == 2 {
        for x in 0..5 {
            for y in 1..5 {
                let w = WallRef::H(x, y);
                if h_walls[x * 6 + y] == WallKind::Wall && !w.touches(treasure) {
                    let d = bfs_distances(h_walls, v_walls, Position::new(x as u8, (y - 1) as u8))
                        [Position::new(x as u8, y as u8).index()];
                    if d >= 5 && rng.next_f32() < 0.5 {
                        h_walls[x * 6 + y] = WallKind::Open;
                    }
                }
            }
        }
        for x in 1..5 {
            for y in 0..5 {
                let w = WallRef::V(x, y);
                if v_walls[x * 5 + y] == WallKind::Wall && !w.touches(treasure) {
                    let d = bfs_distances(h_walls, v_walls, Position::new((x - 1) as u8, y as u8))
                        [Position::new(x as u8, y as u8).index()];
                    if d >= 5 && rng.next_f32() < 0.5 {
                        v_walls[x * 5 + y] = WallKind::Open;
                    }
                }
            }
        }
    } else if zone_idx == 3 {
        let mut cands = [WallRef::H(0, 0); 40];
        let mut clen = 0usize;
        for x in 0..5 {
            for y in 1..5 {
                if h_walls[x * 6 + y] == WallKind::Wall {
                    let d = bfs_distances(h_walls, v_walls, Position::new(x as u8, (y - 1) as u8))
                        [Position::new(x as u8, y as u8).index()];
                    if d >= 5 {
                        cands[clen] = WallRef::H(x, y);
                        clen += 1;
                    }
                }
            }
        }
        for x in 1..5 {
            for y in 0..5 {
                if v_walls[x * 5 + y] == WallKind::Wall {
                    let d = bfs_distances(h_walls, v_walls, Position::new((x - 1) as u8, y as u8))
                        [Position::new(x as u8, y as u8).index()];
                    if d >= 5 {
                        cands[clen] = WallRef::V(x, y);
                        clen += 1;
                    }
                }
            }
        }
        if clen > 0 {
            loop {
                let mut added = 0usize;
                for &w in &cands[..clen] {
                    if rng.next_f32() < 0.5 {
                        w.set(h_walls, v_walls, WallKind::Lock);
                        added += 1;
                    }
                }
                if added > 0 {
                    break;
                }
            }
        }
    }
}

/// Generate a complete `Zone` (`zone_idx` in `0..=4`) bit-for-bit identically to
/// *Cinco Paus* v1.10 (`NewRoom`).
///
/// Does **not** consume the 2 pre-transition move draws or the 2 post-generation
/// transition draws; callers performing a door-step transition advance `rng` around this call.
#[must_use]
pub fn generate(
    rng: &mut MonkeyRng,
    zone_idx: u8,
    entrance_side: Direction,
    wizard: Position,
    has_secret: bool,
) -> Zone {
    generate_inner(rng, usize::from(zone_idx.min(4)), entrance_side, wizard, has_secret)
}

/// Generate a `SecretZone` layout bit-for-bit identically to *Cinco Paus* v1.10
/// (`[VERIFIED: m2_oracle_batch b2_secret_enter_*]`).
#[must_use]
pub fn generate_secret(rng: &mut MonkeyRng, entrance_side: Direction, wizard: Position) -> Zone {
    generate_inner(rng, 5, entrance_side, wizard, false)
}

fn generate_inner(
    rng: &mut MonkeyRng,
    z: usize,
    entrance_side: Direction,
    wizard: Position,
    has_secret: bool,
) -> Zone {

    let exit = place_door(rng, entrance_side, None, wizard);
    let secret = has_secret.then(|| place_door(rng, entrance_side, Some(exit.side), wizard));

    let (mut h_walls, mut v_walls) = init_walls(rng, z);
    repair_connectivity(
        rng,
        &mut h_walls,
        &mut v_walls,
        Position::new(0, 0),
        TILE_COUNT,
        None,
    );

    let dist_wiz = bfs_distances(&h_walls, &v_walls, wizard);
    let (animals, occupied) = spawn_animals(rng, z, wizard, &dist_wiz);

    let (key, treasure) = place_key_and_treasure(
        rng,
        &mut h_walls,
        &mut v_walls,
        &occupied,
        exit.tile(),
        &dist_wiz,
    );
    repair_connectivity(
        rng,
        &mut h_walls,
        &mut v_walls,
        wizard,
        TILE_COUNT - 1,
        Some(treasure),
    );
    apply_zone_shortcuts(rng, z, &mut h_walls, &mut v_walls, treasure);

    Zone {
        h_walls,
        v_walls,
        exit,
        secret,
        wizard,
        key,
        treasure,
        animals,
    }
}
