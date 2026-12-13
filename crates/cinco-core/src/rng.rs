//! Exact Monkey X (`monkey.random`) 32-bit LCG PRNG.
//!
//! Verified bit-for-bit against Cinco Paus v1.10 (`1.91`) in Oracle #003
//! (`2011974430` -> 53 calls -> `1741816473`).

/// Exact Monkey X 32-bit linear congruential generator.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct MonkeyRng {
    seed: i32,
}

impl MonkeyRng {
    const MUL: i32 = 1_664_525;
    const ADD: i32 = 1_013_904_223;

    /// Create a generator from an exact 32-bit signed Monkey X `Seed`.
    #[must_use]
    pub const fn new(seed: i32) -> Self {
        Self { seed }
    }

    /// Return the current 32-bit signed Monkey X `Seed`.
    #[must_use]
    pub const fn seed(self) -> i32 {
        self.seed
    }

    /// Advance the LCG by one step and return a uniform float in `[0.0, 1.0)`.
    ///
    /// Matches `monkey.random.Rnd()`:
    /// `Seed = Seed * 1664525 + 1013904223`
    /// `Return Float((Seed Shr 8) & $ffffff) / 16777216.0`
    #[inline]
    pub fn next_f32(&mut self) -> f32 {
        self.seed = self.seed.wrapping_mul(Self::MUL).wrapping_add(Self::ADD);
        let bits = ((self.seed as u32) >> 8) & 0x00ff_ffff;
        (bits as f32) / 16_777_216.0
    }

    /// Advance by one step and sample `[low, high)`.
    #[inline]
    pub fn next_range_f32(&mut self, low: f32, high: f32) -> f32 {
        self.next_f32() * (high - low) + low
    }

    /// Advance by one step and sample an integer in `0..len` (matches `Int(Rnd() * len)`).
    #[inline]
    pub fn next_index(&mut self, len: usize) -> usize {
        debug_assert!(len > 0);
        let idx = (self.next_f32() * (len as f32)) as usize;
        idx.min(len - 1)
    }

    /// Shuffle `slice` in place using Cinco Paus's exact forward swap loop
    /// (`For i = 0 Until len: swap(arr[i], arr[Int(Rnd() * len)])`).
    #[inline]
    pub fn shuffle<T>(&mut self, slice: &mut [T]) {
        let len = slice.len();
        for i in 0..len {
            let j = self.next_index(len);
            slice.swap(i, j);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::MonkeyRng;

    #[test]
    fn oracle_003_exact_seed_transition() {
        let mut rng = MonkeyRng::new(2_011_974_430);
        for _ in 0..53 {
            let _ = rng.next_f32();
        }
        assert_eq!(rng.seed(), 1_741_816_473);
    }
}
