//! Zero-allocation, 100% sound Bayesian belief tracker for hidden `Wand` `Effect`s.
//!
//! Combines:
//! 1. Exact *Cinco Paus* `Wand` generation rules (`HardBan`, `SoftBan` `1/3` factor,
//!    positional bans `Additional != slot 0` / `Golden != slot 4`, `Drain` availability).
//! 2. Sound deductive negative evidence from observed casts and `Zone` transitions
//!    (e.g. non-triggering beam modifiers, outer-wall effects, dud casts, `Savings` checks).
//!
//! Every elimination rule is mathematically sound and stress-tested across thousands of
//! full games to guarantee the true hidden `Effect` is never eliminated.

use crate::beam::{self, edge_wall};
use crate::effect::{
    Effect, hard_ban_after, hard_ban_before, soft_ban_after, soft_ban_before,
};
use crate::state::{ActorKind, GameState, MAX_EXTRA_TREASURES, WIZARD_MAX_HEALTH};
use crate::zone::bfs_distances;
use crate::{Action, Animal, BeamModifiers, Direction, Outcome, Position, WallKind};

/// Per-slot sound negative-evidence tracker for the 5 active `Wand`s (`200` bytes, `Copy`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct WandBelief {
    /// Bit `e` in `eliminated[w][s]` is set iff `Effect(e)` has been soundly ruled out
    /// for slot `s` of active `Wand` `w` based solely on observable game history.
    pub eliminated: [[u64; 5]; 5],
}

impl WandBelief {
    /// Create a fresh belief tracker for a new `Game`.
    #[must_use]
    pub const fn new() -> Self {
        Self {
            eliminated: [[0u64; 5]; 5],
        }
    }

    #[inline]
    fn eliminate_wand(&mut self, wand: usize, effect: Effect) {
        let bit = 1u64 << (effect as u8);
        for slot in &mut self.eliminated[wand] {
            *slot |= bit;
        }
    }

    /// Update deductive knowledge after observing `(pre, action) -> post`.
    ///
    /// Uses ONLY publicly observable information (never inspects unrevealed `Wand` slots).
    #[allow(clippy::too_many_lines)]
    pub fn observe_step(&mut self, pre: &GameState, action: Action, post: &GameState) {
        // Zone exit: check `Savings` (34) on every active wand that already had 1..6 charges.
        if post.zone > pre.zone {
            for w in 0..5 {
                let c_pre = pre.wands[w].charges;
                if c_pre > 0 && c_pre < 6 && post.wands[w].charges == c_pre {
                    self.eliminate_wand(w, Effect::Savings);
                }
            }
            return;
        }

        // Reset belief on any slot that was re-rolled / hidden (e.g. `Haruspex 2`, `TrashRod 73`,
        // or `AnimalUpgrade::WandForget`) so stale negative evidence is never retained.
        for ww in 0..5 {
            for ss in 0..5 {
                let pre_s = pre.wands[ww].slots[ss];
                let post_s = post.wands[ww].slots[ss];
                if pre_s.revealed && (!post_s.revealed || pre_s.effect != post_s.effect) {
                    self.eliminated[ww][ss] = 0;
                }
            }
        }

        let Action::Cast { wand, direction: dir } = action else {
            return;
        };
        let w = wand as usize;
        if w >= 5 {
            return;
        }

        // Track which slots of wand `w` were revealed AFTER this cast.
        let mut newly_revealed_mask = 0u64;
        let mut post_revealed_mask = 0u64;
        for s in 0..5 {
            if post.wands[w].slots[s].revealed {
                let bit = 1u64 << (post.wands[w].slots[s].effect as u8);
                post_revealed_mask |= bit;
                if !pre.wands[w].slots[s].revealed {
                    newly_revealed_mask |= bit;
                }
            }
        }

        // Detect `Forget` (47), including when `Forget` overwrites its own slot `(w, s)`
        // (leaving the newly sampled Effect revealed at `(wiz.x, wiz.y)`!).
        let p0 = pre.wizard().position;
        let p1 = post.wizard().position;
        let self_slot_changed = |p: Position| {
            let (wx, wy) = (p.x as usize, p.y as usize);
            let pre_s = pre.wands[wx].slots[wy];
            let post_s = post.wands[wx].slots[wy];
            wx == w && post_s.revealed && (!pre_s.revealed || pre_s.effect != post_s.effect)
        };
        let forgot = (post_revealed_mask & (1u64 << (Effect::Forget as u8))) != 0
            || self_slot_changed(p0)
            || self_slot_changed(p1);
        if forgot {
            self.eliminated[p0.x as usize][p0.y as usize] = 0;
            self.eliminated[p1.x as usize][p1.y as usize] = 0;
            for ww in 0..5 {
                for ss in 0..5 {
                    if pre.wands[ww].slots[ss].revealed && !post.wands[ww].slots[ss].revealed {
                        self.eliminated[ww][ss] = 0;
                    }
                }
            }
            if p0.x as usize == w
                || p1.x as usize == w
                || (0..5).any(|ss| pre.wands[w].slots[ss].revealed && !post.wands[w].slots[ss].revealed)
            {
                return;
            }
        }

        let mut elim = 0u64;
        let has_rev = |e: Effect| (post_revealed_mask & (1u64 << (e as u8))) != 0;

        // 1. `Identify` (46) triggers iff `(wiz.x, wiz.y)` is unrevealed;
        //    `Forget` (47) triggers iff `(wiz.x, wiz.y)` is revealed.
        if !has_rev(Effect::Teleport) && !forgot {
            let pre_slot_rev = pre.wands[p0.x as usize].slots[p0.y as usize].revealed;
            let post_slot_rev = post.wands[p0.x as usize].slots[p0.y as usize].revealed;
            if !pre_slot_rev && !post_slot_rev {
                elim |= 1u64 << (Effect::Identify as u8);
            }
            if pre_slot_rev && post_slot_rev {
                elim |= 1u64 << (Effect::Forget as u8);
            }
        }

        // 2. Reconstruct the exact observed beam using ONLY revealed beam modifiers on wand `w`!
        // Any modifier that actually altered the beam path was guaranteed to be revealed.
        let obs_mods = BeamModifiers {
            penetration: has_rev(Effect::Penetration),
            wrap: has_rev(Effect::Wrap),
            reflection: has_rev(Effect::Reflection),
            short_beam: has_rev(Effect::ShortBeam),
            stop_mask: pre.beam_stop_mask(),
        };
        let wiz = pre.wizard().position;
        let obs_beam = beam::trace(
            &pre.h_walls,
            &pre.v_walls,
            wiz,
            dir,
            obs_mods,
            pre.animal_mask(),
        );

        // When `ShortBeam` stopped on an Animal at `end`, a hidden `Reflection`/`Penetration`/`Wrap`
        // may have been preempted by `ShortBeam`, leaving `end_outer` / outer-wall hits unset.
        let short_stopped_on_animal = obs_mods.short_beam
            && obs_beam
                .end_tile()
                .is_some_and(|e| pre.actor_at(e).is_some_and(|i| i > 0));

        let mut obs_visited = 1u32 << wiz.index();
        for &p in obs_beam.tiles() {
            obs_visited |= 1u32 << p.index();
        }

        // Beam-modifier eliminations from the observed beam stop condition.
        if !obs_beam.used_short
            && !short_stopped_on_animal
            && let Some(end) = obs_beam.end_tile()
        {
            let end_dir = obs_beam.end_dir;
            let blocked_edge = edge_wall(&pre.h_walls, &pre.v_walls, end, end_dir) != WallKind::Open;
            if blocked_edge {
                if let Some(next) = end.step(end_dir) {
                    if (obs_visited & (1u32 << next.index())) == 0 {
                        elim |= 1u64 << (Effect::Penetration as u8);
                    }
                } else {
                    let wrapped = match end_dir {
                        Direction::West => Position::new(4, end.y),
                        Direction::East => Position::new(0, end.y),
                        Direction::North => Position::new(end.x, 4),
                        Direction::South => Position::new(end.x, 0),
                    };
                    if (obs_visited & (1u32 << wrapped.index())) == 0 {
                        elim |= 1u64 << (Effect::Wrap as u8);
                    }
                }
                let [p1, p2] = end_dir.perpendicular();
                let o1 = edge_wall(&pre.h_walls, &pre.v_walls, end, p1) == WallKind::Open
                    && end.step(p1).is_some();
                let o2 = edge_wall(&pre.h_walls, &pre.v_walls, end, p2) == WallKind::Open
                    && end.step(p2).is_some();
                if o1 != o2 && end.step(end_dir) != Some(wiz) {
                    elim |= 1u64 << (Effect::Reflection as u8);
                }
            }
        }
        // `ShortBeam` (43): if the observed beam passed through an Animal AND continued at least 1 more tile.
        if let Some(first_anim) = obs_beam
            .tiles()
            .iter()
            .position(|&p| pre.actor_at(p).is_some_and(|i| i > 0))
            && first_anim + 1 < obs_beam.tiles().len()
        {
            elim |= 1u64 << (Effect::ShortBeam as u8);
        }

        // 3. Outer-wall effects (checked against `obs_beam` when not preempted by `ShortBeam`).
        if !short_stopped_on_animal {
            if obs_beam.hit_outer(Direction::East) {
                elim |= 1u64 << (Effect::StrongRightArm as u8);
            }
            if obs_beam.hit_outer(Direction::South)
                && pre.wizard().health < WIZARD_MAX_HEALTH
                && post.wizard().health < WIZARD_MAX_HEALTH
                && !has_rev(Effect::Explosion)
                && !has_rev(Effect::ShrimpCocktail)
                && !has_rev(Effect::Collection)
                && !has_rev(Effect::Teleport)
            {
                elim |= 1u64 << (Effect::EarthHeal as u8);
            }
            if let Some(col) = obs_beam.north_hit_col.map(usize::from)
                && col < 5
                && (if col == w {
                    pre.wands[col].charges == 1
                } else {
                    pre.wands[col].charges == 0
                })
            {
                elim |= 1u64 << (Effect::Energy as u8);
            }
            if obs_beam.hit_outer(Direction::West) {
                // At least one active wand still had a charge AFTER decrementing wand `w`!
                let any_charge_left = (0..5).any(|i| {
                    if i == w {
                        pre.wands[i].charges > 1
                    } else {
                        pre.wands[i].charges > 0
                    }
                });
                if any_charge_left {
                    elim |= 1u64 << (Effect::LeftRoot as u8);
                }
            }
            if let Some((end, side)) = obs_beam.last_outer {
                let slot = match side {
                    Direction::West | Direction::East => end.y,
                    Direction::North | Direction::South => end.x,
                };
                let new_exit = crate::Door::new(side, slot);
                // `TheExit` never overwrites `pre.entrance` (`[VERIFIED: adv_eff_theexit_entrance_collision]`).
                if new_exit != pre.entrance && new_exit != pre.exit && new_exit != post.exit {
                    elim |= 1u64 << (Effect::TheExit as u8);
                }
            }
        }

        // 4. `Instant` (44): skips animal phase ONLY when a real `Animal` (not solo `Scarecrow`,
        // not newly spawned/skipped, and not an inactive sleeping/walled-in Animal) would act
        // (`[VERIFIED: oracle #048, adv_eff_edge_instant_only_scarecrow, live g004_202784_t005]`).
        if post.outcome == Outcome::Playing
            && !has_rev(Effect::NewShrimp)
            && !has_rev(Effect::Duplicate)
            && post.actors().iter().skip(1).any(|a| {
                matches!(
                    a.kind,
                    ActorKind::Animal(sp) if sp != Animal::Ghost || pre.active_animal_upgrade_count() == 0
                ) && (a.entering
                    || a.poisoned
                    || (!a.asleep
                        && Direction::ALL.iter().any(|&d| {
                            edge_wall(&post.h_walls, &post.v_walls, a.position, d) == WallKind::Open
                        })))
            })
            && (post.action_counter != pre.action_counter
                || post.reinforcements_spawned != pre.reinforcements_spawned)
        {
            elim |= 1u64 << (Effect::Instant as u8);
        }

        // 5. `Protect` (45): if Wizard lost HP during `Animal` phase (with no self-damage effects).
        if post.wizard().health < pre.wizard().health
            && !pre.wizard().poisoned
            && !has_rev(Effect::Explosion)
            && !has_rev(Effect::Teleport)
        {
            elim |= 1u64 << (Effect::Protect as u8);
        }

        // 6. Wall-geometry effects when neither `Build` nor `Demolition` modified walls.
        if !has_rev(Effect::Build) && !has_rev(Effect::Demolition) {
            if !has_rev(Effect::Teleport)
                && edge_wall(&pre.h_walls, &pre.v_walls, wiz, dir) == WallKind::Open
            {
                let before = bfs_distances(&pre.h_walls, &pre.v_walls, wiz)
                    .iter()
                    .filter(|&&d| d != u8::MAX)
                    .count();
                let mut h_t = pre.h_walls;
                let mut v_t = pre.v_walls;
                let (x, y) = (wiz.x as usize, wiz.y as usize);
                match dir {
                    Direction::West => v_t[x * 5 + y] = WallKind::Wall,
                    Direction::East => v_t[(x + 1) * 5 + y] = WallKind::Wall,
                    Direction::North => h_t[x * 6 + y] = WallKind::Wall,
                    Direction::South => h_t[x * 6 + (y + 1)] = WallKind::Wall,
                }
                let after = bfs_distances(&h_t, &v_t, wiz)
                    .iter()
                    .filter(|&&d| d != u8::MAX)
                    .count();
                if after == before {
                    elim |= 1u64 << (Effect::Build as u8);
                }
            }
            if !short_stopped_on_animal
                && (0..obs_beam.tiles().len()).any(|si| {
                    obs_beam.hit_edge_at(si)
                        && obs_beam.tiles()[si].step(obs_beam.dirs()[si]).is_some()
                        && edge_wall(
                            &pre.h_walls,
                            &pre.v_walls,
                            obs_beam.tiles()[si],
                            obs_beam.dirs()[si],
                        ) == WallKind::Wall
                })
            {
                elim |= 1u64 << (Effect::Demolition as u8);
            }
            if !has_rev(Effect::Teleport)
                && !has_rev(Effect::TeleportOther)
                && !has_rev(Effect::NewShrimp)
                && !has_rev(Effect::Polymorph)
                && !has_rev(Effect::Duplicate)
                && !has_rev(Effect::TheEarthquake)
                && obs_beam.tiles().iter().any(|&pos| {
                    !pre.tiles[pos.index()].has_thorns()
                        && pre.actor_at(pos).is_none()
                        && Direction::ALL
                            .iter()
                            .all(|&d| edge_wall(&pre.h_walls, &pre.v_walls, pos, d) == WallKind::Open)
                })
            {
                elim |= 1u64 << (Effect::Thorns as u8);
            }
        }

        // 7. Actor/Item-based eliminations when NO effect on wand `w` mutated actors/items/walls!
        // (Covers all pure dud / non-damaging casts with 100% mathematical soundness.)
        let any_state_mutator = [
            Effect::Attack,
            Effect::Fire,
            Effect::Debris,
            Effect::Explosion,
            Effect::Password,
            Effect::ShrimpCocktail,
            Effect::Mask,
            Effect::LizardDeath,
            Effect::FrogDeath,
            Effect::RoosterDeath,
            Effect::FinishOff,
            Effect::Goliath,
            Effect::OddAndEven,
            Effect::ExactTarget,
            Effect::Blood,
            Effect::NewShrimp,
            Effect::Teleport,
            Effect::TeleportOther,
            Effect::Sleep,
            Effect::Polymorph,
            Effect::Duplicate,
            Effect::Toxic,
            Effect::TimeWarp,
            Effect::TheMirror,
            Effect::Additional,
            Effect::Build,
            Effect::Demolition,
            Effect::Collection,
            Effect::LostTreasure,
            Effect::HiddenTreasure,
            Effect::ThePillar,
            Effect::ExpensiveKill,
            Effect::TheEarthquake,
        ]
        .iter()
        .any(|&e| has_rev(e));

        if !any_state_mutator && !forgot {
            let mut beam_animals = 0usize;
            for &pos in obs_beam.tiles() {
                if let Some(idx) = pre.actor_at(pos)
                    && idx > 0
                {
                    let a = pre.actors[idx];
                    beam_animals += 1;
                    elim |= (1u64 << (Effect::Attack as u8))
                        | (1u64 << (Effect::Polymorph as u8))
                        | (1u64 << (Effect::TimeWarp as u8));
                    if !a.asleep {
                        elim |= 1u64 << (Effect::Sleep as u8);
                    }
                    if !a.poisoned {
                        elim |= 1u64 << (Effect::Toxic as u8);
                    }
                    if let ActorKind::Animal(kind) = a.kind {
                        match kind {
                            Animal::Shrimp
                                if pre.wizard().health < WIZARD_MAX_HEALTH && !has_rev(Effect::EarthHeal) =>
                            {
                                elim |= 1u64 << (Effect::ShrimpCocktail as u8);
                            }
                            Animal::Ghost if !a.friendly => elim |= 1u64 << (Effect::Mask as u8),
                            Animal::Lizard => elim |= 1u64 << (Effect::LizardDeath as u8),
                            Animal::Frog => elim |= 1u64 << (Effect::FrogDeath as u8),
                            Animal::Rooster => elim |= 1u64 << (Effect::RoosterDeath as u8),
                            Animal::Shrimp | Animal::Ghost => {}
                        }
                        if a.health < kind.max_health() {
                            elim |= 1u64 << (Effect::FinishOff as u8);
                        }
                        if a.health > pre.wizard().health && !has_rev(Effect::EarthHeal) {
                            elim |= 1u64 << (Effect::Goliath as u8);
                        }
                        if a.is_foe() && pre.gems > 0 && a.health > 1 {
                            elim |= 1u64 << (Effect::ExpensiveKill as u8);
                        }
                        if pre.tiles[pos.index()].blood > 0 {
                            elim |= 1u64 << (Effect::Blood as u8);
                        }
                        // `TheMirror` (28): another non-entering foe of the same species exists.
                        if pre
                            .actors()
                            .iter()
                            .enumerate()
                            .skip(1)
                            .any(|(j, other)| {
                                j != idx && !other.entering && other.is_foe() && other.kind == a.kind
                            })
                        {
                            elim |= 1u64 << (Effect::TheMirror as u8);
                        }
                    }
                }
                if pre.item_at(pos).is_some() {
                    elim |= (1u64 << (Effect::Collection as u8))
                        | (1u64 << (Effect::Polymorph as u8))
                        | (1u64 << (Effect::TimeWarp as u8));
                }
            }
            if beam_animals >= 2 {
                elim |= 1u64 << (Effect::OddAndEven as u8);
            }
            if let Some(end) = obs_beam.end_tile() {
                if pre.actor_at(end).is_some_and(|i| i > 0) {
                    elim |= 1u64 << (Effect::ExactTarget as u8);
                } else if pre.actor_at(end).is_none() {
                    elim |= (1u64 << (Effect::Teleport as u8))
                        | (1u64 << (Effect::NewShrimp as u8));
                }
                if beam_animals == 0
                    && pre.item_at(end).is_none()
                    && pre.extra_treasures_spawned < MAX_EXTRA_TREASURES
                {
                    elim |= 1u64 << (Effect::LostTreasure as u8);
                }
                // `Explosion` (3): hits Wizard, any non-entering animal, or floor `Thorns` within Chebyshev <= 1 of `end`.
                let any_thorns = (0..5u8).any(|x| {
                    x.abs_diff(end.x) <= 1
                        && (0..5u8).any(|y| {
                            y.abs_diff(end.y) <= 1 && pre.tiles[Position::new(x, y).index()].has_thorns()
                        })
                });
                if any_thorns
                    || pre
                        .actors()
                        .iter()
                        .any(|a| !a.entering && a.position.x.abs_diff(end.x) <= 1 && a.position.y.abs_diff(end.y) <= 1)
                {
                    elim |= 1u64 << (Effect::Explosion as u8);
                }
            }
            if obs_beam.tiles().contains(&Position::new(2, 2))
                && pre.actors().iter().skip(1).any(|a| !a.entering)
            {
                elim |= 1u64 << (Effect::TheEarthquake as u8);
            }
        }

        // Never eliminate an effect that IS actually revealed on wand `w` (or on a forgotten slot).
        let _ = newly_revealed_mask;
        for (s, slot_elim) in self.eliminated[w].iter_mut().enumerate() {
            if !post.wands[w].slots[s].revealed {
                *slot_elim |= elim & !post_revealed_mask;
            }
        }
    }

    /// Write the exact conditional probability distribution over the 50 `Effect`s for
    /// slot `slot` of active `Wand` `wand` directly into `out` (`out.len() == 50`, assumed zeroed).
    ///
    /// Uses precomputed compile-time `u64` ban bitmasks for O(1) per-slot filtering.
    #[inline]
    pub fn write_slot_distribution(
        &self,
        state: &GameState,
        wand: usize,
        slot: usize,
        out: &mut [f32],
    ) {
        const ALL_MASK: u64 = (1u64 << Effect::COUNT) - 1;
        const POW_THIRD: [f32; 5] = [1.0, 1.0 / 3.0, 1.0 / 9.0, 1.0 / 27.0, 1.0 / 81.0];

        debug_assert_eq!(out.len(), Effect::COUNT);
        let ws = state.wands[wand].slots[slot];
        if ws.revealed {
            out[ws.effect as usize] = 1.0;
            return;
        }

        let mut banned = self.eliminated[wand][slot];
        if !state.has_upgraded_animals {
            banned |= Effect::Drain.bit();
        }
        if slot == 0 {
            banned |= Effect::Additional.bit();
        }
        if slot == 4 {
            banned |= Effect::Golden.bit();
        }

        let mut soft_masks = [0u64; 4];
        let mut soft_len = 0usize;
        for (other_idx, other) in state.wands[wand].slots.iter().enumerate() {
            if other_idx == slot || !other.revealed {
                continue;
            }
            banned |= other.effect.bit();
            let (hb, sb) = if other_idx < slot {
                (hard_ban_after(other.effect), soft_ban_after(other.effect))
            } else {
                (hard_ban_before(other.effect), soft_ban_before(other.effect))
            };
            banned |= hb;
            if sb != 0 {
                soft_masks[soft_len] = sb;
                soft_len += 1;
            }
        }

        let allowed = ALL_MASK & !banned;
        if allowed == 0 {
            return;
        }

        // Fast path: no revealed SoftBan partners -> uniform over `allowed` bits!
        if soft_len == 0 {
            let p = 1.0f32 / (allowed.count_ones() as f32);
            let mut rem = allowed;
            while rem != 0 {
                let raw = rem.trailing_zeros() as usize;
                out[raw] = p;
                rem &= rem - 1;
            }
            return;
        }

        // Weighted path: apply `(1/3)^k` for each revealed SoftBan partner.
        let mut sum = 0.0f32;
        let mut rem = allowed;
        while rem != 0 {
            let raw = rem.trailing_zeros() as usize;
            let bit = 1u64 << raw;
            let mut k = 0usize;
            for &sm in &soft_masks[..soft_len] {
                if (sm & bit) != 0 {
                    k += 1;
                }
            }
            let w = POW_THIRD[k];
            out[raw] = w;
            sum += w;
            rem &= rem - 1;
        }
        if sum > 0.0 {
            let inv = 1.0f32 / sum;
            let mut rem = allowed;
            while rem != 0 {
                let raw = rem.trailing_zeros() as usize;
                out[raw] *= inv;
                rem &= rem - 1;
            }
        }
    }

    /// Compute the exact conditional probability distribution over the 50 `Effect`s for
    /// slot `slot` of active `Wand` `wand`.
    #[must_use]
    pub fn slot_distribution(&self, state: &GameState, wand: usize, slot: usize) -> [f32; Effect::COUNT] {
        let mut probs = [0.0f32; Effect::COUNT];
        self.write_slot_distribution(state, wand, slot, &mut probs);
        probs
    }
}

#[cfg(test)]
mod tests {
    use super::WandBelief;
    use crate::state::{GameState, DiscardTrace};
    use crate::step::{legal_actions_mask, step};
    use crate::{Action, MonkeyRng, Outcome};

    #[test]
    fn belief_elimination_is_100_percent_sound_across_3000_games() {
        let mut policy_rng = MonkeyRng::new(1337);
        let mut total_casts = 0u64;
        let mut total_eliminations = 0u64;

        for seed in 1..=3_000i32 {
            let mut state = GameState::new(seed);
            let mut belief = WandBelief::new();

            for _ in 0..300 {
                if state.outcome != Outcome::Playing {
                    break;
                }
                let mask = legal_actions_mask(&state);
                let mut legal = [0u8; 24];
                let mut n = 0usize;
                for idx in 0..24u8 {
                    if (mask & (1u32 << idx)) != 0 {
                        legal[n] = idx;
                        n += 1;
                    }
                }
                let pick = legal[policy_rng.next_index(n)];
                let action = Action::from_index(usize::from(pick)).expect("legal action");
                let pre = state;
                assert!(step(&mut state, action, &mut DiscardTrace));
                belief.observe_step(&pre, action, &state);
                if matches!(action, Action::Cast { .. }) {
                    total_casts += 1;
                }

                // Soundness invariant: true hidden effect must NEVER be eliminated, and must have prob > 0!
                for w in 0..5 {
                    for s in 0..5 {
                        let true_eff = state.wands[w].slots[s].effect;
                        if !state.wands[w].slots[s].revealed {
                            assert_eq!(
                                belief.eliminated[w][s] & (1u64 << (true_eff as u8)),
                                0,
                                "UNSOUND elimination of {true_eff:?} on seed={seed} w={w} s={s} after action={action:?} pre_slots={:?} post_slots={:?} pre_wiz={:?}",
                                pre.wands[w].slots,
                                state.wands[w].slots,
                                pre.wizard().position,
                            );
                        }
                        let dist = belief.slot_distribution(&state, w, s);
                        let sum: f32 = dist.iter().sum();
                        assert!((sum - 1.0).abs() < 1e-4, "distribution sum={sum}");
                        assert!(
                            dist[true_eff as usize] > 0.0,
                            "zero posterior on true effect {true_eff:?} (seed={seed} w={w} s={s})"
                        );
                    }
                }
            }
            for wand_elim in &belief.eliminated {
                for &slot_elim in wand_elim {
                    total_eliminations += u64::from(slot_elim.count_ones());
                }
            }
        }
        assert!(total_casts > 10_000);
        assert!(total_eliminations > 100_000);
    }
}
