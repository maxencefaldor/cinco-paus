import type { DocChapter } from '../types/content';

export const THEOREMS_CHAPTER: DocChapter = {
  slug: 'theorems',
  group: 'theorems',
  order: 8,
  title: 'Formal Mathematical Theorems',
  subtitle: 'Seven exact theorems, proofs, and quantitative mastery laws derived from Cinco Paus v1.10',
  summary:
    'Publication-grade mathematical analysis of Cinco Paus v1.10: effect sampling skew, Shannon EIG scouting, blind-fire crossover, bipartite parity, 5-bag variance collapse, Zone 1–5 topology, and Streak combinatorics.',
  sections: [
    {
      id: 'theorem-summary',
      heading: 'Executive Summary of the Seven Theorems',
      blocks: [
        {
          type: 'paragraph',
          text: 'Every constant, probability, information-gain measurement, and proof below is derived directly from our bit-exact Rust simulator (`cinco-core`, verified `1,927 / 1,927` against live `CincoPaus.app` v1.10 traces) and reproduced programmatically via `scripts/analyze_theorems.py`.',
        },
        {
          type: 'table',
          caption: 'Headline Results Across All Seven Formal Theorems (v1.10 Exact)',
          headers: ['#', 'Theorem', 'Key Quantitative Result', 'Practical Mastery Imperative'],
          rows: [
            [
              '**1**',
              '**Effect Sampling & Positional Skew**',
              '`207` `HARDBAN` edges, `44` `SOFTBAN` edges, complete $K_6$ economy clique. `ShrimpCocktail` is `3.34×` top-heavy; `Golden` via `sample_slot` is legal on only **`31.11%`** of `Wand`s (`0.00%` if `slots[4] ∉ GOLDEN_UNLOCK`).',
              'Expect killers at the top and utilities/modifiers at the bottom; revealing 1 of $K_6$ eliminates all 5 others; never `Forget`-fish for `Golden` when `slots[4]` is outside the 19 unlock effects.',
            ],
            [
              '**2**',
              '**Optimal Shannon EIG Scouting**',
              'Safe-range `Animal` blind-fire achieves **`13.49–14.40 bits`** (`91.5%–92.3%` of board-optimal) at only `-0.092` mean HP delta. `(2,2)` (`10.82–11.17 b`) & East L-corner (`10.61–10.78 b`) strictly beat East 3-wall niche (`9.31–9.51 b`).',
              'Refutes the "scout East 3-wall niches" heuristic (`-1.27` to `-1.30` bits). Shoot safe-range `Animal`s first; on empty lanes, shoot `(2,2)` or East L-corners at full HP, and South (`EarthHeal`) once wounded.',
            ],
            [
              '**3**',
              '**Blind-Fire vs. Melee Crossover**',
              'Exact phase transition at **3 HP** (`N = 50,000` casts/species): blind-fire loses HP on `Shrimp` (`-0.71`), `Ghost` (`-0.64`), `Lizard` (`-0.25`/`-0.17`), and **wins** on `Frog` (`+0.07`/`+0.17`) & `Rooster` (`+0.34`/`+0.42`, `0.00%` upward polymorph).',
              'Melee Shrimps, Ghosts, and Lizards (`HP >= 2`); blind-fire open against a Lizard at `1 HP` (`62.49%` vs. `0%` survival); always blind-fire Frogs & Roosters.',
            ],
            [
              '**4**',
              '**Bipartite Parity Conservation**',
              'Every 5×5 `Zone` is strictly bipartite under $(x+y) \\bmod 2$. **`46.49%`** of Lizards & Frogs spawn on unfavorable even parity; burning 1 dud `Charge` at distance 2 saves **`1.00 HP` in `1,258 / 1,258` (`100.00%`)** of duels.',
              'Count $(x+y) \\bmod 2$ before engaging any Lizard or Frog; on even parity, stall once at graph distance 2 to claim first strike (`Lizard: 2 → 1` HP, `Frog: 3 → 2` HP).',
            ],
            [
              '**5**',
              '**10-Cap, 5-Bag Variance & Gem Floor**',
              '5-bag `[X, 1, 2, 3, 4]` cuts 5-draw variance by **`5×` (`80%`)**. Asymptotic Stage-3 `Gem` floor = **`2.00` pts** → random `extra_deck` mean = **`2.25` pts** vs. `Duplicate` on `Chest` = **`5.00` pts/cap-slot (`2.22×–2.50×`)**.',
              'Reserve the 10-cap for `Chest` `Duplicate` (ceiling `+50` pts/`Zone`); `TimeWarp` excess Roosters/Chests across `Zone` exits; card-count 5-bags (`4` non-Chests = `100%` `Chest` next).',
            ],
            [
              '**6**',
              '**Procedural Zone 1–5 & Secret Atlas**',
              'Across `60,000` `Zone`s: **Zone 4** has the shortest tour (`15.95`, `+8.05` margin) via `3.98` collapsing `Lock`s; **Zone 2** (`9.60%` > 24) & **Secret Room** (`14.03%` > 24) are the real anti-stall traps.',
              'In Zone 4, cast `HiddenTreasure` *before* `Key` (`5.10 → 2.61` niches) and `ThePillar` *after* `Key`. Plan direct tours immediately in Zone 2 & Secret Room.',
            ],
            [
              '**7**',
              '**Streak Meta & Post-v1.10 Artifacts**',
              '$U(s) = \\min(\\lfloor(s+1)/5\\rfloor, 10)$. `Shrimp`/`Lizard` spawn `7.50×/Game` (**`3.75×`** `Rooster`). Specific upgrade probability = **`40.951%`**; dormant wand-trait rate = **`50.0%`**.',
              'Prioritize `Shrimp`/`Lizard` counters; exploit `EatCorpses` melee skip; control discard pool for deterministic `TrashRod +77`; overshoot 10-cap via `Mushrooms +53` (`9 → 14`).',
            ],
          ],
        },
      ],
    },

    // =========================================================================
    // THEOREM 1
    // =========================================================================
    {
      id: 'theorem-1-sampling',
      heading: 'Theorem 1 — Effect Sampling Laws, Positional Skews & Deduction Matrix',
      blocks: [
        {
          type: 'paragraph',
          text: 'Let $V = \\{0, 1, \\dots, 49\\}$ be the 50 canonical `Effect`s. Within any 5-slot `Wand` $(e_0, e_1, e_2, e_3, e_4)$, every ordered slot pair $(e_i, e_j)$ with $0 \\le i < j \\le 4$ is governed by `HARDBAN` $G_H = (V, E_H)$ ($|E_H| = 207$: `21` symmetric pairs + `165` asymmetric ordering bans) and `SOFTBAN` $G_S = (V, E_S)$ ($|E_S| = 44$: `11` symmetric pairs + `22` asymmetric edges, each surviving independently with probability $1/3$ without short-circuiting).',
        },
        {
          type: 'math',
          label: 'Theorem 1.1 & 1.2 (K6 Clique and Pool-Shrinkage Law)',
          latex: '\\mathcal{C}_6 = \\{18, 24, 36, 37, 38, 39\\} \\cong K_6 \\subset G_H, \\qquad \\mathbb{P}(e_k = e \\mid e \\notin \\{e_0,\\dots,e_{k-1}\\}) = \\mathbb{E}\\!\\left[\\frac{1}{|\\mathcal{P}_k|}\\right]',
          caption: 'Zero-in-degree effects climb monotonically toward slot 4 as |P_k| shrinks; high-in-degree killers (d_H^- ≥ 7) decay exponentially down the Wand.',
        },
        {
          type: 'paragraph',
          text: 'Across **$N = 100{,}000$ fresh 5-`Wand` hands (`500,000` active `Wand`s)** in single-`Game` mode (`Drain (25) = 0%`), the asymmetry produces a **`2.14×` spread** between the rarest active effect (`Duplicate (24)`: `6.37%`/wand, `0.319`/hand) and the commonest (`LeftRoot (19)`: `13.61%`/wand, `0.681`/hand), and up to a **`3.34×` top-to-bottom positional skew**:',
        },
        {
          type: 'table',
          caption: 'Strongest Directed Ordering Lifts L(v ≺ u) When HardBan(u, v) = true (L(u ≺ v) = 0)',
          headers: ['Forbidden Order (L = 0)', 'Permitted Reverse', 'Reverse Lift', 'Immediate Deduction on Revealing Top Slot'],
          rows: [
            ['`#35` Collection $\\not\\prec$ `#24` Duplicate', 'Duplicate $\\prec$ Collection', '**2.028×**', 'Revealing `Collection` eliminates `Duplicate` on every slot below it.'],
            ['`#36` LostTreasure $\\not\\prec$ `#21` TeleportOther', 'TeleportOther $\\prec$ LostTreasure', '**1.946×**', '`LostTreasure` bans both `TeleportOther` & `TimeWarp` below it.'],
            ['`#10` FinishOff $\\not\\prec$ `#04` Password', 'Password $\\prec$ FinishOff', '**1.840×**', '`FinishOff` bans `Password` below it, whereas `Password` permits `FinishOff`.'],
            ['`#05` ShrimpCocktail $\\not\\prec$ `#28` TheMirror', 'TheMirror $\\prec$ ShrimpCocktail', '**1.813×**', 'All 10 conditional killers ban `TheMirror` & `Drain` below them.'],
            ['`#48` ExpensiveKill $\\not\\prec$ `#00` Attack', 'Attack $\\prec$ ExpensiveKill', '**1.808×**', '`ExpensiveKill` bans **14** killers/damage effects below it (`0,4,5,7..14,25,28,49`).'],
            ['`#27` TimeWarp $\\not\\prec$ `#00` Attack', 'Attack $\\prec$ TimeWarp', '**1.654×**', '`TimeWarp (27)` & `TeleportOther (21)` each ban **22 effects** below them — zero direct beam killers below!'],
          ],
        },
        {
          type: 'callout',
          variant: 'proof',
          title: 'Theorem 1.3 — Proof of the Golden (39) Terminal-Slot Law',
          body: '**Statement:** In `sample_slot(rng, slots, y, has_upgraded)` (used by `Forget (47)`, `Haruspex +2`, `TrashRod +73`, `WandForget`), `Golden (39)` enters the candidate pool iff $(y < 4) \\land (\\text{slots}[4] \\in \\mathcal{G})$, where $\\mathcal{G} = \\{0,1,2,3,4,5,7,8,10,11,12,13,14,26,28,29,33,48,49\\}$ (`19` effects, excluding `9 RoosterDeath`).\n\n**Proof:** In the v1.10 candidate loop for `cand = 39`, the engine initializes `allow_golden = false` and loops `for i = y+1..5`, **overwriting** `allow_golden = (slots[i] in G)` rather than OR-ing it. For $y = 4$, the loop runs 0 times (`false`). For $y < 4$, the final iteration $i = 4$ unconditionally overwrites every earlier iteration, reducing eligibility identically to $\\mathbb{I}[\\text{slots}[4] \\in \\mathcal{G}]$. Because 13 of 19 effects in $\\mathcal{G}$ are top-heavy killers depleted from `slot 4`, only **`31.11%`** of fresh `Wand`s satisfy $\\text{slots}[4] \\in \\mathcal{G}$ (yielding `[1.730%, 1.792%, 1.813%, 1.864%, 0.000%]` by slot $y$), while the remaining **`68.89%`** have strictly **`0.000%`** probability of rolling `Golden`. $\\blacksquare$',
          traceIds: ['wand_o38_g2_w1_k00', 'wand_o38_g3_w1_k00', 'wand_o38_g4_w1_k00'],
        },
        {
          type: 'paragraph',
          text: '**Theorem 1.4 (Cross-Wand Caps & Sequential Column Drift):** Across `wands[0..5]`, copy caps are `3` for `Attack (0)`, `1` for the 10 unique effects `{4, 9, 24, 25, 27, 32, 33, 46, 47, 49}`, and `2` for all remaining 39 effects. Revealing a unique effect zeroes it on the other 4 active `Wand`s and lifts remaining candidates by `+1.69%` on average. Because active `Wand`s are sampled left-to-right with one shared counter, cap-`1` frequency declines **`28.6%` relatively** from **`10.175%` in `Wand 0`** to **`7.266%` in `Wand 4`**, while `Attack (0)` rises from `7.48%` to `8.61%`. `PersonalWand (wands[5])` and `Forget (47)` ignore `cross_counts` entirely.',
        },
        {
          type: 'widget',
          widget: 'wand-deduction',
        },
      ],
    },

    // =========================================================================
    // THEOREM 2
    // =========================================================================
    {
      id: 'theorem-2-scouting',
      heading: 'Theorem 2 — Information-Theoretic Optimal Scouting (Shannon EIG)',
      blocks: [
        {
          type: 'paragraph',
          text: 'Let $\\mathcal{B}$ be the exact Bayesian belief state over all 25 active `Wand` slots (`H_0 = 140.070 bits` at Turn 1). The Expected Information Gain (EIG) of casting action $a$ on board $B$ decomposes cleanly into positive reveals (plus their `HARDBAN` / cap cascades) and pure negative-evidence dud eliminations:',
        },
        {
          type: 'math',
          label: 'Exact Expected Information Gain',
          latex: '\\text{EIG}(a \\mid B) = H(\\mathcal{B}) - \\mathbb{E}_{W \\sim \\text{Prior}}\\!\\left[H(\\mathcal{B}\'(B, a, W))\\right] = \\mathbb{E}[\\Delta H \\mid \\text{rev} \\ge 1]\\,\\mathbb{P}(\\text{rev} \\ge 1) + \\mathbb{E}[\\Delta H \\mid \\text{rev} = 0]\\,\\mathbb{P}(\\text{rev} = 0)',
          caption: 'Initial 25-slot entropy H_0 = 140.070 bits. Choosing the EIG-optimal Turn-1 direction yields 10.851 bits vs. 9.942 random (+0.909 bits).',
        },
        {
          type: 'table',
          caption: 'Scouting Pattern Benchmark Across N = 500 Procedural Zones (Regime 1: HP=5 Full Charges; Regime 2: HP=4, 0-Charge Target, 1 Gem)',
          headers: ['Canonical Scouting Pattern', 'R1 EIG', 'R1 % Opt', 'R1 E[ΔHP]', 'R2 EIG', 'R2 % Opt', 'R2 E[ΔHP]'],
          rows: [
            ['**Board-Optimal Shot**', '**14.626 b**', '100.0%', '-0.448', '**15.761 b**', '100.0%', '-0.357'],
            ['**Blind-Fire Adjacent `Animal`**', '14.073 b', '96.3%', '-0.558', '15.111 b', '95.9%', '-0.442'],
            ['**Center `(2,2)` + `Animal`**', '13.949 b', '94.6%', '-0.298', '14.851 b', '93.6%', '-0.217'],
            ['**Blind-Fire `Animal` (Safe Range)**', '**13.486 b**', '**92.3%**', '**-0.175**', '**14.402 b**', '**91.5%**', '**-0.092**'],
            ['**Center `(2,2)` Empty Lane**', '**10.822 b**', '75.5%', '-0.359', '**11.168 b**', '72.3%', '-0.311'],
            ['**Bottom-Wall Heal (South)**', '9.809 b', '67.2%', '-0.336', '**10.794 b**', '**68.7%**', '**-0.185**'],
            ['**Right-Wall L-Corner (East)**', '**10.606 b**', '72.8%', '-0.324', '**10.776 b**', '68.3%', '-0.319'],
            ['**Right-Wall Open (East)**', '10.514 b', '72.4%', '-0.346', '10.597 b', '67.6%', '-0.340'],
            ['**Generic Open Lane (Empty)**', '9.882 b', '67.8%', '-0.263', '10.409 b', '66.3%', '-0.200'],
            ['**Right-Wall 3-Wall Niche (East)**', '**9.311 b**', '**64.3%**', '-0.354', '**9.509 b**', '**61.3%**', '-0.335'],
          ],
        },
        {
          type: 'callout',
          variant: 'proof',
          title: 'Refutation of the "East 3-Wall Niche" Heuristic (The L-Corner Theorem)',
          body: 'Firing into a 1-tile East 3-wall niche (`9.31` / `9.51 bits`) loses **`1.27–1.30 bits`** versus an East L-corner (`10.61` / `10.78 bits`) — even adding a manual human dud elimination of `HiddenTreasure (37)` ($\\le +0.18$ bits) leaves a net **`> 1.1` bit deficit**. **Geometric Proof:** A 3-wall niche is a U-dead-end (`0` perpendicular open edges), killing **`Reflection (42)`** (`11.65%`); walling off a 1-tile niche disconnects the room, killing **`Build (30)`** (`12.73%`); and a 3-wall tile has zero 0-wall tiles, killing **`Thorns (33)`** (`10.29%`). Trading `34.67%` of combined trigger probability solely to test `HiddenTreasure (37)` (`9.76%`) is strictly suboptimal unless firing from 2+ tiles back through an open 0-wall corridor. Meanwhile, safe-range `Animal` blind-firing strictly **Pareto-dominates** every empty-lane scout on *both* EIG (`+2.66` to `+3.23` bits) and HP preservation (`-0.092` vs. `-0.185` to `-0.435`).',
        },
        {
          type: 'widget',
          widget: 'scouting-chart',
        },
      ],
    },

    // =========================================================================
    // THEOREM 3
    // =========================================================================
    {
      id: 'theorem-3-blind-fire',
      heading: 'Theorem 3 — Blind-Fire vs. Melee Risk-Reward Crossover',
      blocks: [
        {
          type: 'paragraph',
          text: 'Simulating **$N = 50{,}000$ independent fresh-prior casts per species** at point-blank distance (`Wizard (1,1) → Animal (2,1)`, off-center so `TheEarthquake` does not distort generic lanes) reveals an exact **3-HP phase transition** between melee and blind-fire across both **Open** (`(3,1),(4,1)` empty) and **Wall-Backed** (solid wall behind `(2,1)`, enabling `ExactTarget (13)` and point-blank `Explosion (3)` self-damage) geometries:',
        },
        {
          type: 'table',
          caption: 'Point-Blank Blind-Fire vs. Pure Melee (N = 50,000 Casts / Species at HP = 5)',
          headers: [
            'Species (HP)',
            'Open 1-Cast Kill',
            'Open Safe Turn',
            'Open Net HP Saved',
            'Wall-Backed 1-Cast Kill',
            'Wall-Backed Safe Turn',
            'Wall-Backed Net HP Saved',
            'Optimal Policy',
          ],
          rows: [
            ['**Shrimp (1)**', '19.82%', '62.58%', '**-0.712 HP**', '30.27%', '57.08%', '**-0.641 HP**', '**ALWAYS MELEE**'],
            ['**Ghost (1)**', '19.13%', '67.64%', '**-0.639 HP**', '29.58%', '61.81%', '**-0.579 HP**', '**MELEE / CORNER**'],
            ['**Lizard (2)**', '11.69%', '62.49%', '**-0.255 HP**', '18.08%', '56.86%', '**-0.167 HP**', '**MELEE (HP ≥ 2); OPEN CAST AT 1 HP**'],
            ['**Frog (3)**', '11.33%', '62.67%', '**+0.072 HP**', '17.02%', '57.12%', '**+0.165 HP**', '**BLIND-FIRE**'],
            ['**Rooster (4)**', '10.10%', '62.04%', '**+0.336 HP**', '15.74%', '56.27%', '**+0.419 HP**', '**ALWAYS BLIND-FIRE (`0.00%` Poly+)**'],
          ],
        },
        {
          type: 'callout',
          variant: 'tip',
          title: 'Two Crucial Boundary Corollaries (Wounded HP = 4 & Critical HP = 1)',
          body: '**1. Wounded `HP = 4` vs. `Shrimp`:** Activating `ShrimpCocktail (5)` lifts 1-cast Shrimp kill from `19.82% → 25.21%`, yet net encounter HP vs. melee remains sharply negative at **`-0.604 HP`** — still melee Shrimps!\n\n**2. Critical `HP = 1` vs. Adjacent `Lizard`:** Pure melee is **`0.0%` survival** (instant death on counter-attack), whereas blind-fire survives **`62.49%`** in an open corridor vs. **`56.86%`** wall-backed (never blind-fire wall-backed at `1 HP` because `Explosion (3)` adds a **`10.63%`** immediate self-kill rate!). On `Rooster (4 HP)`, upward `Polymorph (23)` risk is identically **`0.00%`** because every other species has strictly lower HP (`1–3`).',
        },
        {
          type: 'widget',
          widget: 'blind-fire',
        },
      ],
    },

    // =========================================================================
    // THEOREM 4
    // =========================================================================
    {
      id: 'theorem-4-parity',
      heading: 'Theorem 4 — Bipartite Parity Conservation & Turn-Wasting',
      blocks: [
        {
          type: 'paragraph',
          text: 'Every walkable `Zone` graph $G = (V, E)$ is a subgraph of the 5×5 square grid and therefore strictly bipartite under the checkerboard 2-coloring $\\chi(x, y) = (x + y) \\bmod 2 \\in \\{0, 1\\}$. Every valid orthogonal edge connects opposite colors, so every path between `Wizard` and `Foe` $A$ — regardless of wall detours or loops — has length $L \\equiv p_t = \\chi(\\text{pos}_W) \\oplus \\chi(\\text{pos}_A) \\pmod 2$.',
        },
        {
          type: 'math',
          label: 'Theorem 4.1 (Parity Conservation & Flip Criterion)',
          latex: 'p_{t+1} = (\\chi_W + \\Delta\\chi_W) \\oplus (\\chi_A + \\Delta\\chi_A) = p_t \\oplus (\\Delta\\chi_W \\oplus \\Delta\\chi_A)',
          caption: 'Pure movement (Δχ_W = 1, Δχ_A = 1) strictly conserves p_t; flipping parity requires Δχ_W ⊕ Δχ_A = 1.',
        },
        {
          type: 'callout',
          variant: 'proof',
          title: 'Complete Classification of Legal Parity-Flip Operators & Empirical Verification',
          body: 'Parity flips ($p: 0 \\to 1$) **if and only if** either:\n- **`Wizard` stalls ($\\Delta\\chi_W = 0, \\Delta\\chi_A = 1$):** casting any non-`Instant`, non-odd-`Teleport` `Wand` (including a deliberate dud!), activating a non-instant `Artifact`, executing an even-length `Teleport (20)` / even-parity `PermutationSphere`, or melee-striking a *different* adjacent `Animal`; **or**\n- **`Foe` stalls ($\\Delta\\chi_W = 1, \\Delta\\chi_A = 0$):** `Instant (44)` free move, `Toxic (26)` damage tick (`4 → 0`), `EatCorpses (12)` blood heal, `Shy (18)` adjacency refusal, waking a sleeping `Foe`, or ally-blocked `Trapped`.\n\n**Empirical Verification (`10,000` Procedural `Zone`s):** Exactly **`46.49%`** of `Lizard`s (`46.47%`, `6,979 / 15,019`) and `Frog`s (`46.52%`, `3,707 / 7,968`) spawn on unfavorable even parity ($p_0 = 0$). Across **`1,258 / 1,258` (`100.00%`)** isolated even-parity 1-on-1 duels (`848` `Lizard` + `410` `Frog`), burning 1 dud `Charge` at graph distance $d_G = 2$ strictly saves **`1.0000 HP`** (`Lizard: 2 → 1` HP, `-50%`; `Frog: 3 → 2` HP, `-33%`) with **zero exceptions** across all wall topologies. $\\blacksquare$',
        },
      ],
    },

    // =========================================================================
    // THEOREM 5
    // =========================================================================
    {
      id: 'theorem-5-economy',
      heading: 'Theorem 5 — The 10-Cap, extra_deck Variance Collapse & Gem Shadow Price',
      blocks: [
        {
          type: 'paragraph',
          text: 'When `extra_deck` empties, v1.10 refills it by sampling one bonus wildcard $X \\sim \\text{Uniform}(\\{\\text{Gem}, \\text{Potion}, \\text{Book}, \\text{Chest}\\})$ and shuffling the 5-bag $B = \\text{Shuffle}([X, \\text{Gem}, \\text{Potion}, \\text{Book}, \\text{Chest}])$. Every slot $B_j$ has exact marginal probability $\\frac{1}{5}(1 + \\frac{1}{4}) = \\frac{1}{4}$ for each `Treasure` type, yet the full 5-bag sum $S_5 = 8 + v(X)$ collapses 5-draw score variance by **exactly `5×` (`80%`)**:',
        },
        {
          type: 'math',
          label: 'Theorem 5.1 (Exact Bag Moments & Stage-3 Gem Floor)',
          latex: 'v_3(\\text{Gem}) = 1 + \\frac{5}{5} = 2.00\\text{ pts}, \\quad \\mu_3 = 2.25\\text{ pts}, \\quad \\text{Var}(S_5^{(3)}) = \\frac{43}{16} = 2.6875 \\;\\Big(\\text{vs. } 13.4375\\text{ i.i.d.}\\Big)',
          caption: 'Stages 1–2 direct scores v_{1,2} = (1,1,1,5) give μ = 2.00, Var(S_5) = 3.00 (vs. 15.00 i.i.d.), ρ = -0.20 intra-bag correlation.',
        },
        {
          type: 'table',
          caption: 'Exact Bayesian extra_deck Chest Card-Counting Table Inside One 5-Bag',
          headers: ['Draws Seen (m)', 'Chests Seen (k)', 'P(Next = Chest)', 'E[Next] (Stg 1–2)', 'E[Next] (Stg 3)', 'Actionable Signal'],
          rows: [
            ['0', '0', '**25.00%**', '2.000 pts', '2.250 pts', 'Fresh 5-bag baseline.'],
            ['1', '0', '**30.00%**', '2.200 pts', '2.433 pts', 'Slightly `Chest`-rich.'],
            ['1', '1', '**10.00%**', '1.400 pts', '1.700 pts', '`Chest`-depleted.'],
            ['2', '0', '**38.10%**', '2.524 pts', '2.730 pts', 'Elevated `Chest` equity.'],
            ['2', '2', '**0.00%**', '1.000 pts', '1.333 pts', 'Zero `Chest`s remain in current 5-bag!'],
            ['3', '0', '**53.85%**', '3.154 pts', '3.308 pts', 'Over half chance of `Chest`.'],
            ['4', '0', '**100.00%**', '**5.000 pts**', '**5.000 pts**', '**Guaranteed `Chest` next — feed `LongHand +12` (`+10`) or `Duplicate`!**'],
            ['4', '1', '**14.29%**', '1.571 pts', '1.857 pts', '`1/7` chance of wildcard 2nd `Chest`.'],
          ],
        },
        {
          type: 'paragraph',
          text: '**Theorem 5.2 (Cap-Slot Dominance & Gem Shadow Price):** Spending 1 of a `Zone`’s 10 extra-`Treasure` cap slots on **`Duplicate (24)` targeting a `Chest`** yields **`+5.00` deterministic pts** vs. `2.00–2.25` pts for a random `extra_deck` drop — a **`2.22×–2.50×` cap multiplier** (theoretical single-`Zone` cap-10 ceiling **`+50` pts**). At Stage 3, spending `1` stored `Gem` costs exactly **`1.00` pt** of amortized *O Cofre* equity: `ExpensiveKill (48)` on a `Rooster` nets `+2.25 - 1.00 = +1.25` pts (+ up to `3` HP saved), while `TrashRod +77` nets **`+3.50` pts/Gem** on `Mushrooms +55`, **`+4.00` pts/Gem** on `LongHand +12` (`Chest`), or **`+10.25` pts/Gem** on `Mushrooms +53` (`5+` `Animal`s)!',
        },
        {
          type: 'widget',
          widget: 'chest-counter',
        },
      ],
    },

    // =========================================================================
    // THEOREM 6
    // =========================================================================
    {
      id: 'theorem-6-atlas',
      heading: 'Theorem 6 — Procedural Zone 1–5 & Secret Room Atlas',
      blocks: [
        {
          type: 'paragraph',
          text: 'Across **`N = 60,000` procedurally generated rooms** (`10,000` each for `Zone 1..=5` and `SecretZone`), define the optimal pure-movement loot tour length (including the final `+1` step through `Exit`) as:',
        },
        {
          type: 'math',
          label: 'Optimal Loot Tour Length vs. 24-Action Reinforcement Clock',
          latex: 'T^* = d_{\\text{open}}(\\text{Wizard}, \\text{Key}) + d_{\\text{unlocked}}(\\text{Key}, \\text{Treasure}) + d_{\\text{unlocked}}(\\text{Treasure}, \\text{Exit}) + 1',
          caption: 'Compared directly against the 24-action first reinforcement Frog deadline (margin = 24 - T*).',
        },
        {
          type: 'list',
          items: [
            '**Zone 4 Collapse Paradox:** Zone 4 converts `2.5+` high-detour inner walls into purple `Lock`s (`3.98` total `Lock`s). Grabbing the `Key` opens all `3.98` `Lock`s simultaneously, giving Zone 4 the **shortest optimal tour (`15.95` actions, `+8.05` Frog margin)** while dropping 3-wall niches **`-48.8%`** (`5.10 → 2.61`). Fire `HiddenTreasure` *before* `Key` and `ThePillar` *after* `Key`!',
            '**True Anti-Stall Traps — Zone 2 & Secret Room:** Zone 2’s vertical wall skew (`7.05 V` vs. `2.19 H`) produces a **`18.40` mean tour** with **`9.60%`** exceeding `24` pure walking steps (`43.2% > 18`). The **`SecretZone`** averages **`10.52` walls**, **`19.56` tour**, and **`14.03% > 24`** pure walking steps alongside `2.5` `Ghost`s + `1` `Frog` + `1` `Rooster`.',
            '**`ThePillar` Peak & Exact `Rooster` Distribution:** `ThePillar (38)` peaks in **Zone 3** (`86.07%` of boards have `≥ 1` isolated wall, mean `1.75`) and troughs in **Zone 4** pre-unlock (`49.12%`, `0.67`). Across a 5-`Zone` `Game`, `Rooster` count has exact mean **`2.00`**: `1` (`25%`), `2` (`50%`), or `3` (`25%`), exclusively in Zones 4–5.',
          ],
        },
      ],
    },

    // =========================================================================
    // THEOREM 7
    // =========================================================================
    {
      id: 'theorem-7-streak',
      heading: 'Theorem 7 — Streak Meta-Strategy, 20 Animal Upgrades & Post-v1.10 Artifact Engines',
      blocks: [
        {
          type: 'math',
          label: 'Streak Upgrade Combinatorics',
          latex: 'U(s) = \\min\\!\\left(\\left\\lfloor\\frac{s+1}{5}\\right\\rfloor, 10\\right), \\qquad \\mathbb{P}(\\text{specific upgrade in Streak}) = 1 - \\left(\\frac{9}{10}\\right)^5 = 40.951\\%',
          caption: 'At k unlocked upgrades, any species has its Wand w.p. k/10, its Trait w.p. k/10, and both w.p. k(k-1)/90; Wand-modifying Traits unlock dormantly before their Wand w.p. 50.0%.',
        },
        {
          type: 'table',
          caption: 'Exact Species Spawn Frequency Multiplier Across 5 Main Zones (25 Total Spawns / Game)',
          headers: ['Species', 'Zone 1', 'Zone 2', 'Zone 3', 'Zone 4', 'Zone 5', 'Spawns / Game', 'Threat Multiplier vs. Rooster'],
          rows: [
            ['**Shrimp**', '2.5', '1.5', '1.0', '1.0', '1.5', '**7.50** (30%)', '**3.75×**'],
            ['**Lizard**', '2.0', '2.5', '1.0', '1.5', '0.5', '**7.50** (30%)', '**3.75×**'],
            ['**Frog**', '0.0', '0.5', '1.5', '1.0', '1.0', '**4.00** *(+reinf.)*', '**2.00×**'],
            ['**Ghost**', '0.5', '0.5', '1.5', '1.0', '0.5', '**4.00** *(+2.5 Sec.)*', '**2.00×**'],
            ['**Rooster**', '0.0', '0.0', '0.0', '0.5', '1.5', '**2.00** *(+1.0 Sec.)*', '**1.00×**'],
          ],
        },
        {
          type: 'callout',
          variant: 'theorem',
          title: 'Top Live-Verified Post-v1.10 Artifact Engines (80 / 80 Upgrades Verified)',
          body: '- **`Mushrooms (6)` + `+53` (*Tesouro de Cinco*) + `+54` (*Curar*) + `+55` (*Tesouro de Um*):** `+55` spawns **2 `Treasure`s** on a 1-`Animal` hit (`+4.0–4.5` EV); `+53` checks `cap < 10` once and spawns **all 5 `Treasure`s** (overshooting `7 → 12` up to **`9 → 14`** = `+11.25` Stage-3 EV); `+54` bridges through and heals `Wizard` **without counting `Wizard` in `hit_len`**, letting `+54 + 55` trigger simultaneously on a single adjacent `Animal`!\n- **`TrashRod (9)` + `+77` (*Reciclar Caro*):** Consumes `TrashRod`, restores chosen discarded `Artifact` to `active[0]`, and spends `1` `Gem` to randomly recycle a **2nd** discarded `Artifact` into `active[1]` — becoming **100% deterministic** when your discard pool holds exactly two top `Artifact`s.\n- **`LongHand (1)` + `+8/+9/+10/+12`:** `+9` (*Embriaguez*) full-heals `Wizard` to `5/5` HP (never `Animal`s); `+10` (*Estudo Profundo*) replaces a `Book`’s 1-slot reveal with a full 5-slot `Wand` reveal; `+8` (*Morte de Galo*) lifts any existing `Item` under a `Rooster`, kills the `Rooster`, and collects **both** items (doubled by `+12` *Riquezas*!).\n- **`EscapeCloak (7)` + `+56/+60/+61/+62`:** Passive `1 HP` survival-and-farming engine reflecting adjacent `Foe`s with `0` `ai_dirs` shuffles, spending `1` `Gem` to stay active (`+60`), healing `1 → 2` HP (`+62`), and dropping `Golden` `Treasure` (`+61`).',
          traceIds: [
            'art6_mushrooms_upg_55_two_treasures',
            'd_art6_upg53_five_cap7',
            'd_art6_upg54_55_wiz_count',
            'd_art9_upg77_recycle_gem2',
            'd_art1_upg8_rooster_on_gem',
            'd_art1_upg9_potion_all',
            'd_art1_upg10_book_s2',
          ],
        },
      ],
    },
  ],
};
