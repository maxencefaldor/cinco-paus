import type { DocChapter } from '../types/content';

export const ROOT_CHAPTER: DocChapter = {
  slug: 'overview',
  group: 'root',
  order: 0,
  title: 'Overview & Canonical Ontology',
  subtitle: 'The complete formal architecture of Michael Brough’s Cinco Paus v1.10 (1.91)',
  summary:
    'Understand how deterministic 5×5 tactical geometry, Bayesian wand deduction, and 50-Game Streak progression interlock under one unified engine ontology.',
  sections: [
    {
      id: 'big-picture',
      heading: 'The Big Picture: Deduction Meets Deterministic Tactics',
      blocks: [
        {
          type: 'paragraph',
          text: '*Cinco Paus* (**v1.10**, internal build `1.91`, released 2022-01-02) is a compact 5×5 tactical roguelike built on a deceptively tight duality. In every `Game`, the `Wizard` (*O Bruxo*) receives **5 unknown `Wand`s**, each holding **5 vertical `Effect` slots** sampled from a pool of 50 effects under asymmetric compatibility graphs (`HARDBAN` with 207 directed edges, `SOFTBAN` with 44 directed edges, and cross-wand copy caps). At Turn 1 of `Zone 1`, those 25 hidden slots carry exactly **$H_0 = 140.070\\text{ bits}$** of Shannon entropy.',
        },
        {
          type: 'paragraph',
          text: 'Across that fog of uncertainty sits a completely deterministic tactical engine: every `Zone` is a 5×5 bipartite grid with exact shortest-path `Animal` AI, deterministic `Beam` geometry (`Reflection > Penetration > Wrap`), strict 10-`Treasure`-per-`Zone` caps, a low-variance 5-bag `extra_deck`, and an accelerating reinforcement `Frog` clock (`24 → 20 → 15 → 10 → 5`). Winning a single 5-`Zone` `Game` unlocks a **50-`Game` `Streak`**, layering up to **5 owned `Artifact`s** (chosen from 10, holding up to 4 of 80 upgrades each), a 5-`Key` `SecretZone`, inter-`Game` Zone 5 carryovers, and **10 `Streak` `Animal` upgrades** drawn from a 20-upgrade pool (`1` `Wand` + `1` Trait per species).',
        },
        {
          type: 'callout',
          variant: 'anecdote',
          title: 'Official Epigraph & v1.10 Bit-Exact Verification Standard',
          body: '*"Tens cinco varinhas mágicas mas não sabes o que elas fazem. Tenta descobrir seus efeitos e atravessar todas as cinco zonas. Toma os tesouros também se podes!"* — Every equation, probability, pseudocode block, and edge case in this wiki is derived directly from our bit-for-bit Rust simulator verified across **`1,927 / 1,927` (100.000%)** live differential oracle traces against `CincoPaus.app` v1.10 (`1.91`) — covering all **50 `Effect`s**, all **5 `Animal`s** + **`Scarecrow`**, all **5 `Zone`s** + **`SecretZone`**, all **10 `Artifact`s**, all **`80 / 80` `Artifact` upgrades**, and all **`20 / 20` `Streak` `Animal` upgrades**.',
        },
      ],
    },
    {
      id: 'pure-ontology',
      heading: 'The Pure Engine Ontology',
      blocks: [
        {
          type: 'paragraph',
          text: 'Mastery of *Cinco Paus* begins with abandoning imprecise synonyms. Michael Brough’s engine does **not** separate hostile `Foe`s from friendly allies as distinct entity classes. Instead, every non-`Wizard` actor is modeled uniformly: an **`Animal`** (one of 5 species `kind = 0..=4`) carrying a single alignment bit `friendly: bool` (`false` = **`Foe`**, `true` = **`Friend`**), joined in Milestone 2 by the friendly **`Scarecrow`** (`kind = 5`, `friendly = true`). Every concept below maps **1-to-1** to the official Portuguese prose and exact `.monkeystate` engine state:',
        },
        {
          type: 'table',
          caption: 'Canonical v1.10 Engine Ontology (Official Portuguese ↔ Exact Simulation Term)',
          headers: ['Official Portuguese', 'Canonical Term', 'Engine Representation & Exact Semantics'],
          rows: [
            ['`jogo`', '**`Game`**', 'A single 5-`Zone` run (`zone = 0..=4`) ending in Victory upon exiting `Zone 5` (`zone == 4 && zone_theme == 0`).'],
            ['`zona`', '**`Zone`**', 'A single 5×5 board (`x, y ∈ 0..5`, `(0, 0)` top-left) with cardinal `Dir`: `0 = West, 1 = North, 2 = East, 3 = South`, plus optional `SecretZone`.'],
            ['`O Bruxo`', '**`Wizard`**', 'The player actor (`kind = -1`, `max_hp = 5`), carrying `Health`, `gems`, `keys (0..=5)`, `Score`, and status flags (`asleep`, `poisoned`, `rooted_wand`).'],
            ['`animal`', '**`Animal`**', 'One of the 5 non-player archetypes (`0 = Shrimp`, `1 = Ghost`, `2 = Lizard`, `3 = Frog`, `4 = Rooster`) parameterized by alignment `friendly: bool`.'],
            ['`amigo` / `inimigo`', '**`Friend`** / **`Foe`**', 'Alignment state of an `Animal` (`friendly = true` vs. `friendly = false`). Charmed via `Mask (6)` or `FrogStatue (4)`.'],
            ['`O Espantalho`', '**`Scarecrow`**', 'Friendly 5-`Health` decoy (`kind = 5`, `friendly = true`) spawned by `Artifact 5`; strictly prioritized over `Wizard` by hostile melee and targeted by hostile `Streak` `Wand`s.'],
            ['`varinha`', '**`Wand`**', 'One of 5 active `Wand`s (`wands[0..=4]`, base `1` `Charge`) plus optional 6th `Wand` (`wands[5]`, *Varinha Pessoal*, base `2` `Charge`s).'],
            ['`efeito`', '**`Effect`**', 'One of 50 `Wand` effects (`0..=49`) occupying the 5 top-to-bottom slots `slots[0..=4]` of a `Wand`.'],
            ['`carga`', '**`Charge`**', 'Remaining uses of a `Wand` (capped at `1` normally, `6` with `Savings (34)`, or `2..=6` on `PersonalWand`).'],
            ['`raio`', '**`Beam`**', 'Ordered tile trajectory cast from `Wizard` in a `Dir` under modifiers `Reflection (42) > Penetration (40) > Wrap (41)` and `ShortBeam (43)`.'],
            ['`parede` / `obstrução`', '**`Wall`** / **`Lock`**', 'Tile-edge barrier (`WallKind::Wall = 1` vs. purple `WallKind::Lock = 2` opened by `Key` or `auto_unlock_if_treasure_gone`).'],
            ['`porta`', '**`Door`**', 'Outer-border portal: `Entrance`, `Exit`, or 5-`Key` `SecretDoor`.'],
            ['`espinhos`', '**`Thorns`**', 'Floor hazard (`tiles[x][y].0 = thorns_wand`) placed by `Effect 33`; deals `1` dmg on entry, clears, and preserves `Wand` provenance for delayed `Golden (39)`.'],
            ['*(floor object `0..=4`)*', '**`Item`**', 'One of 5 floor pickups: `0 = Key`, `1 = Gem`, `2 = Potion`, `3 = Book`, `4 = Chest`.'],
            ['`tesouro`', '**`Treasure`**', 'The non-`Key` subset of `Item` (`{Gem, Potion, Book, Chest}`) drawn from `zone_deck` or the 5-bag `extra_deck`.'],
            ['`artefato`', '**`Artifact`**', 'One of 10 run-spanning meta-tools (`0..=9`, max `5` owned, up to `4` upgrades each from `0..=79`), queued in `active[0..]` once per `Game`.'],
            ['`saúde`', '**`Health`** (`hp`)', 'Hit points of `Wizard` (`max 5`), `Animal`s (`1, 1, 2, 3, 4`), and `Scarecrow` (`5`).'],
            ['`ação`', '**`Action`**', 'One player input (`Move`, `Cast`, `UseArtifact*`, `CastPersonalWand`, or `ChooseModal`).'],
            ['`pontos` / `Streak`', '**`Score`** / **`Streak`**', 'Points banked in the current `Game` and cumulative chain of consecutive victories (`0..50+`, unlocking `Streak` `Animal` upgrades every 5 wins).'],
          ],
        },
        {
          type: 'callout',
          variant: 'warning',
          title: 'Friendly Fire Law: Why the Portuguese Text Splits "animais" from "inimigos"',
          body: 'Normally every creature on the board is hostile — **except** when you create allies via `Mask (6)` (charmed `Ghost`), `Frog Statue (4)` (charmed `Frog`/`Lizard`/`Rooster`), or `Scarecrow (5)` (5-HP decoy). Most wands have **friendly fire ON**, and Michael Brough’s Portuguese wording tells you *literally* which ones spare your allies: whenever a tooltip says **`animais`** (*"Bate os animais"*, *"Impede os animais"* — `Attack`, `Fire`, `Debris`, `Explosion`, `FinishOff`, `Goliath`, `OddAndEven`, `ExactTarget`, `Blood`, `Sleep`, `Toxic`, `TheEarthquake`, `Haruspex +6`), it hits **your own Friends and Scarecrow too**. Only **four** `Wand` `Effect`s say **`inimigos`** and safely spare allies: **`Password (4)`**, **`Additional (29)`**, **`ExpensiveKill (48)`**, and **`TheMirror (28)`** (its off-beam victim is strictly a `Foe`, though shooting a `Friend` on the beam still triggers it!).',
          traceIds: [
            'b1_friendly_eff0_attack',
            'b1_friendly_eff4_password',
            'b1_friendly_eff28_mirror_target_friendly',
            'b1_friendly_eff29_additional_friendly_only',
            'b1_friendly_eff48_expensive_kill',
          ],
        },
      ],
    },
    {
      id: 'how-to-read',
      heading: 'How to Read This Wiki: Root → Trunk → Leaves',
      blocks: [
        {
          type: 'paragraph',
          text: 'This wiki is organized as a **decision-tree architecture** so you can move cleanly from high-level mental models down to exact lookup tables and formal proofs without hunting across scattered notes:',
        },
        {
          type: 'list',
          ordered: true,
          items: [
            '**Root (This Chapter):** Canonical ontology, the `animais` vs. `inimigos` law, and the v1.10 bit-exact verification standard.',
            '**Trunk (7 Core Mechanics Chapters):** Step-by-step formal specifications of the `Turn Resolution Pipeline`, `Wand Sampling & Bayesian Deduction`, `Beam Geometry & Cast Laws`, `Animal AI & Bipartite Parity`, `Procedural Zone 1–5 & Secret Room Atlas`, `Treasure Economy, Caps & Modals`, and `50-Game Streak Meta-Strategy` — each paired with verified pseudocode and interactive labs.',
            '**Wide Leaves (Complete Reference Catalogs):** Searchable bilingual (`PT` / `EN`) reference databases for all **50 `Effect`s**, **5 `Animal`s** + **`Scarecrow`** + **20 `Streak` `Animal` Upgrades**, **10 `Artifact`s** + **80 `Artifact` Upgrades**, and **5 `Item`s**.',
            '**Formal Theorems, Expert Playbook & Weird Situations:** All **7 mathematical theorems** with exact KaTeX proofs and Monte Carlo benchmarks, **28 phase-indexed mastery heuristics**, **25 debunked myths**, and **21 verified engine edge cases** with exact live trace IDs.',
          ],
        },
        {
          type: 'callout',
          variant: 'tip',
          title: 'Two Mandatory v1.10 Regression Locks to Keep in Mind',
          body: 'If you have read older community guides written for pre-v1.10 builds, memorize two official v1.10 behavioral changes immediately: **(1) `ShortBeam (43)`** (*Raio Curto*) **never reveals** unless it actually prevented the beam from advancing onto an unvisited tile; **(2) `Mushrooms +55`** (*Tesouro de Um*) spawns **two `Treasure`s** (not one) when hitting a single isolated `Animal`.',
          traceIds: ['beam_o45_short_no_animal', 'beam_o48_short_exact_last', 'art6_mushrooms_upg_55_two_treasures'],
        },
      ],
    },
  ],
};
