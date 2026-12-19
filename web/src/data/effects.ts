import type { EffectEntry } from './types';

export const EFFECTS: readonly EffectEntry[] = [
  {
    id: 0,
    namePt: 'Ataque',
    nameEn: 'Attack',
    textPt: 'Bate os animais.',
    textEn: 'Hits animals.',
    category: 'Direct Damage',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Deals 1 damage to every Animal and Scarecrow along the Beam, including Friends.',
    explanation: [
      'Attack deals 1 damage to every non-Wizard actor standing on a Beam tile. It kills 1-Health Shrimps and Ghosts immediately and reduces the Health of Lizards, Frogs, and Roosters by 1.',
      'Because the official text specifies "animais" rather than "inimigos", Attack ignores alignment. Friendly Ghosts, charmed Frogs, and Scarecrows along the Beam take 1 damage.',
      'Hits resolve in Beam order from closest to farthest. If the Wand also carries Golden, each lethal hit drops an extra Treasure when the tile is item-free and the Zone is below its 10-extra-Treasure cap.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-Wizard actor stands on tile:
    deal 1 damage to actor (triggers Golden if lethal)
    mark Attack as triggered`,
    revealCondition:
      'Reveals when at least one Animal or Scarecrow along the Beam takes damage.',
    samplingNotes:
      'Max 3 copies across active Wands 1–5. Forbidden with Mask in either order. Forbids below it on the same Wand: Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Drain, and The Mirror. Forbidden below Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Damages Friends and Scarecrows just like Foes.',
      'Cannot appear above conditional kill Effects on the same Wand, so Attack never wounds an Animal before Finish Off on the same cast.',
      'Because Attack never appears below Sleep, Polymorph, or Toxic, an Attack hit rules out those Effects in higher slots of that Wand.',
    ],
    strategy: [
      'Use Attack to kill 1-Health Shrimps and Ghosts from range without triggering Ghost fleeing.',
      'Up to 3 of your 5 active Wands can hold Attack. Finding one copy does not make other unknown Wands safe to fire through Friends.',
      'Combine Attack with a separate Finish Off Wand or a melee strike to defeat 2-Health Lizards efficiently.',
    ],
    traceIds: ['beam_o45_plain_multi', 'eff_o53_0_on_b3', 'b1_friendly_eff0_attack'],
  },
  {
    id: 1,
    namePt: 'O Fogo',
    nameEn: 'Fire',
    textPt: 'Bate os animais adjacentes ao raio.',
    textEn: 'Hits animals adjacent to the beam.',
    category: 'Area Damage',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Deals 1 damage to Animals and Scarecrows standing perpendicularly beside empty Beam tiles across open edges.',
    explanation: [
      'For each Beam tile, Fire checks the two edges perpendicular to the Beam’s local travel direction. Across any open edge, it deals 1 damage to any non-Wizard actor standing on that adjacent tile.',
      'Fire radiates only from Beam tiles empty of both living actors and corpses killed earlier in the same cast. An Animal or fresh corpse on a Beam tile shields the tiles beside it. Walls and Locks also block Fire.',
      'Fire never damages the Wizard, and it ignores alignment, damaging Friends and Scarecrows beside the Beam. On a Reflection or Wrap Beam, an empty tile on one arm can hit an Animal on another arm of the same Beam.',
    ],
    pseudocode: `for each (tile, step_dir) in beam:
  if living actor or just-killed corpse stands on tile:
    continue // occupied Beam tiles do not radiate Fire
  for each perp_dir perpendicular to step_dir:
    if edge in perp_dir is Open:
      neighbor = step(tile, perp_dir)
      if neighbor != wizard.position and non-Wizard actor on neighbor:
        deal 1 damage to actor (triggers Golden if lethal)
        mark Fire as triggered`,
    revealCondition:
      'Reveals when at least one non-Wizard actor perpendicularly adjacent to an empty Beam tile takes damage.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Teleport Other and Time Warp below it on the same Wand. No other HardBan or SoftBan constraints. Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'An Animal or a fresh corpse killed earlier in the same cast blocks Fire from radiating sideways out of that Beam tile.',
      'Radiates strictly perpendicular to local travel direction. On a Reflection or Wrap Beam, an empty tile on one arm can damage an Animal on another arm of the same Beam.',
      'At a 90-degree Reflection corner, the inside corner tile touches two empty Beam tiles and takes 2 total damage.',
      'Damages Friends and Scarecrows beside the Beam, and never damages the Wizard.',
    ],
    strategy: [
      'Fire along an empty lane parallel to approaching Foes to damage multiple targets without entering melee range.',
      'With Reflection, bend a Fire Beam around a Lizard, Frog, or Rooster on an inside corner for 2 damage in one Charge.',
      'Because Fire has few pairing restrictions, it often stacks with Attack or Explosion on high-damage Wands.',
    ],
    traceIds: ['eff_o46_01_fire', 'c13a_reflection_fire_corner', 'c13c_fire_adj_occupied_beam'],
  },
  {
    id: 2,
    namePt: 'Detritos',
    nameEn: 'Debris',
    textPt: 'Bate os animais ao outro lado das paredes.',
    textEn: 'Hits animals on the other side of walls.',
    category: 'Area Damage',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Deals 1 damage to Animals and Scarecrows standing on the far side of any Wall or Lock bordering the Beam.',
    explanation: [
      'For every tile on the Beam, Debris checks all four cardinal edges. Across any Wall or purple Lock, it deals 1 damage to any non-Wizard actor standing on the adjacent tile on the other side.',
      'Unlike Fire, Debris radiates even from occupied Beam tiles. It also hits through Walls pierced by Penetration, through the end Wall ahead of the Beam, and across a Wall freshly placed in front of the Wizard by Build. It never damages the Wizard.',
      'Debris damages Friends and Scarecrows just like Foes. High Wall density in Zones 3 and 4 gives Debris frequent targets across corridors.',
    ],
    pseudocode: `if edge in front of Wizard is blocked (e.g. placed by Build):
  if non-Wizard actor stands on first tile ahead:
    deal 1 damage to actor
for each tile in beam.tiles:
  for each cardinal direction:
    if edge in direction is Wall or Lock:
      neighbor = step(tile, direction)
      if neighbor in bounds and neighbor != wizard.position:
        if non-Wizard actor stands on neighbor:
          deal 1 damage to actor (triggers Golden if lethal)
          mark Debris as triggered`,
    revealCondition:
      'Reveals when at least one non-Wizard actor behind a Wall or Lock bordering the Beam takes damage.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. No HardBan or SoftBan constraints. Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Unlike Fire, an Animal standing on a Beam tile does not prevent Debris from hitting actors behind nearby Walls.',
      'Works across both inner Walls and purple Locks, including Walls pierced by Penetration and a Wall placed in front of the Wizard by Build in the same cast.',
      'With Reflection, a Beam bending around two walled sides of one tile strikes an Animal there twice for 2 total damage.',
    ],
    strategy: [
      'Fire parallel to interior Walls to damage Lizards and Frogs before they enter line of sight.',
      'On each tile, Debris runs before step-exit Demolition, so Debris still hits across a Wall before Demolition destroys it.',
    ],
    traceIds: ['eff_o46_02_debris', 'c13b_reflection_debris_corner'],
  },
  {
    id: 3,
    namePt: 'Explosão',
    nameEn: 'Explosion',
    textPt: 'Bate todos perto do fim.',
    textEn: 'Hits everyone near the end.',
    category: 'Area Damage',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Deals 1 damage to every actor (including the Wizard, Friends, and Scarecrows) and clears all floor Thorns inside the 3×3 area around the Beam’s end tile, ignoring Walls.',
    explanation: [
      'Explosion runs in the end-of-beam phase at the Beam’s final tile. It affects that tile and all eight surrounding orthogonal and diagonal tiles, ignoring Walls and Locks, and clears every floor Thorns tile in that 3×3 area.',
      'Explosion damages the Wizard if the Beam ends within 1 tile orthogonally or diagonally. Protect does not block self-damage, though Earth Heal on the same Wand can still heal the Wizard from 0 Health before the end-of-cast mortality check.',
      'Friends and Scarecrows in the 3×3 radius also take 1 damage. Firing into an adjacent Wall or an adjacent Animal with Short Beam puts the Wizard inside the blast radius.',
    ],
    pseudocode: `// Pre-check before end-of-beam slot loop (snapshot):
end = beam.end_tile
armed = (Wizard, any non-Wizard actor, or Thorns in 3x3 around end)
if end exists and armed:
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
      'Reveals when the 3×3 neighborhood held at least one actor or floor Thorns before the beam-end slot loop and Explosion damages an actor or clears Thorns.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Teleport Other below it on the same Wand. Forbidden below New Shrimp and Teleport. Soft-banned with Thorns in either order (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Clears every floor Thorns tile inside the 3×3 blast radius and reveals Explosion even if zero actors were hit.',
      'Pre-checks whether any actor or floor Thorns sits inside the 3×3 end neighborhood before the beam-end slot loop runs. If empty, [New Shrimp, Explosion] leaves Explosion unarmed and hidden; if a pre-existing target arms Explosion, it then kills the newly spawned Shrimp (triggering Golden) or hurts a newly teleported Wizard.',
      'Damages the Wizard when the Beam ends within 1 tile orthogonally or diagonally. Protect does not block your own Explosion, though Earth Heal on the same Wand can prevent death from 0 Health.',
      'Ignores Walls and Locks, hitting actors behind barriers when the Beam stops against a Wall.',
      'Runs in the step-exit loop after on-beam tile effects, so Explosion above Finish Off does not wound targets before Finish Off executes.',
      'Forbidden below Teleport on the same Wand, though Teleport below Explosion is allowed.',
    ],
    strategy: [
      'Test unidentified Wands down lanes of length 2 or more so an unexpected Explosion does not hit the Wizard.',
      'Use Walls as backstops to center the 3×3 blast on clustered Foes or a Ghost behind a Wall.',
    ],
    traceIds: ['eff_o46_03_explosion', 'b1_friendly_eff3_explosion', 'ec_08_new_shrimp_then_explosion_golden', 'ctrl_03_newshrimp_then_explosion_with_frog'],
  },
  {
    id: 4,
    namePt: 'Senha',
    nameEn: 'Password',
    textPt: 'Duplo-bate os inimigos se tu conhece isso.',
    textEn: 'Double-hits enemies if you know this.',
    category: 'Direct Damage',
    targetScope: 'Foes Only (inimigos)',
    summary:
      'Deals 2 damage to every Foe along the Beam, but activates only if this Effect slot is already revealed before it runs.',
    explanation: [
      'When revealed, Password deals 2 damage to every hostile Animal along the Beam, killing Lizards immediately and heavily damaging Frogs and Roosters. While unrevealed, it does nothing.',
      'Because an unrevealed Password never triggers, casting the Wand repeatedly cannot reveal it. You must reveal the slot externally with a Book, Identify, Haruspex, or Recharge Lantern with Expensive Identify.',
      'Password is one of four Wand Effects that strictly target Foes ("inimigos"). Once revealed, it passes through Friends and Scarecrows without damaging them.',
    ],
    pseudocode: `if this slot is not revealed when it executes:
  return not triggered
for each tile in beam.tiles:
  if Foe stands on tile:
    deal 2 damage to Foe (triggers Golden if lethal)
    mark Password as triggered`,
    revealCondition:
      'Never reveals itself by casting. Must be revealed externally by a Book, Identify, Haruspex, or Recharge Lantern (Expensive Identify).',
    samplingNotes:
      'Max 1 copy across active Wands 1–5. Forbids below it: Shrimp Cocktail, Mask, Lizard Death, Frog Death, Rooster Death, Goliath, Odd and Even, Exact Target, Blood, Drain, and The Mirror. Forbidden below Finish Off, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Strictly Foe-only; passes through Friends and Scarecrows without damaging them.',
      'Because an unrevealed Password does not trigger, a following Additional slot does not trigger until Password is revealed.',
      'Reveal status is checked live when Password’s slot executes. Because Identify executes in Phase 0 before Beam tracing, standing on Password’s mapped tile unlocks Password on that very same cast regardless of whether Identify sits above or below Password.',
    ],
    strategy: [
      'Prioritize Books, Identify, or Haruspex on Wands whose slots fail to reveal on combat casts, because they may hold Password.',
      'Once revealed, fire Password freely through Friends and Scarecrows to clear multi-Health Foes.',
    ],
    traceIds: ['eff_o46_04_pw_unrev', 'eff_o46_04_pw_rev', 'eff_o48_04_pw_known', 'b1_friendly_eff4_password'],
  },
  {
    id: 5,
    namePt: 'Coquetel de Camarão',
    nameEn: 'Shrimp Cocktail',
    textPt: 'Mata o Camarão para curar o Bruxo.',
    textEn: 'Kills the Shrimp to heal the Wizard.',
    category: 'Conditional Killers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'When Wizard Health is below 5 or the Wizard is poisoned by Toxic, kills Shrimps along the Beam and restores 1 Health (and cures Wizard Toxic) per Shrimp killed.',
    explanation: [
      'As the Beam travels, Shrimp Cocktail kills each Shrimp it encounters while the Wizard can heal (Health below 5 or currently poisoned by Toxic), restoring 1 Wizard Health and curing Wizard Toxic. It stops once the Wizard is clean at 5 Health.',
      'If the Wizard is already clean at 5 Health when you cast, Shrimp Cocktail does nothing: it kills no Shrimps, does not trigger, and remains unrevealed.',
      'Because the heal check runs before each Shrimp on the Beam, casting at 4 Health (or poisoned at 5 Health) down a lane with two Shrimps kills only the first Shrimp and leaves the second alive.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if wizard.health >= 5 and not wizard.poisoned:
    break
  if Shrimp stands on tile:
    kill Shrimp (triggers Golden if tile is free)
    heal Wizard by 1 (capped at 5; cures Wizard Toxic)
    mark Shrimp Cocktail as triggered`,
    revealCondition:
      'Reveals when the Wizard starts below 5 Health (or poisoned by Toxic) and the Beam kills at least one Shrimp.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Drain and The Mirror below it. Forbidden below Attack, Password, Odd and Even, Exact Target, Blood, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned with Goliath and New Shrimp in either order, and below Duplicate (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Does nothing when clean at 5 Health. Firing an unidentified Wand at a Shrimp while clean at 5 Health does not rule out Shrimp Cocktail.',
      'Cures Wizard Toxic even at full 5 Health: if poisoned at 5 Health, killing one Shrimp clears Toxic, reveals Shrimp Cocktail, and stops checking further Shrimps.',
      'Stops mid-Beam once the Wizard reaches clean 5 Health, leaving remaining Shrimps alive.',
    ],
    strategy: [
      'When below 5 Health, test unidentified Wands on Shrimps before killing them in melee so you can discover Shrimp Cocktail.',
      'Combine with a separate New Shrimp Wand to generate Shrimps for healing.',
    ],
    traceIds: ['eff_o46_05_cocktail', 'c6_shrimp_cocktail_hp5', 'c6_shrimp_cocktail_hp4', 'w2_beam_34_shrimpcocktail_earthheal_hp5_toxic'],
  },
  {
    id: 6,
    namePt: 'Máscara',
    nameEn: 'Mask',
    textPt: 'A Fantasma é tua amiga.',
    textEn: 'The Ghost is your friend.',
    category: 'Status',
    targetScope: 'Foes Only (inimigos)',
    summary:
      'Converts every hostile Ghost along the Beam into a permanent Friend that attacks Foes.',
    explanation: [
      'Mask flips the alignment of every hostile Ghost on the Beam to friendly for the rest of the Zone. Friendly Ghosts act during the friendly phase after Foes move and pursue hostile Animals.',
      'Converting a Ghost removes a fleeing Foe and creates an ally that kills other awake Ghosts directly on melee contact without pushing them.',
      'Mask triggers only on hostile Ghosts. Firing through an already-friendly Ghost does nothing and does not reveal Mask.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if hostile Ghost on tile
     and Ghost was not spawned earlier in this cast:
    set Ghost.friendly = true
    mark Mask as triggered`,
    revealCondition:
      'Reveals when at least one hostile Ghost along the Beam is converted into a Friend.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbidden with Attack in either order. Forbidden below Password, Teleport Other, Polymorph, and Time Warp. Soft-banned with Sleep in either order, above Odd and Even, Exact Target, and Blood, and below Duplicate (1 in 3 pass rate).',
    quirks: [
      'Charming a sleeping Ghost converts it to a Friend without waking it.',
      'A Friendly Ghost attacking an awake hostile Ghost kills it directly without pushing it away.',
      'If an earlier slot killed an Animal carrying Trait 10 (Ghost When It Dies), Mask skips that newly spawned Ghost on the same cast.',
      'Friendly Ghosts still die to indiscriminate Effects like Attack, Fire, Explosion, or The Earthquake.',
    ],
    strategy: [
      'Use Mask in Zone 3 and Secret Zones where multiple Ghosts spawn together.',
      'Let Friendly Ghosts draw Foe pursuit and clear rival Ghosts while you collect Items.',
    ],
    traceIds: ['eff_o46_06_mask_cast', 'eff_o46_06_mask_t1', 'syn_o50b_friendly_ghost_0', 'c14b_mask_wakes_sleeping_ghost'],
  },
  {
    id: 7,
    namePt: 'Morte de Lagarto',
    nameEn: 'Lizard Death',
    textPt: 'Mata o Lagarto.',
    textEn: 'Kills the Lizard.',
    category: 'Conditional Killers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Kills every Lizard along the Beam immediately, regardless of Health or alignment.',
    explanation: [
      'Lizard Death instantly kills any 2-Health Lizard standing on a Beam tile. This removes Lizards without taking melee counterattack damage.',
      'It checks species only ("Lagarto") and ignores alignment. Any Friendly Lizard charmed via Frog Statue with Lizard Option is also killed.',
      'Because Lizards spawn heavily in Zones 1 and 2, Lizard Death reveals quickly and saves Health across early Zones.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if Lizard stands on tile:
    kill Lizard (triggers Golden if tile is free)
    mark Lizard Death as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one Lizard.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Drain and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Kills Friendly Lizards charmed by Frog Statue (Lizard Option) as well as hostile Lizards.',
      'Never appears below Attack, Sleep, Polymorph, or Toxic on the same Wand.',
    ],
    strategy: [
      'Line up multiple Lizards along one row or column to kill all of them with a single Charge.',
      'Because Lizards are guaranteed in Zone 1, firing unknown Wands at Lizards identifies Lizard Death early.',
    ],
    traceIds: ['eff_o46_07_lizard_death'],
  },
  {
    id: 8,
    namePt: 'Morte de Sapo',
    nameEn: 'Frog Death',
    textPt: 'Mata o Sapo.',
    textEn: 'Kills the Frog.',
    category: 'Conditional Killers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Kills every Frog along the Beam immediately, regardless of Health or alignment.',
    explanation: [
      'Frog Death kills every 3-Health Frog on the Beam in one shot. Frogs appear in waves from Zone 2 onward and also spawn as anti-stall reinforcements when the Zone timer reaches zero.',
      'It checks species only and kills both hostile Frogs and Friendly Frogs charmed by Frog Statue.',
      'Eliminating Frogs without trading 2 or 3 melee Health makes Zones 3 through 5 and long treasure-collection turns much safer.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if Frog stands on tile:
    kill Frog (triggers Golden if tile is free)
    mark Frog Death as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one Frog.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Drain and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Kills Friendly Frogs charmed by Frog Statue as well as hostile Frogs.',
      'Cannot hit a reinforcement Frog still queued off-board in a doorway before it steps onto the board.',
    ],
    strategy: [
      'Save a Frog Death Wand with Savings or Energy for Zones 3–5, where two Frogs can spawn together.',
      'If paired with Golden, kill incoming reinforcement Frogs with Frog Death to generate extra Treasures.',
    ],
    traceIds: ['eff_o46_08_frog_death'],
  },
  {
    id: 9,
    namePt: 'Morte de Galo',
    nameEn: 'Rooster Death',
    textPt: 'Mata o Galo.',
    textEn: 'Kills the Rooster.',
    category: 'Conditional Killers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Kills every Rooster along the Beam immediately, dropping its Rooster Treasure if its tile is free and below the 10-cap.',
    explanation: [
      'Rooster Death instantly kills any 4-Health Rooster on the Beam. Each killed Rooster drops one extra Treasure when its tile has no Item and the Zone has spawned fewer than 10 extra Treasures.',
      'Because Roosters spawn naturally only in Zones 4, 5, and Secret Zones (unless created by Polymorph), Rooster Death often remains unrevealed through Zones 1–3.',
      'Like Lizard Death and Frog Death, it ignores alignment and also kills Friendly Roosters charmed via Frog Statue (Expensive Rooster).',
    ],
    pseudocode: `for each tile in beam.tiles:
  if Rooster stands on tile:
    kill Rooster (drops Treasure if tile free and < 10-cap)
    mark Rooster Death as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one Rooster.',
    samplingNotes:
      'Max 1 copy across active Wands 1–5. Forbids Drain and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 pass rate). Excluded from unlocking Golden in slot 5 during slot re-rolls because Roosters already drop Treasure on death.',
    quirks: [
      'Kills Friendly Roosters charmed by Frog Statue (Expensive Rooster).',
      'Even if paired with Golden, a Rooster drops at most one Treasure on death.',
      'Unique across active Wands 1–5 (maximum 1 copy per Game).',
    ],
    strategy: [
      'If revealed early via a Book or Identify, keep Charges ready for Zones 4 and 5.',
      'Wait for a Rooster to step off any floor Item before killing it so its Treasure drop is not lost.',
    ],
    traceIds: ['eff_o46_09_rooster_death'],
  },
  {
    id: 10,
    namePt: 'Acabar',
    nameEn: 'Finish Off',
    textPt: 'Mata os animais que não tem saúde completa.',
    textEn: 'Kills animals that are not at full health.',
    category: 'Conditional Killers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Kills every Animal or Scarecrow along the Beam whose current Health is below its maximum Health.',
    explanation: [
      'Finish Off checks each non-Wizard actor along the Beam and kills any actor currently below maximum Health. Any damaged Lizard (1/2), Frog (1–2/3), or Rooster (1–3/4) dies immediately.',
      'Because 1-Health Shrimps and Ghosts are always at full Health while alive, Finish Off never kills them. Any 1-damage source (melee, Thorns, Toxic, or a 1-damage Wand) sets up Frogs and Roosters for Finish Off.',
      'Finish Off ignores alignment, so an injured Friend or a Scarecrow below 5 Health is also killed if caught in the Beam.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-Wizard actor on tile
     and actor.health < actor.max_health:
    kill actor (triggers Golden if tile is free)
    mark Finish Off as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one injured non-Wizard actor.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Password, Drain, and The Mirror below it. Forbidden below Attack, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Duplicate (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Kills injured Friends and injured Scarecrows, including a 4/5 Health Scarecrow.',
      'Can never kill Shrimps or Ghosts because their maximum Health is 1.',
      'Can appear below Fire, Debris, or The Earthquake on the same Wand so those earlier on-beam slots wound a target for Finish Off to kill in one cast. Explosion runs in the end-of-beam phase after Finish Off, so it does not pre-wound targets for Finish Off.',
    ],
    strategy: [
      'Combine Finish Off with a single melee hit, Thorns, Debris, or The Earthquake to kill 4-Health Roosters in two steps.',
      'Avoid firing Finish Off through an injured Scarecrow or Friendly Frog.',
    ],
    traceIds: ['eff_o46_10_finish', 'b1_friendly_eff10_finish_off'],
  },
  {
    id: 11,
    namePt: 'Golias',
    nameEn: 'Goliath',
    textPt: 'Mata os animais com mais saúde que o Bruxo.',
    textEn: 'Kills animals with more health than the Wizard.',
    category: 'Conditional Killers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Kills every Animal or Scarecrow along the Beam whose current Health is strictly greater than the Wizard’s current Health.',
    explanation: [
      'Goliath compares each non-Wizard actor’s current Health against the Wizard’s current Health and kills every actor with strictly more Health.',
      'At 5 Health, Goliath cannot kill any actor (Roosters cap at 4, Scarecrows at 5). At 3 Health it kills 4-Health Roosters; at 2 Health it kills 3-Health Frogs and 3–4 Health Roosters; at 1 Health it kills Lizards, Frogs, Roosters, and Scarecrows.',
      'Goliath ignores alignment, so healthy Friends and Scarecrows along the Beam are killed whenever their Health exceeds Wizard Health.',
    ],
    pseudocode: `wizard_hp = wizard.health
for each tile in beam.tiles:
  if non-Wizard actor on tile and actor.health > wizard_hp:
    kill actor (triggers Golden if tile is free)
    mark Goliath as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one non-Wizard actor with strictly more Health than the Wizard.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Drain and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Toxic, Time Warp, and Expensive Kill. Soft-banned with Shrimp Cocktail and Earth Heal in either order, and below Polymorph, Duplicate, and Collection (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Uses strict inequality: an actor with Health equal to Wizard Health survives.',
      'Kills a 5-Health Scarecrow whenever Wizard Health is 4 or less.',
      'Can never kill 1-Health Shrimps or Ghosts because a living Wizard always has at least 1 Health.',
    ],
    strategy: [
      'Delay picking up a Potion until after casting Goliath if healing would raise Wizard Health above a nearby Frog or Rooster.',
      'At 1 or 2 Health in Zones 4–5, Goliath kills full-Health Frogs and Roosters in one Charge.',
    ],
    traceIds: ['eff_o46_11_goliath', 'b1_friendly_eff11_goliath'],
  },
  {
    id: 12,
    namePt: 'Ímpar e Par',
    nameEn: 'Odd and Even',
    textPt: 'Mata cada segundo animal que o raio encontra.',
    textEn: 'Kills every second animal the beam encounters.',
    category: 'Conditional Killers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Counts non-Wizard actors along the Beam in order and kills the 2nd, 4th, and every subsequent even-numbered actor.',
    explanation: [
      'As the Beam travels outward from the Wizard, Odd and Even counts each non-Wizard actor it passes. The 1st actor survives, the 2nd dies regardless of Health, the 3rd survives, the 4th dies, and so on.',
      'All non-Wizard actors count, including Friends and Scarecrows. Positioning a Shrimp or Scarecrow in front of a Rooster turns the Rooster into the 2nd actor on the Beam.',
      'If fewer than two non-Wizard actors stand along the Beam, Odd and Even kills nothing and stays unrevealed.',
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
      'Max 2 copies across active Wands 1–5. Forbidden with Short Beam in either order. Forbids Shrimp Cocktail, Drain, and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Mask and Duplicate (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Counts and kills Friends and Scarecrows; a Friend in position 2 is killed.',
      'Actors killed by an earlier slot on the same Wand are dead before Odd and Even runs and are not counted.',
      'Mutually hard-banned with Short Beam because Short Beam stops at the first actor.',
    ],
    strategy: [
      'Line up a Scarecrow, Shrimp, or Frog in front of a Rooster to kill the Rooster in one Charge.',
      'With Reflection or Wrap, trace across multiple lanes to kill both the 2nd and 4th actors in one cast.',
    ],
    traceIds: ['eff_o46_12_odd_even'],
  },
  {
    id: 13,
    namePt: 'Alvo Preciso',
    nameEn: 'Exact Target',
    textPt: 'Mata um animal se o raio acaba lá.',
    textEn: 'Kills an animal if the beam ends there.',
    category: 'Conditional Killers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Kills any Animal or Scarecrow standing on the exact final tile reached by the Beam.',
    explanation: [
      'Exact Target ignores all intermediate tiles and checks only the Beam’s final tile. If a non-Wizard actor stands on that final tile, it dies immediately regardless of Health.',
      'Paired with Short Beam, Exact Target becomes an unconditional single-target kill because Short Beam terminates the Beam on the first actor it touches.',
      'Exact Target ignores alignment and kills Friends and Scarecrows standing on the final tile.',
    ],
    pseudocode: `end = beam.end_tile
if end exists and non-Wizard actor stands on end:
  kill actor (triggers Golden if tile is free)
  mark Exact Target as triggered`,
    revealCondition:
      'Reveals when a non-Wizard actor standing on the Beam’s final tile is killed.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Shrimp Cocktail, Drain, and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Mask and Duplicate (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Kills Friends and Scarecrows standing on the final tile.',
      'With Wrap, if the Beam loops around the board and stops immediately before the Wizard’s tile, the tile behind the Wizard is the exact target.',
      'With Short Beam, the Beam ends on the first actor it hits, so Exact Target kills that actor even in open space with no Wall behind it.',
    ],
    strategy: [
      'Wait for Frogs and Roosters to step against an outer border or interior Wall so your Beam terminates directly on their tile.',
      'Prioritize Charges on any Wand combining Short Beam and Exact Target for open-lane kills.',
    ],
    traceIds: ['eff_o46_13_exact', 'beam_o48_short_exact_last'],
  },
  {
    id: 14,
    namePt: 'Sangue',
    nameEn: 'Blood',
    textPt: 'Mata um animal onde alguém já morreu.',
    textEn: 'Kills an animal where someone has already died.',
    category: 'Conditional Killers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Kills every Animal or Scarecrow along the Beam currently standing on a bloodstained tile.',
    explanation: [
      'When any Animal or Scarecrow dies, it leaves a bloodstain on its tile (or splashes onto an adjacent clean tile if that tile already has blood). Blood kills every non-Wizard actor on a bloodstained Beam tile regardless of Health.',
      'Because each kill on an already-bloody tile splashes blood to a neighboring clean tile, repeated kills expand the bloody region along corridors.',
      'Blood ignores alignment and kills Friends and Scarecrows standing on bloodstained tiles.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if tile has blood and non-Wizard actor stands on tile:
    set tile blood sprite to 1
    kill actor (splatters blood to clean neighbor; Golden)
    mark Blood as triggered`,
    revealCondition:
      'Reveals when the Beam kills at least one non-Wizard actor standing on a bloodstained tile.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Shrimp Cocktail, Drain, and The Mirror below it. Forbidden below Attack, Password, Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Soft-banned below Mask and Duplicate (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Kills Friends and Scarecrows standing on bloodstained tiles.',
      'Dying on an already-bloodstained tile splatters blood onto a clean orthogonal neighbor, expanding the area Blood can target.',
      'In Streak Games, Animals with Trait 12 (Eats Corpses to Heal) erase bloodstains when healing, removing Blood tiles.',
    ],
    strategy: [
      'Kill a 1-Health Shrimp or Ghost in a central corridor early, then lure Lizards, Frogs, and Roosters onto that tile to kill them with Blood.',
      'Use Blood kills to expand bloodstains across choke points for later Foes.',
    ],
    traceIds: ['eff_o46_14_blood', 'eff_o53_14_on_b5', 'eff_o51_blood_splat_0'],
  },
  {
    id: 15,
    namePt: 'Camarão Novo',
    nameEn: 'New Shrimp',
    textPt: 'Faz um Camarão.',
    textEn: 'Creates a Shrimp.',
    category: 'Terrain',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Spawns a hostile 1-Health Shrimp on the Beam’s final tile when that tile has no living actor or fresh corpse.',
    explanation: [
      'When the Beam’s final tile is unoccupied, New Shrimp spawns a hostile 1-Health Shrimp there. The newly spawned Shrimp skips the upcoming Animal phase so it cannot attack immediately.',
      'Because Shrimps have 1 Health, spawned Shrimps can supply targets for Shrimp Cocktail, Golden, Blood, Odd and Even, The Mirror, or Mushrooms (Treasure of Five).',
      'If any living actor or fresh corpse occupies the Beam’s final tile when this slot runs, nothing spawns and New Shrimp stays hidden.',
    ],
    pseudocode: `// Pre-check before end-of-beam slot loop (snapshot):
end = beam.end_tile
end_blocked = (non-Wizard actor or fresh corpse on end)
if end exists and not end_blocked:
  spawn hostile Shrimp (1 Health) on end
  skip this Shrimp on the current turn's Animal phase
  resolve floor Thorns on end immediately (kills Shrimp)
  mark New Shrimp as triggered`,
    revealCondition:
      'Reveals when a new Shrimp spawns on an unoccupied Beam end tile.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbidden with Teleport in either order. Forbids Explosion and Duplicate below it on the same Wand. Soft-banned with Shrimp Cocktail in either order (1 in 3 pass rate).',
    quirks: [
      'The newly spawned Shrimp skips the Animal phase on the turn it appears.',
      'Runs in the step-exit loop before corpse cleanup, so killing an Animal on the end tile earlier in the same cast still leaves its corpse blocking New Shrimp.',
      'Evaluates end-tile occupancy against the pre-end snapshot shared with Teleport, so [New Shrimp, Teleport] or [Teleport, New Shrimp] on an empty end tile both fire and co-locate the Wizard and Shrimp on that tile.',
      'If floor Thorns sit on the end tile (including Thorns placed earlier on the same cast), the newly spawned Shrimp triggers those Thorns immediately and dies (with any Ghost on Death replacement Ghost skipping its spawn turn).',
      'In Streak Games, spawned Shrimps inherit all active Shrimp Streak Wand and Trait upgrades.',
    ],
    strategy: [
      'To suppress an unwanted New Shrimp on a useful Wand, aim so the Beam terminates on an occupied tile.',
      'Combine with Shrimp Cocktail, Golden, or Mushrooms (Treasure of Five) to generate Health or extra Treasures.',
    ],
    traceIds: ['eff_o47_15_shrimp_open', 'eff_o47_15_shrimp_2', 'ec_05_teleport_then_new_shrimp', 'ec_06_new_shrimp_then_teleport', 'ec_07_thorns_then_new_shrimp_end_tile'],
  },
  {
    id: 16,
    namePt: 'Curar da Terra',
    nameEn: 'Earth Heal',
    textPt: 'Toca fundo: Cura o Bruxo.',
    textEn: 'Hits bottom wall: Heals the Wizard.',
    category: 'Utility',
    targetScope: 'Wizard',
    summary:
      'When the Beam touches the South outer border and Wizard Health is below 5 or the Wizard is poisoned by Toxic, restores 1 Health and cures Wizard Toxic.',
    explanation: [
      'Earth Heal is one of the four outer-border Effects (South = Earth Heal, East = Strong Right Arm, North = Energy, West = Left Root). Touching the bottom border restores 1 Wizard Health and clears Wizard Toxic.',
      'The Beam does not need to stop on the South border. Wrapping across it via Wrap or bouncing off it via Reflection still counts as touching the bottom border.',
      'Like Shrimp Cocktail, Earth Heal checks whether the Wizard can heal (Health below 5 or currently poisoned by Toxic). It cures Wizard Toxic and reveals even at full 5 Health, fizzling only when clean at 5 Health.',
    ],
    pseudocode: `if beam touched South outer border
   and (wizard.health < 5 or wizard.poisoned):
  heal Wizard by 1 (capped at 5; cures Wizard Toxic)
  mark Earth Heal as triggered`,
    revealCondition:
      'Reveals when the Beam touches the South outer border while Wizard Health is below 5 or the Wizard is poisoned by Toxic.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Soft-banned with Goliath in either order (1 in 3 pass rate). No HardBan constraints.',
    quirks: [
      'Cures Wizard Toxic and reveals even at full 5 Health; fizzles only when the Wizard is clean at 5 Health.',
      'Fires live on the step the Beam touches the South border, including Wrap crossings and Reflection bounces.',
      'Because Wizard mortality from Thorns or Explosion is checked at end of cast, a 1-Health Wizard who Teleports onto Thorns or takes Explosion damage can be saved from 0 Health by Earth Heal on the same Wand.',
      'An interior Wall blocking a southward shot prevents the Beam from reaching the South border.',
    ],
    strategy: [
      'After taking early damage, test unidentified Wands southward into the bottom border to locate Earth Heal.',
      'Pair Earth Heal with Energy or Recharge Lantern to sustain 5 Health across Streak Games.',
    ],
    traceIds: ['eff_o47_16_earth_blocked', 'eff_o47_16_earth_hit', 'a2e_wizard_toxic_earth_heal', 'ctrl_01_earthheal_hp5_toxic'],
  },
  {
    id: 17,
    namePt: 'Braço Direito Forte',
    nameEn: 'Strong Right Arm',
    textPt: 'Toca direita: Aumente seu próximo ataque.',
    textEn: 'Hits right wall: Strengthens your next attack.',
    category: 'Utility',
    targetScope: 'Wizard',
    summary:
      'When the Beam touches the East outer border, empowers the Wizard’s next melee strike to kill any Animal, including an awake Ghost.',
    explanation: [
      'Touching the right outer border (including via Wrap or Reflection) arms Strong Right Arm on the Wizard. The next melee bump against an adjacent Animal kills it regardless of its Health.',
      'Strong Right Arm overrides Ghost fleeing: bumping an awake, non-cornered Ghost kills it immediately instead of pushing it away.',
      'The status remains armed across turns and Zone Exits until a melee strike consumes it, or until the five-Zone Game ends.',
    ],
    pseudocode: `if beam touched East outer border:
  arm Strong Right Arm (next melee strike is lethal)
  mark Strong Right Arm as triggered`,
    revealCondition:
      'Reveals whenever the Beam touches the East outer border, even if Strong Right Arm is already armed.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. No HardBan or SoftBan constraints.',
    quirks: [
      'Applies only to melee strikes; casting another Wand neither boosts Wand damage nor consumes the buff.',
      'Kills an awake non-cornered Ghost directly instead of making it flee.',
      'Persists across Zone Exits and Secret Door entries, and clears when starting a new Game.',
      'Matches the six Artifact Strong Arm upgrades; triggering it again refreshes the same status.',
    ],
    strategy: [
      'Arm Strong Right Arm before exiting a cleared Zone so you enter the next Zone ready to kill a Frog or Rooster in one bump.',
      'Use Strong Right Arm to kill Ghosts in open space without herding them into corners.',
    ],
    traceIds: ['eff_o47_17_right_arm', 'eff_o47_17_melee_after_buff', 'eff_o49_17_melee_hp10', 'c5a_sra_melee_noncorner_ghost', 'c5b_sra_zone_exit_persist', 'beam_o51_41_wrap_17'],
  },
  {
    id: 18,
    namePt: 'A Energia',
    nameEn: 'Energy',
    textPt: 'Toca teto: Recarrega a varinha lá.',
    textEn: 'Hits top wall: Recharges the wand there.',
    category: 'Economy',
    targetScope: 'Wands & Charges',
    summary:
      'When the Beam touches the North outer border, adds +1 Charge to the active Wand above that column, including the cast Wand itself.',
    explanation: [
      'Your five active Wands sit directly above columns 1 through 5 of the 5×5 board. When a Beam with Energy touches the top border, it recharges the active Wand above that column.',
      'Because casting spends 1 Charge before slots resolve, an Energy Wand recharges itself back to 1 Charge (or +1 on Savings) when fired northward in its own column.',
      'On an empty Wand, Energy restores 0 to 1 Charge. On a Savings Wand with 1 to 5 Charges, Energy adds +1 Charge (capped at 6) and reveals Savings.',
    ],
    pseudocode: `if beam touched North outer border:
  col = column of the beam tile touching North border
  if active_wand[col].charges == 0:
    active_wand[col].charges = 1
    mark Energy as triggered
  else if active_wand[col] has Savings and charges < 6:
    active_wand[col].charges += 1
    reveal Savings on active_wand[col]
    mark Energy as triggered`,
    revealCondition:
      'Reveals when touching the North border adds a Charge to the active Wand in that column.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Member of the 6-Effect treasure-economy clique: mutually hard-banned with Duplicate, Lost Treasure, Hidden Treasure, The Pillar, and Golden.',
    quirks: [
      'Can recharge the Wand that cast it when fired northward in its own column, refunding the Charge spent.',
      'If Personal Wand rolls Energy, it can recharge any of the five active Wands (columns 1–5).',
      'If Reflection or Wrap hits multiple top-row tiles, Energy recharges the Wand above each North-border contact (or the last top-row contact in Beam order).',
      'Does not trigger or reveal if the target Wand is already at full Charges (1 for standard Wands, 6 for Savings Wands).',
    ],
    strategy: [
      'Use Energy with a Savings Wand to bank extra Charges on a primary kill or treasure Wand before exiting each Zone.',
      'Fire an Energy Wand northward in another charged Wand’s column to test whether that Wand has Savings.',
    ],
    traceIds: ['eff_o47_18_energy_top', 'eff_o48_34_energy_sav_1', 'b2_eff34_cap_energy_chg5', 'b2_eff34_cap_energy_chg6'],
  },
  {
    id: 19,
    namePt: 'Raiz Esquerda',
    nameEn: 'Left Root',
    textPt: 'Toca esquerda: Não moves até usar varinha.',
    textEn: 'Hits left wall: You cannot move until you use a wand.',
    category: 'Utility',
    targetScope: 'Wizard',
    summary:
      'When the Beam touches the West outer border and at least one active Wand still has a Charge, disables movement until you cast any Wand.',
    explanation: [
      'Left Root is a hazard Effect tied to the West outer border. If the Beam touches the left border (including via Wrap or Reflection), the Wizard cannot move, melee adjacent Animals, or step through Doors until casting a Wand.',
      'An anti-softlock rule requires at least one of the five active Wands to hold at least 1 Charge after the cast. If you just spent the last active Wand Charge, Left Root does not trigger and stays hidden.',
      'Casting any charged Wand (including Personal Wand) immediately clears Root, unless that cast also triggers Left Root.',
    ],
    pseudocode: `if beam touched West outer border
   and any active wand (1..5) has charges > 0:
  set wizard.rooted = true
  mark Left Root as triggered`,
    revealCondition:
      'Reveals when touching the West outer border roots the Wizard (requires at least 1 Charge left on an active Wand).',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. No HardBan or SoftBan constraints.',
    quirks: [
      'Does not root the Wizard or reveal itself when casting the final remaining Charge across active Wands 1–5.',
      'The safety check inspects only active Wands 1–5, not Personal Wand. If all five active Wands are empty while Personal Wand has Charges, Left Root does not trigger.',
      'Most non-Personal-Wand Artifacts do not clear Root. Casting any Wand or swapping with Permutation Sphere clears Root.',
    ],
    strategy: [
      'Fire a known Left Root Wand East, North, or South, or cast it as your final active Wand Charge so the anti-softlock check disables it.',
      'Keep a spare Charge on another Wand before testing unidentified Wands westward near Foes.',
    ],
    traceIds: ['eff_o47_19_left_root', 'eff_o47_19_rooted_move', 'eff_o55_19_last_charge', 'eff_o55_19_move_after'],
  },
  {
    id: 20,
    namePt: 'Teleporte',
    nameEn: 'Teleport',
    textPt: 'Teletransporte o Bruxo para o fim.',
    textEn: 'Teleports the Wizard to the end.',
    category: 'Terrain',
    targetScope: 'Wizard',
    summary:
      'Moves the Wizard to the Beam’s final tile if that tile was unoccupied before the cast, collecting any floor Item and triggering any Thorns there.',
    explanation: [
      'Teleport moves the Wizard to the final tile reached by the Beam. This crosses Foes, pierces Locks with Penetration, and can land directly on an Exit tile.',
      'End-tile occupancy is snapshotted right before the step-exit loop runs. Teleport Other in an earlier on-tile slot clears the end tile so Teleport can land, whereas a fresh corpse killed on the end tile still blocks Teleport (and [New Shrimp, Teleport] on an empty end tile co-locates both).',
      'Landing on Thorns clears them and deals 1 damage immediately. Any floor Item on the Wizard’s final position is collected by the unified end-of-cast pickup (deferring a Book reveal until after actor order shuffles, or right before returning on Instant), and landing inside a locked enclosure unlocks all purple Locks.',
    ],
    pseudocode: `// Pre-check before end-of-beam slot loop (snapshot):
end = beam.end_tile
end_blocked = (non-Wizard actor or fresh corpse on end)
if end exists and not end_blocked:
  move Wizard to end
  if Thorns sit on end:
    clear Thorns and deal 1 damage to Wizard
  mark Teleport as triggered
// At end of cast (unified Wizard pickup):
collect floor Item at Wizard's final position (Book deferred)`,
    revealCondition:
      'Reveals when the Wizard successfully teleports to an unoccupied Beam end tile.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbidden with New Shrimp in either order. Forbids Explosion below it on the same Wand. Soft-banned with Lost Treasure and Hidden Treasure in either order (1 in 3 pass rate).',
    quirks: [
      'Checks end-tile occupancy right before the step-exit loop: Attack above Teleport leaves a fresh corpse that still blocks landing, whereas Teleport Other moves the Animal off-tile first so Teleport can land.',
      'Shares the pre-end occupancy snapshot with New Shrimp, so [New Shrimp, Teleport] and [Teleport, New Shrimp] on an empty end tile both fire and co-locate the Wizard and Shrimp.',
      'Unified end-of-cast pickup collects only the Item sitting on the Wizard’s final tile: if Duplicate clones a Book onto the Wizard’s starting tile and Teleport lands on a second Book, only the second Book is collected (and its Book reveal defers until actor order shuffles).',
      'Identify and Forget run in Phase 0 at the Wizard’s starting coordinates before Beam tracing, so Teleport never changes which slot they target.',
      'Teleporting onto Thorns at 1 Health kills the Wizard at end of cast unless a trailing Earth Heal on the same Wand heals the Wizard first.',
    ],
    strategy: [
      'Use Teleport to escape surrounded corners or move directly onto the Exit Door tile.',
      'Avoid testing unknown Wands down empty lanes ending adjacent to multiple Foes in case Teleport moves you into melee range.',
    ],
    traceIds: ['eff_o47_20_tp_chest', 'eff_o47_20_tp_occupied', 'c9_attack_then_teleport_end', 'ec_05_teleport_then_new_shrimp', 'w2_beam_28_double_deferred_book_dup_wiz_plus_teleport'],
  },
  {
    id: 21,
    namePt: 'Teleporte Outro',
    nameEn: 'Teleport Other',
    textPt: 'Mova coisas para outros lugares.',
    textEn: 'Moves things to other places.',
    category: 'Displacers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Teleports every Animal, Scarecrow, and floor Item along the Beam to random unoccupied tiles outside the Beam and not adjacent to the Wizard.',
    explanation: [
      'Teleport Other relocates every non-Wizard actor and floor Item on the Beam to random free tiles across the Zone. Moved actors are re-appended to the back of the actor list.',
      'Valid destinations exclude all Beam tiles, the Wizard’s tile, and all four tiles orthogonally adjacent to the Wizard (even across Walls). Teleport Other never drops a Foe into immediate melee range.',
      'Firing Teleport Other through a locked Treasure (via Penetration) relocates the Treasure outside its purple Locks and triggers auto-unlock for every Lock in the Zone.',
    ],
    pseudocode: `forbidden = beam.tiles | {wizard.position} | adj(wizard.position)
for each non-Wizard actor along beam (in beam order):
  pool = tiles not in forbidden and with no non-Wizard actor
  if pool is non-empty:
    move actor to random tile in pool (append to back of list)
    mark Teleport Other as triggered
for each floor Item along beam (in beam order):
  pool = tiles not in forbidden and with no floor Item
  if pool is non-empty:
    move Item to random tile in pool
    mark Teleport Other as triggered`,
    revealCondition:
      'Reveals when at least one non-Wizard actor or floor Item along the Beam is relocated.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbidden with Time Warp in either order. Forbids below it: Attack, Password, Shrimp Cocktail, Mask, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Sleep, Polymorph, Duplicate, Drain, Toxic, The Mirror, Collection, Expensive Kill, and The Earthquake. Forbidden below Fire, Explosion, Thorns, Lost Treasure, and Hidden Treasure. Soft-banned with Polymorph in either order (1 in 3 pass rate, though Polymorph below it is already hard-banned).',
    quirks: [
      'Never teleports an Animal or Item onto the Wizard’s tile or any of the four tiles orthogonally adjacent to the Wizard, ignoring Walls.',
      'Teleporting the locked Treasure off its locked tile unlocks all purple Locks automatically.',
      'Teleporting an Animal onto floor Thorns via Teleport Other does not trigger the Thorns; only walking, Teleport, or Permutation Sphere triggers them.',
      'Relocates Friends, Scarecrows, Keys, and Treasures alike.',
    ],
    strategy: [
      'Use Teleport Other to clear approaching Foes safely, since they cannot land orthogonally adjacent to the Wizard.',
      'With Penetration, shoot a locked Treasure to relocate it outside the vault and save the Zone Key for the Secret Door.',
    ],
    traceIds: ['eff_o47_21_tp_other', 'eff_o51_21_iso_0', 'eff_o52_21_frog_only', 'eff_o52_21_gem_only'],
  },
  {
    id: 22,
    namePt: 'Dormir',
    nameEn: 'Sleep',
    textPt: 'Impede os animais.',
    textEn: 'Immobilizes animals.',
    category: 'Status',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Puts every awake Animal and Scarecrow along the Beam to sleep, skipping their turns until woken by proximity or a melee hit.',
    explanation: [
      'Sleep immobilizes every awake non-Wizard actor on the Beam and skips their current turn. Sleeping Foes remain inactive until the Wizard or a Scarecrow ends a turn open-adjacent to them, or until struck in melee.',
      'Waking a sleeping Foe with a melee strike cancels its counterattack on that turn. A sleeping Ghost also cannot flee, so one melee strike kills it anywhere.',
      'Sleep ignores alignment and also puts Friends and Scarecrows to sleep. Sleeping Friends never wake from proximity and wake only when struck in melee.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if awake non-Wizard actor stands on tile:
    set actor.asleep = true
    skip actor on this turn's Animal phase
    mark Sleep as triggered`,
    revealCondition:
      'Reveals when at least one awake non-Wizard actor along the Beam is put to sleep (fizzles on already-sleeping actors).',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids below it: Attack, Password, Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Drain, Expensive Kill, and The Earthquake. Forbidden below Teleport Other and Time Warp. Soft-banned with Mask in either order and below Duplicate (1 in 3 pass rate).',
    quirks: [
      'Sleeping Ghosts cannot flee; one melee bump from the Wizard or a Friendly Ghost kills a sleeping Ghost in open space.',
      'Waking a sleeping Foe via melee makes it skip its turn, giving two free melee strikes against a 2-Health Lizard if no other Foes interfere.',
      'Toxic ticks still count down and deal damage to sleeping Animals without waking them.',
      'Wand damage (Attack, Fire, Debris, The Earthquake) does not wake a sleeping Animal; only open-adjacent proximity (for Foes) or melee damage wakes it.',
    ],
    strategy: [
      'Put high-Health Frogs and Roosters to sleep and walk past them while keeping at least one tile or a Wall between you.',
      'Cast Sleep on an adjacent Ghost and melee it on the next turn to kill it without cornering it.',
    ],
    traceIds: ['eff_o47_22_sleep_cast', 'eff_o47_22_sleep_poke', 'eff_o49_22_sleep_adj', 'eff_o49_22_melee_sleeping', 'b1_friendly_eff22_sleep', 'c14d_wizard_melee_sleeping_ghost'],
  },
  {
    id: 23,
    namePt: 'Polimorfo',
    nameEn: 'Polymorph',
    textPt: 'Muda as coisas para outros tipos.',
    textEn: 'Changes things into other types.',
    category: 'Status',
    targetScope: 'Animals, Scarecrow & Floor Items',
    summary:
      'Transforms every non-Wizard actor (Animals and Scarecrows) along the Beam into a different Animal species (preserving damage taken) and every floor Item into a different Item, including Keys.',
    explanation: [
      'Polymorph changes every Animal on the Beam into one of the other four Animal species uniformly at random, and changes a Scarecrow into any of the five Animal species while preserving friendly alignment. Sleep, poison, and drained flags persist.',
      'Polymorph preserves damage taken rather than current Health. If a damaged Rooster (3/4 Health, 1 damage taken) becomes a 1-Health Shrimp or Ghost, its new maximum Health is less than or equal to damage taken and it dies immediately.',
      'Every floor Item on the Beam becomes one of the four other Item types uniformly at random, including Keys. This can turn a Potion or Book into a Chest, Gem, or Key, or turn the Zone Key into a Treasure.',
    ],
    pseudocode: `for each non-Wizard actor (Animal or Scarecrow) along beam:
  dmg_taken = actor.max_health - actor.health
  actor.species = uniform random Animal species != actor.kind
  if actor.new_max_health <= dmg_taken:
    queue actor for Phase-3 deferred death
  else:
    actor.health = actor.new_max_health - dmg_taken
  mark Polymorph as triggered

for each floor Item along beam:
  item.kind = uniform random Item != item.kind
              // pool: {Key, Gem, Potion, Book, Chest}
  mark Polymorph as triggered

// Phase 3 resolves lethal polymorphs (triggers Golden if free)`,
    revealCondition:
      'Reveals when at least one non-Wizard actor (Animal or Scarecrow) or floor Item along the Beam is transformed.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids below it: Attack, Password, Shrimp Cocktail, Mask, Lizard Death, Frog Death, Rooster Death, Finish Off, Odd and Even, Exact Target, Blood, and The Earthquake. Forbidden below Teleport Other, Drain, Time Warp, Lost Treasure, and Hidden Treasure. Soft-banned with Teleport Other, Duplicate, Time Warp, and Expensive Kill in either order, and above Goliath, The Mirror, and Collection (1 in 3 pass rate).',
    quirks: [
      'Floor Items can polymorph into Keys (ID 0). This can produce extra Secret Door Keys or turn a Zone Key into another Item.',
      'Transforms Scarecrows into any of the five Animal species while preserving their friendly alignment and damage taken.',
      'Because damage taken is preserved, a damaged Frog or Rooster dies immediately if polymorphed into a species with maximum Health <= damage taken (and that kill triggers Golden).',
      'Preserves friendly alignment, so polymorphing a Friendly Ghost can convert it into a Friendly Lizard, Frog, or Rooster.',
    ],
    strategy: [
      'Polymorph wounded Frogs and Roosters to roll for weaker species or lethal transformations, or polymorph full-Health Roosters knowing they can only roll weaker species.',
      'Polymorph unneeded Potions (at 5 Health) or Books (once Wands are known) to roll for Gems, Keys, or 5-point Chests.',
    ],
    traceIds: ['eff_o47_23_polymorph', 'syn_o50b_23_poly_hp', 'eff_o52_23_1item_key', 'eff_o52_23_1item_gem', 'eff_o71_23_poly_gem_roll0'],
  },
  {
    id: 24,
    namePt: 'Duplicar',
    nameEn: 'Duplicate',
    textPt: 'Copia as coisas.',
    textEn: 'Copies things.',
    category: 'Economy',
    targetScope: 'Animals, Scarecrow & Floor Items',
    summary:
      'Copies every Animal, Scarecrow, and floor Item along the Beam onto an open neighboring tile perpendicular to the Beam.',
    explanation: [
      'Duplicate first clones every non-Wizard actor on the Beam (including Friends and Scarecrows, keeping exact Health and statuses, with copies skipping their spawn turn), then clones every floor Item on the Beam.',
      'Each clone spawns on a random open, unoccupied tile perpendicular to the Beam’s local direction at that tile. If both perpendicular sides are walled or occupied, no copy spawns.',
      'Every cloned Item (including Keys) counts toward the Zone 10-extra-Treasure cap. Once 10 extra Treasures have spawned in the Zone, Duplicate continues copying Animals but stops copying Items.',
    ],
    pseudocode: `for each non-Wizard actor on beam (with local beam dir d):
  cands = open, actor-free perp neighbors of tile rel to d
  if cands is non-empty:
    spawn exact copy of actor at random candidate
    skip copy on this turn's Animal phase
    mark Duplicate as triggered

for each floor Item on beam (with local beam dir d):
  if extra_treasures_spawned >= 10:
    break
  cands = open, item-free perp neighbors of tile rel to d
  if cands is non-empty:
    spawn copy of Item at random candidate
    extra_treasures_spawned += 1
    mark Duplicate as triggered`,
    revealCondition:
      'Reveals when at least one non-Wizard actor or floor Item is copied onto an open perpendicular tile.',
    samplingNotes:
      'Max 1 copy across active Wands 1–5. Member of the 6-Effect treasure-economy clique: mutually hard-banned with Energy, Lost Treasure, Hidden Treasure, The Pillar, and Golden. Forbids Toxic below it. Forbidden below New Shrimp, Teleport Other, Time Warp, and Collection. Soft-banned with Polymorph in either order, above 14 combat Effects (Attack, Password, Shrimp Cocktail, Mask, Lizard/Frog/Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Sleep, Expensive Kill), and below The Mirror (1 in 3 pass rate).',
    quirks: [
      'Uses the local post-Reflection beam direction on each tile, rotating its perpendicular copy axis by 90 degrees around corners.',
      'Clones Friends and Scarecrows, duplicating active allies. Cloned Animals immediately trigger floor Thorns on their landing tile (with any Ghost on Death replacement Ghost skipping its spawn turn).',
      'Clones Keys, Gems, Potions, Books, and Chests, and every Item copy increments the Zone 10-extra-Treasure cap. An Item cloned onto the Wizard’s tile is collected by the unified end-of-cast pickup only if the Wizard still stands there when the cast ends (not if Teleport moved the Wizard away).',
      'Newly duplicated Animals skip the current turn’s Animal phase.',
    ],
    strategy: [
      'Align Chests, Gems, or Keys with open perpendicular tiles to multiply Score, Artifact unlocks, and Secret Door Keys.',
      'Combine Duplicate with Energy or Recharge Lantern to copy Chests up to the 10-extra-Treasure cap per Zone.',
      'Clone a Friendly Rooster or Scarecrow for extra combat strength, or clone a hostile Rooster when you hold Rooster Death for additional Treasure drops.',
    ],
    traceIds: ['eff_o47_24_duplicate', 'eff_o51_24_iso_0', 'eff_o52_24_frog_only', 'eff_o52_24_gem_only', 'c1_cap10_duplicate', 'c13d_reflection_duplicate_axis', 'w2_beam_28_double_deferred_book_dup_wiz_plus_teleport'],
  },
  {
    id: 25,
    namePt: 'Esgotar',
    nameEn: 'Drain',
    textPt: 'Remova as melhorias dos animais.',
    textEn: 'Removes upgrades from animals.',
    category: 'Status',
    targetScope: 'Animals Only (skips Scarecrow)',
    summary:
      'Removes all active Streak Wand and Trait upgrades from every upgraded Animal along the Beam. Appears only in Streak Games with upgraded Animals.',
    explanation: [
      'Starting on Game 5 of a Streak, Animal species unlock Streak Wands and Traits. Drain permanently disables both Streak Wands and passive Traits on every upgraded Animal along the Beam.',
      'Drain never generates during Games 1 through 4 when no species carry upgrades. In Games 5+, it triggers and reveals only when hitting a non-drained Animal whose species has at least one active Streak upgrade.',
      'Stripping both flags turns upgraded Animals back into standard Animals, disabling traits like Can Pass Through Walls, First Strike Hits for Two, and Ghost When It Dies.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-Scarecrow Animal on tile
     and Animal has an active Streak Wand or Trait:
    clear active Streak Wand and Trait flags on Animal
    mark Drain as triggered`,
    revealCondition:
      'Reveals when the Beam strips active Streak upgrades from at least one upgraded Animal.',
    samplingNotes:
      'Max 1 copy across active Wands 1–5. Excluded from generation and re-rolls during Games 1–4 when no Animal upgrades are active. Forbids Polymorph below it. Forbidden below Attack, Password, Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Teleport Other, Sleep, Time Warp, Expensive Kill, and The Earthquake.',
    quirks: [
      'Cannot appear until Game 5 of a Streak, when the first Animal upgrade unlocks.',
      'Clears both Streak Wand and passive Trait flags (two independent drain flags) in one cast.',
      'With a trailing Additional (Effect 29), Drain triggers Additional once per stripped flag, firing twice if it strips both a Streak Wand and a passive Trait from the same Animal.',
      'Does not trigger on Animals without active Streak upgrades or on Animals already drained.',
    ],
    strategy: [
      'Use Drain before killing an Animal carrying Trait 10 (Ghost When It Dies) to prevent the replacement Ghost from spawning.',
      'Neutralize high-threat Streak Traits (Can Pass Through Walls, First Strike Hits for Two) and undrained Streak Wands before closing to melee.',
    ],
    traceIds: ['eff25_drain_ghost'],
  },
  {
    id: 26,
    namePt: 'O Tóxico',
    nameEn: 'Toxic',
    textPt: 'Bate um animal cada cinco ações.',
    textEn: 'Hits an animal every five actions.',
    category: 'Status',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Poisons every non-poisoned Animal and Scarecrow along the Beam so they take 1 damage and skip their turn every 5th turn, even while asleep.',
    explanation: [
      'Toxic applies poison to every non-poisoned non-Wizard actor on the Beam. On every 5th turn of a poisoned actor (after four normal turns), it takes 1 damage and skips both movement and attacks for that turn.',
      'Toxic stores the index of the Wand that applied it. If a poisoned Animal later dies to a Toxic tick and that Wand has Golden, the kill drops an extra Treasure and reveals Golden.',
      'Toxic ignores alignment, affecting Friends and Scarecrows, and ticks through Sleep without waking the sleeping actor.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-poisoned non-Wizard actor stands on tile:
    actor.poisoned = true
    actor.poison_source = this Wand
    actor.toxic_counter = 0
    mark Toxic as triggered

// Each turn of a poisoned non-Wizard actor (before Sleep):
if actor.toxic_counter == 4:
  actor.toxic_counter = 0
  deal 1 dmg (triggers Golden on poison_source if lethal)
  end actor's turn immediately
else:
  actor.toxic_counter += 1`,
    revealCondition:
      'Reveals when the Beam poisons at least one non-poisoned Animal or Scarecrow (fizzles on already-poisoned actors).',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids below it: Attack, Password, Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Expensive Kill, and The Earthquake. Forbidden below Teleport Other, Duplicate, and Time Warp. Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Ticks before the Sleep check, so a sleeping poisoned Animal takes damage and dies without waking.',
      'On every 5th turn, the poisoned actor skips moving and attacking even when adjacent to the Wizard.',
      'Remembers its source Wand so a lethal delayed Toxic tick triggers and reveals Golden on that Wand.',
      'Re-applying Toxic resets the counter to 0 and updates the source Wand. Wizard Toxic from a Streak Wand ticks every 10 non-Instant player Actions instead of every 5 turns.',
    ],
    strategy: [
      'Apply Toxic to Frogs and Roosters early while kiting around Walls, using the 5th-turn skip to move past them safely.',
      'Pair Toxic with Sleep (across two Wands or Mushrooms upgrades) to kill high-Health Foes without taking hits.',
    ],
    traceIds: ['eff_o47_26_toxic_cast', 'eff_o47_26_toxic_t5', 'b1_friendly_eff26_toxic', 'c10b_golden_toxic_delayed_kill'],
  },
  {
    id: 27,
    namePt: 'Urdidura do Tempo',
    nameEn: 'Time Warp',
    textPt: 'Mova coisas para próxima zona.',
    textEn: 'Moves things to the next zone.',
    category: 'Displacers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'Removes every Animal, Scarecrow, and floor Item along the Beam from the current Zone and places them in the next Zone (or Zone 1 of the next Game after Zone 5).',
    explanation: [
      'Time Warp removes every non-Wizard actor and floor Item on the Beam and stores them in the inter-Zone warp queue. When you step through the Exit Door into the next Zone, they appear alongside the new Zone’s spawns.',
      'Warped actors and Items spawn at their saved grid coordinates when free, or at the nearest unoccupied tile by Manhattan distance (ties broken randomly).',
      'Time Warp crosses Zone 5 Victory into Zone 1 of the next Streak Game, allowing you to carry Friends, Scarecrows, Chests, Potions, or Keys across Games.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-Wizard actor stands on tile:
    remove actor and append to warped_actors
    mark Time Warp as triggered
  if floor Item sits on tile:
    remove Item and append to warped_items
    mark Time Warp as triggered

// Upon entering next Zone (or Game k+1 Zone 1 after Zone 5):
for each actor in warped_actors:
  place at nearest free tile to saved coordinates
for each item in warped_items:
  place at nearest item-free tile to saved coordinates`,
    revealCondition:
      'Reveals when at least one non-Wizard actor or floor Item along the Beam is moved to the next Zone.',
    samplingNotes:
      'Max 1 copy across active Wands 1–5. Forbidden with Teleport Other in either order. Forbids 22 target-dependent Effects below it (Attack, Password, Shrimp Cocktail, Mask, Lizard/Frog/Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Sleep, Polymorph, Duplicate, Drain, Toxic, The Mirror, Collection, Expensive Kill, The Earthquake). Forbidden below Fire, Thorns, Lost Treasure, and Hidden Treasure. Soft-banned with Polymorph in either order (1 in 3 pass rate, though Polymorph below it is already hard-banned).',
    quirks: [
      'Warping the Zone’s locked Treasure removes it from its enclosure, unlocks all purple Locks immediately, and delivers the Treasure in the next Zone.',
      'Items and actors warped in Zone 5 appear in Zone 1 of the next Streak Game.',
      'Entering a Secret Zone does not unpack warped actors or Items; they remain stored until the next main Zone.',
      'Preserves full actor state (Health, Friendly alignment, Sleep, Toxic, Drained), allowing Friendly Ghosts, charmed Frogs, and Scarecrows to carry forward.',
    ],
    strategy: [
      'Warp difficult Frogs or Roosters out of tight Zones, or warp a Zone 5 threat away to exit immediately (remembering it appears in the next Game’s Zone 1).',
      'Warp surplus Potions at 5 Health, extra Keys, or Roosters from a 10/10 capped Zone into a fresh Zone.',
    ],
    traceIds: ['eff_o48_27_timewarp_cast', 'eff_o48_27_timewarp_exit', 'eff_o53_27_act_exit', 'eff_o54_27_act_collide_wiz'],
  },
  {
    id: 28,
    namePt: 'O Espelho',
    nameEn: 'The Mirror',
    textPt: 'Mata um inimigo com o mesmo tipo.',
    textEn: 'Kills an enemy of the same type.',
    category: 'Area Damage',
    targetScope: 'Foes Only (inimigos)',
    summary:
      'For each Animal touched by the Beam, kills one random other living Foe of the same species anywhere in the Zone.',
    explanation: [
      'For each non-Wizard actor on the Beam, The Mirror searches the entire Zone (ignoring Walls and distance) for another living hostile Animal of the same species and kills one at random.',
      'The actor on the Beam is not killed by The Mirror; it serves only as the species reference. Because The Mirror strictly checks for Foes ("inimigos"), it never kills Friends or Scarecrows.',
      'A Friendly Animal on the Beam still serves as a valid species reference, letting you fire through a Friendly Ghost or Frog to kill a hostile twin elsewhere in the Zone.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if non-Wizard actor src stands on tile:
    cands = all other on-board Foes with same species as src
    if cands is non-empty:
      pick random victim from cands
      kill victim (triggers Golden if victim's tile is free)
      mark The Mirror as triggered`,
    revealCondition:
      'Reveals when at least one other same-species Foe elsewhere in the Zone is killed.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbidden below Attack, Password, Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Teleport Other, Time Warp, Expensive Kill, and The Earthquake. Soft-banned above Duplicate and below Polymorph (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'One of four Wand Effects that strictly require Foes ("inimigos") as victims: never kills Friends or Scarecrows.',
      'A Friend on the Beam can trigger The Mirror to kill a hostile twin of the same species.',
      'Cannot trigger from a Scarecrow because there are no hostile Scarecrows.',
      'If two hostile Frogs stand on the same Beam, the first Frog kills the second Frog before the Beam reaches the second Frog’s tile, resulting in one kill.',
    ],
    strategy: [
      'Zone waves frequently spawn pairs of the same species. Target the nearer Animal to kill its twin across the Zone.',
      'Fire The Mirror through a Friendly Frog to eliminate incoming reinforcement Frogs from anywhere in the Zone.',
    ],
    traceIds: ['eff_o48_28_mirror', 'eff_o51_28_iso_0', 'b1_friendly_eff28_mirror_hit_friendly', 'b1_friendly_eff28_mirror_target_friendly'],
  },
  {
    id: 29,
    namePt: 'Adicional',
    nameEn: 'Additional',
    textPt: 'Bate inimigo quando efeito anterior acontece.',
    textEn: 'Hits an enemy when the previous effect occurs.',
    category: 'Area Damage',
    targetScope: 'Foes Only (inimigos)',
    summary:
      'Deals 1 damage to a random Foe off the current Beam tile whenever the immediately preceding Effect slot triggers, including Beam Modifiers.',
    explanation: [
      'Additional watches only the slot directly above it on the same Wand. Each time that preceding slot triggers, Additional deals 1 damage to one random living on-board Foe anywhere in the Zone, ignoring Walls.',
      'Triggered Beam Modifiers (Penetration, Wrap, Reflection, Short Beam) also feed Additional on every step where they trigger. Reflection directly above Additional deals 1 damage on each corner turn.',
      'During the per-tile Beam walk, Additional excludes only the current Beam tile (off-beam Fire or Debris victims are not excluded). It is strictly Foe-only ("inimigos") and skips Friends, Scarecrows, and doorway-queued Frogs.',
    ],
    pseudocode: `// Runs on each step/phase where preceding slot triggered:
if preceding slot did not trigger here:
  return not triggered
cands = all living on-board Foes not on exclude_tile
        (exclude_tile = current Beam tile during walk)
if cands is non-empty:
  pick random target from cands
  deal 1 damage to target (triggers Golden if lethal)
  mark Additional as triggered`,
    revealCondition:
      'Reveals when the preceding slot triggers and Additional deals damage to at least one eligible Foe.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Never appears in slot 1 (top slot) during generation or slot re-rolls. Forbidden below Instant on the same Wand. Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Strictly Foe-only: skips Friends, Scarecrows, and doorway-queued reinforcement Frogs.',
      'Triggered Beam Modifiers (Penetration, Wrap, Reflection, Short Beam) trigger a following Additional on every step where they fire, allowing Reflection plus Additional to strike multiple times in one cast.',
      'Passive slots (Savings, Golden, Instant, Protect) never fire in the slot loop, so Additional below them cannot trigger unless that slot is replaced by Forget.',
      'If Forget on an unrevealed slot or Identify on a revealed slot fizzles right above Additional, Additional does not trigger.',
      'During the Beam walk, excludes only the current Beam tile, not off-beam Fire or Debris targets. Thus Fire above Additional can hit the same off-beam Foe twice.',
    ],
    strategy: [
      'Pair Additional beneath frequent triggers such as Strong Right Arm, Build, Collection, Sleep, or Reflection for global Foe damage.',
      'Use Additional to kill Ghosts across Walls without chasing them into corners.',
    ],
    traceIds: ['eff_o48_29_add_after_sleep', 'eff_o48_29_add_after_earth', 'b1_friendly_eff29_additional_friendly_only', 'c7a_forget_unrevealed_additional'],
  },
  {
    id: 30,
    namePt: 'Construir',
    nameEn: 'Build',
    textPt: 'Cria uma parede se não separa.',
    textEn: 'Creates a wall if it does not split the room.',
    category: 'Terrain',
    targetScope: 'Terrain & Doors',
    summary:
      'Places a permanent inner Wall directly in front of the Wizard in the cast direction, provided doing so does not reduce the Wizard’s reachable tiles.',
    explanation: [
      'Build converts the open edge immediately between the Wizard’s tile and the first Beam tile into a permanent inner Wall. The new Wall blocks movement, sightlines, and non-Penetration Beams for the rest of the Zone.',
      'Before placing the Wall, Build checks tile connectivity from the Wizard while treating purple Locks as impassable. If placing the Wall would disconnect any reachable tile, Build fails and stays unrevealed.',
      'Because only currently reachable tiles are checked, you can still place Walls adjacent to locked enclosures, create 3-wall pockets for Hidden Treasure, or build isolated Walls for The Pillar.',
    ],
    pseudocode: `edge = edge directly in front of Wizard in cast direction
if edge is Open:
  before = count of tiles reachable from Wizard over Open edges
  after = count of tiles reachable if edge becomes Wall
  if after == before:
    set edge to Wall
    mark Build as triggered`,
    revealCondition:
      'Reveals when a Wall is placed directly in front of the Wizard without disconnecting reachable tiles.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. No HardBan or SoftBan constraints.',
    quirks: [
      'Treats purple Locks as impassable during its connectivity check, preventing sealing the sole open path around a locked vault.',
      'Runs before the live Beam walk regardless of slot order (after Beam geometry is traced), so the current cast’s Beam still travels down the lane while the new beam-entry Wall immediately triggers Debris and The Pillar (before step 0) and counts toward Hidden Treasure on the first Beam tile.',
      'Demolition skips the beam-entry edge directly in front of the Wizard, so a Wand with both Build and Demolition leaves the newly built Wall intact.',
      'Checks connectivity before Demolition removes any downstream Wall, so Build still fails when placing the entry Wall would trap the first tile.',
    ],
    strategy: [
      'Place a Wall directly in front of an approaching Frog or Rooster to force a longer path.',
      'Combine Build with Debris, Hidden Treasure, or The Pillar to create useful Walls on demand.',
    ],
    traceIds: ['eff_o48_30_build', 'eff_o49_30_build_split', 'eff_o55b_30_build_vs_lock', 'pht_01_build_then_pillar_isolated', 'pht_02_pillar_slot0_build_slot4_isolated'],
  },
  {
    id: 31,
    namePt: 'Demolição',
    nameEn: 'Demolition',
    textPt: 'Destrói a parede.',
    textEn: 'Destroys the wall.',
    category: 'Terrain',
    targetScope: 'Terrain & Doors',
    summary:
      'Destroys every inner Wall that the Beam stops against, pierces via Penetration, or bounces off via Reflection. Never destroys outer borders or purple Locks.',
    explanation: [
      'Demolition removes interior Walls along the Beam’s edge contacts to open shortcuts or enter locked enclosures bordered by ordinary Walls. Outer Zone borders and purple Locks cannot be destroyed.',
      'When paired with Penetration or Reflection, Demolition breaks every inner Wall struck along the Beam: walls pierced by Penetration, walls bounced off by Reflection, and the final blocking Wall.',
      'If destroying a Wall opens a walkable path from the Wizard to the Zone’s locked Treasure, the auto-unlock rule immediately opens all remaining purple Locks.',
    ],
    pseudocode: `for each step i along beam:
  if beam struck an inner Wall leaving step i
     (stopped, pierced, or reflected):
    set that Wall to Open
    mark Demolition as triggered`,
    revealCondition:
      'Reveals when at least one inner Wall is destroyed (never triggers on outer borders or purple Locks).',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids The Pillar below it on the same Wand. No other HardBan or SoftBan constraints.',
    quirks: [
      'Never destroys purple Locks, outer perimeter walls, or the beam-entry Wall newly placed directly in front of the Wizard by Build.',
      'With Penetration or Reflection, destroys every pierced or bounced inner Wall even if Demolition sits above Penetration or Reflection, because Beam geometry is traced before Demolition runs.',
      'Runs on step-exit edges after on-tile effects at that step (so Debris and Hidden Treasure still read the intact Wall on the current tile regardless of slot order), and removes the Wall after the step’s edge-effect loop (so subsequent Beam tiles see the Wall gone while The Pillar on the same Wall still sees it intact).',
      'Also checks the exit edge of the Beam’s final tile when Short Beam + Penetration stops on an Animal directly before an inner Wall, breaking that Wall while leaving Penetration hidden.',
      'Opening a walkable path to the locked Treasure triggers auto-unlock on all purple Locks at the end of the cast (not mid-beam), so remaining purple Locks stay intact for downstream The Pillar and Hidden Treasure checks during that same cast.',
    ],
    strategy: [
      'Check if the locked Treasure borders at least one inner Wall; breaking in with Demolition banks the Zone Key for the Secret Door.',
      'Remove choke-point Walls in Zones 3 and 4 to create loops for kiting Frogs and Roosters.',
    ],
    traceIds: ['eff_o48_31_demolition', 'eff_o49_31_demo_wall', 'eff_o49_31_demo_lock', 'c12a_penetration_demolition_2walls', 'c12c_demolition_before_penetration_2walls', 'pht_16_pen_demo_unlocks_lock_creates_pillar', 'pht_25_pen_hidden_demo_3wall_to_2wall', 'ec_32_shortbeam_penetration_skips_demo_and_pillar'],
  },
  {
    id: 32,
    namePt: 'A Saída',
    nameEn: 'The Exit',
    textPt: 'Mova a porta aqui.',
    textEn: 'Moves the door here.',
    category: 'Terrain',
    targetScope: 'Terrain & Doors',
    summary:
      'When the Beam touches an outer border edge anywhere along its path (including Reflection or Wrap), moves the Zone’s Exit Door to the last outer border touched.',
    explanation: [
      'Whenever the Beam contacts any outer border wall (stopping against it, bouncing via Reflection, or crossing via Wrap), The Exit moves the Zone’s Exit Door to the last outer border edge touched.',
      'If a Reflection Beam bounces off an outer wall and later stops against an interior Wall, The Exit still triggers and moves the Exit Door to that last outer border contact.',
      'If that last outer border edge already holds the Exit Door, nothing changes and The Exit stays unrevealed.',
    ],
    pseudocode: `if beam touched at least one outer border side:
  (pos, side) = beam.last_outer // stop, bounce, or wrap
  new_exit = Door(side, coordinate along side)
  if new_exit != current_exit:
    current_exit = new_exit
    mark The Exit as triggered`,
    revealCondition:
      'Reveals when the Beam touches an outer border wall and moves the Exit Door to a different edge.',
    samplingNotes:
      'Max 1 copy across active Wands 1–5. No HardBan or SoftBan constraints.',
    quirks: [
      'Uses the last outer border edge touched anywhere along the Beam, including Reflection bounces and Wrap crossings, even if the Beam later ends at an inner Wall.',
      'Does not trigger or reveal if that outer edge is already the current Exit Door.',
      'Unlike the Artifact Exit upgrades on Escape Cloak (+59) and Trash Rod (+74), which move the Exit nearest the Wizard, this Effect moves the Exit to the Beam’s last outer contact.',
    ],
    strategy: [
      'Move the Exit Door next to the Wizard in Zone 5 for immediate Victory, or next to the locked Treasure to loot and leave in one turn.',
      'Remember that the Exit Door position also sets your Entrance Door edge in the next Zone.',
    ],
    traceIds: ['eff_o48_32_exit_move', 'eff_o49_32_exit_inner_wall', 'eff_o49_32_exit_outer', 'eff_o50_32_exit_clean'],
  },
  {
    id: 33,
    namePt: 'Os Espinhos',
    nameEn: 'Thorns',
    textPt: 'Faz espinhos em espaços sem paredes.',
    textEn: 'Creates thorns in spaces with no walls.',
    category: 'Area Damage',
    targetScope: 'Terrain & Doors',
    summary:
      'Places floor Thorns on every unoccupied Beam tile that has all four edges open. Any actor entering Thorns takes 1 damage and clears them.',
    explanation: [
      'Along the Beam, Thorns spawns a floor hazard on every tile that has zero bordering Walls, Locks, or outer edges, no existing Thorns, and no actor standing on it.',
      'Any actor entering a Thorns tile takes 1 damage and clears the Thorns. This applies to Foes, Friends, entering reinforcement Frogs, and the Wizard (via walking, Teleport, or Permutation Sphere).',
      'Each Thorns tile remembers its source Wand. If an Animal dies to Thorns on a later turn and that source Wand has Golden, the kill drops an extra Treasure and reveals Golden.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if all 4 edges Open and no Thorns and no actor on tile:
    place Thorns on tile (tagged with this Wand)
    mark Thorns as triggered

// When any actor enters a tile with Thorns:
clear Thorns on tile
deal 1 dmg to actor (if non-Wizard dies, trigger source Golden)`,
    revealCondition:
      'Reveals when at least one empty, wall-free Beam tile receives Thorns.',
    samplingNotes:
      'Max 1 copy across active Wands 1–5. Forbids Teleport Other and Time Warp below it on the same Wand. Soft-banned with Explosion in either order (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Because outer perimeter tiles border an outer edge, Thorns can appear only inside the inner 3×3 region of the 5×5 board.',
      'Never places Thorns beneath an Animal or Scarecrow already standing on the tile.',
      'Remembers its source Wand so a delayed Thorns kill triggers and reveals Golden on that Wand.',
      'Animals moved or spawned onto Thorns by Teleport Other, Duplicate, New Shrimp, or Permutation Sphere all trigger those Thorns immediately (with any Ghost on Death replacement Ghost skipping its spawn turn).',
    ],
    strategy: [
      'Place Thorns along central tiles that pursuing Foes cross to kill Shrimps and Ghosts or soften Lizards.',
      'Check your own route to the Key, Treasure, and Exit before creating Thorns so you do not step on them yourself.',
    ],
    traceIds: ['eff_o48_33_thorns', 'eff_o48_33_step_thorns', 'eff_o49_33_wiz_step_thorns', 'c8_thorns_occupied_tile', 'c10a_golden_thorns_delayed_kill'],
  },
  {
    id: 34,
    namePt: 'Poupança',
    nameEn: 'Savings',
    textPt: 'Essa varinha pode acomodar cargas adicionais.',
    textEn: 'This wand can hold additional charges.',
    category: 'Utility',
    targetScope: 'Wands & Charges',
    summary:
      'Passive. Allows this Wand to store up to 6 Charges instead of capping at 1 when recharged by Zone Exits, Energy, or Recharge Lantern.',
    explanation: [
      'Standard active Wands cap at 1 Charge, wasting any Zone-exit recharge if unused. Savings raises the Wand’s Charge cap to 6 (1 base Charge plus 5 extra).',
      'Savings triggers whenever the Wand is recharged while already holding at least 1 Charge, via stepping through an Exit Door, entering a Secret Zone, Energy, or Recharge Lantern.',
      'Activating Recharge Lantern also reveals Savings on every active Wand currently holding 1 to 5 Charges.',
    ],
    pseudocode: `// Passive modifier checked whenever this Wand is recharged:
if wand.charges == 0:
  wand.charges = 1
else if wand has Savings and wand.charges < 6:
  wand.charges += 1
  reveal Savings on this Wand`,
    revealCondition:
      'Reveals when this Wand gains a Charge while already holding at least 1 Charge, or when Recharge Lantern is used while this Wand holds 1–5 Charges.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. No HardBan or SoftBan constraints.',
    quirks: [
      'Hard-capped at 6 Charges across all recharge sources (Zone Exit, Energy, and Recharge Lantern, including Recharge Lantern +16 Savings where 4 goes to 6 and 5 caps at 6).',
      'Recharging a 0-Charge Savings Wand to 1 on Zone Exit does not reveal Savings; it must already hold at least 1 Charge when recharged.',
      'Does not count as a triggered slot inside the cast loop, so Additional placed directly below Savings never triggers.',
    ],
    strategy: [
      'Leave an uncast Wand charged across Zone 1 to test whether it climbs to 2 Charges in Zone 2.',
      'Stockpile Charges on a Savings Wand carrying strong combat or treasure Effects using Energy or Recharge Lantern.',
    ],
    traceIds: ['eff_o48_34_energy_sav_1', 'eff_o49_34_cap_5to6', 'b1_eff34_savings_cap_zone_exit', 'b2_eff34_cap_5_6_7_8_9_exit', 'd_art2_upg16_savings_on_sav4'],
  },
  {
    id: 35,
    namePt: 'Coleção',
    nameEn: 'Collection',
    textPt: 'Toma o tesouro.',
    textEn: 'Takes the treasure.',
    category: 'Terrain',
    targetScope: 'Items & Economy',
    summary:
      'Immediately collects every floor Item along the Beam, including Keys, Gems, Potions, Books, and Chests.',
    explanation: [
      'Collection picks up every floor Item on the Beam remotely. Despite the tooltip saying "tesouro", it collects all five Item types: Keys, Gems, Potions, Books, and Chests.',
      'With Penetration, firing through purple Locks collects the locked Treasure remotely and triggers auto-unlock on all Locks in the Zone, letting you save the Zone Key for the Secret Door.',
      'Collecting a Book via Collection reveals a random active Wand slot immediately during the cast rather than waiting until after the Animal phase.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if floor Item sits on tile:
    collect Item immediately
    (Book reveals now; locked Treasure opens all Locks)
    mark Collection as triggered`,
    revealCondition:
      'Reveals when the Beam collects at least one floor Item.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Duplicate below it on the same Wand. Forbidden below Teleport Other, Time Warp, Lost Treasure, Hidden Treasure, The Pillar, and Golden. Soft-banned above Goliath and below Polymorph (1 in 3 pass rate).',
    quirks: [
      'Collects Keys as well as Gems, Potions, Books, and Chests.',
      'Forbidden below Lost Treasure, Hidden Treasure, The Pillar, and Golden so one cast cannot spawn and collect the same Treasure (Collection above them is allowed).',
      'Collecting a locked Treasure through Penetration unlocks all purple Locks immediately.',
      'Collecting a Book reveals a random Wand slot immediately, before lower slots on the same Wand run.',
    ],
    strategy: [
      'Collect Gems, Chests, and Keys from dangerous corners without walking adjacent to Foes.',
      'With Penetration, collect the locked Treasure first and pick up the Zone Key second to bank Secret Door Keys.',
    ],
    traceIds: ['eff_o48_35_collection'],
  },
  {
    id: 36,
    namePt: 'Tesouro Perdido',
    nameEn: 'Lost Treasure',
    textPt: 'Se o raio não toca animais, faz tesouro.',
    textEn: 'If the beam touches no animals, creates treasure.',
    category: 'Economy',
    targetScope: 'Items & Economy',
    summary:
      'Spawns one extra Treasure on the Beam’s final tile if zero Animals or Scarecrows stood on the Beam before the cast.',
    explanation: [
      'Before any slots run, the engine checks whether any non-Wizard actor stands on the Beam. If zero Animals and Scarecrows are on the Beam, Lost Treasure spawns one extra Treasure from the extra-Treasure deck onto the final tile.',
      'Like all Treasure generators, it requires the destination tile to have no floor Item and the Zone to be below its 10-extra-Treasure cap.',
      'Because actor presence is snapshotted before slots execute, killing or warping an Animal in an earlier slot does not enable Lost Treasure on that cast.',
    ],
    pseudocode: `if beam had zero non-Wizard actors before the cast:
  end = beam.end_tile
  if end exists and no Item on end
     and extra_treasures_spawned < 10:
    pop next Treasure from extra_deck (Gem/Potion/Book/Chest)
    spawn Treasure on end
    extra_treasures_spawned += 1
    mark Lost Treasure as triggered`,
    revealCondition:
      'Reveals when an actor-free Beam spawns an extra Treasure on an item-free final tile.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Member of the 6-Effect treasure-economy clique: mutually hard-banned with Energy, Duplicate, Hidden Treasure, The Pillar, and Golden. Forbids Teleport Other, Polymorph, Time Warp, and Collection below it. Soft-banned with Teleport in either order (1 in 3 pass rate).',
    quirks: [
      'Checks whether any Animal or Scarecrow stood on the Beam before slots executed; clearing an Animal in an earlier slot does not satisfy it.',
      'Counts Friends and Scarecrows as Animals, so firing through a Friend or Scarecrow prevents spawning.',
      'Does not trigger if the final tile holds an Item or if 10 extra Treasures have already spawned in the Zone.',
    ],
    strategy: [
      'Fire Lost Treasure along an empty lane before exiting each Zone to collect free Gems, Potions, Books, and Chests.',
      'Combine with Energy or Recharge Lantern to approach the 10-extra-Treasure cap while monitoring the reinforcement Frog timer.',
    ],
    traceIds: ['eff_o48_36_lost_treasure'],
  },
  {
    id: 37,
    namePt: 'Tesouro Escondido',
    nameEn: 'Hidden Treasure',
    textPt: 'Com três paredes, faz tesouro.',
    textEn: 'With three walls, creates treasure.',
    category: 'Economy',
    targetScope: 'Items & Economy',
    summary:
      'Spawns an extra Treasure on every item-free Beam tile bordered on at least three sides (3 or 4) by Walls, Locks, or outer borders.',
    explanation: [
      'Hidden Treasure checks every tile on the Beam and counts how many of its four sides are blocked by interior Walls, purple Locks, or outer borders. Any item-free tile with at least three blocked sides (3 or 4) spawns one extra Treasure.',
      'A plain Beam can enter a three-walled tile only at its end tile. With Penetration, a single Beam can pierce multiple three-walled alcoves or empty four-walled rooms and spawn a Treasure in each one.',
      'Each spawn requires the tile to have no existing Item and respects the Zone 10-extra-Treasure cap.',
    ],
    pseudocode: `for each tile in beam.tiles:
  blocked = count of tile edges that are Wall, Lock, or outer
  if blocked >= 3 and no floor Item on tile
     and extra_treasures_spawned < 10:
    pop next Treasure from extra_deck
    spawn Treasure on tile
    extra_treasures_spawned += 1
    mark Hidden Treasure as triggered`,
    revealCondition:
      'Reveals when at least one Beam tile with three or four blocked sides spawns an extra Treasure.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Member of the 6-Effect treasure-economy clique: mutually hard-banned with Energy, Duplicate, Lost Treasure, The Pillar, and Golden. Forbids Teleport Other, Polymorph, Time Warp, and Collection below it. Soft-banned with Teleport in either order (1 in 3 pass rate).',
    quirks: [
      'Counts interior Walls, purple Locks, and outer borders, and triggers on 3 or 4 blocked sides (an empty 4-walled room pierced with Penetration qualifies; a 4-walled locked vault fails only while its Chest occupies the tile).',
      'Build runs before the live Beam walk regardless of slot order, so closing a third Wall on the first Beam tile immediately triggers Hidden Treasure on that same cast.',
      'Runs on-tile before step-exit Demolition, so [Demolition, Hidden Treasure] still triggers on a 3-wall dead end; however, with Penetration, Demolition on an earlier step removes the shared Wall before the next tile is checked, dropping a 3-wall downstream tile to 2 walls and preventing a spawn.',
      'Stops spawning once 10 extra Treasures have spawned in the Zone.',
    ],
    strategy: [
      'Check every Zone for dead-end alcoves and walled corners. Hidden Treasure still spawns when an Animal stands on that tile.',
      'Use Build to add a third Wall to an open corner or corridor tile to create a Hidden Treasure target on the same cast.',
    ],
    traceIds: ['eff_o48_37_hidden_treasure', 'c1_cap10_hidden_treasure', 'pht_22_demolition_before_hidden_3wall', 'pht_23_pen_hidden_4wall_no_demo', 'pht_25_pen_hidden_demo_3wall_to_2wall'],
  },
  {
    id: 38,
    namePt: 'O Pilar',
    nameEn: 'The Pillar',
    textPt: 'Faz tesouro atrás da parede isolada.',
    textEn: 'Creates treasure behind an isolated wall.',
    category: 'Economy',
    targetScope: 'Items & Economy',
    summary:
      'Spawns an extra Treasure behind every isolated inner Wall segment struck, pierced, or bounced off by the Beam.',
    explanation: [
      'An isolated Wall ("parede isolada") is a single interior Wall segment whose two corner endpoints touch no other Wall, purple Lock, or outer border.',
      'Whenever the Beam stops against, pierces via Penetration, or bounces off an isolated inner Wall (or faces one newly placed by Build), The Pillar spawns one extra Treasure on the tile immediately behind that Wall.',
      'Each spawn requires the destination tile to have no floor Item and respects the Zone 10-extra-Treasure cap. Piercing two isolated Walls with Penetration spawns behind both.',
    ],
    pseudocode: `// Inner Wall is isolated iff both corner vertices have deg == 1
// (no other Wall, Lock, or outer border touches either end).
for each step i along beam:
  if beam struck an isolated inner Wall leaving step i:
    behind = tile on far side of that Wall
    spawn extra Treasure on behind (if item-free and < 10-cap)
    if spawned: mark The Pillar as triggered`,
    revealCondition:
      'Reveals when an extra Treasure spawns behind an isolated inner Wall.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Member of the 6-Effect treasure-economy clique: mutually hard-banned with Energy, Duplicate, Lost Treasure, Hidden Treasure, and Golden. Forbids Collection below it. Forbidden below Demolition.',
    quirks: [
      'Both endpoints of the Wall segment must touch zero other Walls, Locks, or outer borders; a purple Lock touching one endpoint disqualifies it until unlocked.',
      'Because Build runs before the live Beam walk regardless of slot order, placing a new isolated Wall directly in front of the Wizard triggers The Pillar on the beam-entry edge before step 0 (so slot 0 Collection immediately picks up a Treasure spawned on an empty first tile, while an existing Item on that tile blocks The Pillar before Collection clears it). Conversely, if Build attaches to an existing isolated Wall further along the Beam, it disqualifies that Wall on the same cast.',
      'Triggers alongside Demolition on the same struck Wall regardless of slot order (Demolition removes the Wall after the step’s edge loop), on the beam-end exit edge when Short Beam + Penetration stops on an Animal directly before an isolated Wall, and when earlier-step Demolition turns a connected downstream Wall into an isolated Wall mid-beam.',
      'Collecting a Key mid-beam unlocks purple Locks immediately so a downstream Wall touching a Lock can become isolated on that cast; by contrast, auto-unlock from Demolition or collecting the locked Chest runs at the end of the cast, not mid-beam.',
      'If a reflected Beam strikes an isolated Wall directly adjacent to the Wizard so the Treasure spawns under the Wizard’s feet, unified end-of-cast pickup collects that Treasure automatically.',
    ],
    strategy: [
      'Zones 1 and 2 have sparse Walls where isolated segments occur frequently; fire unknown Wands at them to test for The Pillar.',
      'Create isolated Walls with Build in open space or with Demolition by removing attached neighboring Walls.',
    ],
    traceIds: ['eff_o48_38_pillar', 'c12b_penetration_pillar_isolated', 'pht_01_build_then_pillar_isolated', 'pht_11_pillar_then_demolition_isolated', 'pht_13_demo_creates_pillar_mid_beam', 'pht_33_collection_key_unlocks_mid_beam_pillar', 'ec_32_shortbeam_penetration_skips_demo_and_pillar', 'w2_beam_39_the_pillar_behind_isolated_wall_onto_wizard'],
  },
  {
    id: 39,
    namePt: 'Dourado',
    nameEn: 'Golden',
    textPt: 'Quando um animal morre, faz tesouro.',
    textEn: 'When an animal dies, creates treasure.',
    category: 'Economy',
    targetScope: 'Items & Economy',
    summary:
      'Passive. Every Animal or Scarecrow killed by this Wand (including delayed kills from its Thorns, Toxic, or Protect reflection) drops an extra Treasure on its tile.',
    explanation: [
      'Whenever any Effect on a Golden Wand kills a non-Wizard actor (including Attack, Fire, Explosion, instant-kill Effects, or lethal Polymorph), an extra Treasure spawns on the death tile.',
      'Golden also tracks delayed kills. If a Golden Wand creates Thorns, applies Toxic, or arms Protect, any Animal killed by those Thorns, Toxic ticks, or reflected Protect attacks drops a Treasure and reveals Golden.',
      'Drops require the death tile to have no existing floor Item and the Zone to be below its 10-extra-Treasure cap.',
    ],
    pseudocode: `// Passive modifier active for all kills caused by this Wand
// (including delayed kills from its Thorns, Toxic, or Protect):
on non-Wizard actor death caused by this Wand at tile:
  if tile has no floor Item and extra_treasures_spawned < 10:
    pop next Treasure from extra_deck
    spawn Treasure on tile
    extra_treasures_spawned += 1
    reveal Golden on this Wand`,
    revealCondition:
      'Reveals the first time an immediate or delayed kill caused by this Wand drops a Treasure.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Never appears in slot 5 (bottom slot) during fresh generation. During slot re-rolls (Forget, Haruspex +2, Trash Rod +73, or Animal Wand Forget), Golden can roll in slots 1–4 only if slot 5 holds one of the 19 qualifying damage/kill Effects (all combat Effects except Rooster Death). Member of the 6-Effect treasure-economy clique: mutually hard-banned with Energy, Duplicate, Lost Treasure, Hidden Treasure, and The Pillar. Forbids Collection below it.',
    quirks: [
      'Triggers on delayed kills from Thorns, Toxic, and Protect reflections originated by the Golden Wand.',
      'Secondary deaths caused by an exploding Scarecrow (+45) do not inherit Wand Golden and never drop Golden Treasures.',
      'Killing a Rooster with a Golden Wand drops only one Treasure, not two, because a tile holds at most one Item. On an empty tile, the kill still reveals Golden.',
      'If a Golden Wand kills an Animal standing on an existing Item or at 10/10 extra Treasures, no Treasure drops and Golden does not reveal.',
    ],
    strategy: [
      'Golden paired with Attack, Fire, Explosion, or The Earthquake generates extra Gems, Potions, Books, and Chests across every Zone.',
      'Wait for Animals to step off floor Items before killing them with a Golden Wand so drops are not lost.',
    ],
    traceIds: ['eff_o48_39_golden', 'c1_cap9_golden', 'c1_cap10_golden', 'c10a_golden_thorns_delayed_kill', 'c10b_golden_toxic_delayed_kill', 'w2_sys_37_reinf_cap5_exit_frog_pw_protect_full_codec_stress', 'w2_beam_40_earthquake_golden_cap9_friend_scarecrow45_thorns'],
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
      'Allows the Beam to pass through inner Walls and purple Locks instead of stopping. Casting still requires an open edge directly in front of the Wizard.',
    explanation: [
      'Once a Beam leaves the Wizard’s tile, Penetration lets it pass straight through all interior Walls and purple Locks. The Beam still stops at outer borders (unless paired with Wrap) and obeys Short Beam.',
      'Every Wand cast requires the edge directly in front of the Wizard to be open. Even with Penetration, you cannot fire directly through a Wall or Lock bordering the Wizard’s tile.',
      'Penetration enables reaching locked enclosures with Collection, Teleport, or Teleport Other, breaking multiple Walls with Demolition, and triggering The Pillar behind pierced isolated Walls.',
    ],
    pseudocode: `// Evaluated during Beam propagation after leaving Wizard tile:
if next edge is an inner Wall or Lock (not outer border):
  pierce straight through onto the next tile
  record pierced wall for Demolition and The Pillar
  mark Penetration as used (reveals Penetration)`,
    revealCondition:
      'Reveals only when the Beam pierces at least one inner Wall or purple Lock.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbidden with Reflection in either order. No other HardBan or SoftBan constraints.',
    quirks: [
      'Cannot cast directly into a Wall or Lock immediately adjacent to the Wizard; the first step out of the Wizard’s tile must be open.',
      'Pierces both regular inner Walls and purple Locks.',
      'Because Beam propagation runs before slot Effects, Penetration works identically in any slot from 1 to 5.',
      'Mutually hard-banned with Reflection (in engine priority, Reflection outranks Penetration if forced together).',
    ],
    strategy: [
      'Combine Penetration with Collection, Teleport, or Teleport Other to take locked Treasures through purple Locks and bank Keys for the Secret Door.',
      'Prioritize Penetration Wands in Zones 3 and 4 where Wall density blocks plain Beams.',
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
      'When the Beam hits an outer border wall, wraps it to the opposite edge of the same row or column, stopping before the Wizard or any visited tile.',
    explanation: [
      'When a Wrap Beam hits an outer border, it continues from the opposite outer border of the same row or column until hitting an inner Wall, an outer loop, or the Wizard’s tile.',
      'Crossing an outer border via Wrap still counts as touching that outer border for Earth Heal, Strong Right Arm, Energy, Left Root, and The Exit.',
      'Wrap stops strictly before entering the Wizard’s tile or any previously visited tile, so the Beam never hits the Wizard directly. However, Explosion on the tile behind the Wizard still damages the Wizard.',
    ],
    pseudocode: `// Evaluated during Beam propagation on hitting outer border:
opposite = tile on opposite border in same row/column
record touched_outer[dir] = true // triggers Effects 16..=19, 32
if opposite is Wizard or already visited:
  stop Beam (Wrap is not revealed)
else:
  continue Beam from opposite
  mark Wrap as used (reveals Wrap)`,
    revealCondition:
      'Reveals only when the Beam wraps across an outer border onto an unvisited non-Wizard tile.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbidden with Reflection in either order. No other HardBan or SoftBan constraints.',
    quirks: [
      'Crossing an outer border triggers Earth Heal (South), Strong Right Arm (East), Energy (North), Left Root (West), and The Exit.',
      'If the Wizard stands against the opposite outer edge so wrapping would land on the Wizard’s tile, the Beam stops and Wrap stays unrevealed.',
      'You still cannot cast directly into an outer border edge immediately bordering the Wizard.',
      'Combined with Penetration on a clear row or column, Wrap hits all four other tiles in that line and stops directly behind the Wizard.',
    ],
    strategy: [
      'Fire away from a pursuing Foe along an open lane to wrap behind it, or align Exact Target so the Beam stops on its tile behind you.',
      'Watch for Left Root or Explosion on Wrap Wands, because wrapping around an open lane ends one tile behind the Wizard.',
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
      'When the Beam hits a blocked edge at an L-corner (exactly one perpendicular edge open), turns 90 degrees and continues traveling.',
    explanation: [
      'When a Reflection Beam hits any Wall, Lock, or outer border, it checks the two edges perpendicular to its direction of travel. If exactly one is open, the Beam turns 90 degrees and continues.',
      'If both perpendicular edges are open (a T-junction) or both are blocked (a dead end), the Beam stops. Multiple L-corners can chain in one cast around the perimeter of open Zones.',
      'Bouncing off an outer border counts as touching that border for Earth Heal, Strong Right Arm, Energy, Left Root, and The Exit, allowing one cast to trigger multiple border Effects.',
    ],
    pseudocode: `// Checked first when Beam hits Wall, Lock, or outer border:
[left, right] = edges perpendicular to current travel dir
if exactly one of {left, right} is Open and in bounds:
  if blocked edge was an outer border:
    record touched_outer[dir] = true // triggers 16..=19, 32
  if next tile in open dir is Wizard or already visited on that axis:
    stop Beam (Reflection does NOT trigger or reveal)
  else:
    mark Reflection as used (reveals Reflection)
    turn into that dir and continue`,
    revealCondition:
      'Reveals whenever the Beam completes at least one 90-degree L-corner turn onto an unvisited (tile, axis) state (aborted turns into the Wizard or a visited axis do not reveal Reflection).',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Mutually hard-banned with both Penetration and Wrap. No other HardBan or SoftBan constraints.',
    quirks: [
      'Turns only at an L-corner (one perpendicular edge open, one blocked); stops at T-junctions and dead ends.',
      'Visited states are tracked per (tile, axis) (horizontal vs. vertical), so a reflected Beam can cross an earlier tile perpendicularly and hit an actor there twice, while stopping before re-entering a tile along the same or opposite direction or entering the Wizard’s tile (without revealing Reflection or firing Additional on that aborted corner).',
      'Outer-wall bounces trigger Earth Heal, Strong Right Arm, Energy, Left Root, and The Exit; inner-wall bounces trigger Demolition and The Pillar.',
      'With Additional directly below Reflection, every completed corner turn fires a separate Additional strike.',
      'At an L-corner, Fire and Debris both check the inside corner tile from two perpendicular Beam tiles, dealing 2 total damage there.',
      'Duplicate uses the local post-Reflection direction on each tile, rotating its copy axis 90 degrees after each turn.',
    ],
    strategy: [
      'In sparse Zones like Zone 1, fire along an outer edge into a corner to sweep multiple borders and trigger border Effects together.',
      'Pair Reflection with Fire or Debris to deal 2 damage to Lizards, Frogs, or Roosters tucked on inside corners.',
    ],
    traceIds: ['beam_o45_refl_outer_loop', 'beam_o45_refl_T', 'beam_o45_refl_U', 'syn_o50b_42_outer_walls', 'c13a_reflection_fire_corner', 'c13b_reflection_debris_corner', 'w2_beam_29_reflection_into_wizard_origin_additional_count'],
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
      'Stops the Beam on the first tile holding a living Animal or Scarecrow, revealing only when stopping actually shortens the Beam.',
    explanation: [
      'Normally, Beams pass through Animals until hitting a Wall, Lock, or outer border. Short Beam ends the Beam immediately on the first tile occupied by any non-Wizard actor.',
      'Although Short Beam prevents hitting multiple lined-up Foes or reaching an outer border behind an Animal, it makes any Animal the Beam’s end tile for Exact Target and centers Explosion directly on that Animal.',
      'Under the v1.10 rule, Short Beam reveals only when the Beam would otherwise have advanced onto another unvisited tile past that actor. Hitting an Animal backed directly against a Wall leaves Short Beam hidden.',
    ],
    pseudocode: `// Checked on each tile during Beam propagation (after Trait 13):
if non-Wizard actor stands on current tile:
  if Beam would otherwise advance onto a new unvisited tile:
    mark Short Beam as used (reveals Short Beam)
    stop Beam on current tile`,
    revealCondition:
      'Reveals only when stopping on a non-Wizard actor prevented the Beam from advancing onto a new unvisited tile (v1.10 rule).',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Mutually hard-banned with Odd and Even. No other HardBan or SoftBan constraints.',
    quirks: [
      'In v1.10, if the actor sits on the final tile before a Wall or outer border, or carries Trait 13 (Beams Stop Here), Short Beam does not shorten the Beam and stays unrevealed.',
      'With Penetration on the same Wand, stopping on an Animal directly before an inner Wall reveals Short Beam (leaving Penetration hidden) while still evaluating Demolition and The Pillar on that beam-end exit edge.',
      'Stops on Friends and Scarecrows as well as Foes.',
      'With Exact Target, kills the first actor hit anywhere on the board without needing a backstop Wall.',
      'With Explosion on an adjacent actor, centers the 3×3 blast next to the Wizard and deals 1 damage to the Wizard.',
    ],
    strategy: [
      'Use Short Beam plus Exact Target to kill Frogs and Roosters anywhere in open lanes.',
      'With Short Beam plus Explosion, fire only at Foes at least two tiles away so the blast does not hit the Wizard.',
    ],
    traceIds: ['beam_o45_short_stop', 'beam_o45_short_no_animal', 'beam_o45_short_last_tile', 'beam_o48_short_exact_last', 'ec_32_shortbeam_penetration_skips_demo_and_pillar'],
  },
  {
    id: 44,
    namePt: 'Instante',
    nameEn: 'Instant',
    textPt: 'Move de novo.',
    textEn: 'Move again.',
    category: 'Utility',
    targetScope: 'Wizard',
    summary:
      'Passive. When at least one non-Scarecrow Animal would act on this turn after casting, skips the Animal phase, Wizard Toxic tick, and reinforcement timer so you act again immediately.',
    explanation: [
      'After all five Wand slots finish, if at least one non-Scarecrow Animal would act during the upcoming turn, Instant skips the entire Animal phase, Wizard Toxic tick, and Zone reinforcement timer, returning control immediately.',
      'Solo Scarecrows, newly spawned Animals (from New Shrimp or Duplicate), completely walled-in Animals with zero passable edges, and inactive sleeping Animals do not trigger Instant. If no Animal can act, Instant stays hidden and the reinforcement timer ticks by 1.',
      'An awake Animal with at least one passable edge (even if blocked by an ally), a queued entering reinforcement Frog, any poisoned Animal (even asleep), or a pre-existing sleeping Foe open-adjacent to the Wizard or Scarecrow all trigger Instant.',
    ],
    pseudocode: `// Checked at end of cast (after all 5 slots):
if this Wand has Instant and any non-Scarecrow Animal
   (not skipped this turn) can act:
   // entering, poisoned, pre-asleep Foe adj to Wiz/Scarecrow,
   // or awake with at least one passable edge
  reveal Instant on this Wand
  check 5-Gem modal
  skip Animal phase, Wizard Toxic tick, and reinforcement timer`,
    revealCondition:
      'Reveals when the cast finishes with at least one non-Scarecrow Animal that would act on this turn.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids Additional below it on the same Wand. No other HardBan or SoftBan constraints.',
    quirks: [
      'Does not trigger or reveal when only a Scarecrow, only newly spawned Animals (New Shrimp/Duplicate), only completely walled-in Animals, or only inactive or just-slept Animals remain.',
      'If Sleep and Instant share a Wand and Sleep puts the last awake Foes to sleep on that cast, Instant does not trigger and stays hidden.',
      'If Protect shares a Wand with Instant, Protect remains armed across the skipped turn and activates on the next real Animal phase.',
      'Skips the Animal phase, Wizard Toxic tick, and reinforcement timer under the exact same condition as Recharge Lantern +23 and Trash Rod +78.',
    ],
    strategy: [
      'Use Instant to cast a combat or utility Wand and then immediately retreat, step through an Exit, or melee with Strong Right Arm before Foes move.',
      'Remember that Instant does not reveal in empty rooms; test Wands while at least one awake Animal is alive.',
    ],
    traceIds: ['eff_o48_44_instant', 'eff_o49_44_instant_frog', 'c11_protect_plus_instant'],
  },
  {
    id: 45,
    namePt: 'Proteger',
    nameEn: 'Protect',
    textPt: 'Reflete ataques na próxima ação.',
    textEn: 'Reflects attacks on the next action.',
    category: 'Utility',
    targetScope: 'Wizard',
    summary:
      'Passive. Shields the Wizard during the next Animal phase, preventing adjacent melee damage and reflecting that melee damage back onto every attacker.',
    explanation: [
      'Protect arms a shield for the next real Animal phase. When any adjacent Foe attempts a melee strike against the Wizard, the Wizard takes 0 damage and the attacker takes reflected melee damage instead.',
      'Protect reflects every melee strike aimed at the Wizard during that single Animal phase. If three adjacent Foes attack on that turn, all three take reflected damage.',
      'If Protect shares a Wand with Instant, the shield stays armed across the skipped turn and triggers during the next actual Animal phase.',
    ],
    pseudocode: `// At end of cast:
arm Wizard Protect shield (linked to this Wand)

// During next Animal phase (persists across Instant):
when Foe melee-attacks Wizard while Protect is armed:
  Wizard takes 0 damage
  deal attacker's melee damage back to Foe (1, or 2 w/ Trait 15)
  (if lethal and linked Wand has Golden, drop Treasure & reveal Golden)
  mark shield as reflected
after Animal phase:
  clear Protect shield
  if shield reflected >= 1 attack:
    reveal Protect on linked Wand`,
    revealCondition:
      'Reveals only when the shield reflects at least one melee attack against the Wizard.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. No HardBan or SoftBan constraints.',
    quirks: [
      'Persists across Instant-skipped turns until the next real Animal phase executes.',
      'Takes priority over Escape Cloak: when both apply on the same turn, Wand Protect handles the reflection and Escape Cloak is not consumed.',
      'Carries the originating Wand into deferred death cleanup: if the Protect Wand also holds Golden (Effect 39), a lethal Protect reflection drops an extra Treasure and reveals Golden on that Wand.',
      'Reflects melee attacks from Foes only; does not block Explosion, floor Thorns, Wizard Toxic, or hostile Streak Animal Wands.',
      'In Streak Games, Protect reflects the attacker’s full strike damage: a Foe with Trait 15 (First Strike Hits for Two) takes 2 reflected damage and spends its double-strike. A Foe with Trait 16 (Teleports After Attacking) still teleports if it survives the reflection.',
    ],
    strategy: [
      'Cast a Protect Wand while adjacent to multiple 1-Health Foes to kill them on their own turn without spending melee Actions.',
      'Because Protect reveals only upon reflecting an attack, casting an unknown Wand away from Foes does not rule out Protect.',
    ],
    traceIds: ['eff_o48_45_protect_reflect', 'eff_o49_45_protect_trigger', 'eff_o51_45_multi_t1', 'c11_protect_plus_instant', 'a8b_trait16_tp_after_protect_survive', 'w2_sys_37_reinf_cap5_exit_frog_pw_protect_full_codec_stress'],
  },
  {
    id: 46,
    namePt: 'Identificar',
    nameEn: 'Identify',
    textPt: 'Revela o efeito pela posição do Bruxo.',
    textEn: "Reveals the effect at the Wizard's position.",
    category: 'Utility',
    targetScope: 'Wands & Charges',
    summary:
      'Reveals the hidden active Wand Effect slot matching the Wizard’s cast-origin board tile (column selects Wand 1–5, row selects slot 1–5).',
    explanation: [
      'The 5×5 board maps directly onto your five active Wands. Columns 1 through 5 select active Wands 1 through 5 left to right, and rows 1 through 5 select slots 1 through 5 top to bottom.',
      'Identify runs in Phase 0 at the Wizard’s starting tile (after any Forget slots and before Beam tracing or Teleport), revealing that mapped slot if it is still hidden.',
      'If the mapped slot is already revealed, Identify does nothing: it neither reveals itself nor triggers a following Additional slot.',
    ],
    pseudocode: `// Phase 0 (runs at cast origin after Forget, before Beam tracing):
col = wizard.x // selects active Wand 1..5
row = wizard.y // selects Effect slot 1..5
if active_wand[col].slot[row] is not revealed:
  reveal active_wand[col].slot[row]
  mark Identify as triggered`,
    revealCondition:
      'Reveals when the Wizard stands on a tile whose corresponding active Wand slot is hidden, revealing that slot.',
    samplingNotes:
      'Max 1 copy across active Wands 1–5. Forbids Forget below it on the same Wand. No other HardBan or SoftBan constraints.',
    quirks: [
      'Does nothing if the slot at the Wizard’s tile is already revealed, and does not trigger a following Additional slot.',
      'Executes in Phase 0 at the Wizard’s cast origin before Beam tracing and Teleport, and strictly after any Forget slot on the same Wand: [Identify, Forget] on an unrevealed slot leaves Forget hidden while [Forget, Identify] on a revealed slot re-rolls and immediately reveals the new Effect.',
      'Never identifies slots on Personal Wand (the 6th Wand), because the 5×5 board maps only to active Wands 1–5.',
      'Because Identify executes in Phase 0 before Beam tracing, standing on Password’s mapped tile unlocks Password on that very same cast even when Identify sits below Password.',
    ],
    strategy: [
      'Stand on tiles mapped to unrevealed slots on Wands that rarely trigger (candidates for Password, Protect, or Rooster Death) before casting.',
      'Inspect slots 1 and 2 of unknown Wands before firing them in high-risk positions.',
    ],
    traceIds: ['eff_o48_46_identify', 'c7c_identify_revealed_additional', 'ec_01_identify_then_forget_same_slot', 'ec_02_forget_then_identify_same_slot', 'w2_beam_27_identify_slot1_unlocks_password_slot0_same_cast'],
  },
  {
    id: 47,
    namePt: 'Esquecer',
    nameEn: 'Forget',
    textPt: 'Muda o efeito pela posição do Bruxo.',
    textEn: "Changes the effect at the Wizard's position.",
    category: 'Utility',
    targetScope: 'Wands & Charges',
    summary:
      'Makes the Wizard forget a revealed active Wand Effect slot matching the Wizard’s cast-origin board tile, replacing it with a newly rolled hidden Effect.',
    explanation: [
      'Forget uses the same 5×5 Wand-coordinate grid as Identify (column 1–5 selects Wand 1–5, row 1–5 selects slot 1–5), activating in Phase 0 only when the mapped slot is already revealed.',
      'When triggered, Forget replaces that slot with a freshly sampled legal Effect (respecting slot bans, HardBans, SoftBans, and Golden-eligibility rules, without cross-Wand copy caps) and sets the slot back to unrevealed.',
      'Because Forget executes in Phase 0 before Identify, before Beam tracing, and before the cast snapshots its slots, replacing a Beam modifier, Instant, or another slot on the cast Wand takes effect immediately on that same cast.',
    ],
    pseudocode: `// Phase 0 (runs at cast origin BEFORE Identify & Beam tracing):
col = wizard.x // selects active Wand 1..5
row = wizard.y // selects Effect slot 1..5
if active_wand[col].slot[row] is revealed:
  next = sample_slot(
    active_wand[col].slots, row, has_upgraded_animals
  )
  active_wand[col].slot[row] = (effect: next, revealed: false)
  mark Forget as triggered`,
    revealCondition:
      'Reveals when the Wizard stands on a tile whose corresponding active Wand slot is already revealed, replacing and hiding it.',
    samplingNotes:
      'Max 1 copy across active Wands 1–5. Forbidden below Identify on the same Wand. No other HardBan or SoftBan constraints.',
    quirks: [
      'Does nothing if the mapped slot is still hidden; does not reveal Forget and does not trigger a following Additional slot.',
      'Runs in Phase 0 strictly before Identify regardless of slot order: [Forget, Identify] on a revealed slot re-rolls and immediately reveals the new Effect, whereas [Identify, Forget] on an unrevealed slot leaves Forget unrevealed.',
      'Runs before Beam tracing and before slot execution snapshots the five slots, so re-rolling a Beam modifier, Instant, or Forget itself changes what fires on that very same cast.',
      'Sets the replaced slot back to unrevealed (unlike Haruspex +2 Forget, which keeps the replacement revealed).',
      'Re-rolling ignores cross-Wand copy limits, so Forget can create duplicate copies of unique Effects (such as a second Duplicate or fourth Attack). Golden can roll in slots 1–4 only if slot 5 holds one of the 19 qualifying combat Effects.',
    ],
    strategy: [
      'Stand on the coordinates of Left Root, New Shrimp, or unwanted Short Beam to re-roll that slot off a useful Wand.',
      'Stand on Forget’s own coordinates to replace Forget itself with a new random Effect.',
    ],
    traceIds: ['c7a_forget_unrevealed_additional', 'c7b_forget_revealed_control', 'ec_01_identify_then_forget_same_slot', 'ec_02_forget_then_identify_same_slot', 'ec_03_forget_self_into_attack_and_additional', 'ec_04_forget_removes_instant_same_cast'],
  },
  {
    id: 48,
    namePt: 'Matar Caro',
    nameEn: 'Expensive Kill',
    textPt: 'Gema: Matar inimigo com mais de uma saúde.',
    textEn: 'Gem: Kill an enemy with more than one health.',
    category: 'Direct Damage',
    targetScope: 'Foes Only (inimigos)',
    summary:
      'Spends 1 Gem per target along the Beam to kill every Foe currently holding 2 or more Health, stopping when Gems reach 0.',
    explanation: [
      'Walking along the Beam in order, Expensive Kill spends 1 stored Gem on each hostile Animal with more than 1 Health (2-Health Lizards, 2–3 Health Frogs, and 2–4 Health Roosters) and kills it immediately.',
      'It skips all 1-Health Foes (Shrimps, Ghosts, and wounded Animals at 1 Health) so Gems are not spent on them. Because it is strictly Foe-only ("inimigos"), it skips Friends and Scarecrows.',
      'If stored Gems equal 0, or run out mid-Beam, Expensive Kill stops immediately.',
    ],
    pseudocode: `for each tile in beam.tiles:
  if wizard.gems == 0:
    break
  if Foe stands on tile and Foe.health > 1:
    wizard.gems -= 1
    kill Foe (triggers Golden if tile is free)
    mark Expensive Kill as triggered`,
    revealCondition:
      'Reveals when the Wizard has at least 1 Gem and the Beam kills at least one Foe with 2 or more Health.',
    samplingNotes:
      'Max 2 copies across active Wands 1–5. Forbids below it: Attack, Password, Shrimp Cocktail, Lizard Death, Frog Death, Rooster Death, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Drain, The Mirror, and The Earthquake. Forbidden below Teleport Other, Sleep, Toxic, and Time Warp. Soft-banned with Polymorph in either order and below Duplicate (1 in 3 pass rate). Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Strictly Foe-only: passes through Friends and Scarecrows without spending a Gem.',
      'Never spends a Gem on any 1-Health Foe (Shrimps, Ghosts, or Animals reduced to 1 Health).',
      'At 0 Gems, firing at a multi-Health Foe does not trigger or reveal Expensive Kill.',
      'Can spend multiple Gems in a single cast when several 2+ Health Foes stand along the same Beam.',
    ],
    strategy: [
      'Save Expensive Kill for full-Health Frogs and Roosters, where 1 Gem prevents 2–3 melee damage and Roosters drop a Treasure.',
      'Avoid firing through multiple Lizards when holding 4 Gems near a 5-Gem Artifact modal.',
    ],
    traceIds: ['eff_o46_48_expensive', 'b1_friendly_eff48_expensive_kill'],
  },
  {
    id: 49,
    namePt: 'O Terremoto',
    nameEn: 'The Earthquake',
    textPt: 'Bate todos animais se o raio toca o centro.',
    textEn: 'Hits all animals if the beam touches the center.',
    category: 'Conditional Killers',
    targetScope: 'All Animals (Foes, Friends & Scarecrow)',
    summary:
      'When the Beam passes through or ends on the center tile (column 3, row 3), deals 1 damage to every on-board Animal and Scarecrow.',
    explanation: [
      'If the Beam includes the exact center tile of the 5×5 board (column 3, row 3), The Earthquake deals 1 damage to every living on-board non-Wizard actor in the Zone, ignoring Walls and Locks.',
      'The Wizard and doorway-queued reinforcement Frogs take no damage. However, like Attack and Explosion, The Earthquake hits all on-board non-Wizard actors, including Friends and Scarecrows.',
      'If zero non-Wizard actors are on the board when the Beam crosses the center tile, nothing triggers and The Earthquake stays hidden.',
    ],
    pseudocode: `if beam.tiles contains center tile (col 3, row 3):
  if at least one on-board non-Wizard actor exists:
    shake the Zone
    for each on-board non-Wizard actor:
      deal 1 damage to actor (triggers Golden if lethal)
    mark The Earthquake as triggered`,
    revealCondition:
      'Reveals when the Beam touches the center tile while at least one non-Wizard actor is on the board.',
    samplingNotes:
      'Max 1 copy across active Wands 1–5. Forbids Drain and The Mirror below it. Forbidden below Teleport Other, Sleep, Polymorph, Toxic, Time Warp, and Expensive Kill. Qualifies to unlock Golden in slot 5 during slot re-rolls.',
    quirks: [
      'Hits Friends and Scarecrows anywhere on the board. Firing through the center with only a Friend alive still triggers and damages that Friend.',
      'Does not damage the Wizard or doorway-queued reinforcement Frogs.',
      'Combined with Golden, each direct lethal hit across the Zone drops an extra Treasure on that actor’s tile (up to the 10-cap). Deaths finalize in a breadth-first queue, so secondary deaths caused by an exploding Scarecrow (+45) resolve afterward without triggering Wand Golden.',
      'Cannot trigger when standing on the center tile and firing outward, because a Beam never includes the Wizard’s starting tile. Stand outside the center and fire across it.',
    ],
    strategy: [
      'Test unidentified Wands across row 3 or column 3 early in Zone 1 to discover The Earthquake.',
      'Combine The Earthquake with Finish Off or Golden to clear entire Zones and spawn multiple Treasures in one Charge.',
    ],
    traceIds: ['eff_o46_49_eq_miss', 'eff_o46_49_eq_hit', 'eff_o53_49_eq_n0', 'b1_friendly_eff49_eq_friendly_only', 'b1_friendly_eff49_eq_with_hostile', 'w2_beam_40_earthquake_golden_cap9_friend_scarecrow45_thorns'],
  },
];

export function getEffect(id: number): EffectEntry | undefined {
  return EFFECTS.find((effect) => effect.id === id);
}
