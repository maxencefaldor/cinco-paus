//! Pure, zero-allocation `Beam` geometry propagation for *Cinco Paus* v1.10 (`1.91`).
//!
//! Verified against `spec/traces/beam.jsonl` (Oracle #045, #048):
//! - Normal beams pass through `Animal`s and stop at any `Wall`, `Lock`, or outer border.
//! - Modifier priority at a blocked edge:
//!   1. `42` (*Reflexão* / Reflection): if **exactly one** perpendicular edge is open, turn 90° into it.
//!   2. `40` (*Penetração* / Penetration): if the blocked edge is an inner `Wall` or `Lock`, pierce straight through.
//!   3. `41` (*Envolver* / Wrap): if the blocked edge is the outer border, wrap to the opposite border tile.
//!   4. Otherwise, the beam terminates at the current tile.
//! - `43` (*Raio Curto* / Short Beam): stops at the first tile containing an `Animal`,
//!   and sets `used_short = true` **only** when the beam would have continued further (official v1.10 rule).

use crate::{BOARD_SIZE, Dir, Pos, TILE_COUNT, WallKind};

/// Wand-level `Beam` geometry modifiers (`Effect`s `40..=43` + Milestone-2 `StopBeams`).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
#[allow(clippy::struct_excessive_bools)]
pub struct BeamModifiers {
    /// `40` — *Penetração* (pierce inner `Wall`s and `Lock`s).
    pub penetration: bool,
    /// `41` — *Envolver* (wrap around outer board borders).
    pub wrap: bool,
    /// `42` — *Reflexão* (turn 90° at L-corners).
    pub reflection: bool,
    /// `43` — *Raio Curto* (terminate on first `Animal`).
    pub short_beam: bool,
    /// Milestone-2 Streak Trait `13` (*Os raios terminam aqui*): tiles where any beam terminates.
    pub stop_mask: u32,
}

/// Complete traced `Beam` path and modifier-usage flags (stack-allocated, `Copy`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[allow(clippy::struct_excessive_bools)]
pub struct Beam {
    /// Ordered tiles traversed by the beam (excludes the `Wizard`'s origin tile).
    tiles: [Pos; TILE_COUNT],
    /// Local travel direction upon entering each tile (`dirs[i]` corresponds to `tiles[i]`).
    dirs: [Dir; TILE_COUNT],
    /// Bit `i` is set iff the step leaving `tiles[i]` pierced an inner `Wall` or `Lock`.
    pierced_mask: u32,
    /// Number of valid entries in `tiles` (`0..=25`).
    len: u8,
    /// Direction of travel at termination.
    pub end_dir: Dir,
    /// Outer border side struck when the beam terminated, if any.
    pub end_outer: Option<Dir>,
    /// Bitmask of outer border sides touched along the beam (`1 << dir as u8`).
    pub touched_outer: u8,
    /// Whether `40` (*Penetração*) actually pierced an inner `Wall`/`Lock`.
    pub used_penetration: bool,
    /// Whether `41` (*Envolver*) actually wrapped across an outer border.
    pub used_wrap: bool,
    /// Whether `42` (*Reflexão*) actually turned at a corner.
    pub used_reflection: bool,
    /// Whether `43` (*Raio Curto*) actually shortened the beam (v1.10 reveal rule).
    pub used_short: bool,
}

impl Beam {
    /// Traversed tiles in exact propagation order.
    #[must_use]
    #[inline]
    pub fn tiles(&self) -> &[Pos] {
        &self.tiles[..self.len as usize]
    }

    /// Local travel direction at each traversed tile (parallel to [`Self::tiles`]).
    #[must_use]
    #[inline]
    pub fn dirs(&self) -> &[Dir] {
        &self.dirs[..self.len as usize]
    }

    /// True iff the step leaving `tiles[step_idx]` in `dirs[step_idx]` pierced an inner `Wall`/`Lock`.
    #[must_use]
    #[inline]
    pub const fn pierced_after(&self, step_idx: usize) -> bool {
        step_idx < (self.len as usize) && (self.pierced_mask & (1u32 << step_idx)) != 0
    }

    /// Last tile reached by the beam, if non-empty.
    #[must_use]
    #[inline]
    pub fn end_tile(&self) -> Option<Pos> {
        if self.len == 0 {
            None
        } else {
            Some(self.tiles[self.len as usize - 1])
        }
    }

    /// Whether the beam struck outer border `side` at termination.
    #[must_use]
    #[inline]
    pub const fn hit_outer(&self, side: Dir) -> bool {
        (self.touched_outer & (1 << (side as u8))) != 0
    }
}

/// Read the [`WallKind`] of the edge leaving `pos` in `dir`.
#[must_use]
#[inline]
pub const fn edge_wall(h_walls: &[WallKind; 30], v_walls: &[WallKind; 30], pos: Pos, dir: Dir) -> WallKind {
    let x = pos.x as usize;
    let y = pos.y as usize;
    match dir {
        Dir::West => v_walls[x * BOARD_SIZE + y],
        Dir::East => v_walls[(x + 1) * BOARD_SIZE + y],
        Dir::North => h_walls[x * (BOARD_SIZE + 1) + y],
        Dir::South => h_walls[x * (BOARD_SIZE + 1) + (y + 1)],
    }
}

/// Step one tile in `dir`, wrapping around the 5×5 board when crossing an outer edge.
#[must_use]
#[inline]
const fn wrap_step(pos: Pos, dir: Dir) -> Pos {
    match dir {
        Dir::West => Pos::new((pos.x + 4) % 5, pos.y),
        Dir::East => Pos::new((pos.x + 1) % 5, pos.y),
        Dir::North => Pos::new(pos.x, (pos.y + 4) % 5),
        Dir::South => Pos::new(pos.x, (pos.y + 1) % 5),
    }
}

#[derive(Clone, Copy)]
enum Advance {
    Step {
        next: Pos,
        dir: Dir,
        pen: bool,
        wrap: bool,
        refl: bool,
        bounced_outer: Option<Dir>,
    },
    Stop {
        outer: Option<Dir>,
    },
}

fn next_step(
    h_walls: &[WallKind; 30],
    v_walls: &[WallKind; 30],
    pos: Pos,
    dir: Dir,
    mods: BeamModifiers,
) -> Advance {
    let blocked = !matches!(edge_wall(h_walls, v_walls, pos, dir), WallKind::Open);
    let step_in = pos.step(dir);

    if !blocked
        && let Some(next) = step_in
    {
        return Advance::Step {
            next,
            dir,
            pen: false,
            wrap: false,
            refl: false,
            bounced_outer: None,
        };
    }

    // Priority 1: `42` Reflection — turn 90° if exactly one perpendicular edge is open.
    if mods.reflection {
        let [p0, p1] = dir.perp();
        let o0 = matches!(edge_wall(h_walls, v_walls, pos, p0), WallKind::Open) && pos.step(p0).is_some();
        let o1 = matches!(edge_wall(h_walls, v_walls, pos, p1), WallKind::Open) && pos.step(p1).is_some();
        if o0 ^ o1 {
            let turn = if o0 { p0 } else { p1 };
            if let Some(next) = pos.step(turn) {
                return Advance::Step {
                    next,
                    dir: turn,
                    pen: false,
                    wrap: false,
                    refl: true,
                    bounced_outer: step_in.is_none().then_some(dir),
                };
            }
        }
    }

    // Priority 2: `40` Penetration — pierce any inner Wall or Lock.
    if mods.penetration
        && let Some(next) = step_in
    {
        return Advance::Step {
            next,
            dir,
            pen: true,
            wrap: false,
            refl: false,
            bounced_outer: None,
        };
    }

    // Priority 3: `41` Wrap — continue from the opposite outer border.
    // Crossing an outer border via Wrap also counts as touching that outer wall
    // for Effects 16..=19 (`[VERIFIED: oracle #051b beam_o51_41_wrap_17]`).
    if mods.wrap && step_in.is_none() {
        return Advance::Step {
            next: wrap_step(pos, dir),
            dir,
            pen: false,
            wrap: true,
            refl: false,
            bounced_outer: Some(dir),
        };
    }

    Advance::Stop {
        outer: if step_in.is_none() { Some(dir) } else { None },
    }
}

/// Trace a `Beam` fired from `origin` in initial direction `initial_dir`.
///
/// `animal_mask` has bit `1 << pos.index()` set for every tile currently occupied
/// by a living `Animal`.
#[must_use]
pub fn trace(
    h_walls: &[WallKind; 30],
    v_walls: &[WallKind; 30],
    origin: Pos,
    initial_dir: Dir,
    mods: BeamModifiers,
    animal_mask: u32,
) -> Beam {
    let mut beam = Beam {
        tiles: [origin; TILE_COUNT],
        dirs: [initial_dir; TILE_COUNT],
        pierced_mask: 0,
        len: 0,
        end_dir: initial_dir,
        end_outer: None,
        touched_outer: 0,
        used_penetration: false,
        used_wrap: false,
        used_reflection: false,
        used_short: false,
    };

    // First tile must be open directly in front of the Wizard.
    if !matches!(edge_wall(h_walls, v_walls, origin, initial_dir), WallKind::Open) {
        return beam;
    }
    let Some(mut cur) = origin.step(initial_dir) else {
        return beam;
    };

    let mut dir = initial_dir;
    let mut visited: u32 = 1 << origin.index();

    loop {
        if (visited & (1 << cur.index())) != 0 || (beam.len as usize) >= TILE_COUNT {
            break;
        }
        let step_idx = beam.len as usize;
        visited |= 1 << cur.index();
        beam.tiles[step_idx] = cur;
        beam.dirs[step_idx] = dir;
        beam.len += 1;
        beam.end_dir = dir;

        // Milestone-2 Streak Trait `13` (*Os raios terminam aqui*): stops beam on this tile
        // without triggering `used_short` (`[VERIFIED: oracle #064]`).
        if (mods.stop_mask & (1 << cur.index())) != 0 {
            break;
        }

        let adv = next_step(h_walls, v_walls, cur, dir, mods);

        // `43` Short Beam stops on the first tile containing an Animal iff the beam would
        // otherwise have advanced onto a new unvisited tile (`[VERIFIED: v1.10, oracle #045]`).
        if mods.short_beam
            && (animal_mask & (1 << cur.index())) != 0
            && matches!(adv, Advance::Step { next, .. } if (visited & (1 << next.index())) == 0)
        {
            beam.used_short = true;
            break;
        }

        match adv {
            Advance::Step {
                next,
                dir: next_dir,
                pen,
                wrap,
                refl,
                bounced_outer,
            } => {
                if let Some(side) = bounced_outer {
                    beam.touched_outer |= 1 << (side as u8);
                }
                if (visited & (1 << next.index())) != 0 {
                    // Terminates right before re-entering Wizard / loop tile without
                    // advancing onto a new tile, so `41` Wrap is NOT revealed
                    // (`[VERIFIED: full_game_replay full_game_unsynced_run1_01_z1]`).
                    if refl {
                        beam.used_reflection = true;
                    }
                    break;
                }
                if pen {
                    beam.pierced_mask |= 1u32 << step_idx;
                }
                beam.used_penetration |= pen;
                beam.used_wrap |= wrap;
                beam.used_reflection |= refl;
                cur = next;
                dir = next_dir;
            }
            Advance::Stop { outer } => {
                beam.end_outer = outer;
                if let Some(side) = outer {
                    beam.touched_outer |= 1 << (side as u8);
                }
                break;
            }
        }
    }

    beam
}
