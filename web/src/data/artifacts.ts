import type { ArtifactEntry } from './types';

export const ARTIFACTS: readonly ArtifactEntry[] = [
  {
    id: 0,
    slug: 'haruspex',
    namePt: 'Haruspex',
    nameEn: 'Haruspex',
    textPt: 'Identifica um efeito.',
    textEn: 'Identifies an effect.',
    activation: 'Target Tile',
    summary:
      'Pick any tile on the 5x5 board to reveal the matching active Wand and Effect slot (column selects Wand 1–5, row selects slot 1–5).',
    explanation: [
      'Haruspex turns the entire 5x5 board into a remote Wand-inspection grid. Just like the Identify Wand Effect, columns 1 through 5 from left to right correspond to your five active Wands, and rows 1 through 5 from top to bottom correspond to each Wand’s five Effect slots — except Haruspex lets you tap ANY tile on the board without having to walk there.',
      'By default, Haruspex only accepts tiles whose corresponding Wand slot is still hidden. Once activated, it reveals that slot, consumes Haruspex for the rest of the Game, and advances the turn (letting Animals move and ticking the reinforcement timer).',
      'What makes Haruspex one of the highest-ceiling Artifacts in Streak play is its upgrade tree: you can stack precision identification with The Archive (revealing every copy across all five active Wands), Forget (re-rolling already-known bad slots), Exact Target (sniping an Animal on the chosen tile), Earthquake (hitting every Animal by targeting the center), Open (unlocking all Locks), Hidden Treasure, and Heal.',
    ],
    pseudocode: `target = chosen board tile (column 1..5, row 1..5)
slot = active_wand[target.col].slot[target.row]
if slot is already revealed and NOT owning Forget (+2):
  reject action

old_effect = slot.effect
if slot is already revealed:       // Forget (+2)
  slot.effect = sample_slot(active_wand[target.col], target.row)
  slot.revealed = true             // stays revealed!
else:
  slot.revealed = true
new_effect = slot.effect

if owning The Archive (+3):
  reveal all copies of old_effect and new_effect across active Wands 1..5
if owning Hidden Treasure (+1) and target has exactly 3 blocked edges:
  spawn extra Treasure on target (if free and below 10-cap)
if owning Exact Target (+4) and non-Wizard actor stands on target:
  kill actor on target
if owning Open (+5):
  unlock all purple Locks
if owning Earthquake (+6) and target is center tile (column 3, row 3):
  if at least one on-board non-Wizard actor exists:
    deal 1 damage to every on-board non-Wizard actor
if owning Heal (+7):
  heal Wizard by 1 (cures Wizard Toxic)

discard Haruspex and advance turn`,
    upgrades: [
      {
        id: 0,
        artifactId: 0,
        namePt: 'Embaralhar.',
        nameEn: 'Shuffle',
        textPt: 'Sempre primeiro.',
        textEn: 'Always first.',
        summary:
          'Pins Haruspex to the very front of your Artifact queue at the start of every Game.',
        note: 'Guaranteed first-turn access makes early Wand scouting and combo upgrades (like Open or Earthquake) dramatically more consistent across a Streak.',
      },
      {
        id: 1,
        artifactId: 0,
        namePt: 'Tesouro Escondido.',
        nameEn: 'Hidden Treasure',
        textPt: 'Com tres paredes, faz tesouro.',
        textEn: 'With three walls, makes treasure.',
        summary:
          'If the chosen tile is bordered on exactly three sides by Walls, Locks, or outer borders, spawns an extra Treasure there.',
        note: 'Requires the tile to have no existing floor Item and respects the Zone’s 10-extra-Treasure cap.',
      },
      {
        id: 2,
        artifactId: 0,
        namePt: 'Esquecer.',
        nameEn: 'Forget',
        textPt: 'Muda o efeito antes.',
        textEn: 'Changes the effect beforehand.',
        summary:
          'Allows targeting an already-revealed Wand slot to re-roll it into a new legal Effect while keeping the slot revealed.',
        note: 'Only re-rolls if the chosen slot was ALREADY revealed; targeting a hidden slot simply reveals it normally without re-rolling. Unlike the Forget Wand Effect (which hides the new slot), Haruspex keeps the newly rolled Effect visible!',
      },
      {
        id: 3,
        artifactId: 0,
        namePt: 'O Arquivo.',
        nameEn: 'The Archive',
        textPt: 'Também identifica outras cópias.',
        textEn: 'Also identifies other copies.',
        summary:
          'Reveals every other copy of the identified Effect across all five active Wands (never Personal Wand).',
        note: 'When combined with Forget (+2) on an already-revealed slot, The Archive reveals all copies of BOTH the old Effect and the newly rolled Effect across your five active Wands!',
      },
      {
        id: 4,
        artifactId: 0,
        namePt: 'Alvo Preciso.',
        nameEn: 'Exact Target',
        textPt: 'Mata animal lá.',
        textEn: 'Kills animal there.',
        summary:
          'Instantly kills any Animal or Scarecrow standing on the chosen tile (never harms the Wizard).',
        note: 'You still need the chosen tile’s corresponding Wand slot to be unrevealed (or own Forget +2) for the tile to be a legal target.',
      },
      {
        id: 5,
        artifactId: 0,
        namePt: 'Abrir.',
        nameEn: 'Open',
        textPt: 'Abre as obstruções.',
        textEn: 'Opens obstructions.',
        summary:
          'Unlocks every purple Lock in the current Zone whenever Haruspex is activated.',
        note: 'Lets you skip using the Zone’s Key on the locked vault so you can bank that Key toward the 5-Key Secret Door instead.',
      },
      {
        id: 6,
        artifactId: 0,
        namePt: 'O Terremoto.',
        nameEn: 'Earthquake',
        textPt: 'Se escolhe o centro, bate todos animais.',
        textEn: 'If you choose the center, hits all animals.',
        summary:
          'When you target the exact center tile of the board (column 3, row 3), shakes the Zone and deals 1 damage to every on-board Animal and Scarecrow.',
        note: 'Hits friendly Animals and your Scarecrow too, just like The Earthquake Wand Effect; skips doorway-queued reinforcement Frogs.',
      },
      {
        id: 7,
        artifactId: 0,
        namePt: 'Curar.',
        nameEn: 'Heal',
        textPt: 'Cura o Bruxo.',
        textEn: 'Heals the Wizard.',
        summary:
          'Restores 1 Health to the Wizard (up to maximum 5 Health) and cures Wizard Toxic.',
      },
    ],
    quirks: [
      'Targets only the five active Wands (columns 1 through 5) — can never identify or re-roll slots on Personal Wand.',
      'With Forget (+2) on an already-revealed slot, the replacement stays revealed (whereas the Forget Wand Effect and Trash Rod +73 hide it again).',
      'Combining Forget (+2) and The Archive (+3) on an already-revealed slot reveals copies of BOTH the old Effect AND the newly rolled Effect across active Wands 1–5.',
      'Earthquake (+6) damages Friends and Scarecrows across the entire Zone just like The Earthquake Wand Effect.',
    ],
    strategy: [
      'Take Shuffle (+0) early if you want Haruspex ready in Zone 1 of every Game, especially when paired with The Archive (+3) or Open (+5).',
      'Exact Target (+4) turns Haruspex into a board-wide Rooster assassin — just avoid revealing every slot on the board early so you always have legal tiles to click under a Rooster (or pair it with Forget +2 so every tile stays legal!).',
      'Open (+5) is one of the best Secret Door enablers in the game, turning one Zone’s Key into pure banked Secret Door progress every Game.',
    ],
    traceIds: [
      'art0_haruspex_base',
      'd_art0_upg1_3walls',
      'd_art0_upg2_forget_already_rev',
      'd_art0_upg3_archive',
      'd_art0_upg2_3_already_rev',
      'd_art0_upg4_exact_rooster',
      'd_art0_upg5_7_open_heal',
      'd_art0_upg6_quake_center',
    ],
  },
  {
    id: 1,
    slug: 'long-hand',
    namePt: 'Mão Longa',
    nameEn: 'Long Hand',
    textPt: 'Toma um tesouro.',
    textEn: 'Takes a treasure.',
    activation: 'Target Tile',
    summary:
      'Reaches anywhere across the Zone — ignoring Walls and purple Locks — to pick up any floor Item (Keys, Gems, Potions, Books, or Chests).',
    explanation: [
      'Long Hand lets you pluck any floor Item straight off the board from any distance without walking near it. Despite the short tooltip saying "tesouro", Long Hand grabs all five floor Item kinds: Keys, Gems, Potions, Books, and Chests.',
      'Its signature everyday trick is vault robbery: grab the locked Treasure straight out from behind purple Locks! The instant that locked Treasure leaves its tile, the game’s auto-unlock rule pops open every purple Lock in the Zone for free — letting you pick up the Zone’s Key afterward and save it toward the 5-Key Secret Door.',
      'Long Hand’s upgrades supercharge every single Item type — turning Potions into full heals, Books into full-Wand reveals, Gems into double Gems, Chests into 10-point jackpots, and even letting you assassinate a Rooster to steal its dropped Treasure on the spot.',
    ],
    pseudocode: `target = chosen board tile
has_rooster_target = owning Rooster Death (+8) and Rooster stands on target
if no floor Item on target and NOT has_rooster_target:
  reject action

pre_existing_item = lift any floor Item currently on target
if has_rooster_target:
  kill Rooster on target (drops Rooster Treasure onto target if below 10-cap)
dropped_item = lift any newly dropped floor Item on target

for each collected item in [pre_existing_item, dropped_item]:
  apply normal pickup (for Book with Deep Study +10, skip normal 1-slot reveal)
  if item is Potion and owning Drunkenness (+9):
    full-heal Wizard to 5 Health (cures Wizard Toxic)
  if item is Book and owning Deep Study (+10):
    reveal all 5 slots of one random unrevealed active Wand (1..5)
  if item is Gem and owning Extra Gem (+11):
    add +1 extra Gem (+2 Gems total)
  if owning Riches (+12):
    add bonus Score equal to item's base Score (+5 for Chest, +1 for others)

if owning The Key (+13):
  if Zone Locks are still closed: unlock all purple Locks
  if wizard.keys < 5: wizard.keys += 1
if owning Strong Arm (+14):
  arm Strong Right Arm on Wizard

discard Long Hand and advance turn`,
    upgrades: [
      {
        id: 8,
        artifactId: 1,
        namePt: 'Morte de Galo.',
        nameEn: 'Rooster Death',
        textPt: 'Mata o Galo antes.',
        textEn: 'Kills the Rooster beforehand.',
        summary:
          'Allows targeting any Rooster (hostile or friendly), killing it immediately and automatically collecting the Treasure it drops.',
        note: 'If the Rooster is standing on top of an existing floor Item, Long Hand lifts that existing Item first so the Rooster still has room to drop its Treasure — and then collects BOTH Items (with all your Long Hand upgrades applying to both)!',
      },
      {
        id: 9,
        artifactId: 1,
        namePt: 'Embriaguez.',
        nameEn: 'Drunkenness',
        textPt: 'Poção cura todos.',
        textEn: 'Potion heals everyone.',
        summary:
          'Grabbing a Potion with Long Hand fully restores the Wizard to maximum Health (5 out of 5) and cures Wizard Toxic.',
        note: 'Despite the Portuguese phrasing "cura todos", live v1.10 testing confirms this heals all of the Wizard’s Health to full 5/5 and does NOT heal Animals or Scarecrows.',
      },
      {
        id: 10,
        artifactId: 1,
        namePt: 'Estudo Profundo.',
        nameEn: 'Deep Study',
        textPt: 'Livro identifica uma varinha.',
        textEn: 'Book identifies a wand.',
        summary:
          'Grabbing a Book with Long Hand reveals all 5 Effect slots of one random unrevealed active Wand instead of just 1 random slot.',
        note: 'Replaces the normal 1-slot Book reveal with a full-Wand reveal across active Wands 1–5 (never Personal Wand).',
      },
      {
        id: 11,
        artifactId: 1,
        namePt: 'Gema Extra.',
        nameEn: 'Extra Gem',
        textPt: 'Gema armazena uma mais.',
        textEn: 'Gem stores one more.',
        summary:
          'Grabbing a Gem with Long Hand stores +2 Gems total instead of +1 (still awards +1 Score unless paired with Riches).',
        note: 'If reaching 5 Gems, the 5-Gem Artifact or Upgrade modal opens at the end of the turn as usual.',
      },
      {
        id: 12,
        artifactId: 1,
        namePt: 'Riquezas.',
        nameEn: 'Riches',
        textPt: 'Dá pontos duplos.',
        textEn: 'Gives double points.',
        summary:
          'Doubles the Score earned from every Item collected by Long Hand (10 points for a Chest, 2 points for any other Item).',
        note: 'Stacks with Rooster Death (+8) when collecting two Items from a Rooster standing on an Item.',
      },
      {
        id: 13,
        artifactId: 1,
        namePt: 'A Chave.',
        nameEn: 'The Key',
        textPt: 'Armazena uma chave.',
        textEn: 'Stores a key.',
        summary:
          'Whenever Long Hand is used on ANY target, unlocks all purple Locks if present AND ALSO stores +1 Key toward the Secret Door (capped at 5).',
        note: 'Unlike picking up a normal floor Key — which either opens Locks OR stores +1 Key — The Key (+13) does BOTH at once! Picking up a floor Key while Locks are already open with +13 yields +2 stored Keys total (capped at 5).',
      },
      {
        id: 14,
        artifactId: 1,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Empowers the Wizard’s next melee attack to instantly kill any Animal — including an awake Ghost — persisting across Zone exits until used.',
      },
      {
        id: 15,
        artifactId: 1,
        namePt: 'Trocar.',
        nameEn: 'Swap',
        textPt: 'Troca artefato, sem descartar.',
        textEn: 'Swaps artifact, without discarding.',
        summary:
          'Lets you tap another active Artifact in your tray to swap it to the front instead of spending Long Hand.',
        note: 'Swapping uses your turn (advancing the Animal phase) without discarding Long Hand; if Personal Wand swaps to the front, its front-of-tray slot reveal triggers immediately.',
      },
    ],
    quirks: [
      'Stealing a locked Treasure from behind purple Locks immediately unlocks all Locks in the Zone.',
      'The Key (+13) BOTH opens Locks AND grants +1 stored Key (capped at 5), unlike a normal Key pickup which only does one or the other.',
      'Rooster Death (+8) on a Rooster standing on an existing Item collects BOTH the pre-existing Item and the newly dropped Rooster Treasure in one activation!',
      'Drunkenness (+9) restores the Wizard all the way to 5/5 Health and does NOT heal Animals or Scarecrows.',
    ],
    strategy: [
      'Use Long Hand on the locked Treasure first and walk over the Zone’s Key second to bank free Secret Door Keys almost every Game.',
      'The Key (+13), Extra Gem (+11), and Rooster Death (+8) are premier Streak upgrades — accelerating Secret Room visits and 5-Gem progression while solving Zone 4–5 Roosters cleanly.',
      'Swap (+15) is fantastic glue whenever you want to hold Long Hand until you see a Chest, Gem, or Rooster without jamming the rest of your Artifact queue.',
    ],
    traceIds: [
      'art1_longhand_base',
      'd_art1_upg8_rooster_on_gem',
      'd_art1_upg9_potion_all',
      'd_art1_upg10_book_s1',
      'd_art1_upg11_gem_0to2',
      'd_art1_upg12_13_14_chest_locked',
      'd_art1_upg13_keys0',
      'd_art1_upg15_trocar_to_pw',
    ],
  },
  {
    id: 2,
    slug: 'recharge-lantern',
    namePt: 'Lampião Recarga',
    nameEn: 'Recharge Lantern',
    textPt: 'Recarrega uma varinha.',
    textEn: 'Recharges a wand.',
    activation: 'Target Wand',
    summary:
      'Recharges one of your five active Wands — refilling an empty Wand from 0 to 1 Charge, or adding +1 Charge to a Savings Wand up to its cap of 6.',
    explanation: [
      'Recharge Lantern taps directly into your five active Wands (never Personal Wand) to put Charges back into your best Effects mid-Zone. On a standard Wand, it can only target an empty 0-Charge Wand; on a Wand carrying Savings, it can charge any Wand currently holding fewer than 6 Charges.',
      'Recharge Lantern also doubles as a sneaky Savings detector: when you select Recharge Lantern, the game highlights every rechargeable active Wand — immediately revealing the Savings Effect on every charged active Wand that currently holds between 1 and 5 Charges!',
      'With upgrades like Savings (+2 Charges), Energy (an extra random recharge), Expensive Identify (1 Gem to reveal all 5 slots of a charged Wand), and Instant (zero-tempo cast!), Recharge Lantern turns into a premier combo engine.',
    ],
    pseudocode: `target_wand = chosen active Wand (1..5)
did_action = false

if owning Expensive Identify (+18) and wizard.gems >= 1
   and target_wand.charges > 0 and target_wand has any unrevealed slot:
  wizard.gems -= 1
  reveal all 5 slots on target_wand
  did_action = true

add = 2 if owning Savings (+16) else 1
is_savings = target_wand has Savings
if target_wand.charges == 0 or (is_savings and target_wand.charges < 6):
  was_charged = target_wand.charges > 0
  cap = 6 if is_savings else add
  target_wand.charges = min(target_wand.charges + add, cap)
  if was_charged:
    reveal Savings on target_wand
  did_action = true

if NOT did_action:
  reject action

// UI highlight effect: reveal Savings on all active Wands 1..5 with 1..5 Charges
for each active Wand w in 1..5:
  if 0 < w.charges < 6:
    reveal Savings on w (if present)

if owning Energy (+17): recharge 1 random 0-Charge active Wand
if owning Heal (+20): heal Wizard by 1 (cures Wizard Toxic)
if owning Strong Arm (+21): arm Strong Right Arm on Wizard
if owning Open (+22): unlock all purple Locks

discard Recharge Lantern
if owning Instant (+23): skip Animal turn phase and reinforcement counter
else: advance turn`,
    upgrades: [
      {
        id: 16,
        artifactId: 2,
        namePt: 'Poupança.',
        nameEn: 'Savings',
        textPt: 'Carrega duas vezes.',
        textEn: 'Charges twice.',
        summary:
          'Adds +2 Charges instead of +1 — taking an empty non-Savings Wand straight from 0 to 2 Charges, or adding +2 to a Savings Wand (capped at 6).',
        note: 'Even with Savings (+16), a non-Savings Wand at 1 Charge is still rejected as a target (unless Expensive Identify +18 is identifying it for a Gem); you must empty it to 0 first to recharge it to 2! On a Savings Wand, 4 goes to 6 and 5 caps at 6.',
      },
      {
        id: 17,
        artifactId: 2,
        namePt: 'A Energia.',
        nameEn: 'Energy',
        textPt: 'Recarrega uma varinha aleatória.',
        textEn: 'Recharges a random wand.',
        summary:
          'After recharging your chosen Wand, also recharges one random empty (0-Charge) active Wand by +1 Charge.',
        note: 'Strictly picks among 0-Charge active Wands (1–5) and never re-picks already-charged Savings Wands.',
      },
      {
        id: 18,
        artifactId: 2,
        namePt: 'Identificar Caro.',
        nameEn: 'Expensive Identify',
        textPt: 'Gema: Identifica varinha carregada.',
        textEn: 'Gem: Identifies charged wand.',
        summary:
          'Lets you target an already-charged unrevealed active Wand, spending 1 Gem to reveal all 5 of its slots — while still recharging 0-Charge Wands for free.',
        note: 'Targeting an empty 0-Charge Wand does NOT spend a Gem and does NOT identify it. If you target a charged unrevealed Savings Wand below 6 Charges with a Gem, it BOTH spends 1 Gem to reveal all 5 slots AND adds +1 (or +2) Charges!',
      },
      {
        id: 19,
        artifactId: 2,
        namePt: 'Embaralhar.',
        nameEn: 'Shuffle',
        textPt: 'Sempre penúltimo.',
        textEn: 'Always second-to-last.',
        summary:
          'Pins Recharge Lantern to the second-to-last slot of your active Artifact queue at the start of every Game.',
        note: 'Designed to sit neatly right ahead of Trash Rod (+79 Always last), letting you reuse Recharge Lantern back-to-back in late Zones.',
      },
      {
        id: 20,
        artifactId: 2,
        namePt: 'Curar.',
        nameEn: 'Heal',
        textPt: 'Cura o Bruxo.',
        textEn: 'Heals the Wizard.',
        summary:
          'Restores 1 Health to the Wizard (up to maximum 5 Health) and cures Wizard Toxic.',
      },
      {
        id: 21,
        artifactId: 2,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Empowers the Wizard’s next melee attack to instantly kill any Animal — including an awake Ghost — persisting across Zone exits until used.',
      },
      {
        id: 22,
        artifactId: 2,
        namePt: 'Abrir.',
        nameEn: 'Open',
        textPt: 'Abre as obstruções.',
        textEn: 'Opens obstructions.',
        summary:
          'Unlocks every purple Lock in the current Zone whenever Recharge Lantern is activated.',
      },
      {
        id: 23,
        artifactId: 2,
        namePt: 'Instante.',
        nameEn: 'Instant',
        textPt: 'Move de novo.',
        textEn: 'Move again.',
        summary:
          'Skips the Animal turn phase and reinforcement countdown after using Recharge Lantern, giving you an immediate follow-up Action.',
        note: 'Like Wand Effect 44 (Instant) and Trash Rod +78, skips the Animal turn phase, Wizard Toxic tick, and reinforcement timer whenever at least one non-Scarecrow Animal can actually act on the board.',
      },
    ],
    quirks: [
      'Cannot target Personal Wand (the 6th Wand) — only active Wands 1 through 5.',
      'Using Recharge Lantern automatically reveals the Savings slot on EVERY active Wand currently holding 1 to 5 Charges.',
      'With Savings (+16), a normal non-Savings Wand can go from 0 to 2 Charges, but CANNOT be targeted while sitting at 1 Charge (unless Expensive Identify +18 is identifying it).',
      'Instant (+23) lets you recharge a lifesaving Wand right in front of adjacent Foes and fire it immediately before they swing!',
    ],
    strategy: [
      'Instant (+23) and Savings (+16) are top-tier upgrades — letting you fire a game-winning Wand (like Duplicate, Golden Earthquake, or Password) three times in a single Zone without dropping a beat.',
      'Pair Recharge Lantern (+19 Always second-to-last) with Trash Rod (+79 Always last) for a guaranteed double-Lantern burst in Zones 4 and 5.',
    ],
    traceIds: [
      'art2_lantern_base',
      'art2_lantern_savings_instant',
      'd_art2_upg16_savings_0chg',
      'd_art2_upg16_savings_on_sav4',
      'd_art2_upg17_energy_repick_self',
      'd_art2_upg18_ident_charged_gem',
      'd_art2_upg18_ident_0chg_gem',
      'd_art2_upg20_21_22_23_bundle',
    ],
  },
  {
    id: 3,
    slug: 'permutation-sphere',
    namePt: 'Esfera de Permutação',
    nameEn: 'Permutation Sphere',
    textPt: 'Troca um animal e o Bruxo.',
    textEn: 'Swaps an animal and the Wizard.',
    activation: 'Target Tile',
    summary:
      'Instantly swaps the Wizard’s position with any Animal or Scarecrow anywhere in the Zone, carrying any floor Item on the target’s tile back to the Wizard’s old spot.',
    explanation: [
      'Permutation Sphere is pure tactical teleportation with a twist: pick any living Animal or Scarecrow anywhere on the board (ignoring Walls and purple Locks), and you trade places with it immediately. It even works while the Wizard is rooted by Left Root!',
      'Watch out for two vital details when swapping. First, if the target Animal was standing on a floor Item and the Wizard’s previous tile was item-free, that Item swaps BACK to the Wizard’s former tile with the Animal — so you do NOT collect it automatically by swapping onto it. Second, floor Thorns trigger in BOTH directions: if either landing tile has Thorns, whoever lands there takes 1 damage and clears them.',
      'If an Animal somehow stood inside a locked vault (or behind a shortcut Lock) and swapping places the Wizard within walkable reach of the locked Treasure, every Lock in the Zone unlocks automatically.',
    ],
    pseudocode: `target = chosen board tile with non-Wizard actor
old_wiz_pos = wizard.pos
swap positions of Wizard and target actor (move actor to back of actor list)
if floor Item sits on target and NO Item sits on old_wiz_pos:
  relocate that Item to old_wiz_pos

apply floor Thorns at target to Wizard (if any)
apply floor Thorns at old_wiz_pos to swapped actor (if any)

if owning Heal (+24): heal Wizard by 1 (cures Wizard Toxic)
if owning Toxic (+26) and swapped actor survived Thorns:
  poison swapped actor (ticks every 5 turns)
if owning The Mirror (+27):
  kill one random other on-board Foe of the same species as swapped actor
if owning Energy (+28): recharge 1 random 0-Charge active Wand
if owning The Pillar (+29):
  for each isolated inner Wall bordering target (Wizard's NEW tile):
    spawn extra Treasure on tile behind that Wall (if free and below 10-cap)
if owning Strong Arm (+30): arm Strong Right Arm on Wizard

if owning Expensive Cover (+31) and wizard.gems >= 1:
  wizard.gems -= 1
  keep Permutation Sphere active (do NOT discard)
else:
  discard Permutation Sphere
unlock all Locks if locked Treasure is now reachable; advance turn`,
    upgrades: [
      {
        id: 24,
        artifactId: 3,
        namePt: 'Curar.',
        nameEn: 'Heal',
        textPt: 'Cura o Bruxo.',
        textEn: 'Heals the Wizard.',
        summary:
          'Restores 1 Health to the Wizard (up to maximum 5 Health) and cures Wizard Toxic.',
      },
      {
        id: 25,
        artifactId: 3,
        namePt: 'Trocar.',
        nameEn: 'Swap',
        textPt: 'Troca artefato, sem descartar.',
        textEn: 'Swaps artifact, without discarding.',
        summary:
          'Lets you tap another active Artifact in your tray to swap it to the front instead of spending Permutation Sphere.',
        note: 'Consumes a turn without discarding Permutation Sphere; triggers Personal Wand’s reveal if Personal Wand moves to the front.',
      },
      {
        id: 26,
        artifactId: 3,
        namePt: 'O Tóxico.',
        nameEn: 'Toxic',
        textPt: 'Bate os cada cinco ações.',
        textEn: 'Hits them every five actions.',
        summary:
          'Poisons the swapped Animal or Scarecrow (if it survived landing on any Thorns) so it takes 1 damage and skips its turn every 5th turn.',
        note: 'Artifact-sourced Toxic is not linked to any Wand, so lethal ticks do not trigger Golden.',
      },
      {
        id: 27,
        artifactId: 3,
        namePt: 'O Espelho.',
        nameEn: 'The Mirror',
        textPt: 'Mata um inimigo com o mesmo tipo.',
        textEn: 'Kills an enemy of the same type.',
        summary:
          'Instantly kills one random other living Foe of the same species anywhere in the Zone.',
        note: 'Strictly Foe-only (never kills Friends or Scarecrows), though swapping with a friendly Animal CAN kill a hostile twin of that species!',
      },
      {
        id: 28,
        artifactId: 3,
        namePt: 'A Energia.',
        nameEn: 'Energy',
        textPt: 'Recarrega uma varinha aleatória.',
        textEn: 'Recharges a random wand.',
        summary:
          'Recharges one random empty (0-Charge) active Wand by +1 Charge.',
        note: 'Only considers 0-Charge active Wands (1–5) and never re-picks already-charged Savings Wands.',
      },
      {
        id: 29,
        artifactId: 3,
        namePt: 'O Pilar.',
        nameEn: 'The Pillar',
        textPt: 'Faz tesouro atrás da parede isolada.',
        textEn: 'Makes treasure behind an isolated wall.',
        summary:
          'Spawns an extra Treasure behind EVERY isolated inner Wall segment bordering the target Animal’s tile (the Wizard’s new landing tile).',
        note: 'Checks ONLY the target’s tile — never the Wizard’s previous tile — and can spawn multiple Treasures at once if that tile touches two isolated Walls, respecting the 10-cap.',
      },
      {
        id: 30,
        artifactId: 3,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Empowers the Wizard’s next melee attack to instantly kill any Animal — including an awake Ghost — persisting across Zone exits until used.',
      },
      {
        id: 31,
        artifactId: 3,
        namePt: 'Cobrir Caro.',
        nameEn: 'Expensive Cover',
        textPt: 'Gema: Ativa sem descartar.',
        textEn: 'Gem: Activates without discarding.',
        summary:
          'Whenever you hold at least 1 Gem, automatically spends 1 Gem to keep Permutation Sphere at the front of your tray instead of discarding it.',
        note: 'Repeatable as many times as you have Gems — turning every Gem into another activation of ALL your Permutation Sphere upgrades (Heal, The Mirror, Energy, The Pillar, Strong Arm)!',
      },
    ],
    quirks: [
      'If the target Animal is standing on a floor Item and your starting tile is item-free, the Item travels with the Animal back to your old tile rather than being picked up.',
      'Floor Thorns trigger in BOTH directions: if either tile has dormant Thorns (for instance, left under an Animal teleported there by Teleport Other), whoever swaps onto that tile takes 1 damage and clears them.',
      'Works on Friends and Scarecrows too — swapping with your Scarecrow drops the Scarecrow directly into the middle of pursuing Foes to absorb hits!',
      'Expensive Cover (+31) spends 1 Gem automatically whenever you have one — if you want to discard Permutation Sphere to reach the Artifact behind it, make sure you are at 0 Gems or use Swap (+25).',
    ],
    strategy: [
      'Expensive Cover (+31) paired with The Mirror (+27), Heal (+24), Energy (+28), or The Pillar (+29) is one of the strongest repeatable engines in Cinco Paus: spend 1 Gem to delete Foes, heal, and spawn Treasures right back!',
      'Swap with a lone Animal standing beside the Exit Door to leap across a crowded Zone 5 and walk straight out to Victory.',
    ],
    traceIds: [
      'art3_sphere_base',
      'd_art3_base_thorns_on_anim',
      'd_art3_base_item_on_anim',
      'd_art3_upg24_26_28_30_bundle',
      'd_art3_upg27_mirror',
      'd_art3_upg29_pillar_two_walls',
      'd_art3_upg31_cover_gem',
    ],
  },
  {
    id: 4,
    slug: 'frog-statue',
    namePt: 'Estátua de Sapo',
    nameEn: 'Frog Statue',
    textPt: 'Um Sapo é tuo amigo.',
    textEn: 'A Frog is your friend.',
    activation: 'Target Tile',
    summary:
      'Turns any hostile Frog anywhere in the Zone into a permanent Friend that hunts Foes for you (with upgrades unlocking Ghosts, Lizards, and Roosters).',
    explanation: [
      'Frog Statue lets you recruit a tough 3-Health Frog anywhere in the Zone — ignoring Walls and distance — into your personal bodyguard. Friendly Animals act on the friendly faction pass right after Foes move, actively hunting down and damaging hostile Animals.',
      'Frog Statue only accepts HOSTILE targets of an unlocked species: it rejects already-friendly Animals, Shrimps, and Scarecrows. If the target was asleep, charming it converts it into a Friend without waking it up.',
      'Its upgrades turn a single recruitment into a full army: unlock Ghosts (+33), Lizards (+34), or 4-Health Roosters for 1 Gem (+35), snipe a hostile twin with The Mirror (+36), clone your new Friend with Duplicate (+37), or warp it ahead into the next Zone with Time Warp (+38)!',
    ],
    pseudocode: `target = chosen board tile with hostile Animal (not friendly, not Scarecrow)
allowed = (target is Frog)
       or (target is Ghost and owning Ghost Option +33)
       or (target is Lizard and owning Lizard Option +34)
       or (target is Rooster and owning Expensive Rooster +35 and wizard.gems >= 1)
if NOT allowed:
  reject action

if target is Rooster: wizard.gems -= 1
target.friendly = true   // keeps asleep status unchanged

if owning Strong Arm (+32): arm Strong Right Arm on Wizard
if owning The Mirror (+36):
  kill one random other on-board Foe of the same species
if owning Duplicate (+37):
  pick a random free open orthogonal neighbor of target
  if one exists:
    spawn exact friendly copy there (skips its first turn)
if owning Time Warp (+38):
  warp the ORIGINAL charmed Friend (and any floor Item on target) to the next Zone
  // leaves any Duplicate (+37) copy behind on the current board!
if owning Energy (+39): recharge 1 random 0-Charge active Wand

discard Frog Statue and advance turn`,
    upgrades: [
      {
        id: 32,
        artifactId: 4,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Empowers the Wizard’s next melee attack to instantly kill any Animal — including an awake Ghost — persisting across Zone exits until used.',
      },
      {
        id: 33,
        artifactId: 4,
        namePt: 'Opção de Fantasma.',
        nameEn: 'Ghost Option',
        textPt: 'Pode escolhe uma Fantasma.',
        textEn: 'Can choose a Ghost.',
        summary:
          'Unlocks hostile Ghosts as free targets for Frog Statue.',
        note: 'Friendly Ghosts kill awake hostile Ghosts directly on contact without pushing them away.',
      },
      {
        id: 34,
        artifactId: 4,
        namePt: 'Opção de Lagarto.',
        nameEn: 'Lizard Option',
        textPt: 'Pode escolhe um Lagarto.',
        textEn: 'Can choose a Lizard.',
        summary:
          'Unlocks hostile Lizards as free targets for Frog Statue — letting you activate Frog Statue immediately in Zone 1 before Frogs appear.',
      },
      {
        id: 35,
        artifactId: 4,
        namePt: 'Galo Caro.',
        nameEn: 'Expensive Rooster',
        textPt: 'Gema: Pode escolher um Galo.',
        textEn: 'Gem: Can choose a Rooster.',
        summary:
          'Allows targeting a hostile Rooster by spending 1 Gem, recruiting a 4-Health powerhouse ally.',
        note: 'Requires at least 1 Gem to target a Rooster; Frogs, Ghosts, and Lizards remain completely free.',
      },
      {
        id: 36,
        artifactId: 4,
        namePt: 'O Espelho.',
        nameEn: 'The Mirror',
        textPt: 'Mata um inimigo com o mesmo tipo.',
        textEn: 'Kills an enemy of the same type.',
        summary:
          'Instantly kills one random other living Foe of the same species anywhere in the Zone.',
        note: 'In a Zone with two Frogs or two Roosters, charming one and mirroring the other wipes both threats in one click!',
      },
      {
        id: 37,
        artifactId: 4,
        namePt: 'Duplicar.',
        nameEn: 'Duplicate',
        textPt: 'Copia as coisas.',
        textEn: 'Copies things.',
        summary:
          'Spawns a friendly clone of your newly charmed Animal onto a random open, unoccupied orthogonal neighbor.',
        note: 'The clone skips its first turn; if all four orthogonal neighbors are walled off or occupied, no clone spawns.',
      },
      {
        id: 38,
        artifactId: 4,
        namePt: 'Urdidura do Tempo.',
        nameEn: 'Time Warp',
        textPt: 'Move coisas para próxima zona.',
        textEn: 'Moves things to the next zone.',
        summary:
          'Sends the newly charmed Friend (and any floor Item standing on its tile) forward into the next Zone (or Zone 1 of the next Game if used in Zone 5).',
        note: 'When combined with Duplicate (+37), Duplicate runs FIRST and Time Warp warps ONLY the original Friend — giving you one Friend right now AND one Friend waiting in the next Zone!',
      },
      {
        id: 39,
        artifactId: 4,
        namePt: 'A Energia.',
        nameEn: 'Energy',
        textPt: 'Recarrega uma varinha aleatória.',
        textEn: 'Recharges a random wand.',
        summary:
          'Recharges one random empty (0-Charge) active Wand by +1 Charge.',
      },
    ],
    quirks: [
      'Frogs never spawn in Zone 1 unless brought in via Time Warp or Polymorph — without Lizard Option (+34) or Ghost Option (+33), Frog Statue cannot activate in Zone 1.',
      'Charming a sleeping Animal leaves it asleep (and sleeping Friends never wake from proximity — only from being struck in melee).',
      'Duplicate (+37) + Time Warp (+38) is an incredible built-in synergy: Duplicate spawns a Friend beside the target, and then Time Warp sends ONLY the original Friend to the next Zone, leaving the duplicate behind to fight right now!',
      'Charming a Rooster and letting it die later (or killing it yourself) still drops its Rooster Treasure.',
    ],
    strategy: [
      'The Mirror (+36) and Duplicate (+37) turn Frog Statue into one of the biggest tempo swings in Cinco Paus — flipping a 2-Frog or 2-Rooster nightmare into instant domination.',
      'If Frog Statue keeps getting stuck at the front of your tray in Zone 1, prioritize Lizard Option (+34) or Ghost Option (+33) so you can deploy it early whenever you want.',
    ],
    traceIds: [
      'art4_frogstatue_base',
      'c14c_frogstatue_wakes_sleeping_frog',
      'd_art4_upg32_33_39_ghost',
      'd_art4_upg34_36_lizard_mirror',
      'd_art4_upg35_rooster_gem',
      'd_art4_upg37_dup_s1',
      'd_art4_upg38_warp_alone',
      'd_art4_upg37_38_dup_and_warp',
    ],
  },
  {
    id: 5,
    slug: 'scarecrow',
    namePt: 'Espantalho',
    nameEn: 'Scarecrow',
    textPt: 'Cria um Bruxo falso.',
    textEn: 'Creates a fake Wizard.',
    activation: 'Target Tile',
    summary:
      'Places a stationary 5-Health friendly Scarecrow decoy on any completely empty tile (no actor, floor Item, or Thorns); Foes treat it as a top-priority target and even fire Streak Wands at it.',
    explanation: [
      'Scarecrow spawns a sturdy 5-Health friendly decoy anywhere on the board that is completely empty — no actor, no floor Item, and no floor Thorns (even if you do not own Treasure +46). Foes treat the Scarecrow as a fake Wizard — in fact, if a Foe stands adjacent to BOTH the Wizard and a Scarecrow, it strictly prioritizes attacking the Scarecrow first!',
      'The decoy does not move on its own, wakes sleeping Foes that stand open-adjacent to it (just like the Wizard does), and absorbs hostile Streak Animal Wands (such as Wand Attack or Wand Toxic) when they fire down its row or column.',
      'Be aware of how other Effects treat the Scarecrow: indiscriminate Wand Effects (Attack, Fire, Debris, Explosion, Finish Off, Goliath, The Earthquake, Sleep, Toxic, Polymorph, Duplicate, Odd and Even, Exact Target, Blood) DO affect the Scarecrow, whereas base Mushrooms (without Heal +54) ignores it completely.',
    ],
    pseudocode: `target = chosen completely empty board tile (no Actor, no Item, no Thorns)
spawn friendly Scarecrow (5 Health) on target
if owning Treasure (+46):
  spawn 1 extra Treasure on target (if below 10-cap)
discard Scarecrow Artifact and advance turn

// Ongoing Scarecrow behavior during each friendly faction turn:
if owning any of Attacks Shrimp/Lizard/Frog/Rooster (+40..+43):
  for each open adjacent tile (in shuffled order):
    if Foe of an upgraded species stands there:
      deal 1 melee damage to Foe (wakes sleeping Foe)

// On Scarecrow death:
if owning Explosion (+45):
  clear Thorns and deal 1 damage to every living actor in the 3x3 area around Scarecrow (including Wizard and Friends!)

// On normal Zone exit (including Zone 5 Victory into Game k+1 — NOT Secret Room entry):
if owning Time Warp (+44):
  carry living Scarecrow into the next Zone via warped_actors`,
    upgrades: [
      {
        id: 40,
        artifactId: 5,
        namePt: 'Ataca Camarão.',
        nameEn: 'Attacks Shrimp',
        textPt: 'O Espantalho ataca automaticamente.',
        textEn: 'The Scarecrow attacks automatically.',
        summary:
          'Every turn, the Scarecrow automatically strikes every open-adjacent hostile Shrimp for 1 damage.',
        note: 'Can hit multiple adjacent Shrimps (and other upgraded species) in the same turn!',
      },
      {
        id: 41,
        artifactId: 5,
        namePt: 'Ataca Lagarto.',
        nameEn: 'Attacks Lizard',
        textPt: 'O Espantalho ataca automaticamente.',
        textEn: 'The Scarecrow attacks automatically.',
        summary:
          'Every turn, the Scarecrow automatically strikes every open-adjacent hostile Lizard for 1 damage.',
        note: 'Stacks independently with all other Scarecrow attack upgrades (+40, +42, +43) — hitting every matching adjacent Foe each turn.',
      },
      {
        id: 42,
        artifactId: 5,
        namePt: 'Ataca Sapo.',
        nameEn: 'Attacks Frog',
        textPt: 'O Espantalho ataca automaticamente.',
        textEn: 'The Scarecrow attacks automatically.',
        summary:
          'Every turn, the Scarecrow automatically strikes every open-adjacent hostile Frog for 1 damage.',
      },
      {
        id: 43,
        artifactId: 5,
        namePt: 'Ataca Galo.',
        nameEn: 'Attacks Rooster',
        textPt: 'O Espantalho ataca automaticamente.',
        textEn: 'The Scarecrow attacks automatically.',
        summary:
          'Every turn, the Scarecrow automatically strikes every open-adjacent hostile Rooster for 1 damage.',
      },
      {
        id: 44,
        artifactId: 5,
        namePt: 'Urdidura do Tempo.',
        nameEn: 'Time Warp',
        textPt: 'Persegue para próxima zona.',
        textEn: 'Follows to the next zone.',
        summary:
          'Whenever you exit a normal Zone while your Scarecrow is still alive, it follows you into the next Zone — and even across Zone 5 Victory into Zone 1 of your next Game (stays behind when entering a Secret Room).',
        note: 'Preserves its remaining Health across Zones (and stays alive across the entire Streak as long as you keep it healthy!).',
      },
      {
        id: 45,
        artifactId: 5,
        namePt: 'Explosão.',
        nameEn: 'Explosion',
        textPt: 'Bate próximos quando morre.',
        textEn: 'Hits nearby when it dies.',
        summary:
          'When the Scarecrow dies, clears all floor Thorns and deals 1 damage to EVERY living actor inside the surrounding 3x3 square (ignoring Walls) — including the Wizard, Friends, and diagonals.',
        note: 'Keep at least 2 tiles away from a 1-Health Scarecrow if you own Explosion (+45), or its dying blast will hit the Wizard too!',
      },
      {
        id: 46,
        artifactId: 5,
        namePt: 'Tesouro.',
        nameEn: 'Treasure',
        textPt: 'Faz tesouro.',
        textEn: 'Makes treasure.',
        summary:
          'Spawns 1 extra Treasure directly underneath the Scarecrow at the moment you place it (if the tile has no Item and the Zone is below the 10-cap).',
        note: 'Triggers ONLY when placing the Scarecrow — never on Scarecrow kills or Scarecrow death.',
      },
      {
        id: 47,
        artifactId: 5,
        namePt: 'Retaliação.',
        nameEn: 'Retaliation',
        textPt: 'Bate inimigos que usam varinhas.',
        textEn: 'Hits enemies that use wands.',
        summary:
          'Whenever a hostile Animal’s Streak Wand beam hits a live Scarecrow, immediately deals 1 damage back to the caster.',
        note: 'Triggers ONLY when an Animal’s Streak Wand beam actually strikes a living Scarecrow on the board — does not trigger on melee hits or on beams that only hit the Wizard.',
      },
    ],
    quirks: [
      'There is NO "Attacks Ghost" upgrade for Scarecrow — only Shrimp (+40), Lizard (+41), Frog (+42), and Rooster (+43).',
      'Foes strictly prioritize melee-attacking an adjacent Scarecrow over attacking an adjacent Wizard.',
      'Base Mushrooms (without Heal +54) excludes Scarecrow completely (cannot target, bridge through, or damage it), while WITH Heal (+54), Mushrooms CAN bridge through and heal Scarecrow (+1 Health) without counting Scarecrow in the Animal hit count! Both Polymorph and Duplicate DO affect Scarecrow.',
      'Time Warp (+44) carries a living Scarecrow even across Zone 5 Victory into Zone 1 of your next Streak Game.',
      'Explosion (+45) hits the full 3x3 square including the Wizard and friendly Animals.',
    ],
    strategy: [
      'Drop Scarecrow in a central choke point or right beside a pack of Frogs and Roosters to pull all aggro while you collect the Key, locked Treasure, and Exit in peace.',
      'Time Warp (+44) plus any two Attacks upgrades (+41/+42/+43) turns a single Scarecrow into a multi-Zone defensive turret that carries across an entire Game.',
      'Note that Scarecrow counts as a non-Wizard actor for Odd and Even and Short Beam, and stays safe from Foe-only Effects like Password, The Mirror, Additional, and Expensive Kill.',
    ],
    traceIds: [
      'art5_scarecrow_base',
      'art5_scarecrow_upg_40_46',
      'd_art5_ai_melee_prio_s1',
      'd_art5_upg40_41_multi_attack',
      'd_art5_upg42_43_multi_attack',
      'd_art5_upg44_timewarp_zone',
      'd_art5_upg45_explosion',
      'd_art5_upg46_place',
      'd_art5_upg47_wand_hits_scarecrow',
    ],
  },
  {
    id: 6,
    slug: 'mushrooms',
    namePt: 'Cogumelos',
    nameEn: 'Mushrooms',
    textPt: 'Bate um conjunto conectado de animais.',
    textEn: 'Hits a connected group of animals.',
    activation: 'Target Tile',
    summary:
      'Flood-fills outward from a chosen Animal across orthogonally adjacent Animals (ignoring Scarecrows) and deals 1 damage to every Animal in the connected cluster.',
    explanation: [
      'Mushrooms spreads a fungal shockwave through any orthogonally connected chain of Animals. Pick an Animal on the board, and Mushrooms traces through every neighboring Animal across open edges, dealing 1 damage to the entire connected cluster in one Action.',
      'Without Heal (+54), Scarecrows and the Wizard are excluded from Mushrooms: you cannot target a Scarecrow, Mushrooms cannot chain through it, and it takes no damage. WITH Heal (+54), BOTH the Wizard and any Scarecrow become valid traversable bridges that heal +1 Health (and count toward Expensive Connect +49’s two-neighbor requirement) without counting toward the Animal hit count! By default, Mushrooms damages both Foes and friendly Animals in the cluster unless you own Heal (+54).',
      'With upgrades, Mushrooms becomes one of the deepest tactical Artifacts in the game: Conductivity (+48) bridges through Walls and Locks, Expensive Connect (+49) lets you target an empty gap between two Animals for 1 Gem, Heal (+54) bridges through and heals the Wizard and Friends, and Treasure of One (+55) / Treasure of Five (+53) print piles of extra Treasures!',
    ],
    pseudocode: `target = chosen board tile (Scarecrows are 100% excluded)
if no Animal on target:
  // Expensive Connect (+49): requires >= 1 Gem, completely empty tile (no Wizard/Scarecrow),
  // and >= 2 directly adjacent Animals (respecting Walls unless owning Conductivity +48)
  if NOT (owning +49 and wizard.gems >= 1 and tile is empty and adjacent_animals >= 2):
    reject action

flood-fill connected Animals from target (crossing Walls/Locks iff owning Conductivity +48):
  if owning Heal (+54):
    may also traverse THROUGH Wizard (heals Wizard +1 and cures Toxic; NOT counted in hit_count)
  count every reached Animal (Foes AND Friends) into hit_count

if target had no Animal: wizard.gems -= 1
if flood-fill reached Wizard: heal Wizard by 1 (cures Wizard Toxic)

if owning Treasure of Five (+53) and hit_count >= 5:
  if extra_treasures_spawned < 10:
    spawn 5 extra Treasures on 5 random hit Animal tiles BEFORE dealing damage (CAN overshoot 10-cap up to 14!)

for each Animal in connected cluster:
  if owning Heal (+54) and Animal is Friend:
    if Friend.hp < Friend.max_hp:
      heal Friend by 1 (cures Toxic; skips Toxic +50)
    else:
      if owning Toxic (+50): poison full-HP Friend!
    if owning Sleep (+51) and Friend.hp == Friend.max_hp:
      put Friend to sleep!
  else:
    deal 1 damage to Animal
    if Animal survived:
      if owning Toxic (+50): poison Animal (ticks every 5 turns)
      if owning Sleep (+51): put Animal to sleep

if owning Energy (+52): recharge 1 random 0-Charge active Wand
if owning Treasure of One (+55) and hit_count == 1:
  spawn 2 extra Treasures on nearest free tiles (excluding Wizard's tile; respects 10-cap)

discard Mushrooms and advance turn`,
    upgrades: [
      {
        id: 48,
        artifactId: 6,
        namePt: 'Condutividade.',
        nameEn: 'Conductivity',
        textPt: 'Conecta pela paredes.',
        textEn: 'Connects through walls.',
        summary:
          'Allows the Mushrooms cluster to connect right across interior Walls and purple Locks.',
        note: 'Also lets Expensive Connect (+49) count Animals standing on the far side of Walls or Locks adjacent to your chosen empty gap tile!',
      },
      {
        id: 49,
        artifactId: 6,
        namePt: 'Conectar Caro.',
        nameEn: 'Expensive Connect',
        textPt: 'Gema: opção entre inimigos.',
        textEn: 'Gem: option between enemies.',
        summary:
          'Lets you target an empty tile with at least 2 directly adjacent Animals (neither the Wizard nor a Scarecrow may stand on that tile), spending 1 Gem to link and hit their combined clusters.',
        note: 'Respects Walls/Locks unless paired with Conductivity (+48). Does NOT spend a Gem if you click directly on an Animal as usual.',
      },
      {
        id: 50,
        artifactId: 6,
        namePt: 'O Tóxico.',
        nameEn: 'Toxic',
        textPt: 'Bate os cada cinco ações.',
        textEn: 'Hits them every five actions.',
        summary:
          'Poisons every Animal that survives the Mushrooms hit so it takes 1 damage and skips its turn every 5th turn.',
        note: 'With Heal (+54), wounded Friends heal +1 (curing Toxic and skipping +50), whereas FULL-HEALTH Friends still receive Toxic (+50) and Sleep (+51)! Artifact-sourced Toxic does not trigger Wand Golden.',
      },
      {
        id: 51,
        artifactId: 6,
        namePt: 'Dormir.',
        nameEn: 'Sleep',
        textPt: 'Impede os animais.',
        textEn: 'Immobilizes animals.',
        summary:
          'Puts every Animal that survives the Mushrooms hit to sleep immediately.',
        note: 'Combining Sleep (+51) and Toxic (+50) on Mushrooms incapacitates an entire cluster while poison finishes them off in their sleep!',
      },
      {
        id: 52,
        artifactId: 6,
        namePt: 'A Energia.',
        nameEn: 'Energy',
        textPt: 'Recarrega uma varinha aleatória.',
        textEn: 'Recharges a random wand.',
        summary:
          'Recharges one random empty (0-Charge) active Wand by +1 Charge.',
      },
      {
        id: 53,
        artifactId: 6,
        namePt: 'Tesouro de Cinco.',
        nameEn: 'Treasure of Five',
        textPt: 'Cinco animais: faz cinco tesouros.',
        textEn: 'Five animals: makes five treasures.',
        summary:
          'When the connected cluster contains 5 or more Animals, spawns 5 extra Treasures across 5 randomly chosen Animal tiles from the cluster.',
        note: 'Runs BEFORE Mushrooms damage — so even at 9/10 extra Treasures with a 1-Health Rooster in the cluster, Treasure of Five spawns all 5 Treasures first (overshooting to 14) before the Rooster dies!',
      },
      {
        id: 54,
        artifactId: 6,
        namePt: 'Curar.',
        nameEn: 'Heal',
        textPt: 'Cura amigos.',
        textEn: 'Heals friends.',
        summary:
          'Heals connected Friends by 1 Health instead of hurting them, AND lets Mushrooms bridge right through the Wizard — healing the Wizard by 1 Health (curing Toxic) without counting the Wizard in the Animal count.',
        note: 'Because Friends DO count in the hit count while the Wizard does NOT, targeting a lone Friend standing next to the Wizard heals BOTH the Friend and the Wizard AND still triggers Treasure of One (+55) for 2 extra Treasures!',
      },
      {
        id: 55,
        artifactId: 6,
        namePt: 'Tesouro de Um.',
        nameEn: 'Treasure of One',
        textPt: 'Um animal: faz dois tesouros.',
        textEn: 'One animal: makes two treasures.',
        summary:
          'When the connected cluster contains exactly 1 Animal, spawns 2 extra Treasures on the target tile and the closest item-free tile (excluding the Wizard’s tile).',
        note: 'Updated in Cinco Paus v1.10 to spawn TWO Treasures (up from one in earlier versions), respecting the 10-extra-Treasure cap.',
      },
    ],
    quirks: [
      'Without Heal (+54), Scarecrow is excluded from Mushrooms (cannot be targeted, bridge clusters, or take damage); WITH Heal (+54), both Wizard and Scarecrow act as traversable bridges and heal +1 Health without incrementing the Animal hit count (whereas connected Friendly Animals ARE counted).',
      'Treasure of Five (+53) checks `< 10` once and then spawns all 5 Treasures — the ONLY mechanism in Cinco Paus that can push a Zone past 10 extra Treasures (up to 14)!',
      'Treasure of One (+55) never spawns a Treasure underneath the Wizard’s feet (always chooses the target tile and nearest free non-Wizard tile).',
    ],
    strategy: [
      'Treasure of One (+55) is effortless economy: snag 2 guaranteed extra Treasures every single Game by zapping any isolated Animal.',
      'Heal (+54) paired with Treasure of One (+55) lets you stand next to one Foe (or one Friend), heal yourself +1, hit/heal the Animal, and pop 2 extra Treasures all at once!',
      'Conductivity (+48) + Sleep (+51) + Toxic (+50) turns a crowded Zone 4 or Zone 5 into a harmless snoozefest.',
    ],
    traceIds: [
      'art6_mushrooms_base',
      'art6_mushrooms_upg_55_two_treasures',
      'd_art6_core_scarecrow_bridge',
      'd_art6_upg48_conductivity',
      'd_art6_upg49_connect_2adj_gem',
      'd_art6_upg50_51_52_bundle',
      'd_art6_upg53_five_cap7',
      'd_art6_upg54_55_wiz_count',
    ],
  },
  {
    id: 7,
    slug: 'escape-cloak',
    namePt: 'Casaco de Escape',
    nameEn: 'Escape Cloak',
    textPt: 'Protege quando dois inimigos estão perto.',
    textEn: 'Protects when two enemies are nearby.',
    activation: 'Passive Trigger',
    summary:
      'Passive (when at the front of your Artifact queue). When 2 or more awake Foes stand adjacent to the Wizard during the Animal turn phase, reflects 1 damage onto all of them and cancels their turn.',
    explanation: [
      'Escape Cloak works automatically whenever it sits in the front slot of your active Artifact tray (you do not manually tap it to trigger its protection, unless you own Swap +58 to swap it out).',
      'Right after Foe Pass 0 Streak Wands (so Wand Discards Artifact can pop it first), if at least two active (awake, non-entering, non-skipped) Foes stand orthogonally open-adjacent to the Wizard, Escape Cloak flashes automatically: EVERY adjacent attacking Foe takes 1 reflected damage and loses its turn while the Wizard takes zero damage!',
      'Because Escape Cloak only watches while it is at the front of your queue, it cannot save you while buried behind another Artifact. Also, if Wand Protect (Effect 45) is already active on that turn, Wand Protect takes priority so your Escape Cloak is NOT wasted.',
    ],
    pseudocode: `// Checked passively after Foe Pass 0 Streak Wands when Escape Cloak is at front of queue:
if Wand Protect (Effect 45) is already active:
  do NOT trigger Escape Cloak (Wand Protect takes priority)

adj_foes = count of awake, non-entering, non-skipped Foes open-adjacent to Wizard
if adj_foes >= 2 or (owning Amulet +56 and wizard.health == 1 and adj_foes >= 1):
  for each adjacent awake Foe:
    deal 1 reflected damage (drops Golden Treasure if lethal and owning Golden +61)
    cancel that Foe's turn
  if owning Energy (+57): recharge 1 random 0-Charge active Wand
  if owning The Exit (+59): move Exit Door to nearest outer border (tie-break W > E > N > S)
  if owning Heal (+62): heal Wizard by 1 (cures Wizard Toxic)
  if owning Strong Arm (+63): arm Strong Right Arm on Wizard
  if owning Expensive Cover (+60) and wizard.gems >= 1:
    wizard.gems -= 1   // stay active without discarding!
  else:
    discard Escape Cloak`,
    upgrades: [
      {
        id: 56,
        artifactId: 7,
        namePt: 'Amuleto.',
        nameEn: 'Amulet',
        textPt: 'Ativa quando tem só um saúde.',
        textEn: 'Activates when you have only one health.',
        summary:
          'Also triggers Escape Cloak automatically whenever the Wizard is at 1 Health and even a SINGLE awake Foe stands adjacent.',
        note: 'Prevents lethal 1-on-1 melee hits at 1 Health (does not trigger at 2+ Health unless 2+ awake Foes are adjacent).',
      },
      {
        id: 57,
        artifactId: 7,
        namePt: 'A Energia.',
        nameEn: 'Energy',
        textPt: 'Recarrega uma varinha aleatória.',
        textEn: 'Recharges a random wand.',
        summary:
          'Whenever Escape Cloak triggers, recharges one random empty (0-Charge) active Wand by +1 Charge.',
      },
      {
        id: 58,
        artifactId: 7,
        namePt: 'Trocar.',
        nameEn: 'Swap',
        textPt: 'Troca artefato, sem descartar.',
        textEn: 'Swaps artifact, without discarding.',
        summary:
          'Allows actively tapping another Artifact in your tray to swap it to the front without discarding Escape Cloak.',
        note: 'Incredibly useful because Escape Cloak otherwise sits passively in the front slot blocking access to the Artifacts behind it until 2 Foes surround you!',
      },
      {
        id: 59,
        artifactId: 7,
        namePt: 'A Saída.',
        nameEn: 'The Exit',
        textPt: 'Mova a porta para o Bruxo.',
        textEn: 'Moves the door to the Wizard.',
        summary:
          'Whenever Escape Cloak triggers, relocates the Zone’s Exit Door to the outer border edge closest to the Wizard (works from both border and interior tiles).',
        note: 'Tie-breaks equidistant outer borders deterministically in West > East > North > South order (so from the exact center tile, it always picks West!).',
      },
      {
        id: 60,
        artifactId: 7,
        namePt: 'Cobrir Caro.',
        nameEn: 'Expensive Cover',
        textPt: 'Gema: Ativa sem descartar.',
        textEn: 'Gem: Activates without discarding.',
        summary:
          'Whenever you hold at least 1 Gem when Escape Cloak triggers, spends 1 Gem automatically to keep Escape Cloak active instead of discarding it.',
        note: 'Paired with Amulet (+56) or Heal (+62) and a pile of Gems, makes the Wizard nearly unkillable in melee!',
      },
      {
        id: 61,
        artifactId: 7,
        namePt: 'Dourado.',
        nameEn: 'Golden',
        textPt: 'Quando um animal morre, faz tesouro.',
        textEn: 'When an animal dies, makes treasure.',
        summary:
          'Any Foe killed by Escape Cloak’s reflected damage drops an extra Treasure on its tile (if item-free and below the 10-cap).',
      },
      {
        id: 62,
        artifactId: 7,
        namePt: 'Curar.',
        nameEn: 'Heal',
        textPt: 'Cura o Bruxo.',
        textEn: 'Heals the Wizard.',
        summary:
          'Restores 1 Health to the Wizard (up to maximum 5 Health) and cures Wizard Toxic whenever Escape Cloak triggers.',
      },
      {
        id: 63,
        artifactId: 7,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Empowers the Wizard’s next melee attack to instantly kill any Animal — including an awake Ghost — whenever Escape Cloak triggers.',
      },
    ],
    quirks: [
      'Only activates while sitting at the front of your active Artifact queue — it cannot save you while behind another Artifact.',
      'Wand Protect (Effect 45) takes precedence over Escape Cloak, saving your Cloak from being consumed when both apply.',
      'Does NOT trigger against sleeping Foes (they cannot swing), Friends, or ranged Streak Animal Wands — and strictly requires an open edge (even against Phase Walls Foes, since melee always requires an open edge).',
      'Reflects any open-adjacent awake Foe even if that Foe is ALSO standing adjacent to a Scarecrow!',
      'The Exit (+59) works from interior tiles too, picking the closest outer edge with West > East > North > South tie-breaking while never overwriting the Zone Entrance.',
    ],
    strategy: [
      'Swap (+58) is almost mandatory if you own proactive Artifacts you want to reach — otherwise Escape Cloak can sit at the front of your queue until you intentionally walk between two Foes to pop it.',
      'With Golden (+61), Heal (+62), and Expensive Cover (+60), deliberately stepping between two Shrimps or Ghosts turns Escape Cloak into a repeatable melee farm that heals you and drops Treasures!',
    ],
    traceIds: [
      'art7_cloak_base_passive',
      'art7_cloak_upg_56_59_60_61',
      'd_art7_upg56_hp2_no_trigger',
      'd_art7_upg56_57_62_63_hp1',
      'd_art7_upg58_trocar',
      'd_art7_upg59_interior',
      'd_art7_upg60_61_gem2',
    ],
  },
  {
    id: 8,
    slug: 'personal-wand',
    namePt: 'Varinha Pessoal',
    nameEn: 'Personal Wand',
    textPt: 'Uma varinha adicional.',
    textEn: 'An additional wand.',
    activation: 'Directional Cast',
    summary:
      'Grants a 6th Wand with 5 independently sampled Effects and 2 starting Charges (up to 6 with Savings upgrades); it never recharges on Zone exits and is discarded once empty.',
    explanation: [
      'Personal Wand adds an extra 6th Wand to your arsenal whenever it reaches the front of your active Artifact queue. At the start of each Game, its 5 Effect slots are freshly generated following the same single-wand HardBan and SoftBan rules — but completely OUTSIDE the cross-wand copy limits of your five active Wands (so it can carry a second Duplicate, a second Earthquake, or a fourth Attack!).',
      'Personal Wand starts each Game with 2 Charges (plus 1 per Savings upgrade, up to 6 Charges) and 0 revealed slots. The moment it enters the front slot of your active Artifact tray, it automatically reveals 1 random slot — plus 1 more slot for each Identify upgrade you own (up to all 5 slots revealed immediately).',
      'Personal Wand is the ONLY Artifact that can be recharged directly by an upgrade modal: choosing a Savings upgrade (+68..+71) while Personal Wand is already discarded immediately grants +1 Charge and puts Personal Wand right back at the front of your active queue! (Upgrading any other discarded Artifact NEVER recharges it.)',
      'Choosing an Identify upgrade (+64..+67) from a modal immediately reveals 1 hidden slot ONLY when Personal Wand is currently sitting at the front of your active tray (and the upgrade modal deterministically offers Identify vs. Savings).',
      'Unlike your five active Wands, Personal Wand NEVER recharges when you exit a Zone or enter a Secret Zone, cannot be targeted by Recharge Lantern, Identify, Forget, Haruspex, or Books, and stays active across Zones until you spend its very last Charge (or you recycle it back to full Charges with Trash Rod).',
    ],
    pseudocode: `// At start of each Game:
generate 5 Effect slots independently (no cross-wand copy caps; all 5 unrevealed)
personal_wand.charges = 2 + count(Savings upgrades 68..=71)

// Whenever Personal Wand reaches the front of the active Artifact queue:
target_revealed = min(5, 1 + count(Identify upgrades 64..=67))
if revealed_count < target_revealed:
  reveal random hidden slots until revealed_count == target_revealed

// On Directional Cast:
cast Personal Wand using the exact standard Wand cast pipeline (costs 1 Charge)
if personal_wand.charges == 0:
  discard Personal Wand from active Artifact queue

// Note: Does NOT recharge on Zone exit or Secret Zone entry!
// Restored to full max Charges only at the start of the next Game or via Trash Rod.`,
    upgrades: [
      {
        id: 64,
        artifactId: 8,
        namePt: 'Identificar.',
        nameEn: 'Identify',
        textPt: 'Revela um efeito.',
        textEn: 'Reveals an effect.',
        summary:
          'Reveals 1 additional slot on Personal Wand automatically upon reaching the front of your tray (and immediately reveals 1 slot when chosen).',
        note: 'Stacks with the other three Identify upgrades (+65, +66, +67) plus the 1 base front-of-tray reveal, up to all 5 slots revealed immediately!',
      },
      {
        id: 65,
        artifactId: 8,
        namePt: 'Identificar.',
        nameEn: 'Identify',
        textPt: 'Revela um efeito.',
        textEn: 'Reveals an effect.',
        summary:
          'Reveals 1 additional slot on Personal Wand automatically upon reaching the front of your tray (and immediately reveals 1 slot when chosen).',
      },
      {
        id: 66,
        artifactId: 8,
        namePt: 'Identificar.',
        nameEn: 'Identify',
        textPt: 'Revela um efeito.',
        textEn: 'Reveals an effect.',
        summary:
          'Reveals 1 additional slot on Personal Wand automatically upon reaching the front of your tray (and immediately reveals 1 slot when chosen).',
      },
      {
        id: 67,
        artifactId: 8,
        namePt: 'Identificar.',
        nameEn: 'Identify',
        textPt: 'Revela um efeito.',
        textEn: 'Reveals an effect.',
        summary:
          'Reveals 1 additional slot on Personal Wand automatically upon reaching the front of your tray (and immediately reveals 1 slot when chosen).',
      },
      {
        id: 68,
        artifactId: 8,
        namePt: 'Poupança.',
        nameEn: 'Savings',
        textPt: 'Carrega mais um.',
        textEn: 'Charges one more.',
        summary:
          'Permanently increases Personal Wand’s starting and restored Charges by +1 (and immediately adds +1 Charge when chosen).',
        note: 'Stacks with the other three Savings upgrades (+69, +70, +71) for up to 6 Charges per Game (and 6 full Charges again whenever recycled by Trash Rod!).',
      },
      {
        id: 69,
        artifactId: 8,
        namePt: 'Poupança.',
        nameEn: 'Savings',
        textPt: 'Carrega mais um.',
        textEn: 'Charges one more.',
        summary:
          'Permanently increases Personal Wand’s starting and restored Charges by +1 (and immediately adds +1 Charge when chosen).',
      },
      {
        id: 70,
        artifactId: 8,
        namePt: 'Poupança.',
        nameEn: 'Savings',
        textPt: 'Carrega mais um.',
        textEn: 'Charges one more.',
        summary:
          'Permanently increases Personal Wand’s starting and restored Charges by +1 (and immediately adds +1 Charge when chosen).',
      },
      {
        id: 71,
        artifactId: 8,
        namePt: 'Poupança.',
        nameEn: 'Savings',
        textPt: 'Carrega mais um.',
        textEn: 'Charges one more.',
        summary:
          'Permanently increases Personal Wand’s starting and restored Charges by +1 (and immediately adds +1 Charge when chosen).',
      },
    ],
    quirks: [
      'Sampled completely outside the cross-wand copy limits of active Wands 1–5 — can hold duplicate copies of unique Effects like Duplicate, Time Warp, or The Earthquake.',
      'Does NOT recharge when stepping through an Exit Door or entering a Secret Zone.',
      'If Personal Wand rolls the Energy Effect (18), it can recharge ALL FIVE active Wands (columns 1 through 5) because it does not occupy any of the five columns!',
      'Cannot be targeted by Recharge Lantern, Books, Identify, Forget, Haruspex, or Haruspex’s The Archive (+3).',
      'If Personal Wand rolls a bad Effect like Left Root or Explosion and has 5–6 Charges, remember it sits at the front of your tray until all Charges are spent (unless you burn Charges harmlessly or swap it out with another Artifact’s Swap upgrade!).',
    ],
    strategy: [
      'Balance Savings (+68..+71) and Identify (+64..+67) upgrades: 2 Savings + 2 Identify gives you a 4-Charge Wand that starts with 3 of its 5 Effects already known!',
      'Recycling a spent 5- or 6-Charge Personal Wand with Trash Rod restores ALL of its Charges at once — one of the highest raw Charge payoffs in the game.',
    ],
    traceIds: [
      'art8_personalwand_cast',
      'd_art8_upg64_65_reveal_front',
      'd_art8_upg64_67_all4_reveal',
      'd_art8_upg68_71_trashrod_restore',
      'd_art8_zone_exit_chg1',
      'd_art8_zone_exit_chg0',
    ],
  },
  {
    id: 9,
    slug: 'trash-rod',
    namePt: 'Bastão Lixo',
    nameEn: 'Trash Rod',
    textPt: 'Reutiliza um artefato.',
    textEn: 'Reuses an artifact.',
    activation: 'Target Artifact Slot',
    summary:
      'Consumes itself to pull any already-discarded Artifact back to the front of your active queue so you can use it a second time in the same Game.',
    explanation: [
      'Trash Rod breaks the core once-per-Game limit of Artifacts. Whenever at least one of your owned Artifacts has already been spent this Game, activating Trash Rod consumes Trash Rod and places your chosen discarded Artifact right back into the front slot of your active tray.',
      'To keep it from bricking your opening turn, the game guarantees that Trash Rod NEVER lands in the front slot at the start of a new Game whenever you own 2 or more Artifacts — even WITHOUT its Shuffle (+79 Always last) upgrade!',
      'If you choose a discarded Personal Wand, Trash Rod restores Personal Wand all the way back to its full maximum Charges (2 + Savings upgrades) and triggers its front-of-tray reveal if needed.',
    ],
    pseudocode: `target_slot = chosen owned Artifact slot that is currently DISCARDED
extra_slot = none
if owning Expensive Recycle (+77) and wizard.gems >= 1:
  others = all other discarded Artifact slots != target_slot
  if others is non-empty:
    wizard.gems -= 1
    extra_slot = random slot from others

replace Trash Rod at front of active queue with target_slot
if extra_slot exists:
  insert extra_slot right behind target_slot (position 2 of active queue)
for each restored slot in [target_slot, extra_slot]:
  if restored slot is Personal Wand:
    restore Personal Wand to full max Charges (2 + Savings upgrades)
if front Artifact is Personal Wand:
  run front-of-tray Personal Wand reveal

if owning Heal (+72): heal Wizard by 1 (cures Wizard Toxic)
if owning Forget (+73):
  if active_wand[wizard.col].slot[wizard.row] is already revealed:
    re-roll that slot via sample_slot and set it back to UNREVEALED
if owning The Exit (+74): move Exit Door to nearest outer border (tie-break W > E > N > S)
if owning Open (+75): unlock all purple Locks
if owning Strong Arm (+76): arm Strong Right Arm on Wizard

if owning Instant (+78): skip Animal turn phase and reinforcement counter
else: advance turn`,
    upgrades: [
      {
        id: 72,
        artifactId: 9,
        namePt: 'Curar.',
        nameEn: 'Heal',
        textPt: 'Cura o Bruxo.',
        textEn: 'Heals the Wizard.',
        summary:
          'Restores 1 Health to the Wizard (up to maximum 5 Health) and cures Wizard Toxic.',
      },
      {
        id: 73,
        artifactId: 9,
        namePt: 'Esquecer.',
        nameEn: 'Forget',
        textPt: 'Muda o efeito pela posição do Bruxo.',
        textEn: "Changes the effect at the Wizard's position.",
        summary:
          'If the active Wand slot matching the Wizard’s current board position is already revealed, re-rolls it into a new legal Effect and hides it again.',
        note: 'Matches the Forget Wand Effect (47): only fires if the slot at your feet is already revealed, and sets the replacement back to unrevealed (unlike Haruspex +2, which keeps it revealed).',
      },
      {
        id: 74,
        artifactId: 9,
        namePt: 'A Saída.',
        nameEn: 'The Exit',
        textPt: 'Mova a porta para o Bruxo.',
        textEn: 'Moves the door to the Wizard.',
        summary:
          'Relocates the Zone’s Exit Door to the outer border edge closest to the Wizard (works from both border and interior tiles).',
        note: 'Tie-breaks equidistant borders deterministically in West > East > North > South order while skipping the Zone Entrance (zero randomness).',
      },
      {
        id: 75,
        artifactId: 9,
        namePt: 'Abrir.',
        nameEn: 'Open',
        textPt: 'Abre as obstruções.',
        textEn: 'Opens obstructions.',
        summary:
          'Unlocks every purple Lock in the current Zone whenever Trash Rod is activated.',
      },
      {
        id: 76,
        artifactId: 9,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Empowers the Wizard’s next melee attack to instantly kill any Animal — including an awake Ghost — persisting across Zone exits until used.',
      },
      {
        id: 77,
        artifactId: 9,
        namePt: 'Reciclar Caro.',
        nameEn: 'Expensive Recycle',
        textPt: 'Gema: Reutilizar outro artefato.',
        textEn: 'Gem: Reuse another artifact.',
        summary:
          'Consumes Trash Rod, restores your chosen discarded Artifact to the front, AND — if you have at least 1 Gem and another discarded Artifact — spends 1 Gem to restore a second random discarded Artifact right behind it!',
        note: 'If only one discarded Artifact exists (or you have 0 Gems), Trash Rod still works normally for free without spending a Gem.',
      },
      {
        id: 78,
        artifactId: 9,
        namePt: 'Instante.',
        nameEn: 'Instant',
        textPt: 'Move de novo.',
        textEn: 'Move again.',
        summary:
          'Skips the Animal turn phase and reinforcement countdown after using Trash Rod, letting you fire your freshly recycled Artifact on the very next beat!',
        note: 'Like Recharge Lantern +23 and Wand Effect 44 (Instant), skips the Animal turn phase, Wizard Toxic tick, and reinforcement timer whenever at least one non-Scarecrow Animal can actually act on the board.',
      },
      {
        id: 79,
        artifactId: 9,
        namePt: 'Embaralhar.',
        nameEn: 'Shuffle',
        textPt: 'Sempre último.',
        textEn: 'Always last.',
        summary:
          'Pins Trash Rod to the very back of your active Artifact queue at the start of every Game.',
        note: 'Guarantees that all four of your other Artifacts are spent and available in the discard pile by the time Trash Rod reaches the front — maximizing Expensive Recycle (+77) value!',
      },
    ],
    quirks: [
      'Even WITHOUT Shuffle (+79 Always last), Trash Rod NEVER lands in the front slot at the start of a Game whenever you own 2 or more Artifacts.',
      'There is no manual way to reorder your Artifact queue — order only changes via Shuffle start-of-Game pins (Haruspex +0, Recharge Lantern +19, Trash Rod +79), active Swap (Trocar) upgrades (+15, +25, +58), Trash Rod recycling, or upgrading a discarded Personal Wand with Savings (+68..+71).',
      'The ONLY two ways Trash Rod can sit at position 1 with zero other Artifacts spent are: (1) you acquired Trash Rod as your very first Artifact and then unlocked new 5-Gem Artifacts in the same Game (new 5-Gem Artifacts always insert strictly behind position 1), or (2) you swapped it forward using a Trocar upgrade (+15 Long Hand, +25 Permutation Sphere, or +58 Escape Cloak).',
      'Upgrading a discarded non-Personal-Wand Artifact NEVER recharges it back into your active queue.',
      'Expensive Recycle (+77) consumes Trash Rod, restores your chosen Artifact to position 1, and (with >= 1 Gem and another discarded Artifact) places a second random discarded Artifact at position 2.',
      'Recycling Personal Wand restores ALL of its Charges (2 + Savings upgrades), not just 1.',
      'If Trash Rod is your ONLY owned Artifact (1 owned), it cannot activate because no other Artifact can ever be discarded.',
    ],
    strategy: [
      'Shuffle (+79), Expensive Recycle (+77), and Instant (+78) make Trash Rod the ultimate late-Game multiplier — letting you replay your two strongest Artifacts (like Long Hand, Mushrooms, Recharge Lantern, or Personal Wand) in Zones 4 and 5!',
      'The Exit (+74) + Instant (+78) lets you summon the Exit Door straight to your tile and step through it immediately before any adjacent Foe can hit you!',
    ],
    traceIds: [
      'art9_trashrod_restore_0',
      'd_art9_upg72_75_76_78_bundle',
      'd_art9_upg73_forget',
      'd_art9_upg74_exit_interior',
      'd_art9_upg77_recycle_gem2',
      'd_art9_upg77_recycle_gem0',
    ],
  },
];

export function getArtifact(id: number): ArtifactEntry | undefined {
  return ARTIFACTS.find((artifact) => artifact.id === id);
}

