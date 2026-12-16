import type { TheoremEntry } from './types';

export const THEOREMS: readonly TheoremEntry[] = [
  // =========================================================================
  // THEOREM 1 — EFFECT SAMPLING, HARDBAN/SOFTBAN, K6 CLIQUE & GOLDEN LAW
  // =========================================================================
  {
    id: 'theorem-1',
    number: 1,
    slug: 'effect-sampling-skew',
    title: 'Effect Sampling Laws, the K₆ Clique & the Golden Terminal-Slot Law',
    subtitle:
      'Directed HardBan and SoftBan graphs skew Effect placement by slot, enforce a six-Effect economy clique, and restrict Golden re-rolls to slot-4 killers.',
    headline:
      'Directed HardBan (207 edges) and SoftBan (44 edges) graphs make conditional killers up to 3.34× top-heavy, lock six economy Effects into a mutual K6 clique, and limit Golden re-rolls to the 31.11% of Wands with a qualifying bottom slot.',
    keyResult: '207 HardBans · K6 Clique · 31.11% Golden Slot Law',
    readingMinutes: 10,
    sections: [
      {
        id: 't1-intuition',
        heading: 'Background',
        blocks: [
          {
            type: 'paragraph',
            text: 'Each Game starts with five unidentified active Wands. Each Wand holds five Effects sampled sequentially down slots 0 through 4 out of 50 total Effects.',
          },
          {
            type: 'paragraph',
            text: 'The generator does not sample slots uniformly. Directional HardBan and SoftBan edges eliminate incompatible pairs during top-to-bottom sampling, shrinking the legal pool at each lower slot.',
          },
          {
            type: 'paragraph',
            text: 'High-in-degree killers accumulate bans across lower slots and concentrate in slots 0 and 1. Zero-in-degree utilities gain share as the pool shrinks and concentrate toward slot 4. All constants below come from `cinco-core`, verified across 973 live oracle traces and 2,064+ continuous turns.',
          },
        ],
      },
      {
        id: 't1-formal',
        heading: 'Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Let $V = \\{0, 1, \\dots, 49\\}$ denote the 50 canonical Effects. For any 5-slot Wand $(e_0, e_1, e_2, e_3, e_4)$, every ordered slot pair $(e_i, e_j)$ with $0 \\le i < j \\le 4$ obeys two directed constraint graphs in `crates/cinco-core/src/effect.rs`:',
          },
          {
            type: 'bullets',
            items: [
              '**HardBan Graph $G_H = (V, E_H)$:** Contains **207 directed edges**, split into **21 symmetric pairs** (42 edges) and **165 asymmetric ordering bans**. Live v1.10 traces confirm Duplicate (24) → Drain (25) is HardBanned, while Sleep (22) → Drain (25) is allowed (`adv_eff_tp_then_forget`, P4 7/7 seeds).',
              '**SoftBan Graph $G_S = (V, E_S)$:** Contains **44 directed edges**, split into **11 symmetric pairs** (22 edges, including Mask (6) ↔ Sleep (22)) and **22 asymmetric edges**. Each active SoftBan accepts the candidate only when a uniform draw satisfies $U < 1/3$. Edges (21 → 23) and (27 → 23) are shadowed by HardBan yet still consume PRNG draws.',
              '**Theorem 1.1 ($K_6$ Economy Clique):** Six economy and duplication Effects form a complete symmetric clique $K_6 \\subset G_H$ with all $6 \\times 5 = 30$ directed edges. At most **one** member can occupy any Wand.',
            ],
          },
          {
            type: 'math',
            latex:
              '\\mathcal{C}_6 = \\{18\\text{ Energy},\\; 24\\text{ Duplicate},\\; 36\\text{ LostTreasure},\\; 37\\text{ HiddenTreasure},\\; 38\\text{ ThePillar},\\; 39\\text{ Golden}\\} \\cong K_6 \\subset G_H',
            caption:
              'Theorem 1.1: Revealing any 1 member of C6 on a Wand sets the other 5 to 0% across all remaining slots of that Wand.',
          },
          {
            type: 'math',
            latex:
              '\\mathbb{P}(e_k = e \\mid e \\notin \\{e_0,\\dots,e_{k-1}\\}) = \\mathbb{E}\\!\\left[\\frac{1}{|\\mathcal{P}_k|}\\right] \\quad \\text{(for } d_H^-(e) = d_S^-(e) = 0\\text{)}',
            caption:
              'Theorem 1.2 (Pool-Shrinkage vs. In-Degree Skew): Zero-in-degree Effects climb monotonically toward slot 4 as |P_k| shrinks, while high-in-degree killers (d_H^- ≥ 7) decay down the Wand.',
          },
          {
            type: 'paragraph',
            text: 'Across $N = 100{,}000$ hands (500,000 active Wands) in single-Game mode (Drain = 0%), these graphs create a **2.14× frequency spread**. Duplicate (24) is rarest at 6.37% per Wand (0.319/hand), and Left Root (19) is commonest at 13.61% per Wand (0.681/hand).',
          },
          {
            type: 'table',
            caption:
              'Positional Extremes Across 500,000 Active Wands (Single-Game Prior; d_H^- = HardBan In-Degree)',
            headers: [
              'Top-Heaviest Effect',
              'Mean Slot',
              'Slot 0 → Slot 4',
              'Skew $P_0 / P_4$',
              'Bottom-Heaviest Effect',
              'Mean Slot',
              'Slot 0 → Slot 4',
              'Skew $P_4 / P_0$',
            ],
            rows: [
              [
                '[[effect:5]] #05 Shrimp Cocktail',
                '**1.428**',
                '2.17% → 0.65%',
                '**3.34×**',
                '[[effect:29]] #29 Additional',
                '**2.593**',
                '0.00% → 2.87%',
                '$\\infty$',
              ],
              [
                '[[effect:28]] #28 The Mirror',
                '**1.436**',
                '2.22% → 0.74%',
                '**3.00×**',
                '[[effect:43]] #43 Short Beam',
                '**2.256**',
                '1.99% → 3.33%',
                '**1.67×**',
              ],
              [
                '[[effect:39]] #39 Golden',
                '**1.490**',
                '2.01% → 0.00%',
                '$\\infty$',
                '[[effect:17]] #17 Strong Right Arm',
                '**2.252**',
                '2.02% → 3.25%',
                '**1.61×**',
              ],
              [
                '[[effect:12]] #12 Odd and Even',
                '**1.551**',
                '2.34% → 0.91%',
                '**2.57×**',
                '[[effect:45]] #45 Protect',
                '**2.246**',
                '1.95% → 3.20%',
                '**1.64×**',
              ],
              [
                '[[effect:11]] #11 Goliath',
                '**1.603**',
                '2.16% → 0.98%',
                '**2.20×**',
                '[[effect:1]] #01 Fire',
                '**2.220**',
                '2.00% → 3.25%',
                '**1.63×**',
              ],
              [
                '[[effect:24]] #24 Duplicate',
                '**1.614**',
                '1.87% → 0.91%',
                '**2.05×**',
                '[[effect:19]] #19 Left Root',
                '**2.213**',
                '2.13% → 3.38%',
                '**1.59×**',
              ],
            ],
          },
          {
            type: 'table',
            caption:
              'Strongest Asymmetric Ordering Lifts L(v ≺ u) When HardBan(u, v) = true (L(u ≺ v) = 0 identically)',
            headers: [
              'Forbidden Order ($L = 0$)',
              'Permitted Reverse',
              'Reverse Lift',
              'Immediate Deduction on Revealing Top Slot',
            ],
            rows: [
              [
                '[[effect:35]] #35 Collection $\\not\\prec$ [[effect:24]] #24 Duplicate',
                'Duplicate $\\prec$ Collection',
                '**2.028×**',
                'Revealing Collection rules out Duplicate on every lower slot.',
              ],
              [
                '[[effect:36]] #36 Lost Treasure $\\not\\prec$ [[effect:21]] #21 Teleport Other',
                'Teleport Other $\\prec$ Lost Treasure',
                '**1.946×**',
                'Lost Treasure bans Teleport Other and Time Warp below it.',
              ],
              [
                '[[effect:10]] #10 Finish Off $\\not\\prec$ [[effect:4]] #04 Password',
                'Password $\\prec$ Finish Off',
                '**1.840×**',
                'Finish Off bans Password below it; Password permits Finish Off.',
              ],
              [
                '[[effect:5]] #05 Shrimp Cocktail $\\not\\prec$ [[effect:28]] #28 The Mirror',
                'The Mirror $\\prec$ Shrimp Cocktail',
                '**1.813×**',
                'All 10 conditional killers ban The Mirror and Drain below them.',
              ],
              [
                '[[effect:48]] #48 Expensive Kill $\\not\\prec$ [[effect:0]] #00 Attack',
                'Attack $\\prec$ Expensive Kill',
                '**1.808×**',
                'Expensive Kill bans **14** killers and damage Effects below it (0, 4, 5, 7–14, 25, 28, 49).',
              ],
              [
                '[[effect:27]] #27 Time Warp $\\not\\prec$ [[effect:0]] #00 Attack',
                'Attack $\\prec$ Time Warp',
                '**1.654×**',
                'Time Warp (27) and Teleport Other (21) each ban **22 Effects** below them, leaving zero direct beam killers.',
              ],
            ],
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Theorem 1.3 — Proof of the Golden (39) Terminal-Slot Law',
            paragraphs: [
              '**Statement:** When `sample_slot(rng, slots, y, has_upgraded)` re-rolls slot $y$ (Forget 47, Haruspex +2, Trash Rod +73, or Wand Forget), Golden (39) enters the candidate pool iff $(y < 4) \\land (\\text{slots}[4] \\in \\mathcal{G})$. Here $\\mathcal{G} = \\{0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 26, 28, 29, 33, 48, 49\\}$ (19 kill Effects, excluding Rooster Death 9).',
              '**Proof:** For candidate 39, v1.10 initializes `allow_golden = false` and loops `i = y + 1 .. 4`, overwriting `allow_golden = (slots[i] in G)` rather than OR-ing it. At $y = 4$, the loop runs zero times (`false`). At $y < 4$, pass $i = 4$ overwrites all earlier passes.',
              'Because 13 of the 19 Effects in $\\mathcal{G}$ are top-heavy killers depleted at `slots[4]`, only **31.11%** of fresh Wands satisfy $\\text{slots}[4] \\in \\mathcal{G}$. Eligible re-roll odds by slot $y$ are [1.730%, 1.792%, 1.813%, 1.864%, 0.000%]; the remaining **68.89%** have **0.000%** Golden odds. $\\blacksquare$',
            ],
          },
          {
            type: 'paragraph',
            text: '**Theorem 1.4 (Cross-Wand Copy Caps):** Across active Wands (`wands[0..5]`), `max_cross_wand_copies` caps Attack (0) at **3**, 10 unique Effects (Password, Rooster Death, Duplicate, Drain, Time Warp, The Exit, Thorns, Identify, Forget, The Earthquake) at **1**, and all other 39 Effects at **2**.',
          },
          {
            type: 'paragraph',
            text: 'Revealing a cap-1 Effect zeroes it on the other four Wands (+1.69% mean lift). Left-to-right sampling cuts cap-1 rate by **28.6%** (10.175% in Wand 0 → 7.266% in Wand 4), while Attack rises (7.48% → 8.61%). Personal Wand (`wands[5]`) and Forget ignore `cross_counts`.',
          },
          {
            type: 'widget',
            widget: 'wand-deduction',
          },
        ],
      },
      {
        id: 't1-tactics',
        heading: 'Tactical Implications',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Use slot 0 as a filter for lower slots:** Revealing Time Warp (27) or Teleport Other (21) in slot 0 guarantees zero direct beam killers in slots 1–4. Revealing Attack (0) or Password (4) in slot 0 rules out conditional killers, Drain, and The Mirror below it.',
              '**Collapse the $K_6$ economy clique immediately:** When a Wand reveals Energy (18), Duplicate (24), Lost Treasure (36), Hidden Treasure (37), The Pillar (38), or Golden (39), eliminate the other five on that Wand.',
              '**Check `slots[4]` before Forget or Haruspex +2:** Never fish for Golden (39) on slot 4. Never fish on slots 0–3 when `slots[4]` sits outside `GOLDEN_UNLOCK` (including Rooster Death 9, Instant 44, Savings 34, Protect 45, or Build 30), because Golden probability is 0.000%.',
              '**Track cap-1 Effects across Wands 0–4 only:** Spotting Time Warp, Duplicate, The Earthquake, or The Exit on one active Wand clears it across the other four active Wands, while Personal Wand (`wands[5]`) remains independent.',
            ],
          },
        ],
      },
    ],
    traceIds: [
      'wand_o38_g2_w1_k00',
      'wand_o38_g3_w1_k00',
      'wand_o38_g4_w1_k00',
      'adv_eff_tp_then_forget',
      'wand_ctrl_other_wands_0',
    ],
  },

  // =========================================================================
  // THEOREM 2 — OPTIMAL SHANNON EIG SCOUTING & L-CORNER THEOREM
  // =========================================================================
  {
    id: 'theorem-2',
    number: 2,
    slug: 'shannon-eig-scouting',
    title: 'Optimal Shannon Information-Gain Scouting & the L-Corner Theorem',
    subtitle:
      'Exact Shannon information gain per scouting cast across 500 procedural Zones, and geometric refutation of the 1-tile East 3-wall niche.',
    headline:
      'Safe-range Animal blind-fire yields 13.49–14.40 bits (91.5%–92.3% of board-optimal) at -0.092 mean HP delta, while a 1-tile East 3-wall niche loses 1.27–1.30 bits versus an East L-corner.',
    keyResult: '13.49–14.40 bits · -1.30 b Niche Refuted · +0.985 b South Pivot',
    readingMinutes: 9,
    sections: [
      {
        id: 't2-intuition',
        heading: 'Background',
        blocks: [
          {
            type: 'paragraph',
            text: 'At Turn 1 of every Game, all 25 active Wand slots are hidden. Every scouting cast spends one Charge and gives every living Animal a turn, so each cast should maximize expected slot identification per Health spent.',
          },
          {
            type: 'paragraph',
            text: 'Common scouting heuristics recommend shooting East for Strong Right Arm, shooting into a 3-wall niche for Hidden Treasure, shooting through (2, 2) for The Earthquake, or shooting South when wounded for Earth Heal.',
          },
          {
            type: 'paragraph',
            text: 'Each cast reduces Bayesian belief entropy in two ways: positive reveals (plus HardBan and copy-cap cascades) and negative evidence from duds. Measuring exact Expected Information Gain (EIG) across 500 procedural Zones establishes a three-tier scouting hierarchy and refutes the 1-tile East 3-wall niche.',
          },
        ],
      },
      {
        id: 't2-formal',
        heading: 'Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Let $\\mathcal{B}$ denote the exact Bayesian belief state over all 25 active Wand slots (`cinco-core` belief tracker, initial entropy $H_0 = 140.070\\text{ bits}$ at Turn 1). The **Expected Information Gain (EIG)** of casting action $a$ on board $B$ decomposes into positive-reveal gain and pure-dud elimination:',
          },
          {
            type: 'math',
            latex:
              '\\text{EIG}(a \\mid B) = H(\\mathcal{B}) - \\mathbb{E}_{W \\sim \\text{Prior}}\\!\\left[H\\!\\left(\\mathcal{B}\'(B, a, W)\\right)\\right] = \\mathbb{E}[\\Delta H \\mid \\text{rev} \\ge 1]\\,\\mathbb{P}(\\text{rev} \\ge 1) + \\mathbb{E}[\\Delta H \\mid \\text{rev} = 0]\\,\\mathbb{P}(\\text{rev} = 0)',
            caption:
              'Initial 25-slot entropy is H0 = 140.070 bits. The EIG-optimal Turn-1 direction from spawn earns 10.851 bits vs. 9.942 random (+0.909 bits; 11.875 bits in open Zone 1).',
          },
          {
            type: 'table',
            caption:
              'Exact Shannon EIG Scouting Benchmark Across N = 500 Procedural Zones (R1: 5/5 HP Full Charges; R2: Wounded 4/5 HP, 0-Charge Target Column, 1 Gem)',
            headers: [
              'Canonical Scouting Pattern',
              'R1 EIG',
              'R1 % Opt',
              'R1 $\\mathbb{E}[\\Delta\\text{HP}]$',
              'R2 EIG',
              'R2 % Opt',
              'R2 $\\mathbb{E}[\\Delta\\text{HP}]$',
            ],
            rows: [
              ['**Board-Optimal Shot**', '**14.626 b**', '100.0%', '-0.448', '**15.761 b**', '100.0%', '-0.357'],
              ['**Blind-Fire Adjacent Animal**', '14.073 b', '96.3%', '-0.558', '15.111 b', '95.9%', '-0.442'],
              ['**Center (2,2) + Animal**', '13.949 b', '94.6%', '-0.298', '14.851 b', '93.6%', '-0.217'],
              ['**Blind-Fire Animal (Safe Range)**', '**13.486 b**', '**92.3%**', '**-0.175**', '**14.402 b**', '**91.5%**', '**-0.092**'],
              ['**Center (2,2) Empty Lane**', '**10.822 b**', '75.5%', '-0.359', '**11.168 b**', '72.3%', '-0.311'],
              ['**Bottom-Wall Heal (South)**', '9.809 b', '67.2%', '-0.336', '**10.794 b**', '**68.7%**', '**-0.185**'],
              ['**Right-Wall L-Corner (East)**', '**10.606 b**', '72.8%', '-0.324', '**10.776 b**', '68.3%', '-0.319'],
              ['**Right-Wall Open (East)**', '10.514 b', '72.4%', '-0.346', '10.597 b', '67.6%', '-0.340'],
              ['**Top-Wall Energy (North)**', '9.831 b', '67.5%', '-0.297', '10.399 b', '66.3%', '-0.291'],
              ['**Generic Open Lane (Empty)**', '9.882 b', '67.8%', '-0.263', '10.409 b', '66.3%', '-0.200'],
              ['**Right-Wall 3-Wall Niche (East)**', '**9.311 b**', '**64.3%**', '-0.354', '**9.509 b**', '**61.3%**', '-0.335'],
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            title: 'Geometric Refutation of the 1-Tile East 3-Wall Niche (The L-Corner Theorem)',
            paragraphs: [
              'A 1-tile East 3-wall niche yields 9.311 bits (R1) or 9.509 bits (R2), losing **1.27–1.30 bits** versus an East L-corner (10.606 / 10.776 bits). Adding manual dud elimination of Hidden Treasure ($\\le +0.18\\text{ bits}$) still leaves a **net > 1.1 bit loss**.',
              'Three geometric rules drive this loss. A U-niche has zero perpendicular open edges (disabling Reflection 42, 11.65%), walling its mouth disconnects the Zone (disabling Build 30, 12.73%), and a 3-wall tile disables Thorns 33 (10.29%).',
              'Sacrificing **34.67%** combined trigger mass to probe Hidden Treasure (9.76%) is strictly dominated unless fired from 2+ tiles back across an open 0-wall tile. $\\blacksquare$',
            ],
          },
          {
            type: 'widget',
            widget: 'scouting-chart',
          },
        ],
      },
      {
        id: 't2-tactics',
        heading: 'Tactical Implications',
        blocks: [
          {
            type: 'ordered',
            items: [
              '**Tier 1 — Safe-Range Animal Blind-Fire (13.49–14.40 bits, -0.092 to -0.175 HP):** Fire at a non-adjacent Animal before any empty lane. It Pareto-dominates empty scouts on both information (+2.66 to +3.23 bits, with 2.77–3.05 bits on a dud) and Health, rising to 13.95–14.85 bits when crossing (2, 2).',
              '**Tier 2 — Full-HP Empty Lanes (Center 10.82–11.17 b, East L-Corner 10.61–10.78 b):** At 5/5 HP with no safe Animal line, shoot through (2, 2) or into an East L-corner to test The Earthquake, Strong Right Arm, Reflection, Build, and Thorns.',
              '**Tier 3 — State-Gated Pivots (Wounded South & Empty-Wand North):** At full HP and full Charges, empty South (9.81 b) and North (9.83 b) add zero gain over a generic lane. Below 5 HP, **South jumps +0.985 bits** (9.809 → 10.794 b) and saves **+0.151 HP** via Earth Heal (16). When a column hits 0 Charges, **North gains +0.57–0.59 bits** via Energy (18).',
              '**Avoid West while other Charges remain:** Firing West exposes you to Left Root (19) (13.61%/Wand), dropping expected Health delta to **-0.435 HP** unless it is your final active Charge across `wands[0..5]`.',
            ],
          },
        ],
      },
    ],
    traceIds: [
      'eff_o55_19_last_charge',
      'beam_o45_plain_multi',
      'eff_o46_30_build',
      'eff_o48_33_thorns',
    ],
  },

  // =========================================================================
  // THEOREM 3 — 3-HP BLIND-FIRE VS. MELEE PHASE TRANSITION
  // =========================================================================
  {
    id: 'theorem-3',
    number: 3,
    slug: 'blind-fire-crossover',
    title: 'The Exact 3-HP Blind-Fire vs. Melee Phase Transition',
    subtitle:
      'Monte Carlo evaluation across 50,000 fresh-prior casts per species defining the Health threshold between melee and blind-firing.',
    headline:
      'Across 50,000 casts per species, blind-firing loses Health against 1–2 HP Animals (Shrimp, Ghost, Lizard) and turns positive at 3+ HP (Frog +0.072/+0.165 HP, Rooster +0.336/+0.419 HP with 0.00% upward-Polymorph risk).',
    keyResult: '3-HP Crossover · 62.49% vs. 0% at 1 HP · 0.00% Rooster Poly+',
    readingMinutes: 8,
    sections: [
      {
        id: 't3-intuition',
        heading: 'Background',
        blocks: [
          {
            type: 'paragraph',
            text: 'When an Animal stands adjacent to the Wizard and your Wands are unidentified, you choose between deterministic melee damage and an unknown Wand cast.',
          },
          {
            type: 'paragraph',
            text: 'An unknown cast produces a zero-damage turn over 60% of the time and yields roughly 14 bits of information. However, roughly 20% of casts are duds and 18%–25% worsen the board via Duplicate, New Shrimp, upward Polymorph, or Explosion.',
          },
          {
            type: 'paragraph',
            text: 'Simulating $N = 50{,}000$ independent fresh-prior casts per species in compiled Rust v1.10 locates the exact break-even at **3 Health**. Melee wins against 1-HP and 2-HP Animals (at HP ≥ 2), while blind-firing wins against 3-HP Frogs and 4-HP Roosters.',
          },
        ],
      },
      {
        id: 't3-formal',
        heading: 'Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'We evaluate two point-blank geometries off the center row (Wizard at (1, 1) firing East at (2, 1) to exclude The Earthquake).',
          },
          {
            type: 'paragraph',
            text: '**Open Point-Blank** leaves (3, 1) and (4, 1) open (0.00% Explosion self-damage). **Wall-Backed Point-Blank** puts a Wall behind (2, 1), enabling Exact Target (13) and **10.63%** Explosion (3) self-damage.',
          },
          {
            type: 'math',
            latex:
              '\\Delta\\text{HP}_{\\text{saved}}(s, g) = \\underbrace{(h_s - 1)\\,\\mathbb{I}[s \\notin \\{\\text{Shrimp},\\text{Ghost}\\}]}_{\\text{deterministic melee cost } c_{\\text{melee}}(s)} - \\mathbb{E}\\!\\left[\\text{EncHP}_{\\text{blind}}(s, g)\\right] > 0 \\iff h_s \\ge 3',
            caption:
              'Exact phase transition at h_s = 3 HP across both Open (g = open) and Wall-Backed (g = wall) point-blank geometries (N = 50,000 fresh-prior casts per species).',
          },
          {
            type: 'table',
            caption:
              'Point-Blank Blind-Fire vs. Pure Melee Exact Matrix (N = 50,000 Casts / Species at HP = 5)',
            headers: [
              'Species (HP)',
              'Open Kill',
              'Open Safe Turn',
              'Open Net ΔHP',
              'Wall Kill',
              'Wall Safe Turn',
              'Wall Net ΔHP',
              'Optimal Policy',
            ],
            rows: [
              [
                '[[creature:0]] **Shrimp (1)**',
                '19.82%',
                '62.58%',
                '**-0.712 HP**',
                '30.27%',
                '57.08%',
                '**-0.641 HP**',
                '**ALWAYS MELEE**',
              ],
              [
                '[[creature:1]] **Ghost (1)**',
                '19.13%',
                '67.64%',
                '**-0.639 HP**',
                '29.58%',
                '61.81%',
                '**-0.579 HP**',
                '**MELEE / CORNER**',
              ],
              [
                '[[creature:2]] **Lizard (2)**',
                '11.69%',
                '62.49%',
                '**-0.255 HP**',
                '18.08%',
                '56.86%',
                '**-0.167 HP**',
                '**MELEE (HP ≥ 2); OPEN CAST AT 1 HP**',
              ],
              [
                '[[creature:3]] **Frog (3)**',
                '11.33%',
                '62.67%',
                '**+0.072 HP**',
                '17.02%',
                '57.12%',
                '**+0.165 HP**',
                '**BLIND-FIRE**',
              ],
              [
                '[[creature:4]] **Rooster (4)**',
                '10.10%',
                '62.04%',
                '**+0.336 HP**',
                '15.74%',
                '56.27%',
                '**+0.419 HP**',
                '**ALWAYS BLIND-FIRE (0.00% Poly+)**',
              ],
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Three Boundary Corollaries',
            paragraphs: [
              '**1. Wounded HP = 4 vs. Shrimp:** Missing Health activates Shrimp Cocktail (5), raising 1-cast Shrimp kills (19.82% → 25.21%, $N = 25{,}000$). Net blind-fire delta stays negative at **-0.604 HP** versus free 0-HP melee.',
              '**2. Critical HP = 1 vs. Adjacent Lizard:** Melee at 1 HP gives **0.00%** survival due to counter-attack. Open-lane blind-firing raises immediate survival to **62.49%**, beating wall-backed blind-firing (**56.86%**) because wall-backed Explosion (3) adds a **10.63%** self-kill rate.',
              '**3. Zero Upward-Polymorph Risk on Roosters:** Rooster holds the maximum Animal Health (4 HP). Polymorph (23) carries **0.00%** upward-mutation risk and strictly reduces its Health by 1–3 points.',
            ],
          },
          {
            type: 'widget',
            widget: 'blind-fire-matrix',
          },
        ],
      },
      {
        id: 't3-tactics',
        heading: 'Tactical Implications',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Melee Shrimps and cornered Ghosts:** Point-blank blind-firing trades a 0-HP kill for 0.58–0.71 expected HP lost plus 11% New Shrimp and 6% Duplicate risk. Armed Strong Right Arm (17) kills awake Ghosts directly, and sleeping Ghosts cannot flee.',
              '**Melee Lizards at HP ≥ 2; open-cast at HP = 1:** At 2+ HP, deterministic 1-HP melee beats blind-firing (1.17–1.26 expected HP). At 1 HP, align onto an open lane before casting to avoid the 10.63% wall-backed Explosion penalty (62.49% vs. 56.86% survival).',
              '**Blind-fire Frogs and Roosters:** Both yield positive Health savings plus ~14 bits of Wand data. At HP ≥ 2, wall-backed casts improve further (+0.165 Frog / +0.419 Rooster) because Exact Target (13) adds 5.6%–6.4% kills and trims New Shrimp (11.1% → 3.2%–3.3%).',
              '**Prefer East over West on point-blank casts:** When two axes exist against a Frog or Rooster, fire East for Strong Right Arm upside and avoid West (13.61% Left Root risk while other Charges remain).',
            ],
          },
        ],
      },
    ],
    traceIds: [
      'c5a_sra_melee_noncorner_ghost',
      'c14d_wizard_melee_sleeping_ghost',
      'c6_shrimp_cocktail_hp4',
      'eff_o48_13_exact_target',
      'eff_o46_03_explosion',
    ],
  },

  // =========================================================================
  // THEOREM 4 — BIPARTITE PARITY CONSERVATION & TURN-WASTING
  // =========================================================================
  {
    id: 'theorem-4',
    number: 4,
    slug: 'bipartite-parity-conservation',
    title: 'Bipartite Parity Conservation on the 5×5 Grid',
    subtitle:
      'Proof that pure walking conserves checkerboard parity across any Wall topology, and that stalling once at distance 2 saves 1.00 HP in 100.00% of even-parity duels.',
    headline:
      'Every 5×5 Zone is strictly bipartite under (x + y) mod 2. Exactly 46.49% of Lizards and Frogs spawn on unfavorable even parity; stalling once at graph distance 2 saves 1.00 HP in 1,258 / 1,258 (100.00%) duels.',
    keyResult: '46.49% Even Spawns · 1,258 / 1,258 (100.00%) Save 1.00 HP',
    readingMinutes: 7,
    sections: [
      {
        id: 't4-intuition',
        heading: 'Background',
        blocks: [
          {
            type: 'paragraph',
            text: 'Cinco Paus has no wait-in-place Action. Every approaching Lizard or Frog therefore sets a first-strike tempo problem: striking first reduces Lizard melee damage by 50% (2 → 1) and Frog damage by 33% (3 → 2).',
          },
          {
            type: 'paragraph',
            text: 'Walking around Walls cannot flip first-strike order. Every orthogonal step changes tile color on a 5×5 checkerboard. When both the Wizard and a Foe take one orthogonal step, both flip colors together and relative parity stays invariant.',
          },
          {
            type: 'paragraph',
            text: 'Flipping unfavorable even parity requires one actor to hold position while the other moves. Burning one harmless Charge at graph distance 2 is the standard parity-flip operator.',
          },
        ],
      },
      {
        id: 't4-formal',
        heading: 'Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Let $G = (V, E)$ be the walkable graph of any Zone, where $V = \\{0, 1, 2, 3, 4\\}^2$ and $E$ is the set of `WallKind::Open` orthogonal edges. Define the 2-coloring $\\chi(x, y) = (x + y) \\bmod 2 \\in \\{0, 1\\}$ and relative parity $p_t = \\chi(\\text{pos}_W(t)) \\oplus \\chi(\\text{pos}_A(t))$ at turn $t$.',
          },
          {
            type: 'math',
            latex:
              'p_{t+1} = (\\chi_W + \\Delta\\chi_W) \\oplus (\\chi_A + \\Delta\\chi_A) = p_t \\oplus (\\Delta\\chi_W \\oplus \\Delta\\chi_A)',
            caption:
              'Theorem 4.1 (Parity Conservation & Flip Criterion): Pure orthogonal movement (Δχ_W = 1, Δχ_A = 1) strictly conserves p_t. Flipping even parity (p = 0) to odd parity (p = 1) requires Δχ_W ⊕ Δχ_A = 1.',
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Legal Parity-Flip Operators in v1.10',
            paragraphs: [
              '**Wizard stalls ($\\Delta\\chi_W = 0,\\; \\Delta\\chi_A = 1$):** Cast any non-Instant, non-odd-Teleport Wand (including a dud), activate a non-Instant Artifact, execute an even-length Teleport (length 2 or 4) or even-parity Permutation Sphere swap, or melee a different adjacent Animal.',
              '**Foe stalls ($\\Delta\\chi_W = 1,\\; \\Delta\\chi_A = 0$):** Instant (44) free step, Foe Toxic (26) tick (4 → 0), Eat Corpses (12) heal, Shy (18) refusal, waking a sleeping Foe, or ally-blocked Trapped stall.',
              'Bumping an awake Ghost moves both actors 1 tile while skipping the Ghost turn, preserving $p = 1$ relative to that Ghost.',
            ],
          },
          {
            type: 'table',
            caption:
              'Empirical Verification Across 10,000 Procedurally Generated Rust Zones (Zone 1–5) & Isolated 1-on-1 Duels',
            headers: ['Metric', 'Exact Measured Value', 'Geometric & Combat Meaning'],
            rows: [
              [
                '[[creature:2]] Even-parity ($p_0 = 0$) Lizard spawns',
                '**46.47%** (6,979 / 15,019)',
                'Below 50% because `dist_wiz > 2` excludes more even tiles (d = 0, 2) than odd tiles (d = 1).',
              ],
              [
                '[[creature:3]] Even-parity ($p_0 = 0$) Frog spawns',
                '**46.52%** (3,707 / 7,968)',
                'Combined Lizard + Frog unfavorable spawn rate = **46.49%** across Zones 1–5.',
              ],
              [
                '[[creature:2]] Even-parity Lizard duels ($n = 848$)',
                '**2.0000 → 1.0000 HP**',
                '**848 / 848 (100.00%)** save 1.00 HP (-50% damage) via 1 stall at d = 2.',
              ],
              [
                '[[creature:3]] Even-parity Frog duels ($n = 410$)',
                '**3.0000 → 2.0000 HP**',
                '**410 / 410 (100.00%)** save 1.00 HP (-33% damage) via 1 stall at d = 2.',
              ],
              [
                'Combined even-parity duels ($n = 1{,}258$)',
                '**1,258 / 1,258 (100.00%)**',
                'Zero exceptions across all generated Wall topologies.',
              ],
            ],
          },
          {
            type: 'widget',
            widget: 'parity-explorer',
          },
        ],
      },
      {
        id: 't4-tactics',
        heading: 'Tactical Implications',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Check parity on Turn 1:** Compare $(x + y) \\bmod 2$ before approaching a Lizard or Frog. If colors match (even distance), do not step into d = 1 on your turn.',
              '**Stall at graph distance d = 2:** When an even-parity Foe stands two walking steps away, cast a scouting Wand or non-Instant Artifact. The Foe steps into d = 1 without attacking, handing you first strike and saving 1.00 HP.',
              '**Pair parity stalls with scouting:** Because 46.49% of Lizard and Frog engagements require one stall, spend that turn on an empty-lane scout (Theorem 2) to gain both 1.00 HP and 10–14 bits of Wand identity.',
              '**Do not loop around Walls to fix parity:** Walls alter path lengths by even increments only; they delay contact without changing arrival parity.',
            ],
          },
        ],
      },
    ],
    traceIds: [
      'tb_o43_01_move_open',
      'ai_o44_chase_bfs',
      'a1e_eat_corpses_vs_adjacent_melee',
      'eff_o48_44_instant',
    ],
  },

  // =========================================================================
  // THEOREM 5 — 10-TREASURE CAP, 5-BAG VARIANCE COLLAPSE & GEM FLOOR
  // =========================================================================
  {
    id: 'theorem-5',
    number: 5,
    slug: 'economy-five-bag-variance',
    title: 'The 10-Treasure Cap, 5-Bag Variance Collapse & Stage-3 Gem Floor',
    subtitle:
      'Probability analysis of the two 5-item Treasure bags, exact Chest counting inside 5-drop cycles, and cap-slot efficiency of Duplicate on a Chest.',
    headline:
      'Shuffled 5-bags cut 5-draw score variance by 5× (80%). At Stage 3, the asymptotic Gem floor is 2.00 pts (extra-deck mean 2.25 pts) versus 5.00 pts per cap slot for Duplicate on a Chest (2.22×–2.50×).',
    keyResult: '5× Variance Collapse · 2.00 Gem Floor · 5.00 vs. 2.25 Cap EV',
    readingMinutes: 9,
    sections: [
      {
        id: 't5-intuition',
        heading: 'Background',
        blocks: [
          {
            type: 'paragraph',
            text: 'Scoring optimization in Cinco Paus is governed by two hidden constraints: the **5-item bag generator** (`extra_deck` and `zone_deck`) and the **10-extra-Treasure per-Zone cap**.',
          },
          {
            type: 'paragraph',
            text: 'Extra Treasures are not drawn i.i.d. Instead, `extra_deck` deals from a shuffled 5-item bag containing one copy of each Treasure plus one uniform wildcard. This structure cuts 5-draw variance by 80% and enables exact bag counting.',
          },
          {
            type: 'paragraph',
            text: 'Every extra Treasure source in a Zone — Roosters, Golden, Duplicate on Items, Lost Treasure, Hidden Treasure, The Pillar, and Artifact spawns — shares one budget of **10 extra Treasures**. Comparing random drops against deterministic Chest copies fixes exact cap-slot priorities.',
          },
        ],
      },
      {
        id: 't5-formal',
        heading: 'Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Whenever `extra_deck` empties, v1.10 samples one wildcard $X \\sim \\text{Uniform}(\\{\\text{Gem}, \\text{Potion}, \\text{Book}, \\text{Chest}\\})$ and shuffles $B = \\text{Shuffle}([X, \\text{Gem}, \\text{Potion}, \\text{Book}, \\text{Chest}])$. Every draw keeps marginal probability $\\frac{1}{5}(1 + \\frac{1}{4}) = \\frac{1}{4}$, while the 5-draw sum $S_5 = 8 + v(X)$ depends only on $X$, cutting variance by **5× (80%)**:',
          },
          {
            type: 'math',
            latex:
              'v_3(\\text{Gem}) = 1 + \\frac{5}{5} = 2.00\\text{ pts}, \\quad \\mu_3 = 2.25\\text{ pts}, \\quad \\text{Var}\\!\\left(S_5^{(3)}\\right) = \\frac{43}{16} = 2.6875 \\;\\Big(\\text{vs. } 13.4375\\text{ i.i.d.}\\Big)',
            caption:
              'Theorem 5.1: At Stages 1–2 direct scores v = (1, 1, 1, 5) give μ = 2.00, E[S5] = 10.00, Var(S5) = 3.00 (vs. 15.00 i.i.d., intra-bag correlation ρ = -0.20). At Stage 3 (5 maxed Artifacts, 5 Gems → O Cofre +5 pts), v3 = (2, 1, 1, 5) gives E[S5] = 11.25 and cap-10 mean E[S10] = 22.50 (Var = 5.375).',
          },
          {
            type: 'paragraph',
            text: 'The 5 locked Zone Treasures per Game draw without replacement from `zone_deck` = [Gem, Potion, Book, Book, Chest] (9 guaranteed pts) plus 5 Keys (5 pts) for **14 guaranteed base points per Game** (15 pts at Stage 3 with amortized Gem equity).',
          },
          {
            type: 'table',
            caption:
              'Exact Bayesian extra_deck Chest Counting Table Inside a Single 5-Bag (Prior: 1/4 Two-Chest Bag, 3/4 One-Chest Bag)',
            headers: [
              'Draws Seen ($m$)',
              'Chests Seen ($k$)',
              '$\\mathbb{P}(\\text{Next} = \\text{Chest})$',
              '$\\mathbb{E}[\\text{Next}]$ (Stg 1–2)',
              '$\\mathbb{E}[\\text{Next}]$ (Stg 3)',
              'Actionable Signal',
            ],
            rows: [
              ['0', '0', '**25.00%**', '2.000 pts', '2.250 pts', 'Fresh 5-bag baseline.'],
              ['1', '0', '**30.00%**', '2.200 pts', '2.433 pts', 'Slightly Chest-rich.'],
              ['1', '1', '**10.00%**', '1.400 pts', '1.700 pts', 'Chest-depleted.'],
              ['2', '0', '**38.10%**', '2.524 pts', '2.730 pts', 'Elevated Chest equity.'],
              ['2', '1', '**11.11%**', '1.444 pts', '1.741 pts', 'Low Chest equity.'],
              ['2', '2', '**0.00%**', '1.000 pts', '1.333 pts', 'Zero Chests remain in this 5-bag.'],
              ['3', '0', '**53.85%**', '3.154 pts', '3.308 pts', 'Over half chance of Chest.'],
              ['3', '1', '**12.50%**', '1.500 pts', '1.792 pts', 'Low Chest equity.'],
              [
                '4',
                '0',
                '**100.00%**',
                '**5.000 pts**',
                '**5.000 pts**',
                '**Guaranteed [[item:4]] Chest next — feed Long Hand +12 (+10) or Duplicate.**',
              ],
              ['4', '1', '**14.29%**', '1.571 pts', '1.857 pts', '1/7 chance of wildcard 2nd Chest.'],
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Theorem 5.2 — Cap-Slot Dominance & Gem Shadow Price',
            paragraphs: [
              '**2.22×–2.50× Cap-Slot Multiplier:** A random `extra_deck` drop yields 2.00 pts (Stages 1–2) or 2.25 pts (Stage 3). Spending that cap slot on **Duplicate (24) on a Chest** pays **+5.00 deterministic points** (2.22×–2.50×; single-Zone ceiling **+50 pts**).',
              '**Stage-3 Gem Shadow Price (1.00 pt):** Collecting a Gem banks +1 pt immediately, so spending 1 stored Gem forfeits only **1.00 pt** of amortized O Cofre equity.',
              'At Stage 3, Expensive Kill (48) on a Rooster nets **+1.25 pts** (+2.25 − 1.00). Trash Rod +77 nets **+3.50 pts/Gem** on Mushrooms +55, **+4.00 pts/Gem** on Long Hand +12 (Chest), and **+10.25 pts/Gem** on Mushrooms +53 (5+ Animals).',
            ],
          },
          {
            type: 'widget',
            widget: 'deck-odds',
          },
        ],
      },
      {
        id: 't5-tactics',
        heading: 'Tactical Implications',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Protect the 10-cap for Duplicate + Chest:** Avoid spending cap slots on random Golden, Lost Treasure, Hidden Treasure, or Rooster drops before exhausting Duplicate casts onto a floor Chest (+5.00 vs. +2.25 pts/slot).',
              '**Defer overflow with Time Warp (27):** At 10/10 extra Treasures, killing a Rooster drops nothing. Cast Time Warp on excess Roosters or Chests to move them into the next Zone’s 0/10 cap (+2.25 pts per Rooster or +5.00 pts per Chest copy).',
              '**Count to four in `extra_deck`:** After four consecutive non-Chest bonus drops, draw 5 is **100.00% Chest**. Time a Rooster kill, Mushrooms +55, or The Pillar so Long Hand +12 (+10 pts) or Duplicate multiplies that Chest.',
              '**Use the cap-10 overshoot on Mushrooms +53:** Mushrooms Upgrade 53 (Treasure of Five) checks `extra_treasures_spawned < 10` once before spawning all five Treasures, allowing a Zone at 9/10 to reach **14/10**.',
            ],
          },
        ],
      },
    ],
    traceIds: [
      'c1_cap9_golden',
      'c1_cap10_golden',
      'c1_cap10_duplicate',
      'c1_cap10_rooster_drop',
      'c3c_5gem_5maxed_opt2',
      'd_art6_upg53_five_cap7',
    ],
  },

  // =========================================================================
  // THEOREM 6 — PROCEDURAL 6-ROOM ATLAS & ZONE 4 LOCK-COLLAPSE PARADOX
  // =========================================================================
  {
    id: 'theorem-6',
    number: 6,
    slug: 'procedural-zone-atlas',
    title: 'Procedural 6-Room Atlas & the Zone 4 Lock-Collapse Paradox',
    subtitle:
      'Structural and tour-length statistics across 60,000 generated rooms identifying Zone 4 as the shortest loot tour and Zone 2 and the Secret Room as the tightest clocks.',
    headline:
      'Across 60,000 procedural rooms, Zone 4 has the shortest optimal tour (15.95 actions, +8.05 Frog margin) as 3.98 Locks vanish (-48.8% niches), while Zone 2 (9.60% > 24) and the Secret Room (14.03% > 24) are the main reinforcement traps.',
    keyResult: 'Zone 4 Tour 15.95 (-48.8% Niches) · Zone 2 9.60% & Secret 14.03% > 24',
    readingMinutes: 8,
    sections: [
      {
        id: 't6-intuition',
        heading: 'Background',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every room allows **24 Actions** before the first reinforcement Frog enters through the Entrance Door. Subsequent intervals tighten down the sequence 20 → 15 → 10 → 5 → 5.',
          },
          {
            type: 'paragraph',
            text: 'Raw Wall density parameters do not predict walking tour length. Zone 4 shares Zone 3’s dense (0.375, 0.375) Wall seed, yet across **60,000 generated rooms** (10,000 per room type), Zone 4 has the shortest mean optimal tour in the game.',
          },
          {
            type: 'paragraph',
            text: 'Meanwhile, Zone 2’s vertical Wall skew and the Secret Room’s dense horizontal layout push 9.60% and 14.03% of rooms past 24 pure walking steps before accounting for combat.',
          },
        ],
      },
      {
        id: 't6-formal',
        heading: 'Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Across $N = 10{,}000$ rooms per type in compiled Rust `zone::generate` and `zone::generate_secret`, define the minimum pure-movement loot tour length (including the final +1 Exit step) as:',
          },
          {
            type: 'math',
            latex:
              'T^* = d_{\\text{open}}(\\text{Wizard}, \\text{Key}) + d_{\\text{unlocked}}(\\text{Key}, \\text{Treasure}) + d_{\\text{unlocked}}(\\text{Treasure}, \\text{Exit}) + 1',
            caption:
              'Measured against the 24-action first reinforcement Frog clock (safety margin = 24 - T*). Secret Room initializes at 25 and ticks to 24 upon modal close.',
          },
          {
            type: 'table',
            caption:
              'Procedural Structural & Tour-Length Atlas (N = 10,000 Rooms Each = 60,000 Total Rooms)',
            headers: [
              'Room',
              'Init (H, V)',
              'Inner Walls (H / V)',
              'Locks',
              'Optimal Tour $T^*$ (p90)',
              'Frog Margin 24 − $T^*$',
              '$P(T^* > 24)$',
              '$P(T^* > 18)$',
            ],
            rows: [
              [
                '**Zone 1**',
                '(.125, .125)',
                '4.85 (2.42 / 2.43)',
                '1.83',
                '16.16 ± 3.20 (20)',
                '+7.84',
                '0.87%',
                '23.9%',
              ],
              [
                '**Zone 2**',
                '(.125, .375)',
                '9.24 (**2.19 / 7.05**)',
                '1.47',
                '**18.40 ± 4.60** (24)',
                '**+5.60**',
                '**9.60%**',
                '**43.2%**',
              ],
              [
                '**Zone 3**',
                '(.375, .375)*',
                '9.78 (4.66 / 5.12)',
                '1.30',
                '17.36 ± 3.89 (22)',
                '+6.64',
                '4.27%',
                '34.8%',
              ],
              [
                '**Zone 4**',
                '(.375, .375)†',
                '8.72 (4.20 / 4.51)',
                '**3.98**',
                '**15.95 ± 4.04** (21)',
                '**+8.05**',
                '2.50%',
                '25.0%',
              ],
              [
                '**Zone 5**',
                '(.250, .250)',
                '9.01 (4.45 / 4.56)',
                '1.47',
                '18.25 ± 4.25 (24)',
                '+5.75',
                '**7.63%**',
                '**43.2%**',
              ],
              [
                '**Secret Room**',
                '(.375, .250)',
                '**10.52** (6.29 / 4.23)',
                '1.36',
                '**19.56 ± 4.74** (26)',
                '**+4.44**',
                '**14.03%**',
                '**54.4%**',
              ],
            ],
          },
          {
            type: 'table',
            caption:
              'Economy Geometry & Combat Wave Atlas Across All 6 Room Types (N = 10,000 Rooms Each)',
            headers: [
              'Room',
              'The Pillar ≥ 1 (Mean)',
              'Hidden Treasure Pre-Key (Mean)',
              'Hidden Treasure Post-Key (Mean)',
              'Thorns 0-Wall Tiles',
              'Mean Wave HP',
              'Mean Roosters',
            ],
            rows: [
              ['**Zone 1**', '74.71% (1.21)', '84.10% (1.73)', '74.27% (1.43)', '**5.19**', '**7.00**', '0.00'],
              ['**Zone 2**', '69.56% (1.12)', '98.27% (3.70)', '96.68% (3.42)', '2.81', '**8.50**', '0.00'],
              ['**Zone 3**', '**86.07%** (1.75)', '97.90% (3.43)', '97.76% (3.45)', '2.37', '**9.00**', '0.00'],
              [
                '**Zone 4**',
                '**49.12%** (0.67)',
                '**99.89%** (**5.10**)',
                '92.85% (**2.61**)',
                '2.10',
                '**10.00**',
                '**0.50**',
              ],
              ['**Zone 5**', '65.97% (1.02)', '98.24% (3.67)', '96.76% (3.42)', '3.02', '**12.00**', '**1.50**'],
              ['**Secret Room**', '57.25% (0.82)', '99.62% (4.52)', '99.24% (4.30)', '2.38', '**10.50**', '**1.00**'],
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Three Structural Findings of the 6-Room Atlas',
            paragraphs: [
              '**1. Zone 4 Lock-Collapse Paradox:** Zone 4 converts 2.5+ detour Walls into Locks (3.98 total). Unlocking removes all Locks together, cutting tour length to **15.95 (+8.05 margin)** and 3-wall niches by **-48.8%** (5.10 → 2.61).',
              '**2. Anti-Stall Traps (Zone 2 & Secret Room):** Zone 2’s vertical walls (7.05 V vs. 2.19 H) push **9.60%** of tours past 24 steps (43.2% > 18). The Secret Room averages **10.52 walls**, a **19.56** tour, and **14.03% > 24** walking steps.',
              '**3. The Pillar Peak & Roosters:** The Pillar (38) peaks in **Zone 3** (86.07% ≥ 1, mean 1.75) and troughs in pre-unlock Zone 4 (49.12%, 0.67). A 5-Zone Game averages **2.00 Roosters**: 1 (25%), 2 (50%), or 3 (25%), in Zones 4–5.',
            ],
          },
          {
            type: 'widget',
            widget: 'zone-atlas',
          },
        ],
      },
      {
        id: 't6-tactics',
        heading: 'Tactical Implications',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Sequence Zone 4 casts around the Key:** Cast Hidden Treasure (37) **before** picking up the Key (5.10 mean 3-wall niches). Cast The Pillar (38) **after** picking up the Key, once vanishing Locks isolate neighboring Walls.',
              '**Budget the clock on Turn 1 in Zone 2 and the Secret Room:** Pure walking tours routinely reach 20–26 steps. Avoid chasing fleeing Ghosts and reserve Demolition, Teleport, The Exit, or Long Hand for switchback cuts.',
              '**Scout and place Thorns in Zone 1:** Zone 1 averages 5.19 zero-wall tiles (more than double Zones 3–4) and reaches 11.88 bits Turn-1 scouting EIG before Zone 2 vertical walls restrict lanes.',
              '**Prepare for Zone 5’s 12.0-HP wave:** Zone 5 averages 1.50 Roosters (50% chance of two Roosters) and 12.00 total Animal HP. Carry a combat or Duplicate Wand and armed Strong Right Arm out of Zone 4 when possible.',
            ],
          },
        ],
      },
    ],
    traceIds: [
      'levelgen_z0_s0',
      'levelgen_z3_s0',
      'b2_secret_enter_modal',
      'd_art5_ai_reinforce_blocked_2',
    ],
  },

  // =========================================================================
  // THEOREM 7 — STREAK COMBINATORICS, PASS-0 LAWS & POST-V1.10 ARTIFACTS
  // =========================================================================
  {
    id: 'theorem-7',
    number: 7,
    slug: 'streak-combinatorics-and-artifacts',
    title: '50-Game Streak Combinatorics, Pass-0 Laws & Post-v1.10 Artifact Engines',
    subtitle:
      'Exact Animal upgrade schedules, species spawn multipliers, Pass-0 and Phase Walls rules, queue-order invariants, and verified v1.10 Artifact engines.',
    headline:
      'Streak Animal upgrades scale as U(s) = min(floor((s+1)/5), 10) with 40.951% presence per upgrade and a 3.75× Shrimp/Lizard spawn multiplier, paired with Pass-0 2-pass/1-pass laws, open-only Phase Walls melee, and 80/80 verified Artifact upgrades.',
    keyResult: 'U(s) ≤ 10 · 3.75× Spawn Multiplier · 40.951% Presence · 80/80 Upgrades',
    readingMinutes: 11,
    sections: [
      {
        id: 't7-intuition',
        heading: 'Background',
        blocks: [
          {
            type: 'paragraph',
            text: 'Starting on Game 5 of a Streak, the game activates a 10-entry schedule of **Animal Upgrades** giving each species one Wand (0–9) and one Trait (10–19). Meanwhile, the Wizard builds up to 5 Artifacts (0–9) and 20 Artifact Upgrades (0–79).',
          },
          {
            type: 'paragraph',
            text: 'Clearing Zone 5 of Game 50 completes the Streak campaign. Species threat scales directly with spawn volume: Shrimps and Lizards appear **3.75× as often** as Roosters and confront you on Turn 1 of Zone 1 with unidentified Wands.',
          },
          {
            type: 'paragraph',
            text: 'All rules below for Pass 0, Phase Walls, queue ordering, and all 80/80 Artifact upgrades and 20/20 Animal upgrades are verified bit-for-bit across 973 live oracle traces and 2,064+ continuous turns.',
          },
        ],
      },
      {
        id: 't7-formal',
        heading: 'Statement & Exact Numbers',
        blocks: [
          {
            type: 'math',
            latex:
              'U(s) = \\min\\!\\left(\\left\\lfloor\\frac{s+1}{5}\\right\\rfloor, 10\\right), \\qquad \\mathbb{P}(\\text{specific upgrade in Streak}) = 1 - \\left(\\frac{9}{10}\\right)^5 = 40.951\\%',
            caption:
              'At k unlocked upgrades, any fixed species holds its Wand w.p. k/10, its Trait w.p. k/10, and both w.p. k(k-1)/90. Wand-modifying Traits (Wand Pierces Walls, Extra Wand Charge) unlock dormantly before their Wand w.p. 50.0%. Winning Zone 5 at streak + 1 ≥ 50 completes the campaign and resets streak, streak_score, gems, and keys to 0.',
          },
          {
            type: 'table',
            caption:
              'Exact Species Spawn Frequency Multiplier Across 5 Main Zones (25 Total Spawns / Game)',
            headers: [
              'Species',
              'Zone 1',
              'Zone 2',
              'Zone 3',
              'Zone 4',
              'Zone 5',
              'Spawns / Game',
              'Threat Multiplier vs. Rooster',
            ],
            rows: [
              ['[[creature:0]] **Shrimp**', '2.5', '1.5', '1.0', '1.0', '1.5', '**7.50** (30%)', '**3.75×**'],
              ['[[creature:2]] **Lizard**', '2.0', '2.5', '1.0', '1.5', '0.5', '**7.50** (30%)', '**3.75×**'],
              ['[[creature:3]] **Frog**', '0.0', '0.5', '1.5', '1.0', '1.0', '**4.00** *(+reinf.)*', '**2.00×**'],
              ['[[creature:1]] **Ghost**', '0.5', '0.5', '1.5', '1.0', '0.5', '**4.00** *(+2.5 Sec.)*', '**2.00×**'],
              ['[[creature:4]] **Rooster**', '0.0', '0.0', '0.0', '0.5', '1.5', '**2.00** *(+1.0 Sec.)*', '**1.00×**'],
            ],
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Pass-0, Phase Walls, Two-Flag Drain & Queue-Order Laws (v1.10 Verified)',
            paragraphs: [
              '**1. Pass 0 Animal Wands:** Before movement, Hostiles run 2 cast passes, then Friendlies run 1 pass. Open-adjacent melee suppresses casting (0 draws). Wand Heal (1), Wand Shrimp (3), and Wand Collection (8) fire off-LOS.',
              '**2. Two-Flag Drain Law:** Spending an Animal Wand flips only `wand_drained` and keeps passive Traits (Follow Next Zone, Phase Walls, etc.) active. Casting Drain (25) flips both `wand_drained` and `trait_drained`.',
              '**3. Phase Walls (11) Open-Only Melee Law:** Phase Walls permits moving across inner Walls and Locks (preferring wall-crossing shortest paths when d > 0). However, melee attacks and Pass-0 suppression strictly require `WallKind::Open`.',
              '**4. Queue Order Pins:** Shuffle pins Haruspex (+0) to `active[0]`, Recharge Lantern (+19) to `active[n-2]`, and Trash Rod (+79) to `active[n-1]`. Without +79, Trash Rod still avoids `active[0]` when `owned_count >= 2`. New 5-Gem Artifacts insert into `active[1..]`.',
              '**5. Personal Wand +68 Prepend Law:** Personal Wand (`wands[5]`) does not recharge on Zone exits. However, drafting Savings (+68..+71) for a discarded Personal Wand adds +1 Charge and prepends it directly to `active[0]` (0 draws).',
            ],
          },
          {
            type: 'table',
            caption:
              'Top Live-Verified Post-v1.10 Artifact Engines (80 / 80 Artifact Upgrades Bit-for-Bit Verified)',
            headers: ['Artifact Engine', 'Core Upgrades', 'Exact Verified v1.10 Behavior & Score / Survival Yield'],
            rows: [
              [
                '[[artifact:6]] **Mushrooms (6)**',
                '+53 Five · +54 Heal · +55 One',
                '+55 drops **2 Treasures** on a 1-Animal hit (+4.0–4.5 EV). +53 checks `extra_treasures_spawned < 10` once and drops **all 5 Treasures** (overshooting 7 → 12 up to **9 → 14**, +11.25 Stage-3 EV). +54 bridges and heals Wizard (+1) and Scarecrow without incrementing `hit_len`, enabling +54 + 55 on one adjacent Animal. Without +54, Scarecrow is excluded.',
              ],
              [
                '[[artifact:9]] **Trash Rod (9)**',
                '+77 Expensive Recycle',
                'Consumes Trash Rod, restores chosen discarded Artifact to `active[0]`, and spends 1 Gem to recycle a **2nd** discarded Artifact into `active[1]`. Becomes **100% deterministic** when the discard pool holds exactly two Artifacts (+3.50 to +10.25 pts/Gem).',
              ],
              [
                '[[artifact:1]] **Long Hand (1)**',
                '+8 Rooster · +9 Drunk · +10 Study · +12 Riches',
                '+9 **full-heals Wizard to 5/5 HP** (never Animals). +10 replaces a Book’s 1-slot reveal with a full 5-slot Wand reveal. +8 lifts any Item under a Rooster, kills the Rooster, and collects **both** Items (doubled by +12, paying +10 pts per Chest).',
              ],
              [
                '[[artifact:8]] **Personal Wand (8)**',
                '+64..+67 Identify · +68..+71 Savings',
                'Independent 6th Wand (`wands[5]`, ignores `cross_counts`, up to 6 Charges and 5 revealed slots upon entering `active[0]`). Does not recharge on Zone exit; upgrading a discarded Personal Wand with +68..+71 adds +1 Charge and revives it to `active[0]`.',
              ],
              [
                '[[artifact:7]] **Escape Cloak (7)**',
                '+56 Amulet · +60 Cover · +61 Golden · +62 Heal',
                'Checked **after Foe Pass 0**, counting only awake non-entering non-skipped open-adjacent Foes and reflecting in actor order (0 `ai_dirs` shuffles). Together, +56/+60/+61/+62 sustain a 1 HP survival and Golden farming loop.',
              ],
            ],
          },
        ],
      },
      {
        id: 't7-tactics',
        heading: 'Tactical Implications',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Weight Shrimp and Lizard upgrades 3.75× above Rooster upgrades:** First Strike Double, Wand Attack, Wand Sleep, or Wand Discard Artifact on Shrimps or Lizards appears 7.5 times per Game starting in Zone 1. Draft Escape Cloak, Scarecrow, or Mushrooms +54 accordingly.',
              '**Apply Eat Corpses, Phase Walls, and Toxic cure rules:** Injured Eat Corpses (12) Animals on blood eat and skip adjacent melee. Inner Walls still block melee from Phase Walls (11) Foes. Wizard Toxic ticks every **10** actions and is cured by any Wizard heal (Potion, Artifact Heals, Mushrooms +54, Long Hand +9, or Foe Wand Heal even at 5/5 HP; Earth Heal and Shrimp Cocktail at ≤ 4/5 HP).',
              '**Build a 2-Artifact discard pool before Trash Rod +77:** Spend only your two top-EV Artifacts (such as Mushrooms +53/+55 and Long Hand +12 or Personal Wand) before firing Trash Rod +77 so both return deterministically to `active[0]` and `active[1]`.',
              '**Manage Zone-5 Victory carryovers:** Exiting Zone 5 carries Time Warp Items and Actors, Scarecrow +44, and living Follow Next Zone Foes into Game $k + 1$ Zone 1. Warp Chests and allies forward, kill hostile Follow Next Zone Foes before exiting, and note Game 50 Victory resets Streak state cleanly.',
            ],
          },
        ],
      },
    ],
    traceIds: [
      'art6_mushrooms_upg_55_two_treasures',
      'd_art6_upg53_five_cap7',
      'd_art6_upg54_55_wiz_count',
      'd_art9_upg77_recycle_gem2',
      'd_art1_upg8_rooster_on_gem',
      'd_art1_upg9_potion_all',
      'd_art1_upg10_book_s2',
      'd_art8_zone_exit_chg0',
      'a1e_eat_corpses_vs_adjacent_melee',
      'a2e_wizard_toxic_earth_heal',
    ],
  },
];
