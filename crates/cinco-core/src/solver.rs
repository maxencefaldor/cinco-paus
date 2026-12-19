//! Zero-allocation, belief-aware GOFAI + determinized lookahead solver for
//! *Cinco Paus* v1.10 (`1.91`).
//!
//! Strictly obeys POMDP observability: never inspects unrevealed `Wand` slots,
//! hidden `MonkeyRng` seeds, or hidden deck orders. All belief sampling draws
//! solely from [`WandBelief`] and observable [`GameState`] fields.

use crate::beam::edge_wall;
use crate::effect::{
    Effect, hard_ban_after, hard_ban_before, max_cross_wand_copies, soft_ban_after, soft_ban_before,
};
use crate::state::{ActorKind, GameState, DiscardTrace, WIZARD_MAX_HEALTH, WandSlot};
use crate::step::{legal_actions_mask, step};
use crate::zone::bfs_distances;
use crate::{
    Action, Animal, AnimalUpgrade, Artifact, BOARD_SIZE, Direction, Item, MonkeyRng, Outcome, Position,
    TILE_COUNT, WallKind, WandBelief,
};

/// Maximum legal actions in any single state (`4` moves + `20` casts + up to `25` artifact targets).
pub const MAX_LEGAL_ACTIONS: usize = 64;

/// Concave `Wizard` `Health` valuation (`hp = 0..=5`): losing low HP hurts far more than high HP.
const HP_VALUE: [f32; 6] = [0.0, 150.0, 360.0, 530.0, 660.0, 755.0];

/// Progressive `Zone` advancement values (`zone = 0..=4`), scaling cleanly above each `Zone`'s fresh spawn threat.
const ZONE_VALUE: [f32; 5] = [0.0, 320.0, 660.0, 1020.0, 1420.0];

/// Configuration for [`choose_action`].
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SolverConfig {
    /// Number of belief-sampled worlds averaged at the root (`>= 1`).
    pub determinizations: usize,
    /// Lookahead depth in player turns (`>= 1`).
    pub depth: usize,
    /// Maximum candidate actions expanded per search ply (`>= 1`).
    pub beam_width: usize,
    /// Base seed for solver determinization RNG.
    pub seed: i32,
}

impl Default for SolverConfig {
    #[inline]
    fn default() -> Self {
        Self {
            determinizations: 8,
            depth: 2,
            beam_width: 6,
            seed: 0,
        }
    }
}

impl SolverConfig {
    /// Stronger preset for deeper offline evaluation and high-stakes play.
    #[must_use]
    #[inline]
    pub const fn strong() -> Self {
        Self {
            determinizations: 16,
            depth: 3,
            beam_width: 8,
            seed: 0,
        }
    }
}

/// Best [`Action`] chosen by [`choose_action`] together with its expected value and legal count.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct SolverResult {
    pub action: Action,
    pub value: f32,
    pub legal_count: usize,
}

/// Enumerate all observable legal [`Action`]s for `state` into `out`, returning the count.
///
/// Handles open modals (`ChooseModal`), all 24 single-`Game` actions (`Move`, `Cast`),
/// `PersonalWand`, and all active `Artifact` targeting modes without ever peeking at
/// unrevealed `Wand` slots.
#[must_use]
#[allow(clippy::too_many_lines)]
pub fn legal_actions(state: &GameState, out: &mut [Action; MAX_LEGAL_ACTIONS]) -> usize {
    if state.outcome != Outcome::Playing {
        return 0;
    }

    let mut len = 0usize;
    let mut push = |act: Action| {
        if len < out.len() {
            out[len] = act;
            len += 1;
        }
    };

    // An open modal must be resolved before board actions.
    if state.artifacts.modal_open() {
        let m = state.artifacts.modal;
        let choices = if m[3] == 0 && m[0] == 25 { 3u8 } else { 2u8 };
        for c in 0..choices {
            push(Action::ChooseModal(c));
        }
        return len;
    }

    // 1. Canonical 24 single-Game actions (Move + active Wand Cast).
    let mask = legal_actions_mask(state);
    for idx in 0..Action::COUNT {
        if (mask & (1u32 << idx)) != 0
            && let Some(act) = Action::from_index(idx)
        {
            push(act);
        }
    }

    // 2. Front active Artifact actions (strictly observable legality).
    let Some((_, owned)) = state.artifacts.front() else {
        return len;
    };
    let Some(kind) = owned.kind else {
        return len;
    };

    match kind {
        Artifact::Haruspex => {
            let allow_rev = owned.has_upgrade(2);
            for x in 0..5u8 {
                for y in 0..5u8 {
                    if allow_rev || !state.wands[x as usize].slots[y as usize].revealed {
                        push(Action::UseArtifactTile(Position::new(x, y)));
                    }
                }
            }
        }
        Artifact::LongHand => {
            let kill_rooster = owned.has_upgrade(8);
            for x in 0..5u8 {
                for y in 0..5u8 {
                    let pos = Position::new(x, y);
                    let has_rooster = kill_rooster
                        && state.actor_at(pos).is_some_and(|i| {
                            i > 0 && state.actors[i].kind == ActorKind::Animal(Animal::Rooster)
                        });
                    if state.item_at(pos).is_some() || has_rooster {
                        push(Action::UseArtifactTile(pos));
                    }
                }
            }
        }
        Artifact::PermutationSphere => {
            for a in &state.actors()[1..] {
                if !a.entering {
                    push(Action::UseArtifactTile(a.position));
                }
            }
        }
        Artifact::FrogStatue => {
            for a in &state.actors()[1..] {
                if a.entering || a.friendly {
                    continue;
                }
                let valid = match a.kind {
                    ActorKind::Animal(Animal::Frog) => true,
                    ActorKind::Animal(Animal::Ghost) => owned.has_upgrade(33),
                    ActorKind::Animal(Animal::Lizard) => owned.has_upgrade(34),
                    ActorKind::Animal(Animal::Rooster) => owned.has_upgrade(35) && state.gems > 0,
                    _ => false,
                };
                if valid {
                    push(Action::UseArtifactTile(a.position));
                }
            }
        }
        Artifact::Scarecrow => {
            for x in 0..5u8 {
                for y in 0..5u8 {
                    let pos = Position::new(x, y);
                    if state.actor_at(pos).is_none() {
                        push(Action::UseArtifactTile(pos));
                    }
                }
            }
        }
        Artifact::Mushrooms => {
            let through_walls = owned.has_upgrade(48);
            let connect_gem = owned.has_upgrade(49) && state.gems > 0;
            let is_animal = |p: Position| {
                state
                    .actor_at(p)
                    .is_some_and(|i| i > 0 && matches!(state.actors[i].kind, ActorKind::Animal(_)))
            };
            for x in 0..5u8 {
                for y in 0..5u8 {
                    let pos = Position::new(x, y);
                    if is_animal(pos) {
                        push(Action::UseArtifactTile(pos));
                    } else if connect_gem && state.actor_at(pos).is_none() {
                        let adj = Direction::ALL
                            .iter()
                            .filter(|&&d| {
                                (through_walls
                                    || edge_wall(&state.h_walls, &state.v_walls, pos, d)
                                        == WallKind::Open)
                                    && pos.step(d).is_some_and(is_animal)
                            })
                            .count();
                        if adj >= 2 {
                            push(Action::UseArtifactTile(pos));
                        }
                    }
                }
            }
        }
        Artifact::RechargeLantern => {
            let ident_gem = owned.has_upgrade(18) && state.gems > 0;
            for w in 0..5u8 {
                let wand = &state.wands[w as usize];
                let revealed_savings = wand
                    .slots
                    .iter()
                    .any(|s| s.revealed && s.effect == Effect::Savings);
                let can_charge = wand.charges == 0 || (revealed_savings && wand.charges < 6);
                let can_ident =
                    ident_gem && wand.charges > 0 && wand.slots.iter().any(|s| !s.revealed);
                if can_charge || can_ident {
                    push(Action::UseArtifactWand(w));
                }
            }
        }
        Artifact::PersonalWand => {
            if state.wands[5].charges > 0 {
                let wiz_pos = state.wizard().position;
                for dir in Direction::ALL {
                    if edge_wall(&state.h_walls, &state.v_walls, wiz_pos, dir) == WallKind::Open
                        && wiz_pos.step(dir).is_some()
                    {
                        push(Action::CastPersonalWand(dir));
                    }
                }
            }
        }
        Artifact::TrashRod => {
            for s in 0..state.artifacts.owned_count {
                if !state.artifacts.active_slots().contains(&s) {
                    push(Action::UseArtifactSlot(s));
                }
            }
        }
        Artifact::EscapeCloak => {}
    }

    // `Trocar` swap upgrade (`15`, `25`, `58`) allows swapping with any other active slot.
    if owned.has_upgrade(15) || owned.has_upgrade(25) || owned.has_upgrade(58) {
        for &s in &state.artifacts.active_slots()[1..] {
            push(Action::UseArtifactSlot(s));
        }
    }

    len
}

/// Sample a concrete determinized [`GameState`] consistent with observable `state` and `belief`.
///
/// **Zero-cheating guarantee:** Never reads any unrevealed `Wand` slot, hidden `state.rng`,
/// hidden `state.ai_dirs`, or hidden future deck orders.
#[must_use]
pub fn sample_world(state: &GameState, belief: &WandBelief, rng: &mut MonkeyRng) -> GameState {
    let mut world = *state;

    // Decouple stochastic state and hidden decks completely from true hidden fields.
    let _ = rng.next_f32();
    world.rng = MonkeyRng::new(rng.seed());
    world.ai_dirs = Direction::ALL;
    world.rng.shuffle(&mut world.ai_dirs);

    let extra_t = Item::from_u8(1 + world.rng.next_index(4) as u8).unwrap_or(Item::Gem);
    let mut extra_bag = [extra_t, Item::Gem, Item::Potion, Item::Book, Item::Chest];
    world.rng.shuffle(&mut extra_bag);
    world.extra_deck = extra_bag;

    let mut zone_bag = [Item::Gem, Item::Potion, Item::Book, Item::Book, Item::Chest];
    world.rng.shuffle(&mut zone_bag);
    world.zone_deck = zone_bag;

    if state.secret_door.is_some() {
        world.secret_zone = state.zone;
    } else if state.zone < 4 {
        world.secret_zone =
            state.zone + 1 + world.rng.next_index(usize::from(4 - state.zone)) as u8;
    } else {
        world.secret_zone = 4;
    }

    // Shuffle unoffered tail of the artifact deck while preserving revealed/pending offers.
    let offer_start = usize::from(state.artifacts.owned_count) * 2
        + usize::from(state.artifacts.pending_offer.is_some()) * 2;
    if offer_start < 10 {
        let mut used = [false; Artifact::COUNT];
        for slot in &state.artifacts.owned[..state.artifacts.owned_count as usize] {
            if let Some(k) = slot.kind {
                used[k as usize] = true;
            }
        }
        if let Some((a, b)) = state.artifacts.pending_offer {
            used[a as usize] = true;
            used[b as usize] = true;
        }
        let mut pool = [0u8; Artifact::COUNT];
        let mut plen = 0usize;
        for (id, &taken) in used.iter().enumerate() {
            if !taken {
                pool[plen] = id as u8;
                plen += 1;
            }
        }
        if plen > 1 {
            world.rng.shuffle(&mut pool[..plen]);
        }
        let copy_n = plen.min(10 - offer_start);
        world.artifacts.deck[offer_start..offer_start + copy_n].copy_from_slice(&pool[..copy_n]);
    }

    // Count cross-wand copies strictly from observable revealed slots on `wands[0..5]`.
    let mut cross_counts = [0u8; Effect::COUNT];
    for wand in &state.wands[..5] {
        for slot in &wand.slots {
            if slot.revealed {
                cross_counts[slot.effect.id()] = cross_counts[slot.effect.id()].saturating_add(1);
            }
        }
    }

    // Sample unrevealed slots on active wands `0..5` strictly from `WandBelief`.
    for w in 0..5 {
        let mut sampled_prev = [Effect::Attack; 5];
        let mut sampled_len = 0usize;
        for s in 0..5 {
            if state.wands[w].slots[s].revealed {
                continue;
            }
            let mut base = [0.0f32; Effect::COUNT];
            belief.write_slot_distribution(state, w, s, &mut base);

            let mut intra_ban = 0u64;
            let mut soft_masks = [0u64; 4];
            let mut soft_len = 0usize;
            for &prev in &sampled_prev[..sampled_len] {
                intra_ban |= prev.bit() | hard_ban_after(prev);
                let sb = soft_ban_after(prev);
                if sb != 0 {
                    soft_masks[soft_len] = sb;
                    soft_len += 1;
                }
            }
            let mut cap_ban = 0u64;
            for (raw, &cnt) in cross_counts.iter().enumerate() {
                if let Some(eff) = Effect::from_u8(raw as u8)
                    && cnt >= max_cross_wand_copies(eff)
                {
                    cap_ban |= 1u64 << raw;
                }
            }
            let picked = sample_weighted(&base, intra_ban | cap_ban, &soft_masks[..soft_len], rng)
                .or_else(|| sample_weighted(&base, intra_ban, &soft_masks[..soft_len], rng))
                .or_else(|| sample_weighted(&base, 0, &[], rng))
                .unwrap_or(Effect::Attack);
            world.wands[w].slots[s] = WandSlot {
                effect: picked,
                revealed: false,
            };
            sampled_prev[sampled_len] = picked;
            sampled_len += 1;
            cross_counts[picked.id()] = cross_counts[picked.id()].saturating_add(1);
        }
    }

    // Sample unrevealed slots of `PersonalWand` (`wands[5]`) independently (zero peeking).
    sample_personal_wand(state, &mut world, rng);
    world
}

fn sample_personal_wand(state: &GameState, world: &mut GameState, rng: &mut MonkeyRng) {
    const ALL_MASK: u64 = (1u64 << Effect::COUNT) - 1;
    let mut assigned = [None; 5];
    for (s, slot) in state.wands[5].slots.iter().enumerate() {
        if slot.revealed {
            assigned[s] = Some(slot.effect);
        }
    }
    for s in 0..5 {
        if assigned[s].is_some() {
            continue;
        }
        let mut banned = 0u64;
        if !state.has_upgraded_animals {
            banned |= Effect::Drain.bit();
        }
        if s == 0 {
            banned |= Effect::Additional.bit();
        }
        if s == 4 {
            banned |= Effect::Golden.bit();
        }
        let mut soft_masks = [0u64; 4];
        let mut soft_len = 0usize;
        for (other_idx, other) in assigned.iter().enumerate() {
            let Some(eff) = *other else {
                continue;
            };
            banned |= eff.bit();
            let (hb, sb) = if other_idx < s {
                (hard_ban_after(eff), soft_ban_after(eff))
            } else {
                (hard_ban_before(eff), soft_ban_before(eff))
            };
            banned |= hb;
            if sb != 0 {
                soft_masks[soft_len] = sb;
                soft_len += 1;
            }
        }

        let mut base = [0.0f32; Effect::COUNT];
        let mut rem = ALL_MASK & !banned;
        while rem != 0 {
            let raw = rem.trailing_zeros() as usize;
            base[raw] = 1.0;
            rem &= rem - 1;
        }
        let picked =
            sample_weighted(&base, 0, &soft_masks[..soft_len], rng).unwrap_or(Effect::Attack);
        world.wands[5].slots[s] = WandSlot {
            effect: picked,
            revealed: false,
        };
        assigned[s] = Some(picked);
    }
}

fn sample_weighted(
    base: &[f32; Effect::COUNT],
    ban_mask: u64,
    soft_masks: &[u64],
    rng: &mut MonkeyRng,
) -> Option<Effect> {
    const POW_THIRD: [f32; 5] = [1.0, 1.0 / 3.0, 1.0 / 9.0, 1.0 / 27.0, 1.0 / 81.0];
    let mut weights = [0.0f32; Effect::COUNT];
    let mut sum = 0.0f32;
    for (raw, &p) in base.iter().enumerate() {
        let bit = 1u64 << raw;
        if p <= 0.0 || (ban_mask & bit) != 0 {
            continue;
        }
        let mut k = 0usize;
        for &sm in soft_masks {
            if (sm & bit) != 0 {
                k += 1;
            }
        }
        let w = p * POW_THIRD[k.min(4)];
        weights[raw] = w;
        sum += w;
    }
    if sum <= 0.0 {
        return None;
    }
    let target = rng.next_f32() * sum;
    let mut acc = 0.0f32;
    let mut last = Effect::Attack;
    for (raw, &w) in weights.iter().enumerate() {
        if w <= 0.0 {
            continue;
        }
        let eff = Effect::from_u8(raw as u8).unwrap_or(Effect::Attack);
        last = eff;
        acc += w;
        if acc >= target {
            return Some(eff);
        }
    }
    Some(last)
}

/// Zero-allocation BFS from `src` avoiding tiles in `blocked_mask` (except `src`).
fn bfs_avoiding(state: &GameState, src: Position, blocked_mask: u32) -> [u8; TILE_COUNT] {
    let mut dist = [u8::MAX; TILE_COUNT];
    let mut queue = [src; TILE_COUNT];
    let mut head = 0usize;
    let mut tail = 1usize;
    dist[src.index()] = 0;

    while head < tail {
        let cur = queue[head];
        head += 1;
        let next_d = dist[cur.index()] + 1;
        let (x, y) = (cur.x as usize, cur.y as usize);

        let neighbors = [
            (y > 0 && state.h_walls[x * 6 + y] == WallKind::Open)
                .then(|| Position::new(cur.x, cur.y - 1)),
            (y + 1 < BOARD_SIZE && state.h_walls[x * 6 + y + 1] == WallKind::Open)
                .then(|| Position::new(cur.x, cur.y + 1)),
            (x > 0 && state.v_walls[x * 5 + y] == WallKind::Open)
                .then(|| Position::new(cur.x - 1, cur.y)),
            (x + 1 < BOARD_SIZE && state.v_walls[(x + 1) * 5 + y] == WallKind::Open)
                .then(|| Position::new(cur.x + 1, cur.y)),
        ];
        for n in neighbors.into_iter().flatten() {
            let bit = 1u32 << n.index();
            if dist[n.index()] == u8::MAX && (blocked_mask & bit) == 0 {
                dist[n.index()] = next_d;
                queue[tail] = n;
                tail += 1;
            }
        }
    }
    dist
}

/// Principled, theorem-grounded static evaluation of observable `(state, belief)`.
///
/// Combines concave `Health`, progressive `Zone` advancement, exact & foe-aware BFS distances,
/// escape mobility, bipartite parity & combat threat, `WandBelief` information gain, and economy.
#[must_use]
#[allow(clippy::too_many_lines)]
pub fn evaluate(state: &GameState, belief: &WandBelief) -> f32 {
    match state.outcome {
        Outcome::Won => {
            return 10_000.0
                + f32::from(state.score) * 24.0
                + f32::from(state.wizard().health) * 12.0
                + f32::from(state.gems) * 10.0;
        }
        Outcome::Lost => {
            return -10_000.0 + f32::from(state.zone) * 120.0 + f32::from(state.score) * 4.0;
        }
        Outcome::Playing => {}
    }

    let wiz = state.wizard();
    let hp = usize::from(wiz.health.min(WIZARD_MAX_HEALTH));
    let mut score = HP_VALUE[hp]
        + ZONE_VALUE[usize::from(state.zone.min(4))]
        + f32::from(state.score) * 18.0
        + f32::from(state.gems) * 20.0
        + f32::from(state.keys) * 12.0;

    if state.gems == 4 {
        score += 12.0;
    }
    if state.locked_treasure.is_none() {
        score += 16.0;
    }
    if state.in_secret_room {
        score += 140.0;
    }

    // Wizard buffs & debuffs.
    if wiz.poisoned {
        score -= 55.0 + f32::from(wiz.toxic_counter) * 3.5;
    }
    if wiz.rooted_wand >= 0 {
        let any_charge =
            state.wands[..5].iter().any(|w| w.charges > 0) || state.wands[5].charges > 0;
        score -= if any_charge { 42.0 } else { 180.0 };
    }
    if wiz.asleep {
        score -= 95.0;
    }
    if state.strong_right_arm_wand >= 0 {
        score += 48.0;
    }
    if state.protect_wand >= 0 {
        score += 34.0;
    }

    // Owned & active Artifacts valuation.
    for slot in &state.artifacts.owned[..state.artifacts.owned_count as usize] {
        if let Some(kind) = slot.kind {
            score += artifact_value(kind) + (slot.upgrade_count() as f32) * 26.0;
        }
    }
    score += f32::from(state.artifacts.active_len) * 18.0;

    // Anti-stall clock & reinforcement pressure.
    score -= f32::from(24u8.saturating_sub(state.action_counter)) * 1.8;
    if state.action_counter <= 6 {
        score -= f32::from(7 - state.action_counter) * 6.5;
    }
    score -= f32::from(state.reinforcements_spawned) * 38.0;

    // Exact shortest-path distances from Wizard respecting Walls & Locks.
    let dist_wiz = bfs_distances(&state.h_walls, &state.v_walls, wiz.position);

    // Foe threat, Bipartite Parity (Theorem 4), mobility masks, and friendly actors.
    let mut adj_foes = 0u8;
    let mut nearby_foes = 0u8;
    let mut awake_foe_mask = 0u32;
    let mut heavy_foe_mask = 0u32;
    let has_cloak = state
        .artifacts
        .front()
        .is_some_and(|(_, o)| o.kind == Some(Artifact::EscapeCloak));
    let strong_arm = state.strong_right_arm_wand >= 0;

    for a in &state.actors()[1..] {
        if a.entering {
            score -= 18.0;
            continue;
        }
        if a.kind == ActorKind::Scarecrow {
            score += 30.0 + f32::from(a.health) * 6.0;
            continue;
        }
        if a.friendly {
            score += 24.0 + f32::from(a.health) * 5.0;
            continue;
        }
        let ActorKind::Animal(species) = a.kind else {
            continue;
        };

        let base_danger = match species {
            Animal::Shrimp => 12.0,
            Animal::Ghost => 13.0,
            Animal::Lizard => 20.0,
            Animal::Frog => 28.0,
            Animal::Rooster => 34.0,
        };
        let hp_eff = (f32::from(a.health) - if a.poisoned { 0.45 } else { 0.0 }).max(0.25);
        let hp_frac = hp_eff / f32::from(species.max_health());
        let sleep_mult = if a.asleep { 0.40 } else { 1.0 };
        score -= base_danger * (0.35 + 0.65 * hp_frac) * sleep_mult;

        if a.asleep {
            continue;
        }

        let bit = 1u32 << a.position.index();
        awake_foe_mask |= bit;
        if a.health >= 2 {
            heavy_foe_mask |= bit;
        }

        let d = if state.actor_has_trait(a, AnimalUpgrade::PhaseWalls) {
            a.position.x.abs_diff(wiz.position.x) + a.position.y.abs_diff(wiz.position.y)
        } else {
            dist_wiz[a.position.index()]
        };

        if d <= 2 {
            nearby_foes += 1;
        }

        if d == 1 {
            adj_foes += 1;
            if a.health == 1 || strong_arm {
                if species == Animal::Ghost && !strong_arm && !ghost_cornered(state, a.position, wiz.position)
                {
                    score -= 10.0;
                } else {
                    score -= 4.0;
                }
            } else {
                let melee_cost = f32::from(a.health - 1);
                score -= 28.0 * melee_cost;
                if wiz.health <= 1 {
                    score -= 70.0;
                }
            }
        } else if d == 2 {
            // Even parity at distance 2 concedes first strike (Theorem 4).
            if strong_arm {
                score -= 5.0;
            } else if a.health >= 2 {
                score -= 30.0 + 8.0 * f32::from(a.health - 2);
            } else {
                score -= 11.0;
            }
        } else if d == 3 {
            score -= 4.5 * f32::from(a.health);
        } else if d < u8::MAX {
            score -= 1.2 * f32::from(a.health);
        }

        // Streak Animal Wand LOS hazard.
        if !a.wand_drained
            && state.species_wand_upgrade(species).is_some()
            && (a.position.x == wiz.position.x || a.position.y == wiz.position.y)
        {
            score -= 18.0;
        }
    }

    if adj_foes >= 2 && state.protect_wand < 0 && !has_cloak {
        score -= 75.0 * f32::from(adj_foes - 1);
        if wiz.health <= adj_foes {
            score -= 120.0;
        }
    }

    // Spatial mobility & corner-trap avoidance (strictly monotonic: killing foes never lowers score).
    let mut open_deg = 0u8;
    let mut safe_escapes = 0u8;
    for dir in Direction::ALL {
        if wiz.position == state.exit.tile() && dir == state.exit.side {
            open_deg += 1;
            safe_escapes += 1;
            continue;
        }
        if edge_wall(&state.h_walls, &state.v_walls, wiz.position, dir) == WallKind::Open
            && let Some(n) = wiz.position.step(dir)
        {
            open_deg += 1;
            if (awake_foe_mask & (1u32 << n.index())) == 0
                && !state.tiles[n.index()].has_thorns()
            {
                let adj_at_n = Direction::ALL.iter().any(|&d2| {
                    edge_wall(&state.h_walls, &state.v_walls, n, d2) == WallKind::Open
                        && n.step(d2)
                            .is_some_and(|nn| (awake_foe_mask & (1u32 << nn.index())) != 0)
                });
                if !adj_at_n {
                    safe_escapes += 1;
                }
            }
        }
    }
    score += f32::from(open_deg.min(3)) * 3.0;
    if nearby_foes > 0 && safe_escapes == 0 {
        score -= 26.0 * f32::from(nearby_foes.min(3));
    }

    // Information state (exact revealed slots + negative-evidence eliminations, Theorem 2)
    // and Bellman-consistent Wand Charge option value.
    let info_scale = f32::from(5 - state.zone) * 0.22 + 0.15;
    let mut rev_count = 0u32;
    let mut rev_on_charged = 0u32;
    let mut elim_bits = 0u32;
    for w in 0..5 {
        let wand = &state.wands[w];
        let mut revealed_savings = false;
        let mut revealed_useful = false;
        for s in 0..5 {
            if wand.slots[s].revealed {
                rev_count += 1;
                if wand.charges > 0 {
                    rev_on_charged += 1;
                }
                let eff = wand.slots[s].effect;
                if eff == Effect::Savings {
                    revealed_savings = true;
                }
                if is_high_utility_effect(eff) {
                    revealed_useful = true;
                }
            } else {
                elim_bits += belief.eliminated[w][s].count_ones();
            }
        }
        if revealed_savings {
            score += f32::from(wand.charges) * 34.0;
        } else if wand.charges > 0 {
            score += if revealed_useful { 26.0 } else { 20.0 };
        }
    }
    if state.artifacts.find_owned(Artifact::PersonalWand).is_some() {
        score += f32::from(state.wands[5].charges) * 24.0;
    }
    score += (rev_count as f32) * 5.0 * info_scale
        + (rev_on_charged as f32) * 0.8
        + (elim_bits as f32) * 0.08 * info_scale;

    // Spatial navigation: Exit pull (blending wall-BFS & heavy-foe-avoiding BFS) + Items + SecretDoor.
    let dist_safe = if heavy_foe_mask != 0 {
        bfs_avoiding(state, wiz.position, heavy_foe_mask)
    } else {
        dist_wiz
    };
    let d_exit = dist_wiz[state.exit.tile().index()];
    let d_exit_safe = dist_safe[state.exit.tile().index()];

    let mut best_item_pull = 0.0f32;
    for it in state.items() {
        let d = dist_wiz[it.position.index()];
        if d == u8::MAX {
            continue;
        }
        let d_s = dist_safe[it.position.index()];
        let eff_d = if d_s < u8::MAX {
            0.5 * f32::from(d) + 0.5 * f32::from(d_s)
        } else {
            f32::from(d) + 2.0
        };
        let mut worth = item_worth(state, it.kind, info_scale);
        if wiz.health <= 2 && it.kind != Item::Potion {
            worth *= 0.20;
        }
        let pull = worth / (1.0 + 0.38 * eff_d);
        if pull > best_item_pull {
            best_item_pull = pull;
        }
    }
    score += best_item_pull;

    let exit_weight = if state.zone >= 4 {
        15.0
    } else if wiz.health <= 2 || state.action_counter <= 7 {
        13.0
    } else {
        7.5
    };
    if d_exit < u8::MAX {
        let eff_d = if d_exit_safe < u8::MAX {
            0.5 * f32::from(d_exit) + 0.5 * f32::from(d_exit_safe)
        } else {
            f32::from(d_exit) + 3.0
        };
        score -= exit_weight * eff_d;
    } else {
        score -= 140.0;
    }

    if state.keys >= 5
        && wiz.health >= 3
        && let Some(sd) = state.secret_door
    {
        let d_sd = dist_wiz[sd.tile().index()];
        if d_sd < u8::MAX {
            score += 90.0 / (1.0 + 0.35 * f32::from(d_sd));
        }
    }

    score
}

#[inline]
fn ghost_cornered(state: &GameState, gpos: Position, wiz_pos: Position) -> bool {
    for dir in Direction::ALL {
        if edge_wall(&state.h_walls, &state.v_walls, gpos, dir) == WallKind::Open
            && let Some(next) = gpos.step(dir)
            && next != wiz_pos
            && state.actor_at(next).is_none()
        {
            return false;
        }
    }
    true
}

#[inline]
const fn artifact_value(kind: Artifact) -> f32 {
    match kind {
        Artifact::LongHand => 88.0,
        Artifact::PersonalWand => 84.0,
        Artifact::Mushrooms => 82.0,
        Artifact::EscapeCloak => 80.0,
        Artifact::RechargeLantern => 78.0,
        Artifact::Scarecrow => 76.0,
        Artifact::Haruspex => 72.0,
        Artifact::FrogStatue => 70.0,
        Artifact::PermutationSphere => 68.0,
        Artifact::TrashRod => 66.0,
    }
}

#[inline]
const fn is_high_utility_effect(eff: Effect) -> bool {
    matches!(
        eff,
        Effect::Attack
            | Effect::Fire
            | Effect::Explosion
            | Effect::FrogDeath
            | Effect::RoosterDeath
            | Effect::EarthHeal
            | Effect::StrongRightArm
            | Effect::Teleport
            | Effect::Sleep
            | Effect::Toxic
            | Effect::Demolition
            | Effect::TheExit
            | Effect::Collection
            | Effect::Instant
            | Effect::Protect
            | Effect::TheEarthquake
    )
}

fn item_worth(state: &GameState, kind: Item, info_scale: f32) -> f32 {
    let wiz = state.wizard();
    match kind {
        Item::Potion => {
            if wiz.health < WIZARD_MAX_HEALTH {
                let gain = HP_VALUE[usize::from(wiz.health + 1)] - HP_VALUE[usize::from(wiz.health)];
                gain + 18.0 + if wiz.poisoned { 50.0 } else { 0.0 }
            } else if wiz.poisoned {
                68.0
            } else {
                18.0
            }
        }
        Item::Chest => 90.0,
        Item::Book => {
            let any_unrev = state.wands[..5]
                .iter()
                .any(|w| w.slots.iter().any(|s| !s.revealed));
            if any_unrev {
                18.0 + 5.0 * info_scale
            } else {
                18.0
            }
        }
        Item::Gem => {
            if state.gems == 4 {
                76.0
            } else {
                38.0
            }
        }
        Item::Key => {
            if let Some(lp) = state.locked_treasure {
                let locked_worth = state.item_at(lp).map_or(32.0, |i| match state.items[i].kind {
                    Item::Key => 24.0,
                    other => item_worth(state, other, info_scale),
                });
                // Strictly bounded below post-pickup (score + lock-open + unlocked item pull).
                0.35 * locked_worth + 30.0
            } else if state.keys == 4 && state.secret_door.is_some() {
                76.0
            } else if state.keys < 5 {
                30.0
            } else {
                18.0
            }
        }
    }
}

/// Choose the best [`Action`] using risk-averse belief-determinized expectimax / beam search.
///
/// Returns `None` iff `state.outcome != Outcome::Playing` or no legal actions exist.
#[must_use]
pub fn choose_action(
    state: &GameState,
    belief: &WandBelief,
    cfg: SolverConfig,
) -> Option<SolverResult> {
    let mut all = [Action::Move(Direction::West); MAX_LEGAL_ACTIONS];
    let legal_count = legal_actions(state, &mut all);
    if legal_count == 0 {
        return None;
    }
    if legal_count == 1 {
        return Some(SolverResult {
            action: all[0],
            value: evaluate(state, belief),
            legal_count: 1,
        });
    }

    let dets = cfg.determinizations.max(1);
    let depth = cfg.depth.max(1);
    let beam_width = cfg.beam_width.max(1);
    let mut rng = MonkeyRng::new(observable_seed(state, cfg.seed));

    // Deduplicate symmetrically identical active Wands & pre-filter large action sets cleanly.
    let mut cands = [Action::Move(Direction::West); MAX_LEGAL_ACTIONS];
    let cand_len = select_root_candidates(
        state,
        belief,
        &all[..legal_count],
        beam_width,
        &mut rng,
        &mut cands,
    );

    let base_eval = evaluate(state, belief);
    let mut sums = [0.0f32; MAX_LEGAL_ACTIONS];
    let mut counts = [0u32; MAX_LEGAL_ACTIONS];

    for _ in 0..dets {
        let world = sample_world(state, belief, &mut rng);
        for (i, &act) in cands[..cand_len].iter().enumerate() {
            let mut next = world;
            if !step(&mut next, act, &mut DiscardTrace) {
                continue;
            }
            let mut next_belief = *belief;
            next_belief.observe_step(&world, act, &next);

            let immediate = terminal_adjusted_eval(&next, &next_belief, depth - 1);
            let v = if depth <= 1 || next.outcome != Outcome::Playing {
                immediate
            } else {
                0.03 * immediate + 0.97 * search_ply(&next, &next_belief, depth - 1, beam_width)
            };
            // Scale-invariant loss-aversion utility (lambda = 1.35 on downside relative to current state).
            let delta = v - base_eval;
            let utility = if delta < 0.0 {
                base_eval + 1.35 * delta
            } else {
                v
            };
            sums[i] += utility;
            counts[i] += 1;
        }
    }

    let mut best_idx = 0usize;
    let mut best_val = f32::NEG_INFINITY;
    for i in 0..cand_len {
        if counts[i] == 0 {
            continue;
        }
        let score = sums[i] / (counts[i] as f32);
        if score > best_val {
            best_val = score;
            best_idx = i;
        }
    }

    Some(SolverResult {
        action: cands[best_idx],
        value: best_val,
        legal_count,
    })
}

#[inline]
fn observable_seed(state: &GameState, base: i32) -> i32 {
    let wiz = state.wizard();
    let mut h = base.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
    let mix = (i32::from(state.zone) << 24)
        ^ (i32::from(state.score) << 12)
        ^ (i32::from(state.action_counter) << 6)
        ^ (wiz.position.index() as i32)
        ^ (i32::from(wiz.health) << 18)
        ^ (i32::from(state.actor_len) << 20);
    h = h
        .wrapping_add(mix)
        .wrapping_mul(1_664_525)
        .wrapping_add(1_013_904_223);
    h
}

#[inline]
fn terminal_adjusted_eval(state: &GameState, belief: &WandBelief, rem_depth: usize) -> f32 {
    let base = evaluate(state, belief);
    match state.outcome {
        Outcome::Won => base + (rem_depth as f32) * 20.0,
        Outcome::Lost => base - (rem_depth as f32) * 20.0,
        Outcome::Playing => base,
    }
}

/// Deduplicate identical observable active `Wand`s at the root and pre-rank if needed.
fn select_root_candidates(
    state: &GameState,
    belief: &WandBelief,
    all: &[Action],
    beam_width: usize,
    rng: &mut MonkeyRng,
    out: &mut [Action; MAX_LEGAL_ACTIONS],
) -> usize {
    let rep = wand_representatives(state, belief);

    let mut dedup = [Action::Move(Direction::West); MAX_LEGAL_ACTIONS];
    let mut dlen = 0usize;
    for &act in all {
        if let Action::Cast { wand, .. } = act
            && usize::from(wand) < 5
            && rep[usize::from(wand)] != usize::from(wand)
        {
            continue;
        }
        dedup[dlen] = act;
        dlen += 1;
    }

    let root_cap = (beam_width * 2).max(12);
    if dlen <= root_cap {
        out[..dlen].copy_from_slice(&dedup[..dlen]);
        return dlen;
    }

    let w0 = sample_world(state, belief, rng);
    let w1 = sample_world(state, belief, rng);
    let mut scored = [(Action::Move(Direction::West), f32::NEG_INFINITY); MAX_LEGAL_ACTIONS];
    for (i, &act) in dedup[..dlen].iter().enumerate() {
        let must_keep = matches!(act, Action::Move(_) | Action::ChooseModal(_));
        let mut s = 0.0f32;
        for w in [&w0, &w1] {
            let mut next = *w;
            if step(&mut next, act, &mut DiscardTrace) {
                let mut nb = *belief;
                nb.observe_step(w, act, &next);
                s += evaluate(&next, &nb);
            } else {
                s -= 20_000.0;
            }
        }
        scored[i] = (act, if must_keep { s + 100_000.0 } else { s });
    }
    scored[..dlen].sort_by(|a, b| b.1.total_cmp(&a.1));
    let keep = dlen.min(root_cap);
    for i in 0..keep {
        out[i] = scored[i].0;
    }
    keep
}

/// Map each active `Wand` `0..5` to the lowest-index observably identical `Wand`.
fn wand_representatives(state: &GameState, belief: &WandBelief) -> [usize; 5] {
    let mut rep = [0usize; 5];
    for (w, slot_rep) in rep.iter_mut().enumerate() {
        *slot_rep = w;
        for prev in 0..w {
            let same = state.wands[prev].charges == state.wands[w].charges
                && belief.eliminated[prev] == belief.eliminated[w]
                && state.wands[prev]
                    .slots
                    .iter()
                    .zip(&state.wands[w].slots)
                    .all(|(a, b)| a.revealed == b.revealed && (!a.revealed || a.effect == b.effect));
            if same {
                *slot_rep = prev;
                break;
            }
        }
    }
    rep
}

/// Depth-limited single-world follow-up beam search (`ply >= 2`).
///
/// Restricts follow-up `Cast`s to wands with `>= 1` revealed slot (unless no `Move`s exist)
/// to limit branching while preserving multi-turn known-wand combos.
fn search_ply(state: &GameState, belief: &WandBelief, rem_depth: usize, beam_width: usize) -> f32 {
    let mut all = [Action::Move(Direction::West); MAX_LEGAL_ACTIONS];
    let len = legal_actions(state, &mut all);
    if len == 0 {
        return terminal_adjusted_eval(state, belief, rem_depth);
    }

    let has_moves = all[..len].iter().any(|a| matches!(a, Action::Move(_)));
    let rep = wand_representatives(state, belief);
    let mut cands = [(Action::Move(Direction::West), f32::NEG_INFINITY); MAX_LEGAL_ACTIONS];
    let mut clen = 0usize;

    for &act in &all[..len] {
        if let Action::Cast { wand, .. } = act
            && usize::from(wand) < 5
        {
            let wi = usize::from(wand);
            if rep[wi] != wi {
                continue;
            }
            if has_moves && !state.wands[wi].slots.iter().any(|s| s.revealed) {
                continue;
            }
        }
        let mut next = *state;
        if !step(&mut next, act, &mut DiscardTrace) {
            continue;
        }
        let val = if matches!(act, Action::Cast { .. }) {
            let mut nb = *belief;
            nb.observe_step(state, act, &next);
            terminal_adjusted_eval(&next, &nb, rem_depth - 1)
        } else {
            terminal_adjusted_eval(&next, belief, rem_depth - 1)
        };
        cands[clen] = (act, val);
        clen += 1;
    }

    if clen == 0 {
        return terminal_adjusted_eval(state, belief, rem_depth);
    }

    if rem_depth == 1 {
        let mut best = f32::NEG_INFINITY;
        for &(_, v) in &cands[..clen] {
            if v > best {
                best = v;
            }
        }
        return best;
    }

    cands[..clen].sort_by(|a, b| b.1.total_cmp(&a.1));
    let expand = clen.min(beam_width);
    let mut best = f32::NEG_INFINITY;
    for &(act, immediate) in &cands[..expand] {
        let mut next = *state;
        if !step(&mut next, act, &mut DiscardTrace) {
            continue;
        }
        let v = if next.outcome != Outcome::Playing {
            immediate
        } else if matches!(act, Action::Cast { .. }) {
            let mut nb = *belief;
            nb.observe_step(state, act, &next);
            0.03 * immediate + 0.97 * search_ply(&next, &nb, rem_depth - 1, beam_width)
        } else {
            0.03 * immediate + 0.97 * search_ply(&next, belief, rem_depth - 1, beam_width)
        };
        if v > best {
            best = v;
        }
    }
    best
}
