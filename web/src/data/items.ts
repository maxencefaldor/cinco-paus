import type { ItemEntry, ModalGuideEntry } from './types';

export const ITEMS: readonly ItemEntry[] = [
  {
    id: 0,
    slug: 'key',
    namePt: 'A Chave',
    nameEn: 'The Key',
    scoreValue: '+1 pt',
    isTreasure: false,
    summary:
      'Awards 1 Score and unlocks all purple Locks in the current Zone. If the Zone is already unlocked, it stores 1 Key (up to 5) for a Secret Door.',
    explanation: [
      'Every normal Zone and every Secret Room spawns one Key on an open tile and one locked Treasure behind purple Locks. Picking up the Key by walking, Collection, or Long Hand always awards 1 Score.',
      'If the current Zone still has an active locked Treasure, picking up the Key opens every purple Lock in the Zone, including shortcut Locks in Zone 4. This action stores 0 Keys.',
      'If the Zone is already unlocked, picking up the Key stores 1 Key toward a Secret Door. Stored Keys persist across Zones and Games up to a hard cap of 5.',
      'Bypassing the Locks first opens every Lock automatically. When you collect the locked Treasure with Collection, Teleport, or Long Hand, or break a Wall into it with Demolition, the untouched floor Key becomes a stored Key.',
      'Key is an Item (id 0), not a Treasure. Keys never appear in `zone_deck` or `extra_deck`, and the generated Key does not count against the 10-extra-Treasure cap. However, Polymorph (Effect 23) can roll a Key, and Duplicate (Effect 24) can copy one if cap space remains.',
    ],
    pseudocode: `on collect Key:
  score += 1
  if Zone still has an active locked_treasure:
    unlock_all_locks()        // opens all Locks; stores 0 Keys
    locked_treasure = None
  else if keys < 5:
    keys += 1                 // saved across Zones/Games (cap 5)
  // At 5 Keys, pickup still awards +1 Score`,
    quirks: [
      'A Key never unlocks a Zone and stores itself on the same pickup. The sole exception is Long Hand Upgrade 13 (The Key), which opens all active Locks and stores 1 Key together.',
      'Stored Keys carry across Zone Exits and Zone 5 Victory up to a cap of 5. Extra Keys picked up at 5 Keys still award 1 Score.',
      'Polymorph (Effect 23) rolls uniformly across all five floor Item IDs (0 to 4) excluding the current type. It can turn a Gem, Potion, Book, or Chest into a Key.',
      'Collection (Effect 35) and Long Hand (Artifact 1) pick up Keys normally. Duplicating a Key with Duplicate (Effect 24) uses 1 slot of the 10-extra-Treasure cap.',
      'A Foe carrying Wand with Collection (#8) can destroy the floor Key from across the Zone. If it destroys the locked Treasure instead, it unlocks the Zone for you.',
    ],
    strategy: [
      'Unlock the Zone before touching the Key to bank Keys for a Secret Room. Use Collection (35), Demolition (31), Teleport (20), Teleport Other (21), Time Warp (27), Permutation Sphere, Long Hand, or Artifact Open upgrades.',
      'In Zone 4, picking up the Key removes nearly four purple Locks at once. Cast Hidden Treasure (Effect 37) before unlocking, and cast The Pillar (Effect 38) afterward.',
      'Use Duplicate (24) on a Key in an unlocked Zone, or move a spare Key across an Exit with Time Warp (27), to reach 5 Keys faster.',
    ],
    traceIds: [
      'tb_o43_05_pickup_key',
      'tb3_01_pickup_key_unlocks',
      'c2_key_cap_at_5',
      'eff_o71_23_poly_gem_roll0',
      'd_art1_upg13_keys0',
    ],
  },
  {
    id: 1,
    slug: 'gem',
    namePt: 'A Gema',
    nameEn: 'The Gem',
    scoreValue: '+1 pt',
    isTreasure: true,
    summary:
      'Awards 1 Score and stores 1 Gem across your Streak. Every 5 stored Gems open a choice modal for Artifacts, Artifact Upgrades, or Stage-3 Treasures.',
    explanation: [
      'Picking up a Gem awards 1 Score and adds 1 to your stored Gem counter. Stored Gems persist across Zone Exits and across Zone 5 Victory throughout your Streak.',
      'When a turn ends with 5 or more stored Gems and no modal is open, the game spends 5 Gems and opens a progression modal. Below 5 owned Artifacts, it offers 2 new Artifacts. With 5 owned Artifacts, it upgrades an unmaxed Artifact.',
      'Once all 5 owned Artifacts hold 4 upgrades each (20 total upgrades), every 5 Gems open a Treasure Choice modal whose third card is a 5-point Chest.',
      'Stored Gems also pay for Expensive (Caro) Effects and upgrades: Expensive Kill (48), Long Hand Extra Gem, Recharge Lantern Expensive Identify, Permutation Sphere and Escape Cloak Expensive Cover, Frog Statue Expensive Rooster, Mushrooms Expensive Connect, and Trash Rod Expensive Recycle.',
    ],
    pseudocode: `on collect Gem:
  score += 1
  gems += 1

at end of turn (if gems >= 5 and no modal is open):
  gems -= 5
  if owned_artifacts < 5:
    open Stage 1 Artifact Choice (2 Artifacts)
  else if any Artifact has < 4 upgrades:
    open Stage 2 Artifact Upgrade
  else:
    open Stage 3 Treasure Choice (2 Potions / 2 Books / Chest)`,
    quirks: [
      'At Stage 3, 5 Gems convert into a 5-point Chest in addition to the 1 pickup Score per Gem. Each Gem has an exact floor of 2.00 points, so spending 1 stored Gem has a 1.00-point opportunity cost.',
      'The 5-Gem check runs at turn end, after the Animal phase and 24-Action timer (or after an Instant cast), and also immediately upon entering a new Zone if a warped 5th Gem lands on the Wizard’s arrival tile. Spending a Gem on Expensive Kill or Expensive Cover during that turn can keep you below 5 Gems.',
      'Long Hand Upgrade 11 (Extra Gem) stores 2 Gems from one pickup. Moving from 3 to 5 Gems triggers the modal on that turn.',
      'Every fresh 5-Zone `zone_deck` contains 1 Gem, 1 Potion, 2 Books, and 1 Chest.',
    ],
    strategy: [
      'In Stages 1 and 2, save stored Gems for permanent Artifacts and Artifact Upgrades instead of spending them on minor fights.',
      'At Stage 3, spend stored Gems when a single Gem nets more than 1 point of value. Examples include Expensive Kill (48) on a Rooster (+2.25 average loot and up to 3 Health saved) and Trash Rod Upgrade 77.',
      'Track `extra_deck` draws: each 5-card refill contains 1 or 2 Gems alongside Potions, Books, and Chests.',
    ],
    traceIds: [
      'tb2_13_south_gem5',
      'tb3_02_fifth_gem_offer',
      'b2_fifth_gem_open_modal',
      'c3c_5gem_5maxed_opt2',
      'd_art1_upg11_gem_3to5_modal',
    ],
  },
  {
    id: 2,
    slug: 'potion',
    namePt: 'A Poção',
    nameEn: 'The Potion',
    scoreValue: '+1 pt',
    isTreasure: true,
    summary:
      'Awards 1 Score, restores 1 Health to the Wizard (up to 5), and cures Wizard Toxic even at full Health.',
    explanation: [
      'Collecting a Potion by walking, Collection, or Long Hand awards 1 Score and restores 1 Health to the Wizard, capped at 5 Health.',
      'Picking up a Potion always cures Wizard Toxic and resets its 10-Action counter to 0, even when the Wizard is already at 5 Health.',
      'Every fresh 5-Zone `zone_deck` contains 1 locked Potion. Each 5-card refill of `extra_deck` contains 1 or 2 Potions.',
    ],
    pseudocode: `on collect Potion:
  score += 1
  Wizard.health = min(Wizard.health + 1, 5)
  Wizard.poisoned = false
  Wizard.toxic_counter = 0

// With Long Hand Upgrade 9 (Drunkenness):
//   Wizard.health = 5 (full heal + cure Toxic; heals 0 Animals)`,
    quirks: [
      'Always cures Wizard Toxic even at 5 Health.',
      'Long Hand Upgrade 9 (Drunkenness, "Poção cura todos") sets Wizard Health to 5 and cures Toxic. It heals 0 Animals and 0 Scarecrows.',
      'If a Foe carrying Wand with Collection (#8) destroys a floor Potion, that Animal heals 1 Health up to its species maximum.',
      'Collect floor Potions before exiting even at 5 Health to claim the 1 Score, unless you plan to Polymorph or Time Warp them.',
    ],
    strategy: [
      'At 5 Health without Toxic, Polymorph (Effect 23) on a spare Potion gives a 25% chance to create a 5-point Chest and a 25% chance each for Gem, Book, or Key.',
      'When holding Long Hand with Upgrade 9 (Drunkenness), save that Long Hand use for a Potion at 1 or 2 Health to recover 3 or 4 Health.',
      'With Time Warp (Effect 27) at 5 Health, warp a spare Potion into the next Zone to save healing for later rooms.',
    ],
    traceIds: [
      'tb2_11_east_pot',
      'a2d_wizard_toxic_potion',
      'a7b_wand8_collect_potion_key',
      'd_art1_upg9_potion_all',
    ],
  },
  {
    id: 3,
    slug: 'book',
    namePt: 'O Livro',
    nameEn: 'The Book',
    scoreValue: '+1 pt',
    isTreasure: true,
    summary:
      'Awards 1 Score and reveals 1 random unrevealed Effect slot across your five active Wands.',
    explanation: [
      'Picking up a Book awards 1 Score and reveals 1 uniformly random unrevealed Effect slot across your five active Wands (Wands 1 through 5).',
      'Every fresh 5-Zone `zone_deck` contains 2 locked Books alongside 1 Gem, 1 Potion, and 1 Chest. Books never reveal slots on Personal Wand (Artifact 8), which uses its own reveal rules.',
      'Reveal timing depends on the pickup method. Walking onto a Book or Teleporting onto one defers the reveal until the start of the Animal phase, right after actor order shuffles and before any Animal acts. Collection (35) and Long Hand (Artifact 1) reveal immediately.',
    ],
    pseudocode: `on collect Book:
  score += 1
  // Walk or Teleport: reveal runs after Shuffle(actors),
  // before any Animal acts (or right before return on Instant).
  // Collection (35) and Long Hand reveal immediately.
  unrevealed = all (w in 0..5, s in 0..5)
               where !wands[w].slots[s].revealed
  if unrevealed is non-empty:
    pick one uniformly at random and set revealed = true`,
    quirks: [
      'Walking onto a Book (including chasing a Ghost onto its tile) or collecting a Book on the Wizard’s final tile via unified end-of-cast or end-of-artifact pickup (Teleport, Duplicate, The Pillar, Haruspex +1, or Frog Statue +37) defers the reveal until after actor order shuffles and before any Animal acts. Collection (35) and Long Hand (Artifact 1) reveal immediately.',
      'Books reveal slots only on the five active Wands (`wands[0..5]`), never on Personal Wand (`wands[5]`).',
      'If all 25 active Wand slots are already revealed, picking up a Book still awards 1 Score.',
      'Long Hand Upgrade 10 (Deep Study) replaces the 1-slot reveal with a full-Wand reveal. It reveals every hidden slot on one random active Wand that has at least one hidden slot.',
    ],
    strategy: [
      'In Zones 1 and 2, Books reduce scouting risk by revealing key Effects such as Attack, Sleep, Instant, or Duplicate early.',
      'If you own Long Hand with Upgrade 10 (Deep Study), use it on an early Book while Wands still have 4 or 5 hidden slots.',
      'In Zone 5, when most useful Wands are already known, target spare Books with Polymorph (Effect 23) to roll for a 5-point Chest.',
    ],
    traceIds: [
      'tb_o43_15_book_all_rev',
      'tb2_book_1',
      'd_art1_upg10_book_s1',
      'd_art1_upg10_book_s2',
    ],
  },
  {
    id: 4,
    slug: 'chest',
    namePt: 'O Cofre',
    nameEn: 'The Chest',
    scoreValue: '+5 pts',
    isTreasure: true,
    summary:
      'Awards 5 Score on pickup with no secondary effect. Worth five times any other floor Item.',
    explanation: [
      'The Chest awards 5 Score immediately on pickup and has no other effect. Every fresh 5-Zone `zone_deck` contains 1 locked Chest.',
      'Each 5-card refill of `extra_deck` contains 1 Chest (75% chance) or 2 Chests (25% chance).',
      'Every Zone enforces a shared cap of 10 extra Treasures. A random `extra_deck` spawn averages 2.00 to 2.25 points, whereas using Duplicate (Effect 24) on a Chest guarantees 5.00 points per cap slot.',
    ],
    pseudocode: `on collect Chest:
  score += 5
  // With Long Hand Upgrade 12 (Riches): score += 10 total

// Extra-Treasure Bag (extra_deck) refill rule:
//   wild = Uniform(Gem, Potion, Book, Chest)
//   bag = Shuffle([wild, Gem, Potion, Book, Chest])
//   4 draws with 0 Chests -> 100% Chest on draw 5`,
    quirks: [
      'Long Hand Upgrade 12 (Riches) doubles Chest pickup Score from 5 points to 10 points.',
      'Because `extra_deck` refills in 5-item batches with at least one of each Treasure, four draws without a Chest guarantee a Chest on the fifth draw.',
      'Once all 5 Artifacts reach 4 upgrades (20 total upgrades), the third option of the 5-Gem Treasure Choice modal becomes The Chest (+5 Score).',
      'Time Warping a Chest out of Zone 5 carries it across Victory into Game k+1 Zone 1 under a fresh 0/10 extra-Treasure cap.',
    ],
    strategy: [
      'When you have both Duplicate (Effect 24) and a Chest, spend the Zone’s 10-extra-Treasure cap duplicating the Chest before spending cap slots on random spawns (maximum +50 points per Zone).',
      'When a Zone nears 10/10 extra Treasures, use Time Warp (Effect 27) on a Chest to carry it into the next Zone’s fresh cap or into the next Game for Long Hand Riches.',
      'Watch for Foes carrying Wand with Collection (#8): they can remove a floor Chest from across the Zone on Turn 1 if aligned with it.',
    ],
    traceIds: [
      'tb2_10_west_chest',
      'art1_longhand_upg_chest',
      'c3c_5gem_5maxed_opt2',
      'a7a_wand8_collect_chest',
      'c1_cap10_duplicate',
    ],
  },
];

export const MODALS: readonly ModalGuideEntry[] = [
  {
    id: 'five-gem-artifact-choice',
    title: 'Artifact Choice',
    titlePt: 'Escolha um artefato',
    trigger:
      'End a turn with 5+ Gems while owning fewer than 5 Artifacts and no modal is open.',
    summary:
      'Spends 5 Gems to choose permanently between the next two Artifacts in your Streak’s 10-Artifact deck.',
    explanation: [
      'At the start of a new Streak, all 10 Artifacts are shuffled into a fixed deck of five pairs. Each time you reach 5 Gems with fewer than 5 owned Artifacts, the game spends 5 Gems and offers the next pair.',
      'The selected Artifact remains owned for the rest of the Streak (up to 5 owned Artifacts). It enters your active tray during the current Game and can be used once per 5-Zone Game.',
    ],
    choices: [
      {
        label: 'Left Card (Artifact A)',
        detail:
          'Adds the first offered Artifact to your owned set and inserts it into the current active tray.',
      },
      {
        label: 'Right Card (Artifact B)',
        detail:
          'Adds the second offered Artifact to your owned set and inserts it into the current active tray.',
      },
    ],
    quirks: [
      'A new Artifact never evicts the front slot (`active[0]`). If the active tray is empty it takes `active[0]`; otherwise it inserts uniformly into `active[1..]`.',
      'The declined Artifact is removed for the rest of the Streak. Each of the 10 Artifacts is offered at most once.',
      'If Personal Wand (Artifact 8) is chosen while the active tray is empty so it enters `active[0]`, it starts with 2 Charges and immediately reveals 1 random slot.',
      'Resolving this modal does not run an Animal phase or change the 24-Action timer.',
    ],
  },
  {
    id: 'artifact-upgrade',
    title: 'Artifact Upgrade',
    titlePt: 'Melhora um artefato',
    trigger:
      'Enter a Secret Room with an unmaxed Artifact, or end a turn at 5+ Gems with 5 Artifacts (1+ unmaxed).',
    summary:
      'Adds one permanent upgrade to an owned Artifact. Each Artifact holds up to 4 upgrades from its pool of 8.',
    explanation: [
      'Secret Rooms and Stage 2 of 5-Gem progression share this two-step modal. If 2 or more owned Artifacts have fewer than 4 upgrades, Step 1 offers 2 random unmaxed Artifacts. If only 1 unmaxed Artifact remains, Step 1 is skipped.',
      'In Step 2, the game draws 2 never-offered upgrades from that Artifact’s 8-upgrade pool. Both the chosen upgrade and the declined upgrade are marked as offered for the entire Streak, reducing the remaining pool from 8 to 6, 4, and 2 across the four upgrade tiers.',
    ],
    choices: [
      {
        label: 'Step 1 — Choose Artifact (when 2+ unmaxed)',
        detail:
          'Select which of two randomly offered unmaxed Artifacts receives an upgrade.',
      },
      {
        label: 'Step 2 — Choose Upgrade (1 of 2)',
        detail:
          'Attach one of two never-offered upgrades permanently. Both offered upgrades are removed from the Streak pool.',
      },
    ],
    quirks: [
      'Entering a Secret Room starts its timer at 25 and decrements it to 24 when the modal closes. A 5-Gem Stage 2 modal leaves the Zone timer unchanged.',
      'Declining an upgrade in Step 2 removes it permanently from that Artifact’s pool for the rest of the Streak.',
      'Personal Wand (Artifact 8) always offers Identify (64–67) versus Savings (68–71). Identify reveals 1 hidden slot immediately only when Personal Wand sits at `active[0]`. Savings grants +1 Charge immediately and, if Personal Wand was discarded, prepends it to `active[0]`.',
      'If you hold 5 or more Gems when closing a Secret Room Upgrade Step 2 modal, the 5-Gem modal opens immediately afterward.',
      'Five Artifacts with 4 upgrades each allow at most 20 total upgrades before entering Stage 3.',
    ],
  },
  {
    id: 'secret-room-treasure-choice',
    title: 'Secret Room Treasure',
    titlePt: 'Escolha tesouro',
    trigger:
      'Step through a Secret Door with 5 Keys while owning 0 Artifacts.',
    summary:
      'When entering a Secret Room with 0 Artifacts to upgrade, choose Two Potions, Two Books, or Two Gems.',
    explanation: [
      'Spending 5 Keys to enter a Secret Room normally opens an Artifact Upgrade modal. If you own 0 Artifacts, the game opens this three-card Treasure Choice modal instead.',
      'Every option immediately awards 2 Score plus its pair of Treasures. Closing the modal begins play in the Secret Room.',
    ],
    choices: [
      {
        label: 'Two Potions (Duas Poções)',
        detail:
          'Restores up to 2 Health (capped at 5, curing Wizard Toxic) and awards 2 Score.',
      },
      {
        label: 'Two Books (Dois Livros)',
        detail:
          'Reveals 2 random hidden Effect slots across your five active Wands and awards 2 Score.',
      },
      {
        label: 'Two Gems (Duas Gemas)',
        detail:
          'Stores 2 Gems toward your first Artifact and awards 2 Score.',
      },
    ],
    quirks: [
      'The third option here is Two Gems (+2 Gems, +2 Score), whereas Stage 3 with 5 maxed Artifacts changes the third option to The Chest (+5 Score).',
      'If picking Two Gems raises your stored Gems to 5 or more, the Stage 1 Artifact Choice modal opens immediately after this modal closes.',
      'Closing this modal decrements the Secret Room’s reinforcement timer from 25 to 24.',
    ],
  },
  {
    id: 'maxed-five-gem-treasure-choice',
    title: 'Maxed Treasure',
    titlePt: 'Escolha tesouro',
    trigger:
      'End a turn at 5+ Gems, or enter a Secret Room, when all 5 Artifacts have 4 upgrades.',
    summary:
      'Once all 5 Artifacts hold 4 upgrades each, 5 Gems or a Secret Room open a Treasure Choice whose third card is a 5-point Chest.',
    explanation: [
      'When all 5 owned Artifacts reach 4 upgrades (20 total upgrades), 5-Gem progression enters Stage 3. The Treasure Choice modal replaces its third card (Two Gems) with The Chest (+5 Score).',
      'Combined with 1 Score per Gem on pickup, this gives every Gem in Stage 3 a 2.00-point floor while preserving Two Potions and Two Books as emergency options.',
    ],
    choices: [
      {
        label: 'Two Potions (Duas Poções)',
        detail:
          'Restores up to 2 Health (capped at 5, curing Wizard Toxic) and awards 2 Score.',
      },
      {
        label: 'Two Books (Dois Livros)',
        detail:
          'Reveals 2 random hidden Effect slots across your five active Wands and awards 2 Score.',
      },
      {
        label: 'The Chest (O Cofre)',
        detail:
          'Awards 5 Score immediately with 0 RNG draws. Replaces Two Gems once all 5 Artifacts are maxed.',
      },
    ],
    quirks: [
      'When triggered by 5 Gems, closing the modal leaves the Zone timer unchanged. When triggered by a Secret Room at 20/20 upgrades, closing it decrements the Secret Room timer from 25 to 24.',
      'Even at Stage 3, Two Potions can save a 1-Health run (and cure Wizard Toxic) and Two Books can reveal critical Wands in Zone 1.',
    ],
  },
];

export function getItem(slug: string): ItemEntry | undefined {
  return ITEMS.find((item) => item.slug === slug);
}
