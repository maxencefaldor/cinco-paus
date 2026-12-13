# `.monkeystate` Verified Format Map (v1.10 / `1.91`)

Verified via Oracle #001–#006 and round-trip tested byte-for-byte in `crates/cinco-oracle/src/save.rs`.

## Top-Level Structure (10 Semicolon-Delimited Sections)

| Section | Trailing `,` | Contents | Status |
|---:|---|---|---|
| 0 | No | 20 ints: save version (`40`) + meta/stats/settings/mode flags | `[PARTIAL]` |
| 1 | Yes (or empty) | Active run state (`""` when on Title / Main Menu after game over/win) | `[VERIFIED: #001..#005]` |
| 2 | Yes | Variable CSV list (currently `0`) | `[OPEN]` |
| 3 | Yes | Variable CSV list (currently `0`) | `[OPEN]` |
| 4 | Yes | 50 binary flags (`0..=49`): ever-discovered wand abilities (drives `?` Help display) | `[VERIFIED: #001, Help]` |
| 5 | Yes | 5 Artifact slots × 8 ints (`[f0..f4, r, g, b]`) | `[PARTIAL]` |
| 6 | Yes | 10 ints (per-artifact / milestone parameters) | `[OPEN]` |
| 7 | Yes | 12 ints: 2-int prefix + shuffled permutation of `0..=9` (10-Artifact deck) | `[PARTIAL]` |
| 8 | Yes | Variable CSV list (currently `0`) | `[OPEN]` |
| 9 | Yes | Variable CSV list (currently `0`) | `[OPEN]` |

## Section 1 (`RunState`) Exact Layout

1. **Header (`[0..=20]`, 21 ints):**
   - `[0]`: 32-bit signed Monkey X PRNG `Seed` (`seed = seed * 1664525 + 1013904223`, wall-clock deterministic `[VERIFIED: #003, #006]`)
   - `[1]`: `zone` (`0..=4` for Zones 1–5)
   - `[2]`: `score` (`pontos`)
   - `[3]`: `gems` (`0..=4` filled circles at bottom)
   - `[4]`: `keys` (`0..=5`)
   - `[5..=6]`: `entrance` `(x, y)` (e.g. `(3, -1)` top, `(5, 4)` right)
   - `[7..=8]`: `exit` `(x, y)` (e.g. `(-1, 4)` left, `(1, 5)` bottom)
   - `[9..=10]`: `secret_door` `(x, y)` (`(-4, -4)` when absent)
   - `[11..=12]`: `treasure_pos` `(x, y)` (locked treasure tile)
   - `[13]`: `header_13` (`[OPEN]`)
   - `[14]`: `step_counter` (decremented `16 -> 15` on 1 move, `24` on fresh Zone 3)
   - `[15..=19]`: `header_15_19` (`[0, -1, -1, 0, 0]`, `[OPEN]`)
   - `[20]`: `zone_theme` (popped from `remaining_themes`; matches zone tileset & treasure kind)
2. **Horizontal Walls (`[21..=50]`, 30 ints):** `h_walls[x][y]` (`x in 0..5`, `y in 0..6`, column-major; `0`=open, `1`=wall, `2`=locked door).
3. **Vertical Walls (`[51..=80]`, 30 ints):** `v_walls[x][y]` (`x in 0..6`, `y in 0..5`, column-major; `0`=open, `1`=wall, `2`=locked door).
4. **Tiles (`[81..=130]`, 50 ints):** `tiles[x][y] = (a, b)` (`x in 0..5`, `y in 0..5`, column-major; `(-1, 0)` normal empty floor).
5. **Wands (`[131..=244]`, 6 × 19 = 114 fields):** 5 active wands + 1 extra wand record; each = 5×`(ability_id, revealed)`, `charges`, `sprite_id`, 6 RGB bytes `(base, cur)` × 3, `hue_raw` float.
6. **Entities (`[245..]`):** `n_entities`, `entities_flag` (`0`), then `n_entities` × 11 ints `[kind, x, y, hp, extra[7]]` where `kind = -1` Player, `0` Shrimp, `1` Ghost, `2` Lizard, `3` Frog, `4` Rooster.
7. **Items:** `n_items`, `items_flag` (`0`), then `n_items` × 3 ints `[kind, x, y]` where `kind = 0` Key, `1` Gem, `2` Potion/Perfume, `3` Book, `4` Chest.
8. **Tail:** `post_items[5]`, length-prefixed `deck_a`, length-prefixed `remaining_themes`, final `tail` scalar.
