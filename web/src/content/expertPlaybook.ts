import type { ExpertTip, WeirdSituation } from '../types/content';

export const EXPERT_TIPS: ExpertTip[] = [
  // -------------------------------------------------------------------------
  // PHASE 1: Opening & Scouting (5)
  // -------------------------------------------------------------------------
  {
    id: 'tip-scout-safe-range-animal',
    phase: 'Opening & Scouting',
    title: 'Prioritize Safe-Range Animal Blind-Fires Over Empty Lanes',
    rule: 'When scouting an unknown `Wand`, fire down a corridor at a non-adjacent `Animal` rather than an empty lane.',
    rationale:
      'Safe-range `Animal` shots strictly Pareto-dominate every empty lane on both axes: **`13.49–14.40 bits`** (`91.5%–92.3%` of board-optimal) versus `10.82–11.17 bits` for `(2,2)`, AND lower expected HP loss (`-0.092` vs. `-0.185` to `-0.435`), because even a dud eliminates `2.77–3.05 bits` of offensive effects while hits neutralize threats.',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-scout-avoid-3wall-niche',
    phase: 'Opening & Scouting',
    title: 'Never Blind-Scout a 1-Tile East 3-Wall Niche',
    rule: 'On empty lanes at full `5/5` HP, shoot through center `(2,2)` or into an East L-corner — never a 1-tile 3-wall U-niche.',
    rationale:
      'A 1-tile East 3-wall niche (`9.31–9.51 bits`) forfeits **`1.27–1.30 bits`** compared to an East L-corner (`10.61–10.78 bits`) because it simultaneously disables `Reflection (42)` (`11.65%`), `Build (30)` (`12.73%`), and `Thorns (33)` (`10.29%`) just to probe `HiddenTreasure (37)` (`9.76%`). Only probe 3-wall niches from 2+ tiles back.',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-scout-south-when-wounded',
    phase: 'Opening & Scouting',
    title: 'Pivot Empty-Lane Scouting South the Moment You Lose 1 HP',
    rule: 'Skip empty South (`EarthHeal`) and North (`Energy`) scouts at `5/5` HP with full charges, then make South your #1 empty-lane scout as soon as `hp < 5`.',
    rationale:
      'At full HP and charges (`R1`), South (`9.81 b`) and North (`9.83 b`) add zero value over generic lanes (`9.88 b`). Once wounded (`R2`), South jumps **`+0.985 bits`** (`10.794 b`) while improving expected HP delta by **`+0.151 HP`** (`-0.336 → -0.185`), becoming the safest empty-lane scout in the game.',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-deduce-k6-and-skew',
    phase: 'Opening & Scouting',
    title: 'Collapse Slots Immediately via the K6 Clique & Top-Heavy Killers',
    rule: 'Revealing any one of `{Energy, Duplicate, LostTreasure, HiddenTreasure, ThePillar, Golden}` eliminates the other 5 on that `Wand`; revealing `TimeWarp` or `TeleportOther` in `slot 0` eliminates all direct beam killers below it.',
    rationale:
      'The 6 economy effects form a complete `HARDBAN` clique $K_6$, while `TimeWarp (27)` and `TeleportOther (21)` each hard-ban **22 effects** below them (`ExpensiveKill` bans **14**). Meanwhile, high-in-degree killers skew up to **`3.34×` top-heavy** (`ShrimpCocktail`) while utilities and beam modifiers cluster at `slots[3..4]`.',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-golden-forget-rule',
    phase: 'Opening & Scouting',
    title: 'Never Forget-Fish for Golden (39) Without a Qualifying Slot 4',
    rule: 'Only spend `Forget (47)` or `Haruspex +2` fishing for `Golden (39)` on `slots[0..3]` when `slots[4]` is one of the 19 `GOLDEN_UNLOCK` effects (excluding `RoosterDeath (9)`).',
    rationale:
      'Because v1.10’s `sample_slot` overwrites `allow_golden` across `i = y+1..5`, only `slots[4]` determines eligibility. Exactly **`68.89%`** of fresh `Wand`s have strictly **`0.000%`** chance of rolling `Golden`, even when `slots[0..3]` already hold `Attack (0)`!',
    status: 'Proven v1.10',
  },

  // -------------------------------------------------------------------------
  // PHASE 2: Combat & Parity (5)
  // -------------------------------------------------------------------------
  {
    id: 'tip-3hp-blind-fire-crossover',
    phase: 'Combat & Parity',
    title: 'Obey the Exact 3-HP Blind-Fire Crossover',
    rule: 'Always melee `Shrimp` (1 HP), `Ghost` (1 HP), and `Lizard` (2 HP, when `Wizard HP >= 2`); always blind-fire `Frog` (3 HP) and `Rooster` (4 HP).',
    rationale:
      'Across `50,000` casts per species, point-blank blind-firing loses expected HP on `Shrimp` (`-0.71`), `Ghost` (`-0.64`), and `Lizard` (`-0.25`/`-0.17`), and flips strictly positive at `Frog` (`+0.07` open / `+0.17` wall-backed) and `Rooster` (`+0.34` open / `+0.42` wall-backed, **`0.00%` upward-polymorph risk**).',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-bipartite-parity-stall',
    phase: 'Combat & Parity',
    title: 'Count (x + y) mod 2 and Burn 1 Dud Charge at Distance 2',
    rule: 'Before walking into any `Lizard` or `Frog`, check parity `(x + y) mod 2`; if equal (even distance), spend 1 dud `Charge` or non-instant `Artifact` at graph distance 2 instead of stepping adjacent.',
    rationale:
      'Pure movement can never flip parity on a bipartite 5×5 grid. Exactly **`46.49%`** of Lizards & Frogs spawn on unfavorable even parity; stalling once at $d_G = 2$ forces the `Foe` adjacent without attacking and strictly saves **`1.00 HP` in `1,258 / 1,258` (`100.00%`)** of isolated duels (`-50%` Lizard damage, `-33%` Frog damage).',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-1hp-lizard-open-cast',
    phase: 'Combat & Parity',
    title: 'At 1 HP vs. an Adjacent Lizard, Blind-Fire Open — Never Wall-Backed',
    rule: 'If cornered at `1 HP` beside a healthy `Lizard`, blind-fire down an open line (`62.49%` survival) instead of meleeing (`0%`) or shooting wall-backed (`56.86%`).',
    rationale:
      'Point-blank melee at `1 HP` against a `2`-HP `Lizard` is guaranteed death. Open blind-fire survives **`62.49%`** of turns (`+5.63%` over wall-backed) because a wall directly behind the `Lizard` exposes you to a **`10.63%`** `Explosion (3)` point-blank self-kill.',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-ghost-instant-kill-tools',
    phase: 'Combat & Parity',
    title: 'Weaponize StrongRightArm and Sleep to Kill Uncornered Ghosts',
    rule: 'Use armed `StrongRightArm` (`Effect 17` or `Artifact` *Braço Forte*) or `Sleep (22)` to one-shot awake `Ghost`s in open rooms without burning actions chasing them into corners.',
    rationale:
      'Armed `StrongRightArm` bypasses `Ghost` fleeing entirely for an instant melee kill (`c5a_sra_melee_noncorner_ghost`) and carries across `Zone` exits (`c5b_sra_zone_exit_persist`). Sleeping `Ghost`s also cannot flee (`c14d_wizard_melee_sleeping_ghost`), and hostile-vs-friendly `Ghost` attacks kill directly too.',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-animais-vs-inimigos-safety',
    phase: 'Combat & Parity',
    title: 'Never Fire Generic Offensive Wands Through Your Own Friends or Scarecrow',
    rule: 'Assume every damaging or status `Wand` `Effect` hits your `Friend`s and `Scarecrow` unless it is one of the exact four `inimigos` effects: `Password (4)`, `TheMirror (28)` target, `Additional (29)`, or `ExpensiveKill (48)`.',
    rationale:
      'Portuguese tooltips are literal: `Attack`, `Fire`, `Debris`, `Explosion`, `FinishOff`, `Goliath`, `OddAndEven`, `ExactTarget`, `Blood`, `Sleep`, `Toxic`, `TheEarthquake`, and `Haruspex +6` all damage or afflict `Friend`s and `Scarecrow` (`idx > 0`).',
    status: 'Proven v1.10',
  },

  // -------------------------------------------------------------------------
  // PHASE 3: Economy & Caps (5)
  // -------------------------------------------------------------------------
  {
    id: 'tip-reserve-cap10-for-chests',
    phase: 'Economy & Caps',
    title: 'Guard the 10-Treasure Hard Cap for Duplicate (24) on Chests',
    rule: 'Whenever you hold `Duplicate (24)` and a floor `Chest`, exhaust `Chest` duplication before triggering random `Golden`, `Rooster`, or `LostTreasure` drops.',
    rationale:
      'All extra `Treasure` sources share one `10`-per-`Zone` cap. Each cap slot spent duplicating a `Chest` pays **`+5.00` deterministic pts** vs. `2.00–2.25` pts for a random `extra_deck` drop — a **`2.22×–2.50×` multiplier** (single-`Zone` ceiling `+50` pts).',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-card-count-extra-deck',
    phase: 'Economy & Caps',
    title: 'Card-Count the 5-Bag extra_deck to Guarantee +10-Point Chests',
    rule: 'Track each 5-draw `extra_deck` cycle: after 4 non-`Chest` draws, hold `LongHand +12` (*Riquezas*) or `Duplicate (24)` for the guaranteed `100%` 5th-draw `Chest`; after 2 `Chest`s in a bag, stop farming that bag.',
    rationale:
      'Each `extra_deck` refill shuffles `[X, Gem, Potion, Book, Chest]`. With `0` `Chest`s seen, conditional `Chest` odds climb `25% → 30% → 38.1% → 53.85% → 100.0%`; after `2` `Chest`s in one bag, remaining `Chest` probability is **`0.00%`**.',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-timewarp-cap-overflow',
    phase: 'Economy & Caps',
    title: 'Defer Excess Roosters and Chests via TimeWarp (27) Near Cap 10',
    rule: 'At `extra_treasures_spawned == 10`, never kill a `Rooster` if you can `TimeWarp (27)` it (or a `Chest`) into the next `Zone`.',
    rationale:
      'At `10/10` cap, killing a `Rooster` drops `0` `Treasure`s (`c1_cap10_rooster_drop`). `TimeWarp` carries the `Rooster` or `Chest` into the next `Zone`’s fresh `0/10` cap — recovering `+2.25` pts (or `+5.00` pts per `Duplicate` charge), and works even across Zone 5 Victory into Game `k+1`!',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-zone4-key-sequencing',
    phase: 'Economy & Caps',
    title: 'In Zone 4, Cast HiddenTreasure Before the Key and ThePillar After',
    rule: 'Sequence Zone 4 economy around the Lock collapse: fire `HiddenTreasure (37)` before collecting the `Key`, and fire `ThePillar (38)` after.',
    rationale:
      'Zone 4 averages **`3.98` `Lock`s** that vanish simultaneously on `Key` pickup, collapsing 3-wall niches **`-48.8%`** (`5.10 → 2.61`) while newly isolating adjacent inner walls for `ThePillar` and dropping Zone 4’s loot tour to the shortest in the game (`15.95` actions).',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-zone2-secret-clock',
    phase: 'Economy & Caps',
    title: 'Commit Immediately to Direct Loot Tours in Zone 2 and the Secret Room',
    rule: 'Avoid speculative wandering in Zone 2 and the `SecretZone` — compute `Wizard → Key → Treasure → Exit` on Turn 1 and budget for the 24-action `Frog`.',
    rationale:
      'Across `60,000` rooms, **Zone 2** (`18.40` mean tour, **`9.60%`** exceeding 24 pure walking steps) and **`SecretZone`** (`19.56` mean tour, **`14.03%`** exceeding 24 steps, plus `2.5` `Ghost`s + `Frog` + `Rooster`) are the two deadliest anti-stall traps.',
    status: 'Refined by Theorems',
  },

  // -------------------------------------------------------------------------
  // PHASE 4: Artifacts & Synergies (5)
  // -------------------------------------------------------------------------
  {
    id: 'tip-mushrooms-53-overshoot',
    phase: 'Artifacts & Synergies',
    title: 'Fire Mushrooms +53 (Tesouro de Cinco) at 9/10 Cap to Hit 14/10',
    rule: 'Farm a `Zone` up to `7–9 / 10` extra `Treasure`s first, then trigger `Mushrooms +53` on a connected group of `≥ 5` `Animal`s to break past the 10-cap.',
    rationale:
      '`Mushrooms +53` checks `extra_treasures_spawned < 10` **once** and then spawns all **5 `Treasure`s** — cleanly overshooting `7 → 12` up to **`9 → 14`** extra `Treasure`s in a single `Zone` (`d_art6_upg53_five_cap7`, `+11.25` expected Stage-3 pts in one action!).',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-mushrooms-54-55-combo',
    phase: 'Artifacts & Synergies',
    title: 'Stack Mushrooms +54 (Curar) + +55 (Tesouro de Um) Through the Wizard',
    rule: 'Stand adjacent to a single isolated `Animal` and fire `Mushrooms +54 + 55` to simultaneously heal `Wizard +1` HP (curing `Toxic`) AND spawn **2 `Treasure`s**.',
    rationale:
      '`Mushrooms +54` bridges through and heals the `Wizard` **without incrementing `hit_len`** (`d_art6_upg54_55_wiz_count`), preserving `hit_len == 1` so v1.10’s buffed `Tesouro de Um (55)` still drops **two** `Treasure`s (`art6_mushrooms_upg_55_two_treasures`). Remember `Scarecrow` is 100% excluded from `Mushrooms`.',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-trashrod-77-deterministic',
    phase: 'Artifacts & Synergies',
    title: 'Engineer a 2-Card Discard Pool Before Firing TrashRod +77',
    rule: 'Spend *only* your two highest-value `Artifact`s (e.g., `Mushrooms +53/+55` and `LongHand +12` or `PersonalWand`) before activating `TrashRod +77` (*Reciclar Caro*) with `≥ 1` `Gem`.',
    rationale:
      '`TrashRod +77` consumes `TrashRod`, restores your chosen discarded card to `active[0]`, and spends `1` `Gem` (`1.0` pt Stage-3 cost) to randomly restore a **2nd** discarded card to `active[1]` (`d_art9_upg77_recycle_gem2`). With only 2 cards discarded, you get **100% deterministic double-recycling** worth `+3.50` to `+10.25` net pts/Gem!',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-longhand-upgrade-triad',
    phase: 'Artifacts & Synergies',
    title: 'Exploit LongHand’s Exact +8, +9, and +10 v1.10 Mechanics',
    rule: 'Target `Rooster`s standing *on* `Item`s with `LongHand +8` to collect both items, use `+9` (*Embriaguez*) freely for a `5/5` `Wizard`-only full heal, and reserve `+10` (*Estudo Profundo*) for any `Book` to reveal an entire `Wand`.',
    rationale:
      'Unlike its misleading Portuguese text (*"Poção cura todos"*), `LongHand +9` full-heals **only the `Wizard` to `5/5` HP** and heals zero `Animal`s (`d_art1_upg9_potion_all`); `+8` lifts pre-existing floor items before killing the `Rooster` so **both** are collected (`d_art1_upg8_rooster_on_gem`); `+10` replaces the 1-slot reveal with a 5-slot `Wand` reveal (`d_art1_upg10_book_s2`).',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-scarecrow-45-diagonal-hazard',
    phase: 'Artifacts & Synergies',
    title: 'Never Stand Diagonally Adjacent to a Dying Scarecrow +45',
    rule: 'Keep a 2-tile Chebyshev cushion from a low-HP `Scarecrow` carrying Upgrade `45` (*Explosão*), and do not expect `Scarecrow +47` (*Retaliação*) to trigger on melee.',
    rationale:
      '`Scarecrow +45` detonates across the **entire 3×3 Moore neighborhood — damaging the `Wizard`, `Friend`s, and diagonals** (`d_art5_upg45_explosion`). Meanwhile, `+46` (*Tesouro*) triggers **only on placement**, and `+47` (*Retaliação*) reflects `1` dmg **only on hostile `Streak` `Wand` hits** (`d_art5_upg47_wand_hits_scarecrow`).',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-unlock-without-key-hoarding',
    phase: 'Economy & Caps',
    title: 'Pocket Floor Keys by Unlocking Rooms Without Touching the Key',
    rule: 'Whenever you can grab, warp, or breach a locked `Treasure` using `LongHand (1)`, `TimeWarp (27)`, `Demolition (31)`, `PermutationSphere (3)`, or `Abrir` (`+5/+22/+75`), do it **before** walking over the floor `Key` — then pocket the `Key` into your 5-`Key` Secret Room bank.',
    rationale:
      '`auto_unlock_if_treasure_gone` clears every `Lock` the instant the locked `Treasure` disappears or becomes reachable via a lock-free path (`d_art1_upg12_13_14_chest_locked`). Once `locked_treasure` is cleared, picking up the `Key` adds `+1` to your Secret Room `keys` counter (up to `5`, still giving `+1` `Score` at `5/5`).',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-lantern-free-savings-radar',
    phase: 'Artifacts & Synergies',
    title: 'Use RechargeLantern as a Free Savings (34) Radar',
    rule: 'Whenever `RechargeLantern (2)` sits at `active[0]`, check which already-charged `Wand`s (`1–5` charges) accept targeting — any charged `Wand` it lights up holds `Savings (34)` (even before spending `RechargeLantern`).',
    rationale:
      'Non-`Savings` `Wand`s are strictly rejected at `charges >= 1` (`d_art2_upg16_savings_on_sav4`), whereas `Savings (34)` `Wand`s remain eligible up to `charges < 6` and immediately reveal `Savings` when charged above `1` — letting you identify `Savings` `Wand`s and stack them with `Energy (18)` or `+16` (*Poupança*).',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-zone3-and-late-secret-skip',
    phase: '50-Game Streak',
    title: 'Skip Zone 3 When Wounded — and Skip Secret Rooms in Games 40–50 Once Maxed',
    rule: 'If you leave Zone 1 with `< 3` HP or arrive in Zone 3 wand-starved, rush straight to `Exit` (`5.26` mean steps vs. `17.36` loot tour). Once all 5 `Artifact`s are maxed (`20/20`) in Games 40–50, prioritize survival over Secret Rooms.',
    rationale:
      'Zone 3 spawns `0.00` `Rooster`s inside dense `(0.375, 0.375)` mazes packed with `Ghost`s and `Frog`s (`9.00` mean HP), whereas Zone 4 collapses to the shortest tour (`15.95`) and introduces `Rooster`s. Likewise, `SecretZone` has the tightest clock (`14.03% > 24` walking steps, `2.5` `Ghost`s) under `8–10` active `Streak` upgrades.',
    status: 'Refined by Theorems',
  },

  // -------------------------------------------------------------------------
  // PHASE 5: 50-Game Streak (5)
  // -------------------------------------------------------------------------
  {
    id: 'tip-streak-species-weighting',
    phase: '50-Game Streak',
    title: 'Weight Shrimp and Lizard Upgrades 3.75× Higher Than Rooster Upgrades',
    rule: 'Evaluate `Streak` danger and `Drain (25)` / `Artifact` picks primarily around what upgrades landed on **`Shrimp`** and **`Lizard`**.',
    rationale:
      '`Shrimp` and `Lizard` each spawn **`7.50` times per `Game`** (`60%` of all 25 spawns combined) vs. `2.00` for `Rooster` — a **`3.75×` encounter multiplier** that hits immediately in Zone 1 while all 5 `Wand`s are still blind.',
    status: 'Refined by Theorems',
  },
  {
    id: 'tip-streak-step-adjacent-suppress-wand',
    phase: '50-Game Streak',
    title: 'Step Open-Adjacent to Suppress Pass-0 Streak Animal Wands',
    rule: 'Against terrifying `Streak` `Wand`s (`WandSleep`, `WandDiscardArtifact`, `WandForget`, `WandTeleport`), close into open adjacency (or drop a `Scarecrow` adjacent) rather than kiting in line of sight.',
    rationale:
      'In Pass 0 (`ai.rs`), any `Foe` open- or phase-adjacent to `Wizard`, a `Friend`, or `Scarecrow` **skips its `Streak` `Wand` with `0` draws** and chooses melee instead — trading a predictable `1`-HP bump (or `Scarecrow` tank) to neutralize catastrophic `Wand` casts.',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-streak-eatcorpses-bait',
    phase: '50-Game Streak',
    title: 'Weaponize EatCorpses (12) Priority to Cancel Adjacent Melee Strikes',
    rule: 'When facing an injured `EatCorpses` `Frog` or `Rooster` standing on blood, finish off a nearby `Shrimp` or leave blood beneath it before closing in — it will eat instead of hitting you!',
    rationale:
      '`EatCorpses (12)` executes **before** adjacent melee and before `Shuffle(ai_dirs)` (`a1e_eat_corpses_vs_adjacent_melee`): an injured holder on blood clears the blood, heals `+1`, and skips its entire turn (though it never eats at full HP and never detours off-path).',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-streak-wizard-toxic-universal-cure',
    phase: '50-Game Streak',
    title: 'Cure 10-Action Wizard Toxic With Any Heal — Even at 5/5 HP',
    rule: 'Never panic-spend a `Potion` solely to survive `WandToxic`: trigger `EarthHeal (16)`, `ShrimpCocktail (5)`, `Artifact` Heal upgrades, `Mushrooms +54`, or even step into a `Foe`’s `WandHeal` beam — every `Wizard` heal purges `Toxic` even at full `5/5` HP.',
    rationale:
      '`Wizard` `Toxic` ticks every **10** player actions (`0..=9 → 0`) and **persists across `Zone` exits** (`a2b_wizard_toxic_zone_exit`), yet `state.heal_wizard()` unconditionally clears `poisoned` regardless of starting HP (`a2e_wizard_toxic_earth_heal`, `a5c_wand1_heal_no_wiz_los`).',
    status: 'Proven v1.10',
  },
  {
    id: 'tip-streak-zone5-smuggling',
    phase: '50-Game Streak',
    title: 'Smuggle Chests and Scarecrow +44 Across Zone 5 Victory — Purge FollowNextZone Foes',
    rule: 'Before exiting Zone 5, `TimeWarp (27)` spare `Chest`s or charmed `Friend`s into `sec[2]`/`sec[3]` for Game `k+1` Zone 1, keep `Scarecrow +44` alive, and kill every hostile `FollowNextZone (19)` `Animal`.',
    rationale:
      'Zone 5 Victory preserves `gems`, `keys`, `Exit → opposite Entrance`, `warped_actors` (`sec[2]`), and `warped_items` (`sec[3]`) straight into Game `k+1` Zone 1 (`c4_zone5_exit_victory`), whereas `StrongRightArm` clears on new `Game`. Smuggling a `Chest` or 5-HP `Scarecrow` turns Game `k+1` Zone 1 into an immediate snowballed advantage.',
    status: 'Proven v1.10',
  },
];

export const WEIRD_SITUATIONS: WeirdSituation[] = [
  // -------------------------------------------------------------------------
  // CATEGORY 1: Beam & Cast (6)
  // -------------------------------------------------------------------------
  {
    id: 'ws-fire-occupied-and-l-corner',
    title: 'Empty-Tile Fire Silence & Reflection L-Corner Double-Hit (2 Dmg)',
    category: 'Beam & Cast',
    setup:
      'You cast a `Fire (1)` `Wand` through a corridor where an `Animal` stands directly on the beam next to a second `Animal`, OR cast `Fire (1)` / `Debris (2)` with `Reflection (42)` around an L-corner wrapping an `Animal`.',
    outcome:
      'The occupied beam tile deals **0 `Fire` damage** to its orthogonal neighbor, whereas the `Animal` tucked inside the `Reflection (42)` L-corner takes **2 damage** and dies immediately if it is a full-HP `Lizard`!',
    engineReason:
      '`Fire (1)` explicitly skips any beam tile occupied by an actor before radiating across open orthogonal edges. Meanwhile, both `Fire (1)` and `Debris (2)` iterate over every tile in `beam.tiles()` independently — so an inside-corner tile adjacent to both the incoming and outgoing legs of a 90° reflection is struck **twice**.',
    tacticalTakeaway:
      'Never rely on `Fire (1)` radiating out of an occupied beam tile; conversely, actively aim `Reflection + Fire` or `Reflection + Debris` around L-corners to one-shot `2`-HP `Lizard`s.',
    traceIds: ['c13a_reflection_fire_corner', 'c13b_reflection_debris_corner', 'c13c_fire_adj_occupied_beam'],
  },
  {
    id: 'ws-attack-then-teleport',
    title: 'Ghost of the Slain: [Attack (0), Teleport (20)] Refuses to Land',
    category: 'Beam & Cast',
    setup:
      'A 1-HP `Shrimp` stands on the final tile of your beam. You cast a `Wand` holding `Attack (0)` in `slot 0` and `Teleport (20)` in `slot 1`, expecting `Attack` to clear the tile so `Teleport` lands there.',
    outcome:
      'The `Shrimp` dies in `slot 0`, leaving `beam.end_tile()` visually empty — yet `Teleport (20)` in `slot 1` **fizzles completely** and does not even reveal itself!',
    engineReason:
      'Before executing `slots[0..5]`, `step_cast` snapshots `initial_end_occupied` and `initial_beam_had_animals`. `Teleport (20)` checks `initial_end_occupied` rather than live board occupancy after earlier slots.',
    tacticalTakeaway:
      'Never plan a lethal-clear + `Teleport` escape onto the tile of an `Animal` standing at `beam.end_tile()`, and do not assume a dud `Teleport` means the `Wand` lacks `Teleport` if the end tile started occupied.',
    traceIds: ['c9_attack_then_teleport_end'],
  },
  {
    id: 'ws-delayed-golden',
    title: 'Posthumous Golden (39) Triggered Turns Later by Thorns or Toxic',
    category: 'Beam & Cast',
    setup:
      'You fire an unidentified `Wand` that places `Thorns (33)` or inflicts `Toxic (26)` on a `Frog` without killing anything immediately. Three turns later, while you are across the room, the `Frog` steps onto the `Thorns` or ticks `4 → 0` on `Toxic` and dies.',
    outcome:
      'A `Treasure` bursts onto the dead `Frog`’s tile AND an unrevealed slot on your original `Wand` suddenly flips open to reveal **`Golden (39)`**!',
    engineReason:
      'The engine persists originating `Wand` provenance (`0..=5`) inside `tiles[x][y].0` (`thorns_wand`) and `actor.extra[1]` (`poison_wand`). When `Thorns` or `Toxic` delivers a lethal tick, `damage_animal` inspects `wands[src]` for `Golden (39)` and both spawns the `Treasure` (< 10 cap) and reveals the slot.',
    tacticalTakeaway:
      'Treat `Thorns` + `Golden` and `Toxic` + `Golden` as real `Treasure` engines — and remember `Artifact`-sourced `Toxic` (`PermutationSphere +26`, `Mushrooms +50`) stores `6 + owned_slot` instead, so it never triggers `Wand` `Golden`.',
    traceIds: ['c10a_golden_thorns_delayed_kill', 'c10b_golden_toxic_delayed_kill'],
  },
  {
    id: 'ws-protect-plus-instant',
    title: 'Time-Frozen Shield: Protect (45) Survives Across Instant (44)',
    category: 'Beam & Cast',
    setup:
      'You cast a `Wand` carrying both `Protect (45)` and `Instant (44)` while at least one `Animal` is alive. `Instant` skips the `Animal` phase so you immediately take a second turn.',
    outcome:
      '`Protect (45)` is **not wasted** on the skipped turn — its shield stays armed across your free action and reflects every melee attack during the *following* `Animal` phase!',
    engineReason:
      '`protect_wand` (`header_15_19[2]`) is armed during `step_cast` and cleared only at the end of `run_animal_phase()`. Because `Instant (44)` returns before `run_animal_phase()`, `protect_wand` persists seamlessly into your next turn.',
    tacticalTakeaway:
      'With `Protect + Instant` on one `Wand`, you can safely step directly into a cluster of `Lizard`s or `Shrimp`s on your free turn and watch `Protect` reflect every adjacent attacker at once.',
    traceIds: ['c11_protect_plus_instant'],
  },
  {
    id: 'ws-short-beam-wrap-silence',
    title: 'Double Stealth Modifiers: Silent ShortBeam (43) & Origin-Loop Wrap (41)',
    category: 'Beam & Cast',
    setup:
      'Case A: You fire a `ShortBeam (43)` `Wand` at an `Animal` backed by a wall (or empty lane). Case B: Standing on the West border, you fire a `Wrap (41)` `Wand` East across a clear row straight into the East border.',
    outcome:
      'In Case A, `ShortBeam (43)` stays **completely hidden**. In Case B, the beam triggers East-border effects (`StrongRightArm (17)`) via `touched_outer`, stops cleanly before re-entering the `Wizard`, and leaves **`Wrap (41)` completely hidden**!',
    engineReason:
      'v1.10 sets `used_short = true` only when `ShortBeam` prevents stepping onto an unvisited tile. Likewise, when `Wrap` targets a `visited` tile (including `origin`), `beam::trace` breaks before setting `used_wrap = true` (even though `bounced_outer` still updates `touched_outer`).',
    tacticalTakeaway:
      'Never rule out `ShortBeam` after hitting a wall-backed `Animal`, and never rule out `Wrap` after firing across a completely unobstructed row/column from an outer edge!',
    traceIds: ['beam_o45_short_no_animal', 'beam_o48_short_exact_last', 'full_game_unsynced_run1_01_z1'],
  },
  {
    id: 'ws-shrimp-cocktail-full-hp',
    title: 'Full-HP ShrimpCocktail Total Fizzle & Last-Charge LeftRoot Mercy',
    category: 'Beam & Cast',
    setup:
      'Case A: At `5/5` HP, you shoot a `ShrimpCocktail (5)` `Wand` straight through three `Shrimp`s. Case B: On your final remaining `Wand` `Charge` across `wands[0..5]`, you shoot a `LeftRoot (19)` `Wand` into the West outer border.',
    outcome:
      'In Case A, **all three `Shrimp`s survive untouched** and `ShrimpCocktail` stays hidden! In Case B, you are **not rooted** and `LeftRoot` stays hidden!',
    engineReason:
      '`ShrimpCocktail (5)` gates its entire execution on `wizard.hp < 5` (healing `+1` per slain `Shrimp` only when wounded). `LeftRoot (19)` explicitly checks that `>= 1` `Charge` remains across `wands[0..5]` after spending the current cast so the `Wizard` can never soft-lock unable to move or cast.',
    tacticalTakeaway:
      'A `Wand` that dudded on a `Shrimp` at `5/5` HP can still be `ShrimpCocktail (5)`! And firing your last active `Charge` West is 100% immune to `LeftRoot` (though it will not reveal `LeftRoot`).',
    traceIds: ['c6_shrimp_cocktail_hp5', 'c6_shrimp_cocktail_hp4', 'eff_o55_19_last_charge'],
  },

  // -------------------------------------------------------------------------
  // CATEGORY 2: AI & Combat (4)
  // -------------------------------------------------------------------------
  {
    id: 'ws-eat-corpses-skips-melee',
    title: 'Blood-Lunch Pacifism: EatCorpses (12) Skips Adjacent Melee',
    category: 'AI & Combat',
    setup:
      'An injured `EatCorpses (12)` `Frog` (`2/3` HP) stands directly adjacent to your `Wizard` on a bloodstained tile.',
    outcome:
      'Instead of biting you for `1` HP, the `Frog` politely wipes the bloodstain off the floor, heals to `3/3` HP, and **ends its turn without attacking**!',
    engineReason:
      'Inside `try_single_actor`, Step `2b` (`EatCorpses`) executes **before** Step `3` (adjacent melee) and before `Shuffle(ai_dirs)` (`0` RNG draws). If injured and standing on `blood > 0`, it heals `+1` and returns `Done` immediately (it never eats at full HP and never detours off-path for blood).',
    tacticalTakeaway:
      'Exploit bloodstains as tempo shields: killing a `Shrimp` beside an injured `EatCorpses` `Foe` (splattering blood underneath it) cancels its next melee attack for free!',
    traceIds: ['a1e_eat_corpses_vs_adjacent_melee', 'a1f_eat_corpses_full_hp', 'a1g_eat_corpses_offpath_blood'],
  },
  {
    id: 'ws-ghost-flee-overrides',
    title: 'Three Secret Ways to Kill an Uncornered Ghost in One Hit',
    category: 'AI & Combat',
    setup:
      'An uncornered `Ghost` sits in the open center of the room with 3 open escape tiles. Normally, bumping it chases it away.',
    outcome:
      'It dies **on the spot** without fleeing in three cases: **(1)** your `Wizard` has armed `StrongRightArm`, **(2)** the `Ghost` is `asleep`, or **(3)** another `Ghost` (hostile or friendly) attacks it!',
    engineReason:
      '`step_move` bypasses `try_ghost_flee` whenever `strong_right_arm_wand >= 0` (consuming `1` `Shuffle(ai_dirs)` and dealing `u8::MAX` dmg) or `target.asleep == true`. Inside `ai.rs`, `Ghost`-vs-`Ghost` adjacent combat also resolves as a direct `1`-dmg kill (`2` `ai_dirs` shuffles) rather than a flee push.',
    tacticalTakeaway:
      'Stop wasting 4–6 movement turns herding `Ghost`s into dead-ends in Zone 3 or the Secret Room whenever you have `StrongRightArm`, `Sleep`, or a charmed friendly `Ghost` (`Mask` / `FrogStatue +33`).',
    traceIds: ['c5a_sra_melee_noncorner_ghost', 'c14a_hostile_ghost_vs_friendly_ghost', 'c14d_wizard_melee_sleeping_ghost'],
  },
  {
    id: 'ws-charm-without-waking',
    title: 'Hypnotic Slumber: Mask (6) & FrogStatue (4) Never Wake Sleeping Targets',
    category: 'AI & Combat',
    setup:
      'You put a `Ghost` or `Frog` to sleep (`Sleep (22)` or `Mushrooms +51`), then charm it with `Mask (6)` or `FrogStatue (4)` expecting it to wake up and fight for you.',
    outcome:
      'Its allegiance flips to `Friend` (`friendly = true`), yet it stays **fast asleep** — and because `Friend`s never wake from proximity, it will snooze forever unless struck by damage!',
    engineReason:
      'Neither `Mask (6)` nor `FrogStatue (4)` clears `actor.asleep`, and Step `2` of `try_single_actor` checks proximity waking **strictly for `Foe`s** adjacent to `Wizard` or `Scarecrow` — never for `Friend`s.',
    tacticalTakeaway:
      'Charm *before* sleeping — or if you accidentally charm a sleeping ally, remember it will sit permanently immobile as a wall-blocker unless woken by 1 dmg (or `TimeWarp`ed).',
    traceIds: ['c14b_mask_wakes_sleeping_ghost', 'c14c_frogstatue_wakes_sleeping_frog'],
  },
  {
    id: 'ws-second-frog-exit-reroute',
    title: 'Back-Door Reinforcement Frog Reroutes Straight Onto the Exit Tile',
    category: 'AI & Combat',
    setup:
      'A `Scarecrow` or actor keeps `entrance.tile()` occupied so the 24-action reinforcement `Frog` remains queued entering at the entrance until the 2nd reinforcement `Frog` triggers 20 actions later.',
    outcome:
      'Instead of stacking on the entrance, the 2nd reinforcement `Frog` **spawns directly inside `exit.tile()`**!',
    engineReason:
      'In `tick_action_counter`, the engine checks whether an entering reinforcement `Frog` is already queued at `entrance.tile()`. If so, it deterministically falls back to `exit.tile()` (`0` RNG draws) so reinforcements cannot be choked at the entrance.',
    tacticalTakeaway:
      'Never assume body-blocking `entrance.tile()` with a `Scarecrow` pauses the reinforcement clock — guard your path to `exit.tile()` once `reinforcements_spawned >= 1`!',
    traceIds: ['d_art5_ai_reinforce_blocked_2'],
  },

  // -------------------------------------------------------------------------
  // CATEGORY 3: Artifacts & Upgrades (5)
  // -------------------------------------------------------------------------
  {
    id: 'ws-mushrooms-cap-overshoot',
    title: 'Breaking the Sacred 10-Cap: Mushrooms +53 Pushes a Zone to 14/10 Treasures!',
    category: 'Artifacts & Upgrades',
    setup:
      'You have already spawned `7`, `8`, or `9` extra `Treasure`s in the current `Zone` (`MAX_EXTRA_TREASURES = 10`), and fire `Mushrooms (6)` with Upgrade `53` (*Tesouro de Cinco*) across `≥ 5` connected `Animal`s.',
    outcome:
      'Instead of stopping at `10`, `Mushrooms +53` spawns **all 5 `Treasure`s** — driving `extra_treasures_spawned` to `12`, `13`, or **`14 / 10`**! Yet firing it at `10/10` spawns `0` (while still consuming `hit_len` shuffle draws!).',
    engineReason:
      'Unlike every other `Treasure` generator in the engine (which checks `< 10` per spawned `Item`), `Mushrooms +53` shuffles all `hit_len` hit tiles first, checks `extra_treasures_spawned < 10` **exactly once**, and then unconditionally spawns all 5 `Treasure`s.',
    tacticalTakeaway:
      'Never fire `Mushrooms +53` at `0/10` if you have other `Treasure` engines in the `Zone` — farm up to `9/10` first, then trigger `+53` to shatter the cap (`9 → 14`, worth up to `+31.5` expected Stage-3 pts in one `Zone`)!',
    traceIds: ['d_art6_upg53_five_cap7', 'd_art6_upg53_five_cap10'],
  },
  {
    id: 'ws-mushrooms-heal-one-combo',
    title: 'The Phantom Bridge: Mushrooms +54 + 55 Ignores Wizard Count & Excludes Scarecrow',
    category: 'Artifacts & Upgrades',
    setup:
      'You stand adjacent to a single `Animal` with `Mushrooms +54` (*Curar*) and `+55` (*Tesouro de Um*), OR place a `Scarecrow` between two `Animal`s expecting `Mushrooms` to bridge across it.',
    outcome:
      'In Case A, `Mushrooms` heals `Wizard +1` HP (curing `Toxic`) AND **still triggers `Tesouro de Um (55)` for 2 `Treasure`s**! In Case B, `Mushrooms` stops dead at the `Scarecrow` without targeting, bridging through, or healing it.',
    engineReason:
      '`Mushrooms +54` traverses and heals the `Wizard` without counting `Wizard` toward `hit_len` (whereas connected `Friend`s ARE counted in `hit_len`), so `hit_len` stays `1` and fires v1.10’s 2-`Treasure` `Tesouro de Um`. Meanwhile, `Scarecrow` (`kind = 5`) is 100% excluded from `Mushrooms`’s flood-fill.',
    tacticalTakeaway:
      'Pair `Mushrooms +54` and `+55` aggressively — bridging through yourself to a solo `Animal` gives a free heal plus 2 `Treasure`s — and never use a `Scarecrow` as a `Mushrooms` conduit.',
    traceIds: ['d_art6_upg54_55_wiz_count', 'd_art6_core_scarecrow_bridge', 'art6_mushrooms_upg_55_two_treasures'],
  },
  {
    id: 'ws-haruspex-double-archive',
    title: 'Haruspex +2 Re-Roll Gate & The Double-Archive Echo (+2 + +3)',
    category: 'Artifacts & Upgrades',
    setup:
      'You own `Haruspex` with Upgrade `2` (*Esquecer*) and Upgrade `3` (*O Arquivo*). Case A: You target an unrevealed slot `(x, y)`. Case B: You target an *already-revealed* slot `(x, y)` holding `Attack (0)` which re-rolls into `Fire (1)`.',
    outcome:
      'In Case A, `Haruspex +2` **only reveals** the slot (`0` `sample_slot` re-roll draws!). In Case B, it re-rolls the slot into `Fire (1)` (keeping it revealed) AND `O Arquivo (+3)` reveals **all copies of BOTH `Attack (0)` AND `Fire (1)`** across `wands[0..5]` (never `wands[5]`)!',
    engineReason:
      'In `artifact.rs`, `Haruspex +2` checks `if was_revealed` before invoking `sample_slot`, then `Haruspex +3` calls `w.reveal(old_eff); w.reveal(new_eff);` across `wands[..5]`.',
    tacticalTakeaway:
      'With `Haruspex +2 + 3`, targeting an already-revealed common effect (like `Attack` or `LeftRoot`) gives a **two-for-one archive sweep** across all 5 active `Wand`s in a single turn!',
    traceIds: ['d_art0_upg2_forget', 'd_art0_upg2_forget_already_rev', 'd_art0_upg2_3_already_rev'],
  },
  {
    id: 'ws-scarecrow-diagonal-betrayal',
    title: 'Scarecrow +45 Diagonal Friendly Fire & LongHand +9’s False Cognate',
    category: 'Artifacts & Upgrades',
    setup:
      'Case A: Your `Scarecrow +45` (*Explosão*) dies while you stand diagonally adjacent to it. Case B: You collect a `Potion` with `LongHand +9` (*Embriaguez*, Portuguese: *"Poção cura todos"*) while wounded `Foe`s are on the board.',
    outcome:
      'In Case A, `Scarecrow +45` blasts you diagonally for **`1` damage** (and hits `Friend`s too!). In Case B, **`Wizard` heals completely to `5/5` HP** while **zero `Animal`s** are healed!',
    engineReason:
      '`Scarecrow +45` mirrors `Explosion (3)`’s full 3×3 Moore neighborhood (`|dx| <= 1 && |dy| <= 1`) including `Wizard` and diagonals. Conversely, `"cura todos"` in `LongHand +9` is Michael Brough’s Portuguese phrasing for *"heals all [of the Wizard’s HP]"*, setting `wizard.hp = 5` and curing `Wizard` `Toxic` without touching any `Animal`.',
    tacticalTakeaway:
      'Never fear `LongHand +9` healing `Rooster`s or `Frog`s — it is an unconditional `5/5` full heal for the `Wizard`! And treat a `1`-HP `Scarecrow +45` like a live grenade on diagonals.',
    traceIds: ['d_art5_upg45_explosion', 'd_art5_upg47_wand_hits_scarecrow', 'd_art1_upg9_potion_all'],
  },
  {
    id: 'ws-trash-rod-77-double-recycle',
    title: 'Not an Infinite Loop: TrashRod +77 Consumes Itself for a Double-Recycle',
    category: 'Artifacts & Upgrades',
    setup:
      'With `≥ 1` `Gem` and two discarded `Artifact`s, you activate `TrashRod (9)` carrying Upgrade `77` (*Reciclar Caro*), expecting `TrashRod` to stay active for a Gem-powered infinite loop.',
    outcome:
      '`TrashRod` **still discards itself**, restores your chosen `Artifact` to `active[0]`, and spends `1` `Gem` to **also randomly restore a second discarded `Artifact` into `active[1]`**!',
    engineReason:
      'Unlike `Cobrir Caro` (`31`, `60`), `Reciclar Caro (77)` never sets `keep_active = true`. Instead, after moving `TrashRod` out of `active[0]` and pushing your chosen slot to `active[0]`, if `gems >= 1` and another discarded slot exists, it draws `next_index` over remaining discarded slots and inserts that 2nd `Artifact` at `active[1]`.',
    tacticalTakeaway:
      'Use `TrashRod +77` as a surgical 1-`Gem` double-reload: keep your discard pile limited to your two strongest `Artifact`s before triggering it so you recover *both* with `100%` certainty.',
    traceIds: ['d_art9_upg77_recycle_gem2', 'd_art9_upg77_recycle_gem0'],
  },

  // -------------------------------------------------------------------------
  // CATEGORY 4: Economy & Caps (1)
  // -------------------------------------------------------------------------
  {
    id: 'ws-rooster-cap10-silence',
    title: 'The Empty-Handed Rooster at 10/10 Cap & Stage-3’s Secret O Cofre',
    category: 'Economy & Caps',
    setup:
      'Case A: After spawning 10 extra `Treasure`s in a `Zone`, you kill a `Rooster` with a `Golden (39)` `Wand`. Case B: With all 5 `Artifact`s fully maxed (`20/20` upgrades), you collect your 5th `Gem`.',
    outcome:
      'In Case A, the `Rooster` drops **nothing** and `Golden (39)` stays **completely hidden**! In Case B, Option 2 of *Escolha tesouro* transforms from *Duas Gemas* (`+2` gems) into ***O Cofre* (`+5` pts, `0` RNG draws)**!',
    engineReason:
      'Both `Rooster` death drops and `Golden (39)` route through `spawn_extra_treasure`, which immediately returns `false` when `extra_treasures_spawned >= 10` (so `golden_dropped_treasure` stays `false`). In `choose_modal`, modal `[25, -1, -1, 0]` checks `owned_count >= 5` on choice `2`, awarding `+5` `Score` instead of `+2` `gems`.',
    tacticalTakeaway:
      'Once `extra_treasures_spawned == 10`, stop killing `Rooster`s (`TimeWarp` them instead!) and stop expecting `Golden` reveals; at Stage 3, treat every `Gem` as a guaranteed `2.00`-pt investment.',
    traceIds: ['c1_cap10_rooster_drop', 'c1_cap10_golden', 'c3c_5gem_5maxed_opt2'],
  },

  // -------------------------------------------------------------------------
  // CATEGORY 5: Procedural & RNG (2)
  // -------------------------------------------------------------------------
  {
    id: 'ws-golden-terminal-bug',
    title: 'The Golden (39) Overwrite Quirk: Why Only slots[4] Unlocks Golden on Forget',
    category: 'Procedural & RNG',
    setup:
      'Your `Wand` holds `Attack (0)` in `slot 1`, `Fire (1)` in `slot 2`, `Explosion (3)` in `slot 3`, and `Instant (44)` in `slot 4`. You repeatedly use `Forget (47)` / `Haruspex +2` on `slot 0` hoping to roll `Golden (39)`.',
    outcome:
      'Across a million attempts, `Golden (39)` will roll **exactly `0` times (`0.000%`)** — even though three massive kill effects sit directly below `slot 0`!',
    engineReason:
      'In v1.10’s `sample_slot` loop for candidate `39`, the official code loops `for i = y+1..5` and **assigns** `allow_golden = (slots[i] in GOLDEN_UNLOCK)` instead of OR-ing (`|=`). The final iteration `i = 4` overwrites every earlier slot, making `slots[4]` the sole gatekeeper (and `RoosterDeath (9)` is excluded from `GOLDEN_UNLOCK`).',
    tacticalTakeaway:
      'Inspect `slots[4]` first before ever spending `Forget` or `Haruspex +2` hunting for `Golden`: only `31.11%` of `Wand`s can roll it at all!',
    traceIds: ['wand_o38_g2_w1_k00', 'wand_o38_g3_w1_k00', 'wand_o38_g4_w1_k00'],
  },
  {
    id: 'ws-zone5-timewarp-cross-game',
    title: 'Inter-Game Smuggling Across Zone 5 Victory & Penetration’s Multi-Wall Demolition',
    category: 'Procedural & RNG',
    setup:
      'Case A: In Zone 5, you `TimeWarp (27)` a `Chest` (or leave a `FollowNextZone` `Rooster` alive) and step through the `Exit` to win the `Game`. Case B: You cast a `Wand` with `Demolition (31)` in `slot 0` and `Penetration (40)` in `slot 4` across two inner walls.',
    outcome:
      'In Case A, the `Chest` (and any living `FollowNextZone` `Foe` or `Scarecrow +44`!) **materializes inside Game `k+1` Zone 1**! In Case B, **both inner walls shatter simultaneously**, even though `Demolition` sits above `Penetration`!',
    engineReason:
      'Zone 5 Victory persists `warped_actors` (`sec[2]`) and `warped_items` (`sec[3]`) alongside `Exit → opposite Entrance` (`sec[0][17..=18]`) into `start_next_streak_game()`. Meanwhile, `Beam` tracing resolves all modifiers (`40..=43`) *before* `slots[0..5]` execute, recording every pierced wall in `beam.pierced_mask` for `Demolition` and `ThePillar`.',
    tacticalTakeaway:
      'Use Zone 5 `TimeWarp` as an inter-`Game` vault to kickstart Game `k+1`, purge `FollowNextZone` `Foe`s before winning, and never worry about slot order between `Penetration` and `Demolition` / `ThePillar`.',
    traceIds: ['c4_zone5_exit_victory', 'c5b_sra_zone_exit_persist', 'c12a_penetration_demolition_2walls', 'c12c_demolition_before_penetration_2walls'],
  },
  {
    id: 'ws-wand-heal-heals-wizard',
    title: 'Friendly Fire From a Foe: Hostile WandHeal (1) Heals & Cures Your Wizard',
    category: 'AI & Combat',
    setup:
      'A hostile `Rooster` carries `Streak` `Wand 1` (*Varinha com Curar* / `WandHeal`). An injured `Lizard` (`1/2` HP) stands between the `Rooster` and your wounded (or poisoned!) `Wizard`.',
    outcome:
      'The `Rooster` fires its healing beam down the row to mend the `Lizard` — and the beam passes straight through your `Wizard`, **healing you `+1` HP and curing `Wizard` `Toxic`**!',
    engineReason:
      '`WandHeal (1)` scans `ai_dirs` off-LOS for any beam touching a damaged same-faction ally (`hp < max_hp`), then unconditionally heals **every actor on the beam** `+1` HP (`0` extra RNG draws).',
    tacticalTakeaway:
      'Against a `WandHeal` species, deliberately wound one nearby `Foe` and line yourself up behind it to hijack free heals and purge `WandToxic`!',
    traceIds: ['a5a_wand1_heal_ally', 'a5c_wand1_heal_no_wiz_los'],
  },
  {
    id: 'ws-personal-wand-escapes-caps',
    title: 'The Smuggled Duplicate: PersonalWand Escapes Cross-Wand Caps (and Never Recharges on Exit)',
    category: 'Artifacts & Upgrades',
    setup:
      'Across your 5 main `Wand`s (`wands[0..5]`), you already revealed unique `cap = 1` effects like `Duplicate (24)` or `TimeWarp (27)`. Then `PersonalWand` (`wands[5]`) slides into `active[0]`.',
    outcome:
      '`PersonalWand` can legally hold a **2nd `Duplicate (24)`** or **2nd `TimeWarp (27)`**! Yet when you step through the `Zone` `Exit`, `wands[0..5]` all recharge while `PersonalWand` stays at `0` charges!',
    engineReason:
      'Fresh-`Game` generation enforces `max_cross_wand_copies` only across `wands[0..5]` and samples `wands[5]` with `cross_counts = None` (`charges = 2`, `0` revealed until reaching `active[0]`). `exit_zone` likewise loops strictly over `wands[0..5]`.',
    tacticalTakeaway:
      'Never cross off `cap = 1` effects when deducing `PersonalWand`, and remember only `TrashRod` (or a new `Game`) refills its `2..6` `Charge`s.',
    traceIds: ['d_art8_zone_exit_chg1', 'd_art8_zone_exit_chg0', 'd_art8_upg68_71_trashrod_restore'],
  },
  {
    id: 'ws-five-gem-rgb-chroma-loop',
    title: 'The 96-Draw Color Critique: 5-Gem Artifact Cards Reject Muddy Pastels in Real Time',
    category: 'Procedural & RNG',
    setup:
      'You pick up your 5th `Gem` (owning `< 5` `Artifact`s), opening the 2-card *Escolha um artefato* modal.',
    outcome:
      'Before letting you pick a card, the game’s RNG can burn `6`, `12`, `24`, or even **`96` consecutive LCG draws** silently generating and discarding pairs of card background colors!',
    engineReason:
      'To guarantee visually crisp, distinguishable `Artifact` cards, `check_five_gem_offer` loops drawing `6` bytes (`128 + Int(Rnd() * 128)`) until **both** cards satisfy `|r - m| + |g - m| + |b - m| >= 64` (high saturation) AND `|r_0 - r_1| + |g_0 - g_1| + |b_0 - b_1| >= 128` (high pairwise contrast)!',
    tacticalTakeaway:
      'Pure aesthetic polish hidden inside the deterministic PRNG stream — and a classic example of why bit-for-bit oracle verification had to model even UI color rejection loops.',
    traceIds: ['tb3_02_fifth_gem_offer', 'b2_fifth_gem_open_modal', 'd_bonus_5gem_rgb_s1'],
  },
];
