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

use crate::{BOARD_SIZE, Direction, Position, TILE_COUNT, WallKind};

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

/// Maximum number of tile entries in a traced `Beam` (every tile can be entered
/// at most once per cardinal direction; `origin` blocks all 4 directions).
pub const MAX_BEAM_LENGTH: usize = TILE_COUNT * 4;

/// Per-step modifier/edge event bits recorded in [`Beam::step_mods`].
pub const STEP_PENETRATION: u8 = 1 << 0;
/// `41` (*Envolver*) wrapped across an outer border leaving this step.
pub const STEP_WRAP: u8 = 1 << 1;
/// `42` (*Reflexão*) turned 90° off a blocking edge leaving this step.
pub const STEP_REFLECTION: u8 = 1 << 2;
/// `43` (*Raio Curto*) terminated the beam early on an `Animal` at this step.
pub const STEP_SHORT: u8 = 1 << 3;
/// Beam terminated against a blocking edge (inner `Wall`/`Lock` or outer border) at this step.
pub const STEP_STOPPED: u8 = 1 << 4;

/// Complete traced `Beam` path and modifier-usage flags (stack-allocated, `Copy`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[allow(clippy::struct_excessive_bools)]
pub struct Beam {
    /// Ordered tiles traversed by the beam (excludes the `Wizard`'s origin tile).
    tiles: [Position; MAX_BEAM_LENGTH],
    /// Local travel direction upon entering each tile (`dirs[i]` corresponds to `tiles[i]`).
    dirs: [Direction; MAX_BEAM_LENGTH],
    /// Per-step edge/modifier bitmask (`STEP_*` constants) for the exit of `tiles[i]`.
    step_mods: [u8; MAX_BEAM_LENGTH],
    /// Outer border side struck leaving `tiles[i]` (via `Reflection`, `Wrap`, or `Stop`), if any.
    step_outer: [Option<Direction>; MAX_BEAM_LENGTH],
    /// Number of valid entries in `tiles` (`0..=MAX_BEAM_LENGTH`).
    len: u8,
    /// Direction of travel at termination.
    pub end_dir: Direction,
    /// Last outer border `(tile, side)` struck along the beam (including `Reflection`/`Wrap`
    /// contacts and termination, for `Effect::TheExit`, `[VERIFIED: live g001_202741_t000]`).
    pub last_outer: Option<(Position, Direction)>,
    /// Column `x` (`0..5`) where the beam struck the North outer wall (for `Effect::Energy`).
    pub north_hit_col: Option<u8>,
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
    pub fn tiles(&self) -> &[Position] {
        &self.tiles[..self.len as usize]
    }

    /// Local travel direction at each traversed tile (parallel to [`Self::tiles`]).
    #[must_use]
    #[inline]
    pub fn dirs(&self) -> &[Direction] {
        &self.dirs[..self.len as usize]
    }

    /// Per-step exit event bitmask (`STEP_*` constants) at `step_idx`.
    #[must_use]
    #[inline]
    pub const fn step_mods(&self, step_idx: usize) -> u8 {
        if step_idx < (self.len as usize) {
            self.step_mods[step_idx]
        } else {
            0
        }
    }

    /// Outer border side struck when leaving `tiles[step_idx]`, if any
    /// (`[VERIFIED: rt_cast_04, rt_cast_24, rt_cast_25]`).
    #[must_use]
    #[inline]
    pub const fn step_outer(&self, step_idx: usize) -> Option<Direction> {
        if step_idx < (self.len as usize) {
            self.step_outer[step_idx]
        } else {
            None
        }
    }

    /// True iff the beam struck a blocking edge `(tiles[step_idx], dirs[step_idx])`
    /// (stopped, pierced via `Penetration`, wrapped via `Wrap`, or bounced via `Reflection`).
    #[must_use]
    #[inline]
    pub const fn hit_edge_at(&self, step_idx: usize) -> bool {
        (self.step_mods(step_idx) & (STEP_PENETRATION | STEP_WRAP | STEP_REFLECTION | STEP_STOPPED))
            != 0
    }

    /// True iff the step leaving `tiles[step_idx]` in `dirs[step_idx]` pierced an inner `Wall`/`Lock`.
    #[must_use]
    #[inline]
    pub const fn pierced_after(&self, step_idx: usize) -> bool {
        (self.step_mods(step_idx) & STEP_PENETRATION) != 0
    }

    /// Last tile reached by the beam, if non-empty.
    #[must_use]
    #[inline]
    pub fn end_tile(&self) -> Option<Position> {
        if self.len == 0 {
            None
        } else {
            Some(self.tiles[self.len as usize - 1])
        }
    }

    /// Whether the beam struck outer border `side` at termination.
    #[must_use]
    #[inline]
    pub const fn hit_outer(&self, side: Direction) -> bool {
        (self.touched_outer & (1 << (side as u8))) != 0
    }

    #[inline]
    fn record_outer(&mut self, step_idx: usize, cur: Position, side: Direction) {
        self.step_outer[step_idx] = Some(side);
        self.last_outer = Some((cur, side));
        self.touched_outer |= 1 << (side as u8);
        if side == Direction::North {
            self.north_hit_col = Some(cur.x);
        }
    }
}

/// Read the [`WallKind`] of the edge leaving `pos` in `dir`.
///
/// Outer-board boundary edges (`pos.step(dir).is_none()`) ALWAYS report `WallKind::Wall`
/// for gameplay queries even if levelgen's `repair_connectivity` fallback cleared the raw
/// serialized border slot to `0` (`[VERIFIED: live g006_t052, g007_t022, g002_t019]`).
#[must_use]
#[inline]
pub const fn edge_wall(h_walls: &[WallKind; 30], v_walls: &[WallKind; 30], pos: Position, dir: Direction) -> WallKind {
    if pos.step(dir).is_none() {
        return WallKind::Wall;
    }
    let x = pos.x as usize;
    let y = pos.y as usize;
    match dir {
        Direction::West => v_walls[x * BOARD_SIZE + y],
        Direction::East => v_walls[(x + 1) * BOARD_SIZE + y],
        Direction::North => h_walls[x * (BOARD_SIZE + 1) + y],
        Direction::South => h_walls[x * (BOARD_SIZE + 1) + (y + 1)],
    }
}

/// Step one tile in `dir`, wrapping around the 5×5 board when crossing an outer edge.
#[must_use]
#[inline]
const fn wrap_step(pos: Position, dir: Direction) -> Position {
    match dir {
        Direction::West => Position::new((pos.x + 4) % 5, pos.y),
        Direction::East => Position::new((pos.x + 1) % 5, pos.y),
        Direction::North => Position::new(pos.x, (pos.y + 4) % 5),
        Direction::South => Position::new(pos.x, (pos.y + 1) % 5),
    }
}

#[derive(Clone, Copy)]
enum Advance {
    Step {
        next: Position,
        dir: Direction,
        pen: bool,
        wrap: bool,
        refl: bool,
        bounced_outer: Option<Direction>,
    },
    Stop {
        outer: Option<Direction>,
    },
}

fn next_step(
    h_walls: &[WallKind; 30],
    v_walls: &[WallKind; 30],
    pos: Position,
    dir: Direction,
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
        let [p0, p1] = dir.perpendicular();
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

#[inline]
const fn axis_bit(direction: Direction) -> u8 {
    match direction {
        Direction::West | Direction::East => 1,
        Direction::North | Direction::South => 2,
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
    origin: Position,
    initial_dir: Direction,
    mods: BeamModifiers,
    animal_mask: u32,
) -> Beam {
    let mut beam = Beam {
        tiles: [origin; MAX_BEAM_LENGTH],
        dirs: [initial_dir; MAX_BEAM_LENGTH],
        step_mods: [0; MAX_BEAM_LENGTH],
        step_outer: [None; MAX_BEAM_LENGTH],
        len: 0,
        end_dir: initial_dir,
        last_outer: None,
        north_hit_col: None,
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

    // Track visited `(tile, axis)` (`Horizontal = 1`, `Vertical = 2`) states so a reflected or
    // wrapped beam may cross an earlier tile perpendicularly (`[VERIFIED: live g004_202704_t011,
    // pht_35_wrap_into_perp_visited_tile]`) but terminates before re-entering a tile along the
    // same OR opposite direction (`[VERIFIED: pht_17, pht_18, pht_36_wrap_into_antiparallel_visited_tile]`).
    // `origin` blocks both axes (`0x03`) so the beam can never re-enter the Wizard's standing tile.
    let mut dir = initial_dir;
    let mut visited_axis = [0u8; TILE_COUNT];
    visited_axis[origin.index()] = 0x03;

    loop {
        let ab = axis_bit(dir);
        if (visited_axis[cur.index()] & ab) != 0 || (beam.len as usize) >= MAX_BEAM_LENGTH {
            break;
        }
        let step_idx = beam.len as usize;
        visited_axis[cur.index()] |= ab;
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
        // otherwise have advanced onto an unvisited `(tile, axis)` state (`[VERIFIED: v1.10, oracle #045]`).
        if mods.short_beam
            && (animal_mask & (1 << cur.index())) != 0
            && matches!(
                adv,
                Advance::Step { next, dir: next_dir, .. }
                    if (visited_axis[next.index()] & axis_bit(next_dir)) == 0
            )
        {
            beam.step_mods[step_idx] |= STEP_SHORT;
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
                    beam.record_outer(step_idx, cur, side);
                }
                if (visited_axis[next.index()] & axis_bit(next_dir)) != 0 {
                    // Terminates right before re-entering Wizard / visited `(tile, axis)` without
                    // advancing onto a new state, so `41` Wrap is NOT revealed
                    // (`[VERIFIED: full_game_replay full_game_unsynced_run1_01_z1, pht_17, pht_18, pht_36]`).
                    if refl {
                        beam.step_mods[step_idx] |= STEP_REFLECTION;
                        beam.used_reflection = true;
                    } else if pen || wrap {
                        beam.step_mods[step_idx] |= STEP_STOPPED;
                    }
                    break;
                }
                if pen {
                    beam.step_mods[step_idx] |= STEP_PENETRATION;
                }
                if wrap {
                    beam.step_mods[step_idx] |= STEP_WRAP;
                }
                if refl {
                    beam.step_mods[step_idx] |= STEP_REFLECTION;
                }
                beam.used_penetration |= pen;
                beam.used_wrap |= wrap;
                beam.used_reflection |= refl;
                cur = next;
                dir = next_dir;
            }
            Advance::Stop { outer } => {
                beam.step_mods[step_idx] |= STEP_STOPPED;
                if let Some(side) = outer {
                    beam.record_outer(step_idx, cur, side);
                }
                break;
            }
        }
    }

    beam
}
