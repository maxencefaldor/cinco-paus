//! Lossless codec for Cinco Paus v1.10 (`.monkeystate`) save strings.
//!
//! Canonical terminology follows `AGENTS.md`: `Game`, `Zone`, `Wizard`, `Animal`,
//! `Item`, `Wand`, `Effect`, `Charge`, `Artifact`, `Wall`, `Lock`, `Door`.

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
    /// Section 1: active `Game` & current `Zone` state (`None` when on the Title Menu).
    pub game: Option<GameSave>,
    /// Section 2: raw CSV ints (currently `[0]`).
    pub extra_2: Vec<i32>,
    /// Section 3: raw CSV ints (currently `[0]`).
    pub extra_3: Vec<i32>,
    /// Section 4: 50 discovered-`Effect` flags (`0..=49`).
    pub discovered_effects: [i32; 50],
    /// Section 5: 5 `Artifact` slots (8 ints each).
    pub artifacts: [ArtifactSlot; 5],
    /// Section 6: 10 per-artifact/milestone parameters.
    pub extra_6: [i32; 10],
    /// Section 7: 2-int prefix + shuffled 10-`Artifact` offer deck (`0..=9`).
    pub artifact_deck: [i32; 12],
    /// Section 8: raw CSV ints (currently `[0]`).
    pub extra_8: Vec<i32>,
    /// Section 9: raw CSV ints (currently `[0]`).
    pub extra_9: Vec<i32>,
}

/// Active `Game` and current 5×5 `Zone` state (Section 1).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GameSave {
    pub seed: i32,
    pub zone: i32,
    pub score: i32,
    pub gems: i32,
    pub keys: i32,
    pub entrance: (i32, i32),
    pub exit: (i32, i32),
    pub secret_door: (i32, i32),
    pub treasure_position: (i32, i32),
    pub header_13: i32,
    pub action_counter: i32,
    pub header_15_19: [i32; 5],
    pub zone_theme: i32,
    /// Horizontal edges `[x][y]` for `x in 0..5`, `y in 0..6` (column-major).
    /// Values: `0` = open, `1` = `Wall`, `2` = `Lock`.
    pub h_walls: [[i32; 6]; 5],
    /// Vertical edges `[x][y]` for `x in 0..6`, `y in 0..5` (column-major).
    /// Values: `0` = open, `1` = `Wall`, `2` = `Lock`.
    pub v_walls: [[i32; 5]; 6],
    /// Per-tile pairs `(a, b)` for `x in 0..5`, `y in 0..5` (column-major).
    pub tiles: [[(i32, i32); 5]; 5],
    /// 5 active `Wand`s (`0..=4`) + 1 extra `Wand` (`5`, *Varinha Pessoal*).
    pub wands: [WandSave; 6],
    /// Active actors in the current `Zone` (`Wizard` + `Animal`s).
    pub actors: Vec<ActorSave>,
    /// Actors sent to the next `Zone` via `Effect 27` (*Urdidura do Tempo*).
    pub warped_actors: Vec<ActorSave>,
    /// Active floor `Item`s in the current `Zone`.
    pub items: Vec<ItemSave>,
    /// Floor `Item`s sent to the next `Zone` via `Effect 27` (*Urdidura do Tempo*).
    pub warped_items: Vec<ItemSave>,
    /// Active `Artifact` slot indices (`0..5` into Section 5) currently available in the HUD tray.
    pub active_artifacts: Vec<i32>,
    /// Pending modal parameters `[offer_a, offer_b, upgrade_slot, modal_type]`.
    pub modal: [i32; 4],
    pub deck_a: Vec<i32>,
    pub remaining_themes: Vec<i32>,
    pub tail: i32,
}

/// One `Wand` slot `(effect, revealed)`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WandSlot {
    pub effect: i32,
    pub revealed: i32,
}

/// Serialized `Wand` record (19 fields; hue preserved verbatim for lossless round-trip).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WandSave {
    pub slots: [WandSlot; 5],
    pub charges: i32,
    pub sprite: i32,
    pub rgb: [i32; 6],
    pub hue_raw: String,
}

/// Serialized actor record (11 fields: `-1` = `Wizard`, `0..=4` = `Animal`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ActorSave {
    pub kind: i32,
    pub x: i32,
    pub y: i32,
    pub health: i32,
    pub extra: [i32; 7],
}

/// Serialized floor `Item` record (`0` = Key, `1` = Gem, `2` = Potion, `3` = Book, `4` = Chest).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ItemSave {
    pub kind: i32,
    pub x: i32,
    pub y: i32,
}

/// Serialized `Artifact` slot (8 ints in Section 5).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ArtifactSlot {
    pub fields: [i32; 5],
    pub rgb: [i32; 3],
}

struct Cursor<'a> {
    section: usize,
    tokens: &'a [&'a str],
    position: usize,
}

impl<'a> Cursor<'a> {
    fn new(section: usize, tokens: &'a [&'a str]) -> Self {
        Self {
            section,
            tokens,
            position: 0,
        }
    }

    fn next_str(&mut self, field: &'static str) -> Result<&'a str, SaveError> {
        let s = self
            .tokens
            .get(self.position)
            .copied()
            .ok_or(SaveError::UnexpectedEof {
                section: self.section,
                field,
            })?;
        self.position += 1;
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

    fn next_length_prefixed_vec(&mut self, field: &'static str) -> Result<Vec<i32>, SaveError> {
        let count = usize::try_from(self.next_i32(field)?).unwrap_or(0);
        let mut out = Vec::with_capacity(count);
        for _ in 0..count {
            out.push(self.next_i32(field)?);
        }
        Ok(out)
    }

    fn finish(self) -> Result<(), SaveError> {
        let remaining = self.tokens.len().saturating_sub(self.position);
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
    let mut cursor = Cursor::new(section, &tokens);
    let mut out = Vec::with_capacity(tokens.len());
    while cursor.position < tokens.len() {
        out.push(cursor.next_i32("item")?);
    }
    Ok(out)
}

fn decode_wand(cursor: &mut Cursor<'_>) -> Result<WandSave, SaveError> {
    let mut slots = [WandSlot {
        effect: 0,
        revealed: 0,
    }; 5];
    for slot in &mut slots {
        slot.effect = cursor.next_i32("wand.effect")?;
        slot.revealed = cursor.next_i32("wand.revealed")?;
    }
    Ok(WandSave {
        slots,
        charges: cursor.next_i32("wand.charges")?,
        sprite: cursor.next_i32("wand.sprite")?,
        rgb: cursor.next_array::<6>("wand.rgb")?,
        hue_raw: cursor.next_str("wand.hue")?.to_string(),
    })
}

fn decode_actors(cursor: &mut Cursor<'_>, count: usize) -> Result<Vec<ActorSave>, SaveError> {
    let mut out = Vec::with_capacity(count);
    for _ in 0..count {
        out.push(ActorSave {
            kind: cursor.next_i32("actor.kind")?,
            x: cursor.next_i32("actor.x")?,
            y: cursor.next_i32("actor.y")?,
            health: cursor.next_i32("actor.health")?,
            extra: cursor.next_array::<7>("actor.extra")?,
        });
    }
    Ok(out)
}

fn decode_items(c: &mut Cursor<'_>, n: usize) -> Result<Vec<ItemSave>, SaveError> {
    let mut out = Vec::with_capacity(n);
    for _ in 0..n {
        out.push(ItemSave {
            kind: c.next_i32("item.kind")?,
            x: c.next_i32("item.x")?,
            y: c.next_i32("item.y")?,
        });
    }
    Ok(out)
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
        let game = if parts[1].is_empty() {
            None
        } else {
            Some(GameSave::decode(parts[1])?)
        };
        let extra_2 = parse_i32_vec(2, parts[2], true)?;
        let extra_3 = parse_i32_vec(3, parts[3], true)?;

        let s4 = split_tokens(parts[4], true);
        let mut c4 = Cursor::new(4, &s4);
        let discovered_effects = c4.next_array::<50>("discovered_effects")?;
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
            game,
            extra_2,
            extra_3,
            discovered_effects,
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
        if let Some(game) = &self.game {
            game.encode_into(&mut out);
        }
        out.push(';');
        write_i32_slice(&mut out, &self.extra_2, true);
        out.push(';');
        write_i32_slice(&mut out, &self.extra_3, true);
        out.push(';');
        write_i32_slice(&mut out, &self.discovered_effects, true);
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

    /// Return a copy with wall-clock visual-only fields (`rgb`, `hue_raw`) zeroed
    /// for exact deterministic gameplay comparisons.
    #[must_use]
    pub fn normalized(&self) -> Self {
        let mut copy = self.clone();
        if let Some(game) = &mut copy.game {
            for wand in &mut game.wands {
                wand.rgb = [0; 6];
                wand.hue_raw.clear();
            }
        }
        copy
    }
}

impl GameSave {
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
        let treasure_position = (c.next_i32("treasure.x")?, c.next_i32("treasure.y")?);
        let header_13 = c.next_i32("header_13")?;
        let action_counter = c.next_i32("action_counter")?;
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

        let wands: [WandSave; 6] = [
            decode_wand(&mut c)?,
            decode_wand(&mut c)?,
            decode_wand(&mut c)?,
            decode_wand(&mut c)?,
            decode_wand(&mut c)?,
            decode_wand(&mut c)?,
        ];

        let actor_count = usize::try_from(c.next_i32("actor_count")?).unwrap_or(0);
        let warped_actor_count = usize::try_from(c.next_i32("warped_actor_count")?).unwrap_or(0);
        let actors = decode_actors(&mut c, actor_count)?;
        let warped_actors = decode_actors(&mut c, warped_actor_count)?;

        let item_count = usize::try_from(c.next_i32("item_count")?).unwrap_or(0);
        let warped_item_count = usize::try_from(c.next_i32("warped_item_count")?).unwrap_or(0);
        let items = decode_items(&mut c, item_count)?;
        let warped_items = decode_items(&mut c, warped_item_count)?;

        let active_artifacts = c.next_length_prefixed_vec("active_artifacts")?;
        let modal = c.next_array::<4>("modal")?;
        let deck_a = c.next_length_prefixed_vec("deck_a")?;
        let remaining_themes = c.next_length_prefixed_vec("remaining_themes")?;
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
            treasure_position,
            header_13,
            action_counter,
            header_15_19,
            zone_theme,
            h_walls,
            v_walls,
            tiles,
            wands,
            actors,
            warped_actors,
            items,
            warped_items,
            active_artifacts,
            modal,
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
            self.treasure_position.0,
            self.treasure_position.1,
            self.header_13,
            self.action_counter,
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
                push_i32(out, s.effect);
                push_i32(out, s.revealed);
            }
            push_i32(out, w.charges);
            push_i32(out, w.sprite);
            write_i32_slice(out, &w.rgb, true);
            out.push_str(&w.hue_raw);
            out.push(',');
        }

        push_i32(out, self.actors.len() as i32);
        push_i32(out, self.warped_actors.len() as i32);
        for actor in self.actors.iter().chain(&self.warped_actors) {
            push_i32(out, actor.kind);
            push_i32(out, actor.x);
            push_i32(out, actor.y);
            push_i32(out, actor.health);
            write_i32_slice(out, &actor.extra, true);
        }

        push_i32(out, self.items.len() as i32);
        push_i32(out, self.warped_items.len() as i32);
        for item in self.items.iter().chain(&self.warped_items) {
            push_i32(out, item.kind);
            push_i32(out, item.x);
            push_i32(out, item.y);
        }

        push_i32(out, self.active_artifacts.len() as i32);
        write_i32_slice(out, &self.active_artifacts, true);
        write_i32_slice(out, &self.modal, true);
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
