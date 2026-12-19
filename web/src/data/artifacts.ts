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
      'Reveals one hidden active Wand Effect slot chosen by board coordinates. Column 1–5 selects active Wand 1–5, and row 1–5 selects slot 1–5.',
    explanation: [
      'Haruspex maps the 5×5 board onto your five active Wands. Columns 1 through 5 select Wands 1 through 5 from left to right, and rows 1 through 5 select slots 1 through 5 from top to bottom.',
      'Unlike the Identify Wand Effect, Haruspex lets you select any tile directly without walking there. Without Forget (+2), it accepts only tiles whose corresponding Wand slot is still hidden.',
      'Activation reveals the target slot, discards Haruspex for the rest of the Game, and advances the turn. Upgrades add copy-wide reveals (The Archive), slot re-rolls (Forget), single-tile kills (Exact Target), center Earthquake, Lock opening, Hidden Treasure, and Heal.',
    ],
    pseudocode: `target = chosen board tile (col 1..5, row 1..5)
slot = active_wand[target.col].slot[target.row]
if slot is revealed and not owning Forget (+2):
  reject action

old_effect = slot.effect
if slot is already revealed: // Forget (+2)
  slot.effect = sample_slot(active_wand[target.col], target.row)
  slot.revealed = true       // stays revealed
else:
  slot.revealed = true
new_effect = slot.effect

if owning The Archive (+3):
  reveal all copies of old_effect and new_effect
  across active Wands 1..5
if owning Hidden Treasure (+1)
   and target has at least 3 blocked edges:
  spawn extra Treasure on target (if free and < 10-cap)
if owning Exact Target (+4) and non-Wizard actor on target:
  kill actor on target (GhostOnDeath skips spawn turn)
if owning Open (+5):
  unlock all purple Locks
if owning Earthquake (+6) and target is center (col 3, row 3):
  if at least one on-board non-Wizard actor exists:
    deal 1 damage to every pre-existing non-Wizard actor
    finalize deaths breadth-first (GhostOnDeath survives & skips)
if owning Heal (+7):
  heal Wizard by 1 (cures Wizard Toxic)

discard Haruspex
collect any floor Item on Wizard's tile (Book deferred)
advance turn`,
    upgrades: [
      {
        id: 0,
        artifactId: 0,
        namePt: 'Embaralhar.',
        nameEn: 'Shuffle',
        textPt: 'Sempre primeiro.',
        textEn: 'Always first.',
        summary:
          'Places Haruspex in the front slot of your active Artifact queue at the start of every Game.',
        note: 'Guarantees Zone 1 access for early Wand scouting and immediate Open (+5) or Earthquake (+6) use.',
      },
      {
        id: 1,
        artifactId: 0,
        namePt: 'Tesouro Escondido.',
        nameEn: 'Hidden Treasure',
        textPt: 'Com tres paredes, faz tesouro.',
        textEn: 'With three walls, makes treasure.',
        summary:
          'Spawns one extra Treasure on the chosen tile if it is bordered on at least three sides (3 or 4) by Walls, Locks, or outer borders.',
        note: 'Requires the chosen tile to have no existing floor Item and respects the Zone 10-extra-Treasure cap. If you target the Wizard’s own tile, unified end-of-artifact pickup collects the spawned Treasure automatically.',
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
        note: 'Re-rolls only when the chosen slot is already revealed; targeting a hidden slot reveals it normally without re-rolling. Unlike Forget (Effect 47), Haruspex keeps the newly rolled Effect visible.',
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
        note: 'When combined with Forget (+2) on an already-revealed slot, The Archive reveals all copies of both the old Effect and the newly rolled Effect across active Wands 1–5.',
      },
      {
        id: 4,
        artifactId: 0,
        namePt: 'Alvo Preciso.',
        nameEn: 'Exact Target',
        textPt: 'Mata animal lá.',
        textEn: 'Kills animal there.',
        summary:
          'Kills any Animal or Scarecrow standing on the chosen tile. Never harms the Wizard.',
        note: 'The target tile still requires an unrevealed corresponding Wand slot (or Forget +2) to be a legal target.',
      },
      {
        id: 5,
        artifactId: 0,
        namePt: 'Abrir.',
        nameEn: 'Open',
        textPt: 'Abre as obstruções.',
        textEn: 'Opens obstructions.',
        summary:
          'Unlocks every purple Lock in the current Zone when Haruspex is activated.',
        note: 'Allows you to collect the locked Treasure without spending the Zone Key, banking that Key toward the 5-Key Secret Door.',
      },
      {
        id: 6,
        artifactId: 0,
        namePt: 'O Terremoto.',
        nameEn: 'Earthquake',
        textPt: 'Se escolhe o centro, bate todos animais.',
        textEn: 'If you choose the center, hits all animals.',
        summary:
          'When targeting the center tile (column 3, row 3), deals 1 damage to every pre-existing on-board Animal and Scarecrow.',
        note: 'Damages Friends and Scarecrows like The Earthquake (Effect 49), skips doorway-queued reinforcement Frogs, and finalizes deaths breadth-first so Ghost on Death replacement Ghosts survive and skip their spawn turn.',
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
      'Targets only the five active Wands (columns 1 through 5). It never identifies or re-rolls slots on Personal Wand.',
      'With Forget (+2) on an already-revealed slot, the replacement stays revealed. By contrast, Forget (Effect 47) and Trash Rod +73 hide the replacement again.',
      'Combining Forget (+2) and The Archive (+3) on an already-revealed slot reveals copies of both the old Effect and the newly rolled Effect across active Wands 1–5.',
      'Earthquake (+6) damages Friends and Scarecrows across the Zone just like The Earthquake (Effect 49), using a breadth-first death queue so replacement Ghosts spawned by Ghost on Death are not hit by the same quake and skip their spawn turn.',
      'Targeting the Wizard’s own 3- or 4-walled tile with Hidden Treasure (+1) spawns a Treasure beneath the Wizard and collects it automatically via unified end-of-artifact pickup.',
    ],
    strategy: [
      'Take Shuffle (+0) early for consistent Zone 1 activation, especially when paired with The Archive (+3) or Open (+5).',
      'With Exact Target (+4), leave some Wand slots hidden (or pair with Forget +2 so every tile remains legal) so you can kill high-Health Roosters on any tile.',
      'Open (+5) reliably converts one Zone Key per Game into Secret Door progress.',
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
      'w2_art_10_haruspex_6_quake_forward_vs_rev_ghost_on_death',
      'w2_art_13_haruspex_1_treasure_under_wizard_feet',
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
      'Collects any floor Item anywhere in the Zone, ignoring Walls and purple Locks. Works on Keys, Gems, Potions, Books, and Chests.',
    explanation: [
      'Long Hand collects any floor Item from any tile in the Zone without requiring walking reach. Although the tooltip says "tesouro", it collects all five Item types: Keys, Gems, Potions, Books, and Chests.',
      'Collecting the locked Treasure from behind purple Locks immediately triggers the auto-unlock rule and opens every Lock in the Zone. You can then pick up the Zone Key afterward to bank it toward the 5-Key Secret Door.',
      'Upgrades enhance each Item type: full heal from Potions, full-Wand reveal from Books, +2 Gems from Gems, double Score from all Items, bonus Lock unlock plus +1 Key, Strong Arm, and remote Rooster kills.',
    ],
    pseudocode: `target = chosen board tile
has_rooster = owning Rooster Death (+8) and Rooster on target
if no floor Item on target and not has_rooster:
  reject action

pre_item = lift any floor Item currently on target
if has_rooster:
  kill Rooster on target (drops Treasure if below 10-cap)
dropped_item = lift any newly dropped floor Item on target

for each item in [pre_item, dropped_item]:
  apply normal pickup
  (if Book and Deep Study +10: skip normal 1-slot reveal)
  if item is Potion and owning Drunkenness (+9):
    heal Wizard to full 5 Health (cures Wizard Toxic)
  if item is Book and owning Deep Study (+10):
    reveal all 5 slots of 1 random unrevealed active Wand
  if item is Gem and owning Extra Gem (+11):
    add +1 extra Gem (+2 Gems total)
  if owning Riches (+12):
    add bonus Score equal to base Score (+5 Chest, +1 others)

if owning The Key (+13):
  if Zone Locks are closed: unlock all purple Locks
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
          'Allows targeting any Rooster (hostile or friendly), killing it immediately and collecting its dropped Treasure.',
        note: 'If the Rooster stands on an existing floor Item, Long Hand lifts that Item first so the Rooster drops its Treasure, then collects both Items with all Long Hand upgrades applied to each.',
      },
      {
        id: 9,
        artifactId: 1,
        namePt: 'Embriaguez.',
        nameEn: 'Drunkenness',
        textPt: 'Poção cura todos.',
        textEn: 'Potion heals everyone.',
        summary:
          'Collecting a Potion with Long Hand restores the Wizard to full 5 Health and cures Wizard Toxic.',
        note: 'Despite the Portuguese text "cura todos", v1.10 restores all of the Wizard’s Health to 5/5 and does not heal Animals or Scarecrows.',
      },
      {
        id: 10,
        artifactId: 1,
        namePt: 'Estudo Profundo.',
        nameEn: 'Deep Study',
        textPt: 'Livro identifica uma varinha.',
        textEn: 'Book identifies a wand.',
        summary:
          'Collecting a Book with Long Hand reveals all 5 Effect slots of one random unrevealed active Wand instead of 1 random slot.',
        note: 'Replaces the standard 1-slot Book reveal across active Wands 1–5 (never Personal Wand).',
      },
      {
        id: 11,
        artifactId: 1,
        namePt: 'Gema Extra.',
        nameEn: 'Extra Gem',
        textPt: 'Gema armazena uma mais.',
        textEn: 'Gem stores one more.',
        summary:
          'Collecting a Gem with Long Hand stores +2 Gems total instead of +1 (base Score remains +1 unless paired with Riches).',
        note: 'If stored Gems reach 5, the 5-Gem Artifact or Upgrade modal opens at the end of the turn as usual.',
      },
      {
        id: 12,
        artifactId: 1,
        namePt: 'Riquezas.',
        nameEn: 'Riches',
        textPt: 'Dá pontos duplos.',
        textEn: 'Gives double points.',
        summary:
          'Doubles the Score gained from every Item collected by Long Hand (10 points for a Chest, 2 points for any other Item).',
        note: 'Applies to both Items when Rooster Death (+8) collects an existing Item and a dropped Rooster Treasure.',
      },
      {
        id: 13,
        artifactId: 1,
        namePt: 'A Chave.',
        nameEn: 'The Key',
        textPt: 'Armazena uma chave.',
        textEn: 'Stores a key.',
        summary:
          'On any Long Hand activation, unlocks all purple Locks if closed and also stores +1 Key toward the Secret Door (capped at 5).',
        note: 'Unlike a normal floor Key pickup (which either opens Locks or stores +1 Key), The Key (+13) performs both. Collecting a floor Key while Locks are already open with +13 yields +2 stored Keys total (capped at 5).',
      },
      {
        id: 14,
        artifactId: 1,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Arms Strong Right Arm so the Wizard’s next melee strike kills any Animal (including an awake Ghost). Persists across Zone Exits until used.',
      },
      {
        id: 15,
        artifactId: 1,
        namePt: 'Trocar.',
        nameEn: 'Swap',
        textPt: 'Troca artefato, sem descartar.',
        textEn: 'Swaps artifact, without discarding.',
        summary:
          'Allows tapping another active Artifact in your tray to move it to the front without discarding Long Hand.',
        note: 'Consumes a turn and advances the Animal phase without discarding Long Hand. If Personal Wand moves to the front, its front-of-tray reveal runs immediately.',
      },
    ],
    quirks: [
      'Collecting the locked Treasure from behind purple Locks immediately unlocks all Locks in the Zone.',
      'The Key (+13) both unlocks Locks and grants +1 stored Key (capped at 5), unlike a normal floor Key pickup.',
      'Rooster Death (+8) used on a Rooster standing on an existing Item collects both the existing Item and the dropped Rooster Treasure in one Action.',
      'Drunkenness (+9) restores the Wizard to 5/5 Health and does not heal Animals or Scarecrows.',
    ],
    strategy: [
      'Collect the locked Treasure with Long Hand first and pick up the Zone Key second to bank Secret Door Keys consistently.',
      'The Key (+13), Extra Gem (+11), and Rooster Death (+8) accelerate Secret Room entries, 5-Gem upgrades, and Zone 4–5 Rooster kills.',
      'Take Swap (+15) when you want to hold Long Hand for a Chest, Gem, or Rooster without blocking other Artifacts behind it.',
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
      'Adds +1 Charge to one empty active Wand (0 to 1), or to a Savings Wand below 6 Charges. Also reveals Savings on every active Wand holding 1–5 Charges.',
    explanation: [
      'Recharge Lantern targets one of your five active Wands (never Personal Wand). Standard Wands must be at 0 Charges to be targeted, while Savings Wands can be targeted below 6 Charges.',
      'Activating Recharge Lantern also reveals the Savings Effect on every active Wand currently holding 1 to 5 Charges because those Wands highlight as rechargeable targets.',
      'Upgrades add +2 Charges (Savings), a bonus random empty-Wand recharge (Energy), full-Wand reveal for 1 Gem (Expensive Identify), Heal, Strong Arm, Open, and Instant turn skipping.',
    ],
    pseudocode: `target_wand = chosen active Wand (1..5)
did_action = false

if owning Expensive Identify (+18) and wizard.gems >= 1
   and target_wand.charges > 0
   and target_wand has any unrevealed slot:
  wizard.gems -= 1
  reveal all 5 slots on target_wand
  did_action = true

add = 2 if owning Savings (+16) else 1
is_savings = target_wand has Savings
if target_wand.charges == 0
   or (is_savings and target_wand.charges < 6):
  was_charged = target_wand.charges > 0
  cap = 6 if is_savings else add
  target_wand.charges = min(target_wand.charges + add, cap)
  if was_charged:
    reveal Savings on target_wand
  did_action = true

if not did_action:
  reject action

// Reveal Savings on all active Wands 1..5 with 1..5 Charges
for each active Wand w in 1..5:
  if 0 < w.charges < 6:
    reveal Savings on w (if present)

if owning Energy (+17):
  recharge 1 random 0-Charge active Wand
if owning Heal (+20): heal Wizard by 1 (cures Wizard Toxic)
if owning Strong Arm (+21): arm Strong Right Arm on Wizard
if owning Open (+22): unlock all purple Locks

discard Recharge Lantern
if owning Instant (+23):
  skip Animal phase and reinforcement counter
else:
  advance turn`,
    upgrades: [
      {
        id: 16,
        artifactId: 2,
        namePt: 'Poupança.',
        nameEn: 'Savings',
        textPt: 'Carrega duas vezes.',
        textEn: 'Charges twice.',
        summary:
          'Adds +2 Charges instead of +1, taking an empty non-Savings Wand from 0 to 2 Charges or adding +2 to a Savings Wand (capped at 6).',
        note: 'A non-Savings Wand at 1 Charge is still rejected as a target unless Expensive Identify (+18) is identifying it for 1 Gem. Empty it to 0 first to recharge it to 2. On a Savings Wand, 4 goes to 6 and 5 caps at 6.',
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
        note: 'Selects only from 0-Charge active Wands (1–5) and never selects already-charged Savings Wands.',
      },
      {
        id: 18,
        artifactId: 2,
        namePt: 'Identificar Caro.',
        nameEn: 'Expensive Identify',
        textPt: 'Gema: Identifica varinha carregada.',
        textEn: 'Gem: Identifies charged wand.',
        summary:
          'Allows targeting a charged unrevealed active Wand for 1 Gem to reveal all 5 of its slots, while still recharging 0-Charge Wands for free.',
        note: 'Targeting a 0-Charge Wand spends 0 Gems and does not identify it. Targeting a charged unrevealed Savings Wand below 6 Charges with a Gem both spends 1 Gem to reveal all 5 slots and adds +1 (or +2) Charges.',
      },
      {
        id: 19,
        artifactId: 2,
        namePt: 'Embaralhar.',
        nameEn: 'Shuffle',
        textPt: 'Sempre penúltimo.',
        textEn: 'Always second-to-last.',
        summary:
          'Places Recharge Lantern in the second-to-last slot of your active Artifact queue at the start of every Game.',
        note: 'Aligns directly ahead of Trash Rod (+79 Always last), allowing two consecutive Recharge Lantern uses in late Zones.',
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
          'Arms Strong Right Arm so the Wizard’s next melee strike kills any Animal (including an awake Ghost). Persists across Zone Exits until used.',
      },
      {
        id: 22,
        artifactId: 2,
        namePt: 'Abrir.',
        nameEn: 'Open',
        textPt: 'Abre as obstruções.',
        textEn: 'Opens obstructions.',
        summary:
          'Unlocks every purple Lock in the current Zone when Recharge Lantern is activated.',
      },
      {
        id: 23,
        artifactId: 2,
        namePt: 'Instante.',
        nameEn: 'Instant',
        textPt: 'Move de novo.',
        textEn: 'Move again.',
        summary:
          'Skips the Animal phase and reinforcement countdown after using Recharge Lantern, granting an immediate follow-up Action.',
        note: 'Like Instant (Effect 44) and Trash Rod +78, skips the Animal phase, Wizard Toxic tick, and reinforcement timer whenever at least one non-Scarecrow Animal can act on the board.',
      },
    ],
    quirks: [
      'Cannot target Personal Wand (the 6th Wand); only active Wands 1 through 5 are valid targets.',
      'Activating Recharge Lantern reveals the Savings slot on every active Wand currently holding 1 to 5 Charges.',
      'With Savings (+16), a non-Savings Wand can recharge from 0 to 2 Charges, but cannot be targeted at 1 Charge unless Expensive Identify (+18) identifies it.',
      'Instant (+23) lets you recharge a Wand while adjacent to Foes and cast it before they attack.',
    ],
    strategy: [
      'Instant (+23) and Savings (+16) allow casting a key Wand (such as Duplicate, Golden Earthquake, or Password) three times in one Zone without giving Foes a turn between recharging and casting.',
      'Pair Shuffle (+19 Always second-to-last) with Trash Rod (+79 Always last) for guaranteed back-to-back Recharge Lantern activations in Zones 4 and 5.',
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
      'Swaps the Wizard’s position with any Animal or Scarecrow in the Zone, moving any floor Item on the target’s tile back to the Wizard’s previous tile.',
    explanation: [
      'Permutation Sphere swaps the Wizard with any living Animal or Scarecrow anywhere on the 5×5 board, ignoring Walls and purple Locks. It works even when the Wizard is rooted, and swapping clears Root.',
      'Two tile interactions apply on swap. If the target stands on a floor Item and the Wizard’s old tile has no Item, that Item relocates to the Wizard’s old tile rather than being collected. Floor Thorns on either tile also trigger on whoever lands there.',
      'If swapping places the Wizard within walkable reach of the Zone’s locked Treasure, all purple Locks in the Zone unlock automatically.',
    ],
    pseudocode: `target = chosen board tile with non-Wizard actor
old_wizard_position = wizard.position
swap Wizard and target actor (move actor to back of actor list)
if floor Item on target and no Item on old_wizard_position:
  relocate that Item to old_wizard_position

apply floor Thorns at target to Wizard (if any)
apply floor Thorns at old_wizard_position to swapped actor (if any)

if owning Heal (+24): heal Wizard by 1 (cures Wizard Toxic)
if owning Toxic (+26) and swapped actor survived Thorns:
  poison swapped actor (ticks every 5 turns)
if owning The Mirror (+27):
  kill 1 random other on-board Foe of swapped actor's species
if owning Energy (+28):
  recharge 1 random 0-Charge active Wand
if owning The Pillar (+29):
  for each isolated inner Wall bordering target (new Wizard tile):
    spawn extra Treasure behind that Wall (if free and < 10-cap)
if owning Strong Arm (+30): arm Strong Right Arm on Wizard

if owning Expensive Cover (+31) and wizard.gems >= 1:
  wizard.gems -= 1
  keep Permutation Sphere active (do not discard)
else:
  discard Permutation Sphere
unlock Locks if locked Treasure is now reachable; advance turn`,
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
          'Allows tapping another active Artifact in your tray to move it to the front without discarding Permutation Sphere.',
        note: 'Consumes a turn without discarding Permutation Sphere. Triggers Personal Wand’s reveal if Personal Wand moves to the front.',
      },
      {
        id: 26,
        artifactId: 3,
        namePt: 'O Tóxico.',
        nameEn: 'Toxic',
        textPt: 'Bate os cada cinco ações.',
        textEn: 'Hits them every five actions.',
        summary:
          'Poisons the swapped Animal or Scarecrow (if it survived landing on Thorns) so it takes 1 damage and skips its turn every 5th turn.',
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
          'Kills one random other living Foe of the same species anywhere in the Zone.',
        note: 'Targets Foes only (never kills Friends or Scarecrows). However, swapping with a Friendly Animal can still kill a hostile twin of that species.',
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
        note: 'Considers only 0-Charge active Wands (1–5) and never selects already-charged Savings Wands.',
      },
      {
        id: 29,
        artifactId: 3,
        namePt: 'O Pilar.',
        nameEn: 'The Pillar',
        textPt: 'Faz tesouro atrás da parede isolada.',
        textEn: 'Makes treasure behind an isolated wall.',
        summary:
          'Spawns an extra Treasure behind every isolated inner Wall segment bordering the target Animal’s tile (the Wizard’s new tile).',
        note: 'Checks only the target tile, never the Wizard’s previous tile. Can spawn multiple Treasures if that tile borders two isolated Walls, respecting the 10-extra-Treasure cap.',
      },
      {
        id: 30,
        artifactId: 3,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Arms Strong Right Arm so the Wizard’s next melee strike kills any Animal (including an awake Ghost). Persists across Zone Exits until used.',
      },
      {
        id: 31,
        artifactId: 3,
        namePt: 'Cobrir Caro.',
        nameEn: 'Expensive Cover',
        textPt: 'Gema: Ativa sem descartar.',
        textEn: 'Gem: Activates without discarding.',
        summary:
          'When holding at least 1 Gem, automatically spends 1 Gem to keep Permutation Sphere at the front of your tray instead of discarding it.',
        note: 'Repeats as long as you have Gems, re-triggering all owned Permutation Sphere upgrades (Heal, The Mirror, Energy, The Pillar, Strong Arm) on each use.',
      },
    ],
    quirks: [
      'If the target Animal stands on a floor Item and the Wizard’s starting tile has no Item, the Item moves to the Wizard’s old tile instead of being collected.',
      'Floor Thorns trigger in both directions: if either tile holds Thorns (for example, beneath a teleported Animal), whoever lands on that tile takes 1 damage and clears them. If lethal Thorns (or The Mirror +27) kills an Animal with Ghost on Death, the replacement Ghost skips its spawn turn.',
      'Works on Friends and Scarecrows. Swapping with a Scarecrow moves the Scarecrow into nearby Foes while moving the Wizard to safety.',
      'Expensive Cover (+31) spends 1 Gem automatically whenever you hold one. To discard Permutation Sphere and reach the next Artifact, use it at 0 Gems or use Swap (+25).',
    ],
    strategy: [
      'Combine Expensive Cover (+31) with The Mirror (+27), Heal (+24), Energy (+28), or The Pillar (+29) to convert Gems into repeated kills, healing, recharges, and extra Treasures.',
      'Swap with an Animal near the Exit Door to cross a crowded Zone 5 and exit immediately.',
    ],
    traceIds: [
      'art3_sphere_base',
      'd_art3_base_thorns_on_anim',
      'd_art3_base_item_on_anim',
      'd_art3_upg24_26_28_30_bundle',
      'd_art3_upg27_mirror',
      'd_art3_upg29_pillar_two_walls',
      'd_art3_upg31_cover_gem',
      'w2_art_15_sphere_swap_locked_room_golden_thorns_ghost_death',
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
      'Converts any hostile Frog anywhere in the Zone into a permanent Friend that attacks Foes. Upgrades unlock Ghosts, Lizards, and Roosters as targets.',
    explanation: [
      'Frog Statue converts a hostile 3-Health Frog anywhere on the board (ignoring Walls and distance) into a Friend. Friendly Animals act during the friendly phase after Foes move and pursue hostile Animals.',
      'Frog Statue accepts only hostile targets of an unlocked species, rejecting already-friendly Animals, Shrimps, and Scarecrows. If the target was asleep, it becomes a Friend without waking.',
      'Upgrades unlock Ghosts (+33), Lizards (+34), and Roosters for 1 Gem (+35). Other upgrades kill a hostile twin (The Mirror), clone the new Friend (Duplicate), or send it to the next Zone (Time Warp).',
    ],
    pseudocode: `target = chosen tile with hostile Animal (not Friend/Scarecrow)
allowed = (target is Frog)
       or (target is Ghost and owning Ghost Option +33)
       or (target is Lizard and owning Lizard Option +34)
       or (target is Rooster and owning +35 and wizard.gems >= 1)
if not allowed:
  reject action

if target is Rooster: wizard.gems -= 1
target.friendly = true // keeps asleep status unchanged

if owning Strong Arm (+32): arm Strong Right Arm on Wizard
if owning Duplicate (+37):
  shuffle cardinal directions
  spawn friendly copy on first open actor-free neighbor (skips turn)
  if floor Item on target and extra_treasures_spawned < 10:
    clone Item onto first open item-free neighbor
if owning Energy (+39):
  recharge 1 random 0-Charge active Wand
if owning The Mirror (+36):
  kill 1 random other on-board Foe of the same species
if owning Time Warp (+38):
  warp original charmed Friend (and Item on target) to next Zone
  // leaves any Duplicate (+37) copy on the current board

discard Frog Statue
collect any floor Item on Wizard's tile (Book reveal deferred)
advance turn`,
    upgrades: [
      {
        id: 32,
        artifactId: 4,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Arms Strong Right Arm so the Wizard’s next melee strike kills any Animal (including an awake Ghost). Persists across Zone Exits until used.',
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
        note: 'Friendly Ghosts kill awake hostile Ghosts directly on melee contact without pushing them away.',
      },
      {
        id: 34,
        artifactId: 4,
        namePt: 'Opção de Lagarto.',
        nameEn: 'Lizard Option',
        textPt: 'Pode escolhe um Lagarto.',
        textEn: 'Can choose a Lizard.',
        summary:
          'Unlocks hostile Lizards as free targets for Frog Statue, allowing activation in Zone 1 before Frogs spawn.',
      },
      {
        id: 35,
        artifactId: 4,
        namePt: 'Galo Caro.',
        nameEn: 'Expensive Rooster',
        textPt: 'Gema: Pode escolher um Galo.',
        textEn: 'Gem: Can choose a Rooster.',
        summary:
          'Allows targeting a hostile 4-Health Rooster by spending 1 Gem.',
        note: 'Requires at least 1 Gem to target a Rooster. Frogs, Ghosts, and Lizards remain free.',
      },
      {
        id: 36,
        artifactId: 4,
        namePt: 'O Espelho.',
        nameEn: 'The Mirror',
        textPt: 'Mata um inimigo com o mesmo tipo.',
        textEn: 'Kills an enemy of the same type.',
        summary:
          'Kills one random other living Foe of the same species anywhere in the Zone.',
        note: 'In a Zone with two Frogs or two Roosters, charming one and mirroring the other neutralizes both Foes in one Action.',
      },
      {
        id: 37,
        artifactId: 4,
        namePt: 'Duplicar.',
        nameEn: 'Duplicate',
        textPt: 'Copia as coisas.',
        textEn: 'Copies things.',
        summary:
          'Spawns a friendly copy of the newly charmed Animal on an open, actor-free orthogonal neighbor, and clones any floor Item on the target tile onto an open, item-free neighbor.',
        note: 'The animal copy skips its first turn (and resolves landing Thorns). If an Item clones onto the Wizard’s tile, unified end-of-artifact pickup collects it after Energy (+39) and defers any Book reveal until after actor order shuffles.',
      },
      {
        id: 38,
        artifactId: 4,
        namePt: 'Urdidura do Tempo.',
        nameEn: 'Time Warp',
        textPt: 'Move coisas para próxima zona.',
        textEn: 'Moves things to the next zone.',
        summary:
          'Sends the newly charmed Friend (and any floor Item on its tile) to the next Zone, or to Zone 1 of the next Game if used in Zone 5.',
        note: 'When combined with Duplicate (+37), Duplicate runs first and Time Warp moves only the original Friend, leaving the duplicate in the current Zone and sending the original to the next Zone.',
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
      'Frogs never spawn naturally in Zone 1. Without Lizard Option (+34) or Ghost Option (+33), Frog Statue cannot activate in Zone 1 unless a Frog arrives via Time Warp or Polymorph.',
      'Charming a sleeping Animal leaves it asleep. Sleeping Friends wake on their faction turn when open-adjacent to an awake non-Ghost Foe, or when struck in melee.',
      'With Duplicate (+37) and Time Warp (+38), Duplicate creates a copy beside the target first (and clones any floor Item on the tile), then Time Warp sends only the original Friend and original Item to the next Zone while the copy fights in the current Zone.',
      'If Duplicate (+37) clones a Book onto the Wizard’s tile while Energy (+39) is also owned, Energy recharges a random empty Wand first, then unified end-of-artifact pickup collects the Book and defers its reveal until right after actor order shuffles.',
      'A charmed Rooster still drops its Rooster Treasure when it dies.',
    ],
    strategy: [
      'The Mirror (+36) and Duplicate (+37) resolve two-Frog or two-Rooster waves in a single turn.',
      'Take Lizard Option (+34) or Ghost Option (+33) if you want to deploy Frog Statue in Zone 1 instead of holding it until Zone 2 or 3.',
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
      'w2_art_14_frogstatue_35_37_39_clone_book_onto_wiz_order',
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
      'Places a stationary 5-Health friendly Scarecrow decoy on any completely empty tile (no actor, Item, or Thorns). Hostile Animals prioritize attacking it and fire Streak Wands at it.',
    explanation: [
      'Scarecrow spawns a stationary 5-Health friendly decoy on any board tile that has no actor, no floor Item, and no floor Thorns (even without Treasure +46). If a Foe stands adjacent to both the Wizard and a Scarecrow, it attacks the Scarecrow first.',
      'The Scarecrow never moves, wakes open-adjacent sleeping Foes just like the Wizard, and absorbs hostile Streak Animal Wands fired along its row or column.',
      'Indiscriminate Wand Effects (Attack, Fire, Debris, Explosion, Finish Off, Goliath, The Earthquake, Sleep, Toxic, Polymorph, Duplicate, Odd and Even, Exact Target, Blood) affect the Scarecrow. Base Mushrooms (without Heal +54) ignores it.',
    ],
    pseudocode: `target = chosen empty tile (no actor, no Item, no Thorns)
spawn friendly Scarecrow (5 Health) on target
if owning Treasure (+46):
  spawn 1 extra Treasure on target (if below 10-cap)
discard Scarecrow Artifact and advance turn

// Each friendly faction turn:
if owning any of Attacks Shrimp/Lizard/Frog/Rooster (+40..+43):
  shuffle cardinal directions once
  for each owned upgrade in order (+40 Shrimp, +41 Lizard, +42 Frog, +43 Rooster):
    for each open adjacent tile (in shuffled order):
      if Foe of that species stands there:
        deal 1 deferred damage to Foe (does not wake sleeping Foe)

// On Scarecrow death:
if owning Explosion (+45):
  clear Thorns and deal 1 damage to every living actor
  in the 3x3 area around Scarecrow (includes Wizard & Friends;
  newly fatal blast deaths append to the back of the FIFO death queue)

// On normal Zone exit (including Zone 5 -> Game k+1, not Secret):
if owning Time Warp (+44):
  carry living Scarecrow into next Zone via warped_actors`,
    upgrades: [
      {
        id: 40,
        artifactId: 5,
        namePt: 'Ataca Camarão.',
        nameEn: 'Attacks Shrimp',
        textPt: 'O Espantalho ataca automaticamente.',
        textEn: 'The Scarecrow attacks automatically.',
        summary:
          'Each turn, the Scarecrow deals 1 damage to every open-adjacent hostile Shrimp.',
        note: 'Can strike multiple adjacent Shrimps and other upgraded species on the same turn.',
      },
      {
        id: 41,
        artifactId: 5,
        namePt: 'Ataca Lagarto.',
        nameEn: 'Attacks Lizard',
        textPt: 'O Espantalho ataca automaticamente.',
        textEn: 'The Scarecrow attacks automatically.',
        summary:
          'Each turn, the Scarecrow deals 1 damage to every open-adjacent hostile Lizard.',
        note: 'Stacks independently with all other Scarecrow attack upgrades (+40, +42, +43), hitting every matching adjacent Foe each turn.',
      },
      {
        id: 42,
        artifactId: 5,
        namePt: 'Ataca Sapo.',
        nameEn: 'Attacks Frog',
        textPt: 'O Espantalho ataca automaticamente.',
        textEn: 'The Scarecrow attacks automatically.',
        summary:
          'Each turn, the Scarecrow deals 1 damage to every open-adjacent hostile Frog.',
      },
      {
        id: 43,
        artifactId: 5,
        namePt: 'Ataca Galo.',
        nameEn: 'Attacks Rooster',
        textPt: 'O Espantalho ataca automaticamente.',
        textEn: 'The Scarecrow attacks automatically.',
        summary:
          'Each turn, the Scarecrow deals 1 damage to every open-adjacent hostile Rooster.',
      },
      {
        id: 44,
        artifactId: 5,
        namePt: 'Urdidura do Tempo.',
        nameEn: 'Time Warp',
        textPt: 'Persegue para próxima zona.',
        textEn: 'Follows to the next zone.',
        summary:
          'Carries a living Scarecrow through normal Zone Exits and Zone 5 Victory into Zone 1 of the next Game. It stays behind when entering a Secret Room.',
        note: 'Preserves its remaining Health across Zones and across Games for as long as it survives.',
      },
      {
        id: 45,
        artifactId: 5,
        namePt: 'Explosão.',
        nameEn: 'Explosion',
        textPt: 'Bate próximos quando morre.',
        textEn: 'Hits nearby when it dies.',
        summary:
          'When the Scarecrow dies, clears all floor Thorns and deals 1 damage to every living actor in the 3×3 area around it, ignoring Walls (including the Wizard, Friends, and diagonals).',
        note: 'Newly fatal blast deaths resolve in a breadth-first queue after pre-existing deaths and never inherit Wand Golden. Stay at least 2 tiles away from a 1-Health Scarecrow when owning Explosion (+45) to avoid self-damage.',
      },
      {
        id: 46,
        artifactId: 5,
        namePt: 'Tesouro.',
        nameEn: 'Treasure',
        textPt: 'Faz tesouro.',
        textEn: 'Makes treasure.',
        summary:
          'Spawns 1 extra Treasure underneath the Scarecrow at the moment of placement (if the tile has no Item and the Zone is below the 10-cap).',
        note: 'Triggers only upon placing the Scarecrow, never on Scarecrow kills or death.',
      },
      {
        id: 47,
        artifactId: 5,
        namePt: 'Retaliação.',
        nameEn: 'Retaliation',
        textPt: 'Bate inimigos que usam varinhas.',
        textEn: 'Hits enemies that use wands.',
        summary:
          'Deals 1 deferred damage back to the caster whenever a hostile Animal’s Streak Wand Beam hits a living Scarecrow.',
        note: 'Triggers only when a Streak Wand Beam strikes a living Scarecrow on the board. Does not trigger on melee hits or on Beams hitting only the Wizard.',
      },
    ],
    quirks: [
      'There is no Attacks Ghost upgrade for Scarecrow. Only Shrimp (+40), Lizard (+41), Frog (+42), and Rooster (+43) exist, checked in upgrade-ID order (+40 through +43) using deferred death cleanup without waking sleeping Foes.',
      'Foes strictly prioritize meleeing an adjacent Scarecrow over meleeing an adjacent Wizard.',
      'Without Heal (+54), Mushrooms excludes Scarecrow completely (cannot target, bridge through, or damage it). With Heal (+54), Mushrooms bridges through and heals Scarecrow (+1 Health, curing Toxic) without counting it in the Animal hit count, and Mushrooms Sleep (+51) puts the Scarecrow to sleep if its pre-heal Health exceeded 1.',
      'Time Warp (+44) carries a living Scarecrow across Zone 5 Victory into Zone 1 of the next Streak Game.',
      'Explosion (+45) hits the full 3×3 square, including the Wizard and Friendly Animals, queueing blast deaths breadth-first after pre-existing deaths.',
    ],
    strategy: [
      'Place Scarecrow in a central choke point or beside Frogs and Roosters to divert Foes while you collect the Key, locked Treasure, and Exit.',
      'Pair Time Warp (+44) with two Attacks upgrades (+41, +42, or +43) to carry an automated melee ally across an entire Game.',
      'Scarecrow counts as a non-Wizard actor for Odd and Even and Short Beam, and is untouched by Foe-only Effects like Password, The Mirror, Additional, and Expensive Kill.',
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
      'w2_stk_19_pass0_wandattack_kills_scarecrow45_47',
      'w2_stk_25_scarecrow_40_43_immediate_kill_ghost_death_friend_bump',
      'w2_beam_35_instant_scarecrow42_adj_just_slept_frog',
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
      'Flood-fills from a chosen Animal across orthogonally adjacent Animals and deals 1 damage to every Animal in the connected group.',
    explanation: [
      'Mushrooms selects an Animal and traces outward across orthogonally adjacent Animals through open edges, dealing 1 damage to every Animal in the connected cluster in one Action. By default, it damages both Foes and Friends.',
      'Without Heal (+54), the Wizard and Scarecrows are excluded from Mushrooms: you cannot target them, clusters cannot bridge through them, and they take no damage.',
      'With Heal (+54), both the Wizard and Scarecrows become traversable bridges that heal +1 Health (and count toward Expensive Connect +49’s two-neighbor check) without incrementing the Animal hit count.',
      'Other upgrades bridge through Walls (Conductivity), target an empty gap for 1 Gem (Expensive Connect), apply Toxic or Sleep, recharge a Wand, and spawn extra Treasures via Treasure of One (+55) or Treasure of Five (+53).',
    ],
    pseudocode: `target = chosen board tile (Scarecrows excluded without +54)
if no Animal on target:
  // Expensive Connect (+49): >= 1 Gem, empty tile (no Wizard
  // or Scarecrow), >= 2 adjacent Animals (or bridged +54)
  if not (owning +49 and wizard.gems >= 1
          and tile is empty and adjacent_targets >= 2):
    reject action

flood-fill connected Animals from target
  (cross Walls/Locks iff owning Conductivity +48)
  if owning Heal (+54):
    also traverse Wizard and Scarecrow (+1 HP, cures Toxic;
    not counted in hit_count)
  count every reached Animal (Foes and Friends) in hit_count

if target had no Animal: wizard.gems -= 1
if flood-fill reached Wizard: heal Wizard by 1 (cures Toxic)
for each bridged Scarecrow (with +54):
  health_before = Scarecrow.health
  heal Scarecrow by 1 (cures Toxic)
  if owning Sleep (+51) and health_before > 1:
    put Scarecrow to sleep

if owning Treasure of Five (+53) and hit_count >= 5:
  if extra_treasures_spawned < 10:
    spawn 5 Treasures on 5 random hit Animal tiles before dmg
    // can overshoot 10-cap up to 14

for each Animal in connected cluster:
  health_before = Animal.health
  if owning Heal (+54) and Animal is Friend:
    if Friend.health < Friend.max_health:
      heal Friend by 1 (cures Toxic; skips Toxic +50)
    else:
      if owning Toxic (+50): poison full-Health Friend
    if owning Sleep (+51) and health_before > 1:
      put Friend to sleep
  else:
    deal 1 damage to Animal
    if Animal survived:
      if owning Toxic (+50): poison Animal (every 5 turns)
      if owning Sleep (+51) and health_before > 1:
        put Animal to sleep

if owning Energy (+52): recharge 1 random 0-Charge active Wand
if owning Treasure of One (+55) and hit_count == 1:
  spawn 2 Treasures on nearest free tiles (not Wizard tile)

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
          'Allows the Mushrooms flood-fill to cross interior Walls and purple Locks.',
        note: 'Also lets Expensive Connect (+49) count Animals standing across Walls or Locks from the chosen empty gap tile.',
      },
      {
        id: 49,
        artifactId: 6,
        namePt: 'Conectar Caro.',
        nameEn: 'Expensive Connect',
        textPt: 'Gema: opção entre inimigos.',
        textEn: 'Gem: option between enemies.',
        summary:
          'Allows targeting an empty tile with at least 2 adjacent Animals (neither the Wizard nor a Scarecrow on that tile) for 1 Gem to connect and hit their clusters.',
        note: 'Respects Walls and Locks unless paired with Conductivity (+48). Spends 0 Gems when targeting an Animal directly.',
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
        note: 'With Heal (+54), injured Friends heal +1 (curing Toxic and skipping +50), whereas full-Health Friends still receive Toxic (+50) and Sleep (+51). Artifact Toxic does not trigger Wand Golden.',
      },
      {
        id: 51,
        artifactId: 6,
        namePt: 'Dormir.',
        nameEn: 'Sleep',
        textPt: 'Impede os animais.',
        textEn: 'Immobilizes animals.',
        summary:
          'Puts every connected Animal (and bridged Scarecrow with Heal +54) whose Health before Mushrooms was greater than 1 to sleep immediately.',
        note: 'Checks pre-heal Health > 1 uniformly on both Animals and Scarecrows: a 2/4 wounded Friend or 2/5 Scarecrow healed by +54 still falls asleep, whereas a 1/3 Friend or 1/5 Scarecrow heals and stays awake. Combined with Toxic (+50), immobilizes Foes while Toxic ticks every 5 turns.',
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
          'When the connected cluster contains 5 or more Animals, spawns 5 extra Treasures on 5 randomly chosen Animal tiles in the cluster.',
        note: 'Runs before Mushrooms damage. Even at 9/10 extra Treasures with a 1-Health Rooster in the cluster, all 5 Treasures spawn first (reaching 14) before the Rooster dies.',
      },
      {
        id: 54,
        artifactId: 6,
        namePt: 'Curar.',
        nameEn: 'Heal',
        textPt: 'Cura amigos.',
        textEn: 'Heals friends.',
        summary:
          'Heals connected Friends by 1 Health instead of damaging them, and bridges through the Wizard and Scarecrows to heal them by 1 Health without adding to the Animal hit count.',
        note: 'Because Friends increment the hit count while the Wizard does not, targeting one Friend adjacent to the Wizard heals both and still triggers Treasure of One (+55) for 2 extra Treasures.',
      },
      {
        id: 55,
        artifactId: 6,
        namePt: 'Tesouro de Um.',
        nameEn: 'Treasure of One',
        textPt: 'Um animal: faz dois tesouros.',
        textEn: 'One animal: makes two treasures.',
        summary:
          'When the connected cluster contains exactly 1 Animal, spawns 2 extra Treasures on the target tile and the nearest item-free tile (excluding the Wizard tile).',
        note: 'Updated in Cinco Paus v1.10 to spawn two Treasures (up from one in earlier versions), respecting the 10-extra-Treasure cap.',
      },
    ],
    quirks: [
      'Without Heal (+54), Scarecrow is excluded from Mushrooms. With Heal (+54), both the Wizard and Scarecrow act as traversable bridges and heal +1 Health (curing Toxic) without incrementing the Animal hit count, whereas connected Friendly Animals are counted.',
      'Sleep (+51) checks Health before Mushrooms > 1 uniformly across Animals and bridged Scarecrows: even when Heal (+54) heals an injured Friend or Scarecrow, it falls asleep if it started with 2 or more Health and stays awake if it started at 1 Health.',
      'Treasure of Five (+53) checks below 10 once and then spawns all 5 Treasures. It is the only mechanic in Cinco Paus that can exceed 10 extra Treasures in a Zone (up to 14).',
      'Treasure of One (+55) never spawns a Treasure under the Wizard’s feet; it selects the target tile and the nearest free non-Wizard tile.',
    ],
    strategy: [
      'Treasure of One (+55) reliably yields 2 extra Treasures per Game by targeting any isolated Animal.',
      'Combine Heal (+54) and Treasure of One (+55) beside a single Foe or Friend to heal the Wizard by 1 Health and spawn 2 extra Treasures in one Action.',
      'Conductivity (+48), Sleep (+51), and Toxic (+50) immobilize and kill dense Zone 4 and Zone 5 groups at once.',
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
      'w2_art_09_mushrooms_54_poisoned_scarecrow_and_2of3_friend',
      'ctrl_02_mushrooms_50_51_54_wounded_friends_scarecrow',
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
      'Passively reflects each adjacent awake Foe’s melee strike damage (1, or 2 for First Strike Hits for Two) and cancels their turns when at least 2 awake Foes stand open-adjacent to the Wizard while Escape Cloak sits at the front of your queue.',
    explanation: [
      'Escape Cloak activates passively only when it sits in the front slot of your active Artifact tray. You cannot manually trigger its reflection, though Swap (+58) lets you swap another Artifact ahead of it.',
      'After Pass 0 Streak Wands (so Wand Discards Artifact can discard it first), if at least two awake, non-entering, non-skipped Foes stand open-adjacent to the Wizard, Escape Cloak runs before Eat Corpses, reflects each Foe’s melee strike damage (including 2 damage from First Strike Hits for Two), cancels their turns, and blocks melee damage.',
      'Escape Cloak cannot trigger while behind another Artifact. If Wand Protect (Effect 45) is already active on that turn, Wand Protect takes priority and Escape Cloak is not consumed.',
    ],
    pseudocode: `// Checked passively after Pass 0 Streak Wands
// when Escape Cloak sits at front of active queue:
if Wand Protect (Effect 45) is already active:
  do not trigger Escape Cloak (Wand Protect takes priority)

adj = count of awake, non-entering, non-skipped Foes
      open-adjacent to Wizard (runs BEFORE Eat Corpses!)
if adj >= 2
   or (owning Amulet +56 and wizard.health == 1 and adj >= 1):
  for each adjacent awake Foe (in actor turn order):
    deal Foe's melee strike damage back (1, or 2 w/ Trait 15)
    (deferred death; drop Golden Treasure if lethal and owning +61)
    if Foe survived and has Teleport After Attack (Trait 16):
      teleport Foe to random free tile
    cancel that Foe's turn (marks acted)
  if owning Energy (+57): recharge 1 random 0-Charge active Wand
  if owning The Exit (+59):
    move Exit Door to nearest outer edge (tie: W > E > N > S)
  if owning Heal (+62): heal Wizard by 1 (cures Wizard Toxic)
  if owning Strong Arm (+63): arm Strong Right Arm on Wizard
  if owning Expensive Cover (+60) and wizard.gems >= 1:
    wizard.gems -= 1 // stay active without discarding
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
          'Also triggers Escape Cloak whenever the Wizard has 1 Health and at least one awake Foe stands open-adjacent.',
        note: 'Blocks lethal single-Foe melee hits at 1 Health. At 2 or more Health, still requires at least 2 adjacent awake Foes.',
      },
      {
        id: 57,
        artifactId: 7,
        namePt: 'A Energia.',
        nameEn: 'Energy',
        textPt: 'Recarrega uma varinha aleatória.',
        textEn: 'Recharges a random wand.',
        summary:
          'Recharges one random empty (0-Charge) active Wand by +1 Charge when Escape Cloak triggers.',
      },
      {
        id: 58,
        artifactId: 7,
        namePt: 'Trocar.',
        nameEn: 'Swap',
        textPt: 'Troca artefato, sem descartar.',
        textEn: 'Swaps artifact, without discarding.',
        summary:
          'Allows tapping another Artifact in your tray to move it to the front without discarding Escape Cloak.',
        note: 'Prevents Escape Cloak from blocking access to Artifacts behind it while waiting for two Foes to stand adjacent.',
      },
      {
        id: 59,
        artifactId: 7,
        namePt: 'A Saída.',
        nameEn: 'The Exit',
        textPt: 'Mova a porta para o Bruxo.',
        textEn: 'Moves the door to the Wizard.',
        summary:
          'Relocates the Zone’s Exit Door to the outer border edge closest to the Wizard when Escape Cloak triggers (works from both border and interior tiles).',
        note: 'Tie-breaks equidistant outer edges deterministically in West > East > North > South order. From the center tile, it always picks West.',
      },
      {
        id: 60,
        artifactId: 7,
        namePt: 'Cobrir Caro.',
        nameEn: 'Expensive Cover',
        textPt: 'Gema: Ativa sem descartar.',
        textEn: 'Gem: Activates without discarding.',
        summary:
          'When holding at least 1 Gem on trigger, automatically spends 1 Gem to keep Escape Cloak active instead of discarding it.',
        note: 'With Amulet (+56) or Heal (+62) and stored Gems, repeatedly blocks adjacent melee attacks.',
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
          'Restores 1 Health to the Wizard (up to maximum 5 Health) and cures Wizard Toxic when Escape Cloak triggers.',
      },
      {
        id: 63,
        artifactId: 7,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Arms Strong Right Arm so the Wizard’s next melee strike kills any Animal (including an awake Ghost) when Escape Cloak triggers.',
      },
    ],
    quirks: [
      'Activates only while in the front slot of your active Artifact queue; it does nothing behind another Artifact.',
      'Wand Protect (Effect 45) takes priority over Escape Cloak, preserving Escape Cloak when both apply.',
      'Runs strictly before Eat Corpses (Trait 12): an injured Eat Corpses Foe standing on blood adjacent to the Wizard counts toward the 2-Foe trigger and takes reflected damage instead of eating blood.',
      'Reflects each Foe’s full melee damage (2 damage against First Strike Hits for Two, spending its double-strike) and triggers Teleports After Attacking (Trait 16) on any surviving reflected Foe.',
      'Does not trigger against sleeping Foes, Friends, or ranged Streak Animal Wands. Always requires an open edge, even against wall-phasing Foes, because melee requires an open edge.',
      'Reflects every open-adjacent awake Foe even if that Foe is also adjacent to a Scarecrow.',
      'The Exit (+59) works from interior tiles, choosing the closest outer edge with West > East > North > South tie-breaking while never overwriting the Entrance Door.',
    ],
    strategy: [
      'Take Swap (+58) early if you rely on proactive Artifacts behind Escape Cloak, so you do not have to bait two Foes to clear the front slot.',
      'With Golden (+61), Heal (+62), and Expensive Cover (+60), stepping between two 1-Health Foes converts 1 Gem into two kills, +1 Health, and two extra Treasures.',
    ],
    traceIds: [
      'art7_cloak_base_passive',
      'art7_cloak_upg_56_59_60_61',
      'd_art7_upg56_hp2_no_trigger',
      'd_art7_upg56_57_62_63_hp1',
      'd_art7_upg58_trocar',
      'd_art7_upg59_interior',
      'd_art7_upg60_61_gem2',
      'w2_modal_07_trashrod_restores_cloak_vs_firststrike_ghostdeath',
      'w2_stk_23_eatcorpses_vs_escape_cloak_2foe_threshold',
      'w2_stk_24_tp_after_attack_cloak_and_ghost_shuffle_order',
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
      'Provides a 6th Wand with 5 independently sampled Effects and 2 starting Charges (up to 6 with Savings upgrades). It never recharges on Zone Exits and is discarded when empty.',
    explanation: [
      'Personal Wand acts as a 6th Wand whenever it sits in the front slot of your active Artifact queue. At the start of each Game, its 5 Effect slots obey single-Wand HardBan and SoftBan rules, but ignore the cross-Wand copy caps of active Wands 1–5.',
      'It starts each Game with 2 Charges (plus 1 per Savings upgrade, up to 6) and 0 revealed slots. Upon entering the front slot, it reveals 1 random slot plus 1 more per Identify upgrade owned (up to all 5).',
      'Personal Wand is the only Artifact an upgrade modal can reactivate. Picking a Savings upgrade (+68–+71) while discarded adds +1 Charge and returns it to the front. Picking Identify (+64–+67) reveals 1 hidden slot immediately only when it sits at the front.',
      'Unlike active Wands 1–5, Personal Wand never recharges on Zone Exits or Secret Zone entries and cannot be targeted by Recharge Lantern, Identify, Forget, Haruspex, or Books. It stays active until its final Charge is spent or Trash Rod restores it.',
    ],
    pseudocode: `// At start of each Game:
generate 5 Effect slots independently
  (no cross-Wand copy caps; all 5 unrevealed)
personal_wand.charges = 2 + count(Savings upgrades 68..=71)

// When Personal Wand reaches front of active Artifact queue:
target_rev = min(5, 1 + count(Identify upgrades 64..=67))
if revealed_count < target_rev:
  reveal random hidden slots until revealed_count == target_rev

// On Directional Cast:
cast Personal Wand using standard Wand pipeline (-1 Charge)
if personal_wand.charges == 0:
  discard Personal Wand from active Artifact queue

// Never recharges on Zone Exit or Secret Zone entry.
// Restored to full max Charges on next Game or via Trash Rod.`,
    upgrades: [
      {
        id: 64,
        artifactId: 8,
        namePt: 'Identificar.',
        nameEn: 'Identify',
        textPt: 'Revela um efeito.',
        textEn: 'Reveals an effect.',
        summary:
          'Reveals 1 additional slot on Personal Wand when it enters the front of your tray, and immediately reveals 1 slot when chosen while at the front.',
        note: 'Stacks with the other three Identify upgrades (+65, +66, +67) plus the 1 base front-of-tray reveal, up to all 5 slots revealed immediately.',
      },
      {
        id: 65,
        artifactId: 8,
        namePt: 'Identificar.',
        nameEn: 'Identify',
        textPt: 'Revela um efeito.',
        textEn: 'Reveals an effect.',
        summary:
          'Reveals 1 additional slot on Personal Wand when it enters the front of your tray, and immediately reveals 1 slot when chosen while at the front.',
      },
      {
        id: 66,
        artifactId: 8,
        namePt: 'Identificar.',
        nameEn: 'Identify',
        textPt: 'Revela um efeito.',
        textEn: 'Reveals an effect.',
        summary:
          'Reveals 1 additional slot on Personal Wand when it enters the front of your tray, and immediately reveals 1 slot when chosen while at the front.',
      },
      {
        id: 67,
        artifactId: 8,
        namePt: 'Identificar.',
        nameEn: 'Identify',
        textPt: 'Revela um efeito.',
        textEn: 'Reveals an effect.',
        summary:
          'Reveals 1 additional slot on Personal Wand when it enters the front of your tray, and immediately reveals 1 slot when chosen while at the front.',
      },
      {
        id: 68,
        artifactId: 8,
        namePt: 'Poupança.',
        nameEn: 'Savings',
        textPt: 'Carrega mais um.',
        textEn: 'Charges one more.',
        summary:
          'Permanently increases Personal Wand’s starting and restored Charges by +1, and immediately adds +1 Charge when chosen (reactivating it at the front if discarded).',
        note: 'Stacks with the other three Savings upgrades (+69, +70, +71) for up to 6 Charges per Game and 6 full Charges whenever recycled by Trash Rod.',
      },
      {
        id: 69,
        artifactId: 8,
        namePt: 'Poupança.',
        nameEn: 'Savings',
        textPt: 'Carrega mais um.',
        textEn: 'Charges one more.',
        summary:
          'Permanently increases Personal Wand’s starting and restored Charges by +1, and immediately adds +1 Charge when chosen (reactivating it at the front if discarded).',
      },
      {
        id: 70,
        artifactId: 8,
        namePt: 'Poupança.',
        nameEn: 'Savings',
        textPt: 'Carrega mais um.',
        textEn: 'Charges one more.',
        summary:
          'Permanently increases Personal Wand’s starting and restored Charges by +1, and immediately adds +1 Charge when chosen (reactivating it at the front if discarded).',
      },
      {
        id: 71,
        artifactId: 8,
        namePt: 'Poupança.',
        nameEn: 'Savings',
        textPt: 'Carrega mais um.',
        textEn: 'Charges one more.',
        summary:
          'Permanently increases Personal Wand’s starting and restored Charges by +1, and immediately adds +1 Charge when chosen (reactivating it at the front if discarded).',
      },
    ],
    quirks: [
      'Sampled outside the cross-Wand copy caps of active Wands 1–5, so it can duplicate unique Effects such as Duplicate, Time Warp, or The Earthquake.',
      'Does not recharge when exiting a Zone or entering a Secret Zone.',
      'If Personal Wand rolls Energy (Effect 18), it can recharge all five active Wands (columns 1 through 5) because it does not occupy any of those columns.',
      'Cannot be targeted by Recharge Lantern, Books, Identify, Forget, Haruspex, or Haruspex’s The Archive (+3).',
      'If Personal Wand rolls a harmful Effect (such as Left Root or Explosion) with 5–6 Charges, it remains at the front of your tray until emptied unless another Artifact’s Swap upgrade moves it back.',
    ],
    strategy: [
      'Balance Savings (+68–+71) and Identify (+64–+67) upgrades. Two Savings plus two Identify gives a 4-Charge Wand with 3 of its 5 Effects revealed on arrival.',
      'Recycling a spent 5- or 6-Charge Personal Wand with Trash Rod restores all of its Charges at once.',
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
      'Consumes itself to restore any discarded Artifact back to the front of your active queue so it can be used again in the same Game.',
    explanation: [
      'Trash Rod lets you reuse an Artifact already discarded during the current Game. When activated, Trash Rod is consumed and your chosen discarded Artifact returns to position 1 of your active queue.',
      'Whenever you own 2 or more Artifacts, the start-of-Game shuffle guarantees Trash Rod never starts in position 1, even without Shuffle (+79 Always last).',
      'Restoring a discarded Personal Wand refills it to full maximum Charges (2 + Savings upgrades) and triggers its front-of-tray reveal if needed.',
    ],
    pseudocode: `target_slot = chosen owned Artifact slot (currently discarded)
extra_slot = none
if owning Expensive Recycle (+77) and wizard.gems >= 1:
  others = all other discarded Artifact slots != target_slot
  if others is non-empty:
    wizard.gems -= 1
    extra_slot = random slot from others

replace Trash Rod at queue[0] with target_slot
if extra_slot exists:
  insert extra_slot at queue[1]
for each slot in [target_slot, extra_slot]:
  if slot is Personal Wand:
    restore Personal Wand to full max Charges (2 + Savings)
if queue[0] is Personal Wand:
  run front-of-tray Personal Wand reveal

if owning Heal (+72): heal Wizard by 1 (cures Wizard Toxic)
if owning Forget (+73):
  if active_wand[wizard.col].slot[wizard.row] is revealed:
    re-roll slot via sample_slot and set it back to unrevealed
if owning The Exit (+74):
  move Exit Door to nearest outer edge (tie: W > E > N > S)
if owning Open (+75): unlock all purple Locks
if owning Strong Arm (+76): arm Strong Right Arm on Wizard

if owning Instant (+78):
  skip Animal phase and reinforcement counter
else:
  advance turn`,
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
          'If the active Wand slot matching the Wizard’s board tile is already revealed, re-rolls it into a new legal Effect and hides it again.',
        note: 'Matches Forget (Effect 47): triggers only when the mapped slot is already revealed, and sets the replacement back to unrevealed (unlike Haruspex +2, which keeps it revealed).',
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
          'Unlocks every purple Lock in the current Zone when Trash Rod is activated.',
      },
      {
        id: 76,
        artifactId: 9,
        namePt: 'Braço Forte.',
        nameEn: 'Strong Arm',
        textPt: 'Aumente seu próximo ataque.',
        textEn: 'Strengthens your next attack.',
        summary:
          'Arms Strong Right Arm so the Wizard’s next melee strike kills any Animal (including an awake Ghost). Persists across Zone Exits until used.',
      },
      {
        id: 77,
        artifactId: 9,
        namePt: 'Reciclar Caro.',
        nameEn: 'Expensive Recycle',
        textPt: 'Gema: Reutilizar outro artefato.',
        textEn: 'Gem: Reuse another artifact.',
        summary:
          'Restores your chosen discarded Artifact to position 1 and, if you have at least 1 Gem and another discarded Artifact, spends 1 Gem to restore a second random discarded Artifact at position 2.',
        note: 'If only one discarded Artifact exists or you have 0 Gems, Trash Rod restores your chosen Artifact for 0 Gems.',
      },
      {
        id: 78,
        artifactId: 9,
        namePt: 'Instante.',
        nameEn: 'Instant',
        textPt: 'Move de novo.',
        textEn: 'Move again.',
        summary:
          'Skips the Animal phase and reinforcement countdown after using Trash Rod, allowing immediate use of the restored Artifact.',
        note: 'Like Recharge Lantern +23 and Instant (Effect 44), skips the Animal phase, Wizard Toxic tick, and reinforcement timer whenever at least one non-Scarecrow Animal can act on the board.',
      },
      {
        id: 79,
        artifactId: 9,
        namePt: 'Embaralhar.',
        nameEn: 'Shuffle',
        textPt: 'Sempre último.',
        textEn: 'Always last.',
        summary:
          'Places Trash Rod in the last slot of your active Artifact queue at the start of every Game.',
        note: 'Ensures all other Artifacts are spent and available in the discard pile when Trash Rod reaches the front, maximizing Expensive Recycle (+77) options.',
      },
    ],
    quirks: [
      'Even without Shuffle (+79 Always last), Trash Rod never starts in position 1 of a new Game when you own 2 or more Artifacts.',
      'Artifact queue order changes only via Shuffle start-of-Game pins (Haruspex +0, Recharge Lantern +19, Trash Rod +79), Swap upgrades (+15, +25, +58), Trash Rod recycling, or upgrading a discarded Personal Wand with Savings (+68–+71).',
      'Trash Rod can reach position 1 with zero other Artifacts spent only if: (1) Trash Rod was your first Artifact and new 5-Gem Artifacts inserted behind position 1 in the same Game, or (2) a Swap upgrade (+15, +25, or +58) moved it forward.',
      'Upgrading a discarded non-Personal-Wand Artifact never restores it to the active queue.',
      'Expensive Recycle (+77) consumes Trash Rod, restores the chosen Artifact to position 1, and (with at least 1 Gem and another discarded Artifact) places a second random discarded Artifact at position 2.',
      'Recycling Personal Wand restores all of its Charges (2 + Savings upgrades), not just 1.',
      'If Trash Rod is your only owned Artifact, it cannot activate because no other Artifact can be discarded.',
    ],
    strategy: [
      'Combine Shuffle (+79), Expensive Recycle (+77), and Instant (+78) to replay two key Artifacts (such as Long Hand, Mushrooms, Recharge Lantern, or Personal Wand) in Zones 4 and 5.',
      'Combine The Exit (+74) and Instant (+78) to move the Exit Door to your tile and step through it before adjacent Foes can act.',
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
