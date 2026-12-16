import type { EffectEntry } from './types';

export const EFFECTS: readonly EffectEntry[] = [
  {
    id: 0,
    namePt: 'Ataque',
    nameEn: 'Attack',
    textPt: 'Bate os animais.',
    textEn: 'Hits animals.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Deals 1 damage to every Animal standing anywhere along the Beam, including friendly Animals and your Scarecrow.',
    explanation: [
      'Attack is the bread-and-butter offensive Effect of Cinco Paus. Whenever you fire a Wand containing Attack, the Beam travels down the corridor and chips 1 Health off every non-Wizard actor in its path, killing 1-Health Shrimps and Ghosts outright and softening tougher Animals like Lizards, Frogs, and Roosters.',
      'Because the game text says "animais" rather than "inimigos", Attack makes no distinction between Foes and allies. Any friendly Ghost, charmed Frog, or Scarecrow caught in the line of fire will also take 1 damage.',
      'Each hit is processed in Beam order from closest to farthest. If the Wand also carries Golden, any Animal killed by Attack drops an extra Treasure on its tile as long as the tile has no Item and the Zone has not reached its 10-extra-Treasure cap.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-Wizard actor stands on tile:
    deal 1 damage to actor (triggers Golden if lethal)
    mark Attack as triggered`,
    revealCondition:
      'Reveals as soon as the Beam deals damage to at least one Animal or Scarecrow.',
    samplingNotes:
      'Up to 3 copies can appear across the five active Wands (the highest cap of any Effect). Cannot share a Wand with Mask in either order. Forbids below it on the same Wand: Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Drain, and The Mirror. Forbidden below Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 chance to pass). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Hits Friends and Scarecrows just like Foes — aim carefully once you charm Animals or deploy a Scarecrow.',
      'Cannot appear above conditional kill Effects on the same Wand, so an Attack Wand never softens an Animal right before Finish Off on the same cast.',
      'Because Attack never appears below Sleep, Polymorph, or Toxic, casting an unidentified Wand that hits an Animal immediately rules out all of those Effects in higher slots.',
    ],
    strategy: [
      'Use Attack to poke 1-Health Shrimps and Ghosts safely from range without triggering a Ghost flee response.',
      'Remember that up to 3 of your 5 active Wands can hold Attack — spotting one copy does not mean the other Wands are safe to fire through a Friend.',
      'Pair an Attack Wand with a separate Finish Off Wand or melee bump to clean up 2-Health Lizards efficiently.',
    ],
    traceIds: ['beam_o45_plain_multi', 'eff_o53_0_on_b3', 'b1_friendly_eff0_attack'],
  },
  {
    id: 1,
    namePt: 'O Fogo',
    nameEn: 'Fire',
    textPt: 'Bate os animais adjacentes ao raio.',
    textEn: 'Hits animals adjacent to the beam.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Deals 1 damage to Animals standing directly beside the Beam across open edges, radiating sideways only from empty Beam tiles.',
    explanation: [
      'Fire turns a straight Beam into a three-tile-wide lane of heat. As the Beam passes through each tile, it looks strictly perpendicular to the Beam’s local travel direction across open edges and deals 1 damage to any non-Wizard actor standing there.',
      'Two subtle geometry rules shape how Fire behaves in real Zones. First, Fire only radiates sideways from Beam tiles that are empty of both living actors and corpses just killed earlier in the same cast — an Animal (or freshly slain corpse) standing on a Beam tile shields the tiles immediately beside it from Fire. Second, Fire respects Walls and Locks, so flames never cross a barrier.',
      'Fire never hits the Wizard and ignores alignment: friendly Animals and Scarecrows beside the Beam take 1 damage just like Foes. Because Fire checks perpendicular open neighbors without excluding other Beam tiles, on a Reflection or Wrap Beam an empty Beam tile CAN scorch an Animal standing on another arm of the same Beam!',
    ],
    pseudocode: `for each (tile, step_dir) in beam:
  if living actor or just-killed corpse stands on tile:
    continue   // occupied Beam tiles do not radiate Fire
  for each perp_dir perpendicular to step_dir:
    if edge in perp_dir is Open:
      neighbor = step(tile, perp_dir)
      if neighbor is not Wizard and non-Wizard actor stands on neighbor:
        deal 1 damage to actor (triggers Golden if lethal)
        mark Fire as triggered`,
    revealCondition:
      'Reveals when at least one non-Wizard actor perpendicularly adjacent to an empty Beam tile takes damage.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Teleport Other and Time Warp in lower slots on the same Wand, with no other HardBan or SoftBan constraints. Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'An Animal (or even a just-killed corpse from an earlier slot on the same cast) standing on a Beam tile blocks Fire from radiating sideways out of that tile.',
      'Radiates strictly perpendicular to the local travel direction — on a Reflection or Wrap Beam, an empty tile on one arm CAN damage an Animal standing on another arm of the same Beam!',
      'If the Wand also has Reflection and turns a 90-degree corner, the inside corner tile touches two empty Beam tiles and gets hit twice for 2 total damage.',
      'Hits Friends and Scarecrows standing beside the Beam, though it never damages the Wizard.',
    ],
    strategy: [
      'Fire down an empty corridor running parallel to approaching Foes to damage several targets at once without standing in melee range.',
      'When paired with Reflection, intentionally bounce a Fire Beam around a Lizard, Frog, or Rooster on an inside corner for an instant 2-damage burst.',
      'Because Fire has almost no pairing restrictions, it often stacks alongside Attack or Explosion on high-damage Wands.',
    ],
    traceIds: ['eff_o46_01_fire', 'c13a_reflection_fire_corner', 'c13c_fire_adj_occupied_beam'],
  },
  {
    id: 2,
    namePt: 'Detritos',
    nameEn: 'Debris',
    textPt: 'Bate os animais ao outro lado das paredes.',
    textEn: 'Hits animals on the other side of walls.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Deals 1 damage to Animals standing on the far side of any Wall or Lock bordering the Beam.',
    explanation: [
      'Debris is the wall-bound twin of Fire. For every tile the Beam travels through, Debris looks across every blocking edge — both ordinary Walls and purple Locks — and deals 1 damage to any non-Wizard actor standing on the adjacent tile on the other side.',
      'Unlike Fire, Debris radiates even from Beam tiles that have an Animal standing on them, and checks all four blocking edges around every Beam tile — including straight through walls pierced by Penetration, through the end wall ahead of the Beam, and even across a freshly Built wall directly in front of the Wizard! It never hits the Wizard.',
      'Because Debris only cares about Walls and Locks alongside the Beam, it shines in cluttered middle Zones like Zones 3 and 4, letting you chip Foes safely before they round a corner.',
    ],
    pseudocode: `if edge directly in front of Wizard is blocked (e.g. just placed by Build):
  if non-Wizard actor stands on first tile ahead:
    deal 1 damage to actor
for each tile in beam.tiles:
  for each cardinal direction:
    if edge in direction is Wall or Lock:
      neighbor = step(tile, direction)
      if neighbor is in bounds and neighbor is not Wizard:
        if non-Wizard actor stands on neighbor:
          deal 1 damage to actor (triggers Golden if lethal)
          mark Debris as triggered`,
    revealCondition:
      'Reveals when at least one non-Wizard actor behind a Wall or Lock bordering the Beam takes damage.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Has zero HardBan or SoftBan constraints with any other Effect, so it can appear in any slot alongside anything. Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Unlike Fire, an Animal standing directly on a Beam tile does NOT stop Debris from hitting actors on the other side of nearby Walls.',
      'Works across both inner Walls and purple Locks — including walls pierced by Penetration and a wall placed in front of the Wizard by Build in the same cast!',
      'With Reflection, a Beam that bends around two walled sides of the same tile strikes an Animal standing there twice for 2 total damage.',
    ],
    strategy: [
      'Use Walls as cover while firing parallel to them to whittle down Lizards and Frogs safely without ever giving them line of sight.',
      'Because on-tile Debris runs before step-exit Demolition on each tile, Debris still gets to use a Wall before Demolition breaks it!',
    ],
    traceIds: ['eff_o46_02_debris', 'c13b_reflection_debris_corner'],
  },
  {
    id: 3,
    namePt: 'Explosão',
    nameEn: 'Explosion',
    textPt: 'Bate todos perto do fim.',
    textEn: 'Hits everyone near the end.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Deals 1 damage to every actor (including the Wizard, Friends, and Scarecrows) and clears all floor Thorns inside the 3x3 area centered on the Beam end tile, ignoring Walls.',
    explanation: [
      'Explosion detonates at the final tile reached by the Beam after the Beam walk finishes, striking that tile and all eight tiles surrounding it (both orthogonal and diagonal). Walls and Locks provide zero shelter from the blast, and any floor Thorns inside the 3x3 blast are destroyed too.',
      'The official prose says "todos" ("everyone") and means it literally: if the Beam ends adjacent or diagonal to the Wizard, the Wizard takes 1 damage as well (though Earth Heal on the same Wand can still save you from 0 Health before the end-of-cast mortality check!). Friendly Animals and Scarecrows inside the blast radius are damaged too.',
      'Because Explosion hits even on the end tile itself, firing a short one-tile Beam directly into a nearby Wall or into an adjacent Animal with Short Beam will put the Wizard right inside the 3x3 blast zone.',
    ],
    pseudocode: `// Runs in end-of-beam phase (after on-beam tile effects like Finish Off):
end = beam.end_tile
if end exists:
  if Wizard is within 1 tile of end (including diagonals):
    deal 1 damage to Wizard
    mark Explosion as triggered
  for dx in [+1, 0, -1], dy in [+1, 0, -1]:
    tile = (end.x + dx, end.y + dy)
    if floor Thorns sit on tile:
      clear Thorns; mark Explosion as triggered
    if on-board non-Wizard actor stands on tile:
      deal 1 damage to actor (triggers Golden if lethal)
      mark Explosion as triggered`,
    revealCondition:
      'Reveals whenever the 3x3 blast damages at least one actor (including the Wizard) OR clears at least one floor Thorns tile.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Teleport Other below it on the same Wand, and is forbidden below New Shrimp and Teleport. Soft-banned with Thorns in either order (1 in 3 chance to pass). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Clears every floor Thorns tile inside the 3x3 blast radius — and reveals Explosion even if zero actors were in the blast!',
      'Damages the Wizard if the Beam ends within 1 tile orthogonally or diagonally — Protect does NOT shield against your own Explosion (though Earth Heal on the same Wand can save you from 0 Health!).',
      'Ignores Walls and Locks completely, so you can detonate an Explosion against a Wall to hit Foes hiding behind it.',
      'Runs after on-beam tile effects, so an Explosion ABOVE Finish Off will NOT wound targets before Finish Off runs.',
      'Never appears below Teleport on the same Wand, preventing an automatic self-detonation after teleporting, though Teleport below Explosion is allowed.',
    ],
    strategy: [
      'Aim down long corridors when testing an unidentified Wand so an unexpected Explosion detonates safely far away from the Wizard.',
      'Use Walls intentionally as backstops to position the 3x3 blast radius over clustered Foes or an elusive Ghost hiding around a corner.',
    ],
    traceIds: ['eff_o46_03_explosion', 'b1_friendly_eff3_explosion'],
  },
  {
    id: 4,
    namePt: 'Senha',
    nameEn: 'Password',
    textPt: 'Duplo-bate os inimigos se tu conhece isso.',
    textEn: 'Double-hits enemies if you know this.',
    category: 'Offense',
    targetScope: 'Foes Only (inimigos)',
    summary:
      'Deals 2 damage to every Foe along the Beam, but only works if this Effect slot has already been revealed before you cast.',
    explanation: [
      'Password is one of the strongest direct-damage Effects in the game, instantly killing Lizards and taking huge chunks out of Frogs and Roosters. The catch is in its name: until you know the password, casting the Wand does nothing at all.',
      'Because an unrevealed Password never triggers, firing the Wand over and over will never reveal it. You must identify its slot externally using a Book, the Identify Effect, Haruspex, or Recharge Lantern with Expensive Identify.',
      'Password is also one of only four Wand Effects that strictly checks for hostile Foes ("inimigos"). Once revealed, you can fire it right through friendly Ghosts, charmed Frogs, and Scarecrows without hurting them.',
    ],
    pseudocode: `if this slot was NOT revealed before casting:
  return not triggered
for each tile in beam.tiles:
  if Foe stands on tile:
    deal 2 damage to Foe (triggers Golden if lethal)
    mark Password as triggered`,
    revealCondition:
      'Never reveals itself by casting. Must be revealed externally by a Book, Identify, Haruspex, or Recharge Lantern (Expensive Identify).',
    samplingNotes:
      'Unique across the five active Wands (maximum 1 copy per Game). Forbids below it: Shrimp Cocktail, Mask, Lizard Death, Frog Death, Rooster Death, Goliath, Odd and Even, Exact Target, Blood, Drain, and The Mirror. Forbidden below Finish Off, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Strictly Foe-only: passes harmlessly through Friends and Scarecrows.',
      'Because an unrevealed Password does nothing, a following Additional slot will NOT trigger until Password has been identified.',
      'Because reveal status is checked live when Password’s slot executes, if Identify in a higher slot on the same Wand reveals Password’s exact slot during the cast, Password immediately activates on that same cast.',
    ],
    strategy: [
      'If a Wand has several stubborn unrevealed slots that never fire even when aimed at Foes, consider prioritizing Books, Identify, or Haruspex on it — Password may be hiding inside.',
      'Once revealed, Password is safe to fire through Scarecrows and Friends, making it an ideal primary weapon for late Zones.',
    ],
    traceIds: ['eff_o46_04_pw_unrev', 'eff_o46_04_pw_rev', 'eff_o48_04_pw_known', 'b1_friendly_eff4_password'],
  },
  {
    id: 5,
    namePt: 'Coquetel de Camarão',
    nameEn: 'Shrimp Cocktail',
    textPt: 'Mata o Camarão para curar o Bruxo.',
    textEn: 'Kills the Shrimp to heal the Wizard.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'When the Wizard is below maximum Health, kills Shrimps along the Beam and heals the Wizard by 1 Health for each Shrimp eaten.',
    explanation: [
      'Shrimp Cocktail turns humble Shrimps into emergency Potions. As the Beam passes along its tiles, each Shrimp it meets is killed outright and restores 1 Health to the Wizard — also curing Wizard Toxic if you were poisoned in a Streak Game.',
      'Crucially, the Wizard will only eat when hungry. If the Wizard is already at full 5 Health when you cast, Shrimp Cocktail completely fizzles: it kills no Shrimps, does not trigger, and stays hidden.',
      'The check happens before every single Shrimp along the Beam. If you start at 4 Health and line up two Shrimps, Shrimp Cocktail kills the first Shrimp to reach 5 Health and leaves the second Shrimp alive.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if wizard.health >= 5:
    break
  if Shrimp stands on tile:
    kill Shrimp (triggers Golden if tile is free)
    heal Wizard by 1 (capped at 5; cures Wizard Toxic)
    mark Shrimp Cocktail as triggered`,
    revealCondition:
      'Reveals when the Wizard starts below 5 Health and the Beam kills at least one Shrimp.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Drain and The Mirror below it. Forbidden below Attack, Password, Odd and Even, Exact Target, Blood, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned with Goliath and New Shrimp in either order, and soft-banned below Duplicate (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Does nothing at all at 5 Health — firing an unidentified Wand at a Shrimp while at full Health will NOT rule out Shrimp Cocktail.',
      'Stops mid-Beam as soon as the Wizard reaches 5 Health, sparing any remaining Shrimps farther down the line.',
      'Even if you were poisoned at 5 Health by a Streak Animal, Shrimp Cocktail cannot cure Toxic at full Health because it exits immediately when Health is already 5.',
    ],
    strategy: [
      'If you spot a Shrimp while missing Health, consider delaying its melee kill until you test your unidentified Wands — discovering Shrimp Cocktail early can save an entire run.',
      'Works brilliantly alongside a separate New Shrimp Wand to manufacture free Health on demand.',
    ],
    traceIds: ['eff_o46_05_cocktail', 'c6_shrimp_cocktail_hp5', 'c6_shrimp_cocktail_hp4'],
  },
  {
    id: 6,
    namePt: 'Máscara',
    nameEn: 'Mask',
    textPt: 'A Fantasma é tua amiga.',
    textEn: 'The Ghost is your friend.',
    category: 'Control & Status',
    targetScope: 'Foes Only (inimigos)',
    summary:
      'Converts every hostile Ghost along the Beam into a permanent Friend that hunts Foes for you.',
    explanation: [
      'Mask flips the alignment of every hostile Ghost touched by the Beam, turning them into loyal Friends for the rest of the Zone. Friendly Ghosts actively seek out and attack Foes on the friendly faction pass after Foes move.',
      'Converting a Ghost is doubly valuable: you immediately remove a slippery threat that flees from melee bumps, and you gain an ally that can kill other Ghosts directly on contact or chip down Lizards, Frogs, and Roosters.',
      'Mask only triggers on hostile Ghosts. Firing it over an already-friendly Ghost does nothing and will not reveal the slot.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if hostile Ghost stands on tile and was not spawned earlier in this cast:
    set Ghost.friendly = true
    mark Mask as triggered`,
    revealCondition:
      'Reveals when at least one hostile Ghost along the Beam is converted into a Friend.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Cannot share a Wand with Attack in either order. Forbidden below Password, Teleport Other, Polymorph, and Time Warp. Soft-banned with Sleep in either order, discourages Odd and Even, Exact Target, and Blood below it, and is soft-banned below Duplicate (1 in 3 chance).',
    quirks: [
      'Charming a sleeping Ghost converts it to friendly WITHOUT waking it up.',
      'A friendly Ghost attacking an awake hostile Ghost kills it directly without pushing it away (unlike non-Ghosts bumping a Ghost).',
      'If an earlier slot on the same Wand killed an Animal carrying the Ghost On Death Streak Trait, Mask skips that newly spawned Ghost on the same cast.',
      'Friendly Ghosts still die to indiscriminate Wand Effects like Attack, Fire, Explosion, or The Earthquake.',
    ],
    strategy: [
      'In Ghost-heavy Zones like Zone 3 and Secret Zones, a single Mask cast can turn a deadly crowd into a civil war while you loot the Zone safely.',
      'Remember that Foes will also target your friendly Ghosts — let them draw pressure away from the Wizard.',
    ],
    traceIds: ['eff_o46_06_mask_cast', 'eff_o46_06_mask_t1', 'syn_o50b_friendly_ghost_0', 'c14b_mask_wakes_sleeping_ghost'],
  },
  {
    id: 7,
    namePt: 'Morte de Lagarto',
    nameEn: 'Lizard Death',
    textPt: 'Mata o Lagarto.',
    textEn: 'Kills the Lizard.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Instantly kills every Lizard standing anywhere along the Beam, regardless of its Health or alignment.',
    explanation: [
      'Lizard Death is a surgical species-slayer tailored to the 2-Health Lizard, the most common mid-tier bruiser across Zones 1 through 4. Any Lizard touched by the Beam dies on the spot.',
      'Like most offensive Effects in Cinco Paus, it checks only species ("Lagarto") and ignores alignment — if you previously charmed a Lizard using Frog Statue with Lizard Option, Lizard Death will still kill your ally.',
      'Because Lizards otherwise require two normal hits to defeat, a single Lizard Death Wand dramatically cuts down the damage you risk in melee.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if Lizard stands on tile:
    kill Lizard (triggers Golden if tile is free)
    mark Lizard Death as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one Lizard.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Drain and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Kills friendly Lizards charmed by Frog Statue (+Lizard Option) as well as hostile Lizards.',
      'Never appears below Attack, Sleep, Polymorph, or Toxic on the same Wand.',
    ],
    strategy: [
      'Lizards spawn heavily in Zones 1 and 2, making early tests against Lizards one of the quickest ways to identify a Wand.',
      'Line up multiple Lizards along a single corridor to wipe them all in one Charge.',
    ],
    traceIds: ['eff_o46_07_lizard_death'],
  },
  {
    id: 8,
    namePt: 'Morte de Sapo',
    nameEn: 'Frog Death',
    textPt: 'Mata o Sapo.',
    textEn: 'Kills the Frog.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Instantly kills every Frog standing anywhere along the Beam, regardless of its Health or alignment.',
    explanation: [
      'Frog Death eliminates the sturdy 3-Health Frog in a single shot. Frogs appear from Zone 2 onward and also serve as the anti-stall reinforcement Animal whenever the Zone countdown reaches zero.',
      'Every Frog standing on the Beam dies immediately, whether it is at full 3 Health or wounded, and whether it is hostile or a Friend charmed by Frog Statue.',
      'Because dealing 3 damage normally drains multiple Charges or risky melee trades, discovering Frog Death early makes late Zones and stalled treasure-hunting turns far safer.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if Frog stands on tile:
    kill Frog (triggers Golden if tile is free)
    mark Frog Death as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one Frog.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Drain and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Kills friendly Frogs charmed by Frog Statue just as readily as hostile Frogs.',
      'Does not hit a reinforcement Frog that is still standing in the doorway waiting to step onto the board.',
    ],
    strategy: [
      'Save a Frog Death Wand with Savings or Energy for Zones 3–5, where pairs of Frogs can quickly overwhelm your Health.',
      'If you linger in a Zone to farm extra Treasures, Frog Death turns incoming reinforcement Frogs into effortless free kills (and Golden drops if paired with Golden).',
    ],
    traceIds: ['eff_o46_08_frog_death'],
  },
  {
    id: 9,
    namePt: 'Morte de Galo',
    nameEn: 'Rooster Death',
    textPt: 'Mata o Galo.',
    textEn: 'Kills the Rooster.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Instantly kills every Rooster standing anywhere along the Beam, dropping their Treasure on the spot.',
    explanation: [
      'Rooster Death deletes the toughest Animal in the game — the 4-Health Rooster — with zero effort. Because Roosters drop an extra Treasure upon dying (as long as their tile has no Item and the Zone has spawned fewer than 10 extra Treasures), this Effect doubles as a safe treasure harvest.',
      'Roosters only begin spawning naturally in Zone 4, Zone 5, and Secret Zones (unless you create one earlier with Polymorph), so Rooster Death often sits quietly unidentified through the early Zones.',
      'Like Lizard Death and Frog Death, it hits both hostile Roosters and any friendly Rooster charmed with Frog Statue (+Expensive Rooster).',
    ],
    pseudocode: `for each tile in beam.tiles:
  if Rooster stands on tile:
    kill Rooster (drops Rooster Treasure if tile is free and below 10-cap)
    mark Rooster Death as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one Rooster.',
    samplingNotes:
      'Unique across the five active Wands (maximum 1 copy per Game). Forbids Drain and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 chance). Uniquely among lethal Effects, Rooster Death does NOT qualify to unlock Golden during slot re-rolls because Roosters already drop a Treasure on death.',
    quirks: [
      'Kills friendly Roosters charmed by Frog Statue (+Expensive Rooster).',
      'Even if paired with Golden, a single Rooster death drops at most one Treasure onto its tile.',
      'Never appears more than once across the five active Wands.',
    ],
    strategy: [
      'Once you identify Rooster Death via a Book or Identify in an early Zone, protect its Charges as you enter Zones 4 and 5.',
      'Be sure a Rooster is not standing on top of an existing floor Item before killing it, or its dropped Treasure will be lost.',
    ],
    traceIds: ['eff_o46_09_rooster_death'],
  },
  {
    id: 10,
    namePt: 'Acabar',
    nameEn: 'Finish Off',
    textPt: 'Mata os animais que não tem saúde completa.',
    textEn: 'Kills animals that are not at full health.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Instantly kills every Animal or Scarecrow along the Beam that has lost at least 1 Health.',
    explanation: [
      'Finish Off is an execution Effect that checks whether each target on the Beam is currently below its maximum Health. Any scratched Lizard (1/2), Frog (2/3 or 1/3), or Rooster (3/4 or less) dies instantly.',
      'Because 1-Health Shrimps and Ghosts are always at full Health until they die, Finish Off can never trigger on them. It shines against Frogs and Roosters: a single bump, Thorns tile, Toxic tick, or 1-damage Wand turns them into guaranteed Finish Off victims.',
      'Finish Off checks all non-Wizard actors, so an injured Friend or a Scarecrow that has taken even 1 hit will also be destroyed if caught in the Beam.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-Wizard actor stands on tile and actor.health < actor.max_health:
    kill actor (triggers Golden if tile is free)
    mark Finish Off as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one injured non-Wizard actor.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Password, Drain, and The Mirror below it. Forbidden below Attack, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Destroys injured Friends and injured Scarecrows — a 4/5 Health Scarecrow dies immediately to Finish Off.',
      'Cannot ever kill Shrimps or Ghosts since their maximum Health is 1.',
      'Can appear BELOW Fire, Debris, or The Earthquake on the same Wand, letting those earlier on-beam slots wound a target for Finish Off to execute in one cast! (Explosion runs in the end-of-beam phase after Finish Off, so Explosion does not pre-wound targets for Finish Off.)',
    ],
    strategy: [
      'Pair Finish Off with a single melee poke, a Thorns tile, or an Earthquakes/Debris chip to delete 4-Health Roosters without risking a drawn-out brawl.',
      'Watch out when firing a Finish Off Wand through a Scarecrow that has already tanked a hit.',
    ],
    traceIds: ['eff_o46_10_finish', 'b1_friendly_eff10_finish_off'],
  },
  {
    id: 11,
    namePt: 'Golias',
    nameEn: 'Goliath',
    textPt: 'Mata os animais com mais saúde que o Bruxo.',
    textEn: 'Kills animals with more health than the Wizard.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Instantly kills every Animal or Scarecrow along the Beam whose current Health is strictly higher than the Wizard’s current Health.',
    explanation: [
      'Goliath is a comeback execution tool that grows deadlier as the Wizard gets closer to death. Whenever you fire the Wand, it compares each non-Wizard actor’s current Health against the Wizard’s current Health and kills anyone strictly healthier.',
      'At full 5 Health, Goliath cannot kill any standard Animal (since Roosters top out at 4 Health and Scarecrows at 5). At 3 Health, it kills full-Health Roosters; at 2 Health, it kills full-Health Frogs and 3–4 Health Roosters; and at 1 Health, it sweeps Lizards, Frogs, Roosters, and Scarecrows alike.',
      'Because Goliath checks all non-Wizard actors, be careful around healthy Friends and full-Health Scarecrows when the Wizard is injured.',
    ],
    pseudocode: `wizard_hp = wizard.health
for each tile in beam.tiles:
  if non-Wizard actor stands on tile and actor.health > wizard_hp:
    kill actor (triggers Golden if tile is free)
    mark Goliath as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one non-Wizard actor with strictly more Health than the Wizard.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Drain and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Toxic, Time Warp, and Expensive Kill. Soft-banned with Shrimp Cocktail and Earth Heal in either order, and soft-banned below Polymorph, Duplicate, and Collection (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Uses strict inequality: an Animal with the SAME Health as the Wizard survives.',
      'Can kill a 5-Health Scarecrow whenever the Wizard is at 4 Health or less.',
      'Cannot ever kill 1-Health Shrimps or Ghosts because the Wizard must have at least 1 Health to be alive.',
    ],
    strategy: [
      'Think twice before drinking a Potion right before a fight against Frogs or Roosters if you are relying on a Goliath Wand to clear them.',
      'When your Wizard drops to 1 or 2 Health in Zones 4–5, Goliath transforms from a dormant slot into an effortless boss-slayer.',
    ],
    traceIds: ['eff_o46_11_goliath', 'b1_friendly_eff11_goliath'],
  },
  {
    id: 12,
    namePt: 'Ímpar e Par',
    nameEn: 'Odd and Even',
    textPt: 'Mata cada segundo animal que o raio encontra.',
    textEn: 'Kills every second animal the beam encounters.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Counts non-Wizard actors along the Beam in order and instantly kills the 2nd, 4th, and every subsequent even-numbered one.',
    explanation: [
      'Odd and Even rewards clever lineups. As the Beam travels away from the Wizard, it counts each non-Wizard actor it passes: the 1st actor is spared, the 2nd is killed instantly regardless of Health, the 3rd is spared, the 4th is killed instantly, and so on.',
      'Any non-Wizard actor contributes to the count — including Friends and Scarecrows. You can place a Scarecrow or stand behind a harmless Shrimp to turn a deadly Rooster behind it into the 2nd actor on the Beam.',
      'Because a single isolated Animal is always count #1, Odd and Even never triggers unless at least two non-Wizard actors stand along the Beam.',
    ],
    pseudocode: `seen = 0
for each tile in beam.tiles:
  if non-Wizard actor stands on tile:
    seen += 1
    if seen is even:
      kill actor (triggers Golden if tile is free)
      mark Odd and Even as triggered`,
    revealCondition:
      'Reveals when the Beam encounters at least two non-Wizard actors and kills the second one.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Cannot share a Wand with Short Beam in either order. Forbids Shrimp Cocktail, Drain, and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Mask and Duplicate (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Counts AND kills Friends and Scarecrows — a Friend standing second in line will be executed.',
      'If an earlier slot on the same Wand killed an Animal in front, that dead Animal is no longer counted when Odd and Even runs.',
      'Hard-banned from appearing with Short Beam because Short Beam would stop at actor #1.',
    ],
    strategy: [
      'Use a Scarecrow, a cheap Shrimp, or a tough Frog as a "counting step" in front of a Rooster to kill the Rooster in one Charge.',
      'With Reflection or Wrap, a single Beam can snake across multiple lanes and execute two even-numbered Animals in one cast.',
    ],
    traceIds: ['eff_o46_12_odd_even'],
  },
  {
    id: 13,
    namePt: 'Alvo Preciso',
    nameEn: 'Exact Target',
    textPt: 'Mata um animal se o raio acaba lá.',
    textEn: 'Kills an animal if the beam ends there.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Instantly kills any Animal or Scarecrow standing on the exact final tile reached by the Beam.',
    explanation: [
      'Exact Target turns Walls and corners into lethal backstops. It ignores every actor in the middle of the Beam and checks only the very last tile the Beam reaches; if a non-Wizard actor is standing there, it dies on the spot regardless of Health.',
      'Even better, Exact Target pairs naturally with Short Beam: because Short Beam terminates the Beam on the very first Animal it touches, combining Short Beam and Exact Target turns the Wand into an unconditional point-blank instant kill!',
      'Exact Target affects Friends and Scarecrows too, so double-check what sits at the end of the Beam before casting.',
    ],
    pseudocode: `end = beam.end_tile
if end exists and non-Wizard actor stands on end:
  kill actor (triggers Golden if tile is free)
  mark Exact Target as triggered`,
    revealCondition:
      'Reveals when a non-Wizard actor standing on the Beam’s final tile is killed.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Shrimp Cocktail, Drain, and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Mask and Duplicate (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Kills Friends and Scarecrows standing on the final tile.',
      'If the Wand has Wrap and loops all the way around to end right before the Wizard’s tile, the tile immediately behind the Wizard becomes the exact target!',
      'With Short Beam, the Beam ends on the first Animal it touches — making Exact Target kill that Animal regardless of whether there is a Wall behind it.',
    ],
    strategy: [
      'Wait for Frogs and Roosters to step against an outer border or an interior Wall, then line up a shot that ends directly on their tile.',
      'If a Wand has both Short Beam and Exact Target, treasure it: it is one of the cleanest instant-kill combos in Cinco Paus.',
    ],
    traceIds: ['eff_o46_13_exact', 'beam_o48_short_exact_last'],
  },
  {
    id: 14,
    namePt: 'Sangue',
    nameEn: 'Blood',
    textPt: 'Mata um animal onde alguém já morreu.',
    textEn: 'Kills an animal where someone has already died.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Instantly kills every Animal or Scarecrow along the Beam currently standing on a bloodstained tile.',
    explanation: [
      'Whenever any Animal or Scarecrow dies in Cinco Paus, its death leaves a bloodstain on its tile (or splashes onto an adjacent clean tile if that tile was already bloody). Blood weaponizes those stains: any non-Wizard actor standing on a bloodstained tile along the Beam is killed instantly.',
      'Because the first death in a Zone creates a permanent kill zone that future Foes march straight across while chasing the Wizard, Blood turns choke points into repeatable instant-kill traps.',
      'Blood checks every non-Wizard actor on a bloody Beam tile, including Friends and Scarecrows.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if tile has blood and non-Wizard actor stands on tile:
    set tile blood sprite to 1
    kill actor (splatters fresh blood onto clean neighbor; triggers Golden)
    mark Blood as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one non-Wizard actor standing on a bloodstained tile.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Shrimp Cocktail, Drain, and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Mask and Duplicate (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Kills Friends and Scarecrows standing on bloodstained tiles.',
      'Because dying on an already-bloody tile splatters blood onto a clean orthogonal neighbor, every Blood kill expands the bloody floor area for future kills!',
      'In Streak Games, Animals with the Eat Corpses Trait wipe blood off a tile when they heal, removing potential Blood targets.',
    ],
    strategy: [
      'Kill a fragile Shrimp in a central hallway early, then lure Lizards, Frogs, and Roosters onto that stain to execute them effortlessly.',
      'Each Blood kill spreads blood to neighboring tiles, letting you chain lethal corridors across an entire Zone.',
    ],
    traceIds: ['eff_o46_14_blood', 'eff_o53_14_on_b5', 'eff_o51_blood_splat_0'],
  },
  {
    id: 15,
    namePt: 'Camarão Novo',
    nameEn: 'New Shrimp',
    textPt: 'Faz um Camarão.',
    textEn: 'Creates a Shrimp.',
    category: 'Control & Status',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Spawns a new hostile 1-Health Shrimp on the Beam’s final tile if that tile is unoccupied.',
    explanation: [
      'New Shrimp looks like a downside at first glance: whenever the Beam ends on an empty tile, it creates a brand-new hostile Shrimp there. The freshly spawned Shrimp skips the upcoming Animal turn phase so it cannot ambush you immediately.',
      'In expert play, New Shrimp is often a combo engine rather than a curse. Because Shrimps are easy 1-Health kills, manufacturing one on command feeds Shrimp Cocktail for Health, Golden for extra Treasures, Blood for bloodstains, Odd and Even for spacing, and The Mirror for sniping other Shrimps.',
      'If any actor is already standing on the Beam’s final tile when this slot runs, New Shrimp fails to spawn and stays hidden.',
    ],
    pseudocode: `end = beam.end_tile
if end exists and no actor stands on end:
  spawn hostile Shrimp (1 Health) on end
  skip this Shrimp on the current turn's Animal phase
  mark New Shrimp as triggered`,
    revealCondition:
      'Reveals when a new Shrimp is successfully spawned on an empty Beam end tile.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Cannot share a Wand with Teleport in either order. Forbids Explosion and Duplicate below it on the same Wand. Soft-banned with Shrimp Cocktail in either order (1 in 3 chance to pass).',
    quirks: [
      'The spawned Shrimp skips the Animal turn phase on the turn it appears, giving you a full turn to react.',
      'Like Teleport, New Shrimp runs in the end-of-beam phase BEFORE corpse cleanup — so killing an Animal on the end tile earlier in the same cast still leaves its corpse blocking New Shrimp from spawning!',
      'In Streak Games where Shrimps hold a Streak Wand or Trait, freshly spawned Shrimps inherit all active Shrimp Streak upgrades!',
    ],
    strategy: [
      'When New Shrimp is an unwanted side effect on a good Wand, aim so the Beam terminates on an occupied tile to suppress the spawn.',
      'Combine New Shrimp with Shrimp Cocktail, Golden, or Mushrooms (+Treasure of Five) to farm Health and Treasures safely.',
    ],
    traceIds: ['eff_o47_15_shrimp_open', 'eff_o47_15_shrimp_2'],
  },
  {
    id: 16,
    namePt: 'Curar da Terra',
    nameEn: 'Earth Heal',
    textPt: 'Toca fundo: Cura o Bruxo.',
    textEn: 'Hits bottom wall: Heals the Wizard.',
    category: 'Defense & Utility',
    targetScope: 'Wizard',
    summary:
      'When the Beam touches the bottom outer border and the Wizard is below 5 Health, restores 1 Health and cures Wizard Toxic.',
    explanation: [
      'Earth Heal is one of the four directional outer-border Effects (Bottom = Earth Heal, Right = Strong Right Arm, Top = Energy, Left = Left Root). Firing the Beam so it touches the bottom edge of the 5x5 board heals the Wizard by 1 Health — and also clears Wizard Toxic if poisoned.',
      'The Beam does not have to stop at the bottom border: wrapping across the bottom edge via Wrap or bouncing off it via Reflection still counts as touching the bottom wall and triggers Earth Heal.',
      'Just like Shrimp Cocktail, Earth Heal checks whether the Wizard is actually missing Health. At full 5 Health, firing into the bottom border neither triggers nor reveals Earth Heal.',
    ],
    pseudocode: `if beam touched South outer border and wizard.health < 5:
  heal Wizard by 1 (capped at 5; cures Wizard Toxic)
  mark Earth Heal as triggered`,
    revealCondition:
      'Reveals when the Beam touches the bottom outer border while the Wizard has fewer than 5 Health.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Soft-banned with Goliath in either order (1 in 3 chance to pass); no HardBan constraints with any Effect.',
    quirks: [
      'Does NOT trigger, reveal, or cure Wizard Toxic if the Wizard is already at 5 Health.',
      'Counts any touch of the bottom border (firing live on the exact step the Beam touches the South edge), including passing through it with Wrap or turning off it with Reflection.',
      'Because Wizard mortality on floor Thorns is deferred until the end of the cast, a 1-Health Wizard who Teleports (Effect 20) onto Thorns along the bottom wall is rescued from death by a trailing Earth Heal on the same Wand!',
      'Because it triggers only when the Beam actually reaches the outer edge, an interior Wall blocking a southward shot prevents Earth Heal.',
    ],
    strategy: [
      'Whenever you take early damage, test unidentified Wands southward into an open bottom wall — finding Earth Heal turns every Zone transition into reliable free healing.',
      'Pair Earth Heal with Energy or Recharge Lantern to keep your Wizard topped off at 5 Health across deep Streak runs.',
    ],
    traceIds: ['eff_o47_16_earth_blocked', 'eff_o47_16_earth_hit', 'a2e_wizard_toxic_earth_heal'],
  },
  {
    id: 17,
    namePt: 'Braço Direito Forte',
    nameEn: 'Strong Right Arm',
    textPt: 'Toca direita: Aumente seu próximo ataque.',
    textEn: 'Hits right wall: Strengthens your next attack.',
    category: 'Defense & Utility',
    targetScope: 'Wizard',
    summary:
      'When the Beam touches the right outer border, empowers the Wizard’s next melee attack to instantly kill any Animal — even an awake Ghost.',
    explanation: [
      'Strong Right Arm charges up the Wizard’s bare-handed bump whenever the Beam touches the right outer border of the board (including via Wrap or a Reflection bounce). The next time you walk into an adjacent Animal, your melee strike kills it immediately regardless of its Health.',
      'Remarkably, Strong Right Arm even overrides a Ghost’s flee instinct: bumping a non-cornered awake Ghost while Strong Right Arm is active kills the Ghost on the spot instead of pushing it away!',
      'The buff stays armed across turns and even persists across Zone exits — it is only spent when you actually execute a melee strike (or cleared when you finish Zone 5 and start a new Game).',
    ],
    pseudocode: `if beam touched East outer border:
  arm Strong Right Arm on Wizard (next melee strike deals lethal damage)
  mark Strong Right Arm as triggered`,
    revealCondition:
      'Reveals whenever the Beam touches the right outer border (even if Strong Right Arm was already armed).',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Has zero HardBan or SoftBan constraints with any other Effect.',
    quirks: [
      'Only strengthens MELEE bumps — firing another Wand does NOT boost Wand damage and does NOT consume the buff.',
      'Kills an awake non-cornered Ghost directly instead of making it flee.',
      'Persists when you step through the Exit Door into the next Zone (and into Secret Zones), though it resets between Games.',
      'Works identically to the six Artifact "Strong Arm" upgrades; arming it again simply refreshes the buff.',
    ],
    strategy: [
      'Charge Strong Right Arm right before leaving an easy Zone so you walk into the next Zone carrying a free melee instant-kill for a Frog or Rooster.',
      'Use Strong Right Arm to one-shot annoying Ghosts in open space without needing to herd them into a corner.',
    ],
    traceIds: ['eff_o47_17_right_arm', 'eff_o47_17_melee_after_buff', 'eff_o49_17_melee_hp10', 'c5a_sra_melee_noncorner_ghost', 'c5b_sra_zone_exit_persist', 'beam_o51_41_wrap_17'],
  },
  {
    id: 18,
    namePt: 'A Energia',
    nameEn: 'Energy',
    textPt: 'Toca teto: Recarrega a varinha lá.',
    textEn: 'Hits top wall: Recharges the wand there.',
    category: 'Economy & Wand Meta',
    targetScope: 'Wands & Charges',
    summary:
      'When the Beam touches the top outer border, recharges the active Wand sitting directly above that column — except the Wand you just cast.',
    explanation: [
      'Look at the top of the Cinco Paus screen: your five active Wands hang directly above the five columns of the 5x5 board. Whenever a Beam with Energy touches the top outer border, it pours 1 Charge into the Wand hanging above the column where the Beam reached the top row.',
      'Because casting a Wand spends 1 Charge before slots resolve, an Energy Wand CAN recharge itself back to 1 Charge (or +1 on Savings) when fired straight up along its own column!',
      'On an empty Wand, Energy restores it from 0 to 1 Charge. On a Savings Wand that already has 1 to 5 Charges, Energy adds +1 Charge (up to the maximum of 6) and reveals Savings.',
    ],
    pseudocode: `if beam touched North outer border:
  col = column of the last beam tile on the top row
  if active_wand[col].charges == 0:
    active_wand[col].charges = 1
    mark Energy as triggered
  else if active_wand[col] has Savings and charges < 6:
    active_wand[col].charges += 1
    reveal Savings on active_wand[col]
    mark Energy as triggered`,
    revealCondition:
      'Reveals when touching the top border actually adds a Charge to the active Wand in that column.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Part of the six-Effect treasure-economy clique: mutually hard-banned (either order) with Duplicate, Lost Treasure, Hidden Treasure, The Pillar, and Golden.',
    quirks: [
      'CAN recharge the very Wand that cast it — firing an Energy Wand northward in its own column immediately restores the Charge you just spent (effectively making casts up that column free!).',
      'If Personal Wand rolls Energy, it can recharge all five active Wands (columns 1 through 5) as well.',
      'If a Wand has Reflection or Wrap and visits multiple tiles along the top row, Energy targets the LAST top-row tile in Beam order.',
      'Does not trigger or reveal if the target Wand is already at full Charges (1 for normal Wands, 6 for Savings Wands).',
    ],
    strategy: [
      'Two Energy Wands (or one Energy Wand plus Savings) create a Charge-bank engine: dump spare Charges into your strongest kill or treasure Wand before exiting each Zone.',
      'Use Energy to test whether another Wand has Savings by firing upward into its column while it is already charged.',
    ],
    traceIds: ['eff_o47_18_energy_top', 'eff_o48_34_energy_sav_1', 'b2_eff34_cap_energy_chg5', 'b2_eff34_cap_energy_chg6'],
  },
  {
    id: 19,
    namePt: 'Raiz Esquerda',
    nameEn: 'Left Root',
    textPt: 'Toca esquerda: Não moves até usar varinha.',
    textEn: 'Hits left wall: You cannot move until you use a wand.',
    category: 'Control & Status',
    targetScope: 'Wizard',
    summary:
      'When the Beam touches the left outer border and at least one active Wand still has a Charge, roots the Wizard in place until you cast any Wand.',
    explanation: [
      'Left Root is the sole pure-hazard Effect among the four outer-border Effects. If your Beam touches the left outer border (including via Wrap or Reflection), roots lock the Wizard’s feet to the current tile: you cannot walk, bump adjacent Animals, or step through Doors until you cast a Wand.',
      'The game includes a built-in anti-softlock safeguard: Left Root only triggers if at least one of your five active Wands still has a Charge left after the current cast. If you just spent your very last active Wand Charge, Left Root refuses to root you and stays hidden.',
      'Casting any Wand — including Personal Wand — immediately breaks the root (though if that next cast also touches the left wall with Left Root, it will root you right back again).',
    ],
    pseudocode: `if beam touched West outer border and any active wand (1..5) has charges > 0:
  set wizard.rooted = true
  mark Left Root as triggered`,
    revealCondition:
      'Reveals when touching the left outer border roots the Wizard (requires at least 1 Charge left on an active Wand).',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Has zero HardBan or SoftBan constraints with any other Effect.',
    quirks: [
      'Never roots the Wizard — and never reveals itself — when you cast the very last remaining Charge across your five active Wands.',
      'Notice the safety check only counts the five active Wands, not Personal Wand — if all five active Wands are empty while Personal Wand still has Charges, Left Root still refuses to root.',
      'Using an Artifact (other than Personal Wand) does NOT clear Left Root; only casting a Wand breaks it (though Permutation Sphere can still swap your position while rooted).',
    ],
    strategy: [
      'Once you discover Left Root on a Wand, fire it East, North, or South whenever possible — or save it as your final Wand cast of a Zone so the anti-softlock rule nullifies the root.',
      'Keep a spare utility or offensive Wand charged before firing an unidentified Wand into the left border near pursuing Foes.',
    ],
    traceIds: ['eff_o47_19_left_root', 'eff_o47_19_rooted_move', 'eff_o55_19_last_charge', 'eff_o55_19_move_after'],
  },
  {
    id: 20,
    namePt: 'Teleporte',
    nameEn: 'Teleport',
    textPt: 'Teletransporte o Bruxo para o fim.',
    textEn: 'Teleports the Wizard to the end.',
    category: 'Movement & Terrain',
    targetScope: 'Wizard',
    summary:
      'Teleports the Wizard to the Beam’s final tile if that tile was unoccupied when the cast began, picking up any Item and triggering any Thorns there.',
    explanation: [
      'Teleport zips the Wizard across the Zone to the last tile reached by the Beam — crossing chasms of Foes, cutting through Locks with Penetration, or leaping directly onto the Exit tile.',
      'Before any of the Wand’s five slots run, the game snapshots whether the Beam’s final tile is occupied. If an Animal was standing on the end tile when you cast, Teleport will NOT move you there — even if an earlier slot like Attack killed that Animal mid-cast!',
      'Landing on a floor Item collects it immediately (including immediate Book reveals, rather than waiting until after the Animal phase), and landing on Thorns deals 1 damage and clears them. If landing puts you inside a locked vault, all Locks immediately unlock.',
    ],
    pseudocode: `end = beam.end_tile
if end exists and end was unoccupied before the cast and end is still unoccupied:
  move Wizard to end
  if floor Item sits on end:
    collect Item immediately (Book reveals right away)
  if Thorns sit on end:
    clear Thorns and deal 1 damage to Wizard
  mark Teleport as triggered`,
    revealCondition:
      'Reveals when the Wizard successfully teleports to the Beam’s unoccupied final tile.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Cannot share a Wand with New Shrimp in either order. Forbids Explosion below it on the same Wand. Soft-banned with Lost Treasure and Hidden Treasure in either order (1 in 3 chance to pass).',
    quirks: [
      'Checks whether the end tile was occupied BEFORE slot execution: pairing Attack above Teleport will NOT let you teleport onto an Animal’s freshly cleared tile.',
      'Teleporting onto a locked Treasure (for example with Penetration) immediately collects it and unlocks every Lock in the Zone.',
      'Because slot Effects run top-to-bottom, if Teleport sits ABOVE Identify or Forget on the same Wand, those later slots read the Wizard’s NEW post-Teleport coordinates!',
      'If Teleport moves you onto a tile with Thorns at 1 Health, the Wizard dies immediately.',
    ],
    strategy: [
      'Use Teleport to escape being cornered by Frogs or Roosters, or to hop straight onto the Exit Door tile when you want out of a dangerous Zone.',
      'Be cautious when firing an unidentified Wand down an empty lane ending next to two Foes — an unexpected Teleport can drop you directly into melee range.',
    ],
    traceIds: ['eff_o47_20_tp_chest', 'eff_o47_20_tp_occupied', 'c9_attack_then_teleport_end'],
  },
  {
    id: 21,
    namePt: 'Teleporte Outro',
    nameEn: 'Teleport Other',
    textPt: 'Mova coisas para outros lugares.',
    textEn: 'Moves things to other places.',
    category: 'Movement & Terrain',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Randomly teleports every Animal, Scarecrow, and floor Item along the Beam to safe unoccupied tiles away from the Beam and away from the Wizard.',
    explanation: [
      'Teleport Other sweeps the Beam clean by scattering everything on it across the rest of the Zone. On each Beam tile, it relocates any floor Item first and then any non-Wizard actor (re-appending moved Items and actors to the back of their lists).',
      'Destinations are chosen uniformly at random from free tiles that are NOT on the Beam, NOT the Wizard’s tile, and NOT orthogonally adjacent to the Wizard (even across Walls). That guarantees Teleport Other will never drop a Foe directly into melee range of the Wizard.',
      'Because Teleport Other moves floor Items too, firing it through a locked Treasure (via Penetration) teleports the Treasure right out of its vault — which automatically unlocks every Lock in the Zone!',
    ],
    pseudocode: `forbidden = beam.tiles union {wizard.pos} union orthogonal_neighbors(wizard.pos)
for each non-Wizard actor along beam (in beam order):
  pool = all tiles not in forbidden and without any non-Wizard actor
  if pool is non-empty:
    move actor to a random tile in pool (and move actor to back of turn list)
    mark Teleport Other as triggered
for each floor Item along beam (in beam order):
  pool = all tiles not in forbidden and without any floor Item
  if pool is non-empty:
    move Item to a random tile in pool
    mark Teleport Other as triggered`,
    revealCondition:
      'Reveals when at least one non-Wizard actor or floor Item along the Beam is relocated.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Cannot share a Wand with Time Warp in either order. Forbids almost all target-dependent Effects below it: Attack, Password, Shrimp Cocktail, Mask, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Sleep, Polymorph, Duplicate, Drain, Toxic, The Mirror, Collection, Expensive Kill, and The Earthquake. Forbidden below Fire, Explosion, Thorns, Lost Treasure, and Hidden Treasure. Soft-banned with Polymorph in either order (1 in 3 chance, though HardBan already forbids Polymorph below Teleport Other).',
    quirks: [
      'Never teleports an Animal or Item onto the Wizard’s tile or any of the four tiles orthogonally adjacent to the Wizard (ignoring Walls).',
      'Teleporting a locked Treasure out of its locked tile automatically opens all purple Locks in the Zone!',
      'Teleporting an Animal onto floor Thorns does NOT trigger the Thorns (only walking or Permutation Sphere triggers Thorns).',
      'Moves Friends, Scarecrows, Keys, and Treasures alike.',
    ],
    strategy: [
      'Use Teleport Other to buy breathing room when multiple Foes close in, knowing they cannot land orthogonally next to you.',
      'With Penetration, shoot through a locked vault to pop the Treasure into the open Zone and open every Lock without spending a Key.',
    ],
    traceIds: ['eff_o47_21_tp_other', 'eff_o51_21_iso_0', 'eff_o52_21_frog_only', 'eff_o52_21_gem_only'],
  },
  {
    id: 22,
    namePt: 'Dormir',
    nameEn: 'Sleep',
    textPt: 'Impede os animais.',
    textEn: 'Immobilizes animals.',
    category: 'Control & Status',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Puts every Animal and Scarecrow along the Beam to sleep, skipping their turns until woken by proximity or a melee hit.',
    explanation: [
      'Sleep freezes every non-Wizard actor along the Beam in place and immediately skips their upcoming turn. Sleeping Foes remain completely inert until either the Wizard or a Scarecrow ends a turn orthogonally adjacent to them across an open edge, or until they are hit in melee.',
      'Even better, waking a sleeping Foe by punching it in melee does NOT let it hit you back on that turn — it wakes up dazed and skips its counter-attack. And sleeping Ghosts lose their instinct to flee, allowing a single melee bump to kill a sleeping Ghost right in the open!',
      'Sleep affects Friends and Scarecrows too. Sleeping Friends never wake up simply from standing next to you or a Foe — they stay asleep until struck in melee.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if awake non-Wizard actor stands on tile:
    set actor.asleep = true
    skip actor on this turn's Animal phase
    mark Sleep as triggered`,
    revealCondition:
      'Reveals whenever at least one awake non-Wizard actor along the Beam is put to sleep (fizzles on already-sleeping actors).',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids below it: Attack, Password, Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Drain, Expensive Kill, and The Earthquake. Forbidden below Teleport Other and Time Warp. Soft-banned with Mask in either order and soft-banned below Duplicate (1 in 3 chance).',
    quirks: [
      'Sleeping Ghosts CANNOT flee: a melee bump from the Wizard or a friendly Ghost kills a sleeping Ghost immediately even with open escape tiles.',
      'Waking a sleeping Foe via melee makes it skip its counter-attack on that turn — giving you two free melee hits against a Lizard (bump to wake + bump to kill) if no other Foes interfere!',
      'Toxic ticks STILL count down and deal damage while an Animal is asleep without waking it up.',
      'Wand damage (Attack, Fire, Debris, Earthquake) does NOT wake a sleeping Animal — only proximity to the Wizard or Scarecrow (for Foes) or melee damage wakes it.',
    ],
    strategy: [
      'Put a dangerous Frog or Rooster to sleep and walk straight past it while keeping at least one tile (or a Wall) between you.',
      'Cast Sleep directly on an adjacent Ghost and bump it on the very next turn before it wakes up to kill it effortlessly in open space.',
    ],
    traceIds: ['eff_o47_22_sleep_cast', 'eff_o47_22_sleep_poke', 'eff_o49_22_sleep_adj', 'eff_o49_22_melee_sleeping', 'b1_friendly_eff22_sleep', 'c14d_wizard_melee_sleeping_ghost'],
  },
  {
    id: 23,
    namePt: 'Polimorfo',
    nameEn: 'Polymorph',
    textPt: 'Muda as coisas para outros tipos.',
    textEn: 'Changes things into other types.',
    category: 'Control & Status',
    targetScope: 'Animals, Scarecrow & Floor Items',
    summary:
      'Transforms every non-Wizard actor (Animals and Scarecrow) along the Beam into a different Animal species (preserving damage taken) and transforms every floor Item into a different Item — including Keys.',
    explanation: [
      'Polymorph scrambles both non-Wizard actors and floor Items along the Beam into different types. Every Animal becomes one of the other four Animal species uniformly at random — and a Scarecrow transforms into any of the five Animal species (preserving its friendly alignment!). Status flags like sleep, poison, and drained state carry over.',
      'Crucially, Polymorph preserves DAMAGE TAKEN rather than current Health. If a 4-Health Rooster has taken 1 damage (3/4 Health) and polymorphs into a 1-Health Shrimp or Ghost, its new maximum Health is less than or equal to the damage already taken, so it dies instantly!',
      'Floor Items along the Beam are transformed uniformly into any of the four OTHER Item kinds — including Keys! That means Polymorph can turn a Potion or Book into a Chest or Gem, or even turn a Gem into a spare Key toward the Secret Door (or turn the Zone’s Key into a Treasure!).',
    ],
    pseudocode: `for each non-Wizard actor (Animal or Scarecrow) along beam:
  damage_taken = actor.max_health - actor.health
  actor.species = uniform random Animal species != actor.kind
  if actor.new_max_health <= damage_taken:
    queue actor for Phase-3 deferred death
  else:
    actor.health = actor.new_max_health - damage_taken
  mark Polymorph as triggered

for each floor Item along beam:
  item.kind = uniform random Item in {Key, Gem, Potion, Book, Chest} != item.kind
  mark Polymorph as triggered

// Phase 3 resolves queued lethal polymorphs (triggers Golden if tile is free)`,
    revealCondition:
      'Reveals when at least one non-Wizard actor (Animal or Scarecrow) or floor Item along the Beam is transformed.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids below it: Attack, Password, Shrimp Cocktail, Mask, Lizard Death, Frog Death, Rooster Death, Finish Off, Odd and Even, Exact Target, Blood, and The Earthquake. Forbidden below Teleport Other, Drain, Time Warp, Lost Treasure, and Hidden Treasure. Soft-banned with Teleport Other, Duplicate, Time Warp, and Expensive Kill in either order, and discourages Goliath, The Mirror, and Collection below it (1 in 3 chance).',
    quirks: [
      'Floor Items CAN polymorph into Keys (ID 0) — verified live! Turning a common Treasure into a Key can help you reach 5 Keys for the Secret Door, while accidentally polymorphing a Zone’s Key can leave Locks closed unless you have another way in.',
      'Completely ignores Scarecrows: a Scarecrow on the Beam is neither transformed nor damaged.',
      'Preserves damage taken, so an injured Frog or Rooster has a real chance to die instantly when polymorphed into a Shrimp, Ghost, or Lizard (and that kill triggers Golden!).',
      'Preserves Friendly status: polymorphing a friendly Ghost can upgrade it into a friendly Lizard, Frog, or Rooster!',
    ],
    strategy: [
      'Polymorph wounded Frogs or Roosters to roll for a weaker form or an instant kill — or gamble on turning a harmless Shrimp into a Rooster when you want extra Treasures.',
      'Polymorph Potions when you are already at full Health, or Books once your Wands are identified, to reroll them into Gems, Keys, or 5-point Chests.',
    ],
    traceIds: ['eff_o47_23_polymorph', 'syn_o50b_23_poly_hp', 'eff_o52_23_1item_key', 'eff_o52_23_1item_gem', 'eff_o71_23_poly_gem_roll0'],
  },
  {
    id: 24,
    namePt: 'Duplicar',
    nameEn: 'Duplicate',
    textPt: 'Copia as coisas.',
    textEn: 'Copies things.',
    category: 'Economy & Wand Meta',
    targetScope: 'Animals, Scarecrow & Floor Items',
    summary:
      'Clones every Animal, Scarecrow, and floor Item along the Beam onto an open neighboring tile perpendicular to the Beam.',
    explanation: [
      'Duplicate is one of the most lucrative — and chaotic — Effects in Cinco Paus. First it clones every non-Wizard actor along the Beam (including Friends and Scarecrows, keeping their exact Health and statuses, with copies skipping their first turn). Then it clones every floor Item along the Beam.',
      'Each clone is placed onto an unoccupied tile directly perpendicular to the Beam’s local direction of travel at that tile (across an open edge). If both perpendicular sides are open and free, one is picked at random; if both sides are walled off or occupied, that object cannot be duplicated.',
      'Item copies respect and increment the Zone’s shared cap of 10 extra Treasures — even when duplicating a Key! Once 10 extra Treasures have been spawned in the current Zone, Duplicate will still copy Animals, but will stop copying Items.',
    ],
    pseudocode: `for each non-Wizard actor along beam (with local beam direction d):
  candidates = open, actor-free perpendicular neighbors of tile relative to d
  if candidates is non-empty:
    spawn exact copy of actor at random candidate
    skip copy on this turn's Animal phase
    mark Duplicate as triggered

for each floor Item along beam (with local beam direction d):
  if extra_treasures_spawned >= 10:
    break
  candidates = open, item-free perpendicular neighbors of tile relative to d
  if candidates is non-empty:
    spawn copy of Item at random candidate
    extra_treasures_spawned += 1
    mark Duplicate as triggered`,
    revealCondition:
      'Reveals when at least one non-Wizard actor or floor Item is successfully copied onto an open perpendicular tile.',
    samplingNotes:
      'Unique across the five active Wands (maximum 1 copy per Game). Part of the six-Effect treasure-economy clique: mutually hard-banned with Energy, Lost Treasure, Hidden Treasure, The Pillar, and Golden. Also forbids Toxic below it, and is forbidden below New Shrimp, Teleport Other, Time Warp, and Collection. Soft-banned with Polymorph in either order, discourages 14 combat Effects below it (Attack, Password, Shrimp Cocktail, Mask, Lizard/Frog/Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Sleep, Expensive Kill), and is soft-banned below The Mirror (1 in 3 chance).',
    quirks: [
      'Uses the LOCAL post-Reflection beam direction on each tile, so around a Reflection corner the perpendicular axis turns 90 degrees along with the Beam.',
      'Can clone Scarecrows and Friends — doubling your allies on the board!',
      'Can clone Keys, Gems, Potions, Books, and Chests, and every Item copy counts toward the 10-extra-Treasure cap per Zone.',
      'A freshly duplicated Animal skips the current turn’s Animal phase.',
    ],
    strategy: [
      'Line up Chests, Gems, or Keys with open floor beside them to print huge Score boosts, Artifact unlocks, and Secret Door Keys.',
      'Pair Duplicate with Recharge Lantern or an Energy Wand to copy Chests repeatedly up to the 10-Treasure-per-Zone cap.',
      'Clone a friendly Rooster or Scarecrow to build an unstoppable squad — or clone a hostile Rooster if you have Rooster Death ready for double Treasure drops.',
    ],
    traceIds: ['eff_o47_24_duplicate', 'eff_o51_24_iso_0', 'eff_o52_24_frog_only', 'eff_o52_24_gem_only', 'c1_cap10_duplicate', 'c13d_reflection_duplicate_axis'],
  },
  {
    id: 25,
    namePt: 'Esgotar',
    nameEn: 'Drain',
    textPt: 'Remova as melhorias dos animais.',
    textEn: 'Removes upgrades from animals.',
    category: 'Control & Status',
    targetScope: 'Animals Only (skips Scarecrow)',
    summary:
      'Strips all active Streak upgrades (both Wand and Trait) from every upgraded Animal along the Beam; only appears in Games where upgraded Animals exist.',
    explanation: [
      'Drain is the dedicated counter-Effect for high-Streak runs. Starting on Game 5 of a Streak, Animal species gradually unlock special Streak Wands and Traits; firing a Beam with Drain permanently strips those upgrades from every upgraded Animal it touches.',
      'Drain never spawns in Games 1 through 4 (when no Animal species carry Streak upgrades yet). Even once unlocked on Game 5+, it only triggers and reveals itself when it hits a non-drained Animal whose species currently has at least one active Streak upgrade.',
      'Because Drain sets the same drained flag used when an Animal finishes casting its Streak Wand, it shuts down both passive Traits (like Phase Walls, First Strike Double, or Ghost On Death) and unused Streak Wands at once.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-Wizard actor stands on tile and actor currently has an active Streak upgrade:
    set actor.drained = true
    mark Drain as triggered`,
    revealCondition:
      'Reveals when the Beam strips active Streak upgrades from at least one upgraded Animal.',
    samplingNotes:
      'Unique across the five active Wands (maximum 1 copy per Game). Completely excluded from Wand generation and slot re-rolls during Games 1–4 when no Animal upgrades are active. Forbids Polymorph below it. Forbidden below Attack, Password, Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Teleport Other, Sleep, Time Warp, Expensive Kill, and The Earthquake.',
    quirks: [
      'Cannot appear at all until Game 5 of a Streak, when the first Animal species upgrade activates.',
      'Removes BOTH Streak Wands and passive Traits (two independent drain flags) — turning a wall-phasing, double-hitting, or ghost-spawning Animal back into a plain Animal.',
      'When paired with a trailing Additional (Effect 29), Drain triggers Additional ONCE PER stripped upgrade — firing TWO Additional strikes if it strips both a Streak Wand and a passive Trait from the same Animal!',
      'Does not trigger on Animals whose species has no active Streak upgrade yet, or on Animals that are already drained.',
    ],
    strategy: [
      'In deep Streak runs, Drain is a lifesaver against terrifying Traits like Phase Walls, Ghost On Death, and First Strike Double.',
      'Hit an upgraded Animal with Drain BEFORE killing it if its species carries Ghost On Death — stripping the Trait prevents the replacement Ghost from spawning!',
    ],
    traceIds: ['eff25_drain_ghost'],
  },
  {
    id: 26,
    namePt: 'O Tóxico',
    nameEn: 'Toxic',
    textPt: 'Bate um animal cada cinco ações.',
    textEn: 'Hits an animal every five actions.',
    category: 'Control & Status',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Poisons every Animal and Scarecrow along the Beam so they take 1 damage and lose their turn every 5th turn — even while asleep.',
    explanation: [
      'Toxic inflicts a slow, relentless poison on every non-Wizard actor touched by the Beam. Every poisoned Animal counts up on each of its turns (four normal turns, then a fifth turn where the counter resets): on every 5th turn, it takes 1 damage and completely forfeits its movement or attack for that turn!',
      'Unlike normal melee or Wand hits, Toxic remembers exactly which Wand applied it. If an Animal finally dies to a Toxic tick turns later, and that originating Wand carries Golden, the kill STILL spawns an extra Treasure and reveals Golden on that Wand.',
      'Toxic ignores alignment — it poisons Friends and Scarecrows too — and ticks down right through Sleep without waking the target up.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-poisoned non-Wizard actor stands on tile:
    set actor.poisoned = true
    set actor.poison_source = this Wand
    set actor.toxic_counter = 0
    mark Toxic as triggered

// On each subsequent turn of a poisoned non-Wizard actor (before Sleep check):
if actor.toxic_counter == 4:
  actor.toxic_counter = 0
  deal 1 damage to actor (triggers Golden on poison_source Wand if lethal)
  end actor's turn immediately
else:
  actor.toxic_counter += 1`,
    revealCondition:
      'Reveals when the Beam newly poisons at least one non-poisoned Animal or Scarecrow (fizzles on already-poisoned actors).',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids below it: Attack, Password, Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Expensive Kill, and The Earthquake. Forbidden below Teleport Other, Duplicate, and Time Warp. Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Ticks BEFORE the Sleep check, so a sleeping poisoned Animal steadily takes damage and dies in its sleep without ever waking up.',
      'When a poisoned Animal takes its 5th-turn poison damage, it skips moving and attacking on that turn — even if standing right next to the Wizard.',
      'Preserves the originating Wand index so a lethal Toxic tick several turns later triggers and reveals Golden on that Wand!',
      'Re-applying Toxic resets the target’s poison counter back to 0 (and updates the poison source Wand). Note that Wizard Toxic from a Streak Animal ticks every 10 player actions, twice as slowly as Animal Toxic.',
    ],
    strategy: [
      'Tag tough Frogs and Roosters early while kiting around Walls — the 5th-turn stun also creates safe windows to slip past adjacent Foes.',
      'Combine Sleep and Toxic (from two Wands, or via Mushrooms upgrades) to kill high-Health Foes with zero risk.',
    ],
    traceIds: ['eff_o47_26_toxic_cast', 'eff_o47_26_toxic_t5', 'b1_friendly_eff26_toxic', 'c10b_golden_toxic_delayed_kill'],
  },
  {
    id: 27,
    namePt: 'Urdidura do Tempo',
    nameEn: 'Time Warp',
    textPt: 'Mova coisas para próxima zona.',
    textEn: 'Moves things to the next zone.',
    category: 'Movement & Terrain',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Banishes every Animal, Scarecrow, and floor Item along the Beam out of the current Zone so they reappear in the next Zone (or Zone 1 of the next Game on Victory).',
    explanation: [
      'Time Warp lifts every non-Wizard actor and every floor Item along the Beam straight out of the current Zone and banks them for the future. The instant you step through the Exit Door into the next Zone, everything you warped materializes alongside the new Zone’s inhabitants.',
      'Warped actors and Items try to appear at their original grid coordinates. If that tile is already taken in the next Zone, the game places them on the closest free tile by Manhattan distance (breaking ties randomly).',
      'Time Warp even bridges across Games in a Streak! Anything you Time Warp inside Zone 5 is saved when you win and shows up immediately in Zone 1 of your next Game — letting you carry a friendly Rooster, a Scarecrow, a Chest, or extra Keys across runs.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-Wizard actor stands on tile:
    remove actor from current Zone and append to warped_actors
    mark Time Warp as triggered
  if floor Item sits on tile:
    remove Item from current Zone and append to warped_items
    mark Time Warp as triggered

// Upon entering the next Zone (or Zone 1 of the next Streak Game after Zone 5):
for each actor in warped_actors:
  place actor at closest unoccupied tile to its saved coordinates
for each item in warped_items:
  place item at closest item-free tile to its saved coordinates`,
    revealCondition:
      'Reveals when at least one non-Wizard actor or floor Item along the Beam is sent to the next Zone.',
    samplingNotes:
      'Unique across the five active Wands (maximum 1 copy per Game). Cannot share a Wand with Teleport Other in either order. Forbids 22 target-dependent Effects below it (Attack, Password, Shrimp Cocktail, Mask, Lizard/Frog/Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Sleep, Polymorph, Duplicate, Drain, Toxic, The Mirror, Collection, Expensive Kill, The Earthquake). Forbidden below Fire, Thorns, Lost Treasure, and Hidden Treasure. Soft-banned with Polymorph in either order (1 in 3 chance, though HardBan already forbids Polymorph below Time Warp).',
    quirks: [
      'Time Warping the Zone’s locked Treasure removes it from the vault and immediately unlocks all purple Locks in the current Zone — then gives you the Treasure in the next Zone!',
      'Time Warping in Zone 5 sends those actors and Items into Zone 1 of the NEXT Game in your Streak!',
      'Entering a Secret Zone does NOT unpack Time Warped actors or Items — they stay safely stored until you exit into the next main Zone.',
      'Preserves full actor state (Health, Friendly alignment, Sleep, Toxic, Drained), so you can carry friendly Ghosts, charmed Frogs, or a Scarecrow across Zones.',
    ],
    strategy: [
      'Banish an overwhelming Frog or Rooster in a cramped Zone so you can clean up peacefully — or Time Warp a dangerous Zone 5 Rooster away to win the Game immediately (just be ready to meet it in the next Game’s Zone 1!).',
      'Time Warp Potions when you are already at full 5 Health, or Time Warp a Key into a future Zone when you want to bank Keys for a Secret Door.',
    ],
    traceIds: ['eff_o48_27_timewarp_cast', 'eff_o48_27_timewarp_exit', 'eff_o53_27_act_exit', 'eff_o54_27_act_collide_wiz'],
  },
  {
    id: 28,
    namePt: 'O Espelho',
    nameEn: 'The Mirror',
    textPt: 'Mata um inimigo com o mesmo tipo.',
    textEn: 'Kills an enemy of the same type.',
    category: 'Offense',
    targetScope: 'Foes Only (inimigos)',
    summary:
      'For each Animal touched by the Beam, randomly kills one OTHER living Foe of the exact same species anywhere in the Zone.',
    explanation: [
      'The Mirror turns crowded species waves against themselves. For every non-Wizard actor the Beam touches, The Mirror scans the entire Zone — ignoring Walls and distance — for a DIFFERENT living hostile Animal of that exact same species and kills one of them at random.',
      'Crucially, the actor on the Beam is NOT killed by The Mirror itself; it acts as the "reflection source" to snipe its twin elsewhere in the Zone. And because The Mirror’s victim check strictly requires a Foe ("inimigo"), it will NEVER kill a friendly Animal or a Scarecrow.',
      'Even better, a Friendly Animal standing on the Beam CAN still act as the reflection source! Firing The Mirror through your friendly Ghost or charmed Frog safely snipes a hostile Ghost or Frog anywhere else on the board.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-Wizard actor src stands on tile:
    candidates = all other on-board Foes with same species as src
    if candidates is non-empty:
      pick random victim from candidates
      kill victim (triggers Golden if victim's tile is free)
      mark The Mirror as triggered`,
    revealCondition:
      'Reveals when at least one other same-species Foe elsewhere in the Zone is killed.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbidden below Attack, Password, Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Teleport Other, Time Warp, Expensive Kill, and The Earthquake. Soft-banned above Duplicate and below Polymorph (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'One of only four Wand Effects that strictly checks for Foes ("inimigos") when picking its victim: never kills Friends or Scarecrows.',
      'A Friend on the Beam CAN trigger The Mirror to kill a hostile twin of the same species across the Zone!',
      'Cannot trigger from a Scarecrow because there are never hostile Scarecrows to kill.',
      'If two hostile Frogs stand on the SAME Beam, the first Frog kills the second Frog, so by the time the Beam reaches the second Frog’s tile it is already dead — only one kill occurs.',
    ],
    strategy: [
      'Zone waves almost always spawn pairs of Shrimps, Lizards, Ghosts, Frogs, or Roosters — tag the closest one to instantly erase its twin on the far side of the board.',
      'Keep a charmed Friend alive and shoot The Mirror through it to assassinate incoming reinforcement Frogs from across the Zone.',
    ],
    traceIds: ['eff_o48_28_mirror', 'eff_o51_28_iso_0', 'b1_friendly_eff28_mirror_hit_friendly', 'b1_friendly_eff28_mirror_target_friendly'],
  },
  {
    id: 29,
    namePt: 'Adicional',
    nameEn: 'Additional',
    textPt: 'Bate inimigo quando efeito anterior acontece.',
    textEn: 'Hits an enemy when the previous effect occurs.',
    category: 'Offense',
    targetScope: 'Foes Only (inimigos)',
    summary:
      'Whenever the immediately preceding Effect slot on this Wand triggers — including triggered Beam Modifiers like Reflection or Short Beam — deals 1 damage to a random Foe off the current Beam tile.',
    explanation: [
      'Additional is a chain-reaction follow-up Effect. It watches ONLY the slot directly above it on the same Wand: every time that previous slot triggers during the cast, Additional reaches anywhere across the Zone (ignoring Walls and the Beam) and deals 1 damage to one random on-board Foe.',
      'Even triggered Beam Modifiers (Penetration, Wrap, Reflection, Short Beam) feed Additional directly on every step where they fire! A Reflection Wand with Additional right underneath it fires a separate 1-damage strike on EVERY corner bounce — up to 6+ hits in a single cast!',
      'During the per-tile Beam walk, Additional only excludes the current Beam tile itself (off-beam victims of Fire or Debris are NOT excluded). Additional is strictly Foe-only ("inimigos"): it never hits Friends, Scarecrows, or doorway-queued reinforcement Frogs.',
    ],
    pseudocode: `// Runs on every step/phase where the immediately preceding slot triggered:
if preceding slot did NOT trigger here:
  return not triggered
candidates = all living on-board Foes not standing on exclude_tile (current Beam tile in walk)
if candidates is non-empty:
  pick random target from candidates
  deal 1 damage to target (triggers Golden if lethal)
  mark Additional as triggered`,
    revealCondition:
      'Reveals when the slot immediately above it triggers AND Additional damages at least one eligible Foe.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Never appears in slot 1 (top slot) during generation or slot re-rolls. Forbidden below Instant on the same Wand. Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Strictly Foe-only: skips Friends, Scarecrows, and doorway-queued reinforcement Frogs.',
      'Triggered Beam Modifiers (Penetration, Wrap, Reflection, Short Beam) DO chain into a following Additional on EVERY step where they trigger — Reflection + Additional can machine-gun the entire Zone in one shot!',
      'Purely passive slots (Savings, Golden, Instant, Protect) never fire inside the slot loop, so Additional underneath Savings or Golden cannot trigger unless that slot is replaced by Forget.',
      'If Forget on an unrevealed slot or Identify on an already-revealed slot fizzles right above Additional, Additional does NOT fire.',
      'During the Beam walk, excludes ONLY the current Beam tile (not off-beam Fire/Debris victims), so hitting a lone Foe on the Beam leaves zero targets on that tile, whereas Fire + Additional can double-tap an off-beam Foe!',
    ],
    strategy: [
      'Additional shines directly underneath reliable utility triggers like Strong Right Arm, Build, Collection, or Sleep — turning every utility cast into free global chip damage.',
      'Remember that Additional hits across Walls from anywhere on the board, making it an excellent tool for picking off slippery Ghosts.',
    ],
    traceIds: ['eff_o48_29_add_after_sleep', 'eff_o48_29_add_after_earth', 'b1_friendly_eff29_additional_friendly_only', 'c7a_forget_unrevealed_additional'],
  },
  {
    id: 30,
    namePt: 'Construir',
    nameEn: 'Build',
    textPt: 'Cria uma parede se não separa.',
    textEn: 'Creates a wall if it does not split the room.',
    category: 'Movement & Terrain',
    targetScope: 'Terrain & Doors',
    summary:
      'Places a permanent Wall directly in front of the Wizard in the cast direction, provided doing so does not split the reachable Zone into disconnected regions.',
    explanation: [
      'Build lets you reshape the architecture of a Zone on the fly by sealing the open edge immediately between the Wizard’s tile and the first tile of the Beam. The newly built Wall permanently blocks movement, line-of-sight, and non-Penetration Beams for the rest of the Zone.',
      'To keep every Zone solvable, Build runs a connectivity check before placing the Wall: if adding that Wall would reduce the number of tiles the Wizard can currently walk to (treating purple Locks as impassable), Build refuses to place the Wall and stays hidden.',
      'Notice that the connectivity check only cares about currently reachable tiles — so you CAN place a Wall next to an already-locked vault as long as the rest of the Zone stays connected, and you can build dead-end pockets to feed Hidden Treasure or isolated Walls to feed The Pillar!',
    ],
    pseudocode: `edge = edge directly in front of Wizard in cast direction
if edge is Open:
  before = count of tiles reachable from Wizard over Open edges
  after = count of tiles reachable from Wizard if edge becomes Wall
  if after == before:
    set edge to Wall
    mark Build as triggered`,
    revealCondition:
      'Reveals when a Wall is successfully built directly in front of the Wizard without disconnecting reachable tiles.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Has zero HardBan or SoftBan constraints with any other Effect.',
    quirks: [
      'Treats purple Locks as impassable during its connectivity test — so you cannot seal off the only open corridor around a locked vault, even if a Lock connects the other side.',
      'Creates the Wall AFTER the Beam has already been traced, so the current cast’s Beam still fires down the lane before the Wall snaps shut behind it!',
      'Can construct 3-wall dead ends to enable Hidden Treasure, or freestanding single-segment walls to enable The Pillar.',
    ],
    strategy: [
      'Drop a Wall directly in front of an advancing Frog or Rooster to force it into a massive detour around the Zone.',
      'Pair Build with Debris or Hidden Treasure to manufacture Walls exactly where your other Wands want them.',
    ],
    traceIds: ['eff_o48_30_build', 'eff_o49_30_build_split', 'eff_o55b_30_build_vs_lock'],
  },
  {
    id: 31,
    namePt: 'Demolição',
    nameEn: 'Demolition',
    textPt: 'Destrói a parede.',
    textEn: 'Destroys the wall.',
    category: 'Movement & Terrain',
    targetScope: 'Terrain & Doors',
    summary:
      'Destroys the inner Wall stopping the Beam — as well as EVERY inner Wall the Beam pierced via Penetration OR bounced off via Reflection.',
    explanation: [
      'Demolition smashes through interior stonework to open shortcuts, escape dead ends, and break into locked vaults if one side of the vault is bordered by an ordinary Wall. It only breaks inner Walls; outer Zone borders and purple Locks are completely immune.',
      'When Demolition shares a Wand with Penetration OR Reflection, it shatters EVERY inner Wall the Beam physically struck along its trajectory — whether pierced straight through by Penetration, bounced off at a 90-degree corner by Reflection, or stopped against at the end!',
      'If smashing an inner Wall opens a walkable path from the Wizard to the Zone’s locked Treasure, the game’s auto-unlock rule immediately opens all remaining purple Locks for free!',
    ],
    pseudocode: `for each step i along beam:
  if beam struck an inner Wall leaving step i (stopped, pierced, or reflected):
    set that Wall to Open
    mark Demolition as triggered`,
    revealCondition:
      'Reveals when at least one inner Wall is destroyed (never triggers on outer borders or purple Locks).',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids The Pillar below it on the same Wand (since destroying an isolated Wall removes it before The Pillar could fire). No other HardBan or SoftBan constraints.',
    quirks: [
      'Never breaks purple Locks or the outer perimeter walls of the Zone.',
      'With Penetration OR Reflection, destroys EVERY pierced or bounced inner Wall along the Beam — even if Demolition sits in a higher slot than Penetration or Reflection, because Beam geometry is traced on the pre-Demolition grid.',
      'Breaking a Wall directly into a locked Treasure chamber immediately triggers the auto-unlock law, unlocking all purple Locks without needing a Key!',
      'Runs on step-exit edges after on-tile effects at that step, so Debris still gets to use an intact Wall before Demolition shatters it!',
    ],
    strategy: [
      'Check whether the locked Treasure sits behind at least one ordinary Wall — breaking in with Demolition lets you save the Zone’s Key for the Secret Door!',
      'Open escape loops in claustrophobic Zones 3 and 4 so slow Frogs and Roosters can be kited endlessly.',
    ],
    traceIds: ['eff_o48_31_demolition', 'eff_o49_31_demo_wall', 'eff_o49_31_demo_lock', 'c12a_penetration_demolition_2walls', 'c12c_demolition_before_penetration_2walls'],
  },
  {
    id: 32,
    namePt: 'A Saída',
    nameEn: 'The Exit',
    textPt: 'Mova a porta aqui.',
    textEn: 'Moves the door here.',
    category: 'Movement & Terrain',
    targetScope: 'Terrain & Doors',
    summary:
      'When the Beam touches an outer border wall anywhere along its path (including via Reflection or Wrap) at a different edge than the current Exit, relocates the Zone’s Exit Door to the last outer border touched.',
    explanation: [
      'The Exit lets you summon the Exit Door straight to wherever you want to leave. Whenever the Beam contacts any outer border wall — whether stopping against it, bouncing off it with Reflection, or crossing it with Wrap — the Zone’s Exit Door relocates to the LAST outer border edge touched along the Beam.',
      'If a Reflection Beam bounces off multiple outer walls and then stops against an interior Wall, The Exit STILL triggers and moves the Exit Door to the last outer border edge the Beam bounced off!',
      'If that last outer edge is already where the Exit Door sits, nothing moves and The Exit stays hidden.',
    ],
    pseudocode: `if beam touched at least one outer border side (stop, bounce, or wrap):
  (pos, side) = beam.last_outer
  new_exit = Door(side, coordinate along side)
  if new_exit != current_exit:
    current_exit = new_exit
    mark The Exit as triggered`,
    revealCondition:
      'Reveals when the Beam touches an outer border wall and moves the Exit Door to a new position.',
    samplingNotes:
      'Unique across the five active Wands (maximum 1 copy per Game). Has zero HardBan or SoftBan constraints with any other Effect.',
    quirks: [
      'Uses the LAST outer border edge touched anywhere along the Beam — including Reflection bounces and Wrap crossings, even if the Beam later ends against an interior Wall!',
      'Does not trigger or reveal if that last outer edge is already the current Exit Door.',
      'Unlike the Artifact "The Exit" upgrades on Escape Cloak (+59) and Trash Rod (+74) (which move the Exit to the border nearest the Wizard), this Wand Effect moves the Exit to the last outer wall touched by the Beam.',
    ],
    strategy: [
      'Pull the Exit Door right next to you in Zone 5 for an immediate Victory, or move it close to the locked Treasure so you can grab the loot and escape in one turn.',
      'Keep in mind that moving the Exit Door also determines which outer edge becomes your Entrance Door in the next Zone!',
    ],
    traceIds: ['eff_o48_32_exit_move', 'eff_o49_32_exit_inner_wall', 'eff_o49_32_exit_outer', 'eff_o50_32_exit_clean'],
  },
  {
    id: 33,
    namePt: 'Os Espinhos',
    nameEn: 'Thorns',
    textPt: 'Faz espinhos em espaços sem paredes.',
    textEn: 'Creates thorns in spaces with no walls.',
    category: 'Movement & Terrain',
    targetScope: 'Terrain & Doors',
    summary:
      'Places floor Thorns on every unoccupied Beam tile that has all four edges completely open; anyone who later steps onto Thorns takes 1 damage and clears them.',
    explanation: [
      'Thorns turns wide-open interior tiles into a minefield. Along the Beam, any tile that has zero bordering Walls, Locks, or outer edges — and is currently empty of both Thorns and actors — sprouts a patch of sharp Thorns.',
      'The next actor to step onto a Thorns tile takes 1 damage and clears the Thorns. That applies to EVERYONE: Foes, Friends, reinforcement Frogs entering the board, and the Wizard (including via walking, Teleport, or Permutation Sphere!).',
      'Just like Toxic, each Thorns tile remembers which Wand created it. If an Animal steps on Thorns turns later and dies, and that originating Wand carries Golden, the kill drops an extra Treasure and reveals Golden on that Wand.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if all 4 edges of tile are Open and tile has no Thorns and no actor stands on tile:
    place Thorns on tile (tagged with this Wand)
    mark Thorns as triggered

// Whenever any actor enters a tile with Thorns:
clear Thorns on tile
deal 1 damage to actor (if non-Wizard dies, trigger Golden on originating Wand)`,
    revealCondition:
      'Reveals when at least one empty, completely wall-free Beam tile receives Thorns.',
    samplingNotes:
      'Unique across the five active Wands (maximum 1 copy per Game). Forbids Teleport Other and Time Warp below it on the same Wand. Soft-banned with Explosion in either order (1 in 3 chance to pass). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Because outer perimeter tiles always border at least one outer wall, Thorns can ONLY ever be placed inside the inner 3x3 region of the 5x5 board.',
      'Never places Thorns underneath an Animal or Scarecrow already standing on a Beam tile.',
      'Remembers the originating Wand so a delayed Thorns kill turns later triggers and reveals Golden on that Wand!',
      'Teleporting an Animal onto Thorns via Teleport Other does NOT trigger the Thorns, whereas swapping via Permutation Sphere triggers Thorns in BOTH directions.',
    ],
    strategy: [
      'Lay Thorns along central lanes that chasing Foes are forced to walk through — every single tile softens Lizards for melee or kills Shrimps and Ghosts automatically.',
      'Always map your own escape path before scattering Thorns so you never trap yourself behind self-damage.',
    ],
    traceIds: ['eff_o48_33_thorns', 'eff_o48_33_step_thorns', 'eff_o49_33_wiz_step_thorns', 'c8_thorns_occupied_tile', 'c10a_golden_thorns_delayed_kill'],
  },
  {
    id: 34,
    namePt: 'Poupança',
    nameEn: 'Savings',
    textPt: 'Essa varinha pode acomodar cargas adicionais.',
    textEn: 'This wand can hold additional charges.',
    category: 'Economy & Wand Meta',
    targetScope: 'Wands & Charges',
    summary:
      'Passive. Allows this Wand to accumulate up to 6 Charges instead of capping at 1 whenever recharged by Zone exits, Energy, or Recharge Lantern.',
    explanation: [
      'Normally, every active Wand holds at most 1 Charge: if you leave a Zone without casting it, the Zone-exit recharge goes to waste. Savings removes that bottleneck, allowing the Wand to bank up to 6 Charges (its base Charge plus 5 extra).',
      'Savings triggers automatically whenever the Wand is recharged while it already holds at least 1 Charge — whether by stepping through an Exit Door, entering a Secret Zone, receiving Energy from another Wand, or being targeted by Recharge Lantern.',
      'As a bonus detection trick, simply selecting Recharge Lantern highlights every rechargeable Wand in your active tray, which immediately reveals the Savings slot on any charged Savings Wand with fewer than 6 Charges!',
    ],
    pseudocode: `// Passive modifier checked whenever this Wand is recharged:
if wand.charges == 0:
  wand.charges = 1
else if wand has Savings and wand.charges < 6:
  wand.charges += 1
  reveal Savings on this Wand`,
    revealCondition:
      'Reveals when this Wand gains a Charge while already holding at least 1 Charge (or when Recharge Lantern is used while this Wand has 1 to 5 Charges).',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Has zero HardBan or SoftBan constraints with any other Effect.',
    quirks: [
      'Hard-capped at 6 Charges maximum across all recharge sources (Zone exit, Energy, and Recharge Lantern — including Recharge Lantern +16 Savings, which takes 4->6 and 5->6).',
      'If a Wand with Savings is at 0 Charges when you exit a Zone, recharging it from 0 to 1 does NOT reveal Savings yet; you must leave it charged across a Zone exit (or recharge it while charged) to reveal it.',
      'Does not count as a triggered slot inside the cast loop, so Additional placed directly below Savings will never trigger.',
    ],
    strategy: [
      'Hold off on casting a promising Wand through Zone 1 — if it climbs to 2 Charges on entering Zone 2, you have discovered a Savings engine you can stockpile for Zones 4 and 5.',
      'Pair a Savings Wand carrying strong combat or treasure Effects with Energy or Recharge Lantern to build a 6-Charge powerhouse.',
    ],
    traceIds: ['eff_o48_34_energy_sav_1', 'eff_o49_34_cap_5to6', 'b1_eff34_savings_cap_zone_exit', 'b2_eff34_cap_5_6_7_8_9_exit', 'd_art2_upg16_savings_on_sav4'],
  },
  {
    id: 35,
    namePt: 'Coleção',
    nameEn: 'Collection',
    textPt: 'Toma o tesouro.',
    textEn: 'Takes the treasure.',
    category: 'Economy & Wand Meta',
    targetScope: 'Items & Economy',
    summary:
      'Immediately collects every floor Item along the Beam — including Keys, Gems, Potions, Books, and Chests.',
    explanation: [
      'Collection vacuums up every floor Item touched by the Beam from across the Zone. Despite saying "tesouro", it collects ALL five floor Item types — Keys as well as Gems, Potions, Books, and Chests.',
      'Collection pairs wonderfully with Penetration: firing straight through purple Locks into a locked vault scoops up the locked Treasure remotely AND automatically unlocks every Lock in the Zone — letting you keep the Zone’s Key for the Secret Door!',
      'Collecting a Book via Collection reveals a random Wand slot immediately during the cast, rather than waiting until after the Animal turn phase as walking onto a Book does.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if floor Item sits on tile:
    collect Item immediately (Book reveals right away; locked Treasure opens all Locks)
    mark Collection as triggered`,
    revealCondition:
      'Reveals when the Beam collects at least one floor Item.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Duplicate below it on the same Wand. Forbidden below Teleport Other, Time Warp, Lost Treasure, Hidden Treasure, The Pillar, and Golden. Soft-banned above Goliath and below Polymorph (1 in 3 chance).',
    quirks: [
      'Collects Keys in addition to the four Treasure types (Gems, Potions, Books, and Chests).',
      'Because Collection is hard-banned below all four Treasure-spawning Effects (Lost Treasure, Hidden Treasure, The Pillar, Golden), a single Wand can never both spawn and immediately vacuum a Treasure in one cast (though Collection ABOVE them can!).',
      'Grabbing a locked Treasure remotely through Penetration unlocks all purple Locks right away.',
      'If a Book is collected by Collection, its random slot reveal happens immediately — even before lower slots on the same Wand run!',
    ],
    strategy: [
      'Use Collection to snatch Gems, Chests, and Keys out of dangerous corners without walking into a pack of Foes.',
      'With Penetration, steal the locked Treasure first and then pick up the Zone’s Key afterward so the Key is banked straight toward the 5-Key Secret Door.',
    ],
    traceIds: ['eff_o48_35_collection'],
  },
  {
    id: 36,
    namePt: 'Tesouro Perdido',
    nameEn: 'Lost Treasure',
    textPt: 'Se o raio não toca animais, faz tesouro.',
    textEn: 'If the beam touches no animals, creates treasure.',
    category: 'Economy & Wand Meta',
    targetScope: 'Items & Economy',
    summary:
      'If zero Animals or Scarecrows stood anywhere along the Beam when you cast, spawns an extra Treasure on the Beam’s final tile.',
    explanation: [
      'Lost Treasure rewards firing cleanly into empty space. Before any slots run, the game checks whether any non-Wizard actor is standing on the Beam. If the entire Beam is empty of Animals and Scarecrows, Lost Treasure spawns a fresh Treasure from the Zone’s extra Treasure bag onto the Beam’s final tile.',
      'Like every Treasure generator, it requires the destination tile to have no existing floor Item and the Zone to be under its shared cap of 10 extra Treasures spawned.',
      'Remember that the "no animals" check is snapshotted BEFORE slots execute — so even if an earlier slot killed an Animal on the Beam, Lost Treasure still remembers the Beam touched an Animal and will not spawn.',
    ],
    pseudocode: `if beam had ZERO non-Wizard actors before the cast:
  end = beam.end_tile
  if end exists and end has no floor Item and extra_treasures_spawned < 10:
    pop next Treasure from extra_deck (Gem, Potion, Book, or Chest)
    spawn Treasure on end
    extra_treasures_spawned += 1
    mark Lost Treasure as triggered`,
    revealCondition:
      'Reveals when an animal-free Beam successfully spawns an extra Treasure on an empty final tile.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Part of the six-Effect treasure-economy clique: mutually hard-banned with Energy, Duplicate, Hidden Treasure, The Pillar, and Golden. Also forbids Teleport Other, Polymorph, Time Warp, and Collection below it. Soft-banned with Teleport in either order (1 in 3 chance).',
    quirks: [
      'Checks whether any Animal or Scarecrow was on the Beam BEFORE the cast’s slots ran — killing or warping an Animal in an earlier slot does not satisfy Lost Treasure.',
      'Counts Friends and Scarecrows as Animals: firing through a Friend or Scarecrow prevents Lost Treasure from spawning.',
      'Cannot spawn if a floor Item is already sitting on the Beam’s final tile, or if 10 extra Treasures have already spawned in the current Zone.',
    ],
    strategy: [
      'Lost Treasure is the easiest reliable score and resource printer in the game: fire it down an empty corridor in every Zone before leaving to collect free Gems, Potions, Books, and Chests.',
      'Pair it with Energy or Recharge Lantern to print up to 10 extra Treasures per Zone (just watch the reinforcement Frog countdown!).',
    ],
    traceIds: ['eff_o48_36_lost_treasure'],
  },
  {
    id: 37,
    namePt: 'Tesouro Escondido',
    nameEn: 'Hidden Treasure',
    textPt: 'Com três paredes, faz tesouro.',
    textEn: 'With three walls, creates treasure.',
    category: 'Economy & Wand Meta',
    targetScope: 'Items & Economy',
    summary:
      'Spawns an extra Treasure on every Beam tile that is surrounded on exactly three sides by Walls, Locks, or outer borders.',
    explanation: [
      'Hidden Treasure rewards shooting into dead-end alcoves. It inspects every tile along the Beam and counts how many of its four sides are blocked (counting interior Walls, purple Locks, and outer board borders equally). Any tile with exactly three blocked sides receives an extra Treasure.',
      'Normally a straight Beam can only enter a dead-end alcove on its final tile, since three sides are walled. However, with Penetration, a single Beam can pierce through multiple three-walled alcoves — including a locked vault — and drop a Treasure in each one!',
      'Each spawned Treasure requires the tile to have no existing Item and respects the Zone’s 10-extra-Treasure cap.',
    ],
    pseudocode: `for each tile in beam.tiles:
  blocked_sides = count of edges around tile that are Wall, Lock, or outer border
  if blocked_sides == 3 and tile has no floor Item and extra_treasures_spawned < 10:
    pop next Treasure from extra_deck
    spawn Treasure on tile
    extra_treasures_spawned += 1
    mark Hidden Treasure as triggered`,
    revealCondition:
      'Reveals when at least one three-walled Beam tile receives an extra Treasure.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Part of the six-Effect treasure-economy clique: mutually hard-banned with Energy, Duplicate, Lost Treasure, The Pillar, and Golden. Also forbids Teleport Other, Polymorph, Time Warp, and Collection below it. Soft-banned with Teleport in either order (1 in 3 chance).',
    quirks: [
      'Counts interior Walls, purple Locks, AND outer board borders toward the 3-wall total (so a corner tile with one extra interior Wall qualifies!).',
      'Requires EXACTLY 3 blocked sides — a 4-walled tile (such as a fully locked treasure vault before Penetration opens it) does NOT trigger Hidden Treasure.',
      'Stops spawning once the Zone reaches its 10-extra-Treasure cap.',
    ],
    strategy: [
      'Scan every new Zone for corners with an extra interior Wall or dead-end alcoves — Hidden Treasure works even if an Animal is standing in the alcove!',
      'Use Build to add a third Wall around an open corner tile and manufacture your own Hidden Treasure pocket.',
    ],
    traceIds: ['eff_o48_37_hidden_treasure', 'c1_cap10_hidden_treasure'],
  },
  {
    id: 38,
    namePt: 'O Pilar',
    nameEn: 'The Pillar',
    textPt: 'Faz tesouro atrás da parede isolada.',
    textEn: 'Creates treasure behind an isolated wall.',
    category: 'Economy & Wand Meta',
    targetScope: 'Items & Economy',
    summary:
      'Whenever the Beam hits or pierces a freestanding isolated inner Wall segment, spawns an extra Treasure on the tile directly behind it.',
    explanation: [
      'An isolated Wall ("parede isolada") is a single interior Wall segment floating completely on its own — neither of its two corner endpoints touches any other Wall, any purple Lock, or the outer border of the board.',
      'Whenever your Beam ends against an isolated inner Wall — or pierces right through one using Penetration — The Pillar spawns an extra Treasure on the tile immediately on the far side of that Wall (assuming that tile is item-free and the Zone is below the 10-extra-Treasure cap).',
      'If Penetration carries the Beam through two isolated Walls in a single shot, The Pillar spawns a Treasure behind each of them!',
    ],
    pseudocode: `// An inner Wall is isolated iff both of its grid vertices have degree == 1
// (no other Wall, Lock, or outer border edge meets either endpoint).
for each step i along beam:
  if beam pierced an isolated inner Wall leaving step i:
    behind = tile on the far side of that Wall
    spawn extra Treasure on behind (if item-free and below 10-cap)
    if spawned: mark The Pillar as triggered
if beam ended facing an isolated inner Wall:
  behind = tile on the far side of that Wall
  spawn extra Treasure on behind (if item-free and below 10-cap)
  if spawned: mark The Pillar as triggered`,
    revealCondition:
      'Reveals when an extra Treasure is successfully spawned behind an isolated inner Wall.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Part of the six-Effect treasure-economy clique: mutually hard-banned with Energy, Duplicate, Lost Treasure, Hidden Treasure, and Golden. Also forbids Collection below it, and is forbidden below Demolition.',
    quirks: [
      'Both endpoints of the Wall segment must touch ZERO other Walls, Locks, or outer borders — even a Lock meeting one endpoint disqualifies it until the Lock is opened!',
      'Triggers behind EVERY isolated inner Wall struck by the Beam: beam-end walls, walls pierced by Penetration, walls bounced off by Reflection, AND even a freshly isolated wall built directly in front of the Wizard by Build!',
      'Opening all purple Locks in a Zone can turn a previously touching Wall into an isolated Wall!',
    ],
    strategy: [
      'Zones 1 and 2 have sparse Wall layouts where single freestanding Walls appear often — look for them whenever testing unidentified Wands.',
      'You can create an isolated Wall yourself with Build (in an open area) or Demolition (by knocking out the neighboring Walls attached to a segment)!',
    ],
    traceIds: ['eff_o48_38_pillar', 'c12b_penetration_pillar_isolated'],
  },
  {
    id: 39,
    namePt: 'Dourado',
    nameEn: 'Golden',
    textPt: 'Quando um animal morre, faz tesouro.',
    textEn: 'When an animal dies, creates treasure.',
    category: 'Economy & Wand Meta',
    targetScope: 'Items & Economy',
    summary:
      'Passive. Every Animal or Scarecrow killed by this Wand — including delayed kills from its Thorns or Toxic — drops an extra Treasure on its tile.',
    explanation: [
      'Golden turns combat into a goldmine. Whenever an Effect on this Wand kills any non-Wizard actor (whether via Attack, Fire, Explosion, an instant-kill Effect, or even a lethal Polymorph), an extra Treasure pops out of the Zone’s extra Treasure bag onto the dead actor’s tile.',
      'Even better, Golden tracks delayed kills! If a Wand has both Golden and Thorns or Golden and Toxic, the Thorns tile and the poison status remember their parent Wand: when an Animal dies to those Thorns or Toxic turns later, Golden STILL drops a Treasure and reveals itself!',
      'As with all extra Treasures, a drop only appears if the dead actor’s tile has no floor Item already and the Zone has not hit its shared 10-extra-Treasure cap.',
    ],
    pseudocode: `// Passive modifier active for all kills caused by this Wand
// (including delayed kills from Thorns or Toxic created by this Wand):
on non-Wizard actor death caused by this Wand at tile:
  if tile has no floor Item and extra_treasures_spawned < 10:
    pop next Treasure from extra_deck
    spawn Treasure on tile
    extra_treasures_spawned += 1
    reveal Golden on this Wand`,
    revealCondition:
      'Reveals the first time a kill caused by this Wand (immediate or delayed via Thorns/Toxic) actually drops a Treasure.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Never appears in slot 5 (bottom slot) during fresh Wand generation. During slot re-rolls (Forget, Haruspex +2, Trash Rod +73, or Animal Wand Forget), Golden can appear in slots 1–4 ONLY if slot 5 currently holds one of the 19 qualifying damage/kill Effects (all combat Effects except Rooster Death). Part of the six-Effect treasure-economy clique: mutually hard-banned with Energy, Duplicate, Lost Treasure, Hidden Treasure, and The Pillar. Also forbids Collection below it.',
    quirks: [
      'Triggers on delayed kills from Thorns and Toxic placed by the Golden Wand, even many turns later!',
      'Killing a Rooster with a Golden Wand drops only ONE Treasure (not two), since the tile can only hold one Item — and because Roosters already drop Treasure, killing a Rooster on an empty tile still reveals Golden if the Wand caused the kill!',
      'If a Golden Wand kills an Animal standing on top of an existing Item (or after 10 extra Treasures have spawned in the Zone), no Treasure drops and Golden does NOT reveal.',
    ],
    strategy: [
      'Golden combined with an area killer like Attack, Fire, Explosion, or The Earthquake is one of the strongest Score and Gem generators in Cinco Paus.',
      'Before killing an Animal with a Golden Wand, lure it off any floor Item so its Treasure drop is not wasted.',
    ],
    traceIds: ['eff_o48_39_golden', 'c1_cap9_golden', 'c1_cap10_golden', 'c10a_golden_thorns_delayed_kill', 'c10b_golden_toxic_delayed_kill'],
  },
  {
    id: 40,
    namePt: 'Penetração',
    nameEn: 'Penetration',
    textPt: 'O raio continua pela parede.',
    textEn: 'The beam continues through the wall.',
    category: 'Beam Modifier',
    targetScope: 'Beam Geometry',
    summary:
      'Lets the Beam pass straight through inner Walls and purple Locks instead of stopping, though you still cannot cast directly into a Wall right in front of the Wizard.',
    explanation: [
      'Penetration lets your Beams ignore interior Walls and purple Locks once they leave the Wizard’s tile. The Beam still stops at the outer edges of the 5x5 board (unless paired with Wrap) and still obeys Short Beam.',
      'One important limitation catches many players off guard: every Wand cast in Cinco Paus requires the edge immediately in front of the Wizard to be open. Even with Penetration, you cannot fire directly through a Wall touching your current tile — you need at least one open step in front of you first.',
      'Penetration unlocks some of the best synergies in the game: reaching locked vaults with Collection, Teleport, or Teleport Other, smashing multiple inner Walls in one cast with Demolition, and triggering The Pillar behind pierced isolated Walls.',
    ],
    pseudocode: `// Evaluated during Beam propagation after leaving Wizard's tile:
if next edge is an inner Wall or Lock (not outer border):
  pierce straight through onto the next tile
  record pierced wall for Demolition and The Pillar
  mark Penetration as used (reveals Penetration)`,
    revealCondition:
      'Reveals only when the Beam actually pierces at least one inner Wall or purple Lock.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Cannot share a Wand with Reflection in either order. Has no other HardBan or SoftBan constraints.',
    quirks: [
      'Cannot initiate a cast directly into a Wall or Lock immediately adjacent to the Wizard — the first step out of the Wizard’s tile must always be open.',
      'Pierces BOTH regular inner Walls and purple Locks.',
      'Because Beam propagation runs before slot Effects, Penetration works identically whether it sits in slot 1 or slot 5.',
      'Never appears alongside Reflection on the same Wand (in engine priority, Reflection would outrank Penetration if forced together).',
    ],
    strategy: [
      'Combine Penetration with Collection, Teleport, or Teleport Other to steal locked Treasures through purple Locks and save Keys for the Secret Door.',
      'Keep a Penetration Wand around in Zones 3 and 4, where heavy Wall density otherwise shuts down most Beams.',
    ],
    traceIds: ['beam_o45_pen_slot0', 'beam_o45_pen_slot4', 'beam_o45_pen_unused', 'beam_o51_40_adj_wall'],
  },
  {
    id: 41,
    namePt: 'Envolver',
    nameEn: 'Wrap',
    textPt: 'O raio continua do outro lado.',
    textEn: 'The beam continues from the other side.',
    category: 'Beam Modifier',
    targetScope: 'Beam Geometry',
    summary:
      'When the Beam reaches an outer border wall, it wraps around to continue from the opposite side of the board — stopping before re-entering the Wizard or any visited tile.',
    explanation: [
      'Wrap turns the 5x5 board into a cylinder along your firing axis. When the Beam reaches the far outer border, it emerges on the opposite side of the same row or column and keeps going until it hits an inner Wall, an outer wall loop, or the Wizard’s own tile.',
      'Crossing an outer border via Wrap STILL counts as touching that outer wall for Earth Heal, Strong Right Arm, Energy, and Left Root! However, it does NOT count as ending at that outer wall for The Exit.',
      'Wrap stops strictly before re-entering the Wizard’s tile or any tile already visited by the Beam, so a Wrap Beam can never hit the Wizard directly (though Explosion at the end tile right behind the Wizard certainly can!).',
    ],
    pseudocode: `// Evaluated during Beam propagation when hitting an outer border:
opposite = tile on opposite border in same row/column
record touched_outer[dir] = true   // triggers Effects 16..=19!
if opposite is Wizard or already visited:
  stop Beam (Wrap is NOT revealed)
else:
  continue Beam from opposite
  mark Wrap as used (reveals Wrap)`,
    revealCondition:
      'Reveals only when the Beam wraps across an outer border onto an unvisited non-Wizard tile.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Cannot share a Wand with Reflection in either order. Has no other HardBan or SoftBan constraints.',
    quirks: [
      'Touching the outer border while wrapping STILL triggers Earth Heal (South), Strong Right Arm (East), Energy (North), and Left Root (West)!',
      'If the Wizard stands directly against the opposite outer edge (so wrapping would land straight on the Wizard’s tile), the Beam stops without stepping onto the Wizard — and Wrap stays UNREVEALED!',
      'Like Penetration, you still cannot fire directly into an outer wall immediately behind or beside the Wizard.',
      'A Wrap Beam paired with Penetration along a clear row or column traverses all four other tiles in that line, ending directly behind the Wizard (careful with Explosion!).',
    ],
    strategy: [
      'Fire away from a pursuing Foe down an open lane to wrap around the Zone and hit it in the back — or even kill it with Exact Target if the Beam ends right on its tile behind you.',
      'Watch out for Left Root or Explosion on a Wrap Wand: wrapping all the way around can end one tile behind the Wizard and catch you in your own blast.',
    ],
    traceIds: ['beam_o45_wrap_full', 'beam_o45_wrap_blocked', 'beam_o51_41_adj_border', 'beam_o51_41_wrap_17'],
  },
  {
    id: 42,
    namePt: 'Reflexão',
    nameEn: 'Reflection',
    textPt: 'O raio gira na esquina.',
    textEn: 'The beam turns at a corner.',
    category: 'Beam Modifier',
    targetScope: 'Beam Geometry',
    summary:
      'Whenever the Beam hits a blocked edge at a true L-corner (exactly one perpendicular side open), it turns 90 degrees and keeps traveling.',
    explanation: [
      'Reflection bends your Beams around corners like light bouncing down a hallway. When the Beam hits any Wall, purple Lock, or outer border, it checks the two edges perpendicular to its direction of travel: if EXACTLY ONE of them is open, the Beam makes a 90-degree turn and keeps going.',
      'If BOTH perpendicular sides are open (a T-junction), or BOTH are blocked (a dead end), the Beam stops right there. Reflection can chain multiple turns in a single shot, snaking all the way around the perimeter of a sparse Zone!',
      'Bouncing off an outer border still counts as touching that outer border for Earth Heal, Strong Right Arm, Energy, and Left Root — meaning a single Reflection shot can trigger two or three outer-wall Effects at once!',
    ],
    pseudocode: `// Evaluated first whenever Beam hits a Wall, Lock, or outer border:
[left, right] = edges perpendicular to current travel direction
if exactly one of {left, right} is Open and in bounds:
  if blocked edge was an outer border:
    record touched_outer[dir] = true   // triggers Effects 16..=19!
  mark Reflection as used (reveals Reflection)
  if next tile in open direction is Wizard or already visited:
    stop Beam
  else:
    turn into that direction and continue`,
    revealCondition:
      'Reveals whenever the Beam takes at least one 90-degree L-corner turn (even if the tile right after the turn is already visited or the Wizard).',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Mutually hard-banned (either order) with both Penetration and Wrap. No other HardBan or SoftBan constraints.',
    quirks: [
      'Turns ONLY at an L-corner (1 perpendicular edge open, 1 blocked) — stops at T-junctions and dead ends.',
      'Visited states are tracked per (tile, direction), so a reflected Beam CAN cross an earlier Beam tile perpendicularly (hitting any Animal there a second time!) while still stopping before repeating the same direction or re-entering the Wizard.',
      'Bouncing off outer walls triggers Earth Heal, Strong Right Arm, Energy, Left Root, AND The Exit along the way, while bouncing off inner walls triggers Demolition and The Pillar!',
      'When Additional sits directly below Reflection, EVERY corner bounce triggers a separate Additional strike — up to 6+ hits in a single cast!',
      'At an L-corner, Fire and Debris both inspect the inside corner tile from two perpendicular Beam tiles, hitting an Animal there TWICE for 2 damage!',
      'Duplicate uses the Beam’s local post-Reflection direction at every tile, rotating its copy axis 90 degrees after each turn.',
    ],
    strategy: [
      'In open Zones like Zone 1, fire along an outer wall into a corner to send the Beam curling around all four borders, sweeping Animals and triggering border Effects effortlessly.',
      'Pair Reflection with Fire or Debris to double-hit 2-Health Lizards or soften Frogs tucked into corners.',
    ],
    traceIds: ['beam_o45_refl_outer_loop', 'beam_o45_refl_T', 'beam_o45_refl_U', 'syn_o50b_42_outer_walls', 'c13a_reflection_fire_corner', 'c13b_reflection_debris_corner'],
  },
  {
    id: 43,
    namePt: 'Raio Curto',
    nameEn: 'Short Beam',
    textPt: 'O raio termina quando toca um animal.',
    textEn: 'The beam ends when it touches an animal.',
    category: 'Beam Modifier',
    targetScope: 'Beam Geometry',
    summary:
      'Stops the Beam on the first tile containing a living Animal or Scarecrow, revealing itself only when it actually shortens the Beam.',
    explanation: [
      'Normally, Beams in Cinco Paus pass right through Animals all the way to a Wall or outer border. Short Beam changes that: the moment the Beam reaches any tile occupied by a non-Wizard actor, the Beam terminates right on that tile.',
      'This is both a curse and a huge blessing. While it keeps you from piercing through multiple Foes in a line (or reaching an outer border behind a Foe), it turns every single Animal into the Beam’s final tile — making Exact Target an unconditional instant kill and letting you drop Explosion right on top of a Foe anywhere in the open!',
      'Following a v1.10 rule fix, Short Beam ONLY reveals itself when the Beam would actually have continued onto another unvisited tile past that Animal. Shooting an Animal backed directly against a Wall does not shorten the Beam, so Short Beam stays hidden.',
    ],
    pseudocode: `// Checked on each tile during Beam propagation (after StopBeams check):
if non-Wizard actor stands on current tile:
  if the Beam would otherwise advance onto a new unvisited tile:
    mark Short Beam as used (reveals Short Beam)
    stop Beam on current tile`,
    revealCondition:
      'Reveals only when stopping on a non-Wizard actor actually prevented the Beam from advancing onto a new unvisited tile (v1.10 rule).',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Mutually hard-banned (either order) with Odd and Even. Has no other HardBan or SoftBan constraints.',
    quirks: [
      'Official v1.10 rule: if the Animal is already standing on the last tile before a Wall or outer border (or if a Streak Animal has the Stop Beams Trait), Short Beam did not shorten the Beam and stays UNREVEALED.',
      'Stops on Friends and Scarecrows too — your own Scarecrow will block a Short Beam shot.',
      'Combined with Exact Target, kills the first Animal hit anywhere on the board regardless of Walls behind it!',
      'Combined with Explosion on an adjacent Animal, detonates right next to the Wizard — hitting the Wizard for 1 damage!',
    ],
    strategy: [
      'A Wand holding both Short Beam and Exact Target is a premier instant-kill weapon against Frogs and Roosters in open space.',
      'Use Short Beam + Explosion carefully: aim at Foes at least two tiles away so the detonation never clips the Wizard.',
    ],
    traceIds: ['beam_o45_short_stop', 'beam_o45_short_no_animal', 'beam_o45_short_last_tile', 'beam_o48_short_exact_last'],
  },
  {
    id: 44,
    namePt: 'Instante',
    nameEn: 'Instant',
    textPt: 'Move de novo.',
    textEn: 'Move again.',
    category: 'Defense & Utility',
    targetScope: 'Wizard',
    summary:
      'Passive. When at least one real Animal would actually act on this turn after casting, skips the Animal turn phase and reinforcement timer so you act again immediately.',
    explanation: [
      'Instant gives the Wizard a free turn after casting. As soon as all five slots on the Wand finish resolving, if at least one non-Scarecrow Animal would actually take an action on the upcoming turn, the game skips the entire Animal turn phase and freezes the Zone’s reinforcement countdown, handing control right back to you.',
      'Notice the exact action condition: solo Scarecrows, newly spawned Animals (from New Shrimp or Duplicate), completely walled-in Animals with zero open edges, and inactive sleeping Animals (far from the Wizard/Scarecrow and not poisoned, or just put to sleep on this cast) do NOT trigger Instant! If no Animal can act, Instant stays hidden and the reinforcement timer ticks down by 1.',
      'By contrast, an awake Animal with at least one open edge (even if blocked by an ally), a queued reinforcement Frog about to enter, any poisoned Animal (even while asleep!), or a pre-existing sleeping Foe standing open-adjacent to the Wizard or Scarecrow (about to wake up) ALL trigger Instant.',
    ],
    pseudocode: `// Checked at end of cast (after all 5 slots and Wizard Toxic tick):
if this Wand has Instant and any non-Scarecrow Animal (not skipped this turn) can act
   (entering, poisoned, pre-asleep Foe adjacent to Wizard/Scarecrow, or awake with a passable edge):
  reveal Instant on this Wand
  check 5-Gem modal
  skip Animal turn phase and reinforcement counter!`,
    revealCondition:
      'Reveals when the cast finishes with at least one non-Scarecrow Animal that would act on this turn.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids Additional below it on the same Wand (since Instant is passive). No other HardBan or SoftBan constraints.',
    quirks: [
      'Does NOT trigger or reveal when only a Scarecrow, only newly spawned Animals (New Shrimp/Duplicate), only completely walled-in Animals, or only inactive/just-slept Animals remain!',
      'If a Wand has both Sleep and Instant and puts the last awake Foes to sleep on that cast, Instant fizzles and stays hidden because no Animal can act on that turn.',
      'If the Wand also carries Protect, Protect’s shield stays armed across the Instant free turn and protects you on the NEXT Animal phase!',
      'Skips the Animal phase, Wizard Toxic tick, and reinforcement Frog countdown whenever at least one non-Scarecrow Animal can actually act (the same condition applies to Recharge Lantern +23 and Trash Rod +78).',
    ],
    strategy: [
      'Instant turns dangerous Wands into risk-free setups: soften a Foe and step away, Teleport onto a Chest and walk straight out the Exit Door, or cast Sleep/Build without letting other Foes advance.',
      'Combine Instant with Strong Right Arm to arm your melee instant-kill and immediately bump an adjacent Frog or Rooster on the same tempo beat.',
    ],
    traceIds: ['eff_o48_44_instant', 'eff_o49_44_instant_frog', 'c11_protect_plus_instant'],
  },
  {
    id: 45,
    namePt: 'Proteger',
    nameEn: 'Protect',
    textPt: 'Reflete ataques na próxima ação.',
    textEn: 'Reflects attacks on the next action.',
    category: 'Defense & Utility',
    targetScope: 'Wizard',
    summary:
      'Passive. Shields the Wizard during the next Animal turn phase, taking zero damage from adjacent melee attacks and reflecting 1 damage back onto every attacker.',
    explanation: [
      'Protect wraps the Wizard in a counter-attacking barrier for the upcoming Animal phase. Whenever any adjacent Foe tries to melee-strike the Wizard, the Wizard takes zero damage and the attacker immediately takes 1 reflected damage instead.',
      'Protect reflects ALL melee attacks aimed at the Wizard during that single Animal phase — if three Foes surround you and all three swing, all three eat 1 reflected damage while you walk away untouched!',
      'If Protect shares a Wand with Instant, the shield is not wasted on the skipped turn: it stays armed right through your Instant free action and activates on the next real Animal turn phase.',
    ],
    pseudocode: `// At end of cast:
arm Wizard Protect shield (linked to this Wand)

// During the next Animal turn phase (persists across Instant):
when a Foe melee-attacks the Wizard while Protect is armed:
  Wizard takes 0 damage
  deal 1 reflected damage to the attacking Foe
  mark shield as reflected
after Animal turn phase:
  clear Protect shield
  if shield reflected >= 1 attack:
    reveal Protect on the linked Wand`,
    revealCondition:
      'Reveals only when the shield actually reflects at least one melee attack against the Wizard.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Has zero HardBan or SoftBan constraints with any other Effect.',
    quirks: [
      'Persists across Instant-skipped turns until the next real Animal phase runs.',
      'Takes priority over Escape Cloak: if both Wand Protect and Escape Cloak would apply on the same turn, Wand Protect handles the reflection so your Escape Cloak is NOT consumed!',
      'Only reflects MELEE attacks from Foes — does NOT block your own Explosion, floor Thorns, Wizard Toxic, or hostile Streak Animal Wands (like Wand Attack or Wand Sleep).',
      'In Streak Games, Protect reflects the attacker’s ACTUAL strike damage — so a Foe with First Strike Double eats 2 reflected damage back (spending its double-strike), while a Foe with Teleport After Attack still teleports if it survives the reflection!',
    ],
    strategy: [
      'Stand brazenly next to two or three low-Health Foes and cast a Protect Wand to clear them all on their own turn while spending zero melee bumps.',
      'Remember that Protect does not reveal unless a Foe actually swings at you — an unidentified Wand cast in open space may still be hiding Protect!',
    ],
    traceIds: ['eff_o48_45_protect_reflect', 'eff_o49_45_protect_trigger', 'eff_o51_45_multi_t1', 'c11_protect_plus_instant', 'a8b_trait16_tp_after_protect_survive'],
  },
  {
    id: 46,
    namePt: 'Identificar',
    nameEn: 'Identify',
    textPt: 'Revela o efeito pela posição do Bruxo.',
    textEn: "Reveals the effect at the Wizard's position.",
    category: 'Economy & Wand Meta',
    targetScope: 'Wands & Charges',
    summary:
      'Reveals the Effect slot matching the Wizard’s current grid position: column selects the active Wand (1–5) and row selects the Effect slot (1–5).',
    explanation: [
      'Cinco Paus maps the 5x5 board directly onto your 5x5 Wand matrix. Your five active Wands stand above columns 1 through 5 from left to right, and each Wand has five Effect slots stacked from top row 1 down to bottom row 5.',
      'When Identify executes, it reads the Wizard’s current tile and reveals that exact Effect slot on the corresponding active Wand. That makes Identify your precision detective tool — letting you inspect specific stubborn slots (like hunting for an unrevealed Password or checking a Wand’s bottom slot).',
      'If the slot at the Wizard’s current tile is already revealed, Identify does nothing at all: it neither reveals itself nor triggers a following Additional slot.',
    ],
    pseudocode: `col = wizard.x   // selects active Wand 1..5
row = wizard.y   // selects Effect slot 1..5
if active_wand[col].slot[row] is NOT revealed:
  reveal active_wand[col].slot[row]
  mark Identify as triggered`,
    revealCondition:
      'Reveals when the Wizard stands on a tile whose corresponding Wand slot is still hidden, revealing that slot.',
    samplingNotes:
      'Unique across the five active Wands (maximum 1 copy per Game). Forbids Forget below it on the same Wand (to avoid immediately erasing what you just identified). No other HardBan or SoftBan constraints.',
    quirks: [
      'Fizzles completely if the slot at the Wizard’s tile is already revealed — and will NOT trigger a following Additional slot.',
      'Reads the Wizard’s LIVE position when the slot executes: if Teleport sits ABOVE Identify on the same Wand, Identify reveals the slot at your NEW post-Teleport tile!',
      'Can never identify slots on Personal Wand (the 6th Wand), since the 5x5 board maps strictly to the five active Wands.',
      'If Identify sits above Password on the same Wand and you stand on Password’s own grid tile, Password is revealed in time to fire on that very same cast!',
    ],
    strategy: [
      'Step onto a tile whose corresponding Wand slot is still hidden before casting — especially on Wands that refuse to fire (prime candidates for Password, Protect, or Rooster Death).',
      'Use Identify to check slot 1 or slot 2 of an unknown Wand before risking a blind cast into a dangerous Zone.',
    ],
    traceIds: ['eff_o48_46_identify', 'c7c_identify_revealed_additional'],
  },
  {
    id: 47,
    namePt: 'Esquecer',
    nameEn: 'Forget',
    textPt: 'Muda o efeito pela posição do Bruxo.',
    textEn: "Changes the effect at the Wizard's position.",
    category: 'Economy & Wand Meta',
    targetScope: 'Wands & Charges',
    summary:
      'If the Effect slot matching the Wizard’s current grid position is already revealed, replaces it with a new legal Effect and hides that slot again.',
    explanation: [
      'Forget is the mirror image of Identify on the 5x5 Wand-coordinate grid. Standing on column 1–5 and row 1–5 selects that exact active Wand and Effect slot — but Forget ONLY works if that slot has ALREADY been revealed.',
      'When triggered, Forget erases the old Effect, samples a brand-new legal replacement respecting all slot bans, HardBans, SoftBans, and Golden-eligibility rules (without enforcing cross-wand copy caps!), and flips the slot back to unrevealed.',
      'Forget is your surgical tool for wiping away curses like Left Root, New Shrimp, or unwanted Explosion — or for re-rolling weak slots into stronger ones.',
    ],
    pseudocode: `col = wizard.x   // selects active Wand 1..5
row = wizard.y   // selects Effect slot 1..5
if active_wand[col].slot[row] IS revealed:
  new_effect = sample_slot(active_wand[col].slots, row, has_upgraded_animals)
  active_wand[col].slot[row] = (effect: new_effect, revealed: false)
  mark Forget as triggered`,
    revealCondition:
      'Reveals when the Wizard stands on a tile whose corresponding Wand slot is already revealed, replacing and hiding it.',
    samplingNotes:
      'Unique across the five active Wands (maximum 1 copy per Game). Forbidden below Identify on the same Wand. No other HardBan or SoftBan constraints.',
    quirks: [
      'Fizzles completely if the target slot is still unrevealed — does NOT reveal Forget and does NOT trigger a following Additional slot.',
      'Re-rolls the slot and sets it back to UNREVEALED (unlike Haruspex +2 Forget, which keeps the re-rolled slot revealed!).',
      'Because the current cast snapshots all five slot Effects before running, using Forget to overwrite a lower slot on the SAME Wand still runs the old Effect on this cast; the new Effect takes over on future casts.',
      'Re-rolling does NOT check cross-wand copy limits — so Forget can create a second copy of a normally unique Effect (like a second Duplicate or a fourth Attack)! Also, Golden can ONLY be rolled into slots 1–4 if slot 5 currently holds a qualifying damage/kill Effect.',
    ],
    strategy: [
      'Stand on the coordinates of Left Root, New Shrimp, or an awkward Short Beam to erase it permanently from a Wand you otherwise love.',
      'Stand on Forget’s own coordinates if you ever want to erase Forget itself and gamble for a useful fifth slot!',
    ],
    traceIds: ['c7a_forget_unrevealed_additional', 'c7b_forget_revealed_control'],
  },
  {
    id: 48,
    namePt: 'Matar Caro',
    nameEn: 'Expensive Kill',
    textPt: 'Gema: Matar inimigo com mais de uma saúde.',
    textEn: 'Gem: Kill an enemy with more than one health.',
    category: 'Offense',
    targetScope: 'Foes Only (inimigos)',
    summary:
      'Spends 1 Gem per target along the Beam to instantly kill any Foe that currently has 2 or more Health, stopping if you run out of Gems.',
    explanation: [
      'Expensive Kill lets you buy your way out of tough fights. Walking down the Beam in order, every time it meets a hostile Animal with MORE than 1 Health (so 2-Health Lizards, 2–3 Health Frogs, or 2–4 Health Roosters), it spends 1 of your stored Gems and deletes the Foe on the spot.',
      'Two built-in safeguards protect your Gems from being wasted. First, it skips 1-Health targets completely — never spending a Gem on Shrimps, Ghosts, or a wounded Animal down to its last Health. Second, it strictly checks for Foes ("inimigos"), so it never kills or wastes Gems on Friends or your 5-Health Scarecrow.',
      'If you have zero Gems (or run out midway through a line of Foes), Expensive Kill stops immediately.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if wizard.gems == 0:
    break
  if Foe stands on tile and Foe.health > 1:
    wizard.gems -= 1
    kill Foe (triggers Golden if tile is free)
    mark Expensive Kill as triggered`,
    revealCondition:
      'Reveals when you have at least 1 Gem and the Beam kills at least one Foe with 2 or more Health.',
    samplingNotes:
      'Up to 2 copies across the five active Wands. Forbids below it: Attack, Password, Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Drain, The Mirror, and The Earthquake. Forbidden below Teleport Other, Sleep, Toxic, and Time Warp. Soft-banned with Polymorph in either order and soft-banned below Duplicate (1 in 3 chance). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Strictly Foe-only: passes harmlessly through Friends and Scarecrows without spending a Gem.',
      'Never spends a Gem on any 1-Health Foe (Shrimps, Ghosts, or heavily wounded Lizards/Frogs/Roosters).',
      'If you have 0 Gems, firing at a Rooster will NOT trigger or reveal Expensive Kill.',
      'Be careful when firing an Expensive Kill Wand through a line of three Lizards if you are saving Gems for a 5-Gem Artifact unlock — it will happily spend 3 Gems in one cast!',
    ],
    strategy: [
      'Save Expensive Kill for full-Health Roosters and Frogs (where 1 Gem prevents massive danger — and a Rooster may drop a Gem right back!).',
      'Avoid firing an Expensive Kill Wand indiscriminately down lanes of Lizards when you are sitting at 4 Gems and about to unlock an Artifact.',
    ],
    traceIds: ['eff_o46_48_expensive', 'b1_friendly_eff48_expensive_kill'],
  },
  {
    id: 49,
    namePt: 'O Terremoto',
    nameEn: 'The Earthquake',
    textPt: 'Bate todos animais se o raio toca o centro.',
    textEn: 'Hits all animals if the beam touches the center.',
    category: 'Offense',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'If the Beam passes through the exact center tile of the 5x5 board, shakes the Zone and deals 1 damage to every on-board Animal and Scarecrow.',
    explanation: [
      'The Earthquake is the ultimate Zone-clearing trigger. Whenever your Beam passes through — or ends on — the exact center square of the 5x5 board (column 3, row 3), the entire Zone trembles and EVERY living non-Wizard actor currently on the board takes 1 damage, no matter where they are hiding behind Walls or Locks.',
      'The Wizard is completely safe from the quake, and reinforcement Frogs still waiting in the doorway are untouched. However, just like Attack and Explosion, The Earthquake hits ALL on-board non-Wizard actors — including your friendly Ghosts, charmed Frogs, and Scarecrow.',
      'If no non-Wizard actors are currently on the board when the Beam crosses the center tile, nothing shakes and The Earthquake stays hidden.',
    ],
    pseudocode: `if beam.tiles contains center tile (column 3, row 3):
  if at least one on-board non-Wizard actor exists:
    shake the room
    for each on-board non-Wizard actor:
      deal 1 damage to actor (triggers Golden if lethal)
    mark The Earthquake as triggered`,
    revealCondition:
      'Reveals when the Beam touches the exact center tile while at least one non-Wizard actor is on the board.',
    samplingNotes:
      'Unique across the five active Wands (maximum 1 copy per Game). Forbids Drain and The Mirror below it. Forbidden below Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Hits Friends and Scarecrows everywhere in the Zone — firing through the center while only a Friend is on the board still triggers and damages your Friend!',
      'Does not damage the Wizard or reinforcement Frogs still queued in the doorway.',
      'Paired with Golden, an Earthquake that wipes three or four Shrimps and Ghosts across the Zone drops a Treasure at EVERY dead Animal’s feet in a single Charge!',
      'Cannot be triggered by standing ON the center tile and firing outward, because a Beam never includes the Wizard’s starting tile (even Wrap and Reflection stop before re-entering it) — you must stand outside the center and fire through it.',
    ],
    strategy: [
      'Test unidentified Wands across the center row or center column early in Zone 1 — uncovering The Earthquake immediately changes how you play the entire Game.',
      'Combine The Earthquake with Finish Off or Golden to wipe entire Zones and flood the board with Treasures.',
    ],
    traceIds: ['eff_o46_49_eq_miss', 'eff_o46_49_eq_hit', 'eff_o53_49_eq_n0', 'b1_friendly_eff49_eq_friendly_only', 'b1_friendly_eff49_eq_with_hostile'],
  },
];

export function getEffect(id: number): EffectEntry | undefined {
  return EFFECTS.find((effect) => effect.id === id);
}

