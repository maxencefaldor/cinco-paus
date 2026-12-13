# Initial `.monkeystate` Capture & Preliminary Structural Map

Captured from `/Users/mf1022/Library/Containers/com.mightyvision.cinco/Data/Library/Preferences/com.mightyvision.cinco.plist` on `2026-12-13` (backup preserved at `spec/oracle_cases/initial_save_backup.plist`).

## Top-Level Format

The `.monkeystate` value is a **plain-text, semicolon-delimited (`;`) sequence of 10 comma-separated sections** (no encryption, no obvious hash/signature suffix — editability to be verified in Oracle Test #001).

### Raw Sections

| Index | Length (fields) | Raw Preview / Structure | Preliminary Hypothesis (`[HYPOTHESIS]` until Oracle-verified) |
|---:|---:|---|---|
| 0 | 20 | `40,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,5,0,0` | Save format version (`40`) + meta/stats/settings/options |
| 1 | 308 | Starts with `2011974430,1,3,1,0,3,...` | **Active run state**: 32-bit PRNG seed (`2011974430`), zone/player/grid, 25 tile/item entries, **6 wand blocks** (5× `(ability_id, revealed_flag)`, charges, sprite, 6 RGB bytes, float hue), enemy/entity records |
| 2 | 1 | `0,` | Length-prefixed list (currently 0 items) |
| 3 | 1 | `0,` | Length-prefixed list (currently 0 items) |
| 4 | 50 | `1,1,0,1,0,1,0,1,1,0,...` (50 binary flags) | 50-element boolean table (likely ability/encounter/meta flags or 50-game structure) |
| 5 | 40 | 5 × `(-1,-1,-1,-1,-1,128,128,128)` | **5 Artifact slots** (`id`, upgrades/state, RGB color) |
| 6 | 10 | `6,27,59,90,4,92,43,0,73,86,` | 10 per-artifact / per-milestone parameters |
| 7 | 12 | `0,0,7,8,1,0,6,2,5,9,3,4,` | Prefix `0,0` + permutation of `0..9` (likely shuffled Artifact offer deck!) |
| 8 | 1 | `0,` | Length-prefixed list or scalar (currently 0) |
| 9 | 1 | `0,` | Length-prefixed list or scalar (currently 0) |

## Wand Block Pattern Spotted in Section 1

Six consecutive 19-field records appear inside Section 1, each matching:
`[a0, r0, a1, r1, a2, r2, a3, r3, a4, r4, charges?, sprite?, c0, c1, c2, c3, c4, c5, hue_float]`

```text
Block 0: ( 7,1) (42,1) (38,0) (49,1) ( 0,5) | ... | 211,43,243,48,128,29 | 128.0   (note: alignment offset check needed!)
Block 1: (40,0) (36,1) ( 6,0) ( 9,0) (30,1) | 1,1 | 236,233,168,165,111,108 | 199.0
Block 2: (42,1) (22,1) (26,1) ( 2,0) (44,1) | 1,9 | 201,191,156,146,228,218 | 270.0
Block 3: (41,0) (17,1) ( 3,1) ( 2,0) (46,1) | 1,3 | 253,250,164,161,202,199 | 341.0
Block 4: ( 7,1) ( 3,1) (43,1) ( 8,1) (31,0) | 0,7 | 114, 27,150, 33,251, 49 |  52.0
Block 5: (10,0) (46,0) (17,0) ( 8,0) ( 7,0) | 2,4 | 148, 32,242, 48,178, 37 | 355.0
```

Note how the first five hues step by `+71.0° mod 360` (`128.0 → 199.0 → 270.0 → 341.0 → 52.0`), confirming **5 active player wands + 1 extra wand record** (`355.0`), and ability IDs in this sample span up to `49`!

## Next Verification Experiments (Phase 1A)
1. **Oracle #001 (Screenshot Alignment):** Open `CincoPaus.app`, capture screenshot of this exact saved board, and map every integer in Section 1 to the visible 5×5 board, player, enemies, and 5 wands.
2. **Oracle #002 (Editability & Checksum Test):** Back up plist, edit one safe field in `.monkeystate`, relaunch `CincoPaus.app`, screenshot, and confirm whether the edited state loads cleanly with no checksum rejection.
3. **Oracle #003 (PRNG Verification):** Take one deterministic action that calls RNG, diff `seed_before` vs `seed_after`, and test against Monkey X's 32-bit LCG (`Seed = Seed * 1664525 + 1013904223`).
