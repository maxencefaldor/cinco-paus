import type { PlaybookPhase, PlaybookTacticEntry } from './types';

export const PLAYBOOK_PHASES: readonly PlaybookPhase[] = [
  'Scouting',
  'Combat',
  'Economy',
  'Artifacts',
  'Streaks',
];

export const PLAYBOOK_TACTICS: readonly PlaybookTacticEntry[] = [
  // =========================================================================
  // PHASE 1: Opening & Scouting (6)
  // =========================================================================
  {
    id: 'scout-safe-range-animal',
    slug: 'scout-safe-range-animal',
    phase: 'Scouting',
    title: 'Blind-Scout Safe-Range Animals Over Empty Lanes',
    rule: 'When identifying an unknown Wand, fire along a lane containing a non-adjacent Animal instead of an empty lane.',
    headlineStat: '13.49–14.40 bits, -0.092 HP',
    whyItWorks: [
      'Scouting is a means to survival and Score, not a goal to reveal all 25 slots. You test unknown Wands only to uncover combat tools and rule out backfires efficiently, then save Charges once key roles are clear.',
      'Over half of the 50 Wand Effects trigger and reveal only when the Beam crosses an Animal. Firing along an empty lane leaves every offensive and control Effect untested.',
      'Firing at an Animal at distance 2 or greater tests both terrain Effects and Animal-targeted Effects in one Action. Because the target is non-adjacent, a dud does not cause immediate melee damage.',
      'A dud through a non-adjacent Animal eliminates 2.77–3.05 bits of offensive Effects immediately, and a positive hit kills or disables the Foe. Across 500 procedural Zones, safe-range Animal shots dominate empty lanes on both test efficiency (EIG) and Health preserved.',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          '\\text{EIG}(a \\mid B) = \\mathbb{E}[\\Delta H \\mid \\text{rev} \\ge 1]\\,\\mathbb{P}(\\text{rev} \\ge 1) + \\mathbb{E}[\\Delta H \\mid \\text{rev} = 0]\\,\\mathbb{P}(\\text{rev} = 0)',
        caption:
          'Initial 25-slot entropy is $H_0 = 140.070\\text{ bits}$. Safe-range Animal shots dominate both terms: higher reveal rate and stronger dud elimination.',
      },
      {
        type: 'table',
        caption:
          'Scouting benchmark across 500 procedural Zones (Regime 1: 5/5 Health, full Charges; Regime 2: 4/5 Health, 0-Charge target, 1 Gem).',
        headers: ['Scouting Pattern', 'R1 EIG', 'R1 % Opt', 'R1 E[ΔHP]', 'R2 EIG', 'R2 % Opt', 'R2 E[ΔHP]'],
        rows: [
          ['**Board-Optimal Shot**', '**14.626 b**', '100.0%', '-0.448', '**15.761 b**', '100.0%', '-0.357'],
          ['**Adjacent Animal Blind-Fire**', '14.073 b', '96.3%', '-0.558', '15.111 b', '95.9%', '-0.442'],
          ['**Center (2,2) + Animal**', '13.949 b', '94.6%', '-0.298', '14.851 b', '93.6%', '-0.217'],
          ['**Safe-Range Animal (d ≥ 2)**', '**13.486 b**', '**92.3%**', '**-0.175**', '**14.402 b**', '**91.5%**', '**-0.092**'],
          ['**Center (2,2) Empty Lane**', '10.822 b', '75.5%', '-0.359', '11.168 b', '72.3%', '-0.311'],
          ['**South Outer Wall (Empty)**', '9.809 b', '67.2%', '-0.336', '10.794 b', '68.7%', '-0.185'],
          ['**Generic Empty Lane**', '9.882 b', '67.8%', '-0.263', '10.409 b', '66.3%', '-0.200'],
        ],
      },
    ],
    inPractice: [
      'When a lane reaches an Animal at distance 2 or greater, blind-scout that lane before considering an empty lane.',
      'Aim through both center (2, 2) and a distant Animal when aligned: this captures 93.6%–94.6% of board-optimal information and tests The Earthquake (49).',
      'After a dud through a non-adjacent Animal, cross off Attack, Fire (on open lanes), Sleep, Toxic, Mask, Teleport Other, Time Warp, and matching species deaths.',
      'Account for two exceptions on a dud: Shrimp Cocktail (5) fizzles at 5/5 Health, and Finish Off (10) triggers only on injured Animals.',
    ],
    traceIds: ['wand_sampling', 'effects', 'turn_basics'],
  },
  {
    id: 'scout-avoid-3wall-niche',
    slug: 'scout-avoid-3wall-niche',
    phase: 'Scouting',
    title: 'Never Blind-Scout a 1-Tile East 3-Wall Niche',
    rule: 'On empty lanes at full 5/5 Health, fire through the center tile or into an East L-corner instead of a 1-tile three-walled niche.',
    headlineStat: '-1.27 to -1.30 bits lost',
    whyItWorks: [
      'Empty-lane scouting exists only to uncover useful tools and rule out backfires in fewer wasted Charges, not to reveal every slot for its own sake. Once a Wand’s main role is clear, save its Charges for actual threats.',
      'When you do spend a spare Charge on an empty lane, standing directly outside a 1-tile East 3-wall niche yields the lowest test efficiency (EIG) of any empty-lane option.',
      'A 1-tile U-niche disables three commoner Effects at once. Zero perpendicular open edges disable Reflection (42). Walling the niche mouth would disconnect the Zone, disabling Build (30). Zero 0-wall tiles disable Thorns (33).',
      'Probing Hidden Treasure (9.76%) forfeits 34.67% combined trigger mass across Reflection, Build, and Thorns. Even counting manual dud elimination of Hidden Treasure (+0.18 bits max), the net loss exceeds 1.1 bits versus an East L-corner.',
    ],
    proofBlocks: [
      {
        type: 'board',
        caption:
          'East L-corner versus 1-tile East 3-wall niche. Top row: open lane into an L-corner keeps Build, Thorns, Reflection, and Strong Right Arm active. Bottom row: walls North and South of (4, 3) create a 3-wall dead end.',
        cells: [
          ['.', '.', 'W', '→', '┐'],
          ['.', '.', '.', '.', '↓'],
          ['.', '.', '.', '.', '.'],
          ['.', '.', '.', 'W', '×'],
          ['.', '.', '.', '.', '.'],
        ],
        walls: [
          [4, 3, 'north'],
          [4, 3, 'south'],
        ],
        legend: [
          '┐ — East L-corner at (4, 0): 10.61–10.78 bits; tests Reflection, Build, Thorns, and East border',
          '× — 1-tile East 3-wall U-niche at (4, 3): 9.31–9.51 bits; loses 1.27–1.30 bits',
        ],
      },
      {
        type: 'table',
        caption: 'Probability mass sacrificed by blind-scouting a 1-tile East 3-wall niche.',
        headers: ['Effect Tested or Disabled', 'Per-Wand Frequency', '1-Tile 3-Wall Niche', 'East L-Corner'],
        rows: [
          ['[[effect:30]] **Build (30)**', '12.73%', 'Disabled (disconnects tile)', 'Active'],
          ['[[effect:42]] **Reflection (42)**', '11.65%', 'Disabled (no perpendicular open edge)', 'Active'],
          ['[[effect:33]] **Thorns (33)**', '10.29%', 'Disabled (no 0-wall tile on Beam)', 'Active (on open approach)'],
          ['[[effect:37]] **Hidden Treasure (37)**', '9.76%', 'Active (+0.18 bits max dud info)', 'Not tested'],
          ['**Net Expected Info Gain**', '—', '**9.311 b (R1) / 9.509 b (R2)**', '**10.606 b (R1) / 10.776 b (R2)**'],
        ],
      },
    ],
    inPractice: [
      'At 5/5 Health with no safe Animal line, shoot through (2, 2) (10.82–11.17 bits) or into an East L-corner (10.61–10.78 bits).',
      'Probe a 3-wall niche with an unknown Wand only when firing from 2+ tiles back across an open 0-wall tile so Build (30) and Thorns (33) stay active.',
      'Once Hidden Treasure (37) is revealed on a Wand, farm every 3-wall niche in the Zone, especially before picking up the Key in Zone 4.',
    ],
    traceIds: ['wand_sampling', 'eff_o49_37_hidden_treasure', 'eff_o48_30_build'],
  },
  {
    id: 'scout-south-when-wounded',
    slug: 'scout-south-when-wounded',
    phase: 'Scouting',
    title: 'Pivot Empty-Lane Scouting South Below 5 Health',
    rule: 'Skip empty South and North scouts at 5/5 Health with full Charges; once Health drops below 5, make South your primary empty-lane scout.',
    headlineStat: '+0.985 bits, +0.151 HP',
    whyItWorks: [
      'Outer-wall Effects reveal only when they perform an action. At 5/5 Health with all five Wands at 1 Charge, firing South cannot trigger Earth Heal (16).',
      'Similarly, firing North into another charged column cannot trigger Energy (18) unless that column holds Savings (34). In Regime 1, empty South (9.809 b) and empty North (9.830 b) trail generic empty lanes.',
      'At 4/5 Health, firing South unlocks Earth Heal (16). Expected information jumps by +0.985 bits (9.809 → 10.794 b), while Health recovery (and Wizard Toxic cure) cuts expected HP loss nearly in half (-0.336 → -0.185 HP).',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Empty-lane scouting shift between full Health (Regime 1) and wounded 4/5 Health (Regime 2).',
        headers: ['Empty-Lane Direction', 'R1 EIG (5/5 HP)', 'R1 E[ΔHP]', 'R2 EIG (4/5 HP)', 'R2 E[ΔHP]', 'Shift (R1 → R2)'],
        rows: [
          ['**Center (2,2) Empty**', '10.822 b', '-0.359', '11.168 b', '-0.311', '+0.346 b'],
          ['**South Outer Wall**', '9.809 b', '-0.336', '**10.794 b**', '**-0.185**', '**+0.985 b / +0.151 HP**'],
          ['**East L-Corner**', '10.606 b', '-0.324', '10.776 b', '-0.319', '+0.170 b'],
          ['**Generic Open Lane**', '9.882 b', '-0.263', '10.409 b', '-0.200', '+0.527 b'],
          ['**North Wall (Charged Col)**', '9.830 b', '-0.330', '—', '—', 'Wait until col has 0 Charge'],
        ],
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'North Scouting Requires an Empty Column or the Cast Wand’s Own Column',
        paragraphs: [
          'Firing North tests Energy (18) only when the target column’s Wand can gain a Charge: it is at 0 Charges, it holds Savings (34), or you fire Wand x up column x (where its Charge drops 1 → 0 before Energy checks).',
          'Avoid blind North scouts into a different column at 1 Charge unless specifically testing Savings (34) on that column.',
        ],
      },
    ],
    inPractice: [
      'At 5/5 Health with all Wands charged, use (2, 2) or an East L-corner for empty-lane scouts instead of South.',
      'Once Health drops to 4/5 or lower, pivot empty-lane blind scouts South to test Earth Heal (16) and recover Health.',
      'When blind-scouting North, fire along an empty 0-Charge Wand’s column or the cast Wand’s own column so Energy (18) can trigger.',
    ],
    traceIds: ['wand_sampling', 'eff_o44_16_earth_heal', 'eff_o45_18_energy'],
  },
  {
    id: 'deduce-k6-and-top-heavy-skew',
    slug: 'deduce-k6-and-top-heavy-skew',
    phase: 'Scouting',
    title: 'Collapse Slots via the K6 Economy Clique',
    rule: 'Revealing any one of the six economy Effects rules out the other five on that Wand; revealing Time Warp or Teleport Other in slot 0 rules out all direct beam killers below it.',
    headlineStat: '207 HardBans, 3.34× top-heavy',
    whyItWorks: [
      'Wand slots are not independent draws. The Wand generator applies 207 directed HardBans and 44 SoftBans (1/3 survival weight each) during top-to-bottom sampling across slots 0–4.',
      'Six economy Effects — Energy (18), Duplicate (24), Lost Treasure (36), Hidden Treasure (37), The Pillar (38), and Golden (39) — form a complete mutually exclusive K6 clique. At most one can appear on any Wand.',
      'Additionally, 165 HardBans are asymmetric: early displacement Effects like Time Warp (27) and Teleport Other (21) ban 22 Effects below them, including all direct beam killers. High-in-degree killers become up to 3.34× top-heavy (Shrimp Cocktail).',
      'Across Wands 0–4, one shared cross-Wand copy counter creates a 28.6% left-to-right drift: cap-1 Effects drop in frequency across the tray (10.175% on Wand 0 → 7.266% on Wand 4).',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          '\\mathcal{C}_6 = \\{18,\\, 24,\\, 36,\\, 37,\\, 38,\\, 39\\} \\cong K_6 \\subset G_H, \\qquad \\mathbb{P}(e_k = e \\mid e \\notin \\{e_0,\\dots,e_{k-1}\\}) = \\mathbb{E}\\!\\left[\\frac{1}{|\\mathcal{P}_k|}\\right]',
        caption:
          'Every pair in the 6-Effect economy clique is mutually HardBanned. As earlier slots shrink the legal pool $|\\mathcal{P}_k|$, zero-in-degree Effects rise toward slot 4 while high-in-degree killers decay.',
      },
      {
        type: 'table',
        caption: 'Highest-impact directed HardBans and exact reverse lifts across 500,000 generated Wands.',
        headers: ['Forbidden Order (0%)', 'Permitted Reverse', 'Reverse Lift', 'Instant Deduction When Revealed High'],
        rows: [
          ['[[effect:35]] Collection (35) ⊀ [[effect:24]] Duplicate (24)', 'Duplicate ≺ Collection', '**2.028×**', 'Collection eliminates Duplicate on all lower slots.'],
          ['[[effect:36]] Lost Treasure (36) ⊀ [[effect:21]] Teleport Other (21)', 'Teleport Other ≺ Lost Treasure', '**1.946×**', 'Lost Treasure bans Teleport Other and Time Warp below it.'],
          ['[[effect:10]] Finish Off (10) ⊀ [[effect:4]] Password (4)', 'Password ≺ Finish Off', '**1.840×**', 'Finish Off bans Password below it; Password permits Finish Off.'],
          ['[[effect:5]] Shrimp Cocktail (5) ⊀ [[effect:28]] The Mirror (28)', 'The Mirror ≺ Shrimp Cocktail', '**1.813×**', 'All 10 conditional killers ban The Mirror and Drain below them.'],
          ['[[effect:48]] Expensive Kill (48) ⊀ [[effect:0]] Attack (0)', 'Attack ≺ Expensive Kill', '**1.808×**', 'Expensive Kill bans **14** killers and damage Effects below it.'],
          ['[[effect:27]] Time Warp (27) / [[effect:21]] Teleport Other (21)', 'Attack ≺ Time Warp', '**1.654×**', 'Each bans **22 Effects** below it, leaving zero direct beam killers.'],
          ['[[effect:24]] Duplicate (24) ⊀ [[effect:25]] Drain (25)', '[[effect:22]] Sleep (22) permits Drain', '—', 'Duplicate HardBans Drain below it; Sleep permits Drain.'],
        ],
      },
      {
        type: 'callout',
        tone: 'rule',
        title: 'Cross-Wand Copy Caps',
        paragraphs: [
          'Active Wands 0–4 share `cross_counts`: Attack (0) caps at **3**, 10 unique Effects (Password, Rooster Death, Duplicate, Drain, Time Warp, The Exit, Thorns, Identify, Forget, The Earthquake) cap at **1**, and the other 39 cap at **2**.',
          'Sequential sampling across Wands 0–4 cuts cap-1 frequency by **28.6% relatively** (10.175% on Wand 0 → 7.266% on Wand 4), while Attack climbs (7.48% → 8.61%). Personal Wand (`wands[5]`) and Forget (47) ignore `cross_counts`.',
        ],
      },
    ],
    inPractice: [
      'Once any member of {Energy, Duplicate, Lost Treasure, Hidden Treasure, The Pillar, Golden} reveals on a Wand, stop testing that Wand for the other five.',
      'When Time Warp (27) or Teleport Other (21) appears in slot 0 or 1, treat lower slots as utility, terrain, or modifiers rather than direct beam killers.',
      'Scout Wand 0 and Wand 1 first when hunting cap-1 Effects such as Duplicate, Time Warp, Thorns, or The Earthquake.',
      'Before using a Book or Haruspex, remove already-revealed cap-1 Effects from the remaining four active Wands.',
    ],
    traceIds: ['wand_sampling', 'adv_eff_tp_then_forget', 'P4'],
  },
  {
    id: 'golden-forget-terminal-slot',
    slug: 'golden-forget-terminal-slot',
    phase: 'Scouting',
    title: 'Check Slot 4 Before Forget-Fishing for Golden (39)',
    rule: 'Only use Forget (47) or Haruspex +2 to re-roll slots 0–3 for Golden (39) when slot 4 holds one of the 19 Golden-unlocking kill Effects (excluding Rooster Death).',
    headlineStat: '31.11% eligible, 68.89% = 0%',
    whyItWorks: [
      'When re-rolling slot y via `sample_slot`, the v1.10 engine checks whether a qualifying kill Effect sits below slot y. However, it overwrites `allow_golden` on each loop iteration instead of OR-ing it.',
      'Because `i = 4` is always the final iteration, `slots[4]` unconditionally overwrites slots 1, 2, and 3. A Wand with Attack in slot 1 and Fire in slot 2 still has 0.000% Golden odds if `slots[4]` is Wrap or Protect.',
      'Because 13 of the 19 Effects in `GOLDEN_UNLOCK` are top-heavy killers depleted at slot 4, 68.89% of fresh Wands have strictly 0.000% Golden re-roll probability.',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          '\\text{Golden}(39) \\in \\mathcal{P}_y \\iff (y < 4) \\;\\land\\; \\big(\\text{slots}[4] \\in \\mathcal{G}\\big), \\qquad |\\mathcal{G}| = 19',
        caption:
          'Qualifying bottom-slot set $\\mathcal{G} = \\{0,1,2,3,4,5,7,8,10,11,12,13,14,26,28,29,33,48,49\\}$ (Rooster Death 9 is excluded because Roosters already drop Treasure).',
      },
      {
        type: 'code',
        caption: 'Exact v1.10 `sample_slot` overwrite rule (used by Forget, Haruspex +2, Trash Rod +73, and Wand Forget).',
        code: `allow_golden = false
for i in (y + 1)..5:
    // Overwrites allow_golden on each pass instead of OR-ing:
    allow_golden = (slots[i] in GOLDEN_UNLOCK)
// Final pass i == 4 dictates the result:
// equivalent to (y < 4) && (slots[4] in GOLDEN_UNLOCK)`,
      },
      {
        type: 'table',
        caption: 'Exact per-slot probability of rolling Golden (39) via `sample_slot` on fresh Wands.',
        headers: ['Wand Class', 'Share of Wands', 'Slot 0', 'Slot 1', 'Slot 2', 'Slot 3', 'Slot 4'],
        rows: [
          ['**`slots[4]` ∈ `GOLDEN_UNLOCK`**', '**31.11%**', '1.730%', '1.792%', '1.813%', '1.864%', '0.000%'],
          ['**`slots[4]` ∉ `GOLDEN_UNLOCK`**', '**68.89%**', '**0.000%**', '**0.000%**', '**0.000%**', '**0.000%**', '**0.000%**'],
        ],
      },
    ],
    inPractice: [
      'Inspect `slots[4]` before spending Forget (47) or Haruspex +2 to fish for Golden (39). If `slots[4]` is a utility, modifier, or Rooster Death (9), do not fish.',
      'Use Additional (29), Thorns (33), and Toxic (26) as Golden anchors; Additional skews strongly toward slot 4.',
      'When `slots[4]` is outside `GOLDEN_UNLOCK`, re-rolling slots 0–3 cannot produce Golden, slightly raising odds of Duplicate, Attack, or Teleport.',
      'Never re-roll `slots[4]` itself for Golden: `y == 4` executes zero loop iterations and gives 0.000%.',
    ],
    traceIds: ['wand_o38_g2_w1_k00', 'wand_o38_g3_w1_k00', 'wand_o38_g4_w1_k00'],
  },
  {
    id: 'energy-self-recharge-and-last-charge-left-root',
    slug: 'energy-self-recharge-and-last-charge-left-root',
    phase: 'Scouting',
    title: 'Energy (18) Column Self-Recharge',
    rule: 'Fire a 1-Charge Energy Wand North in its own column to loop 1 → 0 → 1 Charges indefinitely, and fire a Left Root Wand West as your final active Charge to cancel Root completely.',
    headlineStat: '1 → 0 → 1 loop, 0% root',
    whyItWorks: [
      'Both techniques follow from one engine timing rule in `step_cast`: Phase 0 decrements the cast Wand’s Charge before Phase 2c evaluates outer-wall Effects.',
      'When 1-Charge Wand k holds Energy (18) and hits column k’s North border, Phase 0 drops Wand k (1 → 0) and Phase 2c recharges column k (0 → 1). Companion Effects on Wand k repeat every turn.',
      'When Left Root (19) hits the West border, Phase 2c checks whether any active Wand in `wands[0..5]` still holds at least 1 Charge. If the cast spent your final active Charge, Left Root skips rooting and stays hidden.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact Phase 0 vs. Phase 2c ordering in `step_cast` for Energy (18) and Left Root (19).',
        code: `// Phase 0 (start of cast):
wands[wand_idx].charges -= 1     // Wand 2 drops 1 -> 0 first

// Phase 2c (outer-wall Effects, after Beam trace):
Effect::Energy =>
    if let Some(col) = beam.north_hit_col && col < 5:
        recharge_wand(&mut wands[col])  // col == 2 sees 0 -> 1

Effect::LeftRoot =>
    if beam.hit_outer(West)
        && wands[0..5].any(|w| w.charges > 0):
            wizard.rooted_wand = wand_idx  // skipped at 0 active`,
      },
      {
        type: 'board',
        caption:
          'Column-2 self-recharge loop: casting 1-Charge Wand 2 (Energy) North along column x = 2 drops 1 → 0 then recharges 0 → 1 while executing every other slot on Wand 2.',
        cells: [
          ['.', '.', '★', '.', '.'],
          ['.', '.', 'F', '.', '.'],
          ['.', '.', '↑', '.', '.'],
          ['.', '.', 'W', '.', '.'],
          ['.', '.', '.', '.', '.'],
        ],
        legend: [
          '★ — North outer border in column x = 2 (matching Wand 2’s index)',
          'F — Frog hit repeatedly along column 2 while Wand 2 refreshes 1 → 0 → 1',
          'W — Wizard standing in column 2 casting Wand 2 North',
        ],
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'Two Personal Wand Exceptions',
        paragraphs: [
          'Energy (18) recharges only active Wands 0–4 (`col < 5`). Personal Wand (`wands[5]`) can recharge active Wands 0–4 by hitting their columns, but never recharges itself.',
          'Left Root (19) checks only `wands[0..5]` and ignores Personal Wand. Spending your final active Charge West cancels Left Root even when Personal Wand still holds Charges.',
        ],
      },
    ],
    inPractice: [
      'When Energy (18) reveals on Wand k, check its other four slots: casting North in column k repeats Attack, Control, Protect, or Utility slots every turn (with Savings, c → c−1 → c preserves stacks up to 6).',
      'Use Reflection (42) or Wrap (41) angles: Energy reads the last North border touched along the Beam, so reflected East or West casts into column k’s North border still self-recharge Wand k.',
      'When firing a known Left Root (19) Wand West, spend your other active Wands first so Left Root is your final active Charge and does not root the Wizard.',
    ],
    traceIds: ['eff_o45_18_energy', 'eff_o45_19_left_root', 'b2_eff34_cap_energy_chg5'],
  },

  // =========================================================================
  // PHASE 2: Combat & AI (6)
  // =========================================================================
  {
    id: '3hp-blind-fire-crossover-and-1hp-lizard',
    slug: '3hp-blind-fire-crossover-and-1hp-lizard',
    phase: 'Combat',
    title: 'Blind-Fire at 3+ Health, Melee Below 3 Health',
    rule: 'At 2+ Health, melee Shrimps, Ghosts, and Lizards, and blind-fire Frogs and Roosters; at 1 Health beside a healthy Lizard, blind-fire along an open lane instead of wall-backed.',
    headlineStat: '3 HP flip, 62.49% at 1 HP',
    whyItWorks: [
      'Across 50,000 fresh-Wand casts per species, point-blank blind-fire versus melee exhibits an exact break-even at 3 Health.',
      'Against 1-HP Shrimps and cornered Ghosts, melee costs 0 HP; blind-firing loses -0.64 to -0.71 expected HP due to duds, Explosion, and New Shrimp. Against 2-HP Lizards (1 melee damage), blind-firing still loses -0.255 HP open and -0.167 HP wall-backed.',
      'At 3 HP (Frog, 2 melee damage) and 4 HP (Rooster, 3 melee damage), blind-firing turns net positive (+0.072/+0.165 HP Frog; +0.336/+0.419 HP Rooster). Roosters also carry 0.00% upward-Polymorph risk.',
      'At 1 Health beside a 2-HP Lizard, melee has 0.00% survival. Open-lane blind-firing achieves 62.49% survival versus 56.86% wall-backed because a Wall behind the target adds 10.63% Explosion (3) self-kill.',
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
          ['[[animal:0]] **Shrimp (1)**', '19.82%', '62.58%', '**-0.712 HP**', '30.27%', '57.08%', '**-0.641 HP**', '**ALWAYS MELEE**'],
          ['[[animal:1]] **Ghost (1)**', '19.13%', '67.64%', '**-0.639 HP**', '29.58%', '61.81%', '**-0.579 HP**', '**MELEE / CORNER**'],
          ['[[animal:2]] **Lizard (2)**', '11.69%', '62.49%', '**-0.255 HP**', '18.08%', '56.86%', '**-0.167 HP**', '**MELEE (HP ≥ 2); OPEN CAST AT 1 HP**'],
          ['[[animal:3]] **Frog (3)**', '11.33%', '62.67%', '**+0.072 HP**', '17.02%', '57.12%', '**+0.165 HP**', '**BLIND-FIRE**'],
          ['[[animal:4]] **Rooster (4)**', '10.10%', '62.04%', '**+0.336 HP**', '15.74%', '56.27%', '**+0.419 HP**', '**ALWAYS BLIND-FIRE (0.00% Poly+)**'],
        ],
      },
      {
        type: 'callout',
        tone: 'warning',
        title: 'Two Combat Boundary Cases',
        paragraphs: [
          'At 4/5 Health against a point-blank Shrimp, Shrimp Cocktail (5) raises 1-cast kills (19.82% → 25.21%), yet net Health delta stays **-0.604 HP** versus 0-HP melee. Melee adjacent Shrimps even when wounded.',
          'At 1/5 Health beside an adjacent Lizard, avoid wall-backed blind casts when an open lane is reachable: wall-backed Explosion (3) adds a **10.63%** self-kill rate, cutting survival from 62.49% down to **56.86%**.',
        ],
      },
    ],
    inPractice: [
      'Melee adjacent Shrimps, cornered Ghosts, and healthy Lizards whenever Wizard Health is 2 or higher.',
      'Blind-fire adjacent Frogs (3 HP) and Roosters (4 HP); at 2+ Health, prefer wall-backed angles so Exact Target (13) and Debris (2) add +0.09 expected HP.',
      'At 1 Health beside a 2-HP Lizard, abandon melee (0%) and cast along an open lane (62.49% survival) rather than wall-backed (56.86%).',
      'Treat Roosters as zero-risk Polymorph (23) targets because every other species has strictly lower Health (1–3).',
    ],
    traceIds: ['effects', 'turn_basics', 'wand_sampling'],
  },
  {
    id: 'bipartite-parity-stall',
    slug: 'bipartite-parity-stall',
    phase: 'Combat',
    title: 'Burn One Dud Charge on Even Parity',
    rule: 'Before closing on a Lizard or Frog, check whether both actors share checkerboard color; if so, burn one dud Charge or non-Instant Artifact at graph distance 2 instead of stepping adjacent.',
    headlineStat: '1,258 / 1,258 save 1.00 HP',
    whyItWorks: [
      'Cinco Paus has no wait Action, and every orthogonal step flips tile color $(x + y) \\bmod 2$. When both the Wizard and a pursuing Foe move one tile, both flip color together and relative parity never changes.',
      'No Wall layout or detour can fix matching (even) parity by walking. Walking into an even-parity Lizard hands it the first hit, increasing Lizard melee damage (1 → 2) and Frog damage (2 → 3).',
      'Exactly 46.49% of Lizards and Frogs spawn on even parity. Burning one harmless Charge or non-Instant Artifact at graph distance 2 holds the Wizard stationary while the Foe steps into d = 1 without attacking.',
      'Across 1,258 procedural even-parity duels, stalling once at d = 2 saved 1.00 Health in 1,258 / 1,258 cases (100.00%).',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          '\\chi(x, y) = (x + y) \\bmod 2, \\qquad p_{t+1} = p_t \\oplus (\\Delta\\chi_W \\oplus \\Delta\\chi_A)',
        caption:
          'Pure movement sets $\\Delta\\chi_W = 1$ and $\\Delta\\chi_A = 1$, so $\\Delta\\chi_W \\oplus \\Delta\\chi_A = 0$ and parity $p_t$ is strictly conserved across any Wall topology.',
      },
      {
        type: 'board',
        caption:
          'Even-parity duel at graph distance 2 (Wizard and Lizard both on color 1). Stepping onto color 0 at (2, 2) lets the Lizard hit first (2 damage). Burning 1 dud Charge at (1, 2) pulls the Lizard onto color 0 so the Wizard strikes first (1 damage).',
        cells: [
          ['0', '1', '0', '1', '0'],
          ['1', '0', '1', '0', '1'],
          ['0', 'W', '0', 'L', '0'],
          ['1', '0', '1', '0', '1'],
          ['0', '1', '0', '1', '0'],
        ],
        legend: [
          '0 / 1 — Checkerboard parity (x + y) mod 2',
          'W — Wizard on color 1 at (1, 2), distance 2 from Lizard',
          'L — Lizard on color 1 at (3, 2); stall 1 turn to pull it onto color 0',
        ],
      },
      {
        type: 'table',
        caption: 'Complete classification of legal parity-flip operators ($\\Delta\\chi_W \\oplus \\Delta\\chi_A = 1$).',
        headers: ['Parity-Flip Mode', 'Legal In-Game Operators'],
        rows: [
          [
            '**Wizard Stalls ($\\Delta\\chi_W = 0,\\; \\Delta\\chi_A = 1$)**',
            'Cast any non-Instant, non-odd-Teleport Wand (including a dud); activate any non-Instant Artifact; melee a different adjacent Animal; even-length Teleport (20) or even-parity Permutation Sphere.',
          ],
          [
            '**Foe Stalls ($\\Delta\\chi_W = 1,\\; \\Delta\\chi_A = 0$)**',
            'Instant (44) free step; Foe Toxic (26) tick (4 → 0); Foe Eat Corpses (12) blood heal; Foe Shy (18) refusal; waking a sleeping Foe; ally-blocked Trapped stall.',
          ],
        ],
      },
    ],
    inPractice: [
      'Check $(x + y) \\bmod 2$ (matching vs. opposite tile color) before walking toward any Lizard, Frog, or Rooster.',
      'On matching colors, stop at graph distance 2 and spend a low-value Charge or non-Instant Artifact (Haruspex, Long Hand) so the Foe steps into your first strike, cutting Lizard damage -50% (2 → 1) and Frog damage -33% (3 → 2).',
      'Combine parity stalling with empty-lane scouting so one Charge simultaneously collects 10+ bits of Wand information and saves 1.00 Health.',
    ],
    traceIds: ['turn_basics', 'animal_ai'],
  },
  {
    id: 'ghost-instant-kill-tools',
    slug: 'ghost-instant-kill-tools',
    phase: 'Combat',
    title: 'Kill Uncornered Ghosts with Strong Right Arm',
    rule: 'Use armed Strong Right Arm or Sleep (22) to kill awake Ghosts in open rooms, carry Strong Right Arm through Zone Exits, and remember killed corpses still block Teleport and New Shrimp on the same cast.',
    headlineStat: '0 flee, persists across Zones',
    whyItWorks: [
      'Awake Ghosts normally flee onto a random open neighbor when bumped in melee, wasting turns against the 24-action reinforcement clock unless cornered. Two engine rules bypass Ghost fleeing.',
      'First, armed Strong Right Arm (from Effect 17 or any of the six Artifact Strong Arm upgrades) skips `try_ghost_flee` and deals lethal melee damage in open rooms. Strong Right Arm also persists across Zone Exits until triggered or until Zone 5 Victory.',
      'Second, sleeping Ghosts cannot flee, and Ghost-on-Ghost melee always kills directly. However, during a Wand cast, Phase 2b marks defeated Actors at 0 HP inside `killed_mask` without removing them until Phase 3 cleanup.',
      'Because Teleport (20) and New Shrimp (15) execute in Phase 2c, a Wand with [Attack, Teleport] kills the Foe on the final tile yet fizzles Teleport. [Teleport Other, Teleport] vacates the tile with no corpse and lands cleanly.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact `step_move` Strong Right Arm Ghost bypass and Phase 2c `killed_mask` corpse gate.',
        code: `// In step_move (Wizard bumping adjacent awake Ghost):
if strong_right_arm_wand >= 0:
    shuffle(ai_dirs)
    ghost_fled = false            // skips flee -> instant kill
else:
    ghost_fled = try_ghost_flee(target, wizard.position)

// In step_cast Phase 2c (before Phase 3 removes health == 0):
Effect::Teleport | Effect::NewShrimp =>
    if non_wizard_at(end).is_some() || killed_mask.contains(end):
        return false              // same-cast corpse still blocks`,
      },
      {
        type: 'table',
        caption: 'Exact Ghost instant-kill rules and Phase 2c corpse-blocking contrasts in v1.10.',
        headers: ['Setup / Interaction', 'Actual v1.10 Result', 'Why'],
        rows: [
          ['**Strong Right Arm + bump awake Ghost**', '**Instant kill (no flee)**', 'Bypasses `try_ghost_flee` completely; works in open rooms.'],
          ['**Strong Right Arm across Zone Exit**', '**Persists into next Zone**', 'Clears only on melee strike or new Game (after Zone 5 Victory).'],
          ['**Bump sleeping Ghost**', '**Instant kill (no flee)**', 'Sleeping Ghosts cannot flee Wizard or Friend attacks.'],
          ['**Hostile Ghost vs. Friendly Ghost**', '**Instant kill (no flee)**', 'Ghost-on-Ghost melee always kills directly (2 `ai_dirs` shuffles).'],
          ['**[Attack, Teleport] on 1-HP end tile**', '**Kills Foe; Teleport FIZZLES**', '`hp == 0` corpse stays in `killed_mask` until Phase 3 cleanup.'],
          ['**[Teleport Other, Teleport] on end tile**', '**Moves Foe; Teleport LANDS**', 'Teleport Other relocates living Foe in Phase 2b with no corpse.'],
        ],
      },
    ],
    inPractice: [
      'Hold armed Strong Right Arm for Ghosts, Frogs, or Roosters rather than spending it on a 1-HP Shrimp, or carry it through the Exit Door into the next Zone.',
      'Arm Strong Right Arm before entering a Secret Room (2.5 mean Ghosts + 1 Frog + 1 Rooster) for a guaranteed zero-cost opening kill.',
      'Cast Sleep (22) on open-room Ghosts when melee follow-up is available to delete them in one bump.',
      'Never rely on [Attack, Teleport] or [Lizard Death, Teleport] to land on a dying Foe’s tile; only [Teleport Other, Teleport] or [Time Warp, Teleport] clears the tile before Phase 2c.',
    ],
    traceIds: ['c5a_sra_melee_noncorner_ghost', 'c5b_sra_zone_exit_persist', 'c14d_wizard_melee_sleeping_ghost', 'c9', 'adv_eff_tpother_then_tp'],
  },
  {
    id: 'animais-vs-inimigos-safety',
    slug: 'animais-vs-inimigos-safety',
    phase: 'Combat',
    title: 'Keep Offensive Wands Clear of Friends or Scarecrow',
    rule: 'Assume every damaging or status Wand Effect hits your Friends and Scarecrow unless it is one of the four strictly Foe-only Effects: Password, The Mirror’s off-beam strike, Additional, or Expensive Kill.',
    headlineStat: 'Only 4 Foe-only Effects',
    whyItWorks: [
      'Most offensive Wand Effects in Cinco Paus specify "animais" (Animals), not "inimigos" (Foes). They target every non-Wizard actor on the Beam or splash zone, including charmed Friends and your Scarecrow.',
      'Only four Effects out of 50 check Foe alignment: Password (4), The Mirror (28)’s off-beam victim selection, Additional (29), and Expensive Kill (48).',
      'Attack, Fire, Debris, Explosion, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Sleep, Toxic, The Earthquake, and Haruspex +6 all damage or afflict both Friends and Scarecrows.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exact verified alignment split across all offensive, status, and Artifact damage sources.',
        headers: ['Target Scope', 'Exact Effects / Upgrades', 'Safe Around Friends & Scarecrow?'],
        rows: [
          [
            '**Strictly Foe-Only (inimigos)**',
            'Password (4), The Mirror (28) *(off-beam target)*, Additional (29), Expensive Kill (48)',
            '**YES** — skips Friends and Scarecrow.',
          ],
          [
            '**All Non-Wizard Actors (animais)**',
            'Attack (0), Fire (1), Debris (2), Explosion (3), Finish Off (10), Goliath (11), Odd and Even (12), Exact Target (13), Blood (14), Sleep (22), Toxic (26), The Earthquake (49), Haruspex +6',
            '**NO** — damages or afflicts Friends and Scarecrow.',
          ],
          [
            '**Species Deaths (5, 7, 8, 9)**',
            'Shrimp Cocktail (5), Lizard Death (7), Frog Death (8), Rooster Death (9)',
            '**NO for charmed same-species Friends** (skips Scarecrow).',
          ],
          [
            '**Scarecrow Special Cases**',
            'Mask (6), Polymorph (23), Duplicate (24), Time Warp (27), Mushrooms (6) *(without +54)*',
            'Skips Scarecrow (with +54, Mushrooms heals Wizard, Friends, and Scarecrow).',
          ],
        ],
      },
      {
        type: 'callout',
        tone: 'warning',
        title: 'The Mirror (28) Asymmetric Trigger Rule',
        paragraphs: [
          'The Mirror (28) checks Foe alignment only when selecting its off-beam victim, not its on-beam trigger. Firing The Mirror through a charmed Friend leaves your Friend unharmed while killing a hostile copy of that species off-beam.',
        ],
      },
    ],
    inPractice: [
      'Check Scarecrow and Friend Health before casting The Earthquake (49) or Haruspex +6 on (2, 2); both hit every non-Wizard actor on the board.',
      'Keep your Scarecrow out of Fire (1) perpendicular lanes and Debris (2) wall-adjacent splash tiles.',
      'Fire The Mirror (28) through charmed Friends to snipe hostile copies of that species safely.',
      'Use Additional (29) and Expensive Kill (48) freely around a frontline Scarecrow because both skip Friends and Scarecrows.',
    ],
    traceIds: ['b1_friendly_password', 'b1_friendly_mirror', 'b1_friendly_additional', 'b1_friendly_attack', 'd_art0_upg6_quake_center'],
  },
  {
    id: 'wave-bfs-ally-steering-and-phasewalls-melee',
    slug: 'wave-bfs-ally-steering-and-phasewalls-melee',
    phase: 'Combat',
    title: 'Steer Animals with Ally-Block Path Costs',
    rule: 'Use sleeping Foes (+55 cost) and awake Foes (+25 cost, +100 when adjacent) to detour pursuers, and stand directly across an inner Wall from a Phase Walls Foe because melee still requires an Open edge.',
    headlineStat: '+25 awake, +55 sleep, +100 adj',
    whyItWorks: [
      'Every Animal species uses the same weighted breadth-first pathfinder. Moving onto an empty tile costs +1, an awake ally costs +25, and a sleeping ally costs +55.',
      'Any ally directly adjacent to the moving Animal (d = 0) adds an extra +100 penalty (125 awake, 155 sleeping). Because +25 exceeds the longest open 5×5 detour (24), Animals detour around allies and prefer two awake allies (+50) over one sleeping ally (+55).',
      'Phase Walls (Trait 11) allows movement across inner Walls and Locks, with a cumulative tie-break favoring wall-crossing paths at d > 0. However, melee attacks and Pass-0 Wand suppression strictly require `WallKind::Open`.',
      'Standing directly across an inner Wall or Lock from a Phase Walls Foe is melee-safe for that turn: the Foe cannot strike across the Wall and must spend its turn phasing around.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exact unified weighted wave-BFS edge costs and Phase Walls (11) tie-break law.',
        headers: ['Tile / Edge Entered During BFS', 'Path Cost Added', 'Tactical Consequence'],
        rows: [
          ['**Empty tile**', '+1', 'Standard shortest path; Phase Walls adds -1 tie-break per Wall crossed at d > 0.'],
          ['**Awake ally (distance ≥ 1)**', '+25', 'Exceeds any open 5×5 detour (≤ 24), forcing Animals to route around allies.'],
          ['**Sleeping ally (distance ≥ 1)**', '+55', 'Costs more than **two awake allies (+50)**, sealing chokepoints like a Wall.'],
          ['**Directly adjacent ally (d = 0)**', '+100 extra (125 / 155)', 'Forces immediate movement away from adjacent blockers into open lanes.'],
          ['**Terminal melee edge into target**', '**Must be `WallKind::Open`**', 'Phase Walls (11) cannot melee across a Wall or Lock.'],
        ],
      },
      {
        type: 'board',
        caption:
          'Left: Wizard at (1, 1) behind an inner Wall from a Phase Walls Frog at (2, 1) is melee-safe because melee requires an Open edge. Right: sleeping Lizard at (3, 2) adds +55 BFS cost, steering the Shrimp around.',
        cells: [
          ['.', '.', '.', '.', '.'],
          ['.', 'W', 'F', '.', '.'],
          ['.', '.', '.', 'L', '.'],
          ['.', '.', '.', '.', 'S'],
          ['.', '.', '.', '.', '.'],
        ],
        walls: [[1, 1, 'east']],
        legend: [
          'W — Wizard at (1, 1) separated from (2, 1) by an inner Wall',
          'F — Phase Walls Frog at (2, 1): must spend a turn phasing around to an open-adjacent tile',
          'L — Sleeping Lizard at (3, 2) imposing +55 BFS cost that detours Shrimp',
        ],
      },
      {
        type: 'code',
        caption: 'Exact open-edge melee gate inside `try_single_actor` (enforced even when `phases == true`).',
        code: `// Adjacent melee check and BFS terminal target acceptance:
if edge_wall(h_walls, v_walls, cur, dir) == WallKind::Open
    && target_at(state, friendly, next).is_some():
        // Only Open edges attack; PhaseWalls relaxes movement only`,
      },
    ],
    inPractice: [
      'Cast Sleep (22) on a chokepoint Foe instead of killing it when trailing Foes follow behind: its +55 cost detours the pack onto longer paths or Thorns.',
      'Use inner Walls and Locks as one-turn melee shields against Phase Walls (11) Frogs and Roosters while lining up a Beam or Exit.',
      'Remember that standing across a Wall from a Phase Walls Foe does not suppress its Pass-0 Streak Wand; suppression requires `WallKind::Open`.',
      'Expect a Phase Walls Foe with equal-length routes around a corner to pick the route crossing Walls on steps 2+ (d > 0).',
    ],
    traceIds: ['z4_ai_15', 'z4_ai_16', 'fac_14', 'g005_t058', '3AWAKE_VS_1SLEEP_17E', 'task-7296'],
  },
  {
    id: 'escape-cloak-active-foe-filter-and-ghost-acted-mask',
    slug: 'escape-cloak-active-foe-filter-and-ghost-acted-mask',
    phase: 'Combat',
    title: 'Trigger Escape Cloak Only Against Active Foes',
    rule: 'Count only active open-adjacent Foes when relying on Escape Cloak (7) — never sleeping, entering, newly spawned, or Toxic-skipping Foes — and use Friends to kill any Ghost that already acted once this turn.',
    headlineStat: 'Active Foes only, max 1 flee/turn',
    whyItWorks: [
      'Escape Cloak (Artifact 7) evaluates `escape_cloak_check` after Hostile Pass-0 Streak Wands finish. It counts only Foes that are awake, on-board (not entering), open-adjacent across `WallKind::Open`, and not skipped.',
      'Newly summoned New Shrimps, duplicated Foes, Foes ticking Toxic (4 → 0), woken Foes, and Foes that cast in Pass 0 are all excluded. Standing beside one Frog and one fresh New Shrimp leaves Escape Cloak inactive.',
      'Ghost fleeing obeys one unified `acted_mask` rule: an awake Ghost flees non-Ghost melee only if it has not completed an action this turn. Moving, attacking, Pass-0 casting, Toxic skipping, waking, or fleeing once all set `acted_mask`.',
      'Therefore a Ghost can flee at most once per turn. Any Foe Ghost that moves or wakes during the Foe phase cannot flee a Friend’s melee attack during the following Friend phase.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exact Escape Cloak (7) active-Foe filter (`escape_cloak_check` runs after Foe Pass 0, when Protect is inactive).',
        headers: ['Adjacent Entity Beside Wizard', 'Counts Toward 2-Foe Trigger?', 'Reason in Engine'],
        rows: [
          ['**Awake ready Foe across Open edge**', '**YES**', 'Passes all checks; reflects 1 dmg in actor order (0 `ai_dirs` shuffles).'],
          ['**Fresh New Shrimp / Duplicate Foe**', '**NO**', 'In `skip_mask` on its spawn turn.'],
          ['**Poisoned Foe rolling `tc` = 4 → 0**', '**NO**', 'In `toxic_triggered_mask` (skips action and takes deferred Toxic dmg).'],
          ['**Foe that fired Pass-0 Streak Wand**', '**NO**', 'Added to `skip_turn` after firing its Streak Wand.'],
          ['**Sleeping Foe or entering Door Frog**', '**NO**', '`asleep == true` or `entering == true`.'],
          ['**Foe behind Wall / Lock (even Phase Walls)**', '**NO**', 'Check requires `WallKind::Open`.'],
          ['**Active Foe ALSO adjacent to Scarecrow**', 'Counts for trigger, **does NOT reflect**', 'Redirects attack onto higher-priority Scarecrow instead.'],
        ],
      },
      {
        type: 'code',
        caption: 'Unified `acted_mask` Ghost flee rule and Symmetric Sleeping Wake Law (`ai.rs`).',
        code: `// Non-Ghost meleeing Ghost t:
can_flee = !t.asleep && !acted_mask.contains(t)
// Move, wake, Toxic 4->0, EatCorpses, Pass-0 Wand, or flee
// all set acted_mask. Only exception: Foe Ghost yielding to
// an awake non-Ghost Friend leaves acted_mask unset.

// Sleeping wake check (symmetric, including sleeping Ghosts):
wakes_up = open_adjacent_to_any(
    opposing_actor where !other.asleep && other.kind != Ghost
)`,
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'Ghost Sleep-Wake Asymmetry',
        paragraphs: [
          'An awake Ghost never wakes a sleeping opponent (`other.kind != Ghost`), so a sleeping Foe remains asleep beside a Friendly Ghost.',
          'Conversely, a sleeping Ghost wakes when open-adjacent to any awake non-Ghost opponent (Wizard, Scarecrow, or Animal). Waking sets `acted_mask = 1`, preventing it from fleeing a Friend on that same turn.',
        ],
      },
    ],
    inPractice: [
      'Before banking on Escape Cloak (7), verify both adjacent Foes are awake, on-board, not newly spawned, not at `tc = 4`, and did not spend Pass 0. Watch for Pass-0 Wand Discard Artifact popping Escape Cloak before it checks.',
      'Avoid placing a Scarecrow open-adjacent to a Foe you intend to reflect with Escape Cloak +61 (Golden), because the Foe targets the Scarecrow instead.',
      'Pair two charmed non-Ghost Friends (or wake a sleeping Foe Ghost before your Friend acts): once a Ghost moves, wakes, or flees once on a turn, the next non-Ghost Friend kills it directly.',
    ],
    traceIds: ['stk_02', 'stk_07', 'g1_Turn9', 'fac_01', 'fac_02', 'fac_07', 'live_T33', 'S7', 'S8'],
  },

  // =========================================================================
  // PHASE 3: Economy & Zones (6)
  // =========================================================================
  {
    id: 'reserve-cap10-and-timewarp-overflow',
    slug: 'reserve-cap10-and-timewarp-overflow',
    phase: 'Economy',
    title: 'Reserve the 10-Treasure Cap for Duplicate Chests',
    rule: 'When holding Duplicate (24) with a floor Chest, spend your 10-Treasure per-Zone budget copying the Chest before random drops; at 10/10, Time Warp (27) spare Roosters or Chests into the next Zone.',
    headlineStat: '2.22×–2.50×, +50 pts/Zone ceiling',
    whyItWorks: [
      'Each Zone enforces one shared cap of `MAX_EXTRA_TREASURES = 10`, resetting to 0 upon exiting the Zone or entering a Secret Room. Roosters, Golden, Duplicate on Items, Lost Treasure, Hidden Treasure, The Pillar, and Artifact spawns all share this counter.',
      'A random `extra_deck` drop pays 2.00 mean pts (Stages 1–2) or 2.25 pts (Stage 3). Casting Duplicate (24) on a floor Chest pays +5.00 deterministic points per cap slot — a 2.22×–2.50× multiplier with a +50-point per-Zone ceiling.',
      'At 10/10, killing a Rooster drops zero Treasures and Golden neither drops nor reveals. Casting Time Warp (27) on excess Roosters or Chests moves them into the next Zone’s fresh 0/10 counter, including across Zone 5 Victory.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Expected Score per extra-Treasure cap slot (out of 10 per Zone) and cap-overflow recovery.',
        headers: ['Source Using 1 Cap Slot', 'Deterministic / Mean Value', 'Multiplier vs. Random Drop', 'Behavior at 10/10 Cap'],
        rows: [
          ['[[effect:24]] **Duplicate (24) on a [[item:4]] Chest**', '**+5.00 pts**', '**2.22× – 2.50×**', 'Stops copying Items (0 pts).'],
          ['**Random `extra_deck` drop (Stage 3)**', '2.25 pts *(Gem = 2.00)*', '1.00×', 'Silent dud (0 pts; Golden stays hidden).'],
          ['**Random `extra_deck` drop (Stages 1–2)**', '2.00 pts', '1.00×', 'Silent dud (0 pts).'],
          ['[[animal:4]] **Kill Rooster at 10/10 Cap**', '**0.00 pts**', '0.00×', 'Drops nothing on death.'],
          ['[[effect:27]] **Time Warp (27) Rooster or Chest**', '**+2.25 to +5.00 pts**', 'Deferred to next 0/10 Zone', 'Carries into next Zone (or Game k+1 Zone 1).'],
        ],
      },
      {
        type: 'code',
        caption: 'Shared `MAX_EXTRA_TREASURES = 10` gate checked by Rooster drops, Golden, Duplicate, and Treasure Effects.',
        code: `// Resets to 0 on exit_zone() or enter_secret_door():
const MAX_EXTRA_TREASURES = 10

// Checked by Rooster death, Golden (39), Duplicate (24) on
// Items, Lost/Hidden Treasure, The Pillar, and Artifacts:
if extra_treasures_spawned < MAX_EXTRA_TREASURES
    && tile has no Item:
        spawn_item()
        extra_treasures_spawned += 1`,
      },
    ],
    inPractice: [
      'Track `extra_treasures_spawned` whenever holding Duplicate (24), Golden (39), or Mushrooms +53.',
      'With both a floor Chest and Duplicate (24) (especially alongside Energy or Recharge Lantern), exhaust Chest copies before firing Lost Treasure, Hidden Treasure, The Pillar, or Golden kills.',
      'At 10/10 in a Zone, cast Time Warp (27) on surviving Roosters instead of killing them so their drops land on a fresh 0/10 counter.',
      'Position a Chest with an open item-free perpendicular tile because Duplicate (24) checks [+90° CW, -90° CCW] relative to local post-Reflection Beam direction.',
    ],
    traceIds: ['c1_cap9_golden', 'c1_cap10_golden', 'c1_cap10_duplicate', 'c1_cap10_rooster_drop', 'c1_cap10_zone_exit_reset'],
  },
  {
    id: 'card-count-extra-deck',
    slug: 'card-count-extra-deck',
    phase: 'Economy',
    title: 'Count the 5-Bag Deck for Guaranteed Chests',
    rule: 'Count every extra Treasure drop in cycles of 5: after four non-Chests in a bag, save Long Hand +12 (Riches) or Duplicate (24) for the 100% Chest on draw 5; after two Chests in one bag, stop farming that bag.',
    headlineStat: '25% → 100%, 5× lower variance',
    whyItWorks: [
      'Extra Treasures (Roosters, Golden, Treasure Wands, Artifact drops, and Secret Room locked Treasures) draw from a shuffled 5-item bag (`extra_deck`) rather than i.i.d. rolls.',
      'Each refill picks one uniform wildcard X from {Gem, Potion, Book, Chest} and shuffles [X, Gem, Potion, Book, Chest]. Marginal Chest odds remain 25%, yet 5-draw variance drops 5× (80%) and every bag holds 1 or 2 Chests.',
      'After four non-Chest drops in a bag, draw 5 is 100.00% Chest — ideal for Long Hand +12 (+10 pts) or Duplicate (24). After two Chests in one bag, remaining draws have 0.00% Chest odds.',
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
        caption: 'Exact Bayesian Chest counting table inside one 5-item `extra_deck` bag.',
        headers: ['Draws Seen (m)', 'Chests Seen (k)', 'P(Next = Chest)', 'E[Next] (Stg 1–2)', 'E[Next] (Stg 3)', 'Actionable Signal'],
        rows: [
          ['0', '0', '**25.00%**', '2.000 pts', '2.250 pts', 'Fresh 5-bag baseline.'],
          ['1', '0', '**30.00%**', '2.200 pts', '2.433 pts', 'Slightly Chest-rich.'],
          ['1', '1', '**10.00%**', '1.400 pts', '1.700 pts', 'Chest-depleted.'],
          ['2', '0', '**38.10%**', '2.524 pts', '2.730 pts', 'Elevated Chest equity.'],
          ['2', '2', '**0.00%**', '1.000 pts', '1.333 pts', '**Zero Chests remain in this 5-bag.**'],
          ['3', '0', '**53.85%**', '3.154 pts', '3.308 pts', 'Over half chance of Chest.'],
          ['4', '0', '**100.00%**', '**5.000 pts**', '**5.000 pts**', '**Guaranteed [[item:4]] Chest next — feed Long Hand +12 (+10) or Duplicate.**'],
          ['4', '1', '**14.29%**', '1.571 pts', '1.857 pts', '1/7 chance of wildcard 2nd Chest.'],
        ],
      },
    ],
    inPractice: [
      'Exclude main-Zone locked Treasures from your 5-bag tally because they draw from the separate per-Game `zone_deck` ([Gem, Potion, Book, Book, Chest]).',
      'At 3 or 4 non-Chests in the current bag (53.85% → 100.00%), trigger the next drop on an open tile where Duplicate (24) or Long Hand +12 can harvest the Chest.',
      'After observing 2 Chests inside one 5-bag, stop spending Gems or Health on extra drops until the bag cycles.',
      'Remember Mushrooms +53 and +55 pop multiple entries at once; on a fresh or Chest-rich bag, Mushrooms +53 guarantees at least one Chest.',
    ],
    traceIds: ['oracle_043b', 'c3c_5gem_5maxed_opt2', 'b2_secret_enter_chest'],
  },
  {
    id: 'zone4-key-sequencing',
    slug: 'zone4-key-sequencing',
    phase: 'Economy',
    title: 'Sequence Zone 4 Casts Around Key Pickup',
    rule: 'Sequence Zone 4 around Lock collapse: cast Hidden Treasure (37) before picking up the Key while 3-wall niches peak, and cast The Pillar (38) after picking up the Key once vanishing Locks isolate Walls.',
    headlineStat: '3.98 Locks, -48.8% niches',
    whyItWorks: [
      'Zones 3 and 4 share the densest Wall seed (0.375 H, 0.375 V), then run a shortcut pass on inner Walls whose sides have detour distance ≥ 5. Zone 3 deletes half of those Walls.',
      'Zone 4 instead converts those detour Walls into purple Locks (repeating until at least one shortcut Lock exists), averaging 3.98 Locks per room — nearly triple any other Zone.',
      'Picking up Zone 4’s Key removes all 3.98 Locks simultaneously. Three-wall niches drop by -48.8% (5.10 → 2.61), erasing half of Hidden Treasure’s targets, while former Lock-adjacent Walls become isolated pillars for The Pillar (38).',
      'That same collapse makes Zone 4 the shortest optimal loot tour in the game (15.95 actions, +8.05 Frog margin).',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Zone 4 Lock-Collapse topology shift across 10,000 generated Zone 4 rooms (compared with Zone 3).',
        headers: ['Topological Metric', 'Zone 4 (Before Key)', 'Zone 4 (After Key)', 'Zone 3 Comparison'],
        rows: [
          ['**Mean Purple Locks**', '**3.98 Locks**', '0.00 Locks', '1.30 Locks'],
          ['**Mean 3-Wall Niches (Hidden Treasure)**', '**5.10** *(99.89% ≥ 1)*', '**2.61** (*-48.8%*)', 'Lower (open shortcuts)'],
          ['**Isolated Inner Walls (The Pillar)**', '**49.12%** *(0.67 mean — trough)*', 'Rises sharply on unlock', '**86.07%** *(1.75 mean — peak)*'],
          ['**Optimal Full Loot Tour T***', '—', '**15.95 actions (+8.05 margin)**', '17.36 actions (+6.64 margin)'],
        ],
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'Zone 4 Post-Unlock Tour',
        paragraphs: [
          'Zone 4’s 3.98 purple Locks provide 5.10 mean 3-wall niches before unlock, then vanish together on Key pickup (only 2.50% exceed 24 walking steps, safer than Zones 2, 3, and 5).',
          'Hidden Treasure (37) counts purple Locks as blocking edges (`WallKind != Open`), whereas The Pillar (38) requires a solid inner Wall with zero perpendicular Walls or Locks at either endpoint.',
        ],
      },
    ],
    inPractice: [
      'In Zone 4 with Hidden Treasure (37) or Haruspex +1, avoid touching the Key until you farm the 3-wall niches bordered by Locks.',
      'In Zone 4 with The Pillar (38) or Permutation Sphere +29, unlock the Zone first so vanishing Locks isolate adjacent inner Walls.',
      'Use Zone 3 as your primary The Pillar room (86.07% contain at least one isolated Wall, mean 1.75).',
    ],
    traceIds: ['levelgen', 'eff_o49_37_hidden_treasure', 'eff_o49_38_the_pillar'],
  },
  {
    id: 'zone2-secret-clock',
    slug: 'zone2-secret-clock',
    phase: 'Economy',
    title: 'Take Direct Loot Tours in Tight-Clock Rooms',
    rule: 'In Zone 2 and the Secret Room, trace Wizard → Key → Treasure → Exit on Turn 1 without speculative detours and budget explicitly for the 24-action reinforcement Frog.',
    headlineStat: '9.60% / 14.03% > 24 steps',
    whyItWorks: [
      'Every Zone grants 24 player Actions before the first reinforcement Frog enters through the Entrance Door (followed by intervals 20, 15, 10, 5, 5). Across 60,000 generated rooms, Zone 2 and the Secret Room are the tightest clocks.',
      'Zone 2 uses a vertical Wall bias (0.125 H, 0.375 V; mean 7.05 vertical Walls) with no shortcut pass. Serpentine North–South switchbacks push 9.60% of Zone 2 rooms past 24 pure walking steps (43.2% > 18).',
      'The Secret Room (0.375 H, 0.250 V; mean 10.52 Walls) averages 19.56 pure walking steps with 14.03% exceeding 24. Its clock initializes at 25, ticks to 24 when the modal closes, and pairs with 2.5 Ghosts, 1 Frog, and 1 Rooster.',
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
        caption: 'Procedural Room Atlas across 60,000 generated Zones (10,000 each for Zones 1–5 and Secret Room).',
        headers: ['Room', 'Wall Thresholds (H, V)', 'Mean Walls / Locks', 'Mean Tour T*', 'Margin vs. 24', '% > 24 Pure Steps'],
        rows: [
          ['**Zone 1**', '(0.125, 0.125)', '4.85 W, 1.83 L', '16.16', '+7.84', '0.87%'],
          ['**Zone 2**', '**(0.125, 0.375) V-Maze**', '**9.24 W (7.05 V), 1.47 L**', '**18.40**', '**+5.60**', '**9.60%**'],
          ['**Zone 3**', '(0.375, 0.375) + Open', '9.78 W, 1.30 L', '17.36', '+6.64', '4.27%'],
          ['**Zone 4**', '(0.375, 0.375) + Lock', '8.72 W, 3.98 L', '**15.95**', '**+8.05**', '2.50%'],
          ['**Zone 5**', '(0.250, 0.250)', '9.01 W, 1.47 L', '18.25', '+5.75', '7.63%'],
          ['**Secret Room**', '**(0.375, 0.250) H-Maze**', '**10.52 W, 1.36 L**', '**19.56**', '**+4.44**', '**14.03%**'],
        ],
      },
    ],
    inPractice: [
      'On Turn 1 of Zone 2 and every Secret Room, trace Wizard → Key → Treasure → Exit before spending steps on side scouting.',
      'Save Demolition (31), Teleport (20), Collection (35), The Exit (32), Instant (44), and Long Hand (1) to cut switchbacks in Zone 2 and Secret Rooms.',
      'When a tour exceeds 18 walking steps, plan for the first reinforcement Frog and stay off the Entrance tile at `action_counter == 1` (if an entering Frog occupies Entrance, the next spawns at Exit).',
    ],
    traceIds: ['levelgen', 'b2_secret_enter_chest', 'd_art5_ai_reinforce_blocked_2'],
  },
  {
    id: 'unlock-without-key-hoarding',
    slug: 'unlock-without-key-hoarding',
    phase: 'Economy',
    title: 'Auto-Unlock Zones First to Bank Floor Keys',
    rule: 'Whenever you can grab, warp, or breach a locked Treasure without touching the Zone’s floor Key, do that first so auto-unlock clears all Locks and turns the floor Key into a banked Secret Room Key.',
    headlineStat: '0 → 5 banked Keys',
    whyItWorks: [
      'Collecting a floor Key executes an exclusive branch: if the Zone’s locked Treasure is still sealed, the Key unlocks the room and banks 0 Keys. Only when the Zone is already unlocked does the Key increment banked Keys (cap 5, still +1 Score at 5/5).',
      'After every Move, Cast, or Artifact action, `auto_unlock_if_treasure_gone` checks two conditions: the locked Treasure item is gone, OR the locked Treasure tile is reachable over purely `WallKind::Open` edges.',
      'When either condition holds, every purple Lock vanishes automatically. Breaching with Demolition, grabbing via Collection or Long Hand, warping with Time Warp, swapping with Permutation Sphere, or casting an Open upgrade unlocks the room before you touch the floor Key.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact `auto_unlock_if_treasure_gone` and Key collection logic (`step.rs`).',
        code: `function auto_unlock_if_treasure_gone():
    if locked_treasure is Some(tpos):
        if item_at(tpos).is_none()
            || reachable_over_open_edges(wizard.position, tpos):
                unlock_all_locks()   // sets locked_treasure = None

function collect_key():
    score += 1
    if locked_treasure.is_some():
        unlock_all_locks()           // consumed -> keys unchanged
    else if keys < 5:
        keys += 1                    // banked for 5-Key Secret Door`,
      },
      {
        type: 'table',
        caption: 'Every clean tool for auto-unlocking a Zone before touching the floor Key.',
        headers: ['Tool / Mechanic', 'How It Triggers Auto-Unlock', 'Extra Key Banking Bonus'],
        rows: [
          ['**Demolition (31)**', 'Destroys a Lock/Wall bordering the Treasure so it becomes open-reachable.', 'Works through Penetration and Reflection.'],
          ['**Collection (35) / Long Hand (1)**', 'Collects the locked Treasure remotely (`item_at(tpos) == None`).', 'Saves walking steps and banks the floor Key.'],
          ['**Time Warp (27) / Teleport Other (21)**', 'Removes or relocates the locked Treasure off its sealed tile.', 'Even a hostile Wand Collection destroying it unlocks.'],
          ['**Teleport (20) / Permutation Sphere (3)**', 'Places Wizard on the sealed tile (open-reachable at distance 0).', 'Drops Locks immediately so you can walk out.'],
          ['**Open Upgrades (+5 / +22 / +75)**', 'Unlocks all Locks on Haruspex, Recharge Lantern, or Trash Rod.', 'Floor Key immediately becomes +1 banked Key.'],
          ['**Long Hand +13 (The Key)**', 'Unlocks all Locks and directly adds +1 banked Key in one action.', 'Untouched floor Key adds a second +1 banked Key.'],
        ],
      },
    ],
    inPractice: [
      'Before touching a Zone’s floor Key, check Wands and front Artifact for Demolition, Collection, Time Warp, Teleport Other, Teleport, Long Hand, Permutation Sphere, or an Open upgrade.',
      'When safe on the clock, bypass or collect the locked Treasure first, then step onto the floor Key to bank +1 toward your next Secret Room.',
      'Watch for Duplicate (24) on a Key or Polymorph (23) rolling Key (0) on an Item: the first Key unlocks the Zone and every extra Key banks toward 5/5.',
      'Even at 5/5 banked Keys, an unlocked floor Key still awards +1 Score; entering the Secret Door consumes 5 Keys.',
    ],
    traceIds: ['tb3_01_pickup_key_unlocks', 'c2_key_cap_at_5', 'd_art1_upg12_13_14_chest_locked', 'd_art1_upg13_keys0'],
  },
  {
    id: 'zone3-and-late-secret-skip',
    slug: 'zone3-and-late-secret-skip',
    phase: 'Economy',
    title: 'Rush the Zone 3 Exit When Wounded',
    rule: 'When arriving in Zone 3 wounded or low on Wands, rush the Exit (5.26 mean steps vs. 17.36 full tour); in Games 40–50 once all 5 Artifacts are maxed (20/20), skip risky Secret Rooms.',
    headlineStat: '5.26 vs. 17.36 steps, 0 Roosters',
    whyItWorks: [
      'Zone 3 has the lowest reward-to-risk ratio in a 5-Zone Game. It combines dense (0.375, 0.375) walls with 9.00 mean Foe Health (1.5 Ghosts, 1.5 Frogs) and 0.00 Roosters.',
      'A full Zone 3 loot tour averages 17.36 walking steps, whereas rushing Entrance to Exit averages 5.26 steps. Skipping sacrifices one locked Treasure (~2 pts) to enter Zone 4 with recharged Wands, the shortest tour (15.95 steps), and Roosters.',
      'In Games 1–35, Secret Rooms accelerate Artifact acquisition and upgrades via the free modal. Once all 5 Artifacts reach 20/20 upgrades in Games 40–50, the modal offers only +5 Score or 2 Potions/Books.',
      'Entering a late-Streak Secret Room risks the tightest clock in the game (19.56 tour, 14.03% > 24) against 2.5 Ghosts, 1 Frog, and 1 Rooster carrying 8–10 active Streak upgrades for minimal reward.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Risk-vs-reward comparison of Zone 3 and late-Streak Secret Rooms versus Zone 4 recovery.',
        headers: ['Room Context', 'Direct Exit Rush', 'Full Loot Tour', 'Foe Composition (Mean HP)', 'Rooster Drops', 'Optimal Decision'],
        rows: [
          ['**Zone 3 (Wounded / Low Wands)**', '**5.26 steps**', '17.36 steps', 'Ghosts (1.5) + Frogs (1.5) (9.0 HP)', '**0.00**', '**Rush Exit → recharge into Zone 4**'],
          ['**Zone 4 (Immediate Next Room)**', '—', '**15.95 steps**', 'Collapsing Locks (10.0 HP)', '**0.50**', '**Full loot + Pillar/Hidden sequencing**'],
          ['**Secret Room (Games 1–35)**', 'Must exit room', '19.56 (14.03% > 24)', '2.5 Ghosts + Frog + Rooster (10.5 HP)', '1.00 + Upgrade Modal', '**Enter when healthy to upgrade Artifacts**'],
          ['**Secret Room (Games 40–50, 20/20 Maxed)**', 'Must exit room', '19.56 (14.03% > 24)', '2.5 Ghosts + Frog + Rooster + **8–10 Upgrades**', '1.00 + +5 Score only', '**Skip unless HP & Wands are dominant**'],
        ],
      },
    ],
    inPractice: [
      'When exiting Zone 2 with < 3 Health or weak combat Wands, evaluate Zone 3 on Turn 1: if the loot tour loops past Ghosts and Frogs, take the ~5-step Exit rush into Zone 4.',
      'Even when skipping Zone 3, collect any Potion, Gem, or Chest along your Exit line and check for The Pillar (38) (86.07% rate in Zone 3).',
      'In Games 40–50 with 20/20 maxed Artifacts, enter a Secret Room only with 4–5 HP, clean Ghost counters (Strong Right Arm, Sleep, lethal Wands), and no lethal Ghost Streak upgrades.',
    ],
    traceIds: ['levelgen', 'b2_secret_enter_chest'],
  },

  // =========================================================================
  // PHASE 4: Artifacts & Queue (6)
  // =========================================================================
  {
    id: 'mushrooms-treasure-engines',
    slug: 'mushrooms-treasure-engines',
    phase: 'Artifacts',
    title: 'Overshoot the 10-Treasure Cap with Mushrooms +53',
    rule: 'Build a Zone to 7–9/10 extra Treasures before activating Mushrooms +53 (Treasure of Five) to overshoot up to 14/10; stand adjacent to one Animal with +54/+55 to heal the Wizard and spawn 2 Treasures simultaneously.',
    headlineStat: '9 → 14 cap, +11.25 EV',
    whyItWorks: [
      'Mushrooms +53 (Treasure of Five) triggers when the flood-fill hits 5 or more Animals (`hit_len >= 5`). The engine checks `extra_treasures_spawned < 10` once up front, then spawns all 5 Treasures onto free hit tiles.',
      'Building a Zone to 9/10 via Roosters, Golden, or Duplicate before firing Mushrooms +53 jumps the counter 9 → 14 (+11.25 Stage-3 EV in one Action), exceeding the 10-Treasure ceiling.',
      'In v1.10, Upgrade +55 (Treasure of One) spawns 2 Treasures on `hit_len == 1` (+4.50 Stage-3 EV). With Upgrade +54 (Heal), the flood-fill bridges and heals the Wizard (+1 HP, curing Toxic even at 5/5 HP) and Scarecrow without incrementing `hit_len`.',
      'Note one timing rule: +55 spawns its two Treasures before damage resolves. Avoid finishing a 1-HP Rooster with +55, because the first spawned Treasure occupies its tile and blocks the Rooster’s death drop.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact Mushrooms (6) v1.10 flood-fill counting, +55 pre-damage spawn, and +53 cap-overshoot logic (`artifact.rs`).',
        code: `// Flood-fill counting:
// - Animals (Foes & Friends): increment hit_len
// - With +54 (Heal): bridges & heals Wizard (+1 HP, cures Toxic)
//   and Scarecrow WITHOUT incrementing hit_len.
//   (Without +54, Wizard and Scarecrow are excluded.)

if has_upgrade(55) && hit_len == 1:
    spawn_n_treasures_near(pos, 2) // spawns BEFORE deaths

// Apply heal to Friends (+54) or 1 dmg (+50/+51) to Foes ...

if has_upgrade(53) && hit_len >= 5:
    shuffle(reversed_bfs_hit_tiles) // consumes hit_len draws
    if extra_treasures_spawned < 10: // checked ONCE (9 -> 14)
        spawn_up_to_5_treasures_on_free_hit_tiles()`,
      },
      {
        type: 'board',
        caption:
          'Wizard-bridge +54 + 55 setup: standing at (2, 2) beside one isolated Frog F at (3, 2) heals W (+1 HP, cures Toxic) while keeping `hit_len == 1` so +55 drops two Treasures (★) on free non-Wizard tiles.',
        cells: [
          ['.', '.', '.', '.', '.'],
          ['.', '.', '.', '★', '.'],
          ['.', '.', 'W', 'F', '.'],
          ['.', '.', '.', '★', '.'],
          ['.', '.', '.', '.', '.'],
        ],
        legend: [
          'W — Wizard bridged and healed by +54 without incrementing hit_len',
          'F — Single Animal (hit_len == 1) taking 1 damage and triggering +55',
          '★ — Two Treasures spawned by v1.10 +55 (excluding Wizard’s tile)',
        ],
      },
      {
        type: 'table',
        caption: 'Expected Stage-3 Score yield across Mushrooms setups (at 2.25 pts per extra-deck Treasure).',
        headers: ['Mushrooms Setup', 'Condition', 'Treasures Spawned', 'Stage-3 Expected Value'],
        rows: [
          ['**+53 (Treasure of Five) at 9/10 cap**', '`hit_len >= 5`, 5 item-free hit tiles', '**5 (9 → 14 overshoot)**', '**+11.25 pts** (+1 dmg to pack)'],
          ['**+54 + +55 through Wizard**', 'Wizard adj. to 1 isolated Animal', '**2 Treasures + Wizard Heal**', '**+4.50 pts** + 1 HP / Toxic cure'],
          ['**+55 on a 2+ HP Rooster (not 1 HP)**', '1 Animal (`hp >= 2`)', '**2 now + 1 on later kill = 3**', '**+6.75 pts** total'],
          ['**+48 (Conductivity) + +49 (Exp. Connect)**', 'Bridges across Walls & 1-Gem empty tile', 'Enables 5-pack +53 across rooms', 'Costs 1 Gem (1.00 pt) for +11.25'],
        ],
      },
    ],
    inPractice: [
      'Build a Zone to 7–9/10 extra Treasures via Roosters, Golden, or Duplicate before activating Mushrooms +53 so you overshoot to 12–14/10.',
      'With Mushrooms +54 + 55, step adjacent to an isolated Animal before firing to combine a Wizard heal (and Toxic cure) with two Treasures. Remember charmed Friends increment `hit_len`, while Wizard and Scarecrow do not.',
      'Avoid finishing a 1-HP Rooster on an empty tile with Mushrooms +55 because its pre-damage spawn blocks the Rooster’s death drop.',
      'Remember Mushrooms +49 (Expensive Connect) targets an empty tile only when `gems >= 1` and ≥ 2 valid targets sit directly adjacent.',
    ],
    traceIds: ['d_art6_upg53_five_cap7', 'd_art6_upg54_55_wiz_count', 'art6_mushrooms_upg_55_two_treasures', 'art_14', 'art_15'],
  },
  {
    id: 'trashrod-77-deterministic',
    slug: 'trashrod-77-deterministic',
    phase: 'Artifacts',
    title: 'Build a 2-Artifact Discard Pool for Trash Rod +77',
    rule: 'Before activating Trash Rod +77 (Expensive Recycle) with at least 1 Gem, spend only your two highest-value Artifacts so the random second recycle becomes 100% deterministic.',
    headlineStat: '100% deterministic, +3.50 to +10.25 pts/Gem',
    whyItWorks: [
      'Base Trash Rod (Artifact 9) consumes itself and restores one chosen discarded Artifact to `active[0]`, refilling Personal Wand to full Charges if restored.',
      'With Upgrade +77 (Expensive Recycle) and `gems > 0`, if at least one other discarded Artifact exists, Trash Rod spends 1 Gem and restores a second discarded Artifact randomly into `active[1]`.',
      'Spending 3 or 4 Artifacts first dilutes that pool with low-value utility Artifacts. Spending strictly your two strongest Artifacts (such as Mushrooms +53/+55 and Long Hand +12, or Personal Wand) shrinks the secondary pool to size 1.',
      'That guarantees a deterministic double-recycle yielding +3.50 to +10.25 net Stage-3 points per 1-point Gem.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact Trash Rod +77 discard-pool filter and dual-slot placement (`artifact.rs`).',
        code: `// Consumes Trash Rod and restores target_slot to active[0].
if has_upgrade(77) && gems > 0:
    others = [
        s for s in 0..owned_count
        if s != target_slot && s not in active
    ]
    if others.len() > 0:
        gems -= 1
        // len == 1 makes the second recycle 100% deterministic:
        extra = others[rng.next_index(others.len())]
        insert_at(active, 1, extra)
        // Restoring PersonalWand refills wands[5].charges to max`,
      },
      {
        type: 'table',
        caption: 'Stage-3 Gem shadow-price economics (1 Gem = 1.00 pt of amortized Stage-3 Chest equity).',
        headers: ['Second Recycled Artifact (`active[1]`)', 'Gross Expected Yield', 'Gem Cost', 'Net Profit per Gem'],
        rows: [
          ['[[artifact:6]] **Mushrooms +53 (5+ Animals)**', '+11.25 pts', '-1.00 pt', '**+10.25 pts / Gem**'],
          ['[[artifact:1]] **Long Hand +12 (on a Chest)**', '+5.00 extra pts *(+10 total)*', '-1.00 pt', '**+4.00 pts / Gem**'],
          ['[[artifact:6]] **Mushrooms +55 (1 Animal)**', '+4.50 pts', '-1.00 pt', '**+3.50 pts / Gem**'],
          ['[[artifact:8]] **Personal Wand (4–6 Charges)**', 'Full 2–6 Charge wand refill', '-1.00 pt', '**High combat & score tempo**'],
          ['[[artifact:0]] **Low-impact utility (e.g. Haruspex)**', '~0.00–1.00 pts', '-1.00 pt', 'Dilutes pool if discarded early'],
        ],
      },
    ],
    inPractice: [
      'Hold minor or defensive Artifacts unspent (or route around them with Swap / Shuffle) until you have spent your two highest-EV Artifacts and reached Trash Rod +77.',
      'Pick your immediate need as `target_slot` (`active[0]`), knowing the sole remaining discarded Artifact lands deterministically at `active[1]`.',
      'Remember restoring Personal Wand (8) via Trash Rod (at either `active[0]` or `active[1]`) refills Personal Wand to full max Charges (`2 + count(68..=71)`, up to 6).',
      'Confirm you hold at least 1 Gem before activating Trash Rod +77; at 0 Gems, collect a floor Gem first when possible.',
    ],
    traceIds: ['d_art9_upg77_recycle_gem2', 'd_art9_base_trash_restore'],
  },
  {
    id: 'longhand-upgrade-triad',
    slug: 'longhand-upgrade-triad',
    phase: 'Artifacts',
    title: 'Maximize Long Hand’s Core Upgrade Suite',
    rule: 'Target Roosters standing on floor Items with Long Hand +8 to collect both Items, fire +9 (Drunkenness) freely for a Wizard-only full heal to 5/5 Health, and target any Book with +10 (Deep Study) to reveal all 5 slots of one Wand.',
    headlineStat: '2 items, 5/5 Wizard heal, 5-slot Book',
    whyItWorks: [
      'Long Hand +9 (Drunkenness, "Poção cura todos") full-heals only the Wizard straight to 5/5 Health (also curing Wizard Toxic). It heals zero Animals and zero Scarecrows.',
      'Long Hand +8 (Rooster Death) lifts any existing floor Item off a Rooster’s tile before killing the Rooster. Because the tile clears first, the Rooster drops its Treasure normally and Long Hand collects both Items in one Action.',
      'Paired with Upgrade +12 (Riches, 2× Score on collected Items), targeting a Rooster standing on a Chest yields +10 Score plus a doubled Treasure drop. Finally, Upgrade +10 (Deep Study) replaces a Book’s 1-slot reveal with a full 5-slot reveal of one unrevealed active Wand.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Verified exact v1.10 behavior of every key Long Hand (1) upgrade (`artifact.rs`).',
        headers: ['Upgrade', 'Official Name', 'Common Misreading', 'Exact Verified v1.10 Execution'],
        rows: [
          ['**+8**', '*Morte de Galo* (Rooster Death)', 'Rooster on an Item loses its drop', 'Lifts existing Item first, kills Rooster (clean tile drop), collects **both**.'],
          ['**+9**', '*Embriaguez* (Drunkenness)', 'Heals all Animals on the board', '**Full-heals Wizard only to 5/5 HP** (curing Toxic); heals **0** Animals or Scarecrows.'],
          ['**+10**', '*Estudo Profundo* (Deep Study)', 'Reveals 1 extra slot on Book', '**Replaces** 1-slot reveal with a full **5-slot Wand reveal** (`wands[0..5]`, 1 draw).'],
          ['**+11**', '*Gema Extra* (Extra Gem)', 'Gives +2 Score on Gem', 'Adds **+2 Gems** to inventory (+1 base Score, or +2 with +12).'],
          ['**+12**', '*Riquezas* (Riches)', 'Only boosts Chests', 'Doubles Score on **every** Item collected by Long Hand (Chest: +10, others: +2).'],
          ['**+13**', '*A Chave* (The Key)', 'Same if/else as floor Key', 'Unlocks all Locks (if sealed) **and** adds +1 banked Key (cap 5; no extra Score).'],
        ],
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'Long Hand +8 Chest-Counting Combo',
        paragraphs: [
          'When `extra_deck` sits at 4 non-Chests (100% Chest next), targeting a Rooster with Long Hand +8 + 12 kills the Rooster remotely, guarantees a Chest drop, and collects it for **+10 Score** (or **+20 Score** if the Rooster stood on a floor Chest).',
        ],
      },
    ],
    inPractice: [
      'Draft Long Hand +9 (Drunkenness) freely for Streak survival: a remote 1 → 5 full Wizard heal off any distant or locked Potion has zero downside.',
      'With Long Hand +8, wait for a Rooster to step onto a floor Item (or herd it onto one) so one activation harvests both Items.',
      'In Zone 1 or 2, target a locked Book with Long Hand +10 to auto-unlock the Zone (banking the floor Key) and reveal all 5 slots of an active Wand.',
      'Use Long Hand +13 (The Key) to unlock the Zone and bank +1 Key directly, then walk over the untouched floor Key for +2 total banked Keys in one Zone.',
    ],
    traceIds: ['d_art1_upg8_rooster_on_gem', 'd_art1_upg9_potion_all', 'd_art1_upg10_book_s2', 'd_art1_upg12_13_14_chest_locked'],
  },
  {
    id: 'scarecrow-45-diagonal-hazard',
    slug: 'scarecrow-45-diagonal-hazard',
    phase: 'Artifacts',
    title: 'Keep a 2-Tile Cushion from Dying Scarecrow +45',
    rule: 'Stay at Chebyshev distance ≥ 2 (including diagonals) when a Scarecrow +45 (Explosion) is near death, and draft Upgrade +47 (Retaliation) only against hostile Streak Wands — never melee.',
    headlineStat: '3×3 Moore blast, Wand-only +47',
    whyItWorks: [
      'Hostile Animals prioritize attacking an adjacent Scarecrow over the Wizard. However, Upgrades +45 (Explosion), +46 (Treasure), and +47 (Retaliation) follow strict trigger rules.',
      'Upgrade +45 deals 1 damage across the entire 3×3 Moore neighborhood — all four orthogonal tiles and all four diagonal corners — hitting Foes, Friends, and the Wizard upon Scarecrow death.',
      'Upgrade +46 spawns 1 extra Treasure strictly on placement (never on kills or death). Upgrade +47 reflects 1 damage strictly when a hostile Streak Wand hits a live Scarecrow, never on melee hits.',
      'Meanwhile, attack upgrades +40..+43 hit every open-adjacent matching Foe each turn (Shrimp, Lizard, Frog, Rooster; no Ghost upgrade exists).',
    ],
    proofBlocks: [
      {
        type: 'board',
        caption:
          'Exact Scarecrow +45 (Explosion) 3×3 death blast zone. Every shaded tile — including all four diagonals — takes 1 damage when the Scarecrow at (2, 2) dies, hitting the Wizard and Friends alike.',
        cells: [
          ['.', '.', '.', '.', '.'],
          ['.', '×', '×', '×', '.'],
          ['.', '×', 'X', '×', '.'],
          ['.', 'W', '×', '×', '.'],
          ['.', '.', '.', '.', '.'],
        ],
        blast: [
          [1, 1],
          [2, 1],
          [3, 1],
          [1, 2],
          [2, 2],
          [3, 2],
          [1, 3],
          [2, 3],
          [3, 3],
        ],
        legend: [
          '[[scarecrow]] Dying Scarecrow +45 at (2, 2) (1 Health remaining)',
          '× — All 8 surrounding tiles within Chebyshev distance 1 (orthogonal and diagonal) take 1 damage',
          'W — Wizard at diagonal (1, 3) is inside the blast zone; step to distance ≥ 2 first',
        ],
      },
      {
        type: 'table',
        caption: 'Exact verified triggers for every Scarecrow (5) upgrade (`artifact.rs` & `ai.rs`).',
        headers: ['Upgrade(s)', 'Official Name', 'Exact Verified Trigger Condition'],
        rows: [
          ['**+40..=43**', '*Ataca Camarão / Lagarto / Sapo / Galo*', 'Attacks **all** open-adjacent matching Foes every turn (no Ghost upgrade exists).'],
          ['**+44**', '*Urdidura do Tempo* (Time Warp)', 'Carries living Scarecrow across Zone Exits and across Zone 5 Victory into Game k+1.'],
          ['**+45**', '*Explosão* (Explosion)', 'On Scarecrow death, deals 1 dmg to full **3×3 Moore ring** (Wizard, Friends, and diagonals).'],
          ['**+46**', '*Tesouro* (Treasure)', 'Spawns 1 extra Treasure on Scarecrow’s tile **only on placement** (respects 10-cap).'],
          ['**+47**', '*Retaliação* (Retaliation)', 'Deals 1 dmg back (0 draws) **only when a hostile Streak Wand hits a live Scarecrow** (never melee).'],
        ],
      },
    ],
    inPractice: [
      'When a Scarecrow +45 drops to 1–2 Health (or faces First Strike Double Foes), vacate every tile in its 3×3 square, including all four diagonal corners.',
      'Draft Scarecrow +47 (Retaliation) only against dangerous hostile Streak Wands (Wand Attack, Wand Sleep, Wand Toxic, Wand Teleport); against melee Foes it does nothing.',
      'Place Scarecrow +46 on an empty item-free tile while below the 10-Treasure cap so its placement Treasure spawns.',
      'Keep carryover Scarecrow +44 out of Toxic ticks (4 → 0 every 5 turns) and out of your own generic offensive Beams (Attack, Fire, Explosion, The Earthquake).',
    ],
    traceIds: ['d_art5_upg45_explosion', 'd_art5_upg46_treasure', 'd_art5_upg47_wand_hits_scarecrow', 'd_art5_upg40_41', 'd_art5_upg44_carry'],
  },
  {
    id: 'lantern-free-savings-radar',
    slug: 'lantern-free-savings-radar',
    phase: 'Artifacts',
    title: 'Use Recharge Lantern as a Free Savings (34) Radar',
    rule: 'When Recharge Lantern (2) sits at the front of your queue, inspect which charged Wands accept targeting: every highlighted 1–5 Charge Wand carries Savings (34), and firing Recharge Lantern reveals Savings on every charged Savings Wand in hand.',
    headlineStat: '0 < charges < 6 revealed, cap = 6',
    whyItWorks: [
      'Base Recharge Lantern accepts only 0-Charge Wands and Savings (34) Wands strictly below the hard 6-Charge cap. Tapping Recharge Lantern at `active[0]` immediately highlights every 1–5 Charge Savings Wand before you commit.',
      'When Recharge Lantern activates on any legal Wand, the engine sweeps all five active Wands (`wands[0..5]`) and reveals Savings (34) on every Savings Wand currently holding 1–5 Charges.',
      'Savings is hard-capped at 6 Charges (1 base + 5 extra) across Zone Exits, Energy (18), and Recharge Lantern. Upgrade +16 (Savings, +2 Charges) clamps 5 → 6 and rejects 6/6 Wands.',
      'With Upgrade +18 (Expensive Identify) and `gems >= 1`, any charged unrevealed Wand becomes targetable for 1 Gem to reveal all 5 slots while still running the free hand-wide Savings sweep.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact Recharge Lantern (2) target eligibility and hand-wide Savings (34) reveal sweep (`artifact.rs`).',
        code: `const MAX_SAVINGS_CHARGES = 6
target_add = if has_upgrade(16) { 2 } else { 1 }

// Legal recharge target: 0-Charge Wand OR Savings < 6:
can_charge = (wand.charges == 0)
    || (wand.has_effect(Savings) && wand.charges < 6)

// On activation, reveals Savings on every charged Savings Wand:
for w in wands[0..5]:
    if w.charges > 0 && w.charges < 6:
        w.reveal(Effect::Savings)`,
      },
      {
        type: 'table',
        caption: 'Exact Recharge Lantern charge transitions (base +1 vs. +16 Poupança +2) and +18 Gem rule.',
        headers: ['Target Wand State', 'Base Recharge Lantern', 'With +16 (Poupança)', 'With +18 (Identificar Caro) + ≥1 Gem'],
        rows: [
          ['**Normal Wand at 0 Charges**', '0 → 1 (0 Gems)', '0 → 2 (0 Gems)', '0 → 1 *(no Gem spent)*'],
          ['**Normal Wand at 1+ Charges**', '**Rejected**', '**Rejected**', 'Spends 1 Gem → reveals all 5 slots (charges unchanged)'],
          ['**Savings Wand at 1–4 Charges**', 'c → c+1 + reveals Savings', 'c → c+2 (max 6) + reveals', 'Spends 1 Gem → reveals all 5 slots and adds Charge(s)'],
          ['**Savings Wand at 5 Charges**', '5 → 6 + reveals Savings', '**5 → 6 (clamped at 6)**', 'Reveals all 5 slots + clamps to 6'],
          ['**Savings Wand at 6 Charges**', '**Rejected (hard cap = 6)**', '**Rejected (hard cap = 6)**', 'Only targetable if unrevealed slots remain'],
        ],
      },
    ],
    inPractice: [
      'Without +18 (Expensive Identify), tap Recharge Lantern at `active[0]` to highlight every 1–5 Charge Savings (34) Wand in hand for free.',
      'After casting Recharge Lantern on a 0-Charge Wand, inspect your other charged Wands: every 1–5 Charge Savings Wand in `wands[0..5]` automatically reveals Savings.',
      'Burn at least 1 Charge on any 6/6 Savings Wand before crossing a Zone Exit or firing Energy (18) North so free recharges are not wasted at cap.',
      'Note that Upgrade +18 (Expensive Identify) never spends a Gem on a 0-Charge Wand — only on an already-charged unrevealed Wand.',
    ],
    traceIds: ['d_art2_upg16_savings_0chg', 'd_art2_upg16_savings_on_sav4', 'd_art2_upg18_ident_0chg', 'b1_eff34_savings_cap_zone_exit'],
  },
  {
    id: 'artifact-queue-control-and-personal-wand-recharge',
    slug: 'artifact-queue-control-and-personal-wand-recharge',
    phase: 'Artifacts',
    title: 'Control Queue Order with the Four Engine Laws',
    rule: 'Because Artifacts cannot be manually reordered, control queue order through the 4 exact engine mechanisms — including drafting Poupança (#68–71) for a discarded Personal Wand to recharge it and jump it straight to active[0].',
    headlineStat: '4 exact laws, 0/27 front Trash Rod',
    whyItWorks: [
      'Cinco Paus has no manual Artifact reorder button. Queue order changes through exactly four deterministic mechanics.',
      'First, start-of-Game Shuffle pins Haruspex (+0) to `active[0]`, Recharge Lantern (+19) to `active[n-2]`, and Trash Rod (+79) to `active[n-1]`. Even without +79, Trash Rod never lands at `active[0]` when `owned_count >= 2` (0/27 live trials).',
      'Second, Swap (Trocar) upgrades (#15 Long Hand, #25 Permutation Sphere, #58 Escape Cloak) trade `active[0]` with any later active slot without discarding. Third, Trash Rod restores to `active[0]`, and new 5-Gem Artifacts insert strictly into `active[1..]`.',
      'Fourth, drafting Poupança (#68–71) for an already-discarded Personal Wand (8) adds +1 Charge and prepends Personal Wand straight to `active[0]` (0 draws). Upgrading any other discarded Artifact never restores it mid-Game.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exhaustive taxonomy of all 4 mechanics that can change active Artifact queue order in v1.10.',
        headers: ['Queue Mechanism', 'Exact Rule & Affected Slots', 'Key Strategic Exploitation'],
        rows: [
          [
            '**1. Start-of-Game Pins & Non-Front Trash Rod**',
            'Haruspex +0 → `active[0]`; Lantern +19 → `active[n-2]`; Trash Rod +79 → `active[n-1]`. Without +79, Trash Rod still never lands at `active[0]` when `owned_count >= 2`.',
            'Do not draft Trash Rod +79 solely to avoid slot 0, because it already cannot start there.',
          ],
          [
            '**2. Active Trocar (Swap) Upgrades**',
            'Long Hand +15, Permutation Sphere +25, Escape Cloak +58 swap `active[0]` with any `active[1..]` without discarding (1 turn).',
            'Pull Personal Wand (triggers immediate 5-draw reveal) or Mushrooms to `active[0]` on demand.',
          ],
          [
            '**3. Trash Rod Restore & 5-Gem Insertion**',
            'Trash Rod restores chosen discard to `active[0]` (+77 puts 2nd at `active[1]`). New 5-Gem Artifacts insert into `active[1..]` (never 0).',
            'Keeps your current `active[0]` undisturbed when acquiring a new 5-Gem Artifact mid-Game.',
          ],
          [
            '**4. Discarded Personal Wand +68..71 Prepend**',
            'Drafting Poupança (68..=71) adds +1 Charge and, if Personal Wand was discarded, **prepends it to `active[0]`** (0 draws).',
            'Spend all Personal Wand Charges before a 5-Gem or Secret modal, then draft Poupança for an instant mid-Game reload at `active[0]`.',
          ],
        ],
      },
      {
        type: 'code',
        caption: 'Exact Personal Wand upgrade side effects (`apply_personal_wand_upgrade`) & non-front Trash Rod swap (`artifact.rs`).',
        code: `// Personal Wand upgrades from a 5-Gem or Secret Room modal:
if upg_id in 64..=67:                // Identificar:
    if front_slot == personal_wand_slot:
        reveal_one_unrevealed_slot(wands[5]) // only at active[0]
else if upg_id in 68..=71:           // Poupanca:
    wands[5].charges += 1
    if personal_wand_slot not in active:
        prepend_to_active_0(personal_wand_slot) // 0 RNG draws

// Start-of-Game non-front Trash Rod guarantee (even w/o +79):
if active.len >= 2 && active[0].kind == TrashRod:
    swap(active[0], random_non_pinned_slot_in_1..len)`,
      },
    ],
    inPractice: [
      'Before collecting a 5th Gem or entering a Secret Room with an unmaxed Personal Wand, spend its remaining Charges first if you plan to draft Poupança (68..=71) so it reloads +1 Charge and jumps straight to `active[0]`.',
      'For immediate slot reveals via Personal Wand Identificar (64..=67), activate the modal while Personal Wand sits at `active[0]`; otherwise the reveal waits until it reaches `active[0]`.',
      'Do not upgrade a discarded Mushrooms, Long Hand, or Escape Cloak expecting mid-Game reactivation; only Personal Wand +68..71 prepends a discarded Artifact.',
      'Draft Trash Rod +79 (Shuffle) only when you want Trash Rod pinned strictly last so your top two scoring Artifacts spend first.',
    ],
    traceIds: ['live_A1', 'live_B1', 'live_B2', 'live_C1', 'live_E1', 'live_E2', 'live_E3', 'live_E4'],
  },

  // =========================================================================
  // PHASE 5: 50-Game Streak (6)
  // =========================================================================
  {
    id: 'streak-species-weighting',
    slug: 'streak-species-weighting',
    phase: 'Streaks',
    title: 'Weight Early-Zone Species Upgrades 3.75× Higher',
    rule: 'Shape your Artifact draft, Drain (25) usage, and defensive counters around Streak upgrades on Shrimps and Lizards rather than Roosters.',
    headlineStat: '7.50 vs. 2.00 / Game, 3.75×',
    whyItWorks: [
      'Every five Games starting on Game 5 (which also unlocks Effect 25 Drain), the engine activates one entry from a 10-upgrade schedule giving each species one Wand (0..=9) and one Trait (10..=19).',
      'Across a 5-Zone Game (25 spawns), Shrimps and Lizards each average 7.50 spawns (60% of the dungeon combined) and appear immediately in Zone 1 while all Wands are blank. Roosters average 2.00 spawns, exclusively in Zones 4 and 5.',
      'This creates a 3.75× encounter multiplier between Shrimp/Lizard upgrades and Rooster upgrades. Any specific upgrade appears in a 50-Game Streak with probability 40.951%, and Wand-enhancing Traits (14, 17) unlock dormantly 50.0% of the time.',
      'Remember the two-flag rule: spending an Animal Wand flips only `wand_drained` and keeps passive Traits active. Only Drain (25) clears both `wand_drained` and `trait_drained`.',
    ],
    proofBlocks: [
      {
        type: 'math',
        latex:
          'U(s) = \\min\\!\\left(\\left\\lfloor\\frac{s+1}{5}\\right\\rfloor, 10\\right), \\qquad \\mathbb{P}(\\text{specific upgrade in Streak}) = 1 - \\left(\\frac{9}{10}\\right)^5 = 40.951\\%',
        caption:
          'At $k$ unlocked upgrades, any species holds its Wand w.p. $k/10$, its Trait w.p. $k/10$, and both w.p. $k(k-1)/90$. Wand-modifying Traits (14, 17) unlock dormantly before their Wand w.p. $50.0\\%$.',
      },
      {
        type: 'table',
        caption: 'Exact expected species spawn frequency across all 5 main Zones (25 total spawns per Game).',
        headers: ['Species', 'Zone 1', 'Zone 2', 'Zone 3', 'Zone 4', 'Zone 5', 'Spawns / Game', 'Multiplier vs. Rooster'],
        rows: [
          ['[[animal:0]] **Shrimp**', '2.5', '1.5', '1.0', '1.0', '1.5', '**7.50** (30%)', '**3.75×**'],
          ['[[animal:2]] **Lizard**', '2.0', '2.5', '1.0', '1.5', '0.5', '**7.50** (30%)', '**3.75×**'],
          ['[[animal:3]] **Frog**', '0.0', '0.5', '1.5', '1.0', '1.0', '**4.00** *(+reinf.)*', '**2.00×**'],
          ['[[animal:1]] **Ghost**', '0.5', '0.5', '1.5', '1.0', '0.5', '**4.00** *(+2.5 Sec.)*', '**2.00×**'],
          ['[[animal:4]] **Rooster**', '0.0', '0.0', '0.0', '0.5', '1.5', '**2.00** *(+1.0 Sec.)*', '**1.00×**'],
        ],
      },
    ],
    inPractice: [
      'When drafting Scarecrow +40..43 or Frog Statue +33..35, weight Shrimp and Lizard counters above Rooster counters if they hold First Strike Double, Ghost on Death, Wand Sleep, or Wand Discard Artifact.',
      'Check for dormant Traits early in a Streak: Extra Wand Charge (17) and Wand Pierces Walls (14) have zero effect until that species’s Wand unlocks.',
      'Cast Drain (25) aggressively on upgraded Shrimps, Lizards, and Follow Next Zone Foes because Drain clears both `wand_drained` and `trait_drained` at once.',
      'Audit Ghost upgrades carefully before entering Secret Rooms, where Ghosts rise to 2.50 spawns per room.',
    ],
    traceIds: ['m2_oracle_batch', 'live_D1', 'live_D2', 'live_D3'],
  },
  {
    id: 'streak-step-adjacent-suppress-wand',
    slug: 'streak-step-adjacent-suppress-wand',
    phase: 'Streaks',
    title: 'Step Open-Adjacent to Suppress Animal Wands',
    rule: 'Against high-impact Streak Wands (Wand Sleep, Wand Discard Artifact, Wand Forget, Wand Teleport), step open-adjacent to the Foe or drop a Scarecrow open-adjacent instead of kiting in line of sight.',
    headlineStat: '0 draws, Open edges only',
    whyItWorks: [
      'During Pass 0, before an upgraded Animal shuffles search directions to aim its Streak Wand, the engine checks whether any opposing target (Wizard, Friend, or Scarecrow) sits adjacent across `WallKind::Open`.',
      'If an open-adjacent target exists, adjacent melee takes strict priority: the Foe skips Pass 0 with zero RNG draws and defaults to normal melee during the movement phase.',
      'Trading a 5-turn Wand Sleep, a popped Escape Cloak from Wand Discard Artifact, or a ruined Wand slot from Wand Forget for 1 melee damage — or 0 damage onto a Scarecrow — stabilizes high-Streak fights.',
      'Suppression strictly requires `WallKind::Open`, never across a Wall or Lock, even if the caster holds Phase Walls (11).',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact Pass-0 open-adjacency suppression check (`ai.rs`).',
        code: `// Pass 0 (awake, undrained, non-skipped, non-toxic-triggered):
adj_melee = Direction::ALL.any(|d|
    edge_wall(h_walls, v_walls, actor.position, d) == WallKind::Open
    && target_at(state, actor.friendly, actor.position.step(d)).is_some()
)
if adj_melee:
    continue // skips Streak Wand (0 shuffles) -> falls back melee`,
      },
      {
        type: 'table',
        caption: 'All 10 Streak Animal Wands classified by targeting requirement — and all 10 suppressed by open adjacency.',
        headers: ['Targeting Mode', 'Streak Animal Wands', 'How Open Adjacency Neutralizes Them'],
        rows: [
          [
            '**LOS to Wizard Only**',
            'Wand Forget (5) *(Wizard on revealed slot)*, Wand Root (6), Wand Discard Artifact (9)',
            'Stepping open-adjacent (or placing a Scarecrow open-adjacent) blocks the cast with 0 draws.',
          ],
          [
            '**LOS to Any Opposing Target**',
            'Wand Attack (0), Wand Toxic (2), Wand Sleep (4) *(awake)*, Wand Teleport (7)',
            'Suppresses the Wand; with Protect (45), converts it into a reflected melee kill.',
          ],
          [
            '**Off-LOS (Fires Even Away From Wizard)**',
            'Wand Heal (1) *(injured ally)*, Wand Shrimp (3) *(empty end tile)*, Wand Collection (8) *(any Item)*',
            'Open adjacency stops even off-LOS Wand Collection from deleting your locked Chest or Key.',
          ],
        ],
      },
    ],
    inPractice: [
      'Against Wand Sleep, Wand Discard Artifact, Wand Teleport, or Wand Forget, step open-adjacent (especially with Protect 45 armed) instead of standing 2–4 tiles away in lane.',
      'Place Scarecrow (5) open-adjacent to a dangerous caster to both suppress Pass 0 and absorb its melee attack.',
      'Against Wand Forget (5), you can also blank the cast by standing on a tile (x, y) whose slot `wands[x].slots[y]` is still unrevealed.',
      'Never expect an inner Wall to suppress a Phase Walls or Wand Pierces Walls caster; suppression strictly requires `WallKind::Open`.',
    ],
    traceIds: ['m2_oracle_batch', 'stk_05', 'stk_08', 'fac_18', 'z4_ai_15'],
  },
  {
    id: 'streak-eatcorpses-bait',
    slug: 'streak-eatcorpses-bait',
    phase: 'Streaks',
    title: 'Cancel Melee with Eat Corpses (12) Blood Bait',
    rule: 'When fighting an injured Eat Corpses (12) Frog or Rooster, leave blood directly beneath it before stepping adjacent so it spends its turn eating blood instead of attacking.',
    headlineStat: 'Pre-melee, 0 RNG draws',
    whyItWorks: [
      'In `try_single_actor`, Eat Corpses (Trait 12) executes at Step 2c — strictly after passive Escape Cloak reflection (2b), and strictly before direction shuffling and adjacent melee (3).',
      'Whenever an injured Eat Corpses Animal starts its movement turn on a bloody tile (and Escape Cloak does not reflect it first), it clears the blood, heals +1 Health (curing Toxic), consumes 0 RNG draws, and ends its turn without attacking, even while open-adjacent to the Wizard.',
      'Two limits apply: an Eat Corpses Animal never eats at full Health (`health == max_health`), and it never detours off its shortest path to search for blood.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact `try_single_actor` priority ordering showing Eat Corpses (12) preempting melee (`ai.rs`).',
        code: `// Step 2c: after Escape Cloak (2b), before Shuffle and Melee (3):
if actor_has_trait(actor, EatCorpses)
    && tiles[actor.position].blood > 0
    && actor.health < actor.kind.max_health():
        tiles[actor.position].blood = 0
        heal_actor(actor, 1)     // +1 HP and cures Toxic
        return ActResult::Done   // 0 RNG draws; skips melee`,
      },
      {
        type: 'board',
        caption:
          'Canceling melee with blood splatter: Wizard at (2, 2) kills the Shrimp or chips an injured Eat Corpses Frog at (3, 2) onto blood. Because the Frog is injured on blood, it eats blood and skips attacking.',
        cells: [
          ['.', '.', '.', '.', '.'],
          ['.', '.', '.', '.', '.'],
          ['.', '.', 'W', 'F', '.'],
          ['.', '.', '.', 'S', '.'],
          ['.', '.', '.', '.', '.'],
        ],
        blood: [
          [3, 2],
          [3, 3],
        ],
        legend: [
          'W — Wizard at (2, 2), safe from melee counter-attack for 1 turn',
          'F — Injured Eat Corpses Frog standing on blood at (3, 2): eats blood and skips attack',
          'S — Adjacent Shrimp killed at (3, 3), splashing blood onto (3, 2)',
        ],
      },
    ],
    inPractice: [
      'When fighting an injured Eat Corpses Frog or Rooster standing on blood, step adjacent or take a melee strike freely: its turn is locked to eating blood, which also flips parity.',
      'Use `splatter_blood` overflow (blood fills the nearest clean BFS ring when the kill tile is already bloody) by killing a Shrimp beside an injured Eat Corpses tank.',
      'Deal at least 1 damage first before baiting an Eat Corpses Foe onto blood, because it ignores blood at full Health.',
      'Account for Escape Cloak (7): Escape Cloak runs at Step 2b strictly before Eat Corpses (Step 2c), so an injured Eat Corpses Foe on blood adjacent to the Wizard counts toward Escape Cloak’s 2-Foe trigger and takes reflected damage instead of eating blood.',
    ],
    traceIds: ['a1a_eat_corpses_basic', 'a1e_eat_corpses_vs_adjacent_melee', 'oracle_046', 'w2_stk_23_eatcorpses_vs_escape_cloak_2foe_threshold'],
  },
  {
    id: 'streak-wizard-toxic-universal-cure',
    slug: 'streak-wizard-toxic-universal-cure',
    phase: 'Streaks',
    title: 'Cure Wizard Toxic with Any Heal at 5/5 Health',
    rule: 'Do not panic-spend a Potion for Wizard Toxic: it ticks only every 10 Actions, and every Wizard heal — including Earth Heal (16), Shrimp Cocktail (5), Artifact Heals, Mushrooms +54, Long Hand +9, or Foe Wand Heal — cures it even at 5/5 Health.',
    headlineStat: '10-action tick, any heal cures',
    whyItWorks: [
      'Wizard Toxic from hostile Wand Toxic (2) persists across Zone Exits within the same Game and resets on a new Game. However, it ticks every 10 player Actions (0..=9 → 0), giving nine damage-free Actions rather than Animal Toxic’s 5-turn cadence.',
      'The heal routine clears Toxic unconditionally on any healed actor (`Wizard`, `Animal`, or `Scarecrow`). Potions, all five Artifact Heal upgrades (+7, +20, +24, +62, +72), Mushrooms +54, Long Hand +9, and even a hostile Wand Heal beam purge Toxic at 5/5 Health.',
      'Earth Heal (16) and Shrimp Cocktail (5) check `wizard.health < 5 || wizard.poisoned`, so both also trigger, reveal, and cure Wizard Toxic at full 5/5 Health (fizzling only when clean at 5/5 Health).',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exact verified comparison of Wizard Toxic vs. Animal/Scarecrow Toxic and all cure triggers.',
        headers: ['Property', 'Wizard Toxic (Wand Toxic)', 'Animal / Scarecrow Toxic (Effect 26 / Artifact / Wand Toxic)'],
        rows: [
          ['**Tick Cadence**', '**Every 10 player Actions** (0..=9 → 0)', '**Every 5 turns** (0..=4 → 0, ticks pre-Pass-0)'],
          ['**Persists Across Zone Exit?**', '**YES** (same Game; clears on new Game)', 'Only if warped (Time Warp / Follow Next Zone / Scarecrow +44)'],
          ['**Skips Turn on Tick?**', 'NO (deals 1 dmg only)', '**YES** — cancels Pass-0 Streak Wand and movement/melee'],
          ['**Cures Even at 5/5 Health**', 'Potion, Earth Heal (16), Shrimp Cocktail (5), Artifact Heals (+7/+20/+24/+62/+72), Mushrooms +54, Long Hand +9, **Foe Wand Heal beam**', 'Any heal on an Animal or Scarecrow (Wand Heal, Eat Corpses, Mushrooms +54) universally cures its Toxic.'],
        ],
      },
      {
        type: 'bullets',
        items: [
          'Every Wizard heal cures Wizard Toxic at 5/5 Health: Potion, Earth Heal (16) fired South, Shrimp Cocktail (5) fired through a Shrimp, Haruspex +7, Recharge Lantern +20, Permutation Sphere +24, Mushrooms +54, Escape Cloak +62, Trash Rod +72, Long Hand +9, and stepping into a hostile Wand Heal beam.',
        ],
      },
    ],
    inPractice: [
      'Count your 9 safe Actions after getting poisoned; often you can finish Zone 5 (new Game clears Toxic) or reach an Artifact Heal without burning a Potion.',
      'When one hostile species holds Wand Heal (1) and another holds Wand Toxic (2), step between the Wand Heal caster and an injured Foe to purge Wizard Toxic for free at 5/5 Health.',
      'You can fire Earth Heal (16) South or Shrimp Cocktail (5) through a Shrimp immediately at 5/5 Health while poisoned to cure Toxic and reveal the slot.',
    ],
    traceIds: ['a2b_wizard_toxic_zone_exit', 'a2e_wizard_toxic_earth_heal', 'a5c_wand1_heal_no_wiz_los', 'w2_beam_34_shrimpcocktail_earthheal_hp5_toxic', 'ctrl_01_earthheal_hp5_toxic'],
  },
  {
    id: 'streak-zone5-smuggling',
    slug: 'streak-zone5-smuggling',
    phase: 'Streaks',
    title: 'Smuggle Valuables Across Zone 5 Victory',
    rule: 'Before stepping through Zone 5’s Exit Door, Time Warp (27) spare Chests or charmed Friends into Game k+1 Zone 1, keep Scarecrow +44 alive, and kill every hostile Follow Next Zone (19) Foe.',
    headlineStat: 'Zone 5 → Game k+1 Zone 1',
    whyItWorks: [
      'Stepping out of Zone 5 preserves Gems, banked Keys, opposite Entrance coordinates, and both warped-item and warped-actor queues into Game k+1 Zone 1.',
      'Chests or Potions hit with Time Warp (27), charmed Friends warped by Time Warp or Frog Statue +38, and living Scarecrows with Upgrade +44 materialize on Turn 1 of the next Game.',
      'Every living hostile Follow Next Zone (19) Animal also enters that queue — even after spending its Streak Wand (`wand_drained` never disables passive Traits). Leaving a Follow Next Zone Rooster alive drops it straight into blind Zone 1.',
      'Unlike intra-Game Zone Exits, Strong Right Arm resets on Zone 5 Victory while Wizard Health resets to 5/5, so spend both aggressively before exiting Zone 5.',
    ],
    proofBlocks: [
      {
        type: 'table',
        caption: 'Exact Zone 5 Victory carryover vs. reset audit (`exit_zone` & `start_next_streak_game`, `artifact.rs`).',
        headers: ['State Element', 'Zone 1→2→3→4→5 (Same Game)', 'Zone 5 Victory → Game k+1 Zone 1'],
        rows: [
          ['**Time Warp (27) Items (Chest, Potion, etc.)**', '**Carries** (nearest free tile)', '**Carries** — +5 Chests or items spawn on Game k+1 Turn 1.'],
          ['**Scarecrow +44 & Time Warp / Frog Statue +38 Friends**', '**Carries** (preserves HP & status)', '**Carries** — active 5-HP decoy or Friend in blind Zone 1.'],
          ['**Hostile Follow Next Zone (19) Animals**', '**Carries** (unaffected by `wand_drained`)', '**Carries** — kill or Drain them before exiting Zone 5.'],
          ['**Gems, Keys (0..=5), Exit → opposite Entrance**', '**Carries**', '**Carries** (until Game 50 Victory resets the Streak campaign).'],
          ['**Strong Right Arm**', '**Carries** across Zone Exits', '**Resets to inactive** — spend before exiting Zone 5.'],
          ['**Wizard Health & Wizard Toxic**', '**Both carry** across Zone Exits', '**Resets** (5/5 HP, Toxic cured) + fresh Wands & full Personal Wand.'],
        ],
      },
    ],
    inPractice: [
      'In Zone 5 near the 10-cap, cast Time Warp (27) on spare or duplicated Chests to carry them into Game k+1 Zone 1 (landing on your Entrance collects them on spawn).',
      'Keep Scarecrow +44 alive through Zone 5 so Game k+1 Zone 1 begins with an active 5-Health decoy during blind scouting.',
      'Kill or Drain (25) all hostile Follow Next Zone (19) Foes before exiting Zone 5; letting them cast their Wand does not stop them from following.',
      'Spend Strong Right Arm and trade excess HP in Zone 5 for extra Roosters or Chests, since Strong Right Arm resets and Health restores to 5/5 on Victory.',
    ],
    traceIds: ['c4_zone5_exit_victory', 'd_art5_upg44_carry', 'd_art4_upg38_timewarp'],
  },
  {
    id: 'pass0-friendly-fire-and-toxic-cancel',
    slug: 'pass0-friendly-fire-and-toxic-cancel',
    phase: 'Streaks',
    title: 'Cancel Pass-0 Animal Wands with Turn-5 Toxic',
    rule: 'Use a poisoned Foe’s 5th-turn Toxic tick to cancel both its Pass-0 Wand and movement, line up intervening Foes for Hostile friendly fire, and guard against Hostile 2-pass Wand Teleport combos.',
    headlineStat: 'Hostiles: 2 passes; Friends: 1',
    whyItWorks: [
      'Pre-Pass-0 Toxic ticks once for every already-poisoned Actor before Pass 0 begins. Counters 0–3 increment by +1 (even if the Actor casts or flees later); counter 4 resets 4 → 0, sets `toxic_triggered_mask`, cancels both Pass-0 casting and movement, and queues 1 delayed damage.',
      'Hostile Pass 0 runs two full passes over actor order before movement, while Friendly Pass 0 runs one pass afterward. Therefore Friends never interrupt Hostile Pass-0 casts on the same turn.',
      'Hostile 2-pass loops enable same-turn chains: Foe A can fire Wand Teleport on Pass 1, placing the Wizard in Foe B’s lane so Foe B fires Wand Attack, Wand Sleep, or Wand Discard Artifact on Pass 2.',
      'Conversely, hostile Wand Attack, Wand Toxic, and Wand Sleep beams hit every non-entering actor on the Beam — including their own Foe allies — allowing deliberate friendly-fire positioning.',
    ],
    proofBlocks: [
      {
        type: 'code',
        caption: 'Exact pre-Pass-0 Toxic tick and [Hostile: 2 passes, Friendly: 1 pass] Pass-0 pipeline (`ai.rs`).',
        code: `// 1. Pre-Pass-0 Toxic tick (runs once before Pass 0):
for id in order where poisoned && !entering && !skipped:
    if tc >= 4:
        tc = 0
        toxic_triggered_mask |= (1 << id) // cancels Wand & move
    else:
        tc += 1                           // ticks even if fleeing

// 2. Pass 0 Streak Animal Wands (before any movement):
for friendly_phase in [false, true]:
    passes = if friendly_phase { 1 } else { 2 }
    for _ in 0..passes:
        for id in order where matching faction && awake
            && !wand_drained && !skipped && !toxic_triggered:
                if open_adjacent_to_target: continue
                if select_animal_wand_beam(...) -> beam:
                    fire_animal_wand(beam) // hits all on beam
                    skip_turn |= (1 << id)
                    acted_mask |= (1 << id)`,
      },
      {
        type: 'board',
        caption:
          'Hostile Pass-0 friendly fire and 2-pass danger: W at (4, 2) behind Foe S at (2, 2) forces caster L at (0, 2) to shoot through S, while Wand Teleport Frog F at (4, 0) threatens a Pass-1 teleport into Pass-2 follow-up.',
        cells: [
          ['.', '.', '.', '.', 'F'],
          ['.', '.', '.', '.', '.'],
          ['L', '→', 'S', '→', 'W'],
          ['.', '.', '.', '.', '.'],
          ['.', '.', '.', '.', '.'],
        ],
        legend: [
          'L — Hostile Wand Attack / Wand Sleep / Wand Toxic caster firing East in Pass 0',
          'S — Intervening Foe hit by L’s own Beam (damaged, slept, or poisoned)',
          'W — Wizard baiting friendly fire (or using Protect / Scarecrow on (3, 2))',
          'F — Off-axis Wand Teleport Foe enabling Pass-2 follow-up casts',
        ],
      },
      {
        type: 'callout',
        tone: 'warning',
        title: 'Pass-0 Faction Priority',
        paragraphs: [
          'Hostiles complete both Pass-0 loops before Friendlies run their single pass. A charmed Friend carrying Wand Attack, Wand Sleep, or Wand Teleport never cancels an undrained Hostile caster on the same turn.',
          'Because Friendly Pass 0 executes only 1 pass, a Friend’s Wand Teleport opening line of sight will not enable a second Friend to cast until the next turn.',
        ],
      },
    ],
    inPractice: [
      'Count Toxic turns (1, 2, 3, 4 → cancel) on poisoned Streak casters: on turn 5 (`tc = 4 → 0`), both Pass-0 casting and movement are disabled.',
      'When a Wand Teleport Foe shares the board with another undrained caster (Wand Attack, Wand Sleep, Wand Discard Artifact), treat the board as a 2-pass chain hazard and suppress or kill the Wand Teleport caster first.',
      'Position intervening Foes between yourself and hostile Wand Sleep, Wand Attack, or Wand Toxic casters to trigger friendly fire.',
      'Remember Wand Teleport excludes `scanned_mask` (every tile scanned across failed search directions and the fired lane) plus the caster’s 5-tile cross from landing tiles.',
    ],
    traceIds: ['live_TOX_1b', 'live_TOX_1d', 'live_P0_1', 'live_P0_6', 'G0T10', 'CROSS_WAND_FoeFirst', 'FP0_1', 'task-7125'],
  },
];
