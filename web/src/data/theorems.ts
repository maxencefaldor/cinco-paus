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
      'Why conditional killers crowd the top of every Wand, why six economy Effects can never share a Wand, and why 68.89% of Wands can never roll Golden via Forget.',
    headline:
      'Directed HardBan (207 edges) and SoftBan (44 edges) graphs make conditional killers up to 3.34× top-heavy, lock six economy Effects into a mutual K6 clique, and restrict Golden slot re-rolls to the 31.11% of Wands whose bottom slot unlocks it.',
    keyResult: '207 HardBans · K6 Clique · 31.11% Golden Slot Law',
    readingMinutes: 10,
    sections: [
      {
        id: 't1-intuition',
        heading: 'The Question & Intuition',
        blocks: [
          {
            type: 'paragraph',
            text: 'At the start of every Game, the Wizard receives five unidentified Wands, each holding five Effects chosen from a catalog of fifty. A natural first assumption is that every Effect is equally likely to appear in any slot — that an unknown Wand is simply five cards dealt at random from a flat deck.',
          },
          {
            type: 'paragraph',
            text: 'In Cinco Paus v1.10, that assumption is false in ways that completely reshape expert deduction. Michael Brough designed the Wand generator to prevent awkward or broken combinations — for instance, stopping a Wand from teleporting a Foe away in slot 0 before trying to strike it in slot 1, or stacking two different Treasure generators on the same stick. Because Wands are filled sequentially from top (slot 0) to bottom (slot 4), those directional bans act like a filter that grows tighter at every step down the Wand.',
          },
          {
            type: 'paragraph',
            text: 'The result is a deep statistical asymmetry you can feel even before doing the math. Effects with many incoming bans — especially conditional killers like `Shrimp Cocktail`, `The Mirror`, and `Odd and Even` — get eliminated more and more often as you move toward the bottom, so they pile up in slots 0 and 1. Meanwhile, Effects with zero incoming bans — like `Left Root`, `Strong Right Arm`, `Protect`, and `Fire` — benefit as the eligible pool shrinks around them, climbing steadily toward slot 4. Every constant in this analysis is derived directly from our bit-exact Rust simulator (`cinco-core`, verified across `852 / 852` live `CincoPaus.app` v1.10 oracle traces and `2,064+` continuous unsynced turns including Streak-50).',
          },
        ],
      },
      {
        id: 't1-formal',
        heading: 'Formal Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Let $V = \\{0, 1, \\dots, 49\\}$ denote the 50 canonical `Effect`s. Within any 5-slot `Wand` $(e_0, e_1, e_2, e_3, e_4)$, every ordered slot pair $(e_i, e_j)$ with $0 \\le i < j \\le 4$ is governed by two directed constraint graphs in `crates/cinco-core/src/effect.rs`:',
          },
          {
            type: 'bullets',
            items: [
              '**Exact `HardBan` Graph $G_H = (V, E_H)$:** Contains exactly **`207` directed edges**, splitting into **`21` symmetric mutual-exclusion pairs** (`42` edges) and **`165` strictly asymmetric ordering bans** (`HardBan(u, v) = true` while `HardBan(v, u) = false`). Live v1.10 verification confirms that **`Duplicate (24) → Drain (25)` IS HardBanned**, whereas **`Sleep (22) → Drain (25)` is NOT HardBanned** (`adv_eff_tp_then_forget`, P4 7/7 seeds).',
              '**Exact `SoftBan` Graph $G_S = (V, E_S)$:** Contains exactly **`44` directed edges**, splitting into **`11` symmetric pairs** (`22` edges, including `Mask (6) ↔ Sleep (22)`) and **`22` strictly asymmetric edges**. Each active SoftBan edge draws a uniform random float and rejects the candidate unless $U < 1/3$ (surviving with multiplicative weight $1/3$). Two edges — `(21 → 23)` and `(27 → 23)` — are shadowed by `HardBan` yet still consume PRNG draws without short-circuiting.',
              '**Theorem 1.1 (The $K_6$ Treasure-Economy Clique):** Six economy and duplication Effects form a complete symmetric clique $K_6 \\subset G_H$ with all $6 \\times 5 = 30$ directed edges present: at most **one** of them can ever occupy any given Wand.',
            ],
          },
          {
            type: 'math',
            latex:
              '\\mathcal{C}_6 = \\{18\\text{ Energy},\\; 24\\text{ Duplicate},\\; 36\\text{ LostTreasure},\\; 37\\text{ HiddenTreasure},\\; 38\\text{ ThePillar},\\; 39\\text{ Golden}\\} \\cong K_6 \\subset G_H',
            caption:
              'Theorem 1.1: Revealing any 1 member of C6 on a Wand immediately zeroes the other 5 across all remaining slots of that Wand.',
          },
          {
            type: 'math',
            latex:
              '\\mathbb{P}(e_k = e \\mid e \\notin \\{e_0,\\dots,e_{k-1}\\}) = \\mathbb{E}\\!\\left[\\frac{1}{|\\mathcal{P}_k|}\\right] \\quad \\text{(for } d_H^-(e) = d_S^-(e) = 0\\text{)}',
            caption:
              'Theorem 1.2 (Pool-Shrinkage vs. In-Degree Skew Law): Zero-in-degree Effects climb monotonically toward slot 4 as |P_k| shrinks, while high-in-degree killers (d_H^- ≥ 7) decay exponentially down the Wand.',
          },
          {
            type: 'paragraph',
            text: 'Across **$N = 100{,}000$ fresh 5-`Wand` hands (`500,000` active `Wand`s)** in single-`Game` mode (`Drain (25) = 0%`), these graphs generate a **`2.14×` frequency spread** between the rarest active Effect (`Duplicate (24)`: `6.37%`/Wand, `0.319`/hand) and the commonest (`Left Root (19)`: `13.61%`/Wand, `0.681`/hand), alongside dramatic top-versus-bottom positional skews:',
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
                '`#05` Shrimp Cocktail',
                '**1.428**',
                '2.17% → 0.65%',
                '**3.34×**',
                '`#29` Additional',
                '**2.593**',
                '0.00% → 2.87%',
                '$\\infty$',
              ],
              [
                '`#28` The Mirror',
                '**1.436**',
                '2.22% → 0.74%',
                '**3.00×**',
                '`#43` Short Beam',
                '**2.256**',
                '1.99% → 3.33%',
                '**1.67×**',
              ],
              [
                '`#39` Golden',
                '**1.490**',
                '2.01% → 0.00%',
                '$\\infty$',
                '`#17` Strong Right Arm',
                '**2.252**',
                '2.02% → 3.25%',
                '**1.61×**',
              ],
              [
                '`#12` Odd and Even',
                '**1.551**',
                '2.34% → 0.91%',
                '**2.57×**',
                '`#45` Protect',
                '**2.246**',
                '1.95% → 3.20%',
                '**1.64×**',
              ],
              [
                '`#11` Goliath',
                '**1.603**',
                '2.16% → 0.98%',
                '**2.20×**',
                '`#01` Fire',
                '**2.220**',
                '2.00% → 3.25%',
                '**1.63×**',
              ],
              [
                '`#24` Duplicate',
                '**1.614**',
                '1.87% → 0.91%',
                '**2.05×**',
                '`#19` Left Root',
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
                '`#35` Collection $\\not\\prec$ `#24` Duplicate',
                'Duplicate $\\prec$ Collection',
                '**2.028×**',
                'Revealing `Collection` rules out `Duplicate` on every slot below it.',
              ],
              [
                '`#36` Lost Treasure $\\not\\prec$ `#21` Teleport Other',
                'Teleport Other $\\prec$ Lost Treasure',
                '**1.946×**',
                '`Lost Treasure` bans both `Teleport Other` and `Time Warp` below it.',
              ],
              [
                '`#10` Finish Off $\\not\\prec$ `#04` Password',
                'Password $\\prec$ Finish Off',
                '**1.840×**',
                '`Finish Off` forbids `Password` below it, whereas `Password` permits `Finish Off`.',
              ],
              [
                '`#05` Shrimp Cocktail $\\not\\prec$ `#28` The Mirror',
                'The Mirror $\\prec$ Shrimp Cocktail',
                '**1.813×**',
                'All 10 conditional killers forbid `The Mirror` and `Drain` below them.',
              ],
              [
                '`#48` Expensive Kill $\\not\\prec$ `#00` Attack',
                'Attack $\\prec$ Expensive Kill',
                '**1.808×**',
                '`Expensive Kill` bans **14** killers and damage Effects below it (`0,4,5,7..14,25,28,49`).',
              ],
              [
                '`#27` Time Warp $\\not\\prec$ `#00` Attack',
                'Attack $\\prec$ Time Warp',
                '**1.654×**',
                '`Time Warp (27)` and `Teleport Other (21)` each ban **22 Effects** below them — zero direct beam killers below!',
              ],
            ],
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Theorem 1.3 — Proof of the Golden (39) Terminal-Slot Law',
            paragraphs: [
              '**Statement:** Whenever the engine re-rolls a single slot `y` via `sample_slot(rng, slots, y, has_upgraded)` (used by `Forget (47)`, `Haruspex` Upgrade `2`, `Trash Rod` Upgrade `73`, and `AnimalUpgrade::WandForget`), `Golden (39)` enters the candidate pool **if and only if** $(y < 4) \\land (\\text{slots}[4] \\in \\mathcal{G})$, where $\\mathcal{G} = \\{0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 26, 28, 29, 33, 48, 49\\}$ (`19` direct/indirect kill Effects, notably **excluding** `Rooster Death (9)` because Roosters already drop a Treasure).',
              '**Proof:** Inside v1.10’s candidate loop for `cand = 39`, the game initializes `allow_golden = false` and loops `for i = y + 1 .. 4`, **overwriting** `allow_golden = (slots[i] in G)` on each pass rather than OR-ing it. For $y = 4$, the loop runs zero times (`false`). For $y < 4$, the final iteration $i = 4$ unconditionally overwrites every earlier pass, reducing eligibility identically to $\\mathbb{I}[\\text{slots}[4] \\in \\mathcal{G}]$. Because 13 of the 19 Effects in $\\mathcal{G}$ are top-heavy killers depleted from `slot 4`, only **`31.11%`** of fresh Wands satisfy $\\text{slots}[4] \\in \\mathcal{G}$ (yielding exact re-roll odds `[1.730%, 1.792%, 1.813%, 1.864%, 0.000%]` by slot $y$), while the remaining **`68.89%`** have strictly **`0.000%`** chance of rolling `Golden`. $\\blacksquare$',
            ],
          },
          {
            type: 'paragraph',
            text: '**Theorem 1.4 (Cross-Wand Copy Caps & Sequential Column Drift):** Across the five active Wands (`wands[0..5]`), `max_cross_wand_copies` permits at most **`3`** copies of `Attack (0)`, **`1`** copy each of the 10 unique Effects (`{4 Password, 9 Rooster Death, 24 Duplicate, 25 Drain, 27 Time Warp, 32 The Exit, 33 Thorns, 46 Identify, 47 Forget, 49 The Earthquake}`), and **`2`** copies of the remaining 39 Effects. Revealing any cap-`1` Effect zeroes it on the other four active Wands and raises every other eligible candidate by **`+1.69%`** on average. Because active Wands are sampled sequentially left-to-right with one shared counter, cap-`1` presence declines **`28.6%` relatively** from **`10.175%` in Wand 0** down to **`7.266%` in Wand 4**, while `Attack (0)` climbs from `7.48%` to `8.61%`. Neither `Personal Wand (wands[5])` nor `Forget (47)` checks `cross_counts`, so both can duplicate otherwise unique Effects.',
          },
          {
            type: 'widget',
            widget: 'wand-deduction',
          },
        ],
      },
      {
        id: 't1-tactics',
        heading: 'Tactical Consequences',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Read the top slot as a filter for everything below:** Revealing `Time Warp (27)` or `Teleport Other (21)` in slot 0 instantly guarantees zero direct beam killers on slots 1–4. Revealing `Attack (0)` or `Password (4)` in slot 0 guarantees zero conditional killers, `Drain`, or `The Mirror` below it.',
              '**Collapse the $K_6$ economy clique on sight:** The moment a Wand reveals `Energy (18)`, `Lost Treasure (36)`, `Hidden Treasure (37)`, `The Pillar (38)`, `Golden (39)`, or `Duplicate (24)`, cross off all five other economy Effects on that Wand immediately.',
              '**Respect the Golden Terminal-Slot Law when using `Forget` or `Haruspex +2`:** Never fish for `Golden (39)` on slot 4, and never fish on slots 0–3 once slot 4 is revealed outside the 19-Effect `GOLDEN_UNLOCK` set (including `Rooster Death (9)`, `Instant (44)`, `Savings (34)`, `Protect (45)`, or `Build (30)`). Even if slot 0 holds `Attack`, a non-unlocking slot 4 locks `Golden` at strictly `0.000%`.',
              '**Track unique caps across Wands 0–4 — but not on `Personal Wand`:** Spotting `Time Warp`, `Duplicate`, `The Earthquake`, or `The Exit` on one active Wand clears it from the other four active Wands, while leaving `Personal Wand` completely independent.',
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
      'Quantifying the exact bits of Wand identity revealed by every scouting shot — and disproving the classic "East 3-Wall Niche" heuristic.',
    headline:
      'Safe-range Animal blind-fire achieves 13.49–14.40 bits (91.5%–92.3% of board-optimal) at only -0.092 mean HP delta, while firing into a 1-tile East 3-wall niche loses 1.27–1.30 bits versus an East L-corner.',
    keyResult: '13.49–14.40 bits · -1.30 b Niche Refuted · +0.985 b South Pivot',
    readingMinutes: 9,
    sections: [
      {
        id: 't2-intuition',
        heading: 'The Question & Intuition',
        blocks: [
          {
            type: 'paragraph',
            text: 'Early in every Game, your five Wands are blank mysteries. Every cast costs a precious Charge and hands a turn to every living Animal on the board — so you want each test shot to uncover as much information as possible about all five slots of the Wand you just fired.',
          },
          {
            type: 'paragraph',
            text: 'Experienced players have traded scouting rules of thumb for years: shoot East to test `Strong Right Arm`, shoot into a 3-wall niche to test `Hidden Treasure`, shoot through the center tile `(2, 2)` for `The Earthquake`, or wait until you are wounded before firing South for `Earth Heal`. But until you can compute exact Bayesian posteriors across every legal Wand hand, it is impossible to know how much information each shot truly earns — or whether testing a rare Effect like `Hidden Treasure` silently destroys the chance of revealing much commoner Effects.',
          },
          {
            type: 'paragraph',
            text: 'Information theory turns scouting into an exact measurement. Every unidentified Wand begins with measurable uncertainty (in Shannon bits), and every cast shrinks that uncertainty in two ways: **positive reveals** (plus their `HardBan` and cross-Wand copy-cap cascades) and **negative evidence** (even a completely silent dud rules out every Effect that *would* have triggered along that Beam). Measuring exact Expected Information Gain across 500 procedural Zones overturns one of the community’s most famous heuristics and uncovers a clean, three-tier scouting hierarchy.',
          },
        ],
      },
      {
        id: 't2-formal',
        heading: 'Formal Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Let $\\mathcal{B}$ denote the exact Bayesian belief state over all 25 active Wand slots (`cinco-core` belief tracker, initial entropy $H_0 = 140.070\\text{ bits}$ at Turn 1). The **Expected Information Gain (EIG)** of casting action $a$ on board $B$ splits cleanly into positive-reveal entropy reduction and pure-dud negative evidence:',
          },
          {
            type: 'math',
            latex:
              '\\text{EIG}(a \\mid B) = H(\\mathcal{B}) - \\mathbb{E}_{W \\sim \\text{Prior}}\\!\\left[H\\!\\left(\\mathcal{B}\'(B, a, W)\\right)\\right] = \\mathbb{E}[\\Delta H \\mid \\text{rev} \\ge 1]\\,\\mathbb{P}(\\text{rev} \\ge 1) + \\mathbb{E}[\\Delta H \\mid \\text{rev} = 0]\\,\\mathbb{P}(\\text{rev} = 0)',
            caption:
              'Initial 25-slot entropy H0 = 140.070 bits. Choosing the EIG-optimal Turn-1 direction from spawn earns 10.851 bits vs. 9.942 random (+0.909 bits; peaking at 11.875 bits in open Zone 1).',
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
              ['**Blind-Fire Adjacent `Animal`**', '14.073 b', '96.3%', '-0.558', '15.111 b', '95.9%', '-0.442'],
              ['**Center `(2,2)` + `Animal`**', '13.949 b', '94.6%', '-0.298', '14.851 b', '93.6%', '-0.217'],
              ['**Blind-Fire `Animal` (Safe Range)**', '**13.486 b**', '**92.3%**', '**-0.175**', '**14.402 b**', '**91.5%**', '**-0.092**'],
              ['**Center `(2,2)` Empty Lane**', '**10.822 b**', '75.5%', '-0.359', '**11.168 b**', '72.3%', '-0.311'],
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
              'Community guides often advise firing East into a 3-wall niche to test `Strong Right Arm (17)` and `Hidden Treasure (37)` simultaneously. In reality, a 1-tile East 3-wall niche (`9.311` / `9.509 bits`) **loses `1.27–1.30 bits`** compared to an East L-corner (`10.606` / `10.776 bits`). Even crediting a perfect human player with manual dud elimination of `Hidden Treasure (37)` ($\\le +0.18\\text{ bits}$) leaves a **net `> 1.1` bit loss**.',
              '**Why it fails geometrically:** A 3-wall niche is a U-shaped dead end with **zero** perpendicular open edges, making `Reflection (42)` (`11.65%`) strictly impossible. Walling off a 1-tile niche disconnects the room, suppressing `Build (30)` (`12.73%`). And a 3-wall tile has zero 0-wall tiles, killing `Thorns (33)` (`10.29%`). Trading **`34.67%`** of combined trigger probability just to probe `Hidden Treasure (37)` (`9.76%`) is strictly suboptimal unless you fire from **2+ tiles back** down a corridor that passes over an open 0-wall tile. $\\blacksquare$',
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
        heading: 'Tactical Consequences',
        blocks: [
          {
            type: 'ordered',
            items: [
              '**Tier 1 — Safe-Range Animal Blind-Fire (`13.49–14.40 bits`, `-0.092` to `-0.175 HP`):** Whenever a non-adjacent Animal lines up down an open lane, fire at it first. It strictly **Pareto-dominates** every empty-lane scout on *both* information (`+2.66` to `+3.23` extra bits, including `2.77–3.05 bits` even on a pure dud) and Health preservation — especially when the lane also passes through `(2, 2)` (`13.95–14.85 bits`).',
              '**Tier 2 — Full-HP Empty Lanes: Center `(2, 2)` (`10.82–11.17 bits`) or East L-Corner (`10.61–10.78 bits`):** When no Animal is safely lined up and you are at `5/5` HP, prioritize lanes crossing `(2, 2)` (testing `The Earthquake`, `Thorns`, `Build`, and border triggers) or terminating in an East L-corner (testing `Strong Right Arm` + `Reflection` + `Build` + `Thorns`).',
              '**Tier 3 — State-Gated Pivots (Wounded South & Empty-Wand North):** At full HP with full Charges, shooting South (`9.81 b`) or North (`9.83 b`) adds zero information over a generic empty lane. The moment you drop below `5` HP, **South jumps by `+0.985 bits`** (`9.809 → 10.794 b`) while saving **`+0.151 HP`** via `Earth Heal (16)` — becoming the safest empty-lane scout on the board. Once a column’s Wand hits `0` Charges, firing **North** in that column gains **`+0.57–0.59 bits`** by activating `Energy (18)`.',
              '**Avoid West when other Charges remain:** Firing West exposes you to the single commonest Effect in the game — `Left Root (19)` (`13.61%`/Wand) — dragging expected HP delta down to **`-0.435 HP`** unless it is your very last Charge across `wands[0..5]` (when `Left Root` refuses to root).',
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
      'Monte Carlo proof across 50,000 fresh-prior casts per species pinpointing exactly when to punch an adjacent Foe and when to gamble on an unknown Wand.',
    headline:
      'At N = 50,000 casts per species, blind-firing loses HP against 1–2 HP Animals (Shrimp, Ghost, Lizard) and flips cleanly positive at 3+ HP (Frog +0.07/+0.17 HP, Rooster +0.34/+0.42 HP with 0.00% upward-Polymorph risk).',
    keyResult: '3-HP Crossover · 62.49% vs. 0% at 1 HP · 0.00% Rooster Poly+',
    readingMinutes: 8,
    sections: [
      {
        id: 't3-intuition',
        heading: 'The Question & Intuition',
        blocks: [
          {
            type: 'paragraph',
            text: 'An Animal steps right next to you, and the only Wand in your hand is still completely unidentified. Should you bump it in melee and accept a known, deterministic Health cost — or blind-fire the unknown Wand, hoping for a kill, Sleep, Teleport, or Protect while risking a silent dud, a `Duplicate`, a `New Shrimp`, an upward `Polymorph`, or a point-blank `Explosion`?',
          },
          {
            type: 'paragraph',
            text: 'Intuition pulls in two opposite directions. On the one hand, an unknown Wand produces a safe turn (zero immediate damage taken) over 60% of the time and yields ~14 bits of scouting. On the other hand, roughly 20% of casts are pure duds and another 18%–25% actively make the board worse. Where does the mathematical break-even point sit?',
          },
          {
            type: 'paragraph',
            text: 'Simulating **`N = 50,000` independent fresh-prior casts per species** inside our compiled Rust v1.10 engine reveals a razor-sharp **phase transition at exactly 3 Health**: melee wins decisively against 1-HP and 2-HP Animals (provided you can survive the counter-attack), and blind-firing wins decisively against 3-HP Frogs and 4-HP Roosters.',
          },
        ],
      },
      {
        id: 't3-formal',
        heading: 'Formal Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'We evaluate two canonical point-blank geometries off the center row (`Wizard (1,1) → Animal (2,1)` so `The Earthquake` does not distort generic lanes): **Open Point-Blank** (empty tiles `(3,1), (4,1)` behind the target, `0.00%` Explosion self-damage) and **Wall-Backed Point-Blank** (solid Wall immediately behind `(2,1)`, activating both `Exact Target (13)` and **`10.63%`** point-blank `Explosion (3)` self-damage):',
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
                '**Shrimp (1)**',
                '19.82%',
                '62.58%',
                '**-0.712 HP**',
                '30.27%',
                '57.08%',
                '**-0.641 HP**',
                '**ALWAYS MELEE**',
              ],
              [
                '**Ghost (1)**',
                '19.13%',
                '67.64%',
                '**-0.639 HP**',
                '29.58%',
                '61.81%',
                '**-0.579 HP**',
                '**MELEE / CORNER**',
              ],
              [
                '**Lizard (2)**',
                '11.69%',
                '62.49%',
                '**-0.255 HP**',
                '18.08%',
                '56.86%',
                '**-0.167 HP**',
                '**MELEE (HP ≥ 2); OPEN CAST AT 1 HP**',
              ],
              [
                '**Frog (3)**',
                '11.33%',
                '62.67%',
                '**+0.072 HP**',
                '17.02%',
                '57.12%',
                '**+0.165 HP**',
                '**BLIND-FIRE**',
              ],
              [
                '**Rooster (4)**',
                '10.10%',
                '62.04%',
                '**+0.336 HP**',
                '15.74%',
                '56.27%',
                '**+0.419 HP**',
                '**ALWAYS BLIND-FIRE (`0.00%` Poly+)**',
              ],
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Three Crucial Boundary Corollaries',
            paragraphs: [
              '**1. Wounded `HP = 4` vs. Shrimp:** Dropping below full Health activates `Shrimp Cocktail (5)`, lifting 1-cast Shrimp kills from `19.82%` to `25.21%` (`N = 25,000`). Even so, expected blind-fire encounter loss stays sharply negative at **`-0.604 HP`** versus free `0`-HP melee — still punch every Shrimp.',
              '**2. Critical `HP = 1` vs. Adjacent Lizard:** When you stand at `1 HP` beside a healthy Lizard, melee is **`0.00%` survival** (instant death on counter-attack). Blind-firing transforms sure death into **`62.49%` immediate survival** in an open lane versus **`56.86%`** wall-backed — never blind-fire wall-backed at `1 HP`, because `Explosion (3)` adds a **`10.63%`** immediate self-kill rate!',
              '**3. Zero Upward-Polymorph Risk on Roosters:** Because `Rooster` already holds the maximum Animal Health (`4 HP`), `Polymorph (23)` carries **`0.00%`** upward-polymorph risk — every single transformation strictly shrinks its Health by `1` to `3` points!',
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
        heading: 'Tactical Consequences',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Always melee Shrimps and cornered Ghosts:** Spending a blind Charge point-blank against a 1-HP Animal trades a guaranteed `0`-HP kill for `0.58–0.71` expected HP lost plus an ~11% `New Shrimp` and ~6% `Duplicate` hazard. Remember that armed `Strong Right Arm (17)` bypasses Ghost fleeing outright, and sleeping Ghosts cannot flee.',
              '**Melee Lizards at `HP ≥ 2`, open-cast at `HP == 1`:** At 2+ Health, eating 1 deterministic melee damage beats blind-firing (`1.17–1.26` expected HP). At `1 HP`, step into an open axis if possible before casting to dodge the `10.63%` wall-backed Explosion penalty (`62.49%` vs. `56.86%` survival).',
              '**Always blind-fire Frogs and Roosters:** Both 3-HP Frogs and 4-HP Roosters yield positive net HP savings on top of ~14 bits of Wand identification. At `HP ≥ 2`, **wall-backed** shots are even better (`+0.165` Frog / `+0.419` Rooster) because `Exact Target (13)` adds `+5.6%–6.4%` instant kills and trims `New Shrimp` from `11.1%` down to `3.2%–3.3%`.',
              '**Layer directional edges onto blind-fires:** Whenever two axes are available against a Frog or Rooster, prefer firing **East** (bonus `Strong Right Arm` kill potential) and avoid firing **West** (`13.61%` `Left Root` risk when other Charges remain).',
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
      'Why no corridor or pillar can ever flip melee first-strike tempo by walking alone — and why burning one dud Charge at distance 2 saves 1.00 HP in 100.00% of duels.',
    headline:
      'Every 5×5 Zone is strictly bipartite under (x + y) mod 2. Exactly 46.49% of Lizards and Frogs spawn on unfavorable even parity; stalling once at graph distance 2 saves 1.00 HP in 1,258 / 1,258 (100.00%) of duels.',
    keyResult: '46.49% Even Spawns · 1,258 / 1,258 (100.00%) Save 1.00 HP',
    readingMinutes: 7,
    sections: [
      {
        id: 't4-intuition',
        heading: 'The Question & Intuition',
        blocks: [
          {
            type: 'paragraph',
            text: 'Because Cinco Paus has no “wait in place” button, every approaching Lizard or Frog forces an immediate tempo question: who gets to throw the first punch? Getting the first hit against a 2-HP Lizard cuts the fight from 2 damage down to 1 damage (a 50% Health saving); against a 3-HP Frog it cuts damage from 3 down to 2.',
          },
          {
            type: 'paragraph',
            text: 'New players often try to dodge around a pillar or retreat down a hallway, hoping a longer path will make the Animal arrive adjacent on the Wizard’s own turn. It never works. Imagine painting the 5×5 Zone like a chessboard: every orthogonal step changes your square color from light to dark or dark to light. If you step and the Foe also steps, **both** of you flip colors together — so whether you stand on matching or opposite colors never changes, no matter how many Walls you loop around.',
          },
          {
            type: 'paragraph',
            text: 'That checkerboard invariant is why deliberate “turn-wasting” — firing an empty or low-value Charge into thin air when a Foe stands exactly two walking steps away — is one of the highest-impact habits in the entire game.',
          },
        ],
      },
      {
        id: 't4-formal',
        heading: 'Formal Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Let $G = (V, E)$ be the walkable graph of any Zone, where $V = \\{0, 1, 2, 3, 4\\}^2$ and $E$ is the set of `WallKind::Open` orthogonal edges. Define the 2-coloring $\\chi(x, y) = (x + y) \\bmod 2 \\in \\{0, 1\\}$ and the relative parity $p_t = \\chi(\\text{pos}_W(t)) \\oplus \\chi(\\text{pos}_A(t))$ between the Wizard and a melee Foe $A$ at the start of turn $t$.',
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
            title: 'Complete Classification of Legal Parity-Flip Operators in v1.10',
            paragraphs: [
              '**Wizard stalls ($\\Delta\\chi_W = 0,\\; \\Delta\\chi_A = 1$):** Casting any non-`Instant`, non-odd-`Teleport` Wand (including a deliberate dud!), activating a non-instant Artifact, executing an even-length `Teleport (20)` (beam length 2 or 4) or even-parity `Permutation Sphere` swap, or melee-striking a *different* adjacent Animal.',
              '**Foe stalls ($\\Delta\\chi_W = 1,\\; \\Delta\\chi_A = 0$):** `Instant (44)` free move while Foes skip, `Toxic (26)` damage tick (`4 → 0`), `EatCorpses (12)` healing on blood, `Shy (18)` adjacency refusal, waking a sleeping Foe, or ally-blocked `Trapped`. *(Note: bumping an awake Ghost steps the Wizard 1 tile and pushes the Ghost 1 tile while skipping the Ghost’s turn, preserving $p = 1$ relative to that Ghost.)*',
            ],
          },
          {
            type: 'table',
            caption:
              'Empirical Verification Across 10,000 Procedurally Generated Rust Zones (Zone 1–5) & Isolated 1-on-1 Duels',
            headers: ['Metric', 'Exact Measured Value', 'Geometric & Combat Meaning'],
            rows: [
              [
                'Even-parity (`p_0 = 0`) `Lizard` spawns',
                '**46.47%** (`6,979 / 15,019`)',
                'Below 50% because `dist_wiz > 2` excludes more even-parity tiles (`d = 0, 2`) than odd tiles (`d = 1`).',
              ],
              [
                'Even-parity (`p_0 = 0`) `Frog` spawns',
                '**46.52%** (`3,707 / 7,968`)',
                'Combined Lizard + Frog unfavorable spawn rate = **46.49%** across Zones 1–5.',
              ],
              [
                'Even-parity `Lizard` duels (`n = 848`)',
                '**2.0000 → 1.0000 HP**',
                '**848 / 848 (100.00%)** strictly save `1.00 HP` (`-50%` damage) via 1 stall at `d = 2`.',
              ],
              [
                'Even-parity `Frog` duels (`n = 410`)',
                '**3.0000 → 2.0000 HP**',
                '**410 / 410 (100.00%)** strictly save `1.00 HP` (`-33%` damage) via 1 stall at `d = 2`.',
              ],
              [
                'Combined even-parity duels (`n = 1,258`)',
                '**1,258 / 1,258 (100.00%)**',
                'Zero exceptions across every generated Wall topology.',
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
        heading: 'Tactical Consequences',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Check checkerboard color on Turn 1:** Before closing on any Lizard or Frog, compare `(x + y) mod 2`. If it matches yours (even distance), do not walk into `d = 1` on your turn — plan where you will burn a tempo turn.',
              '**Always stall at graph distance `d = 2`:** When the Foe stands exactly two walking steps away on your turn, fire a scouting cast (or non-instant Artifact). The Foe steps into `d = 1` without attacking, handing you the first strike on the very next turn and saving `1.00 HP` with certainty.',
              '**Combine parity flips with scouting:** Because you need a non-moving Action anyway on `46.49%` of Lizard/Frog engagements, pair your parity flip with an empty-lane scout (Theorem 2) so a single Charge simultaneously buys `1.00 HP` and `10–14 bits` of Wand information!',
              '**Never try to "loop around a pillar" to fix parity:** Walls lengthen shortest paths by even increments only — they can delay an Animal, never change whether it arrives on your turn or its own.',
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
      'Exact probability theory of the two 5-card Treasure bags, why card-counting guarantees +5 Chests, and why Duplicate on a Chest outscores random drops by up to 2.50×.',
    headline:
      'Shuffled 5-bags cut 5-draw score variance by exactly 5× (80%). At Stage 3, the asymptotic Gem floor is 2.00 pts (extra_deck mean 2.25 pts) versus 5.00 pts per cap slot for Duplicate on a Chest (2.22×–2.50×).',
    keyResult: '5× Variance Collapse · 2.00 Gem Floor · 5.00 vs. 2.25 Cap EV',
    readingMinutes: 9,
    sections: [
      {
        id: 't5-intuition',
        heading: 'The Question & Intuition',
        blocks: [
          {
            type: 'paragraph',
            text: 'High-score play in Cinco Paus revolves around turning every Zone’s Items into maximum Score without tripping over two invisible constraints: the **5-card bag generator** (`extra_deck` and `zone_deck`) and the **10-extra-Treasure cap** shared across every bonus drop in a room.',
          },
          {
            type: 'paragraph',
            text: 'If bonus Treasures were rolled independently with a 1-in-4 chance each, you could easily suffer a miserable streak of ten straight Potions and Books without seeing a single `+5` Chest. Instead, Cinco Paus quietly deals extra Treasures from a 5-card bag containing one of each Treasure plus a single random wildcard. That simple mechanic slashes streakiness by 80% — and rewards observant players who count cards inside each 5-drop cycle.',
          },
          {
            type: 'paragraph',
            text: 'At the same time, every extra Treasure generator in a Zone — Roosters, `Golden`, `Duplicate` on Items, `Lost Treasure`, `Hidden Treasure`, `The Pillar`, and Artifact drops — draws from ONE shared room budget of **10 extra Treasures**. Understanding the exact value of a random drop versus a deterministic Chest copy (and the true point value of every stored Gem once your Artifacts are maxed) tells you exactly how to spend those 10 precious slots.',
          },
        ],
      },
      {
        id: 't5-formal',
        heading: 'Formal Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Whenever `extra_deck` empties, v1.10 refills it by sampling one wildcard $X \\sim \\text{Uniform}(\\{\\text{Gem}, \\text{Potion}, \\text{Book}, \\text{Chest}\\})$ and shuffling the 5-bag $B = \\text{Shuffle}([X, \\text{Gem}, \\text{Potion}, \\text{Book}, \\text{Chest}])$. Every slot $B_j$ retains exact uniform marginal probability $\\frac{1}{5}(1 + \\frac{1}{4}) = \\frac{1}{4}$, yet the 5-draw sum $S_5 = 8 + v(X)$ depends solely on the single wildcard $X$ — collapsing 5-draw variance by **exactly `5×` (`80%`)**:',
          },
          {
            type: 'math',
            latex:
              'v_3(\\text{Gem}) = 1 + \\frac{5}{5} = 2.00\\text{ pts}, \\quad \\mu_3 = 2.25\\text{ pts}, \\quad \\text{Var}\\!\\left(S_5^{(3)}\\right) = \\frac{43}{16} = 2.6875 \\;\\Big(\\text{vs. } 13.4375\\text{ i.i.d.}\\Big)',
            caption:
              'Theorem 5.1: At Stages 1–2 direct scores v = (1, 1, 1, 5) give μ = 2.00, E[S5] = 10.00, Var(S5) = 3.00 (vs. 15.00 i.i.d., intra-bag correlation ρ = -0.20). At Stage 3 (5 maxed Artifacts, 5 Gems -> O Cofre +5 pts), v3 = (2, 1, 1, 5) gives E[S5] = 11.25 and cap-10 mean E[S10] = 22.50 (Var = 5.375).',
          },
          {
            type: 'paragraph',
            text: 'Meanwhile, the 5 locked Zone Treasures per Game come without replacement from the fixed `zone_deck` `[Gem, Potion, Book, Book, Chest]` (`9` guaranteed pts) plus `5` Keys (`5` pts) = **`14` guaranteed base points per Game** (`15` pts at Stage 3 counting the locked Gem’s `+1` amortized Cofre equity).',
          },
          {
            type: 'table',
            caption:
              'Exact Bayesian extra_deck Chest Card-Counting Table Inside a Single 5-Bag (Prior: 1/4 Two-Chest Bag, 3/4 One-Chest Bag)',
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
              ['2', '2', '**0.00%**', '1.000 pts', '1.333 pts', 'Zero Chests remain in this 5-bag!'],
              ['3', '0', '**53.85%**', '3.154 pts', '3.308 pts', 'Over half chance of Chest.'],
              ['3', '1', '**12.50%**', '1.500 pts', '1.792 pts', 'Low Chest equity.'],
              [
                '4',
                '0',
                '**100.00%**',
                '**5.000 pts**',
                '**5.000 pts**',
                '**Guaranteed Chest next — feed `Long Hand +12` (`+10`) or `Duplicate`!**',
              ],
              ['4', '1', '**14.29%**', '1.571 pts', '1.857 pts', '`1/7` chance of wildcard 2nd Chest.'],
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Theorem 5.2 — Cap-Slot Dominance & Gem Shadow Price',
            paragraphs: [
              '**`2.22×–2.50×` Cap-Slot Multiplier:** Spending 1 of a Zone’s 10 extra-Treasure cap slots on a random `extra_deck` drop yields `2.00` pts (Stages 1–2) or `2.25` pts (Stage 3), capping a full room around `20.0–22.5` pts. Spending that exact same cap slot on **`Duplicate (24)` targeting a `Chest`** yields **`+5.00` deterministic points** — a **`2.22×` to `2.50×`** efficiency multiplier with a theoretical single-Zone cap-10 ceiling of **`+50` points**!',
              '**Stage-3 Gem Shadow Price (`1.00 pt` per stored Gem):** Because picking up a Gem already banks `+1` point, spending 1 stored Gem sacrifices only the remaining **`1.00` point** of amortized *O Cofre* equity. Therefore at Stage 3, `Expensive Kill (48)` on a Rooster nets **`+2.25 - 1.00 = +1.25` pts** (plus up to 3 HP saved), and `Trash Rod +77` nets **`+3.50` pts/Gem** on `Mushrooms +55`, **`+4.00` pts/Gem** on `Long Hand +12` (Chest), or **`+10.25` pts/Gem** on `Mushrooms +53` (5+ Animals)!',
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
        heading: 'Tactical Consequences',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Protect the 10-cap whenever you hold `Duplicate` and a `Chest`:** Never burn early cap slots on random `Golden`, `Lost Treasure`, `Hidden Treasure`, or Rooster drops before squeezing every possible `Duplicate` cast onto a floor Chest (`+5.00` vs. `+2.25` pts/slot).',
              '**Defer overflow with `Time Warp (27)`:** Once a room hits `10/10` extra Treasures, killing another Rooster drops nothing. `Time Warp` excess Roosters or Chests across the Exit Door into the next Zone’s fresh `0/10` cap to recover `+2.25` pts per Rooster or `+5.00` pts per Chest copy.',
              '**Count to four in `extra_deck`:** Whenever four straight bonus drops contain zero Chests, the fifth drop is **100.00% guaranteed to be a Chest**. Time a Rooster kill, `Mushrooms +55`, or `The Pillar` so that guaranteed Chest lands where `Long Hand +12` (`+10` pts) or `Duplicate` can immediately multiply it.',
              '**Exploit the lone cap-10 overshoot (`Mushrooms +53`):** `Mushrooms` Upgrade `53` (*Treasure of Five*) checks `extra_treasures_spawned < 10` once before spawning all five Treasures, allowing a Zone at `9/10` to jump cleanly to **`14/10`**.',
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
      'Structural statistics across 60,000 generated rooms revealing why Zone 4 has the shortest loot tour and why Zone 2 and the Secret Room are the true anti-stall traps.',
    headline:
      'Across 60,000 procedural rooms, Zone 4 has the shortest optimal tour (15.95 actions, +8.05 Frog margin) as 3.98 Locks vanish at once (-48.8% niches), while Zone 2 (9.60% > 24) and the Secret Room (14.03% > 24) are the real reinforcement traps.',
    keyResult: 'Zone 4 Tour 15.95 (-48.8% Niches) · Zone 2 9.60% & Secret 14.03% > 24',
    readingMinutes: 8,
    sections: [
      {
        id: 't6-intuition',
        heading: 'The Question & Intuition',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every room in Cinco Paus gives you exactly **24 Actions** before the first anti-stall reinforcement Frog marches through the Entrance Door (and then the clock speeds up relentlessly: `20 → 15 → 10 → 5 → 5...`). Yet players quickly notice that some Zones feel breezy while others choke them with reinforcement Frogs before they even touch the Key.',
          },
          {
            type: 'paragraph',
            text: 'Looking at the raw Wall density parameters alone is misleading. Zone 4 uses the exact same dense `(0.375, 0.375)` Wall seed as Zone 3, so it looks intimidating on Turn 1. Yet when we generate **`60,000` rooms** (`10,000` each across Zones 1–5 and the Secret Room) and solve every optimal Key → Treasure → Exit tour, Zone 4 turns out to have the **shortest average tour in the entire game** — while Zone 2 and the Secret Room silently push double-digit percentages of layouts past the 24-action clock on pure walking alone.',
          },
        ],
      },
      {
        id: 't6-formal',
        heading: 'Formal Statement & Exact Numbers',
        blocks: [
          {
            type: 'paragraph',
            text: 'For each generated room (`N = 10,000` per room type in compiled Rust `zone::generate` / `zone::generate_secret`), define the minimum pure-movement loot tour length (including the final `+1` step out the Exit Door) as:',
          },
          {
            type: 'math',
            latex:
              'T^* = d_{\\text{open}}(\\text{Wizard}, \\text{Key}) + d_{\\text{unlocked}}(\\text{Key}, \\text{Treasure}) + d_{\\text{unlocked}}(\\text{Treasure}, \\text{Exit}) + 1',
            caption:
              'Compared directly against the 24-action first reinforcement Frog clock (safety margin = 24 - T*). Secret Room initializes at 25 and ticks to 24 upon modal close.',
          },
          {
            type: 'table',
            caption:
              'Procedural Structural & Tour-Length Atlas (N = 10,000 Rooms Each = 60,000 Total Rooms)',
            headers: [
              'Room',
              'Init `(H, V)`',
              'Inner Walls (`H / V`)',
              'Locks',
              'Optimal Tour $T^*$ (`p90`)',
              'Frog Margin `24 - T*`',
              '$P(T^* > 24)$',
              '$P(T^* > 18)$',
            ],
            rows: [
              [
                '**Zone 1**',
                '`(.125, .125)`',
                '`4.85` (`2.42 / 2.43`)',
                '1.83',
                '`16.16 ± 3.20` (`20`)',
                '`+7.84`',
                '0.87%',
                '23.9%',
              ],
              [
                '**Zone 2**',
                '`(.125, .375)`',
                '`9.24` (**`2.19 / 7.05`**)',
                '1.47',
                '**`18.40 ± 4.60`** (`24`)',
                '**`+5.60`**',
                '**9.60%**',
                '**43.2%**',
              ],
              [
                '**Zone 3**',
                '`(.375, .375)`*',
                '`9.78` (`4.66 / 5.12`)',
                '1.30',
                '`17.36 ± 3.89` (`22`)',
                '`+6.64`',
                '4.27%',
                '34.8%',
              ],
              [
                '**Zone 4**',
                '`(.375, .375)`†',
                '`8.72` (`4.20 / 4.51`)',
                '**3.98**',
                '**`15.95 ± 4.04`** (`21`)',
                '**`+8.05`**',
                '2.50%',
                '25.0%',
              ],
              [
                '**Zone 5**',
                '`(.250, .250)`',
                '`9.01` (`4.45 / 4.56`)',
                '1.47',
                '`18.25 ± 4.25` (`24`)',
                '`+5.75`',
                '**7.63%**',
                '**43.2%**',
              ],
              [
                '**Secret Room**',
                '`(.375, .250)`',
                '**`10.52`** (`6.29 / 4.23`)',
                '1.36',
                '**`19.56 ± 4.74`** (`26`)',
                '**`+4.44`**',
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
              '`The Pillar` ≥ 1 (Mean)',
              '`Hidden Treasure` Pre-Key (Mean)',
              '`Hidden Treasure` Post-Key (Mean)',
              '`Thorns` 0-Wall Tiles',
              'Mean Wave HP',
              'Mean Roosters',
            ],
            rows: [
              ['**Zone 1**', '74.71% (`1.21`)', '84.10% (`1.73`)', '74.27% (`1.43`)', '**5.19**', '**7.00**', '0.00'],
              ['**Zone 2**', '69.56% (`1.12`)', '98.27% (`3.70`)', '96.68% (`3.42`)', '2.81', '**8.50**', '0.00'],
              ['**Zone 3**', '**86.07%** (`1.75`)', '97.90% (`3.43`)', '97.76% (`3.45`)', '2.37', '**9.00**', '0.00'],
              [
                '**Zone 4**',
                '**49.12%** (`0.67`)',
                '**99.89%** (**`5.10`**)',
                '92.85% (**`2.61`**)',
                '2.10',
                '**10.00**',
                '**0.50**',
              ],
              ['**Zone 5**', '65.97% (`1.02`)', '98.24% (`3.67`)', '96.76% (`3.42`)', '3.02', '**12.00**', '**1.50**'],
              ['**Secret Room**', '57.25% (`0.82`)', '99.62% (`4.52`)', '99.24% (`4.30`)', '2.38', '**10.50**', '**1.00**'],
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Three Structural Paradoxes of the 6-Room Atlas',
            paragraphs: [
              '**1. The Zone 4 Lock-Collapse Paradox:** Zone 4’s shortcut pass converts an average of `2.5+` high-detour inner Walls into purple Locks (`3.98` total Locks!). Grabbing the Key dissolves all `3.98` Locks simultaneously, dropping optimal tour length to **`15.95` actions (`+8.05` Frog margin)** — shorter than even open Zone 1 — while slashing 3-wall niches by **`-48.8%`** (`5.10 → 2.61`).',
              '**2. The True Anti-Stall Traps (Zone 2 & Secret Room):** Zone 2’s heavy vertical wall bias (`7.05 V` vs. `2.19 H`) forces serpentine North–South loops where **`9.60%`** of rooms exceed `24` actions on pure walking alone (`43.2% > 18`). The **Secret Room** is tighter still: **`10.52` walls**, **`19.56` mean tour**, and **`14.03% > 24`** pure walking steps alongside `2.5` fleeing Ghosts + `1` Frog + `1` Rooster.',
              '**3. `The Pillar` Peak & Exact Rooster Distribution:** `The Pillar (38)` peaks in **Zone 3** (`86.07%` of rooms hold `≥ 1` isolated wall, mean `1.75`) and troughs in pre-unlock Zone 4 (`49.12%`, `0.67`). Across a 5-Zone Game without Secret Room, total Roosters have exact mean **`2.00`**: `1` (`25%`), `2` (`50%`), or `3` (`25%`), spawning strictly in Zones 4–5.',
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
        heading: 'Tactical Consequences',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Order your economy casts around the Zone 4 Key:** Fire `Hidden Treasure (37)` **before** touching the Key (while the room averages `5.10` 3-wall niches) and fire `The Pillar (38)` **after** touching the Key (when vanishing shortcut Locks turn bordering inner Walls back into isolated pillars).',
              '**Respect the clock immediately in Zone 2 and the Secret Room:** Never spend casual extra turns chasing a fleeing Ghost across Zone 2 or the Secret Room when your walking tour alone can hit `20–26` steps; budget a `Demolition`, `Teleport`, `The Exit`, or `Long Hand` shortcut early.',
              '**Exploit Zone 1’s open floor for scouting and `Thorns`:** Zone 1 averages `5.19` zero-wall tiles (more than double Zones 3–4) and the highest Turn-1 scouting EIG (`11.88 bits`), making it the ideal laboratory to identify Wands before Zone 2’s vertical corridors restrict sightlines.',
              '**Prepare for Zone 5’s 12.0-HP wave and Roosters:** Zone 5 carries `1.50` expected Roosters (`50%` chance of two Roosters at once) and `12.00` total Animal HP — carry a clean tile, a killer or `Duplicate` Wand, and `Strong Right Arm` out of Zone 4 whenever possible.',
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
      'Exact unlock schedules, species threat multipliers, Pass-0 and PhaseWalls combat laws, queue-order mechanics, and the live-verified Artifact engines of v1.10.',
    headline:
      'Streak Animal upgrades scale as U(s) = min(floor((s+1)/5), 10) with 40.951% presence per upgrade and a 3.75× Shrimp/Lizard spawn multiplier — paired with Pass-0 2-pass/1-pass laws, open-only PhaseWalls melee, and 80/80 verified Artifact engines.',
    keyResult: 'U(s) ≤ 10 · 3.75× Spawn Multiplier · 40.951% Presence · 80/80 Upgrades',
    readingMinutes: 11,
    sections: [
      {
        id: 't7-intuition',
        heading: 'The Question & Intuition',
        blocks: [
          {
            type: 'paragraph',
            text: 'Winning a single five-Zone Game is only the prologue to Cinco Paus. Starting on Game 5 of a **Streak**, the dungeon begins rolling out a ten-slot schedule of **Animal Upgrades** — giving each of the five species one hostile Wand (`0..=9`) and one passive Trait (`10..=19`) — while your Wizard builds a persistent five-slot tray of **Artifacts** (`0..=9`) and up to 20 Artifact Upgrades (`0..=79`). Clearing Zone 5 of Game 50 completes the entire 50-Game Streak campaign.',
          },
          {
            type: 'paragraph',
            text: 'Long-Streak survival depends on two quantitative facts that are easy to miss without exact numbers. First, not all five species matter equally: Shrimps and Lizards appear **nearly four times as often** as Roosters, and they hit you on Turn 1 of Zone 1 while your Wands are still blank. Second, several famous community claims about how `Pass 0` Animal Wands, `PhaseWalls`, queue order, `Personal Wand`, `Mushrooms`, `Trash Rod`, `Long Hand`, and `Escape Cloak` behave in v1.10 were wrong until we verified all `80 / 80` Artifact upgrades and all `20 / 20` Animal upgrades bit-for-bit across `852 / 852` live oracle traces (`2,064+` continuous turns including Streak-50).',
          },
        ],
      },
      {
        id: 't7-formal',
        heading: 'Formal Statement & Exact Numbers',
        blocks: [
          {
            type: 'math',
            latex:
              'U(s) = \\min\\!\\left(\\left\\lfloor\\frac{s+1}{5}\\right\\rfloor, 10\\right), \\qquad \\mathbb{P}(\\text{specific upgrade in Streak}) = 1 - \\left(\\frac{9}{10}\\right)^5 = 40.951\\%',
            caption:
              'At k unlocked upgrades, any fixed species holds its Wand w.p. k/10, its Trait w.p. k/10, and both w.p. k(k-1)/90. Wand-modifying Traits (WandPiercesWalls, ExtraWandCharge) unlock dormantly before their species’s Wand w.p. 50.0%. Winning Zone 5 with streak + 1 ≥ 50 completes the 50-Game campaign and resets streak, streak_score, gems, and keys to 0.',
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
              ['**Shrimp**', '2.5', '1.5', '1.0', '1.0', '1.5', '**7.50** (30%)', '**3.75×**'],
              ['**Lizard**', '2.0', '2.5', '1.0', '1.5', '0.5', '**7.50** (30%)', '**3.75×**'],
              ['**Frog**', '0.0', '0.5', '1.5', '1.0', '1.0', '**4.00** *(+reinf.)*', '**2.00×**'],
              ['**Ghost**', '0.5', '0.5', '1.5', '1.0', '0.5', '**4.00** *(+2.5 Sec.)*', '**2.00×**'],
              ['**Rooster**', '0.0', '0.0', '0.0', '0.5', '1.5', '**2.00** *(+1.0 Sec.)*', '**1.00×**'],
            ],
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Exact Pass-0, PhaseWalls, Two-Flag Drain & Queue-Order Laws (v1.10 Verified)',
            paragraphs: [
              '**1. Pass 0 Animal Wands (`Hostiles 2-pass → Friendlies 1-pass`):** Every turn before movement begins, awake undrained upgraded Animals check for Wand casts in two faction stages: **Hostiles execute 2 passes**, followed by **Friendlies executing 1 pass**. Adjacent melee strictly takes priority over casting (`0` draws), while `WandHeal (1)`, `WandShrimp (3)`, and `WandCollection (8)` fire completely **off-LOS**. Spending a species’s Wand flips only `wand_drained` and **never** strips its passive Trait (`FollowNextZone`, `PhaseWalls`, etc.) — `Drain (25)` flips both `wand_drained` and `trait_drained`.',
              '**2. `PhaseWalls (11)` Open-Only Melee Law:** `PhaseWalls` lets holders walk through inner Walls and Locks (preferring wall-crossing shortest paths when `d > 0`), yet **melee attacks still strictly require `WallKind::Open`**! A Wall between you and a `PhaseWalls` Foe still blocks melee strikes until the Foe steps through or around.',
              '**3. Start-of-Game Queue Order & `Personal Wand +68` Recharge Law:** `Embaralhar` pins `Haruspex (0)` to `active[0]`, `Recharge Lantern (19)` to `active[n-2]`, and `Trash Rod (79)` to `active[n-1]` (and even without `79`, `Trash Rod` **never** lands at `active[0]` when `owned_count ≥ 2`). Newly acquired 5-Gem Artifacts insert uniformly into `active[1..]`, never evicting `active[0]`. `Personal Wand (wands[5])` does **not** recharge on Zone exits — **except** taking *Savings* (`+68..+71`) from an upgrade modal immediately adds `+1` Charge and, if `Personal Wand` was discarded, **prepends it directly to `active[0]` (`0` draws)**!',
            ],
          },
          {
            type: 'table',
            caption:
              'Top Live-Verified Post-v1.10 Artifact Engines (80 / 80 Artifact Upgrades Bit-for-Bit Verified)',
            headers: ['Artifact Engine', 'Core Upgrades', 'Exact Verified v1.10 Behavior & Score / Survival Yield'],
            rows: [
              [
                '**Mushrooms (6)**',
                '`+53` Five · `+54` Heal · `+55` One',
                '`+55` drops **2 Treasures** on a 1-Animal hit (`+4.0–4.5` EV); `+53` checks `cap < 10` once and drops **all 5 Treasures** (overshooting `7 → 12` up to **`9 → 14`** = `+11.25` Stage-3 EV); `+54` bridges through & heals Wizard `+1` **without counting Wizard in `hit_len`**, letting `+54 + 55` trigger together on one adjacent Animal! (`Scarecrow` is 100% excluded.)',
              ],
              [
                '**Trash Rod (9)**',
                '`+77` Expensive Recycle',
                'Consumes `Trash Rod`, restores your chosen discarded Artifact to `active[0]`, and spends `1` Gem to randomly recycle a **2nd** discarded Artifact into `active[1]` — becoming **100% deterministic** whenever your discard pool holds exactly two top Artifacts (`+3.50` to `+10.25` pts/Gem).',
              ],
              [
                '**Long Hand (1)**',
                '`+8` Rooster · `+9` Drunk · `+10` Study · `+12` Riches',
                '`+9` **full-heals Wizard to `5/5` HP** (never Animals); `+10` replaces a Book’s 1-slot reveal with a full 5-slot Wand reveal; `+8` lifts any existing Item under a Rooster, kills the Rooster, and collects **both** Items (doubled by `+12`, turning a Chest into `+10` pts!).',
              ],
              [
                '**Personal Wand (8)**',
                '`+64..+67` Identify · `+68..+71` Savings',
                'Independent 6th Wand (`wands[5]`, ignores cross-wand copy caps, up to `6` Charges and `5` revealed slots on entering `active[0]`). Does not recharge on Zone exit, but upgrading a discarded `Personal Wand` with `+68..+71` adds `+1` Charge and **revives it straight to `active[0]`**.',
              ],
              [
                '**Escape Cloak (7)**',
                '`+56` Amulet · `+60` Cover · `+61` Golden · `+62` Heal',
                'Checked **after Foe Pass 0**, counting only awake non-entering non-skipped adjacent Foes and reflecting them in turn order (`0` `ai_dirs` shuffles). Together, `+56/+60/+61/+62` create a self-sustaining `1 HP` survival-and-farming engine (`1` Gem to stay active, heal `1 → 2` HP, drop `Golden` Treasure).',
              ],
            ],
          },
        ],
      },
      {
        id: 't7-tactics',
        heading: 'Tactical Consequences',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Weight Shrimp and Lizard upgrades `3.75×` above Rooster upgrades:** Early `FirstStrikeDouble`, `WandAttack`, `WandSleep`, or `WandDiscardArtifact` on Shrimps or Lizards strikes `7.5` times per Game starting in Zone 1 — draft defensive Artifacts (`Escape Cloak`, `Scarecrow`, `Mushrooms +54`) around them immediately.',
              '**Exploit `EatCorpses`, `PhaseWalls`, and Wizard `Toxic` cure rules:** Injured `EatCorpses (12)` Animals standing on blood eat and **skip adjacent melee**; a Wall still blocks melee from a `PhaseWalls (11)` Foe; and Wizard `Toxic` ticks every **10** actions and is cured by **any** heal (`Potion`, `Earth Heal`, `Shrimp Cocktail`, `Mushrooms +54`, or even a Foe’s `WandHeal` beam — even at `5/5` HP).',
              '**Curate a 2-Artifact discard pool before firing `Trash Rod +77`:** Spending only your two highest-EV Artifacts (such as `Mushrooms +53/+55` and `Long Hand +12` or `Personal Wand`) before activating `Trash Rod +77` eliminates RNG completely and recycles both into `active[0]` and `active[1]`.',
              '**Manage Zone-5 Victory carryovers (and the Streak-50 finish):** Stepping out of Zone 5 carries `Time Warp` Items/Actors, `Scarecrow +44`, and living `FollowNextZone` Foes into Game $k + 1$ Zone 1 (with the opposite Entrance Door) — warp Chests and allies forward, kill hostile `FollowNextZone` Roosters before exiting, and remember that clearing Game 50 resets Streak, Streak Score, Gems, and Keys cleanly for a new campaign.',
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
