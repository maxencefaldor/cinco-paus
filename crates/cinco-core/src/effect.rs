//! Canonical 50 `Wand` `Effect`s (`0..=49`) and exact `Wand` slot sampling.
//!
//! Verified bit-for-bit against Cinco Paus v1.10 (`1.91`) across Oracle #011–#038
//! (`spec/traces/wand_sampling.jsonl`).

use crate::MonkeyRng;

/// Canonical *Cinco Paus* v1.10 `Wand` `Effect` ID (`0..=49`).
///
/// Discriminants match `.monkeystate` integer IDs and `spec/tables/effects.toml`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
#[repr(u8)]
pub enum Effect {
    Attack = 0,
    Fire = 1,
    Debris = 2,
    Explosion = 3,
    Password = 4,
    ShrimpCocktail = 5,
    Mask = 6,
    LizardDeath = 7,
    FrogDeath = 8,
    RoosterDeath = 9,
    FinishOff = 10,
    Goliath = 11,
    OddAndEven = 12,
    ExactTarget = 13,
    Blood = 14,
    NewShrimp = 15,
    EarthHeal = 16,
    StrongRightArm = 17,
    Energy = 18,
    LeftRoot = 19,
    Teleport = 20,
    TeleportOther = 21,
    Sleep = 22,
    Polymorph = 23,
    Duplicate = 24,
    Drain = 25,
    Toxic = 26,
    TimeWarp = 27,
    TheMirror = 28,
    Additional = 29,
    Build = 30,
    Demolition = 31,
    TheExit = 32,
    Thorns = 33,
    Savings = 34,
    Collection = 35,
    LostTreasure = 36,
    HiddenTreasure = 37,
    ThePillar = 38,
    Golden = 39,
    Penetration = 40,
    Wrap = 41,
    Reflection = 42,
    ShortBeam = 43,
    Instant = 44,
    Protect = 45,
    Identify = 46,
    Forget = 47,
    ExpensiveKill = 48,
    TheEarthquake = 49,
}

impl Effect {
    /// Total number of `Wand` `Effect`s in *Cinco Paus* v1.10.
    pub const COUNT: usize = 50;

    /// Convert a raw integer ID (`0..=49`) into an [`Effect`].
    #[must_use]
    pub const fn from_u8(id: u8) -> Option<Self> {
        match id {
            0 => Some(Self::Attack),
            1 => Some(Self::Fire),
            2 => Some(Self::Debris),
            3 => Some(Self::Explosion),
            4 => Some(Self::Password),
            5 => Some(Self::ShrimpCocktail),
            6 => Some(Self::Mask),
            7 => Some(Self::LizardDeath),
            8 => Some(Self::FrogDeath),
            9 => Some(Self::RoosterDeath),
            10 => Some(Self::FinishOff),
            11 => Some(Self::Goliath),
            12 => Some(Self::OddAndEven),
            13 => Some(Self::ExactTarget),
            14 => Some(Self::Blood),
            15 => Some(Self::NewShrimp),
            16 => Some(Self::EarthHeal),
            17 => Some(Self::StrongRightArm),
            18 => Some(Self::Energy),
            19 => Some(Self::LeftRoot),
            20 => Some(Self::Teleport),
            21 => Some(Self::TeleportOther),
            22 => Some(Self::Sleep),
            23 => Some(Self::Polymorph),
            24 => Some(Self::Duplicate),
            25 => Some(Self::Drain),
            26 => Some(Self::Toxic),
            27 => Some(Self::TimeWarp),
            28 => Some(Self::TheMirror),
            29 => Some(Self::Additional),
            30 => Some(Self::Build),
            31 => Some(Self::Demolition),
            32 => Some(Self::TheExit),
            33 => Some(Self::Thorns),
            34 => Some(Self::Savings),
            35 => Some(Self::Collection),
            36 => Some(Self::LostTreasure),
            37 => Some(Self::HiddenTreasure),
            38 => Some(Self::ThePillar),
            39 => Some(Self::Golden),
            40 => Some(Self::Penetration),
            41 => Some(Self::Wrap),
            42 => Some(Self::Reflection),
            43 => Some(Self::ShortBeam),
            44 => Some(Self::Instant),
            45 => Some(Self::Protect),
            46 => Some(Self::Identify),
            47 => Some(Self::Forget),
            48 => Some(Self::ExpensiveKill),
            49 => Some(Self::TheEarthquake),
            _ => None,
        }
    }

    /// Return the canonical numeric ID (`0..=49`).
    #[must_use]
    #[inline]
    pub const fn id(self) -> usize {
        self as usize
    }

    /// Return the 64-bit mask bit for this `Effect`.
    #[must_use]
    #[inline]
    pub(crate) const fn bit(self) -> u64 {
        1u64 << (self as u8)
    }
}

const fn mask(ids: &[u8]) -> u64 {
    let mut m = 0u64;
    let mut i = 0;
    while i < ids.len() {
        m |= 1u64 << ids[i];
        i += 1;
    }
    m
}

/// Directed `HardBan(earlier, later)` adjacency bitmasks: bit `later` in `HARDBAN[earlier]`
/// forbids `later` from appearing in any slot below `earlier`.
const HARDBAN: [u64; Effect::COUNT] = {
    let mut t = [0u64; Effect::COUNT];
    // General beam attacks (Attack, Password)
    t[0] = mask(&[5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 25, 28]);
    t[4] = mask(&[5, 6, 7, 8, 9, 11, 12, 13, 14, 25, 28]);

    // Area / positional damage vs movers-away
    t[1] = mask(&[21, 27]);
    t[3] = mask(&[21]);
    t[33] = mask(&[21, 27]);

    // Conditional kills: all forbid Drain (25) and The Mirror (28);
    // Finish Off (10) forbids Password (4); Shrimp-killing (12, 13, 14) forbid Shrimp Cocktail (5);
    // Odd and Even (12) <-> Short Beam (43).
    t[5] = mask(&[25, 28]);
    t[7] = mask(&[25, 28]);
    t[8] = mask(&[25, 28]);
    t[9] = mask(&[25, 28]);
    t[10] = mask(&[4, 25, 28]);
    t[11] = mask(&[25, 28]);
    t[12] = mask(&[5, 25, 28, 43]);
    t[13] = mask(&[5, 25, 28]);
    t[14] = mask(&[5, 25, 28]);
    t[49] = mask(&[25, 28]);

    // Friendly Ghost vs indiscriminate Attack
    t[6] = mask(&[0]);

    // End-of-beam collision & Shrimp creation
    t[15] = mask(&[3, 20, 24]);
    t[20] = mask(&[3, 15]);

    // Movers-away (Teleport Other, Time Warp)
    t[21] = mask(&[
        0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 22, 23, 24, 25, 26, 27, 28, 35, 48, 49,
    ]);
    t[27] = mask(&[
        0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 21, 22, 23, 24, 25, 26, 28, 35, 48, 49,
    ]);

    // Incapacitators / full-kill-first (Sleep, Polymorph, Toxic, Expensive Kill).
    // `[VERIFIED: adv_eff_tp_then_forget, P4 7/7 seeds]`: `Sleep (22)` does NOT hard-ban `Drain (25)`,
    // whereas `Duplicate (24)` DOES hard-ban `Drain (25)`.
    t[22] = mask(&[0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 48, 49]);
    t[23] = mask(&[0, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 49]);
    t[26] = mask(&[0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 48, 49]);
    t[48] = mask(&[0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 25, 28, 49]);

    // Drain (25) -> Polymorph (23)
    t[25] = mask(&[23]);

    // Treasure-economy clique {18, 24, 36, 37, 38, 39} + Collection (35) + movers/poly
    t[18] = mask(&[24, 36, 37, 38, 39]);
    t[24] = mask(&[18, 25, 26, 36, 37, 38, 39]);
    t[35] = mask(&[24]);
    t[36] = mask(&[18, 21, 23, 24, 27, 35, 37, 38, 39]);
    t[37] = mask(&[18, 21, 23, 24, 27, 35, 36, 38, 39]);
    t[38] = mask(&[18, 24, 35, 36, 37, 39]);
    t[39] = mask(&[18, 24, 35, 36, 37, 38]);

    // Structural & beam-modifier exclusions
    t[31] = mask(&[38]);
    t[40] = mask(&[42]);
    t[41] = mask(&[42]);
    t[42] = mask(&[40, 41]);
    t[43] = mask(&[12]);
    t[44] = mask(&[29]);
    t[46] = mask(&[47]);
    t
};

/// Directed `SoftBan(earlier, later)` adjacency bitmasks (44 directed edges total).
///
/// Each matching `(earlier, later)` edge ALWAYS draws `Rnd()` during candidate filtering
/// (even when `ok` is already `false`, e.g. shadowed edges `21->23` and `27->23`),
/// rejecting the candidate unless `Rnd() < 1.0 / 3.0`.
const SOFTBAN: [u64; Effect::COUNT] = {
    let mut t = [0u64; Effect::COUNT];
    // 10 symmetric pairs (20 edges)
    t[3] |= mask(&[33]);
    t[33] |= mask(&[3]);
    t[5] |= mask(&[11, 15]);
    t[11] |= mask(&[5, 16]);
    t[15] |= mask(&[5]);
    t[16] |= mask(&[11]);
    t[20] |= mask(&[36, 37]);
    t[36] |= mask(&[20]);
    t[37] |= mask(&[20]);
    t[21] |= mask(&[23]); // shadowed by HARDBAN[21]
    t[23] |= mask(&[21, 24, 27, 48]);
    t[24] |= mask(&[23]);
    t[27] |= mask(&[23]); // shadowed by HARDBAN[27]
    t[48] |= mask(&[23]);

    // 24 directed edges
    t[6] |= mask(&[12, 13, 14, 22]);
    t[22] |= mask(&[6]);
    t[23] |= mask(&[11, 28, 35]);
    t[24] |= mask(&[0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 22, 48]);
    t[28] |= mask(&[24]);
    t[35] |= mask(&[11]);
    t
};

/// Effects that qualify to unlock `Effect::Golden` (`39`) in slot `4`.
///
/// Every direct/indirect damage or kill effect except `RoosterDeath` (`9`, since Roosters
/// already carry treasure). Because the official v1.10 loop overwrites its Golden-eligibility
/// flag on each slot `i > y`, only `slots[4]` determines eligibility when `slot_idx < 4`.
const GOLDEN_UNLOCK: u64 = mask(&[
    0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 26, 28, 29, 33, 48, 49,
]);

const fn transpose_masks(src: &[u64; Effect::COUNT]) -> [u64; Effect::COUNT] {
    let mut dst = [0u64; Effect::COUNT];
    let mut i = 0;
    while i < Effect::COUNT {
        let mut j = 0;
        while j < Effect::COUNT {
            if (src[i] & (1u64 << j)) != 0 {
                dst[j] |= 1u64 << i;
            }
            j += 1;
        }
        i += 1;
    }
    dst
}

const HARDBAN_IN: [u64; Effect::COUNT] = transpose_masks(&HARDBAN);
const SOFTBAN_IN: [u64; Effect::COUNT] = transpose_masks(&SOFTBAN);

/// Check whether `(earlier, later)` is a directed `HardBan`.
#[must_use]
#[inline]
pub const fn is_hard_ban(earlier: Effect, later: Effect) -> bool {
    (HARDBAN[earlier.id()] & later.bit()) != 0
}

/// Check whether `(earlier, later)` is a directed `SoftBan`.
#[must_use]
#[inline]
pub const fn is_soft_ban(earlier: Effect, later: Effect) -> bool {
    (SOFTBAN[earlier.id()] & later.bit()) != 0
}

/// Bitmask of `Effect`s forbidden AFTER `earlier` (`HardBan(earlier, * )`).
#[must_use]
#[inline]
pub const fn hard_ban_after(earlier: Effect) -> u64 {
    HARDBAN[earlier.id()]
}

/// Bitmask of `Effect`s forbidden BEFORE `later` (`HardBan(*, later)`).
#[must_use]
#[inline]
pub const fn hard_ban_before(later: Effect) -> u64 {
    HARDBAN_IN[later.id()]
}

/// Bitmask of `Effect`s soft-banned AFTER `earlier` (`SoftBan(earlier, *)`).
#[must_use]
#[inline]
pub const fn soft_ban_after(earlier: Effect) -> u64 {
    SOFTBAN[earlier.id()]
}

/// Maximum copies of `effect` permitted across the 5 active `Wand`s (`wands[0..5]`)
/// during fresh `Game` generation (`wands[5]` *Varinha Pessoal* is sampled independently).
#[must_use]
#[inline]
pub const fn max_cross_wand_copies(effect: Effect) -> u8 {
    match effect {
        Effect::Attack => 3,
        Effect::Password
        | Effect::RoosterDeath
        | Effect::Duplicate
        | Effect::Drain
        | Effect::TimeWarp
        | Effect::TheExit
        | Effect::Thorns
        | Effect::Identify
        | Effect::Forget
        | Effect::TheEarthquake => 1,
        _ => 2,
    }
}

/// Bitmask of `Effect`s soft-banned BEFORE `later` (`SoftBan(*, later)`).
#[must_use]
#[inline]
pub const fn soft_ban_before(later: Effect) -> u64 {
    SOFTBAN_IN[later.id()]
}

/// Sample a replacement `Effect` for `slots[slot_idx]` (exact `Effect::Forget` / v1.10 logic).
///
/// Preserves exact `MonkeyRng` consumption, including non-short-circuiting `SoftBan` rolls.
#[must_use]
pub fn sample_slot(
    rng: &mut MonkeyRng,
    slots: [Effect; 5],
    slot_idx: usize,
    has_upgraded_animals: bool,
) -> Effect {
    debug_assert!(slot_idx < 5);
    let allow_golden = slot_idx < 4 && (GOLDEN_UNLOCK & slots[4].bit()) != 0;

    let mut pool = [Effect::Attack; Effect::COUNT];
    let mut len = 0usize;

    for raw in 0..Effect::COUNT {
        let Some(cand) = Effect::from_u8(raw as u8) else {
            unreachable!();
        };
        let mut ok = true;
        if cand == Effect::Drain && !has_upgraded_animals {
            ok = false;
        }
        if cand == Effect::Additional && slot_idx == 0 {
            ok = false;
        }
        if cand == Effect::Golden && !allow_golden {
            ok = false;
        }

        for (i, &other) in slots.iter().enumerate() {
            if cand == other {
                ok = false;
            }
            if i == slot_idx {
                continue;
            }
            let (earlier, later) = if i < slot_idx {
                (other, cand)
            } else {
                (cand, other)
            };
            if is_hard_ban(earlier, later) {
                ok = false;
            }
            if is_soft_ban(earlier, later) && rng.next_f32() >= 1.0_f32 / 3.0_f32 {
                ok = false;
            }
        }

        if ok {
            pool[len] = cand;
            len += 1;
        }
    }

    pool[rng.next_index(len)]
}
