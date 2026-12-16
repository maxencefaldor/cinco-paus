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
      'Awards 1 Score and immediately unlocks all purple Locks in the current Zone; if the Zone is already unlocked, it instead stores 1 Key (up to 5) toward opening a Secret Door.',
    explanation: [
      'Every normal Zone and every Secret Room spawns one Key on an open tile alongside one locked Treasure surrounded by purple Locks. Walking onto the Key (or pulling it in with Collection or Long Hand) always awards 1 Score.',
      'What happens next depends strictly on whether the current Zone’s Treasure is still locked. If the Zone still has an active locked Treasure, picking up the Key immediately opens every purple Lock in the room — including all the shortcut Locks in Zone 4 — and does NOT add a Key to your Secret Door counter. You only bank +1 Key toward a Secret Door (capped at 5 Keys across your Streak) when the Zone is already unlocked.',
      'That rule creates one of Cinco Paus’s most rewarding tactical puzzles. If you bypass the Locks first — for example, by grabbing the locked Treasure directly with Collection, Teleport, or Long Hand, or by breaking a wall into it with Demolition — every Lock in the Zone pops open automatically, turning the untouched Key on the floor into a free stored Key for the Secret Door!',
      'Finally, note why the Key is an Item (id 0) rather than a Treasure: Keys never appear in the per-Zone Treasure deck or the extra-Treasure bag, and the single Key placed during Zone generation does not count against the 10-extra-Treasure cap. Even so, Polymorph (Effect 23) can roll a Key when transforming any floor Item, and Duplicate (Effect 24) can copy a Key if cap space remains.',
    ],
    pseudocode: `on collect Key:
  score += 1
  if Zone still has an active locked_treasure:
    unlock_all_locks()            // opens every purple Lock; stores 0 Keys!
    locked_treasure = None
  else if keys < 5:
    keys += 1                     // stored across Zones & Games toward 5-Key Secret Door
  // (If keys == 5 already, you still keep the +1 Score)`,
    quirks: [
      'A Key never unlocks a Zone AND stores itself on the same pickup — it only stores if the Zone is already unlocked. The sole exception is Long Hand Upgrade 13 (The Key), which both opens all active Locks and stores +1 Key simultaneously.',
      'Stored Keys carry across Zone Exits and across Zone 5 Victory into future Games of your Streak, capped hard at 5 Keys. Extra Keys collected while holding 5/5 Keys still award +1 Score.',
      'Polymorph (Effect 23) rolls uniformly across all five floor Item IDs (0–4) excluding the current type, so it CAN transform a Gem, Potion, Book, or Chest into a Key.',
      'Although a Key is not drawn from the Treasure bags, Collection (Effect 35) and Long Hand (Artifact 1) both pick up Keys normally, and duplicating a Key with Duplicate (Effect 24) counts against the Zone’s 10-extra-Treasure cap.',
      'A hostile Streak Animal carrying Wand with Collection (#8) can permanently destroy the Zone’s Key from across the room — or accidentally unlock the Zone for you by destroying the locked Treasure.',
    ],
    strategy: [
      'Whenever you want to reach the Secret Room, look for ways to unlock the Zone before touching the Key: Collection (35), Demolition (31), Teleport (20), Teleport Other (21), Time Warp (27), Permutation Sphere, Long Hand, and Artifact Open upgrades all turn the room’s Key into a stored Key.',
      'In Zone 4, remember that grabbing the Key collapses nearly four purple Locks at once, dramatically shortening the walking route — fire Hidden Treasure (Effect 37) before picking up the Key, and fire The Pillar (Effect 38) afterward.',
      'Duplicating a Key on an already-unlocked floor (or warping a spare Key across a Zone Exit with Time Warp) is a fast way to hit 5 Keys without giving up the locked Treasure.',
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
    scoreValue: '+1 pt (+1 Gem)',
    isTreasure: true,
    summary:
      'Awards 1 Score and stores 1 Gem across your Streak; every 5 stored Gems automatically open a progression choice for Artifacts, Artifact Upgrades, or late-Streak Chests.',
    explanation: [
      'Gems are the long-term currency of Cinco Paus. Picking up a Gem immediately adds 1 to your Score and increments your Gem counter, which persists across every Zone and carries straight across Victory from Game to Game during a Streak.',
      'Whenever you end a turn holding 5 or more Gems (with no other dialog open), the game automatically spends 5 Gems and opens a progression modal. While you own fewer than 5 Artifacts, it offers a choice between two new Artifacts; once you hold 5 Artifacts, it upgrades one of them; and once all 5 Artifacts are completely maxed at 4 upgrades each, every 5 Gems offer a Treasure choice whose third card is a 5-point Chest!',
      'Gems also fuel several powerful "Expensive" (Caro) abilities — such as Expensive Kill (Effect 48), Long Hand’s Extra Gem, Recharge Lantern’s Expensive Identify, Permutation Sphere’s and Escape Cloak’s Expensive Cover, Frog Statue’s Expensive Rooster, Mushrooms’ Expensive Connect, and Trash Rod’s Expensive Recycle.',
    ],
    pseudocode: `on collect Gem:
  score += 1
  gems += 1

at end of turn (if gems >= 5 and no modal is open):
  gems -= 5
  if owned_artifacts < 5:        open Stage 1 Artifact Choice (2 Artifacts)
  else if any Artifact unmaxed:  open Stage 2 Artifact Upgrade
  else (all 5 Artifacts maxed):  open Stage 3 Treasure Choice (2 Potions / 2 Books / 1 Chest)`,
    quirks: [
      'Because you keep the +1 pickup point and every 5 Gems can convert into a +5-point Chest once all 5 Artifacts are maxed (Stage 3), each Gem has an exact long-run score floor of 2.00 points — meaning spending a stored Gem carries a 1.00-point opportunity cost at Stage 3.',
      'The 5-Gem modal is checked at the END of the turn (after the Animal turn phase and reinforcement timer, or immediately after an Instant cast), so spending a Gem on Expensive Kill or Expensive Cover during the same turn can keep you below 5 Gems.',
      'Long Hand Upgrade 11 (Extra Gem) stores +2 Gems on a single Gem pickup (and can push you from 3 straight to 5 Gems to open the modal immediately!).',
      'Every fresh five-Zone Game’s locked Treasure bag contains exactly 1 Gem, 1 Potion, 2 Books, and 1 Chest.',
    ],
    strategy: [
      'Early in a Streak (Stages 1 and 2), Gems are extraordinarily valuable because every five Gems unlock a permanent Artifact or Artifact Upgrade — avoid burning stored Gems casually on minor fights.',
      'Once all 5 Artifacts are maxed (Stage 3), treat stored Gems as liquid 1-point fuel: spending 1 Gem on Expensive Kill against a Rooster (+2.25 avg loot and up to 3 Health saved) or on Trash Rod Upgrade 77 (double-recycling two strong Artifacts) is massively profitable.',
      'Remember that Gems are drawn from the same 5-bag extra-Treasure deck as Potions, Books, and Chests (1 or 2 per five draws).',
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
    scoreValue: '+1 pt (+1 Health)',
    isTreasure: true,
    summary:
      'Awards 1 Score, restores 1 Health to the Wizard (up to maximum 5), and immediately cures Wizard Toxic poison even at full Health.',
    explanation: [
      'Potions keep your Streak alive. Walking onto a Potion (or collecting it remotely with Collection or Long Hand) immediately grants 1 Score and restores 1 Health up to your maximum of 5.',
      'Just as importantly in longer Streaks, drinking a Potion cures the Wizard’s 10-action Toxic status completely — even if you are already sitting at 5/5 Health when you pick it up. You are guaranteed exactly one locked Potion in the main Zone deck of every five-Zone Game, plus 1 or 2 Potions per five draws from the extra-Treasure bag.',
    ],
    pseudocode: `on collect Potion:
  score += 1
  Wizard.hp = min(Wizard.hp + 1, 5)
  Wizard.poisoned = false
  Wizard.toxic_counter = 0

// With Long Hand Upgrade 9 (Drunkenness):
//   Wizard.hp = 5 (full heal + cure Toxic; never heals Animals!)`,
    quirks: [
      'Always cures Wizard Toxic even when picked up at full 5/5 Health.',
      'Long Hand Upgrade 9 (Drunkenness — "Poção cura todos") full-heals the Wizard all the way to 5/5 Health and heals ZERO Animals or Scarecrows.',
      'If a hostile Streak Animal carrying Wand with Collection (#8) destroys a Potion on the floor, that Animal heals +1 Health (up to its species maximum).',
      'Never leaves a Potion unused on the floor if you are already at full Health and heading for the Exit — it still gives +1 Score, and leaving it behind wastes points unless you plan to Polymorph it into a Chest.',
    ],
    strategy: [
      'If you are already at full 5/5 Health with no Toxic poison and you have Polymorph (Effect 23) available, Polymorphing a spare Potion gives a 1-in-4 chance to turn it into a 5-point Chest (and a 1-in-4 chance each for Gem, Book, or Key).',
      'When you are missing Health and also hold Long Hand with Upgrade 9 (Drunkenness), save that Long Hand charge for a Potion when you drop to 1 or 2 Health to convert a +1 heal into a +3 or +4 full recovery.',
      'If you have Time Warp (Effect 27) and a spare Potion while at full 5/5 Health, warping the Potion into the next Zone banks a free heal for tougher rooms ahead.',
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
    scoreValue: '+1 pt (Reveals 1 Effect)',
    isTreasure: true,
    summary:
      'Awards 1 Score and reveals one random hidden Effect slot across your five active Wands.',
    explanation: [
      'Books turn raw information into survival. Picking up a Book awards 1 Score and randomly reveals one currently hidden Effect across your five regular Wands (Wands 1 through 5), choosing uniformly among all remaining unrevealed slots.',
      'Because every fresh five-Zone Game’s locked Zone deck contains TWO Books (alongside one Gem, one Potion, and one Chest), Books are the most common guaranteed locked Treasure in Cinco Paus. They never reveal slots on your sixth Personal Wand (Artifact 8), which follows its own front-of-tray reveal rule.',
    ],
    pseudocode: `on collect Book:
  score += 1
  // Walking onto a Book defers the reveal until AFTER the Animal turn phase;
  // Collection (35), Teleport (20), and Long Hand reveal immediately!
  unrevealed = all (wand in 0..5, slot in 0..5) where !wands[wand].slots[slot].revealed
  if unrevealed is non-empty:
    pick one uniformly at random and set revealed = true`,
    quirks: [
      'Walking onto a Book (including chasing a Ghost onto its tile) defers the Effect reveal until AFTER the Animal turn phase finishes. Picking up a Book with Collection (Effect 35), Teleport (Effect 20), or Long Hand (Artifact 1) reveals immediately.',
      'Books only ever reveal slots on your five active Wands (wands[0..5]), never on your Personal Wand (wands[5]).',
      'If all 25 slots across your five active Wands are already revealed, picking up a Book still awards +1 Score cleanly.',
      'Long Hand Upgrade 10 (Deep Study) REPLACES the Book’s normal 1-slot reveal with a single full-Wand reveal — exposing every hidden slot on one randomly chosen active Wand that still has at least one hidden Effect.',
    ],
    strategy: [
      'Early in a Game (Zones 1 and 2), Books are often worth more than Gems for pure survival because one lucky reveal of Attack, Sleep, Instant, or Duplicate transforms your whole run.',
      'If you own Long Hand with Upgrade 10 (Deep Study), save it for a Book early in the Game before you have revealed most slots — turning one Book into up to five Effect reveals at once!',
      'Late in a Game (Zone 5), once your main Wands are already known, Books lose their informational punch and become prime candidates for Polymorph (Effect 23) to fish for a 5-point Chest.',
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
      'Pure high-score treasure worth 5 Score on pickup — five times as much as any other floor Item — and the single best target for Duplicate and Long Hand Riches.',
    explanation: [
      'The Chest has no secondary utility, no healing, and no hidden tricks: it simply hands you 5 Score on the spot. Every fresh five-Zone Game guarantees exactly one locked Chest inside the five-Zone Treasure deck, and every 5-item refill of the extra-Treasure bag contains either one Chest (75% chance) or two Chests (25% chance).',
      'Because every Zone enforces a strict shared cap of 10 extra Treasures spawned, Chests sit at the very center of expert scoring math. Spending a cap slot on a random Rooster drop or Golden kill yields an average of 2.00 to 2.25 points, whereas spending that exact same cap slot to Duplicate a Chest guarantees a deterministic 5.00 points — more than double the payout!',
    ],
    pseudocode: `on collect Chest:
  score += 5
  // With Long Hand Upgrade 12 (Riches): score += 10 total!

// Extra-Treasure Bag (extra_deck) refill rule:
//   bag = Shuffle([Uniform(Gem, Potion, Book, Chest), Gem, Potion, Book, Chest])
//   -> 100% chance of Chest on the 5th draw if the first 4 draws had 0 Chests!`,
    quirks: [
      'Long Hand Upgrade 12 (Riches) doubles the Chest’s Score to a massive +10 points in a single action.',
      'Because the extra-Treasure bag refills in shuffled 5-item batches containing at least one of each Treasure, card-counting works: if you see four extra Treasures in a row without a Chest, the very next extra Treasure is guaranteed 100% to be a Chest.',
      'Once all 5 Artifacts are completely maxed (20/20 upgrades), the third option of the 5-Gem Treasure Choice modal becomes The Chest (+5 Score) instead of Two Gems.',
      'Time Warping a Chest out of Zone 5 carries it right across Victory into Game k+1 Zone 1 — letting you bring a Chest into a brand-new Game with fresh Duplicate Wands or a refreshed Long Hand Riches!',
    ],
    strategy: [
      'Whenever you find a Wand with Duplicate (Effect 24) in the same Game as a Chest, protect that Chest and spend your Zone’s 10-extra-Treasure cap duplicating the Chest rather than burning cap slots on random Golden or Lost Treasure spawns (theoretical ceiling: +50 points in one Zone!).',
      'If a Zone is already close to its 10-Treasure cap (or you want to reuse Long Hand Riches next Game), use Time Warp (Effect 27) on a Chest to carry it into the next Zone under a fresh 0/10 cap.',
      'Watch out for hostile Streak Animals with Wand with Collection (#8): they can erase a floor Chest from across the room on Turn 1 if they align with it.',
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
    title: '5-Gem Artifact Choice (Stage 1)',
    titlePt: 'Escolha um artefato:',
    trigger:
      'Ending a turn with 5 or more stored Gems while owning fewer than 5 Artifacts (and no other modal is open).',
    summary:
      'Spends 5 Gems to let you choose permanently between the next two Artifacts from your Streak’s shuffled 10-Artifact deck.',
    explanation: [
      'When a brand-new Streak begins, all 10 Artifacts are shuffled into a fixed hidden deck of five pairs. Each time you reach 5 Gems while owning fewer than 5 Artifacts, the game deducts 5 Gems and presents the next pair from that deck on two brightly colored cards.',
      'Whichever Artifact you pick becomes yours for the rest of the Streak (up to a maximum of 5 owned Artifacts). You can activate each owned Artifact once per five-Zone Game, and every newly picked Artifact joins your active tray right away so you can start using it during the current Game.',
    ],
    choices: [
      {
        label: 'Left Card (Artifact A)',
        detail:
          'Permanently adds the first offered Artifact to your collection and inserts it into your current active tray.',
      },
      {
        label: 'Right Card (Artifact B)',
        detail:
          'Permanently adds the second offered Artifact to your collection and inserts it into your current active tray.',
      },
    ],
    quirks: [
      'A newly acquired Artifact never evicts the Artifact currently sitting at the front of your active tray (active[0]): if your active tray is empty it lands in front, otherwise it is inserted uniformly into one of the behind-the-front slots (active[1..]).',
      'The rejected Artifact from the pair is gone for the rest of that Streak — you will only ever see each of the 10 Artifacts once across your five Stage-1 offers.',
      'If you pick Personal Wand (Artifact 8) while your active tray is empty so it enters active[0] immediately, it spawns with 2 Charges and instantly reveals 1 random Effect slot.',
      'Opening and resolving this modal does not advance the Animal turn phase or change the Zone’s reinforcement counter.',
    ],
  },
  {
    id: 'artifact-upgrade',
    title: 'Artifact Upgrade (Secret Room & 5-Gem Stage 2)',
    titlePt: 'Melhora um artefato:',
    trigger:
      'Entering a Secret Room (5 Keys) while owning at least 1 Artifact with fewer than 4 upgrades, OR ending a turn with 5+ Gems once you already own 5 Artifacts and at least 1 is not maxed.',
    summary:
      'Upgrades one of your owned Artifacts with a permanent new power (each Artifact can hold up to 4 of its 8 possible upgrades).',
    explanation: [
      'Both the Secret Room and Stage 2 of the 5-Gem progression open the exact same Artifact Upgrade flow. If two or more of your owned Artifacts still have room for upgrades (fewer than 4 upgrades), Step 1 asks you to pick between two randomly selected unmaxed Artifacts. If only one owned Artifact still has room, the game skips Step 1 and opens Step 2 directly.',
      'In Step 2, the game shuffles that Artifact’s remaining NEVER-OFFERED upgrades (out of 8 total) and lets you choose between two of them. Crucially, BOTH the upgrade you pick AND the upgrade you decline are permanently recorded as already-offered for the entire Streak (reducing the unseen pool from 8 → 6 → 4 → 2 across your four upgrade tiers), so any upgrade you pass up once can never reappear later in the same Streak!',
    ],
    choices: [
      {
        label: 'Step 1 — Choose Artifact (when 2+ unmaxed)',
        detail:
          'Pick which of two randomly offered unmaxed Artifacts will receive an upgrade.',
      },
      {
        label: 'Step 2 — Choose Upgrade (1 of 2)',
        detail:
          'Permanently attach one of two randomly drawn never-offered upgrades (both offered cards are removed from the Streak’s remaining pool).',
      },
    ],
    quirks: [
      'Entering the Secret Room starts the room’s reinforcement counter at 25 and decrements it to 24 the moment the Secret Room upgrade modal finishes; by contrast, a 5-Gem Stage 2 upgrade modal leaves the reinforcement counter completely untouched.',
      'Declining an upgrade in Step 2 permanently burns it from that Artifact’s pool for the rest of the Streak (each non-Personal-Wand Artifact has 8 upgrades = 4 non-repeating pairs of 2).',
      'Upgrades applied to Personal Wand (Artifact 8) offer Identify vs. Savings deterministically: Identify (64–67) immediately reveals one hidden slot ONLY when Personal Wand is at the front of your active tray, while Savings (68–71) immediately grants +1 Charge — and if Personal Wand was already discarded, immediately restores it to the front of your active tray!',
      'If you already hold 5+ Gems when closing a Secret Room Upgrade Step 2 modal, the 5-Gem progression modal opens immediately right after it closes.',
      'Because each of your 5 owned Artifacts can take up to 4 upgrades, you can collect at most 20 total Artifact Upgrades across a Streak before entering Stage 3.',
    ],
  },
  {
    id: 'secret-room-treasure-choice',
    title: '0-Artifact Secret Room Treasure Choice',
    titlePt: 'Escolha tesouro:',
    trigger:
      'Stepping through a Secret Door (spending 5 Keys) before you own any Artifacts (0 owned Artifacts).',
    summary:
      'When you enter a Secret Room with no Artifacts to upgrade, the game instead lets you pick Two Potions, Two Books, or Two Gems.',
    explanation: [
      'Normally, spending 5 Keys to enter the Secret Room rewards you with an Artifact Upgrade. If you manage to collect 5 Keys and enter the Secret Room while still owning zero Artifacts, there is nothing to upgrade — so the game opens a three-card Treasure Choice screen instead.',
      'Each of the three options immediately awards +2 Score along with a double Treasure bundle, and closing the dialog transitions you straight into playing the Secret Room.',
    ],
    choices: [
      {
        label: 'Two Potions (Duas Poções)',
        detail:
          'Restores up to +2 Health (capped at 5, curing Wizard Toxic) and awards +2 Score.',
      },
      {
        label: 'Two Books (Dois Livros)',
        detail:
          'Reveals 2 random hidden Effect slots across your five active Wands and awards +2 Score.',
      },
      {
        label: 'Two Gems (Duas Gemas)',
        detail:
          'Stores +2 Gems toward your first Artifact and awards +2 Score.',
      },
    ],
    quirks: [
      'Notice the third card here is Two Gems (+2 Gems, +2 Score) — unlike Stage 3 with 5 maxed Artifacts, where the third card changes into a 5-point Chest!',
      'If choosing Two Gems pushes your Gem counter to 5 or more, the 5-Gem Stage 1 Artifact Choice modal immediately opens right after this dialog closes.',
      'Resolving this Secret Room modal decrements the Secret Room’s reinforcement counter from 25 down to 24.',
    ],
  },
  {
    id: 'maxed-five-gem-treasure-choice',
    title: '5-Maxed-Artifacts Treasure Choice (Stage 3)',
    titlePt: 'Escolha tesouro:',
    trigger:
      'Reaching 5+ Gems (or entering a Secret Room) once all 5 of your owned Artifacts are fully maxed at 4/4 upgrades (20/20 total upgrades).',
    summary:
      'Once all 5 Artifacts are completely upgraded, every 5 Gems (or Secret Room) open a three-card Treasure Choice where the third card upgrades into a 5-point Chest.',
    explanation: [
      'Many players assume Gems stop doing anything useful — or just hand back Two Gems — once all five Artifacts hold four upgrades apiece. In fact, Cinco Paus v1.10 enters Stage 3: the same Treasure Choice screen opens, but the third card transforms from Two Gems into The Chest (+5 Score)!',
      'That single design detail gives every Gem a permanent 2.00-point floor in deep Streaks (+1 Score on pickup plus +5 Score for every 5 Gems spent), while still letting you take emergency healing (Two Potions) or early-Game Wand scouting (Two Books) whenever survival matters more than 3 extra points.',
    ],
    choices: [
      {
        label: 'Two Potions (Duas Poções)',
        detail:
          'Restores up to +2 Health (capped at 5, curing Wizard Toxic) and awards +2 Score.',
      },
      {
        label: 'Two Books (Dois Livros)',
        detail:
          'Reveals 2 random hidden Effect slots across your five active Wands and awards +2 Score.',
      },
      {
        label: 'The Chest (O Cofre)',
        detail:
          'Awards +5 Score immediately (0 RNG draws; replaces Two Gems once all 5 Artifacts are maxed).',
      },
    ],
    quirks: [
      'When triggered by 5 Gems (Stage 3), resolving the modal leaves the Zone’s reinforcement counter unchanged; when triggered by entering a Secret Room at 20/20 upgrades, it decrements the Secret Room’s counter from 25 to 24.',
      'Even at Stage 3, Two Potions can save a 1-Health run (and cure Wizard Toxic) while Two Books in Zone 1 can reveal game-winning Wands — so do not blindly auto-click The Chest when your Streak is in danger.',
    ],
  },
];

export function getItem(slug: string): ItemEntry | undefined {
  return ITEMS.find((item) => item.slug === slug);
}
