import type { PlaybookPhase, PlaybookTacticEntry } from './types';

export const PLAYBOOK_PHASES: readonly PlaybookPhase[] = [
  'Opening & Scouting',
  'Combat & AI',
  'Economy & Zones',
  'Artifacts & Queue',
  '50-Game Streak',
];

export const PLAYBOOK_TACTICS: readonly PlaybookTacticEntry[] = [
  // =========================================================================
  // PHASE 1: Opening & Scouting (6)
  // =========================================================================
  {
    id: 'scout-safe-range-animal',
    slug: 'scout-safe-range-animal',
    phase: 'Opening & Scouting',
    title: 'Prioritize Safe-Range Animal Blind-Fires Over Empty Lanes',
    rule: 'When identifying an unknown Wand, fire down a corridor at a non-adjacent Animal rather than testing an empty lane.',
    headlineStat: '13.49–14.40 bits · -0.092 HP',
    whyItWorks: [
      'When you enter Zone 1 with five completely blind Wands, intuition often whispers that you should test a Wand down an empty hallway first so nothing surprises you. In Cinco Paus, that cautious habit leaves both information and Health on the table.',
      'The reason is that more than half of the 50 Wand Effects only trigger — and only reveal themselves — when the Beam actually passes through an Animal. Firing down an empty corridor leaves every single offensive and control Effect completely untested, whereas firing down a lane containing an Animal at distance 2 or greater tests both terrain Effects and Animal-targeted Effects in one Action.',
      'Even better, a dud shot through a non-adjacent Animal is quietly one of the richest information events in the game. Seeing an untouched Animal eliminates 2.77 to 3.05 bits of offensive Effects immediately, while a positive hit neutralizes or cripples a live threat before it ever reaches melee range. Across 500 procedural Zones, safe-range Animal scouting strictly Pareto-dominates every empty-lane shot on both expected information gain and Health preservation.',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          '\\text{EIG}(a \\mid B) = \\mathbb{E}[\\Delta H \\mid \\text{rev} \\ge 1]\\,\\mathbb{P}(\\text{rev} \\ge 1) + \\mathbb{E}[\\Delta H \\mid \\text{rev} = 0]\\,\\mathbb{P}(\\text{rev} = 0)',
        caption:
          'Initial 25-slot entropy is $H_0 = 140.070\\text{ bits}$. Safe-range Animal shots dominate both terms: higher reveal probability and stronger negative-evidence dud elimination.',
      },
      {
        type: 'table',
        caption:
          'Scouting benchmark across 500 procedural Zones (Regime 1: 5/5 Health, full Charges; Regime 2: 4/5 Health, 0-Charge target, 1 Gem).',
        headers: ['Scouting Pattern', 'R1 EIG', 'R1 % Opt', 'R1 E[ΔHP]', 'R2 EIG', 'R2 % Opt', 'R2 E[ΔHP]'],
        rows: [
          ['**Board-Optimal Shot**', '**14.626 b**', '100.0%', '-0.448', '**15.761 b**', '100.0%', '-0.357'],
          ['**Adjacent Animal Blind-Fire**', '14.073 b', '96.3%', '-0.558', '15.111 b', '95.9%', '-0.442'],
          ['**Center `(2,2)` + Animal**', '13.949 b', '94.6%', '-0.298', '14.851 b', '93.6%', '-0.217'],
          ['**Safe-Range Animal (d ≥ 2)**', '**13.486 b**', '**92.3%**', '**-0.175**', '**14.402 b**', '**91.5%**', '**-0.092**'],
          ['**Center `(2,2)` Empty Lane**', '10.822 b', '75.5%', '-0.359', '11.168 b', '72.3%', '-0.311'],
          ['**South Outer Wall (Empty)**', '9.809 b', '67.2%', '-0.336', '10.794 b', '68.7%', '-0.185'],
          ['**Generic Empty Lane**', '9.882 b', '67.8%', '-0.263', '10.409 b', '66.3%', '-0.200'],
        ],
      },
    ],
    inPractice: [
      'Whenever you have a clean line of sight onto an Animal at distance 2 or greater, blind-scout through that Animal before considering any empty-lane probe.',
      'Aim through both center `(2, 2)` and a distant Animal whenever the geometry lines up: you capture 93.6%–94.6% of board-optimal information while also testing `The Earthquake (49)`.',
      'Treat a dud shot through a non-adjacent Animal as a win, not wasted value — mentally cross off `Attack`, `Fire` (on open lanes), `Sleep`, `Toxic`, `Mask`, `Teleport Other`, `Time Warp`, and species-matched deaths for that Wand.',
      'Remember the two exceptions that stay hidden on a dud through a Shrimp at full Health: `Shrimp Cocktail (5)` fizzles at 5/5 Health, and `Finish Off (10)` only triggers on Animals missing Health.',
    ],
    traceIds: ['wand_sampling', 'effects', 'turn_basics'],
  },
  {
    id: 'scout-avoid-3wall-niche',
    slug: 'scout-avoid-3wall-niche',
    phase: 'Opening & Scouting',
    title: 'Never Blind-Scout a 1-Tile East 3-Wall Niche',
    rule: 'On empty lanes at full 5/5 Health, fire through the center tile or into an East L-corner — never straight into a 1-tile three-walled U-niche.',
    headlineStat: '-1.27 to -1.30 bits lost',
    whyItWorks: [
      'A popular early community habit is to stand right in front of an East-facing three-wall alcove (a U-shaped dead end) and test unknown Wands into it, hoping to check Strong Right Arm, The Exit, and Hidden Treasure all at once. On paper it feels clever; mathematically, it is the single worst empty-lane shot on the entire board.',
      'The trap lies in what a 1-tile U-niche silently turns off. Because both perpendicular edges inside the niche are blocked, Reflection cannot turn a corner. Because building a Wall across the mouth of a 1-tile niche would disconnect the board, Build refuses to fire. And because a three-walled tile has zero open-four-edge tiles along the Beam, Thorns cannot place anywhere.',
      'To test a single 9.76% Effect (Hidden Treasure), a 1-tile East niche simultaneously disables 34.67% of combined trigger probability across Reflection, Build, and Thorns. Even if you manually remember that a dud rules out Hidden Treasure, the net loss remains over 1.1 full bits compared to a simple East L-corner.',
    ],
    proofBlocks: [
      {
        type: 'board',
        caption:
          'Why an East L-corner beats a 1-tile East 3-wall niche. Top row: open corridor into an L-corner lets `Build`, `Thorns`, `Reflection`, and `Strong Right Arm` all fire. Bottom row: standing directly outside a 1-tile dead end disables all three.',
        cells: [
          ['.', '.', 'W', '→', '┐'],
          ['.', '.', '.', '.', '↓'],
          ['.', '.', '.', '.', '.'],
          ['.', '.', '.', 'W', '×'],
          ['.', '.', '.', '.', '.'],
        ],
        legend: [
          'Top (`W → ┐ ↓`) — East L-corner: `10.61–10.78 bits`, tests Reflection, Build, Thorns, and East wall',
          'Bottom (`W ×`) — 1-tile East 3-wall U-niche: `9.31–9.51 bits`, forfeits `1.27–1.30 bits`',
        ],
      },
      {
        type: 'table',
        caption: 'Probability mass sacrificed by blind-scouting a 1-tile East 3-wall niche.',
        headers: ['Effect Tested or Disabled', 'Per-Wand Frequency', '1-Tile 3-Wall Niche', 'East L-Corner'],
        rows: [
          ['**Build (30)**', '12.73%', 'Disabled (disconnects tile)', 'Active'],
          ['**Reflection (42)**', '11.65%', 'Disabled (no perpendicular open edge)', 'Active'],
          ['**Thorns (33)**', '10.29%', 'Disabled (no 0-wall tile on Beam)', 'Active (on open approach)'],
          ['**Hidden Treasure (37)**', '9.76%', 'Active (+0.18 bits max dud info)', 'Not tested'],
          ['**Net Expected Info Gain**', '—', '**9.311 b (R1) / 9.509 b (R2)**', '**10.606 b (R1) / 10.776 b (R2)**'],
        ],
      },
    ],
    inPractice: [
      'When no Animal is in safe line of sight at 5/5 Health, prefer an empty lane passing through `(2, 2)` (`10.82–11.17 bits`) or an East L-corner (`10.61–10.78 bits`).',
      'Only probe a three-walled niche with an unknown Wand when you can fire into it from 2 or more tiles back across at least one 0-wall open tile so `Build (30)` and `Thorns (33)` stay live.',
      'Once `Hidden Treasure (37)` is actually revealed on a Wand, *then* walk over and farm every three-walled niche in the Zone — especially before grabbing the Key in Zone 4.',
    ],
    traceIds: ['wand_sampling', 'eff_o49_37_hidden_treasure', 'eff_o48_30_build'],
  },
  {
    id: 'scout-south-when-wounded',
    slug: 'scout-south-when-wounded',
    phase: 'Opening & Scouting',
    title: 'Pivot Empty-Lane Scouting South the Moment You Lose 1 Health',
    rule: 'Skip empty South and North scouts while at 5/5 Health with full Charges, then make South your top empty-lane scout the instant your Health drops below 5.',
    headlineStat: '+0.985 bits · +0.151 HP',
    whyItWorks: [
      'Directional outer-wall Effects only reveal themselves when they actually accomplish something. At full 5/5 Health with all five Wands still at 1 Charge, firing an unknown Wand South cannot trigger Earth Heal (because your Health is already full), and firing North into a charged column cannot trigger Energy unless that column happens to be the Wand you just fired or a Savings Wand.',
      'As a result, empty South and empty North shots in Regime 1 (full Health, full Charges) perform slightly worse than an ordinary generic open lane — they gain nothing extra while still risking Teleport, Left Root, or Lost Treasure waste.',
      'The instant you drop to 4/5 Health, everything flips. South immediately unlocks Earth Heal, adding almost a full bit of expected information gain (+0.985 bits) AND turning a defensive scout into a free +1 Health recovery (and Wizard Toxic cure!), slashing expected Health loss nearly in half from -0.336 to -0.185.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Empty-lane scouting shift from full Health (Regime 1) to wounded 4/5 Health (Regime 2).',
        headers: ['Empty-Lane Direction', 'R1 EIG (5/5 HP)', 'R1 E[ΔHP]', 'R2 EIG (4/5 HP)', 'R2 E[ΔHP]', 'Shift (R1 → R2)'],
        rows: [
          ['**Center `(2,2)` Empty**', '10.822 b', '-0.359', '11.168 b', '-0.311', '+0.346 b'],
          ['**South Outer Wall**', '9.809 b', '-0.336', '**10.794 b**', '**-0.185**', '**+0.985 b / +0.151 HP**'],
          ['**East L-Corner**', '10.606 b', '-0.324', '10.776 b', '-0.319', '+0.170 b'],
          ['**Generic Open Lane**', '9.882 b', '-0.263', '10.409 b', '-0.200', '+0.527 b'],
          ['**North Wall (Charged Col)**', '9.830 b', '-0.330', '—', '—', 'Wait until col has 0 Charge'],
        ],
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'Why North Scouting Should Match Either an Empty Wand or Its Own Column',
        paragraphs: [
          'Firing North only tests `Energy (18)` when the target column’s Wand can legally gain a Charge — either because that column is already at `0` Charges, because it carries `Savings (34)`, or because you are firing Wand `x` itself straight up column `x` (where its Charge drops `1 → 0` before `Energy` checks).',
          'Never waste a blind North scout into a different column that still sits at `1` Charge unless you specifically want to probe `Savings (34)` on that column.',
        ],
      },
    ],
    inPractice: [
      'At `5/5` Health with all Wands charged, default empty-lane scouts to `(2, 2)` or an East L-corner — never South.',
      'The moment you take even `1` damage (`≤ 4/5` Health), pivot empty-lane blind scouts to South lanes to uncover `Earth Heal (16)` and simultaneously farm Health.',
      'When blind-scouting North, stand in either an already-spent Wand’s column (`0` Charges) or the cast Wand’s own column so `Energy (18)` is guaranteed to trigger if present.',
    ],
    traceIds: ['wand_sampling', 'eff_o44_16_earth_heal', 'eff_o45_18_energy'],
  },
  {
    id: 'deduce-k6-and-top-heavy-skew',
    slug: 'deduce-k6-and-top-heavy-skew',
    phase: 'Opening & Scouting',
    title: 'Collapse Slots Instantly via the K6 Economy Clique & Top-Heavy Killers',
    rule: 'Revealing any one of the six Treasure-economy Effects eliminates all five others on that Wand, and revealing Time Warp or Teleport Other in slot 0 eliminates every direct beam killer below it.',
    headlineStat: '207 HardBans · 3.34× top-heavy',
    whyItWorks: [
      'Most players treat the five slots on a Wand as five independent random draws. In reality, Michael Brough’s Wand generator enforces a dense directed constraint graph with 207 hard bans and 44 soft bans (each surviving only 1/3 of the time) specifically to prevent redundant or broken slot orders.',
      'That constraint graph gives you enormous deduction power the instant even a single slot flips face-up. First, the six economy Effects — Energy, Duplicate, Lost Treasure, Hidden Treasure, The Pillar, and Golden — form a complete mutually exclusive clique: no Wand can ever hold two of them. Second, 165 of the 207 hard bans are strictly asymmetric: an Effect that moves or deletes targets early (like Time Warp, Teleport Other, or Expensive Kill) hard-bans direct killers below it, while allowing those same killers above it.',
      'Because the generator samples top-to-bottom from slot 0 to slot 4, high-in-degree killers accumulate bans as you move down the Wand and end up up to 3.34× top-heavy (Shrimp Cocktail), while zero-in-degree utilities and beam modifiers concentrate toward slots 3 and 4. Across the five active Wands, the shared cross-Wand copy counter also creates a 28.6% left-to-right drift: rare cap-1 Effects like Duplicate, Time Warp, Thorns, and The Earthquake appear 10.18% of the time on Wand 0 versus just 7.27% on Wand 4.',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          '\\mathcal{C}_6 = \\{18,\\, 24,\\, 36,\\, 37,\\, 38,\\, 39\\} \\cong K_6 \\subset G_H, \\qquad \\mathbb{P}(e_k = e \\mid e \\notin \\{e_0,\\dots,e_{k-1}\\}) = \\mathbb{E}\\!\\left[\\frac{1}{|\\mathcal{P}_k|}\\right]',
        caption:
          'Every pair inside the 6-Effect economy clique is mutually hard-banned. Meanwhile, as earlier slots shrink the legal pool $|\\mathcal{P}_k|$, zero-in-degree Effects climb toward slot 4 while high-in-degree killers decay down the Wand.',
      },
      {
        type: 'table',
        caption: 'Highest-impact directed HardBans and exact reverse lifts across 500,000 generated Wands.',
        headers: ['Forbidden Order (0%)', 'Permitted Reverse', 'Reverse Lift', 'Instant Deduction When Revealed High'],
        rows: [
          ['`Collection (35) ⊀ Duplicate (24)`', '`Duplicate ≺ Collection`', '**2.028×**', 'Collection eliminates Duplicate on all lower slots.'],
          ['`Lost Treasure (36) ⊀ Teleport Other (21)`', '`Teleport Other ≺ Lost Treasure`', '**1.946×**', 'Lost Treasure bans both Teleport Other & Time Warp below it.'],
          ['`Finish Off (10) ⊀ Password (4)`', '`Password ≺ Finish Off`', '**1.840×**', 'Finish Off bans Password below it; Password permits Finish Off.'],
          ['`Shrimp Cocktail (5) ⊀ The Mirror (28)`', '`The Mirror ≺ Shrimp Cocktail`', '**1.813×**', 'All 10 conditional killers ban The Mirror & Drain below them.'],
          ['`Expensive Kill (48) ⊀ Attack (0)`', '`Attack ≺ Expensive Kill`', '**1.808×**', 'Expensive Kill bans **14** killers/damage Effects below it.'],
          ['`Time Warp (27) / Teleport Other (21)`', '`Attack ≺ Time Warp`', '**1.654×**', 'Each bans **22 Effects** below it — zero direct beam killers below!'],
          ['`Duplicate (24) ⊀ Drain (25)`', '`Sleep (22)` permits `Drain`', '—', 'Duplicate hard-bans Drain below it; Sleep does NOT ban Drain.'],
        ],
      },
      {
        type: 'callout',
        tone: 'rule',
        title: 'Cross-Wand Copy Caps and Left-to-Right Column Drift',
        paragraphs: [
          'Active Wands 0 through 4 share one copy counter: `Attack (0)` caps at **3**, ten unique Effects (`Password`, `Rooster Death`, `Duplicate`, `Drain`, `Time Warp`, `The Exit`, `Thorns`, `Identify`, `Forget`, `The Earthquake`) cap at **1**, and all other 39 Effects cap at **2**. Revealing any unique Effect immediately zeroes it across the other four active Wands.',
          'Because Wands 0→4 are generated sequentially, cap-1 Effects decline **28.6% relatively** from `10.175%` on Wand 0 to `7.266%` on Wand 4 (while `Attack` rises from `7.48%` to `8.61%`). `Personal Wand` (`wands[5]`) and `Forget (47)` ignore cross-Wand counts completely.',
        ],
      },
    ],
    inPractice: [
      'The moment you reveal any member of `{Energy, Duplicate, Lost Treasure, Hidden Treasure, The Pillar, Golden}`, stop testing that Wand for the other five economy Effects.',
      'If `Time Warp (27)` or `Teleport Other (21)` appears in slot 0 or 1, treat every unrevealed slot underneath as utility, terrain, or modifiers — never expect `Attack` or a species-death below it.',
      'When hunting for unique cap-1 Effects like `Duplicate`, `Time Warp`, `Thorns`, or `The Earthquake`, prioritize scouting Wand 0 and Wand 1 first.',
      'When choosing which Wand to identify with a Book or Haruspex, check whether a revealed unique Effect has already ruled it out across the rest of your hand.',
    ],
    traceIds: ['wand_sampling', 'adv_eff_tp_then_forget', 'P4'],
  },
  {
    id: 'golden-forget-terminal-slot',
    slug: 'golden-forget-terminal-slot',
    phase: 'Opening & Scouting',
    title: 'Never Forget-Fish for Golden (39) Without a Qualifying Bottom Slot',
    rule: 'Only spend Forget (47) or Haruspex +2 re-rolling slots 0 through 3 for Golden (39) when slot 4 holds one of the 19 Golden-unlocking damage Effects — excluding Rooster Death.',
    headlineStat: '31.11% eligible · 68.89% = 0%',
    whyItWorks: [
      'Turning a killing Wand into a Golden Wand via Forget (Effect 47) or Haruspex Upgrade 2 is a classic high-score dream: suddenly every kill prints free Treasures. Many players assume that as long as their Wand already contains Attack, Fire, or Thorns somewhere below the slot they re-roll, Golden can appear.',
      'In Cinco Paus v1.10, that assumption is false on more than two-thirds of all Wands. Inside the slot re-roll routine, the engine checks whether a killing Effect exists below the target slot by looping from slot y+1 through slot 4 — and overwriting a single boolean variable on every iteration instead of combining them with OR.',
      'Because slot 4 is always the last iteration of the loop, whatever sits in slot 4 unconditionally wipes out slots 1, 2, and 3. A Wand with Attack in slot 1, Fire in slot 2, and Explosion in slot 3 still has a strictly 0.000% chance of rolling Golden if slot 4 is Wrap or Protect! And because most killers are top-heavy and depleted from slot 4, exactly 68.89% of fresh Wands can never roll Golden via re-rolling.',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          '\\text{Golden}(39) \\in \\mathcal{P}_y \\iff (y < 4) \\;\\land\\; \\big(\\text{slots}[4] \\in \\mathcal{G}\\big), \\qquad |\\mathcal{G}| = 19',
        caption:
          'Qualifying bottom-slot set $\\mathcal{G} = \\{0,1,2,3,4,5,7,8,10,11,12,13,14,26,28,29,33,48,49\\}$ (`Rooster Death (9)` is excluded because Roosters already drop Treasure).',
      },
      {
        type: 'code',
        caption: 'Exact v1.10 `sample_slot` overwrite bug-turned-law (used by `Forget`, `Haruspex +2`, `Trash Rod +73`, `WandForget`).',
        code: `allow_golden = false
for i in (y + 1)..5:
    allow_golden = (slots[i] in GOLDEN_UNLOCK)  // overwrites instead of |= !
// Final iteration i == 4 completely dictates result:
// equivalent to: (y < 4) && (slots[4] in GOLDEN_UNLOCK)`,
      },
      {
        type: 'table',
        caption: 'Exact per-slot probability of rolling `Golden (39)` via `sample_slot` on fresh Wands.',
        headers: ['Wand Class', 'Share of Wands', 'Slot 0', 'Slot 1', 'Slot 2', 'Slot 3', 'Slot 4'],
        rows: [
          ['**`slots[4] ∈ GOLDEN_UNLOCK`**', '**31.11%**', '1.730%', '1.792%', '1.813%', '1.864%', '0.000%'],
          ['**`slots[4] ∉ GOLDEN_UNLOCK`**', '**68.89%**', '**0.000%**', '**0.000%**', '**0.000%**', '**0.000%**', '**0.000%**'],
        ],
      },
    ],
    inPractice: [
      'Always inspect `slots[4]` before spending `Forget (47)` or `Haruspex +2` to fish for `Golden (39)`. If slot 4 is a utility, modifier, or `Rooster Death (9)`, abort immediately.',
      'Note that `Additional (29)`, `Thorns (33)`, and `Toxic (26)` all belong to `GOLDEN_UNLOCK` — and `Additional` skews strongly toward slot 4, making `slots[4] = Additional` one of the best hidden Golden anchors.',
      'Remember the flip side: if `slots[4]` is NOT in `GOLDEN_UNLOCK`, you can safely re-roll slots `0..3` knowing `Golden` is impossible, slightly raising odds of hitting `Duplicate`, `Attack`, or `Teleport`.',
      'Never re-roll `slots[4]` itself hoping to land `Golden`: `y == 4` always has `0.000%` chance because the loop runs zero times.',
    ],
    traceIds: ['wand_o38_g2_w1_k00', 'wand_o38_g3_w1_k00', 'wand_o38_g4_w1_k00'],
  },
  {
    id: 'energy-self-recharge-and-last-charge-left-root',
    slug: 'energy-self-recharge-and-last-charge-left-root',
    phase: 'Opening & Scouting',
    title: 'Self-Recharge Energy (18) on Its Own Column — and Cancel Left Root (19) on Your Last Charge',
    rule: 'Firing a 1-Charge Energy Wand straight North in its own column recharges itself from 1 → 0 → 1 for infinite free casts, while firing a Left Root Wand West as your final active Charge cancels Left Root completely.',
    headlineStat: '1 → 0 → 1 loop · 0% root',
    whyItWorks: [
      'Two of the most underused tactical tricks in Cinco Paus come from the exact same line of engine timing: when you cast a Wand, its Charge is decremented right at the start of the cast (Phase 0), BEFORE any end-of-beam or outer-wall Effects execute in Phase 2c.',
      'For Energy (Effect 18), that ordering creates a legal perpetual-motion loop. Suppose Wand 2 holds Energy and sits at 1 Charge. If you stand in column 2 (the third column from the left) and cast Wand 2 North so the Beam touches the top outer border in column 2, Phase 0 drops Wand 2 from 1 Charge to 0, and Phase 2c immediately sees a 0-Charge Wand in column 2 and recharges it back to 1! Every other Effect on Wand 2 — Attack, Sleep, Earth Heal via Wrap, Strong Right Arm via Reflection, Demolition, or Protect — becomes infinitely repeatable turn after turn as long as you fire up column 2 (or bounce/wrap onto column 2’s North border).',
      'For Left Root (Effect 19), that exact same Phase-0 decrement is an anti-softlock safeguard you can exploit at will. Left Root only pins the Wizard in place if at least one active Wand still has a Charge remaining after the current cast spends its Charge. If you deliberately cast your Left Root Wand West as your very last active Charge across Wands 0 through 4, Left Root checks the empty tray, refuses to root you, and does not even reveal itself — letting you walk freely out the Exit on the next turn.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact Phase 0 vs. Phase 2c ordering in `step_cast` for `Energy (18)` and `Left Root (19)`.',
        code: `// Phase 0 (start of cast):
wands[wand_idx].charges -= 1           // Wand 2 drops 1 -> 0 immediately!

// Phase 2c (outer-wall Effects, after Beam trace):
Effect::Energy =>
    if let Some(col) = beam.north_hit_col && col < 5:
        recharge_wand(&mut wands[col]) // col == 2 sees 0 -> recharges 0 -> 1!

Effect::LeftRoot =>
    if beam.hit_outer(West) && wands[0..5].any(|w| w.charges > 0):
        wizard.rooted_wand = wand_idx  // SKIPPED when all 5 active Wands are at 0!`,
      },
      {
        type: 'board',
        caption:
          'Column-2 self-recharge loop: casting 1-Charge Wand 2 (`Energy`) straight North in column `x = 2` drops `1 → 0` then immediately recharges `0 → 1` while firing every other slot on Wand 2 down the lane.',
        cells: [
          ['.', '.', '★', '.', '.'],
          ['.', '.', 'F', '.', '.'],
          ['.', '.', '↑', '.', '.'],
          ['.', '.', 'W', '.', '.'],
          ['.', '.', '.', '.', '.'],
        ],
        legend: [
          '★ — North outer border in column `x = 2` (matches Wand 2’s own index)',
          'F — Frog struck repeatedly along column 2 while Wand 2 refreshes `1 → 0 → 1` every turn',
          'W — Wizard standing in column 2 casting Wand 2 North',
        ],
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'Two Crucial Personal Wand Nuances',
        paragraphs: [
          'First, `Energy (18)` only recharges active Wands `0..4` (`col < 5`), so `Personal Wand` (`wands[5]`) can recharge any active Wand `0..4` by hitting its column, but can never recharge itself.',
          'Second, `Left Root (19)` checks ONLY the five active Wands (`wands[0..5]`), ignoring `Personal Wand`. Even if your `Personal Wand` still holds 5 Charges in your Artifact tray, spending your final active Wand Charge West cancels Left Root completely.',
        ],
      },
    ],
    inPractice: [
      'Whenever you identify `Energy (18)` on Wand `k`, immediately check its other four slots: firing Wand `k` North along column `k` turns any Attack, Control, Protect, or Utility companion into a free infinite loop (even with `Savings`, `c → c-1 → c` maintains its Charge stack up to 6).',
      'Watch for `Reflection (42)` or `Wrap (41)` angles: `Energy` reads the *last* North outer border touched anywhere along the Beam, so even an East or West cast that bounces into column `k`’s North border self-recharges Wand `k`.',
      'When carrying a known `Left Root (19)` Wand you need to fire West (for example, to snipe a Rooster or cast `The Exit`), spend your other active Wands first so `Left Root` is your final active Charge — you get the full West Beam with zero root penalty.',
    ],
    traceIds: ['eff_o45_18_energy', 'eff_o45_19_left_root', 'b2_eff34_cap_energy_chg5'],
  },

  // =========================================================================
  // PHASE 2: Combat & AI (6)
  // =========================================================================
  {
    id: '3hp-blind-fire-crossover-and-1hp-lizard',
    slug: '3hp-blind-fire-crossover-and-1hp-lizard',
    phase: 'Combat & AI',
    title: 'Obey the 3-Health Blind-Fire Crossover — and Cast Open at 1 Health vs. Lizard',
    rule: 'At 2+ Health, always melee Shrimps, Ghosts, and Lizards, and always blind-fire Frogs and Roosters; if cornered at 1 Health beside a healthy Lizard, blind-fire down an open lane rather than wall-backed.',
    headlineStat: '3 HP flip · 62.49% at 1 HP',
    whyItWorks: [
      'When an Animal steps right next to you while your Wands are still unidentified, every player faces the same coin-flip anxiety: do I just punch it and accept predictable melee damage, or gamble on an unknown Wand hoping to kill, sleep, or banish it?',
      'Running 50,000 independent fresh-Wand casts per species exposes a razor-sharp phase transition at exactly 3 Health. Against a 1-Health Shrimp or cornered Ghost, melee is already free (zero damage taken), so blind-firing risks Explosion, New Shrimp, Teleport into danger, or a dud counter-attack for a steep -0.64 to -0.71 expected Health loss. Even against a 2-Health Lizard (where melee costs 1 Health), blind-firing still loses -0.255 Health in the open and -0.167 wall-backed.',
      'At 3 Health (Frog) and 4 Health (Rooster), the math flips decisively positive. Meleeing a Frog costs 2 Health and meleeing a Rooster costs 3, so a fresh Wand’s ~62% chance to kill, stun, relocate, or reflect more than pays for the occasional dud or Explosion. On a Rooster, Polymorph also carries literally 0.00% upward-mutation risk because every other Animal has strictly fewer Health points (1–3).',
      'There is one famous boundary exception on Lizards: if you are down to your final 1 Health beside a 2-Health Lizard, melee is guaranteed 0% survival. Blind-firing into an open corridor jumps your survival to 62.49% — and beats wall-backed blind-firing (56.86%) by a full +5.63 percentage points because a Wall right behind the Lizard turns point-blank Explosion (10.63%) into an instant self-kill.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Point-blank blind-fire vs. pure melee across 50,000 fresh-prior casts per species (at 5/5 Health).',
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
          ['**Rooster (4)**', '10.10%', '62.04%', '**+0.336 HP**', '15.74%', '56.27%', '**+0.419 HP**', '**ALWAYS BLIND-FIRE (0.00% Poly+)**'],
        ],
      },
      {
        type: 'callout',
        tone: 'warning',
        title: 'Two Boundary Traps: Wounded vs. Shrimp and 1 Health vs. Wall-Backed Lizard',
        paragraphs: [
          'At `4/5` Health against a point-blank `Shrimp`, activating `Shrimp Cocktail (5)` raises the 1-cast kill rate from `19.82%` to `25.21%`, yet net Health saved versus simple melee remains heavily negative at **`-0.604 HP`**. Still melee Shrimps when adjacent!',
          'At `1/5` Health beside an adjacent `Lizard`, avoid firing if a Wall sits directly behind the Lizard whenever you can step around or cast open: a wall-backed cast enables `Exact Target (13)`, yet exposes you to a **`10.63%` point-blank `Explosion (3)` self-kill**, dropping survival from **`62.49%` down to `56.86%`**.',
        ],
      },
    ],
    inPractice: [
      'When adjacent to a `Shrimp`, cornered `Ghost`, or healthy `Lizard` (with Wizard Health ≥ 2), take the clean melee hit instead of gambling an unknown Wand point-blank.',
      'Always blind-fire an adjacent `Frog` (3 Health) or `Rooster` (4 Health) — and prefer wall-backed angles when you have ≥ 2 Health so `Exact Target (13)` and `Debris (2)` add `+0.09` extra expected Health.',
      'If cornered at `1` Health beside a `2`-Health `Lizard`, abandon melee (`0%`) and blind-fire down an open lane (`62.49%` survival) instead of a wall-backed tile (`56.86%`).',
      'Treat `Rooster`s as zero-risk `Polymorph (23)` targets: even if a blind cast polymorphs the Rooster, it is mathematically guaranteed to turn into a weaker 1–3 Health Animal.',
    ],
    traceIds: ['effects', 'turn_basics', 'wand_sampling'],
  },
  {
    id: 'bipartite-parity-stall',
    slug: 'bipartite-parity-stall',
    phase: 'Combat & AI',
    title: 'Count Checkerboard Parity and Burn One Dud Charge at Distance 2',
    rule: 'Before approaching any Lizard or Frog, check whether you and the Foe share the same checkerboard color; if so, burn one dud Charge or non-instant Artifact at graph distance 2 instead of stepping adjacent.',
    headlineStat: '1,258 / 1,258 save 1.00 HP',
    whyItWorks: [
      'Cinco Paus has no “wait in place” button, and that single design choice creates the most fundamental tactical geometry in the game. Picture the 5×5 Zone painted like a chessboard of alternating light and dark tiles. Every single orthogonal step — yours or a Foe’s — moves from a light tile to a dark tile or vice versa.',
      'Because both you and a pursuing Foe flip colors every turn, pure walking can NEVER change whether you stand on matching colors (even graph distance) or opposite colors (odd graph distance) — no matter how many corridors, loops, or walls you weave through! If you begin on matching colors, walking toward a Lizard guarantees that YOU must step onto the adjacent tile first, handing the Lizard the free first strike so a 2-Health Lizard deals 2 damage instead of 1, and a 3-Health Frog deals 3 damage instead of 2.',
      'Exactly 46.49% of all Lizards and Frogs spawn on this unfavorable even parity. To flip parity and steal the first strike, you must hold still for one turn while the Foe steps forward — and the cleanest way to pass a turn is burning a single harmless Wand Charge (even a deliberate dud aimed at a safe wall!) at graph distance 2. Across 1,258 isolated even-parity duels in procedural Zones, stalling once at distance 2 saved a full 1.00 Health in 1,258 out of 1,258 cases — a literal 100.00% win rate.',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          '\\chi(x, y) = (x + y) \\bmod 2, \\qquad p_{t+1} = p_t \\oplus (\\Delta\\chi_W \\oplus \\Delta\\chi_A)',
        caption:
          'Pure movement sets $\\Delta\\chi_W = 1$ and $\\Delta\\chi_A = 1$, so $\\Delta\\chi_W \\oplus \\Delta\\chi_A = 0$ and parity $p_t$ is strictly conserved across any wall topology.',
      },
      {
        type: 'board',
        caption:
          'Even-parity trap at graph distance 2 (`W` and `L` both on color `0`). Stepping right onto `1` lets the Lizard hit first for 2 total damage. Burning 1 dud Charge from `(1, 2)` holds `W` on `0`, pulling `L` onto `1` so `W` strikes first and takes only 1 damage.',
        cells: [
          ['0', '1', '0', '1', '0'],
          ['1', '0', '1', '0', '1'],
          ['0', 'W', '1', 'L', '0'],
          ['1', '0', '1', '0', '1'],
          ['0', '1', '0', '1', '0'],
        ],
        legend: [
          '0 / 1 — Checkerboard parity `(x + y) mod 2`',
          'W — Wizard on color `0` at `(1, 2)` (distance 2 from Lizard)',
          'L — Lizard on color `0` at `(3, 2)` — stall 1 turn here to flip parity `0 → 1`',
        ],
      },
      {
        type: 'table',
        caption: 'Complete classification of legal parity-flip operators ($\\Delta\\chi_W \\oplus \\Delta\\chi_A = 1$).',
        headers: ['Parity-Flip Mode', 'Legal In-Game Operators'],
        rows: [
          [
            '**Wizard Stalls ($\\Delta\\chi_W = 0,\\; \\Delta\\chi_A = 1$)**',
            'Cast any non-`Instant`, non-odd-`Teleport` Wand (even a deliberate dud); activate any non-`Instant` Artifact; melee a *different* adjacent Animal; even-distance `Teleport (20)` or even-parity `Permutation Sphere`.',
          ],
          [
            '**Foe Stalls ($\\Delta\\chi_W = 1,\\; \\Delta\\chi_A = 0$)**',
            '`Instant (44)` free move; Foe `Toxic (26)` damage tick (`4 → 0`); Foe `Eat Corpses (12)` blood heal; Foe `Shy (18)` refusal; waking a sleeping Foe; ally-blocked `Trapped` stall.',
          ],
        ],
      },
    ],
    inPractice: [
      'Before walking toward any `Lizard`, `Frog`, or `Rooster`, glance at `(x + y) mod 2` (same tile color vs. opposite tile color).',
      'Whenever you share the same color as a `Lizard` or `Frog`, stop at graph distance 2 and spend a low-value Wand Charge (or a non-instant Artifact like `Haruspex` or `Long Hand`) so the Foe walks into your first strike — cutting Lizard damage `-50%` (`2 → 1`) and Frog damage `-33%` (`3 → 2`).',
      'Combine parity stalling with empty-lane scouting: burning a Zone 1 scouting cast at distance 2 from an even-parity Lizard simultaneously collects ~10+ bits of Wand information AND saves a full point of Health.',
    ],
    traceIds: ['turn_basics', 'animal_ai'],
  },
  {
    id: 'ghost-instant-kill-tools',
    slug: 'ghost-instant-kill-tools',
    phase: 'Combat & AI',
    title: 'Weaponize Strong Right Arm and Sleep Against Uncornered Ghosts — and Respect Corpse Blocking',
    rule: 'Use an armed Strong Right Arm or Sleep (22) to one-shot awake Ghosts in wide-open rooms, carry Strong Right Arm safely across Zone Exits, and remember that a killed corpse still blocks Teleport and New Shrimp on the same cast.',
    headlineStat: '0 flee · persists across Zones',
    whyItWorks: [
      'Awake Ghosts normally punish melee play by slipping onto a random open neighbor every time you bump them, eating precious turns off the 24-action reinforcement clock unless you herd them into a dead-end corner. Two rules cleanly bypass Ghost evasion completely.',
      'First, whenever Strong Right Arm is armed — either from Effect 17 or from any of the six Artifact Strong Arm upgrades — the engine skips the Ghost flee check outright and deals lethal damage on contact, killing even a Ghost standing in the dead center of an empty room! Even better, Strong Right Arm is NOT cleared when you leave a Zone: arming it on the final turn of Zone 2 carries a guaranteed instant-kill straight into Zone 3 or a Ghost-heavy Secret Room.',
      'Second, sleeping Ghosts cannot flee: bumping a sleeping Ghost kills it outright, and a Ghost attacking another Ghost also kills directly without pushing. While planning lethal Wand combinations in tight rooms, however, watch one crucial cast-order quirk: tile damage (Phase 2b) marks defeated Animals at 0 Health without deleting them until Phase 3 cleanup, whereas Teleport and New Shrimp execute in Phase 2c — BEFORE corpses vanish. That means a Wand with Attack followed by Teleport kills a Foe on the final tile yet FAILS to teleport onto its corpse, whereas Teleport Other followed by Teleport vacates the tile cleanly and lets you land.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact `step_move` Strong Right Arm Ghost bypass and Phase 2c `killed_mask` corpse gate.',
        code: `// In step_move (Wizard bumping adjacent awake Ghost):
if strong_right_arm_wand >= 0:
    shuffle(ai_dirs); ghost_fled = false   // skips flee -> instant lethal kill!
else:
    ghost_fled = try_ghost_flee(target, wizard.pos)

// In step_cast Phase 2c (BEFORE Phase 3 removes hp == 0 corpses):
Effect::Teleport | Effect::NewShrimp =>
    if non_wizard_at(end).is_some() || killed_mask.contains(end):
        return false                       // corpse killed this cast STILL blocks!`,
      },
      {
        type: 'table',
        caption: 'Exact Ghost instant-kill rules and Phase 2c corpse-blocking contrasts in v1.10.',
        headers: ['Setup / Interaction', 'Actual v1.10 Result', 'Why'],
        rows: [
          ['**Strong Right Arm + bump awake Ghost**', '**Instant kill (no flee)**', 'Bypasses `try_ghost_flee` completely; works in open rooms.'],
          ['**Strong Right Arm across Zone Exit**', '**Persists into next Zone**', 'Clears only on melee strike or new `Game` (after Zone 5 Victory).'],
          ['**Bump sleeping Ghost**', '**Instant kill (no flee)**', 'Sleeping Ghosts cannot flee from Wizard or Friend attacks.'],
          ['**Hostile Ghost vs. Friendly Ghost**', '**Instant kill (no flee)**', 'Ghost-on-Ghost melee always kills directly (2 `ai_dirs` shuffles).'],
          ['**`[Attack, Teleport]` on 1-HP end tile**', '**Kills Foe; Teleport FIZZLES**', '`hp == 0` corpse stays in `killed_mask` until Phase 3 cleanup.'],
          ['**`[Teleport Other, Teleport]` on end tile**', '**Moves Foe; Teleport LANDS**', 'Teleport Other relocates living Foe in Phase 2b with no corpse.'],
        ],
      },
    ],
    inPractice: [
      'Never let an armed `Strong Right Arm` go unused on a 1-Health `Shrimp` when a `Ghost`, `Frog`, or `Rooster` is reachable — or carry it straight through the `Exit` Door into the next Zone.',
      'Trigger `Strong Right Arm (17)` or an Artifact Strong Arm upgrade right before entering a `Secret Room` (which averages `2.5` Ghosts + `1` Frog + `1` Rooster) to open with a guaranteed zero-cost execution.',
      'Use `Sleep (22)` on open-room Ghosts whenever you have melee follow-up: a single bump deletes them without chasing.',
      'Never expect `[Attack, Teleport]` or `[Lizard Death, Teleport]` to land you on a dying Foe’s tile — only `[Teleport Other, Teleport]` or `[Time Warp, Teleport]` clears the end tile before Phase 2c.',
    ],
    traceIds: ['c5a_sra_melee_noncorner_ghost', 'c5b_sra_zone_exit_persist', 'c14d_wizard_melee_sleeping_ghost', 'c9', 'adv_eff_tpother_then_tp'],
  },
  {
    id: 'animais-vs-inimigos-safety',
    slug: 'animais-vs-inimigos-safety',
    phase: 'Combat & AI',
    title: 'Never Fire Generic Offensive Wands Through Your Own Friends or Scarecrow',
    rule: 'Assume every damaging or status Wand Effect hurts your Friends and Scarecrow unless it is one of the exact four strictly Foe-only Effects: Password, The Mirror’s off-beam strike, Additional, or Expensive Kill.',
    headlineStat: 'Only 4 Foe-only Effects',
    whyItWorks: [
      'In most strategy games, once you charm an ally or summon a decoy, your own attacks automatically skip over them. Cinco Paus follows the opposite rule — and Michael Brough’s original Portuguese tooltips tell the literal truth.',
      'Almost every offensive Effect in the game says “animais” (Animals), NOT “inimigos” (Foes). In engine terms, those Effects target every non-Wizard actor standing on the Beam or splash radius, regardless of whether that actor is a Foe, a Friend charmed by Mask or Frog Statue, or your own 5-Health Scarecrow.',
      'Only four Effects in the entire 50-Effect roster check the Foe alignment flag: Password (4), The Mirror (28)’s off-beam victim selection, Additional (29), and Expensive Kill (48). Every other damage, status, or splash Effect — including Attack, Fire, Debris, Explosion, Finish Off, Goliath, Sleep, Toxic, The Earthquake, and Haruspex Upgrade 6 — gladly hits your own Friends and Scarecrow.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exact verified alignment split across all offensive, status, and Artifact damage sources.',
        headers: ['Target Scope', 'Exact Effects / Upgrades', 'Safe Around Friends & Scarecrow?'],
        rows: [
          [
            '**Strictly Foe-Only (`inimigos`)**',
            '`Password (4)`, `The Mirror (28)` *(off-beam target)*, `Additional (29)`, `Expensive Kill (48)`',
            '**YES** — skips Friends & Scarecrow.',
          ],
          [
            '**All Non-Wizard Actors (`animais`)**',
            '`Attack (0)`, `Fire (1)`, `Debris (2)`, `Explosion (3)`, `Finish Off (10)`, `Goliath (11)`, `Odd and Even (12)`, `Exact Target (13)`, `Blood (14)`, `Sleep (22)`, `Toxic (26)`, `The Earthquake (49)`, `Haruspex +6`',
            '**NO** — damages or afflicts Friends AND Scarecrow!',
          ],
          [
            '**Species Deaths (`5, 7, 8, 9`)**',
            '`Shrimp Cocktail (5)`, `Lizard Death (7)`, `Frog Death (8)`, `Rooster Death (9)`',
            '**NO for charmed same-species Friends** (skips Scarecrow since `kind = 5`).',
          ],
          [
            '**Scarecrow Special Cases**',
            '`Mask (6)`, `Polymorph (23)`, `Duplicate (24)`, `Time Warp (27)`, `Mushrooms (6)` *(without +54)*',
            'Skips Scarecrow (note: `Mushrooms +54` heals Wizard, Friends, AND Scarecrow!).',
          ],
        ],
      },
      {
        type: 'callout',
        tone: 'warning',
        title: 'The Mirror (28) Asymmetric Trigger Trick',
        paragraphs: [
          '`The Mirror (28)` checks Foe alignment ONLY when picking its off-beam victim — the Beam trigger itself can be a charmed `Friend`! Firing a `The Mirror` Wand through your own charmed `Frog` or `Rooster` leaves your Friend completely unharmed while instantly sniping a hostile Frog or Rooster across the room.',
        ],
      },
    ],
    inPractice: [
      'Before casting `The Earthquake (49)` or `Haruspex +6` on `(2, 2)`, check whether your `Scarecrow` or a charmed `Friend` is at `1` Health — both hit every non-Wizard actor on the board.',
      'Watch out for `Fire (1)` and `Debris (2)` splash around a blocking `Scarecrow`: a `Scarecrow` holding a doorway will take splash damage from perpendicular `Fire` or wall-adjacent `Debris` fired right past it.',
      'Exploit `The Mirror (28)` through charmed `Friend`s as a safe remote sniper against hostile copies of that species.',
      'Remember that `Additional (29)` and `Expensive Kill (48)` are strictly Foe-only, making them completely safe to chain while your `Scarecrow` tanks on the frontline.',
    ],
    traceIds: ['b1_friendly_password', 'b1_friendly_mirror', 'b1_friendly_additional', 'b1_friendly_attack', 'd_art0_upg6_quake_center'],
  },
  {
    id: 'wave-bfs-ally-steering-and-phasewalls-melee',
    slug: 'wave-bfs-ally-steering-and-phasewalls-melee',
    phase: 'Combat & AI',
    title: 'Steer Animals via Ally-Block Costs (25 / 55 / +100) — and Exploit Open-Only Phase Walls Melee',
    rule: 'Use sleeping Foes (+55 cost) and awake Foes (+25 cost, +100 when adjacent) to detour pursuers into traps, and stand directly across an inner Wall from a Phase Walls Foe — it can phase through Walls to move, but can NEVER melee across a Wall.',
    headlineStat: '+25 awake · +55 sleep · +100 adj',
    whyItWorks: [
      'Every Animal species in Cinco Paus runs the exact same weighted breadth-first pathfinder. Understanding its three hidden step weights turns congested rooms from chaotic scrambles into deterministic puzzles you can steer like clockwork.',
      'Moving into an empty tile costs +1. Stepping through an awake ally’s tile costs +25 — which is already larger than the longest possible open detour on a 5×5 grid (24 tiles). Stepping through a sleeping ally costs +55 (more than twice an awake ally!), and if an ally stands directly adjacent to the moving Animal (distance 0), the engine tacks on an extra +100 penalty. That means a pursuing Animal will walk all the way around the entire dungeon to avoid a single ally, and when forced to choose between blocked hallways, it will happily push through two awake allies (+50) rather than one sleeping ally (+55)!',
      'Equally surprising is how the Streak trait Phase Walls (Trait 11) interacts with walls and melee. For movement, a Phase Walls Foe walks freely across inner Walls and Locks — and on equal-length routes, it carries a cumulative tie-break bonus after its first step that makes it actively prefer wall-phasing routes over open detours. Yet for melee attacks (and Pass-0 Wand suppression!), the engine STILL strictly requires an Open edge. Standing immediately behind an inner Wall or Lock from a Phase Walls Foe is 100% melee-safe for that turn: it cannot hit you across the Wall and must spend its turn phasing around to an open-adjacent tile.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exact unified weighted wave-BFS edge costs and `Phase Walls (11)` tie-break law.',
        headers: ['Tile / Edge Entered During BFS', 'Path Cost Added', 'Tactical Consequence'],
        rows: [
          ['**Empty tile**', '`+1`', 'Standard shortest path; `Phase Walls` adds `-1` tie-break key per Wall crossed at `d > 0`.'],
          ['**Awake ally (distance ≥ 1)**', '`+25`', 'Longer than any open detour on a 5×5 board (`≤ 24`), so Animals always detour around allies.'],
          ['**Sleeping ally (distance ≥ 1)**', '`+55`', 'Strictly worse than **two awake allies (`+50`)** — sleeping Foes act as temporary Walls!'],
          ['**Directly adjacent ally (`d = 0`)**', '`+100` extra (`125` / `155`)', 'Forces immediate movement away from adjacent blockers into any open alternative route.'],
          ['**Terminal melee edge into target**', '**Must be `WallKind::Open`**', 'Even `Phase Walls (11)` CANNOT melee across a `Wall` or `Lock`!'],
        ],
      },
      {
        type: 'board',
        caption:
          'Left: `W` at `(1, 1)` separated by a solid Wall from a `Phase Walls` Frog `F` at `(2, 1)` is completely melee-safe — `F` cannot hit through the Wall and must phase onto an open-adjacent tile first. Right: a sleeping Lizard (`L`) seals a narrow chokepoint with `+55` weight, forcing pursuers to detour around.',
        cells: [
          ['.', '.', '.', '.', '.'],
          ['.', 'W', 'F', '.', '.'],
          ['.', '.', '.', 'L', '.'],
          ['.', '.', '.', '.', 'S'],
          ['.', '.', '.', '.', '.'],
        ],
        legend: [
          'W — Wizard at `(1, 1)` safely tucked behind an inner Wall between `(1, 1)` and `(2, 1)`',
          'F — `Phase Walls` Frog at `(2, 1)`: must spend a turn phasing around because melee requires `WallKind::Open`',
          'L — Sleeping Lizard at `(3, 2)` imposing a `+55` BFS wall that steers Shrimp `S` around the opposite lane',
        ],
      },
      {
        type: 'code',
        caption: 'Exact open-edge melee gate inside `try_single_actor` (applies even when `phases == true`).',
        code: `// Adjacent melee check AND BFS terminal target acceptance:
if edge_wall(h_walls, v_walls, cur, dir) == WallKind::Open
    && target_at(state, friendly, next).is_some():
        // Only Open edges can attack — PhaseWalls only relaxes movement!`,
      },
    ],
    inPractice: [
      'Put a chokepoint Foe to `Sleep (22)` rather than killing it when several heavy Foes trail behind it: its `+55` pathing weight acts like a portable Wall that forces the entire pack onto the long detour (or onto your `Thorns`).',
      'Against `Phase Walls (11)` Foes, use inner Walls and purple Locks as one-turn melee shields — you can stand directly opposite a `Phase Walls` Frog or Rooster across a Wall without taking damage while setting up a Beam or escaping to the Exit.',
      'Remember the flip side of `Phase Walls` open-only melee: stepping across a Wall from a `Phase Walls` Foe does NOT suppress its Pass-0 `Streak` Wand — you must be open-adjacent to suppress Pass 0.',
      'When predicting which way a `Phase Walls` Foe will approach around a corner, expect it to choose the equal-length path that phases through Walls on steps 2+ (`d > 0`) rather than the open hallway.',
    ],
    traceIds: ['z4_ai_15', 'z4_ai_16', 'fac_14', 'g005_t058', '3AWAKE_VS_1SLEEP_17E', 'task-7296'],
  },
  {
    id: 'escape-cloak-active-foe-filter-and-ghost-acted-mask',
    slug: 'escape-cloak-active-foe-filter-and-ghost-acted-mask',
    phase: 'Combat & AI',
    title: 'Avoid the Escape Cloak Active-Foe Trap — and Exploit the One-Flee-Per-Turn Ghost Law',
    rule: 'Never expect Escape Cloak (7) to trigger off sleeping, entering, newly spawned, or Toxic-skipping Foes — it counts only active open-adjacent Foes — and use Friends to kill any Ghost that already moved, woke up, or fled once this turn.',
    headlineStat: 'Active Foes only · max 1 flee/turn',
    whyItWorks: [
      'Two of the nastiest late-game surprises in Cinco Paus happen because players assume a visual condition (“two Foes stand beside me” or “an awake Ghost always flees melee”) holds unconditionally. In v1.10, both rules follow crisp bitmask filters that you can read with 100% precision.',
      'First, Escape Cloak (Artifact 7) checks for 2 adjacent Foes (or 1 at 1 Health with Upgrade 56 Amulet) AFTER Hostile Pass-0 Streak Wands finish — and counts ONLY Foes that are awake, already on the board (not an entering reinforcement Frog), open-adjacent across a non-Wall edge, AND not skipped this turn. A newly summoned New Shrimp, a freshly duplicated Foe, a Foe whose Toxic counter just rolled 4 → 0 before Pass 0, a Foe you woke with melee, or a Foe that already fired a Pass-0 Wand is excluded from the count! If you walk beside a Frog and a fresh New Shrimp expecting Escape Cloak to save you, the cloak sees only 1 active Foe and stays completely silent while the Frog hits you.',
      'Second, Ghost fleeing obeys one unified acted-this-turn law: an awake Ghost flees non-Ghost melee ONLY if it has not yet completed an action this turn. Entering, moving, attacking, casting a Pass-0 Wand, taking a Toxic skip, waking from sleep, or fleeing once ALL mark that Ghost as having acted. Therefore, a Ghost can flee at most ONCE per turn, and any Foe Ghost that moves or wakes up during the Foe phase loses its evasion during the immediately following Friend phase — letting your charmed Frog, Lizard, or Shrimp execute it on contact!',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exact `Escape Cloak (7)` active-Foe filter (`escape_cloak_check` runs after Foe Pass 0, only when `Protect` is inactive).',
        headers: ['Adjacent Entity Beside Wizard', 'Counts Toward 2-Foe Trigger?', 'Reason in Engine'],
        rows: [
          ['**Awake ready Foe across `Open` edge**', '**YES**', 'Passes all checks; reflects 1 dmg in actor `order` (0 `ai_dirs` shuffles).'],
          ['**Fresh `New Shrimp` / `Duplicate` Foe**', '**NO**', 'In `skip_mask` on its spawn turn.'],
          ['**Poisoned Foe rolling `tc = 4 → 0`**', '**NO**', 'In `toxic_triggered_mask` (skips action & takes deferred Toxic dmg).'],
          ['**Foe that fired Pass-0 Streak Wand**', '**NO**', 'Added to `skip_turn` after firing its Streak Wand.'],
          ['**Sleeping Foe or entering Door Frog**', '**NO**', '`asleep == true` or `entering == true`.'],
          ['**Foe behind `Wall` / `Lock` (even `Phase Walls`)**', '**NO**', 'Check requires `WallKind::Open`.'],
          ['**Active Foe ALSO adjacent to `Scarecrow`**', 'Counts for trigger, **does NOT reflect**', 'Redirects its attack onto higher-priority `Scarecrow` instead!'],
        ],
      },
      {
        type: 'code',
        caption: 'Unified `acted_mask` Ghost flee rule and Symmetric Sleeping Wake Law (`ai.rs`).',
        code: `// Non-Ghost meleeing Ghost t:
can_flee = !t.asleep && !acted_mask.contains(t)
// Every action sets acted_mask: move, wake, Toxic 4->0, EatCorpses, Pass-0 Wand, flee!
// ONLY exception: Foe Ghost yielding to an awake non-Ghost Friend leaves acted_mask unset.

// Sleeping wake check (symmetric for Foes AND Friends, INCLUDING sleeping Ghosts!):
wakes_up = open_adjacent_to_any(opposing_actor where !other.asleep && other.kind != Ghost)`,
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'Awake Ghosts Are Quiet, Sleeping Ghosts Are NOT Deaf',
        paragraphs: [
          'The Symmetric Sleeping Wake Law has a memorable twist: an **awake** Ghost never wakes a sleeping opponent (`other.kind != Ghost`), so a sleeping Foe stays asleep beside a Friendly Ghost. Conversely, a **sleeping** Ghost IS woken by any open-adjacent awake non-Ghost opponent (`Wizard`, `Scarecrow`, or opposing `Animal`) — and waking consumes its turn (`acted_mask = 1`), leaving it completely unable to flee a Friend’s strike on that same turn!',
        ],
      },
    ],
    inPractice: [
      'Before relying on `Escape Cloak (7)` to reflect two adjacent Foes, audit both Foes: neither may be sleeping, entering, newly spawned, `tc = 4` poisoned, or already spent in Pass 0 — and watch out for hostile `WandDiscardArtifact` popping `Escape Cloak` in Pass 0 before it ever checks!',
      'Do not place a `Scarecrow` open-adjacent to a Foe you are trying to farm with `Escape Cloak +61` (*Golden*), because the Foe will attack the Scarecrow instead of triggering the cloak.',
      'Pair two charmed non-Ghost `Friend`s (or step to wake a sleeping Foe Ghost before your Friend acts): once a Ghost has moved, woken, or fled once on a turn, any subsequent non-Ghost Friend adjacent to it kills it outright without fleeing.',
    ],
    traceIds: ['stk_02', 'stk_07', 'g1_Turn9', 'fac_01', 'fac_02', 'fac_07', 'live_T33', 'S7', 'S8'],
  },

  // =========================================================================
  // PHASE 3: Economy & Zones (6)
  // =========================================================================
  {
    id: 'reserve-cap10-and-timewarp-overflow',
    slug: 'reserve-cap10-and-timewarp-overflow',
    phase: 'Economy & Zones',
    title: 'Guard the 10-Treasure Cap for Duplicate Chests — and Time Warp Overflow Across Zones',
    rule: 'Whenever you hold Duplicate (24) alongside a floor Chest, spend your 10-Treasure per-Zone budget duplicating the Chest before triggering random drops — and at 10/10, Time Warp (27) spare Roosters or Chests into the next Zone’s fresh cap.',
    headlineStat: '2.22×–2.50× · +50 pts/Zone ceiling',
    whyItWorks: [
      'Every Zone enforces a single hidden ceiling of 10 extra Treasures per room (resetting to 0 only when you exit to the next Zone or enter a Secret Room). Critically, this counter is shared across EVERY extra Treasure generator: Rooster death drops, Golden (39) kills, Duplicate (24) copies of floor Items, Lost Treasure (36), Hidden Treasure (37), The Pillar (38), and Artifact Treasure spawns.',
      'Once you realize those 10 slots are a shared scarce resource, scoring economics crystallize immediately. Spending one of your 10 cap slots on a random Treasure-deck drop (from a Rooster, Golden kill, or Lost Treasure) yields an average of 2.00 points in Stages 1–2 or 2.25 points in Stage 3. Spending that exact same cap slot to cast Duplicate (24) onto a floor Chest produces a deterministic +5.00 points — a 2.22× to 2.50× multiplier per cap slot with a single-Zone ceiling of +50 points.',
      'Just as important is what happens once the counter hits 10/10: killing a Rooster at cap 10 drops zero Treasures, and Golden neither drops nor reveals. Instead of throwing away a Rooster’s drop or leaving an unduplicated Chest behind, cast Time Warp (27) on it! Warped Roosters and warped Chests materialize on the next Zone’s fresh 0/10 counter — and even carry straight across Zone 5 Victory into Game k+1 Zone 1.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Expected Score per extra-Treasure cap slot (out of 10 per Zone) and cap-overflow recovery.',
        headers: ['Source Using 1 Cap Slot', 'Deterministic / Mean Value', 'Multiplier vs. Random Drop', 'Behavior at 10/10 Cap'],
        rows: [
          ['**`Duplicate (24)` on a `Chest`**', '**+5.00 pts**', '**2.22× – 2.50×**', 'Stops copying Items (0 pts).'],
          ['**Random `extra_deck` drop (Stage 3)**', '2.25 pts *(Gem = 2.00)*', '1.00×', 'Silent dud (0 pts; `Golden` stays hidden).'],
          ['**Random `extra_deck` drop (Stages 1–2)**', '2.00 pts', '1.00×', 'Silent dud (0 pts).'],
          ['**Kill `Rooster` at 10/10 Cap**', '**0.00 pts**', '0.00×', 'Drops NOTHING on death!'],
          ['**`Time Warp (27)` Rooster or Chest**', '**+2.25 to +5.00 pts**', 'Deferred to next `0/10` Zone', 'Carries into next Zone (or Game `k+1` Zone 1).'],
        ],
      },
      {
        type: 'code',
        caption: 'Shared `MAX_EXTRA_TREASURES = 10` gate checked by Rooster drops, `Golden`, `Duplicate`, and Treasure Effects.',
        code: `const MAX_EXTRA_TREASURES = 10   // resets to 0 on exit_zone() or enter_secret_door()

// Checked identically by Rooster death, Golden (39), Duplicate (24) on Items,
// Lost Treasure (36), Hidden Treasure (37), The Pillar (38), and Artifacts:
if extra_treasures_spawned < MAX_EXTRA_TREASURES and tile has no Item:
    spawn_item(); extra_treasures_spawned += 1`,
      },
    ],
    inPractice: [
      'Keep a quiet running tally of extra Treasures spawned in the current Zone whenever you own `Duplicate (24)`, `Golden (39)`, or `Mushrooms +53`.',
      'If a room holds both a floor `Chest` and a `Duplicate (24)` Wand (especially paired with `Energy` or `Recharge Lantern`), exhaust your `Chest` copies *before* firing `Lost Treasure`, `Hidden Treasure`, `The Pillar`, or `Golden` kills.',
      'Once you reach `10/10` in a Zone, never kill a surviving `Rooster` if `Time Warp (27)` is available — warp the Rooster into the next Zone so its death drop lands against a fresh `0/10` counter.',
      'Remember that `Duplicate (24)` uses the local post-`Reflection` Beam direction in `[+90° CW, -90° CCW]` order, so position a `Chest` with at least one open perpendicular tile free of other Items.',
    ],
    traceIds: ['c1_cap9_golden', 'c1_cap10_golden', 'c1_cap10_duplicate', 'c1_cap10_rooster_drop', 'c1_cap10_zone_exit_reset'],
  },
  {
    id: 'card-count-extra-deck',
    slug: 'card-count-extra-deck',
    phase: 'Economy & Zones',
    title: 'Card-Count the 5-Bag Treasure Deck to Guarantee +10-Point Chests',
    rule: 'Count every extra Treasure drop in cycles of 5: after four non-Chest drops in a bag, hold Long Hand +12 (Riches) or Duplicate (24) for the guaranteed 100% Chest on draw 5; after seeing two Chests in one bag, stop farming that bag.',
    headlineStat: '25% → 100% · 5× lower variance',
    whyItWorks: [
      'Extra Treasures from Roosters, Golden, Lost Treasure, Hidden Treasure, The Pillar, Secret Room locked Treasures, and Artifact spawns are NOT independent coin flips. Instead, Cinco Paus draws them from a shuffled 5-card bag that refills whenever it empties.',
      'Each refill chooses one uniformly random wildcard from {Gem, Potion, Book, Chest} and shuffles it together with one guaranteed copy of all four Treasure types: [X, Gem, Potion, Book, Chest]. Although every single draw has a marginal 25% chance of being a Chest, the 5-bag structure slashes 5-draw score variance by exactly 5× (80%) and creates massive conditional predictability inside every 5-card cycle.',
      'Specifically, every bag contains at least one Chest and at most two Chests. If the first four drops from a fresh bag are non-Chests, the fifth drop is mathematically 100.00% guaranteed to be a Chest — letting you line up Long Hand +12 (Riches) for an instant +10 Score or set up Duplicate (24) right on top of it. Conversely, if two Chests drop early in a bag, the remaining cards have a strictly 0.00% chance of being a Chest.',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          'v_3(\\text{Gem}) = 1 + \\frac{5}{5} = 2.00\\text{ pts}, \\quad \\mu_3 = 2.25\\text{ pts}, \\quad \\text{Var}(S_5^{(3)}) = \\frac{43}{16} = 2.6875 \\;\\Big(\\text{vs. } 13.4375\\text{ i.i.d.}\\Big)',
        caption:
          'In Stages 1–2 ($v = 1,1,1,5$), bag mean is $2.00$ pts and $\\text{Var}(S_5) = 3.00$ (vs. $15.00$ i.i.d., intra-bag correlation $\\rho = -0.20$).',
      },
      {
        type: 'table',
        caption: 'Exact Bayesian Chest card-counting table inside one 5-card `extra_deck` bag.',
        headers: ['Draws Seen (m)', 'Chests Seen (k)', 'P(Next = Chest)', 'E[Next] (Stg 1–2)', 'E[Next] (Stg 3)', 'Actionable Signal'],
        rows: [
          ['0', '0', '**25.00%**', '2.000 pts', '2.250 pts', 'Fresh 5-bag baseline.'],
          ['1', '0', '**30.00%**', '2.200 pts', '2.433 pts', 'Slightly Chest-rich.'],
          ['1', '1', '**10.00%**', '1.400 pts', '1.700 pts', 'Chest-depleted.'],
          ['2', '0', '**38.10%**', '2.524 pts', '2.730 pts', 'Elevated Chest equity.'],
          ['2', '2', '**0.00%**', '1.000 pts', '1.333 pts', '**Zero Chests remain in this 5-bag!**'],
          ['3', '0', '**53.85%**', '3.154 pts', '3.308 pts', 'Over half chance of Chest.'],
          ['4', '0', '**100.00%**', '**5.000 pts**', '**5.000 pts**', '**Guaranteed Chest next — feed Long Hand +12 (+10) or Duplicate!**'],
          ['4', '1', '**14.29%**', '1.571 pts', '1.857 pts', '1/7 chance of wildcard 2nd Chest.'],
        ],
      },
    ],
    inPractice: [
      'Remember that main-Zone locked Treasures draw from a separate per-Game `zone_deck` (`[Gem, Potion, Book, Book, Chest]`), so count ONLY extra drops (Roosters, Golden, Treasure Wands, Artifacts, and the Secret Room’s locked Treasure) in your 5-bag count.',
      'Whenever you observe `3` or `4` non-Chests in the current bag (`53.85%` → `100.00%`), trigger your next drop in a safe open lane where `Duplicate (24)` or `Long Hand +12` can immediately cash in on the Chest.',
      'After seeing `2` Chests inside a single 5-bag, stop paying Gems or taking Health risks to farm extra drops until that bag finishes cycling.',
      'Note that `Mushrooms +53` and `+55` pop multiple cards from the 5-bag at once — on a fresh or Chest-rich bag, `Mushrooms +53` guarantees at least one Chest inside its five drops.',
    ],
    traceIds: ['oracle_043b', 'c3c_5gem_5maxed_opt2', 'b2_secret_enter_chest'],
  },
  {
    id: 'zone4-key-sequencing',
    slug: 'zone4-key-sequencing',
    phase: 'Economy & Zones',
    title: 'In Zone 4, Cast Hidden Treasure Before the Key and The Pillar After',
    rule: 'Sequence Zone 4 around its purple Lock collapse: fire Hidden Treasure (37) BEFORE picking up the Key while 3-wall niches peak, and fire The Pillar (38) AFTER picking up the Key once vanishing Locks isolate neighboring Walls.',
    headlineStat: '3.98 Locks · -48.8% niches',
    whyItWorks: [
      'Zone 3 and Zone 4 both begin from the densest inner-wall density in the game (37.5% horizontal and 37.5% vertical walls), then run a shortcut pass inspecting every inner Wall whose two sides require a detour of 5 or more walking steps. Zone 3 deletes half of those detour Walls outright, creating open shortcuts and isolated single Walls.',
      'Zone 4 does something completely different: instead of deleting those detour Walls, it converts them into purple Locks (repeating until at least one shortcut Lock exists). As a result, Zone 4 averages an astonishing 3.98 purple Locks per room — nearly triple any other Zone.',
      'The instant you pick up Zone 4’s Key (or auto-unlock the room), all ~4 purple Locks evaporate simultaneously, transforming the geometry in a single turn. Three-wall alcoves collapse by -48.8% (from 5.10 niches per room down to 2.61), erasing half of your Hidden Treasure targets overnight — while Walls that used to touch a Lock suddenly lose their adjacent Lock and become isolated single Walls for The Pillar! That same Lock collapse also turns Zone 4 into the shortest optimal loot tour in the entire game (15.95 actions, +8.05 Frog margin).',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Zone 4 Lock-Collapse topology shift across 10,000 generated Zone 4 rooms (compared with Zone 3).',
        headers: ['Topological Metric', 'Zone 4 (Before Key)', 'Zone 4 (After Key)', 'Zone 3 Comparison'],
        rows: [
          ['**Mean Purple Locks**', '**3.98 Locks**', '0.00 Locks', '1.30 Locks'],
          ['**Mean 3-Wall Niches (`Hidden Treasure`)**', '**5.10** *(99.89% ≥ 1)*', '**2.61** (*-48.8%*)', 'Lower (open shortcuts)'],
          ['**Isolated Inner Walls (`The Pillar`)**', '**49.12%** *(0.67 mean — trough)*', 'Rises sharply on unlock', '**86.07%** *(1.75 mean — peak!)*'],
          ['**Optimal Full Loot Tour `T*`**', '—', '**15.95 actions (+8.05 margin)**', '17.36 actions (+6.64 margin)'],
        ],
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'Why Zone 4 Is Secretly the Easiest Room to Loot — If You Order It Right',
        paragraphs: [
          'Players often dread Zone 4 because it looks cramped on Turn 1. In reality, those 3.98 purple Locks are a gift: they double as free `Hidden Treasure (37)` walls on Turn 1, then collapse into a wide-open highway the second you unlock the room (`2.50%` over 24 steps — safer than Zones 2, 3, and 5!).',
          'Just remember that `Hidden Treasure (37)` counts purple `Lock`s as blocking edges (`WallKind != Open`), whereas `The Pillar (38)` requires a solid inner `Wall` with NO perpendicular Walls or Locks attached to either endpoint.',
        ],
      },
    ],
    inPractice: [
      'When entering Zone 4 with `Hidden Treasure (37)` (or `Haruspex +1`), deliberately avoid touching the `Key` until you have harvested the 3-wall niches created by the ~4 purple Locks.',
      'When entering Zone 4 with `The Pillar (38)` (or `Permutation Sphere +29`), unlock the Zone *first* so vanishing Locks isolate adjacent inner Walls before you cast.',
      'Exploit Zone 3 as your premier `The Pillar` harvesting room (`86.07%` of Zone 3 rooms contain at least one isolated Wall, averaging `1.75`).',
    ],
    traceIds: ['levelgen', 'eff_o49_37_hidden_treasure', 'eff_o49_38_the_pillar'],
  },
  {
    id: 'zone2-secret-clock',
    slug: 'zone2-secret-clock',
    phase: 'Economy & Zones',
    title: 'Commit Immediately to Direct Loot Tours in Zone 2 and the Secret Room',
    rule: 'Never wander speculatively in Zone 2 or the Secret Room — trace Wizard → Key → Treasure → Exit on Turn 1 and budget explicitly for the 24-action reinforcement Frog.',
    headlineStat: '9.60% & 14.03% > 24 steps',
    whyItWorks: [
      'Every Zone gives you 24 player Actions before the first reinforcement Frog steps out of the Entrance Door (followed by faster Frogs every 20, 15, 10, and 5 Actions). Most players assume the late Zones (Zones 4 and 5) have the tightest movement clocks. Across 60,000 simulated rooms, the exact opposite is true.',
      'Zone 2 is built with a sharp vertical wall skew (37.5% vertical walls versus only 12.5% horizontal walls, averaging 7.05 vertical walls per room) and NO shortcut pass. That creates long serpentine vertical corridors where the Key and locked Treasure sit on opposite ends of switchbacks: 9.60% of Zone 2 rooms exceed 24 Actions on pure walking alone (43.2% exceed 18 steps), before you even fight a single Animal!',
      'The Secret Room is even tighter. Its horizontal maze (37.5% H, 25.0% V, averaging 10.52 walls) produces a 19.56-action mean walking tour with 14.03% exceeding 24 pure steps — AND its clock starts at 25 then immediately ticks 25 → 24 when the Secret Room modal closes, while 2.5 fleeing Ghosts, a Frog, and a Rooster compete for every hallway.',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          'T^* = d_{\\text{open}}(\\text{Wizard}, \\text{Key}) + d_{\\text{unlocked}}(\\text{Key}, \\text{Treasure}) + d_{\\text{unlocked}}(\\text{Treasure}, \\text{Exit}) + 1',
        caption:
          'Optimal pure-walking loot tour $T^*$ compared against the 24-Action reinforcement Frog clock (margin $= 24 - T^*$).',
      },
      {
        type: 'table',
        caption: 'Procedural Room Atlas across 60,000 generated Zones (`10,000` each for Zones 1–5 and Secret Room).',
        headers: ['Room', 'Wall Thresholds (H, V)', 'Mean Walls / Locks', 'Mean Tour `T*`', 'Margin vs. 24', '`% > 24` Pure Steps'],
        rows: [
          ['**Zone 1**', '(0.125, 0.125)', '4.85 W · 1.83 L', '16.16', '+7.84', '0.87%'],
          ['**Zone 2**', '**(0.125, 0.375) V-Maze**', '**9.24 W (7.05 V!) · 1.47 L**', '**18.40**', '**+5.60**', '**9.60%**'],
          ['**Zone 3**', '(0.375, 0.375) + Open', '9.78 W · 1.30 L', '17.36', '+6.64', '4.27%'],
          ['**Zone 4**', '(0.375, 0.375) + Lock', '8.72 W · 3.98 L', '**15.95**', '**+8.05**', '2.50%'],
          ['**Zone 5**', '(0.250, 0.250)', '9.01 W · 1.47 L', '18.25', '+5.75', '7.63%'],
          ['**Secret Room**', '**(0.375, 0.250) H-Maze**', '**10.52 W · 1.36 L**', '**19.56**', '**+4.44**', '**14.03%**'],
        ],
      },
    ],
    inPractice: [
      'On Turn 1 of **Zone 2** and every **Secret Room**, immediately trace `Wizard → Key → Treasure → Exit` before spending a single step on side scouting.',
      'Save `Demolition (31)`, `Teleport (20)`, `Collection (35)`, `The Exit (32)`, `Instant (44)`, and `Long Hand (1)` specifically to chop switchbacks off Zone 2 and Secret Room tours.',
      'If a Zone 2 or Secret Room tour clearly exceeds 18+ pure walking steps, treat the first reinforcement `Frog` as inevitable and avoid parking on the Entrance tile at `action_counter == 1` (and note: if an entering Frog is already queued at Entrance, the next reinforcement spawns at the Exit tile!).',
    ],
    traceIds: ['levelgen', 'b2_secret_enter_chest', 'd_art5_ai_reinforce_blocked_2'],
  },
  {
    id: 'unlock-without-key-hoarding',
    slug: 'unlock-without-key-hoarding',
    phase: 'Economy & Zones',
    title: 'Pocket Floor Keys by Auto-Unlocking Rooms Without Touching the Key',
    rule: 'Whenever you can grab, warp, or breach a locked Treasure without stepping on the Zone’s Key, do that FIRST — auto-unlock pops every purple Lock automatically and turns the untouched floor Key into a banked Secret Room Key.',
    headlineStat: '0 → 5 banked Keys',
    whyItWorks: [
      'Every main Zone spawns one floor Key, yet players who casually walk over it first almost never accumulate Keys toward the 5-Key Secret Door. That is because a floor Key performs an exclusive if/else check: if the Zone’s locked Treasure is still sealed, picking up the Key unlocks the room and banks ZERO Keys. Only when the Zone is ALREADY unlocked does walking over a Key increment your persistent Secret Door counter (capped at 5 Keys, while still awarding +1 Score even at 5/5).',
      'What makes Key banking wildly consistent in expert play is the engine’s auto-unlock rule. After every Move, Cast, or Artifact action, the game checks TWO conditions: either the locked Treasure item has vanished from its tile, OR the locked Treasure tile has become reachable from the Wizard over purely Open edges without crossing any Lock.',
      'The instant either condition is true, every purple Lock in the Zone vanishes automatically! That means blasting a single adjacent Lock with Demolition, snatching the Treasure remotely with Collection or Long Hand, banishing the Treasure with Time Warp, swapping inside with Permutation Sphere, or casting an Open Artifact upgrade unlocks the room *before* you touch the floor Key — letting you scoop up the untouched Key straight into your 5-Key Secret Room bank.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact `auto_unlock_if_treasure_gone` and `Key` collection logic (`step.rs`).',
        code: `function auto_unlock_if_treasure_gone():
    if locked_treasure is Some(tpos):
        if item_at(tpos).is_none() || reachable_over_open_edges(wizard.pos, tpos):
            unlock_all_locks()     // sets locked_treasure = None!

function collect_key():
    score += 1
    if locked_treasure.is_some():
        unlock_all_locks()         // consumed unlocking room -> keys unchanged
    else if keys < 5:
        keys += 1                  // banked toward 5-Key Secret Door!`,
      },
      {
        type: 'table',
        caption: 'Every clean tool for auto-unlocking a Zone before touching the floor Key.',
        headers: ['Tool / Mechanic', 'How It Triggers Auto-Unlock', 'Extra Key Banking Bonus'],
        rows: [
          ['**`Demolition (31)`**', 'Destroys a Lock/Wall bordering the Treasure so it becomes open-reachable.', 'Works through `Penetration` and `Reflection` too!'],
          ['**`Collection (35)` / `Long Hand (1)`**', 'Collects the locked Treasure remotely (`item_at(tpos) == None`).', 'Saves walking distance *and* banks the floor Key.'],
          ['**`Time Warp (27)` / `Teleport Other (21)`**', 'Removes or teleports the locked Treasure off its sealed tile.', 'Even a hostile `WandCollection` destroying it unlocks!'],
          ['**`Teleport (20)` / `Permutation Sphere (3)`**', 'Lands Wizard inside the locked cell (open-reachable at distance 0).', 'Also frees you out immediately once Locks drop!'],
          ['**`Open` Upgrades (`+5 / +22 / +75`)**', 'Explicitly unlocks all Locks on `Haruspex`, `Recharge Lantern`, or `Trash Rod`.', 'Floor Key immediately becomes `+1` banked Key.'],
          ['**`Long Hand +13` (*The Key*)**', 'Unlocks all Locks AND directly adds `+1` banked Key in one action.', 'Plus the untouched floor Key gives a *second* `+1` Key!'],
        ],
      },
    ],
    inPractice: [
      'Before picking up a Zone’s floor `Key`, check your Wands and front Artifact for `Demolition`, `Collection`, `Time Warp`, `Teleport Other`, `Teleport`, `Long Hand`, `Permutation Sphere`, or an `Open` upgrade.',
      'Whenever any bypass tool is available (and safe on the clock), breach or grab the locked Treasure *first*, then walk over the floor Key to bank `+1` toward your next Secret Room.',
      'Also watch for `Duplicate (24)` on a `Key` (or `Polymorph (23)` rolling `Key = 0` on a floor Item): the first Key unlocks the Zone and every duplicated Key banks straight toward `5/5`!',
      'Even when already sitting at `5/5` banked Keys, picking up an unlocked floor Key still awards `+1` Score, and remember `SecretDoor` consumes `5` Keys on entry.',
    ],
    traceIds: ['tb3_01_pickup_key_unlocks', 'c2_key_cap_at_5', 'd_art1_upg12_13_14_chest_locked', 'd_art1_upg13_keys0'],
  },
  {
    id: 'zone3-and-late-secret-skip',
    slug: 'zone3-and-late-secret-skip',
    phase: 'Economy & Zones',
    title: 'Skip Zone 3 When Wounded — and Skip Secret Rooms in Games 40–50 Once Maxed',
    rule: 'If you arrive in Zone 3 wounded or Wand-starved, sprint straight for the Exit (5.26 mean steps vs. 17.36 full tour); and in Games 40–50 once all 5 Artifacts are maxed (20/20), skip risky Secret Rooms to protect your Streak.',
    headlineStat: '5.26 vs. 17.36 steps · 0 Roosters',
    whyItWorks: [
      'A classic mistake of strong-but-greedy players is trying to full-clear every single Zone regardless of Health or board geometry. In Cinco Paus, Zones are NOT created equal in risk-to-reward ratio — and Zone 3 is the single worst return-on-Health room in the five-Zone sequence.',
      'Look at Zone 3’s exact profile: it packs dense (0.375, 0.375) walls with 9.00 mean Foe Health dominated by slippery Ghosts (1.5) and tanky Frogs (1.5), while spawning literally 0.00 Roosters. A full Key-to-Treasure tour averages 17.36 pure walking steps, whereas rushing straight from Entrance to Exit averages just 5.26 steps! Skipping a bad Zone 3 costs you one locked Treasure (~2 pts) while immediately delivering you to Zone 4 — which has the shortest loot tour in the game (15.95 steps), introduces your first Roosters, and recharges all five active Wands on entry.',
      'A parallel risk-reward inversion hits late in a 50-Game Streak. Early in a Streak (Games 1–35), Secret Rooms are priceless because they accelerate Artifact acquisition and upgrades via the free Secret Room modal. Once all 5 Artifacts are fully maxed (20/20 upgrades) in Games 40–50, however, the Secret Room modal only offers a Treasure Choice (+5 Score Chest or 2 Potions/Books), while asking you to survive the tightest clock in the game (19.56 mean tour, 14.03% > 24 steps) against 2.5 Ghosts, a Frog, and a Rooster carrying 8 to 10 active Streak upgrades!',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Risk-vs-reward comparison of Zone 3 and late-Streak Secret Rooms versus Zone 4 recovery.',
        headers: ['Room Context', 'Direct Exit Rush', 'Full Loot Tour', 'Foe Composition (Mean HP)', 'Rooster Drops', 'Expert Decision'],
        rows: [
          ['**Zone 3 (Wounded / Low Wands)**', '**5.26 steps**', '17.36 steps', 'Ghosts (1.5) + Frogs (1.5) (`9.0 HP`)', '**0.00**', '**Rush Exit -> recharge into Zone 4**'],
          ['**Zone 4 (Immediate Next Room)**', '—', '**15.95 steps**', 'Collapsing Locks (`10.0 HP`)', '**0.50**', '**Full loot + Pillar/Hidden sequencing**'],
          ['**Secret Room (Games 1–35)**', 'Must exit room', '19.56 (`14.03% > 24`)', '2.5 Ghosts + Frog + Rooster (`10.5 HP`)', '1.00 + Upgrade Modal', '**Enter when healthy to accelerate Artifacts**'],
          ['**Secret Room (Games 40–50, 20/20 Maxed)**', 'Must exit room', '19.56 (`14.03% > 24`)', '2.5 Ghosts + Frog + Rooster + **8–10 Upgrades**', '1.00 + +5 Score only', '**Skip unless HP & Wands are dominant**'],
        ],
      },
    ],
    inPractice: [
      'When you exit Zone 2 with `< 3` Health or weak combat Wands, evaluate Zone 3 on Turn 1: if the Key and Treasure require a long loop past Ghosts and Frogs, take the ~5-step Exit sprint and let the Zone-4 recharge reset your momentum.',
      'Even when skipping Zone 3, grab any free `Potion`, `Gem`, or `Chest` sitting directly along your Exit line — and still look for `The Pillar (38)` since Zone 3 peaks at `86.07%` isolated Walls.',
      'In Games 40–50 after maxing all 20 Artifact upgrades, enter a Secret Room *only* when you hold comfortable Health (`4–5` HP), clean Ghost counters (`Strong Right Arm` / `Sleep` / strong Wands), and no lethal `Ghost` Streak upgrades like `WandSleep` or `WandDiscardArtifact`.',
    ],
    traceIds: ['levelgen', 'b2_secret_enter_chest'],
  },

  // =========================================================================
  // PHASE 4: Artifacts & Queue (6)
  // =========================================================================
  {
    id: 'mushrooms-treasure-engines',
    slug: 'mushrooms-treasure-engines',
    phase: 'Artifacts & Queue',
    title: 'Exploit Mushrooms’ Two Treasure Engines: +53 Cap Overshoot (9 → 14) and +54/+55 Wizard-Bridge',
    rule: 'Farm a Zone up to 7–9/10 extra Treasures before triggering Mushrooms +53 (Treasure of Five) to break past the 10-cap up to 14/10 — and stand adjacent to a solo Animal with Mushrooms +54/+55 to simultaneously heal the Wizard and drop 2 Treasures.',
    headlineStat: '9 → 14 cap · +11.25 EV',
    whyItWorks: [
      'Mushrooms (Artifact 6) is quietly the highest-ceiling scoring engine in Cinco Paus v1.10, and both of its Treasure upgrades hide subtle engine behaviors that multiply their value far beyond what the tooltips suggest.',
      'First, Upgrade 53 (Treasure of Five) triggers whenever your mushroom flood-fill hits 5 or more Animals. Instead of checking the 10-Treasure per-Zone cap before every single spawn, the engine checks whether the room is still below 10 ONCE up front, and then spawns all five Treasures across the first five item-free hit tiles! If you patiently farm a Zone up to 9 out of 10 extra Treasures first (using Roosters, Golden, or Duplicate) and THEN fire Mushrooms +53 on a 5-Animal pack, your counter jumps straight from 9 to 14 — generating +11.25 expected Stage-3 points in a single Action and shattering the supposed 10-Treasure ceiling.',
      'Second, v1.10 buffed Upgrade 55 (Treasure of One) so that hitting exactly 1 Animal spawns TWO Treasures instead of one (+4.50 Stage-3 EV). Better yet, when combined with Upgrade 54 (Heal), the flood-fill bridges through the Wizard and heals you +1 Health (also curing Wizard Toxic even at 5/5 Health!) WITHOUT adding you to the hit-Animal count! Standing next to a single isolated Foe therefore keeps the count at exactly 1, paying out a full Wizard heal AND two Treasures at once. (Bonus timing detail: Upgrade 55 spawns its two Treasures BEFORE damage resolves — so avoid finishing off a 1-Health Rooster with +55, because the first Treasure drops under the Rooster and blocks the Rooster’s own death drop!)',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact `Mushrooms (6)` v1.10 flood-fill counting, `+55` pre-damage spawn, and `+53` cap-overshoot logic (`artifact.rs`).',
        code: `// Flood-fill counting:
// - Animals (Foes & Friends): increment hit_len
// - With +54 (Heal): bridges through & heals Wizard (+1 HP, cures Toxic) and Scarecrow
//   WITHOUT incrementing hit_len! (Without +54, Scarecrow is 100% excluded.)

if has_upgrade(55) && hit_len == 1:
    spawn_n_treasures_near(pos, 2)       // spawns 2 Treasures BEFORE damage/deaths!

// ... apply heal to Friends (with +54) or 1 dmg (+50 Toxic / +51 Sleep) to Foes ...

if has_upgrade(53) && hit_len >= 5:
    shuffle(reversed_bfs_hit_tiles)      // consumes hit_len draws even if capped
    if extra_treasures_spawned < 10:     // checked ONCE -> can jump 7->12 up to 9->14!
        spawn_up_to_5_treasures_on_free_hit_tiles()`,
      },
      {
        type: 'board',
        caption:
          'Wizard-bridge `+54 + 55` combo: standing at `(2, 2)` adjacent to one isolated Frog `F` at `(3, 2)` heals `W` (`+1` HP + cures Wizard Toxic) while keeping `hit_len == 1` so `+55` drops two Treasures (`★`) on nearest free non-Wizard tiles.',
        cells: [
          ['.', '.', '.', '.', '.'],
          ['.', '.', '.', '★', '.'],
          ['.', '.', 'W', 'F', '.'],
          ['.', '.', '.', '★', '.'],
          ['.', '.', '.', '.', '.'],
        ],
        legend: [
          'W — Wizard bridged & healed by `+54` without counting toward `hit_len`',
          'F — Single Animal (`hit_len == 1`) taking 1 damage and triggering `+55`',
          '★ — Two Treasures spawned by v1.10 `+55` (excluding the Wizard’s own tile)',
        ],
      },
      {
        type: 'table',
        caption: 'Expected Stage-3 Score yield across Mushrooms setups (at 2.25 pts per extra-deck Treasure).',
        headers: ['Mushrooms Setup', 'Condition', 'Treasures Spawned', 'Stage-3 Expected Value'],
        rows: [
          ['**`+53` (*Treasure of Five*) at `9/10` cap**', '`hit_len ≥ 5`, 5 item-free hit tiles', '**5 (`9 → 14` overshoot!)**', '**+11.25 pts** (+1 dmg to pack)'],
          ['**`+54` + `+55` through Wizard**', 'Wizard adj. to 1 isolated Animal', '**2 Treasures + Wizard Heal**', '**+4.50 pts** + 1 HP / Toxic cure'],
          ['**`+55` on a 2+ HP Rooster (not 1 HP!)**', '1 Animal (`hp ≥ 2`)', '**2 now + 1 on later kill = 3**', '**+6.75 pts** total'],
          ['**`+48` (*Conductivity*) + `+49` (*Exp. Connect*)**', 'Bridges across Walls & 1-Gem empty tile', 'Enables 5-pack `+53` across rooms', 'Costs `1` Gem (`1.00` pt) for `+11.25`'],
        ],
      },
    ],
    inPractice: [
      'Never trigger `Mushrooms +53` at `0/10` extra Treasures if you already have `Rooster`s, `Golden`, or `Duplicate` in the Zone — build the counter to `7–9/10` first, then overshoot to `12–14/10`!',
      'With `Mushrooms +54 + 55`, deliberately step adjacent to an isolated Animal before firing so you bank a free Wizard heal (and Toxic purge) alongside both `+55` Treasures — and remember charmed `Friend`s DO count in `hit_len`, whereas `Wizard` and `Scarecrow` do not.',
      'Avoid firing `Mushrooms +55` onto a `1`-Health `Rooster` standing on an empty tile unless you cannot kill it safely otherwise, because `+55` drops its first Treasure onto the Rooster’s tile before death and overwrites the Rooster’s drop.',
      'Remember that `Mushrooms +49` (*Expensive Connect*) targets an empty tile (not Wizard or Scarecrow) only when you hold `≥ 1` Gem and `≥ 2` Animals sit directly adjacent to that tile.',
    ],
    traceIds: ['d_art6_upg53_five_cap7', 'd_art6_upg54_55_wiz_count', 'art6_mushrooms_upg_55_two_treasures', 'art_14', 'art_15'],
  },
  {
    id: 'trashrod-77-deterministic',
    slug: 'trashrod-77-deterministic',
    phase: 'Artifacts & Queue',
    title: 'Engineer a 2-Card Discard Pool Before Firing Trash Rod +77',
    rule: 'Before activating Trash Rod +77 (Expensive Recycle) with at least 1 Gem, deliberately spend ONLY your two highest-value Artifacts so its random second recycle becomes 100% deterministic.',
    headlineStat: '100% deterministic · +3.50 to +10.25 pts/Gem',
    whyItWorks: [
      'Trash Rod (Artifact 9) is already powerful at base level because it brings your best spent Artifact back to the front of your queue (and restores Personal Wand all the way back to full Charges!). Upgrade 77 (Expensive Recycle) turns Trash Rod into the single highest return-on-Gem multiplier in the entire game.',
      'When you fire Trash Rod +77 while holding at least 1 Gem, it consumes Trash Rod, places your chosen discarded Artifact into the front slot of your queue, and — provided at least one OTHER discarded Artifact exists — spends 1 Gem to randomly restore a second discarded Artifact right behind it in slot 2.',
      'Most players trigger Trash Rod +77 late in a Game after 3 or 4 Artifacts are already sitting in the discard pile, leaving the bonus card up to luck. By disciplining your play order so that ONLY your two strongest Artifacts (for instance, Mushrooms +53/+55 and Long Hand +12, or Mushrooms and Personal Wand) have been spent when Trash Rod reaches the front, the random pool shrinks to size 1 — guaranteeing 100% deterministic double-recycling worth +3.50 to +10.25 net points for a single 1-point Gem.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact `Trash Rod +77` discard-pool filter and dual-slot placement (`artifact.rs`).',
        code: `// Trash Rod consumes itself and restores chosen discarded \`target_slot\` to active[0].
if has_upgrade(77) && gems > 0:
    others = [s for s in 0..owned_count if s != target_slot && s not in active]
    if others.len() > 0:
        gems -= 1
        extra = others[rng.next_index(others.len())]   // len == 1 => 100% deterministic!
        insert_at(active, 1, extra)                    // active[0] = target, active[1] = extra
        // If either restored slot is PersonalWand, refills wands[5].charges to full max!`,
      },
      {
        type: 'table',
        caption: 'Stage-3 Gem shadow-price economics (`1 Gem = 1.00 pt` of amortized Stage-3 Chest equity).',
        headers: ['Second Recycled Artifact (`active[1]`)', 'Gross Expected Yield', 'Gem Cost', 'Net Profit per Gem'],
        rows: [
          ['**`Mushrooms +53` (5+ Animals)**', '+11.25 pts', '-1.00 pt', '**+10.25 pts / Gem**'],
          ['**`Long Hand +12` (on a `Chest`)**', '+5.00 extra pts *(+10 total)*', '-1.00 pt', '**+4.00 pts / Gem**'],
          ['**`Mushrooms +55` (1 Animal)**', '+4.50 pts', '-1.00 pt', '**+3.50 pts / Gem**'],
          ['**`Personal Wand` (`4–6` Charges)**', 'Full 2–6 Charge wand refill', '-1.00 pt', '**Massive combat & score tempo**'],
          ['**Low-impact utility (e.g. spent `Haruspex`)**', '~0.00–1.00 pts', '-1.00 pt', 'Dilutes pool if discarded early!'],
        ],
      },
    ],
    inPractice: [
      'Hold minor or defensive Artifacts unspent (or reorder around them with `Trocar` / `Embaralhar`) until you have fired your two marquee scoring Artifacts and reached `Trash Rod +77`.',
      'Always choose your *immediate* tactical need as `target_slot` (`active[0]`), knowing the sole other discarded card automatically lands at `active[1]` ready for the very next play.',
      'Remember that restoring `Personal Wand (8)` via `Trash Rod` (either as `active[0]` or as `+77`’s bonus `active[1]`) refills `Personal Wand` all the way back to its full max Charges (`2 + count(68..=71)`, up to `6`!).',
      'Check your Gem count before clicking: if you are at `0` Gems when activating `Trash Rod +77`, you only get the single base recycle — grab a floor Gem first whenever possible.',
    ],
    traceIds: ['d_art9_upg77_recycle_gem2', 'd_art9_base_trash_restore'],
  },
  {
    id: 'longhand-upgrade-triad',
    slug: 'longhand-upgrade-triad',
    phase: 'Artifacts & Queue',
    title: 'Exploit Long Hand’s Exact +8, +9, and +10 v1.10 Mechanics',
    rule: 'Use Long Hand +8 on Roosters standing directly on floor Items to collect BOTH items at once, fire +9 (Drunkenness) freely for a Wizard-only full heal to 5/5 Health, and spend +10 (Deep Study) on any Book to reveal an entire 5-slot Wand.',
    headlineStat: '2 items · 5/5 Wizard heal · 5-slot Book',
    whyItWorks: [
      'Long Hand (Artifact 1) has some of the briefest — and most widely misread — Portuguese upgrade descriptions in Cinco Paus. Knowing what Upgrades 8, 9, and 10 actually execute in the v1.10 engine turns Long Hand from a simple remote pickup into a Swiss Army knife.',
      'Start with Upgrade 9 (Embriaguez / Drunkenness), whose Portuguese text reads “Poção cura todos” (“Potion heals all”). Players routinely avoid taking it out of fear that it will heal every injured Frog and Rooster on the board! In reality, “all” means all of the Wizard’s missing Health: Long Hand +9 full-heals ONLY the Wizard straight to 5/5 Health (also curing Wizard Toxic), and heals literally zero Animals or Scarecrows.',
      'Next, Upgrade 8 (Morte de Galo / Rooster Death) does something wonderfully generous when a Rooster happens to be standing on top of an existing floor Item (like a Gem, Potion, or Chest): Long Hand lifts the pre-existing Item off the tile BEFORE killing the Rooster so the Rooster’s death drop still has an empty tile to land on — and then collects BOTH items in the same Action! Pair that with Upgrade 12 (Riches, doubling Score on every collected Item) and one click on a Rooster standing on a Chest pays +10 Score plus a doubled Treasure drop. Finally, Upgrade 10 (Estudo Profundo / Deep Study) replaces a Book’s ordinary 1-slot reveal with a single-draw reveal of ALL FIVE slots on an unrevealed active Wand.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Verified exact v1.10 behavior of every key `Long Hand (1)` upgrade (`artifact.rs`).',
        headers: ['Upgrade', 'Official Name', 'Common Misreading', 'Exact Verified v1.10 Execution'],
        rows: [
          ['**`+8`**', '*Morte de Galo* (Rooster Death)', 'Rooster on an Item loses its drop', 'Lifts existing Item first, kills Rooster (dropping Treasure on clean tile), collects **BOTH**!'],
          ['**`+9`**', '*Embriaguez* (Drunkenness)', 'Heals all Animals on the board', '**Full-heals Wizard ONLY to `5/5` HP** (curing Toxic); heals **0** Animals or Scarecrow!'],
          ['**`+10`**', '*Estudo Profundo* (Deep Study)', 'Reveals 1 extra slot on Book', '**Replaces** 1-slot reveal with a full **5-slot Wand reveal** (`wands[0..5]`, 1 draw).'],
          ['**`+11`**', '*Gema Extra* (Extra Gem)', 'Gives +2 Score on Gem', 'Adds **`+2` Gems** to inventory (still `+1` base Score, or `+2` with `+12`).'],
          ['**`+12`**', '*Riquezas* (Riches)', 'Only boosts Chests', 'Doubles Score on **every** Item collected by Long Hand (`Chest`: `+10`, others: `+2`).'],
          ['**`+13`**', '*A Chave* (The Key)', 'Same if/else as floor Key', 'Unlocks all Locks (if sealed) **AND** adds `+1` banked Key (capped at 5; no extra Score).'],
        ],
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'Stacking +8 (Rooster Death) + +12 (Riches) With Card Counting',
        paragraphs: [
          'If your 5-bag `extra_deck` counter sits at `4` non-Chests (`100%` Chest next!) and a Rooster is on the board, firing `Long Hand +8 + 12` at that Rooster kills a 4-Health tank from across the room, guarantees a `Chest` drop, and immediately collects it for **`+10` Score** in one safe Action — and if the Rooster was standing on a floor `Chest` already, you pocket **`+20` Score**!',
        ],
      },
    ],
    inPractice: [
      'Never hesitate to draft `Long Hand +9` (*Drunkenness*) — a remote 1-to-5 full Wizard heal off any locked or distant Potion is one of the strongest survival buttons in a 50-Game Streak, with zero downside.',
      'With `Long Hand +8`, herd a `Rooster` onto a floor `Item` (or wait a turn until it steps over one) so one activation harvests both the floor Item AND the Rooster’s Treasure drop.',
      'In Zone 1 or Zone 2, firing `Long Hand +10` at a locked `Book` simultaneously auto-unlocks the Zone (letting you bank the floor Key!) AND reveals all 5 slots of an entire active Wand immediately.',
      'Remember `Long Hand +13` (*The Key*) unlocks the Zone AND directly adds `+1` banked Key, letting you net **+2 banked Keys** from a single room once you also walk over the untouched floor Key.',
    ],
    traceIds: ['d_art1_upg8_rooster_on_gem', 'd_art1_upg9_potion_all', 'd_art1_upg10_book_s2', 'd_art1_upg12_13_14_chest_locked'],
  },
  {
    id: 'scarecrow-45-diagonal-hazard',
    slug: 'scarecrow-45-diagonal-hazard',
    phase: 'Artifacts & Queue',
    title: 'Keep a 2-Tile Cushion From Dying Scarecrow +45 — and Know What +46 / +47 Trigger On',
    rule: 'Stand at least 2 tiles away (Chebyshev distance ≥ 2, including diagonals!) whenever a Scarecrow with Upgrade 45 (Explosion) is about to die — and never rely on Upgrade 47 (Retaliation) against melee hits.',
    headlineStat: '3×3 Moore blast · Wand-only +47',
    whyItWorks: [
      'Scarecrow (Artifact 5) is the king of Streak tempo because hostile Animals strictly prioritize attacking an adjacent Scarecrow over attacking the Wizard. However, three of its upgrades — 45 (Explosion), 46 (Treasure), and 47 (Retaliation) — behave much more strictly than casual intuition expects, and misunderstanding them ends deep Streaks.',
      'First, Upgrade 45 (Explosion) fires the moment Scarecrow reaches 0 Health and deals 1 damage across the ENTIRE 3×3 Moore neighborhood — all four orthogonal tiles AND all four diagonal corners — hitting Foes, Friends, AND the Wizard! Players routinely tuck themselves diagonally behind a 1-Health Scarecrow thinking diagonals are safe, only for a Foe to finish the Scarecrow and detonate the Wizard for a surprise death.',
      'Second, Upgrade 46 (Treasure) spawns 1 extra Treasure on the Scarecrow’s tile ONLY at the moment you place the Scarecrow (never when it kills a Foe or dies), and Upgrade 47 (Retaliation) deals 1 reflected damage ONLY when a hostile Streak Animal Wand beam hits a live Scarecrow — never when a Foe punches the Scarecrow in melee! Meanwhile, offensive Upgrades 40–43 attack ALL adjacent matching Foes independently every turn (Shrimp, Lizard, Frog, Rooster — never Ghosts).',
    ],
    proofBlocks: [
      {
        type: 'board',
        caption:
          'Exact `Scarecrow +45` (*Explosion*) 3×3 death blast zone. Every `×` tile — including all four diagonals — takes `1` damage when the Scarecrow at `(2, 2)` dies, hitting the Wizard (`W`) and Friends alike.',
        cells: [
          ['.', '.', '.', '.', '.'],
          ['.', '×', '×', '×', '.'],
          ['.', '×', '★', '×', '.'],
          ['.', 'W', '×', '×', '.'],
          ['.', '.', '.', '.', '.'],
        ],
        legend: [
          '★ — Dying `Scarecrow +45` at `(2, 2)` (`1` HP remaining)',
          '× — All 8 tiles inside Chebyshev distance `1` (both orthogonal and diagonal) take `1` dmg',
          'W — Wizard at diagonal `(1, 3)` IS HIT by the death explosion! Step to distance ≥ 2 first',
        ],
      },
      {
        type: 'table',
        caption: 'Exact verified triggers for every `Scarecrow (5)` upgrade (`artifact.rs` & `ai.rs`).',
        headers: ['Upgrade(s)', 'Official Name', 'Exact Verified Trigger Condition'],
        rows: [
          ['**`+40..=43`**', '*Ataca Camarão / Lagarto / Sapo / Galo*', 'Attacks **ALL** open-adjacent matching Foes every turn (no Ghost upgrade exists).'],
          ['**`+44`**', '*Urdidura do Tempo* (Time Warp)', 'Carries living Scarecrow across `Zone` Exits **and across Zone 5 Victory into Game `k+1`**!'],
          ['**`+45`**', '*Explosão* (Explosion)', 'On Scarecrow death, deals `1` dmg to full **3×3 Moore ring** (Wizard, Friends, & diagonals!).'],
          ['**`+46`**', '*Tesouro* (Treasure)', 'Spawns `1` extra Treasure on Scarecrow’s tile **ONLY on placement** (respects 10-cap).'],
          ['**`+47`**', '*Retaliação* (Retaliation)', 'Deals `1` dmg back (`0` draws) **ONLY when a hostile `Streak` `Wand` hits a live Scarecrow** (never melee!).'],
        ],
      },
    ],
    inPractice: [
      'Whenever a `Scarecrow +45` drops to `1–2` Health (or sits near `First Strike Double` Foes), vacate every tile within the 3×3 square around it — including all four diagonal corners!',
      'Draft `Scarecrow +47` (*Retaliation*) only when opposing species carry dangerous ranged `Streak` Wands (`WandAttack`, `WandSleep`, `WandToxic`, `WandTeleport`); against purely melee Foes, `+47` does nothing.',
      'Place a `Scarecrow +46` on an empty tile (not on top of an existing floor Item, and below the 10-Treasure cap) so its placement Treasure actually spawns.',
      'Remember that `Scarecrow` takes `Toxic` ticks (`4 → 0` every 5 turns) and is hit by your own `animais` Wands (`Attack`, `Fire`, `Explosion`, `The Earthquake`), so keep your `+44` carryover Scarecrow alive across Zones.',
    ],
    traceIds: ['d_art5_upg45_explosion', 'd_art5_upg46_treasure', 'd_art5_upg47_wand_hits_scarecrow', 'd_art5_upg40_41', 'd_art5_upg44_carry'],
  },
  {
    id: 'lantern-free-savings-radar',
    slug: 'lantern-free-savings-radar',
    phase: 'Artifacts & Queue',
    title: 'Use Recharge Lantern as a Free Savings (34) Radar — and Respect the 6-Charge Cap',
    rule: 'Whenever Recharge Lantern (2) sits at the front of your queue, inspect which already-charged Wands accept targeting — any 1–5 Charge Wand it highlights carries Savings (34), and firing Recharge Lantern reveals Savings across every charged Savings Wand in your hand.',
    headlineStat: '0 < charges < 6 revealed · cap = 6',
    whyItWorks: [
      'Finding which of your five active Wands carries Savings (Effect 34) early in a Game is a massive economic edge: once identified, you can stockpile Charges on that Wand across Zone Exits and Energy casts without ever wasting a Charge at full capacity.',
      'Recharge Lantern (Artifact 2) gives you that information completely for free. Non-Savings Wands are strictly rejected by base Recharge Lantern whenever they already sit at 1 or more Charges — ONLY a 0-Charge Wand or a Savings Wand below the hard 6-Charge ceiling is legally rechargeable. Even better, the moment you select and activate Recharge Lantern on ANY Wand, the engine sweeps all five active Wands and automatically reveals the Savings (34) slot on EVERY Wand currently holding between 1 and 5 Charges!',
      'Just keep two precision rules in mind. First, Savings is strictly hard-capped at 6 Charges (1 base + 5 extra) across Zone Exits, Energy (18), and Recharge Lantern — Upgrade 16 (Savings, +2 Charges) clamps 5 → 6 rather than reaching 7, and rejects any Wand already sitting at 6/6. Second, if your Recharge Lantern also owns Upgrade 18 (Expensive Identify) while you hold at least 1 Gem, any charged Wand with unrevealed slots becomes targetable to spend 1 Gem and reveal all 5 slots (though activating Recharge Lantern still triggers the free Savings sweep across your hand!).',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact `Recharge Lantern (2)` target eligibility and hand-wide `Savings (34)` reveal sweep (`artifact.rs`).',
        code: `const MAX_SAVINGS_CHARGES = 6
target_add = if has_upgrade(16) { 2 } else { 1 }

// Legal recharge target: 0-Charge Wand OR Savings Wand strictly below 6 Charges:
can_charge = (wand.charges == 0) || (wand.has_effect(Savings) && wand.charges < 6)

// On activation, reveals Savings (34) on EVERY charged Savings Wand in wands[0..5]:
for w in wands[0..5]:
    if w.charges > 0 && w.charges < 6:
        w.reveal(Effect::Savings)`,
      },
      {
        type: 'table',
        caption: 'Exact `Recharge Lantern` charge transitions (`base +1` vs. `+16 Poupança +2`) and `+18` Gem rule.',
        headers: ['Target Wand State', 'Base Recharge Lantern', 'With `+16` (*Poupança*)', 'With `+18` (*Identificar Caro*) + ≥1 Gem'],
        rows: [
          ['**Normal Wand at `0` Charges**', '`0 → 1` (0 Gems)', '`0 → 2` (0 Gems)', '`0 → 1` *(no Gem spent!)*'],
          ['**Normal Wand at `1+` Charges**', '**Rejected**', '**Rejected**', 'Spends `1` Gem → reveals all 5 slots (`charges` unchanged)'],
          ['**`Savings` Wand at `1–4` Charges**', '`c → c+1` + reveals `Savings`', '`c → c+2` (max `6`) + reveals', 'Spends `1` Gem → reveals all 5 slots AND adds Charge(s)!'],
          ['**`Savings` Wand at `5` Charges**', '`5 → 6` + reveals `Savings`', '**`5 → 6` (clamped at 6!)**', 'Reveals all 5 slots + clamps to `6`'],
          ['**`Savings` Wand at `6` Charges**', '**Rejected (hard cap = 6)**', '**Rejected (hard cap = 6)**', 'Only targetable if unrevealed slots remain'],
        ],
      },
    ],
    inPractice: [
      'Without `+18` (*Expensive Identify*), simply tapping `Recharge Lantern` at `active[0]` immediately highlights every `1–5` Charge `Savings (34)` Wand in your hand before you even commit the action.',
      'Even when you cast `Recharge Lantern` onto an empty `0`-Charge Wand, check your other charged Wands afterward — every `1–5` Charge `Savings` Wand in `wands[0..5]` automatically reveals its `Savings` slot!',
      'Never leave a `Savings` Wand sitting at `6/6` Charges when crossing a Zone Exit or firing `Energy (18)` North: burn at least 1 Charge before exiting so you never throw away free Recharge equity.',
      'Notice that Upgrade `18` (*Expensive Identify*) NEVER spends a Gem on a `0`-Charge Wand — only on an already-charged unrevealed Wand.',
    ],
    traceIds: ['d_art2_upg16_savings_0chg', 'd_art2_upg16_savings_on_sav4', 'd_art2_upg18_ident_0chg', 'b1_eff34_savings_cap_zone_exit'],
  },
  {
    id: 'artifact-queue-control-and-personal-wand-recharge',
    slug: 'artifact-queue-control-and-personal-wand-recharge',
    phase: 'Artifacts & Queue',
    title: 'Master All 4 Queue-Order Laws — Including Discarded Personal Wand Mid-Game Recharge',
    rule: 'Because you can never drag-reorder Artifacts manually, sculpt your queue using the exact 4 order-changing mechanics — including upgrading a spent Personal Wand with Poupança (#68–71) to recharge it and immediately jump it back to the front of your queue mid-Game.',
    headlineStat: '4 exact laws · 0/27 front Trash Rod',
    whyItWorks: [
      'In Streak play, having the right Artifact stuck in slot 3 behind two situational cards can feel like fighting with one hand tied behind your back. There is NO manual reorder button in Cinco Paus — yet the engine actually gives you exactly four deterministic mechanisms that move cards in your active queue, and two of them are almost unknown.',
      'First, start-of-Game shuffling honors the three Embaralhar (Shuffle) pins — Haruspex +0 always starts first, Recharge Lantern +19 always starts second-to-last, and Trash Rod +79 always starts last — PLUS a hidden non-front Trash Rod law: even WITHOUT Upgrade 79, whenever you own 2 or more Artifacts, Trash Rod (9) is hard-forbidden from landing in the front slot at Game start (0 out of 27 live trials; it automatically swaps to a non-pinned back slot). Second, active-turn Swap (Trocar) upgrades (#15 Long Hand, #25 Permutation Sphere, #58 Escape Cloak) let you trade your front Artifact with any active card behind it without discarding.',
      'Third, newly acquired 5-Gem Artifacts always insert strictly behind your front Artifact, which means acquiring Trash Rod as your very first Artifact and then picking up later 5-Gem Artifacts in the same Game (or using Swap) is the ONLY way Trash Rod ever sits at the front of your queue with zero cards discarded! Fourth — and most explosive of all — upgrading an ALREADY DISCARDED Personal Wand (8) with Poupança (#68–71) from a 5-Gem or Secret Room modal immediately adds +1 Charge AND jumps Personal Wand straight back to the front of your active queue mid-Game with zero RNG draws! Upgrading any other discarded Artifact NEVER restores it to your active queue.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exhaustive taxonomy of all 4 mechanics that can change your active Artifact queue order in v1.10.',
        headers: ['Queue Mechanism', 'Exact Rule & Affected Slots', 'Key Strategic Exploitation'],
        rows: [
          [
            '**1. Start-of-Game Pins & Non-Front `Trash Rod`**',
            '`Haruspex +0` → `active[0]`; `Lantern +19` → `active[n-2]`; `Trash Rod +79` → `active[n-1]`. Even without `+79`, `Trash Rod` NEVER lands at `active[0]` when `owned ≥ 2`.',
            'Never spend an upgrade solely on `Trash Rod +79` just to avoid slot 0 — it already cannot start in slot 0!',
          ],
          [
            '**2. Active `Trocar` (*Swap*) Upgrades**',
            '`Long Hand +15`, `Permutation Sphere +25`, `Escape Cloak +58` swap `active[0]` with any `active[1..]` without discarding (costs 1 turn).',
            'Pull `Personal Wand` (triggers 5-draw reveal immediately!) or `Mushrooms` to the front on demand.',
          ],
          [
            '**3. `Trash Rod` Restore & 5-Gem Insertion**',
            '`Trash Rod` restores discarded choice to `active[0]` (`+77` puts 2nd at `active[1]`). New 5-Gem Artifacts insert at `1 + Int(Rnd() * active.len)` (never `0`).',
            'Protects your current `active[0]` when acquiring a new 5-Gem Artifact mid-Game.',
          ],
          [
            '**4. Discarded `Personal Wand` `+68..71` Prepend**',
            'Taking *Poupança* (`68..=71`) adds `+1` Charge AND if `Personal Wand` was spent/discarded, **prepends it straight to `active[0]`** (`0` draws)!',
            'Burn all `Personal Wand` Charges BEFORE opening a 5-Gem/Secret modal, then take *Poupança* for an instant mid-Game reload at `active[0]`!',
          ],
        ],
      },
      {
        type: 'code',
        caption: 'Exact `Personal Wand` upgrade side effects (`apply_personal_wand_upgrade`) & non-front `Trash Rod` swap (`artifact.rs`).',
        code: `// Taking Personal Wand upgrades from a 5-Gem or Secret Room modal:
if upg_id in 64..=67:                       // Identificar:
    if front_slot == personal_wand_slot:    // ONLY reveals immediately if currently at active[0]!
        reveal_one_unrevealed_slot(wands[5])
else if upg_id in 68..=71:                  // Poupança:
    wands[5].charges += 1
    if personal_wand_slot not in active:    // Already spent & discarded?
        prepend_to_active_0(personal_wand_slot) // Jumps straight back to active[0] (0 draws)!

// Start-of-Game non-front Trash Rod guarantee (even without Upgrade 79):
if active.len >= 2 && active[0].kind == TrashRod:
    swap(active[0], random_non_pinned_slot_in_1..len)`,
      },
    ],
    inPractice: [
      'When you are about to collect your 5th `Gem` (or enter a `Secret Room`) while owning an unmaxed `Personal Wand`, spend its remaining Charges *first* if you plan to draft *Poupança* (`68..=71`): it reloads `Personal Wand` with `+1` Charge and jumps it straight back to `active[0]`!',
      'Conversely, if you want an immediate reveal from `Personal Wand` *Identificar* (`64..=67`), remember it only reveals a slot on the spot if `Personal Wand` is currently sitting at `active[0]` (otherwise the extra reveal waits until `Personal Wand` reaches `active[0]`).',
      'Do NOT expect upgrading a discarded `Mushrooms`, `Long Hand`, or `Escape Cloak` mid-Game to reactivate it — ONLY `Personal Wand +68..71` prepends a discarded Artifact back into the active queue.',
      'Draft `Trash Rod +79` (*Embaralhar*) only when you specifically want `Trash Rod` pinned strictly *last* (so you reliably empty your 2 best Artifacts first), since even unupgraded `Trash Rod` never lands at `active[0]` once you own 2+ Artifacts.',
    ],
    traceIds: ['live_A1', 'live_B1', 'live_B2', 'live_C1', 'live_E1', 'live_E2', 'live_E3', 'live_E4'],
  },

  // =========================================================================
  // PHASE 5: 50-Game Streak (6)
  // =========================================================================
  {
    id: 'streak-species-weighting',
    slug: 'streak-species-weighting',
    phase: '50-Game Streak',
    title: 'Weight Shrimp and Lizard Upgrades 3.75× Higher Than Rooster Upgrades',
    rule: 'Build your Artifact draft, Drain (25) usage, and defensive play primarily around which Streak upgrades landed on Shrimps and Lizards — not Roosters.',
    headlineStat: '7.50 vs. 2.00 / Game · 3.75×',
    whyItWorks: [
      'Every five Games in a 50-Game Streak (starting on Game 5, which also unlocks Effect 25 Drain), the engine activates one more entry from a pre-rolled 10-upgrade schedule giving every species one Wand (0..=9) and one Trait (10..=19). Seeing a scary upgrade like Wand Sleep or First Strike Double land on the 4-Health Rooster naturally feels terrifying.',
      'Yet the exact procedural spawn distribution tells a completely different story. Across a 5-Zone Game (25 total Animal spawns), Shrimps and Lizards EACH spawn an average of 7.50 times per Game — 60% of the entire dungeon combined — and flood Zone 1 immediately while all five of your Wands are still 100% blind. Roosters average only 2.00 spawns per Game (exclusively in Zones 4 and 5, after your Wands are identified and your Artifacts are rolling).',
      'That creates a 3.75× encounter multiplier between Shrimp/Lizard upgrades and Rooster upgrades. Meanwhile, any specific dreaded upgrade (say, Wand Discard Artifact) appears somewhere in your 50-Game Streak with probability 40.951%, and Wand-enhancing Traits like Extra Wand Charge (17) or Wand Pierces Walls (14) unlock completely dormantly 50.0% of the time (whenever the Trait unlocks earlier in the 10-entry schedule than that species’s Wand). Remember too that spending an Animal’s Wand drains only its Wand flag — it NEVER strips its passive Trait (like Phase Walls or Follow Next Zone); only Effect 25 (Drain) strips both!',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          'U(s) = \\min\\!\\left(\\left\\lfloor\\frac{s+1}{5}\\right\\rfloor, 10\\right), \\qquad \\mathbb{P}(\\text{specific upgrade in Streak}) = 1 - \\left(\\frac{9}{10}\\right)^5 = 40.951\\%',
        caption:
          'At $k$ unlocked upgrades, any species holds its Wand w.p. $k/10$, its Trait w.p. $k/10$, and both w.p. $k(k-1)/90$. Wand-modifying Traits (`14`, `17`) unlock dormantly before their Wand w.p. $50.0\\%$.',
      },
      {
        type: 'table',
        caption: 'Exact expected species spawn frequency across all 5 main Zones (25 total spawns per Game).',
        headers: ['Species', 'Zone 1', 'Zone 2', 'Zone 3', 'Zone 4', 'Zone 5', 'Spawns / Game', 'Multiplier vs. Rooster'],
        rows: [
          ['**Shrimp**', '2.5', '1.5', '1.0', '1.0', '1.5', '**7.50** (30%)', '**3.75×**'],
          ['**Lizard**', '2.0', '2.5', '1.0', '1.5', '0.5', '**7.50** (30%)', '**3.75×**'],
          ['**Frog**', '0.0', '0.5', '1.5', '1.0', '1.0', '**4.00** *(+reinf.)*', '**2.00×**'],
          ['**Ghost**', '0.5', '0.5', '1.5', '1.0', '0.5', '**4.00** *(+2.5 Sec.)*', '**2.00×**'],
          ['**Rooster**', '0.0', '0.0', '0.0', '0.5', '1.5', '**2.00** *(+1.0 Sec.)*', '**1.00×**'],
        ],
      },
    ],
    inPractice: [
      'When drafting `Scarecrow +40..43` attack upgrades or `Frog Statue +33..35` species unlocks, weight `Shrimp` and `Lizard` counters far above `Rooster` counters whenever `Shrimp` or `Lizard` rolls a lethal Wand or Trait (`First Strike Double`, `Ghost on Death`, `Wand Sleep`, `Wand Discard Artifact`).',
      'Watch for `50.0%` dormant Traits early in a Streak: if `Extra Wand Charge (17)` or `Wand Pierces Walls (14)` unlocks on a species whose Wand hasn’t unlocked yet, it is completely harmless until that species’s Wand slot opens later.',
      'Use `Drain (25)` aggressively on upgraded `Shrimp`s, `Lizard`s, and `Follow Next Zone` Foes: unlike letting a Foe expend its Wand (which only flips `wand_drained`), `Drain (25)` clears **both** `wand_drained` AND `trait_drained` in one Beam!',
      'Keep an extra eye on `Ghost` upgrades if you plan to enter `Secret Room`s, where Ghosts surge to `2.50` spawns per room.',
    ],
    traceIds: ['m2_oracle_batch', 'live_D1', 'live_D2', 'live_D3'],
  },
  {
    id: 'streak-step-adjacent-suppress-wand',
    slug: 'streak-step-adjacent-suppress-wand',
    phase: '50-Game Streak',
    title: 'Step Open-Adjacent to Suppress Pass-0 Streak Animal Wands',
    rule: 'Against devastating Streak Wands like Wand Sleep, Wand Discard Artifact, Wand Forget, or Wand Teleport, step directly open-adjacent to the Foe (or drop a Scarecrow open-adjacent) instead of kiting in line of sight.',
    headlineStat: '0 draws · Open edges only',
    whyItWorks: [
      'A natural roguelike instinct when facing a ranged spellcaster is to stay back and dance around corners. In Cinco Paus Streaks, staying at distance 2–4 in line of sight of an undrained Wand Sleep, Wand Discard Artifact, or Wand Forget Foe is often the worst possible move.',
      'Inside Pass 0 (the pre-movement Streak Wand phase), before an upgraded Animal even shuffles its search directions to aim its Wand, the engine checks whether ANY opposing target (Wizard, Friend, or Scarecrow) stands immediately adjacent across an Open edge. If so, adjacent melee takes strict priority: the Foe completely skips its Pass-0 Streak Wand with zero RNG draws and chooses a normal melee strike during the movement phase instead!',
      'Trading an unpredictable 5-turn Wand Sleep, a popped Escape Cloak from Wand Discard Artifact, or a ruined Wand slot from Wand Forget for a clean 1-Health melee trade — or zero damage at all by dropping a 5-Health Scarecrow open-adjacent — is one of the sharpest defensive pivots in high-Streak play. Just remember one crucial v1.10 boundary: the suppression check strictly requires an Open edge, NEVER across a Wall or Lock (even if the Foe carries Phase Walls!).',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact Pass-0 open-adjacency suppression check (`ai.rs`).',
        code: `// Inside Pass 0 (for every awake, undrained, non-skipped, non-toxic-triggered Animal):
adj_melee = Dir::ALL.any(|d|
    edge_wall(h_walls, v_walls, a.pos, d) == WallKind::Open   // MUST be Open (never across Wall!)
    && target_at(state, a.friendly, a.pos.step(d)).is_some()
)
if adj_melee:
    continue   // skips Streak Wand completely (0 ai_dirs shuffles) -> falls back to melee!`,
      },
      {
        type: 'table',
        caption: 'All 10 Streak Animal Wands classified by targeting requirement — and all 10 suppressed by open adjacency.',
        headers: ['Targeting Mode', 'Streak Animal Wands', 'How Open Adjacency Neutralizes Them'],
        rows: [
          [
            '**LOS to Wizard Only**',
            '`WandForget (5)` *(Wizard on revealed slot)*, `WandRoot (6)`, `WandDiscardArtifact (9)`',
            'Stepping open-adjacent (or placing a Scarecrow open-adjacent) blocks the cast with 0 draws.',
          ],
          [
            '**LOS to Any Opposing Target**',
            '`WandAttack (0)`, `WandToxic (2)`, `WandSleep (4)` *(awake)*, `WandTeleport (7)`',
            'Suppresses the Wand — and if you have `Protect (45)`, converts it into a reflected melee kill!',
          ],
          [
            '**Off-LOS (Fires Even Away From Wizard!)**',
            '`WandHeal (1)` *(injured ally)*, `WandShrimp (3)` *(empty end tile)*, `WandCollection (8)` *(any Item)*',
            'Open adjacency stops even off-LOS `WandCollection` from deleting your locked Chest or Key!',
          ],
        ],
      },
    ],
    inPractice: [
      'When facing a `WandSleep`, `WandDiscardArtifact`, `WandTeleport`, or `WandForget` Foe with open room to fire, step directly open-adjacent (especially with `Protect (45)` armed!) rather than lingering 2–4 tiles away in its lane.',
      'Drop a `Scarecrow (5)` open-adjacent to a dangerous caster to both suppress its Pass-0 Streak Wand AND draw its melee attack away from the Wizard.',
      'Against `WandForget (5)`, remember you can ALSO blank the cast simply by standing on a coordinate `(x, y)` whose slot `wands[x].slots[y]` is still **unrevealed**!',
      'Never assume standing across a Wall from a `Phase Walls` caster suppresses its `WandPiercesWalls` or open-angle Streak Wand — suppression strictly demands `WallKind::Open`.',
    ],
    traceIds: ['m2_oracle_batch', 'stk_05', 'stk_08', 'fac_18', 'z4_ai_15'],
  },
  {
    id: 'streak-eatcorpses-bait',
    slug: 'streak-eatcorpses-bait',
    phase: '50-Game Streak',
    title: 'Weaponize Eat Corpses (12) Priority to Cancel Adjacent Melee Strikes',
    rule: 'When fighting an injured Eat Corpses (12) Frog or Rooster, leave blood directly beneath it before closing into melee — it will spend its turn eating the blood instead of hitting you.',
    headlineStat: 'Pre-melee · 0 RNG draws',
    whyItWorks: [
      'Most players view the Streak Trait Eat Corpses (Trait 12) purely as an annoying Foe sustain buff that forces you to deal extra damage. Look closely at where it sits inside the engine’s turn checklist, however, and you will realize it is actually a stun button you can trigger on demand.',
      'Inside every Animal’s turn checklist, Eat Corpses runs strictly BEFORE Escape Cloak reflection, BEFORE the direction shuffle, and BEFORE adjacent melee! Whenever an injured Animal carrying Eat Corpses begins its movement turn standing on a bloody tile, it clears the blood, heals +1 Health, and immediately ends its turn without attacking — even when you are standing right next to it at 1 Health!',
      'Just remember its two strict boundaries: an Eat Corpses Animal never eats while at full Health, and it NEVER detours off its shortest path to seek out blood. It only triggers when it is already injured AND already standing on a bloody tile.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact `try_single_actor` priority ordering showing `Eat Corpses (12)` preempting melee (`ai.rs`).',
        code: `// Step 2b — BEFORE Escape Cloak (2c), BEFORE Shuffle(ai_dirs), BEFORE Melee (3):
if actor_has_trait(actor, EatCorpses)
    && tiles[actor.pos].blood > 0
    && actor.hp < actor.kind.max_hp():
        tiles[actor.pos].blood = 0
        actor.hp += 1
        return ActResult::Done       // 0 RNG draws; SKIPS adjacent melee completely!`,
      },
      {
        type: 'board',
        caption:
          'Canceling melee with blood splatter: Wizard `W` at `(2, 2)` finishes a 1-HP Shrimp `S` or knocks an injured `Eat Corpses` Frog `F` at `(3, 2)` onto a bloody tile (`★`). Because `F` is injured on blood, `F` eats the blood and skips attacking `W`!',
        cells: [
          ['.', '.', '.', '.', '.'],
          ['.', '.', '.', '.', '.'],
          ['.', '.', 'W', 'F', '.'],
          ['.', '.', '.', 'S', '.'],
          ['.', '.', '.', '.', '.'],
        ],
        legend: [
          'W — Wizard at `(2, 2)` safe from melee counter-attack for 1 full turn',
          'F — Injured `Eat Corpses` Frog standing on blood at `(3, 2)` -> eats blood & skips attack',
          'S — Adjacent Shrimp killed on a bloody tile whose blood-ring splatter lands under `F`',
        ],
      },
    ],
    inPractice: [
      'When dueling an injured `Eat Corpses` `Frog` or `Rooster` standing on a bloody tile, feel free to step adjacent or take a greedy melee hit — its next turn is guaranteed to be spent eating blood rather than striking you (flipping parity in your favor too!).',
      'Exploit blood splatter rules (`splatter_blood` fills the nearest clean BFS ring when a tile is already bloody) by finishing off a `Shrimp` beside an injured `Eat Corpses` tank to splash blood directly underneath it.',
      'Do NOT try to bait a full-Health `Eat Corpses` Foe onto blood — it only eats once `hp < max_hp`, so chip it for 1 damage first.',
      'Also watch the interaction with `Escape Cloak (7)`: an injured `Eat Corpses` Foe on blood eats at Step `2b` BEFORE Step `2c` `Escape Cloak` reflection runs, so it won’t reflect!',
    ],
    traceIds: ['a1a_eat_corpses_basic', 'a1e_eat_corpses_vs_adjacent_melee', 'oracle_046'],
  },
  {
    id: 'streak-wizard-toxic-universal-cure',
    slug: 'streak-wizard-toxic-universal-cure',
    phase: '50-Game Streak',
    title: 'Cure 10-Action Wizard Toxic With Any Heal — Even at 5/5 Health',
    rule: 'Never panic-spend a Potion just to cure Wizard Toxic: it only ticks every 10 Actions, and EVERY unconditional Wizard heal — Artifact Heals, Mushrooms +54, Long Hand +9, or even a Foe’s WandHeal beam — purges Toxic even at full 5/5 Health.',
    headlineStat: '10-action tick · any heal cures',
    whyItWorks: [
      'Getting tagged by a hostile Animal’s WandToxic (Upgrade 2) feels urgent because Wizard Toxic DOES persist when you cross Zone Exits within the same Game — it won’t wear off just by stepping through the Exit Door! Many players immediately burn a precious Potion to clear it even while sitting at 5/5 Health.',
      'In reality, Wizard Toxic is far slower and far easier to cleanse than Animal Toxic. Whereas Animal Toxic damages every 5 turns (0..=4 → 0), Wizard Toxic ticks on a 10-action cycle (0..=9 → 0) — giving you nine full player Actions before you lose even a single Health point.',
      'Even better, the engine’s Wizard-heal routine unconditionally clears Wizard Toxic regardless of whether your Health actually increased! That means ANY unconditional heal source — a Potion, any of the five Artifact Heal upgrades (Haruspex +7, Recharge Lantern +20, Permutation Sphere +24, Escape Cloak +62, Trash Rod +72), Mushrooms +54, Long Hand +9, or even stepping deliberately into a hostile Animal’s WandHeal beam — wipes out Wizard Toxic cleanly even at 5/5 Health. (One precision detail: Earth Heal (16) and Shrimp Cocktail (5) only fire while your Health is ≤ 4/5, so wait until you take 1 damage before using those two to purge Toxic!)',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exact verified comparison of Wizard Toxic vs. Animal/Scarecrow Toxic and all cure triggers.',
        headers: ['Property', 'Wizard Toxic (`WandToxic`)', 'Animal / Scarecrow Toxic (`Effect 26` / `Artifact` / `WandToxic`)'],
        rows: [
          ['**Tick Cadence**', '**Every 10 player Actions** (`0..=9 → 0`)', '**Every 5 turns** (`0..=4 → 0`, ticks pre-Pass-0)'],
          ['**Persists Across Zone Exit?**', '**YES** (within the same `Game`; clears on new `Game`)', 'Only if warped (`Time Warp` / `Follow Next Zone` / `Scarecrow +44`)'],
          ['**Skips Turn on Tick?**', 'NO (only deals 1 dmg)', '**YES** — cancels Pass-0 Streak Wand AND movement/melee!'],
          ['**Cures Even at `5/5` Health**', '`Potion`, Artifact Heals (`+7/+20/+24/+62/+72`), `Mushrooms +54`, `Long Hand +9`, **Foe `WandHeal` beam**!', 'Animals cannot cure Toxic via `WandHeal` (only heals HP).'],
          ['**Cures Once at `≤ 4/5` Health**', '`Earth Heal (16)` and `Shrimp Cocktail (5)` (gate on `hp < 5`)', '—'],
        ],
      },
      {
        type: 'bullets',
        items: [
          'Unconditional `5/5` HP cures: `Potion`, `Haruspex +7`, `Recharge Lantern +20`, `Permutation Sphere +24`, `Mushrooms +54`, `Escape Cloak +62`, `Trash Rod +72`, `Long Hand +9`, and standing inside a hostile `WandHeal` beam aimed at an injured Foe!',
          'Wounded (`≤ 4/5` HP) cures: `Earth Heal (16)` fired South and `Shrimp Cocktail (5)` fired through a Shrimp.',
        ],
      },
    ],
    inPractice: [
      'Count your 9 safe Actions after getting poisoned — often you can simply finish Zone 5 (new Game resets Toxic automatically!) or reach a free Artifact Heal without ever spending a `Potion`.',
      'If a hostile species carries `WandHeal (1)` alongside another species’s `WandToxic (2)`, step directly between the `WandHeal` caster and an injured Foe: `WandHeal` heals every actor on its Beam and purges your Toxic for free even at `5/5` Health!',
      'Do NOT try to fire `Earth Heal (16)` or `Shrimp Cocktail (5)` at `5/5` Health expecting a Toxic purge — both fizzle at full Health; wait until `hp ≤ 4` (or use an Artifact Heal / `Mushrooms +54` instead).',
    ],
    traceIds: ['a2b_wizard_toxic_zone_exit', 'a2e_wizard_toxic_earth_heal', 'a5c_wand1_heal_no_wiz_los'],
  },
  {
    id: 'streak-zone5-smuggling',
    slug: 'streak-zone5-smuggling',
    phase: '50-Game Streak',
    title: 'Smuggle Chests and Scarecrow +44 Across Zone 5 Victory — Purge Follow-Next-Zone Foes',
    rule: 'Before stepping through Zone 5’s Exit Door, Time Warp (27) spare Chests or charmed Friends into the next Game’s Zone 1, keep Scarecrow +44 alive, and execute every hostile Follow Next Zone (19) Foe so it doesn’t ambush you with blind Wands.',
    headlineStat: 'Zone 5 → Game k+1 Zone 1',
    whyItWorks: [
      'Most players treat stepping out of Zone 5 as a clean slate for the next Game in their Streak. In Cinco Paus v1.10, the boundary between Game k Zone 5 and Game k+1 Zone 1 is far more porous — and mastering exactly what crosses that border lets you snowball one strong Game straight into the next.',
      'When you trigger Victory on Zone 5, the engine saves your Gems, your banked Keys, your Exit Door coordinates (becoming the exact opposite Entrance Door in Game k+1 Zone 1), AND the entire warped-actor and warped-item queues! That means any Chest or Potion you hit with Time Warp (27) in Zone 5, any charmed Friend you warped with Time Warp or Frog Statue +38, AND any living Scarecrow carrying Upgrade 44 (Time Warp) materializes right inside Game k+1 Zone 1 on Turn 1!',
      'The flip side of that exact same queue is a lethal trap: every living hostile Animal carrying the Streak Trait Follow Next Zone (Trait 19) is ALSO appended to the warped-actor queue when you exit Zone 5 — even if its Wand was already spent (spending a Streak Wand never disables passive Traits)! Leaving a Follow Next Zone Rooster or Frog alive in Zone 5 drops a fully upgraded late-game threat straight into Game k+1 Zone 1 while all five of your new Wands are completely unidentified. Also remember that unlike Zone-to-Zone transitions within a Game, Strong Right Arm DOES clear on new Game, so spend it before winning Zone 5.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exact Zone 5 Victory carryover vs. reset audit (`exit_zone` & `start_next_streak_game`, `artifact.rs`).',
        headers: ['State Element', 'Zone 1→2→3→4→5 (Same Game)', 'Zone 5 Victory → Game `k+1` Zone 1'],
        rows: [
          ['**`Time Warp (27)` Items (`Chest`, `Potion`, etc.)**', '**Carries** (nearest free tile)', '**CARRIES!** Free `+5` Chests / items on Game `k+1` Turn 1!'],
          ['**`Scarecrow +44` & `Time Warp` / `Frog Statue +38` Friends**', '**Carries** (preserves HP & status)', '**CARRIES!** Free 5-HP decoy or Friend in blind Zone 1!'],
          ['**Hostile `Follow Next Zone (19)` Animals**', '**Carries** (unaffected by `wand_drained`)', '**CARRIES!** Kill them before exiting Zone 5!'],
          ['**`Gems`, `Keys` (0..=5), `Exit → opposite Entrance`**', '**Carries**', '**Carries** (until Game 50 Victory resets full Streak campaign)'],
          ['**`Strong Right Arm`**', '**Carries** across Zone Exits', '**RESETS to inactive** — spend before exiting Zone 5!'],
          ['**`Wizard Health` & `Wizard Toxic`**', '**Both carry** across Zone Exits', '**RESETS** (`5/5` HP, Toxic cured) + fresh 5-Wand hand & full `Personal Wand`'],
        ],
      },
    ],
    inPractice: [
      'In Zone 5, if you hold `Time Warp (27)` and spot a spare `Chest` (or duplicate one!) and you’re near the 10-cap or want a head start, warp the `Chest` right into Game `k+1` Zone 1 (if it lands on your starting Entrance tile, you even collect it automatically on spawn!).',
      'Always keep your `Scarecrow +44` alive on Zone 5 — entering Game `k+1` Zone 1 with an active 5-Health `Scarecrow` already on the board completely trivializes blind-Wand scouting.',
      'Audit the board for hostile `Follow Next Zone (19)` Animals before exiting Zone 5, and kill or `Drain (25)` them — remember letting them cast their Streak Wand does NOT stop them from following you!',
      'Because `Strong Right Arm` resets on new `Game` while `Wizard Health` resets to `5/5`, spend `Strong Right Arm` and trade HP aggressively in Zone 5 whenever it secures extra Roosters or Chests.',
    ],
    traceIds: ['c4_zone5_exit_victory', 'd_art5_upg44_carry', 'd_art4_upg38_timewarp'],
  },
  {
    id: 'pass0-friendly-fire-and-toxic-cancel',
    slug: 'pass0-friendly-fire-and-toxic-cancel',
    phase: '50-Game Streak',
    title: 'Exploit Pre-Pass-0 Toxic Cancellation and Hostile 2-Pass Friendly Fire',
    rule: 'Use a poisoned Foe’s 5th-turn Toxic tick to cancel BOTH its Pass-0 Streak Wand and its movement, lure Hostile Wand beams through intervening Foes for free friendly fire, and respect Hostile Pass-0’s 2-pass combo chains.',
    headlineStat: 'Hostiles: 2 passes · Friends: 1',
    whyItWorks: [
      'In deep 50-Game Streaks, multiple upgraded Animals frequently share the board at once, and Pass 0 — the pre-movement Streak Wand phase — obeys three exact structural laws that separate survivable rooms from sudden one-turn knockouts.',
      'First, Toxic ticks ONCE for every already-poisoned Animal BEFORE Pass 0 even begins. If an Animal’s counter is 0–3, it increments by +1 (even if that Animal casts a Pass-0 Wand or flees later on the same turn). If its counter is 4, it resets 4 → 0 and marks that Animal as Toxic-triggered — which IMMEDIATELY cancels BOTH its Pass-0 Streak Wand cast AND its movement/melee for that turn while queueing 1 delayed Toxic damage at the wave boundary! (Animals newly poisoned mid-turn by WandToxic start at counter 0 and wait until the next turn.) Tracking when a dangerous caster reaches counter 4 hands you a guaranteed zero-Wand window to walk straight through its lane.',
      'Second, Hostile Pass 0 runs TWO full passes over actor order before movement, while Friendly Pass 0 runs ONLY ONE pass afterward. That 2-pass hostile loop is how deadly same-turn combos happen: Foe A can fire WandTeleport on Pass 1, dropping you straight into Foe B’s line of sight — and on Pass 2, Foe B (who had no target on Pass 1!) immediately fires WandAttack, WandSleep, or WandDiscardArtifact on the exact same turn! Conversely, hostile WandAttack, WandToxic, and WandSleep beams hit EVERY non-entering actor along the Beam — including their own Foe allies! Lining up behind a low-Health Foe or a dangerous second caster turns Hostile Pass 0 into free friendly fire, while remembering Friendly Pass 0’s single pass ensures you never expect a Friend to interrupt a Hostile Wand or chain off another Friend’s WandTeleport on the same turn.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact pre-Pass-0 `Toxic` tick and `[Hostile: 2 passes, Friendly: 1 pass]` Pass-0 pipeline (`ai.rs`).',
        code: `// 1. Pre-Pass-0 Toxic tick (runs ONCE before Pass 0):
for id in order where poisoned && !entering && !skipped:
    if tc >= 4: tc = 0; toxic_triggered_mask |= (1 << id)   // cancels Pass-0 Wand AND move!
    else:       tc += 1                                     // ticks even if casting/fleeing!

// 2. Pass 0 Streak Animal Wands (BEFORE any movement):
for friendly_phase in [false, true]:
    passes = if friendly_phase { 1 } else { 2 }             // Hostiles get 2 passes; Friends 1!
    for _ in 0..passes:
        for id in order where matching faction && awake && !wand_drained
                              && !skipped && !toxic_triggered:
            if open_adjacent_to_target: continue            // melee takes priority
            if select_animal_wand_beam(...) -> beam:
                fire_animal_wand(beam)                      // hits ALL actors on beam!
                skip_turn |= (1 << id); acted_mask |= (1 << id)`,
      },
      {
        type: 'board',
        caption:
          'Turning Hostile Pass-0 friendly fire against the dungeon: lining up `W` at `(4, 2)` behind Foe `S` at `(2, 2)` forces a `WandAttack` / `WandSleep` / `WandToxic` Lizard `L` at `(0, 2)` to shoot straight through its own ally `S` — while watching for a `WandTeleport` Frog `F` at `(4, 0)` that could teleport `W` into a Pass-2 follow-up!',
        cells: [
          ['.', '.', '.', '.', 'F'],
          ['.', '.', '.', '.', '.'],
          ['L', '→', 'S', '→', 'W'],
          ['.', '.', '.', '.', '.'],
          ['.', '.', '.', '.', '.'],
        ],
        legend: [
          'L — Hostile `WandAttack` / `WandSleep` / `WandToxic` caster firing East in Pass 0',
          'S — Intervening Foe caught in `L`’s own Beam (damaged, slept, or poisoned by friendly fire!)',
          'W — Wizard baiting friendly fire (or using `Protect` / `Scarecrow` on tile `(3, 2)`)',
          'F — Off-axis `WandTeleport` Foe: dangerous because Pass 1 `WandTeleport` enables Pass 2 casts!',
        ],
      },
      {
        type: 'callout',
        tone: 'warning',
        title: 'Why Friendly Pass-0 Cannot Interrupt Hostile Pass-0',
        paragraphs: [
          'Because `friendly_phase = false` runs BOTH of its passes completely before `friendly_phase = true` runs its single pass, a charmed `Friend` carrying `WandAttack`, `WandSleep`, or `WandTeleport` will NEVER cancel an awake, undrained Hostile caster’s Streak Wand on the same turn — the Hostile always shoots first.',
          'And because Friendly Pass 0 executes only **1 pass**, a Friend’s `WandTeleport` or `WandAttack` opening a line of sight will not let a second Friend cast until the following turn.',
        ],
      },
    ],
    inPractice: [
      'Count `Toxic` turns (`1, 2, 3, 4 → CANCEL!`) on poisoned Streak casters: on turn 5 (`tc = 4 → 0`), both their Pass-0 Streak Wand and their melee/movement are guaranteed disabled, giving you a free safe turn right in their lane.',
      'Whenever a `WandTeleport` Foe is on the board alongside ANY other undrained caster (`WandAttack`, `WandSleep`, `WandDiscardArtifact`), treat the entire board as a 2-pass danger zone and either suppress the `WandTeleport` caster by stepping open-adjacent or eliminate it first.',
      'Use low-value Foes (or high-threat casters!) as human shields in front of a hostile `WandSleep`, `WandAttack`, or `WandToxic` beam — hostile Beams strike every actor on the line indiscriminately.',
      'Remember that `WandTeleport` excludes `scanned_mask` (every beam tile traced across failed search directions up to and including the fired lane) plus the caster’s 5-tile cross from your landing pool.',
    ],
    traceIds: ['live_TOX_1b', 'live_TOX_1d', 'live_P0_1', 'live_P0_6', 'G0T10', 'CROSS_WAND_FoeFirst', 'FP0_1', 'task-7125'],
  },
];
