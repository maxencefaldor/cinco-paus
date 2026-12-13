//! Lossless codec for Cinco Paus v1.10 (`.monkeystate`) save strings.
//!
//! Every still-unverified scalar is preserved verbatim so `decode` -> `encode`
//! is byte-for-byte lossless while each field is systematically verified against
//! the live official binary.

use std::fmt::Write;
use thiserror::Error;

/// Errors returned when decoding a `.monkeystate` string.
#[derive(Debug, Error)]
pub enum SaveError {
    #[error("expected 10 semicolon-delimited sections, got {0}")]
    SectionCount(usize),
    #[error("unexpected end of section {section} while reading {field}")]
    UnexpectedEof { section: usize, field: &'static str },
    #[error("trailing tokens in section {section}: {remaining} left")]
    TrailingTokens { section: usize, remaining: usize },
    #[error("invalid integer in section {section} ({field}): {value:?}")]
    InvalidInt {
        section: usize,
        field: &'static str,
        value: String,
    },
}

/// Complete `.monkeystate` payload (10 semicolon-delimited sections).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SaveState {
    /// Section 0: save format version (`40`) and global settings/stats (20 ints, no trailing comma).
    pub meta: Vec<i32>,
    /// Section 1: active run & board state (`None` when on the Title / Menu screen).
    pub run: Option<RunState>,
    /// Section 2: raw CSV ints (currently `[0]`).
    pub extra_2: Vec<i32>,
    /// Section 3: raw CSV ints (currently `[0]`).
    pub extra_3: Vec<i32>,
    /// Section 4: 50 discovered-ability flags (`0..=49`).
    pub discovered_abilities: [i32; 50],
    /// Section 5: 5 artifact slots (8 ints each).
    pub artifacts: [ArtifactSlot; 5],
    /// Section 6: 10 per-artifact/milestone parameters.
    pub extra_6: [i32; 10],
    /// Section 7: 2-int prefix + shuffled 10-artifact offer order.
    pub artifact_deck: [i32; 12],
    /// Section 8: raw CSV ints (currently `[0]`).
    pub extra_8: Vec<i32>,
    /// Section 9: raw CSV ints (currently `[0]`).
    pub extra_9: Vec<i32>,
}

/// Active single-game run & current 5×5 zone state (Section 1).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RunState {
    pub seed: i32,
    pub zone: i32,
    pub score: i32,
    pub gems: i32,
    pub keys: i32,
    pub entrance: (i32, i32),
    pub exit: (i32, i32),
    pub secret_door: (i32, i32),
    pub treasure_pos: (i32, i32),
    pub header_13: i32,
    pub step_counter: i32,
    pub header_15_19: [i32; 5],
    pub zone_theme: i32,
    /// Horizontal wall edges `[x][y]` for `x in 0..5`, `y in 0..6` (column-major).
    /// Values: `0` = open, `1` = wall, `2` = locked door.
    pub h_walls: [[i32; 6]; 5],
    /// Vertical wall edges `[x][y]` for `x in 0..6`, `y in 0..5` (column-major).
    /// Values: `0` = open, `1` = wall, `2` = locked door.
    pub v_walls: [[i32; 5]; 6],
    /// Per-tile pairs `(a, b)` for `x in 0..5`, `y in 0..5` (column-major).
    pub tiles: [[(i32, i32); 5]; 5],
    /// 5 active player wands + 1 extra wand record.
    pub wands: [WandRecord; 6],
    /// Scalar immediately after `entities.len()` (currently `0`).
    pub entities_flag: i32,
    pub entities: Vec<EntityRecord>,
    /// Scalar immediately after `items.len()` (currently `0`).
    pub items_flag: i32,
    pub items: Vec<ItemRecord>,
    pub post_items: [i32; 5],
    pub deck_a: Vec<i32>,
    pub remaining_themes: Vec<i32>,
    pub tail: i32,
}

/// One wand slot `(ability_id, revealed)`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WandSlot {
    pub ability_id: i32,
    pub revealed: i32,
}

/// Serialized wand record (19 fields; hue preserved as exact string for lossless round-trip).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WandRecord {
    pub slots: [WandSlot; 5],
    pub charges: i32,
    pub sprite_id: i32,
    pub rgb: [i32; 6],
    pub hue_raw: String,
}

/// Serialized entity record (11 fields: `-1` = player, `0..=4` = enemy archetypes).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EntityRecord {
    pub kind: i32,
    pub x: i32,
    pub y: i32,
    pub hp: i32,
    pub extra: [i32; 7],
}

/// Serialized board item record (`0` = key, `2`/`3`/... = treasure types).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ItemRecord {
    pub kind: i32,
    pub x: i32,
    pub y: i32,
}

/// Serialized artifact slot (8 ints in Section 5).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ArtifactSlot {
    pub fields: [i32; 5],
    pub rgb: [i32; 3],
}

struct Cursor<'a> {
    section: usize,
    tokens: &'a [&'a str],
    pos: usize,
}

impl<'a> Cursor<'a> {
    fn new(section: usize, tokens: &'a [&'a str]) -> Self {
        Self {
            section,
            tokens,
            pos: 0,
        }
    }

    fn next_str(&mut self, field: &'static str) -> Result<&'a str, SaveError> {
        let s = self
            .tokens
            .get(self.pos)
            .copied()
            .ok_or(SaveError::UnexpectedEof {
                section: self.section,
                field,
            })?;
        self.pos += 1;
        Ok(s)
    }

    fn next_i32(&mut self, field: &'static str) -> Result<i32, SaveError> {
        let raw = self.next_str(field)?;
        raw.parse::<i32>().map_err(|_| SaveError::InvalidInt {
            section: self.section,
            field,
            value: raw.to_string(),
        })
    }

    fn next_array<const N: usize>(&mut self, field: &'static str) -> Result<[i32; N], SaveError> {
        let mut out = [0; N];
        for slot in &mut out {
            *slot = self.next_i32(field)?;
        }
        Ok(out)
    }

    fn next_len_vec(&mut self, field: &'static str) -> Result<Vec<i32>, SaveError> {
        let n = usize::try_from(self.next_i32(field)?).unwrap_or(0);
        let mut out = Vec::with_capacity(n);
        for _ in 0..n {
            out.push(self.next_i32(field)?);
        }
        Ok(out)
    }

    fn finish(self) -> Result<(), SaveError> {
        let remaining = self.tokens.len().saturating_sub(self.pos);
        if remaining == 0 {
            Ok(())
        } else {
            Err(SaveError::TrailingTokens {
                section: self.section,
                remaining,
            })
        }
    }
}

fn split_tokens(raw: &str, expect_trailing_comma: bool) -> Vec<&str> {
    let trimmed = if expect_trailing_comma {
        raw.strip_suffix(',').unwrap_or(raw)
    } else {
        raw
    };
    if trimmed.is_empty() {
        Vec::new()
    } else {
        trimmed.split(',').collect()
    }
}

fn parse_i32_vec(section: usize, raw: &str, trailing_comma: bool) -> Result<Vec<i32>, SaveError> {
    let tokens = split_tokens(raw, trailing_comma);
    let mut c = Cursor::new(section, &tokens);
    let mut out = Vec::with_capacity(tokens.len());
    while c.pos < tokens.len() {
        out.push(c.next_i32("item")?);
    }
    Ok(out)
}

fn decode_wand(c: &mut Cursor<'_>) -> Result<WandRecord, SaveError> {
    let mut slots = [WandSlot {
        ability_id: 0,
        revealed: 0,
    }; 5];
    for slot in &mut slots {
        slot.ability_id = c.next_i32("wand.ability_id")?;
        slot.revealed = c.next_i32("wand.revealed")?;
    }
    Ok(WandRecord {
        slots,
        charges: c.next_i32("wand.charges")?,
        sprite_id: c.next_i32("wand.sprite_id")?,
        rgb: c.next_array::<6>("wand.rgb")?,
        hue_raw: c.next_str("wand.hue")?.to_string(),
    })
}

impl SaveState {
    /// Decode a `.monkeystate` string into structured fields.
    ///
    /// # Errors
    /// Returns [`SaveError`] if the section count, field count, or any integer token is malformed.
    pub fn decode(input: &str) -> Result<Self, SaveError> {
        let parts: Vec<&str> = input.trim().split(';').collect();
        if parts.len() != 10 {
            return Err(SaveError::SectionCount(parts.len()));
        }

        let meta = parse_i32_vec(0, parts[0], false)?;
        let run = if parts[1].is_empty() {
            None
        } else {
            Some(RunState::decode(parts[1])?)
        };
        let extra_2 = parse_i32_vec(2, parts[2], true)?;
        let extra_3 = parse_i32_vec(3, parts[3], true)?;

        let s4 = split_tokens(parts[4], true);
        let mut c4 = Cursor::new(4, &s4);
        let discovered_abilities = c4.next_array::<50>("discovered_abilities")?;
        c4.finish()?;

        let s5 = split_tokens(parts[5], true);
        let mut c5 = Cursor::new(5, &s5);
        let mut artifacts = [ArtifactSlot {
            fields: [-1; 5],
            rgb: [128; 3],
        }; 5];
        for art in &mut artifacts {
            art.fields = c5.next_array::<5>("artifact.fields")?;
            art.rgb = c5.next_array::<3>("artifact.rgb")?;
        }
        c5.finish()?;

        let s6 = split_tokens(parts[6], true);
        let mut c6 = Cursor::new(6, &s6);
        let extra_6 = c6.next_array::<10>("extra_6")?;
        c6.finish()?;

        let s7 = split_tokens(parts[7], true);
        let mut c7 = Cursor::new(7, &s7);
        let artifact_deck = c7.next_array::<12>("artifact_deck")?;
        c7.finish()?;

        let extra_8 = parse_i32_vec(8, parts[8], true)?;
        let extra_9 = parse_i32_vec(9, parts[9], true)?;

        Ok(Self {
            meta,
            run,
            extra_2,
            extra_3,
            discovered_abilities,
            artifacts,
            extra_6,
            artifact_deck,
            extra_8,
            extra_9,
        })
    }

    /// Encode back into an exact `.monkeystate` string.
    #[must_use]
    pub fn encode(&self) -> String {
        let mut out = String::with_capacity(1536);
        write_i32_slice(&mut out, &self.meta, false);
        out.push(';');
        if let Some(run) = &self.run {
            run.encode_into(&mut out);
        }
        out.push(';');
        write_i32_slice(&mut out, &self.extra_2, true);
        out.push(';');
        write_i32_slice(&mut out, &self.extra_3, true);
        out.push(';');
        write_i32_slice(&mut out, &self.discovered_abilities, true);
        out.push(';');
        for art in &self.artifacts {
            write_i32_slice(&mut out, &art.fields, true);
            write_i32_slice(&mut out, &art.rgb, true);
        }
        out.push(';');
        write_i32_slice(&mut out, &self.extra_6, true);
        out.push(';');
        write_i32_slice(&mut out, &self.artifact_deck, true);
        out.push(';');
        write_i32_slice(&mut out, &self.extra_8, true);
        out.push(';');
        write_i32_slice(&mut out, &self.extra_9, true);
        out
    }
}

impl RunState {
    fn decode(raw: &str) -> Result<Self, SaveError> {
        let tokens = split_tokens(raw, true);
        let mut c = Cursor::new(1, &tokens);

        let seed = c.next_i32("seed")?;
        let zone = c.next_i32("zone")?;
        let score = c.next_i32("score")?;
        let gems = c.next_i32("gems")?;
        let keys = c.next_i32("keys")?;
        let entrance = (c.next_i32("entrance.x")?, c.next_i32("entrance.y")?);
        let exit = (c.next_i32("exit.x")?, c.next_i32("exit.y")?);
        let secret_door = (c.next_i32("secret.x")?, c.next_i32("secret.y")?);
        let treasure_pos = (c.next_i32("treasure.x")?, c.next_i32("treasure.y")?);
        let header_13 = c.next_i32("header_13")?;
        let step_counter = c.next_i32("step_counter")?;
        let header_15_19 = c.next_array::<5>("header_15_19")?;
        let zone_theme = c.next_i32("zone_theme")?;

        let mut h_walls = [[0; 6]; 5];
        for col in &mut h_walls {
            *col = c.next_array::<6>("h_walls")?;
        }
        let mut v_walls = [[0; 5]; 6];
        for col in &mut v_walls {
            *col = c.next_array::<5>("v_walls")?;
        }
        let mut tiles = [[(-1, 0); 5]; 5];
        for col in &mut tiles {
            for cell in col {
                *cell = (c.next_i32("tile.a")?, c.next_i32("tile.b")?);
            }
        }

        let wands: [WandRecord; 6] = [
            decode_wand(&mut c)?,
            decode_wand(&mut c)?,
            decode_wand(&mut c)?,
            decode_wand(&mut c)?,
            decode_wand(&mut c)?,
            decode_wand(&mut c)?,
        ];

        let n_entities = usize::try_from(c.next_i32("n_entities")?).unwrap_or(0);
        let entities_flag = c.next_i32("entities_flag")?;
        let mut entities = Vec::with_capacity(n_entities);
        for _ in 0..n_entities {
            entities.push(EntityRecord {
                kind: c.next_i32("entity.kind")?,
                x: c.next_i32("entity.x")?,
                y: c.next_i32("entity.y")?,
                hp: c.next_i32("entity.hp")?,
                extra: c.next_array::<7>("entity.extra")?,
            });
        }

        let n_items = usize::try_from(c.next_i32("n_items")?).unwrap_or(0);
        let items_flag = c.next_i32("items_flag")?;
        let mut items = Vec::with_capacity(n_items);
        for _ in 0..n_items {
            items.push(ItemRecord {
                kind: c.next_i32("item.kind")?,
                x: c.next_i32("item.x")?,
                y: c.next_i32("item.y")?,
            });
        }

        let post_items = c.next_array::<5>("post_items")?;
        let deck_a = c.next_len_vec("deck_a")?;
        let remaining_themes = c.next_len_vec("remaining_themes")?;
        let tail = c.next_i32("tail")?;
        c.finish()?;

        Ok(Self {
            seed,
            zone,
            score,
            gems,
            keys,
            entrance,
            exit,
            secret_door,
            treasure_pos,
            header_13,
            step_counter,
            header_15_19,
            zone_theme,
            h_walls,
            v_walls,
            tiles,
            wands,
            entities_flag,
            entities,
            items_flag,
            items,
            post_items,
            deck_a,
            remaining_themes,
            tail,
        })
    }

    fn encode_into(&self, out: &mut String) {
        let header = [
            self.seed,
            self.zone,
            self.score,
            self.gems,
            self.keys,
            self.entrance.0,
            self.entrance.1,
            self.exit.0,
            self.exit.1,
            self.secret_door.0,
            self.secret_door.1,
            self.treasure_pos.0,
            self.treasure_pos.1,
            self.header_13,
            self.step_counter,
        ];
        write_i32_slice(out, &header, true);
        write_i32_slice(out, &self.header_15_19, true);
        push_i32(out, self.zone_theme);

        for col in &self.h_walls {
            write_i32_slice(out, col, true);
        }
        for col in &self.v_walls {
            write_i32_slice(out, col, true);
        }
        for col in &self.tiles {
            for &(a, b) in col {
                push_i32(out, a);
                push_i32(out, b);
            }
        }
        for w in &self.wands {
            for s in &w.slots {
                push_i32(out, s.ability_id);
                push_i32(out, s.revealed);
            }
            push_i32(out, w.charges);
            push_i32(out, w.sprite_id);
            write_i32_slice(out, &w.rgb, true);
            out.push_str(&w.hue_raw);
            out.push(',');
        }

        push_i32(out, self.entities.len() as i32);
        push_i32(out, self.entities_flag);
        for e in &self.entities {
            push_i32(out, e.kind);
            push_i32(out, e.x);
            push_i32(out, e.y);
            push_i32(out, e.hp);
            write_i32_slice(out, &e.extra, true);
        }

        push_i32(out, self.items.len() as i32);
        push_i32(out, self.items_flag);
        for item in &self.items {
            push_i32(out, item.kind);
            push_i32(out, item.x);
            push_i32(out, item.y);
        }

        write_i32_slice(out, &self.post_items, true);
        push_i32(out, self.deck_a.len() as i32);
        write_i32_slice(out, &self.deck_a, true);
        push_i32(out, self.remaining_themes.len() as i32);
        write_i32_slice(out, &self.remaining_themes, true);
        push_i32(out, self.tail);
    }
}

fn push_i32(out: &mut String, v: i32) {
    let _ = write!(out, "{v},");
}

fn write_i32_slice(out: &mut String, vals: &[i32], trailing_comma: bool) {
    for (i, v) in vals.iter().enumerate() {
        if i > 0 {
            out.push(',');
        }
        let _ = write!(out, "{v}");
    }
    if trailing_comma && !vals.is_empty() {
        out.push(',');
    }
}

#[cfg(test)]
mod tests {
    use super::SaveState;

    const ZONE3_SAMPLE: &str = include_str!("../../../spec/oracle_cases/oracle_005_zone3_state.txt");

    #[test]
    fn roundtrip_zone3_lossless() {
        let raw = ZONE3_SAMPLE.trim();
        let parsed = SaveState::decode(raw).expect("decode zone 3");
        let run = parsed.run.as_ref().expect("active run");
        assert_eq!(run.seed, -371_068_190);
        assert_eq!(run.zone, 2);
        assert_eq!(run.entities.len(), 6);
        assert_eq!(run.items.len(), 2);
        assert_eq!(parsed.encode(), raw);
    }
}
