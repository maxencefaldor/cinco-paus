import type { MythEntry, WeirdSituationEntry } from './types';

export const MYTHS: readonly MythEntry[] = [
  {
    id: 'myth-01',
    slug: 'key-always-stores-for-secret-door',
    topic: 'Locks & Economy',
    title: 'Picking up a Key always stores it toward the Secret Door',
    hook: 'Every Zone gives you a Key, yet walking over it usually leaves your Key counter at zero.',
    commonBelief:
      'Whenever you pick up a Key in a Zone, it unlocks the room and also adds 1 Key to your 5-Key Secret Door counter.',
    actualRule:
      'A floor Key either unlocks the current Zone’s purple Locks OR stores +1 Key — never both. It only adds to your Secret Door counter (capped at 5) when the Zone’s locked Treasure is already unlocked.',
    background: [
      'Because Cinco Paus shows a small row of five Key slots in the HUD, new players naturally assume every floor Key ticks that counter upward by one. After all, the Key disappears into your inventory and gives you 1 Score.',
      'In reality, a Zone’s Key is consumed on the spot if the room’s Treasure is still sealed behind purple Locks. The moment you touch it, every purple Lock in the Zone opens, and your stored Key count stays completely unchanged.',
      'To actually bank a Key toward the Secret Door, the Zone must already be unlocked when you pick the Key up — either because you bypassed the Locks first (with Collection, Demolition, Teleport, Long Hand, or an Open upgrade) or because you created an extra Key with Duplicate, Polymorph, or Time Warp. Only Long Hand Upgrade 13 (The Key) both unlocks the Zone and stores a Key in one action.',
    ],
    underTheHood: `on collect Key:
  score += 1
  if locked_treasure.is_some():
    unlock_all_locks()     // consumes the Key's unlock; keys unchanged!
  else if keys < 5:
    keys += 1              // banked only when already unlocked`,
    howToUseIt:
      'Whenever you want to reach the Secret Room, grab or breach the locked Treasure BEFORE stepping on the Zone’s Key — auto-unlock pops every purple Lock and turns the untouched floor Key into a free Secret Door Key.',
    traceIds: ['tb_o43_05_pickup_key', 'tb3_01_pickup_key_unlocks', 'c2_key_cap_at_5', 'd_art1_upg13_keys0'],
  },
  {
    id: 'myth-02',
    slug: 'savings-unlimited-charges',
    topic: 'Wands & Charges',
    title: 'Savings lets a Wand stockpile unlimited (or 10) Charges',
    hook: 'Older community guides claim a Savings Wand keeps stacking Charges forever — v1.10 enforces a strict ceiling.',
    commonBelief:
      'A Wand with Savings (Effect 34) can accumulate Charges up to 10 or without any cap as long as you keep crossing Zones or casting Energy.',
    actualRule:
      'Savings is hard-capped at exactly 6 Charges (1 base Charge plus 5 extra) across Zone Exits, Energy (Effect 18), and Recharge Lantern.',
    background: [
      'Savings (Poupança) reads simply "This wand can hold additional charges," and the game never prints a numeric limit in the tooltip. Because you rarely reach more than 4 or 5 Charges in a casual five-Zone Game, the ceiling stays invisible until you actively farm Charges with Energy or Recharge Lantern.',
      'Live v1.10 tests across Zone Exits, Energy, and Recharge Lantern Upgrade 16 (+2 Charges) prove that the engine caps Savings strictly at 6 Charges. Once a Savings Wand sits at 6 Charges, walking through a Zone Exit, hitting the top wall with Energy, or charging it with Recharge Lantern adds nothing (and Recharge Lantern +16 clamps 5 Charges to 6).',
    ],
    underTheHood: `const MAX_SAVINGS_CHARGES = 6
function recharge_wand(wand):
  if wand.charges == 0:
    wand.charges = 1
  else if wand.has_effect(Savings) and wand.charges < 6:
    wand.charges += 1; wand.reveal(Savings)`,
    howToUseIt:
      'Never leave a Savings Wand sitting at 6/6 Charges when stepping through an Exit Door or firing Energy north — spend at least one Charge before crossing so you never throw away free value.',
    traceIds: [
      'b1_eff34_savings_cap_zone_exit',
      'b2_eff34_cap_energy_chg5',
      'b2_eff34_cap_energy_chg6',
      'd_art2_upg16_savings_on_sav4',
    ],
  },
  {
    id: 'myth-03',
    slug: 'rooster-drops-ignore-treasure-cap',
    topic: 'Locks & Economy',
    title: 'Only Treasure Wands are capped; Roosters and Duplicate always spawn Treasures',
    hook: 'You kill a fresh Rooster in a loot-filled room and nothing drops — not a bug, but a hidden shared cap.',
    commonBelief:
      'The 10-Treasure limit only applies to passive Treasure-creating Effects like Lost Treasure or Hidden Treasure, while Roosters, Golden kills, and Duplicate always spawn loot.',
    actualRule:
      'Every extra Treasure generator in a Zone shares ONE single counter capped at 10 per Zone (resetting on Zone Exit or Secret Door entry). At 10, even Roosters drop nothing, Duplicate stops copying floor Items, and Golden neither spawns nor reveals.',
    background: [
      'To keep infinite Recharge or Duplicate engines from turning a single room into an endless score factory, Cinco Paus tracks a single per-Zone counter called extra_treasures_spawned. It resets to 0 every time you enter a new Zone or step into a Secret Room.',
      'Every extra loot source in the room checks and increments that same counter: Rooster death drops, Golden (Effect 39) kills, Duplicate (Effect 24) copies of floor Items, Lost Treasure, Hidden Treasure, The Pillar, and Artifact Treasure spawns. Once the counter reaches 10, every one of them stops producing Items.',
      'The only quirk that breaks past 10 is Mushrooms Upgrade 53 (Treasure of Five), which checks "< 10" once before spawning all five Treasures together — letting a Zone jump from 9 to 14.',
    ],
    underTheHood: `// Shared across Rooster, Golden, Duplicate(Item), Lost/Hidden/Pillar, Artifacts:
if extra_treasures_spawned < 10 and tile has no Item:
  spawn_item(); extra_treasures_spawned += 1`,
    howToUseIt:
      'When you hold Duplicate (Effect 24) and a Chest, protect your 10 cap slots for Chest copies (+5 pts each) instead of burning them on random 2-point drops — and Time Warp excess Roosters into the next Zone if the current room is already at 10.',
    traceIds: [
      'c1_cap9_golden',
      'c1_cap10_golden',
      'c1_cap10_duplicate',
      'c1_cap10_rooster_drop',
      'c1_cap10_zone_exit_reset',
    ],
  },
  {
    id: 'myth-04',
    slug: 'five-gems-at-max-artifacts-gives-two-gems',
    topic: 'Artifacts',
    title: 'Once all 5 Artifacts are maxed, 5 Gems give Two Gems back or do nothing',
    hook: 'Deep-Streak Gems do not go to waste — the 5-Gem reward quietly upgrades into a 5-point Chest.',
    commonBelief:
      'After you own 5 Artifacts and max all 20 of their upgrades, collecting 5 Gems either stops opening a modal or offers the same Two Potions / Two Books / Two Gems menu as a 0-Artifact Secret Room.',
    actualRule:
      '5-Gem progression follows three exact stages: Stage 1 (<5 Artifacts) offers 2 Artifacts; Stage 2 (5 Artifacts, unmaxed) upgrades one Artifact; Stage 3 (all 5 maxed at 4/4) opens Treasure Choice where the third card is The Chest (+5 Score), NOT Two Gems.',
    background: [
      'Players who have seen the 0-Artifact Secret Room Treasure Choice menu (Two Potions, Two Books, Two Gems) often assume the game reuses the exact same three options once all five Artifacts are maxed out. Spending 5 Gems only to get 2 Gems back would make Gems look underwhelming in long Streaks.',
      'In fact, Cinco Paus checks whether you own 5 Artifacts inside that Treasure Choice modal. Once all 5 Artifacts are completely upgraded, Option 2 transforms from Two Gems into The Chest (+5 Score). Combined with the +1 Score you already got for picking up each Gem, every Gem in Stage 3 is worth at least 2.00 full points!',
    ],
    underTheHood: `// Inside Escolha tesouro ([25, -1, -1, 0]) choice 2:
if owned_artifacts >= 5:
  score += 5            // O Cofre (+5 pts)
else:
  gems += 2; score += 2 // Duas Gemas (0-Artifact Secret Room)`,
    howToUseIt:
      'Never ignore Gems late in a 50-Game Streak: at Stage 3, every Gem carries a guaranteed 2-point value, and spending 1 stored Gem on an Expensive ability costs only 1 point of opportunity cost.',
    traceIds: ['c3a_5gem_2owned_insert_active', 'c3b_5gem_5owned_unmaxed_upgrade', 'c3c_5gem_5maxed_opt2'],
  },
  {
    id: 'myth-05',
    slug: 'strong-right-arm-only-boosts-damage',
    topic: 'Combat & AI',
    title: 'Strong Right Arm only boosts damage on normal hits and wears off between Zones',
    hook: 'An armed Strong Right Arm does two huge things most players never realize: it kills Ghosts outright and travels across Zone Exits.',
    commonBelief:
      'Strong Right Arm (Effect 17) merely boosts your next melee hit against non-fleeing Animals, so bumping an awake Ghost still chases it away, and leaving the Zone clears the buff.',
    actualRule:
      'An armed Strong Right Arm bypasses Ghost fleeing completely — killing a non-cornered awake Ghost on contact — AND persists cleanly across Zone Exits within the same Game until you actually land a melee blow.',
    background: [
      'Normally, walking into an adjacent awake Ghost pushes it one tile away and steps you into its old tile without harming it. Because Strong Right Arm simply says "Strengthens your next attack," players naturally expect the Ghost to slip away before the boosted hit can connect.',
      'In v1.10, step_move explicitly checks whether strong_right_arm_wand is armed before calling try_ghost_flee. If armed, the Ghost never flees and dies on the spot! Even better, exit_zone preserves strong_right_arm_wand from Zone 1 all the way through Zone 5 — only clearing it when you spend it in melee or start a new Game.',
    ],
    underTheHood: `if target is awake Ghost:
  if strong_right_arm_wand >= 0:
    shuffle(ai_dirs); ghost_fled = false   // skips flee -> instant lethal strike!
  else:
    ghost_fled = try_ghost_flee(target, wizard.pos)`,
    howToUseIt:
      'Do not hesitate to trigger Strong Right Arm (or an Artifact Strong Arm upgrade) near the end of a cleared Zone — you carry that guaranteed one-hit kill straight into the next Zone, where it can delete a Rooster or a slippery Secret Room Ghost in one step.',
    traceIds: ['c5a_sra_melee_noncorner_ghost', 'c5b_sra_zone_exit_persist', 'd_art1_upg14_strongarm_melee'],
  },
  {
    id: 'myth-06',
    slug: 'shrimp-cocktail-kills-at-full-health',
    topic: 'Beams & Effects',
    title: 'Shrimp Cocktail kills Shrimps even when the Wizard is at full Health',
    hook: 'Firing a Shrimp Cocktail Wand at a Shrimp while at 5/5 Health does absolutely nothing — not even revealing the slot.',
    commonBelief:
      'Shrimp Cocktail (Effect 5) kills any Shrimp on the Beam and then heals the Wizard if injured, so firing it at a Shrimp while at full Health still clears the Shrimp and reveals the Effect.',
    actualRule:
      'At full 5/5 Health, Shrimp Cocktail is a complete dud: it skips every Shrimp on the Beam, deals zero damage, and stays completely unrevealed.',
    background: [
      'Many roguelikes separate "kill target" from "heal if wounded." In Cinco Paus, however, the loop inside apply_shrimp_cocktail checks Wizard Health at the very top of every tile step and breaks immediately if Health is already 5.',
      'That means a fresh unidentified Wand fired at a Shrimp on Turn 1 (when you are at 5/5 Health) gives you ZERO negative evidence against Shrimp Cocktail! Only once you drop to 4 Health or lower can Shrimp Cocktail fire, kill one Shrimp per missing Health point, heal you back up, and reveal itself.',
    ],
    underTheHood: `for pos in beam.tiles:
  if Wizard.hp >= 5: break          // immediate exit at full HP!
  if Animal at pos is Shrimp:
    kill(Shrimp); heal_wizard(1); revealed = true`,
    howToUseIt:
      'Never rely on a known Shrimp Cocktail Wand to clear Shrimps while you are at 5/5 Health — and remember during Zone 1 scouting that a dud shot through a Shrimp at full Health could still be hiding Shrimp Cocktail.',
    traceIds: ['c6_shrimp_cocktail_hp5', 'c6_shrimp_cocktail_hp4'],
  },
  {
    id: 'myth-07',
    slug: 'golden-only-triggers-on-instant-kills',
    topic: 'Beams & Effects',
    title: 'Golden only drops Treasure on immediate Wand kills',
    hook: 'Floor Thorns and Toxic poison secretly remember which Wand created them — triggering Golden turns later.',
    commonBelief:
      'Golden (Effect 39) only creates a Treasure when an Animal dies during the Wand cast itself, so Thorns (Effect 33) or Toxic (Effect 26) kills on later turns cannot trigger it.',
    actualRule:
      'Both Thorns tiles and Toxic status store the originating Wand index. When an Animal dies turns later by stepping on Thorns or taking a Toxic tick, if that Wand carries Golden, it drops a Treasure AND reveals Golden in your tray!',
    background: [
      'Every tile with Thorns stores thorns_wand (0..=5), and every poisoned Animal stores poison_wand (0..=5 for Wands, or 6+slot for Artifacts). Most players never notice this hidden provenance link until an unidentified Wand suddenly lights up with Golden three turns after they fired it.',
      'Whenever Thorns or Toxic deals a killing blow, the engine looks up the originating Wand, checks whether it contains Golden (Effect 39), drops an extra Treasure on the victim’s tile (subject to the 10-cap and free tile), and reveals Golden on that Wand!',
    ],
    underTheHood: `// On Animal death from Thorns or Toxic:
wi = tile.thorns_wand (or actor.poison_wand)
has_golden = (wi in 0..6) and wands[wi].has_effect(Golden)
if killed and has_golden and treasure_spawned:
  wands[wi].reveal(Golden)`,
    howToUseIt:
      'Pair Thorns or Toxic Wands with Golden whenever possible — even laying Thorns in an empty hallway or poisoning a high-Health Frog lets Golden harvest extra Treasures passively while you walk away.',
    traceIds: ['c10a_golden_thorns_delayed_kill', 'c10b_golden_toxic_delayed_kill'],
  },
  {
    id: 'myth-08',
    slug: 'protect-and-instant-waste-each-other',
    topic: 'Beams & Effects',
    title: 'Protect and Instant on the same Wand cancel each other out',
    hook: 'Casting Protect + Instant looks like a non-bo because no Animals act that turn — yet Protect patiently waits for the next Animal phase.',
    commonBelief:
      'Since Instant (Effect 44) skips the Animal turn phase, Protect (Effect 45) on the same Wand expires harmlessly before any Foe gets a chance to attack you.',
    actualRule:
      'Protect stays armed in game state across an Instant-skipped turn and reflects all adjacent melee attacks during the very next Animal turn phase!',
    background: [
      'Protect says "Reflects attacks on the next action," so players naturally assume it only guards the end of the current cast. If Instant skips the Animal phase on that cast, it looks like the shield vanished without doing anything.',
      'Under the hood, step_cast sets state.protect_wand = wand_idx before checking Instant. Because Instant returns early before run_animal_phase ever runs, state.protect_wand remains armed until the next turn where run_animal_phase actually executes — letting you step right next to two Lizards on your free Instant turn and reflect both of them!',
    ],
    underTheHood: `// Inside step_cast:
if has_protect: state.protect_wand = wand_idx
if has_instant and living_animals > 0:
  return true                      // protect_wand stays armed!
// Next non-Instant turn calls run_animal_phase(), reflects, then clears protect_wand`,
    howToUseIt:
      'When you discover a Wand with both Instant and Protect, use the cast to arm Protect for free, then walk straight into adjacent range of one or more Foes on your bonus move so they smash themselves against your shield!',
    traceIds: ['c11_protect_plus_instant'],
  },
  {
    id: 'myth-09',
    slug: 'demolition-only-breaks-end-wall',
    topic: 'Beams & Effects',
    title: 'Demolition only breaks the final wall at the end of a Beam',
    hook: 'Combine Penetration with Demolition or The Pillar and a single cast reshapes the entire row — no matter which slot comes first.',
    commonBelief:
      'Demolition (Effect 31) only destroys the single wall where the Beam stops, and Penetration (Effect 40) would need to sit in an earlier slot to interact with it.',
    actualRule:
      'Penetration is resolved during Beam geometry tracing before any slot runs. Paired with Penetration in ANY slot order, Demolition destroys EVERY inner Wall the Beam pierced (plus the final inner Wall), and The Pillar spawns Treasures behind EVERY pierced isolated inner Wall too!',
    background: [
      'New players often read a Wand strictly top-to-bottom and expect Demolition above Penetration to hit the first wall and stop. In Cinco Paus, however, the four Beam Modifiers (Penetration, Wrap, Reflection, Short Beam) are wand-wide geometry flags evaluated before any of the five Effect slots run.',
      'As the beam traces through the room, it records a bitmask of every inner Wall or Lock it pierced along the way. Then Demolition deletes every pierced inner Wall (never outer borders or purple Locks), and The Pillar checks every pierced isolated inner Wall — creating a chain of broken walls or bonus Treasures in one shot.',
    ],
    underTheHood: `// Beam geometry runs BEFORE slots 0..5:
for each step i where beam.pierced_after(i):
  if edge is inner Wall:
    Demolition -> open edge
    ThePillar  -> if isolated wall, spawn Treasure behind it`,
    howToUseIt:
      'Look for Penetration + Demolition to blow open long sightlines and breach locked Treasures without needing the Key — and pair Penetration + The Pillar to harvest multiple isolated walls in a single cast.',
    traceIds: [
      'c12a_penetration_demolition_2walls',
      'c12b_penetration_pillar_isolated',
      'c12c_demolition_before_penetration_2walls',
    ],
  },
  {
    id: 'myth-10',
    slug: 'fire-radiates-from-every-beam-tile',
    topic: 'Beams & Effects',
    title: 'Fire hits every tile next to the Beam, even beside Animals standing inside the Beam',
    hook: 'An Animal standing directly in your Beam secretly blocks Fire from radiating sideways off its tile — while Reflection corners double-hit!',
    commonBelief:
      'Fire (Effect 1) radiates 1 damage sideways from every tile the Beam touches, hitting each adjacent off-beam Animal once.',
    actualRule:
      'Fire radiates ONLY from beam tiles that are empty of actors (an Animal standing on a beam tile stops Fire from radiating out of that tile). Meanwhile, when a Reflection Beam bends 90° around an L-corner, both Fire and Debris hit the inside corner tile TWICE for 2 damage!',
    background: [
      'Fire’s official tooltip says "Hits animals adjacent to the beam," which makes it sound like a simple outline check around the Beam’s path. Yet if you cast Fire down a corridor where a Shrimp stands directly on the Beam next to a Lizard off to the side, the Lizard takes zero damage from that tile.',
      'Why? Because apply_fire_or_debris explicitly skips any beam tile occupied by an actor when checking open neighbors for Fire (whereas Debris still checks walled neighbors from occupied beam tiles). Even more surprising, because the loop checks each beam tile independently without deduplicating targets, an inside corner adjacent to TWO legs of a bent Reflection Beam gets struck twice — cleanly one-shotting a 2-Health Lizard!',
    ],
    underTheHood: `for pos in beam.tiles:
  if is_fire and actor_at(pos).is_some(): continue   // occupied beam tiles don't radiate Fire!
  for dir in ALL:
    if edge_open == is_fire and neighbor off-beam has Animal:
      damage_animal(neighbor, 1)                     // hits twice at a Reflection L-corner!`,
    howToUseIt:
      'When aiming Fire, remember that an Animal standing on the Beam shields its immediate perpendicular neighbors — and whenever you have Reflection + Fire (or Reflection + Debris), bait 2-Health Lizards into the inside pocket of an L-corner for an instant 2-damage kill!',
    traceIds: [
      'c13a_reflection_fire_corner',
      'c13b_reflection_debris_corner',
      'c13c_fire_adj_occupied_beam',
    ],
  },
  {
    id: 'myth-11',
    slug: 'short-beam-always-reveals-on-hit',
    topic: 'Beams & Effects',
    title: 'Short Beam reveals itself whenever the Beam hits an Animal',
    hook: 'If an Animal stands right against a wall at the end of your Beam, Short Beam stays quietly hidden in v1.10.',
    commonBelief:
      'Firing a Short Beam (Effect 43) Wand at any Animal reveals Short Beam right away, even if that Animal is sitting on the final tile of the corridor.',
    actualRule:
      'In v1.10, Short Beam ONLY reveals itself when it genuinely shortens the Beam — meaning the Beam would have continued onto at least one more unvisited tile past that Animal.',
    background: [
      'In early pre-v1.10 builds of Cinco Paus, Short Beam could give away its identity even when it did not actually shorten the Beam’s trajectory. Michael Brough specifically refined this rule in v1.10 so every beam modifier reveals strictly when it visibly changes the Beam’s path.',
      'If there are no Animals on the Beam, if the first Animal sits against a blocking Wall or outer border (so the Beam would have ended there anyway), or if a Streak Animal with Beams Stop Here (#13) halts the Beam first, Short Beam stays hidden.',
    ],
    underTheHood: `// Inside beam::trace:
if mods.short_beam and tile has Animal
   and next_step would advance onto a new unvisited tile:
  beam.used_short = true
  break`,
    howToUseIt:
      'When scouting an unknown Wand to check for Short Beam, fire at an Animal that has at least one open tile behind it — shooting a wall-backed Animal never tests Short Beam!',
    traceIds: ['beam_o45_short_stop', 'beam_o45_short_no_animal', 'beam_o48_short_exact_last'],
  },
  {
    id: 'myth-12',
    slug: 'left-root-always-roots-on-west-wall',
    topic: 'Beams & Effects',
    title: 'Left Root always pins you when your Beam hits the left border',
    hook: 'Cinco Paus includes an anti-softlock safeguard: Left Root refuses to trigger on your very last active Wand Charge.',
    commonBelief:
      'If a Wand has Left Root (Effect 19) and its Beam touches the left (West) outer border, you are always rooted — potentially trapping yourself if you have no Wand Charges left.',
    actualRule:
      'Left Root checks whether at least one of your five active Wands still has a Charge remaining AFTER spending the current Charge. On your last remaining active Charge, Left Root refuses to root you and stays completely hidden!',
    background: [
      'Because Root prevents all walking until you cast a Wand, getting rooted by your own Left Root when all five active Wands sit at 0 Charges would soft-lock the game if you had no Artifacts to bail you out.',
      'To prevent that dead end, step.rs explicitly gates Left Root behind `wands[0..5].any(charges > 0)`. If you fire a Left Root Wand westward as your final Charge of the room, nothing happens and the slot does not even reveal itself.',
    ],
    underTheHood: `if beam.hit_outer(West) and any(w.charges > 0 for w in wands[0..5]):
  Wizard.rooted_wand = wand_idx
  return true
return false   // no root and no reveal on last active Charge!`,
    howToUseIt:
      'If you know a Wand carries Left Root alongside great combat Effects, save that Wand as your last cast of the Zone — firing it westward at 0 remaining active Charges lets you dodge the Root completely for free!',
    traceIds: ['eff_o55_19_last_charge'],
  },
  {
    id: 'myth-13',
    slug: 'attack-then-teleport-lands-on-corpse',
    topic: 'Beams & Effects',
    title: 'Attack above Teleport lets you kill the end-tile Animal and Teleport onto its tile',
    hook: 'Even when Slot 1 deletes the Shrimp at the end of your Beam, Slot 2 Teleport still refuses to jump there.',
    commonBelief:
      'Because Wand slots execute top-to-bottom, putting Attack (or Exact Target) above Teleport (Effect 20) kills the Animal standing at the end of the Beam first, freeing the tile so Teleport lands there.',
    actualRule:
      'Before running Slot 0, the engine snapshots whether the Beam’s final tile was initially occupied (initial_end_occupied). Teleport rejects the jump whenever that snapshot was true — even if an earlier slot killed or warped the Animal away!',
    background: [
      'Slot execution in Cinco Paus really does run top-to-bottom, so it feels completely logical that clearing the end tile in Slot 1 should unlock Teleport in Slot 2. In fact, several other Effects DO see mid-cast board changes.',
      'Teleport (Effect 20) and Lost Treasure (Effect 36) are the two notable snapshot exceptions: step_cast records `initial_beam_had_animals` and `initial_end_occupied` immediately after tracing the Beam, before Slot 0 runs. If any Actor stood on the end tile when you cast the Wand, Teleport fizzles and stays unrevealed.',
    ],
    underTheHood: `// Captured BEFORE slot loop:
ctx.initial_end_occupied = actor_at(beam.end_tile).is_some()

// Inside apply_teleport:
if ctx.initial_end_occupied or actor_at(end).is_some():
  return false`,
    howToUseIt:
      'Never count on an [Attack, Teleport] Wand to jump onto an occupied corner tile in one cast — aim for a lane whose final tile is already empty when you press cast.',
    traceIds: ['c9_attack_then_teleport_end'],
  },
  {
    id: 'myth-14',
    slug: 'sleeping-ghosts-still-flee-melee',
    topic: 'Combat & AI',
    title: 'Sleeping Ghosts still flee when bumped, and Mask/Frog Statue wake sleeping Animals',
    hook: 'Sleep completely disables Ghost fleeing — and charming a sleeping Animal leaves it fast asleep!',
    commonBelief:
      'Bumping a sleeping Ghost still makes it slip away unless cornered, and converting a sleeping Animal with Mask (Effect 6) or Frog Statue (Artifact 4) wakes it up ready to fight for you.',
    actualRule:
      'Sleeping Ghosts CANNOT flee: a single melee bump kills a sleeping Ghost outright anywhere on the board. Meanwhile, Mask and Frog Statue convert sleeping Animals into Friends WITHOUT waking them — and sleeping Friends never wake from proximity!',
    background: [
      'Ghosts are famous for fleeing every melee bump in open space, so players routinely waste extra turns cornering a Ghost even after putting it to Sleep. In reality, step_move checks `!actor.asleep` before trying Ghost flee — a sleeping Ghost is a sitting duck.',
      'Even weirder, converting a sleeping Ghost with Mask or a sleeping Frog with Frog Statue flips its `friendly` flag without clearing `asleep`. Since only sleeping Foes wake up when adjacent to the Wizard or Scarecrow (sleeping Friends never wake from proximity!), a sleeping Friend stays asleep unless something actually damages it in melee.',
    ],
    underTheHood: `// Melee vs Ghost:
is_awake_ghost = (kind == Ghost) and (not asleep)
// Mask / Frog Statue:
actor.friendly = true   // leaves actor.asleep untouched!`,
    howToUseIt:
      'Use Sleep (Effect 22) to score instant 1-hit melee kills on open-field Ghosts, and always wake a sleeping Foe (or avoid Sleep on it) BEFORE charming it with Mask or Frog Statue so your new ally does not snooze through the whole Zone.',
    traceIds: [
      'c14a_hostile_ghost_vs_friendly_ghost',
      'c14b_mask_wakes_sleeping_ghost',
      'c14c_frogstatue_wakes_sleeping_frog',
      'c14d_wizard_melee_sleeping_ghost',
      'c14e_friendly_ghost_vs_sleeping_hostile_ghost',
    ],
  },
  {
    id: 'myth-15',
    slug: 'all-wand-effects-spare-friends',
    topic: 'Combat & AI',
    title: 'Your Wand Effects spare Friendly Animals and your Scarecrow',
    hook: 'In Cinco Paus, Portuguese wording is literal: Effects that say "animais" hit your Friends and Scarecrow too!',
    commonBelief:
      'Once you charm a Friendly Ghost or Frog, or place a Scarecrow decoy, your own offensive Wands automatically avoid harming your allies.',
    actualRule:
      'Only FOUR Effects target Foes exclusively ("inimigos"): Password (4), The Mirror’s off-beam victim (28), Additional (29), and Expensive Kill (48). Almost every other offensive Effect — Attack, Fire, Debris, Explosion, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Sleep, Toxic, and The Earthquake — hits Friends and Scarecrow too!',
    background: [
      'Michael Brough’s Portuguese tooltips distinguish sharply between `animais` (all non-Wizard actors, regardless of faction) and `inimigos` (strictly hostile Foes). Because most games give players blanket friendly-fire immunity, it comes as a rude shock when Attack kills your brand-new Friendly Ghost or The Earthquake chips your Scarecrow.',
      'Live differential traces confirm the literal split across all 50 Effects. Even The Mirror (Effect 28) has an asymmetric nuance: hitting a Friendly Animal on the Beam triggers the mirror, while its off-beam victim is chosen strictly from living hostile Foes of that species.',
    ],
    underTheHood: `// Strictly Foe-only (actor.is_foe()):
{ 4 Password, 28 TheMirror (off-beam victim), 29 Additional, 48 ExpensiveKill }

// ALL non-Wizard actors (hits Friends & Scarecrow!):
{ 0 Attack, 1 Fire, 2 Debris, 3 Explosion, 10 FinishOff, 11 Goliath,
  12 OddAndEven, 13 ExactTarget, 14 Blood, 22 Sleep, 26 Toxic, 49 Earthquake }`,
    howToUseIt:
      'Always check your sightlines before firing Attack, Explosion, Sleep, or The Earthquake once you have a Friendly Frog, Friendly Ghost, or Scarecrow on board — and treasure Password, Additional, and Expensive Kill as completely safe friendly-fire-free killers.',
    traceIds: [
      'b1_friendly_eff0_attack',
      'b1_friendly_eff4_password',
      'b1_friendly_eff28_mirror_target_friendly',
      'b1_friendly_eff29_additional_friendly_only',
      'b1_friendly_eff48_expensive_kill',
      'b1_friendly_eff49_eq_friendly_only',
    ],
  },
  {
    id: 'myth-16',
    slug: 'wizard-toxic-matches-animal-toxic',
    topic: 'Streak Upgrades',
    title: 'Wizard Toxic ticks every 5 turns like Animal Toxic and only Potions cure it',
    hook: 'Hostile Wand with Toxic follows completely different math on the Wizard — slower ticks, Zone carryover, and universal heal cleansing.',
    commonBelief:
      'Being hit by a hostile Wand with Toxic (#2) damages the Wizard every 5 turns, clears when you enter the next Zone, and requires a Potion to cure.',
    actualRule:
      'Wizard Toxic ticks every 10 player actions (not 5), persists right across Zone Exits and Secret Doors, and is cured completely by ANY Wizard heal (Potion, Earth Heal, Shrimp Cocktail, Artifact heals, Mushrooms +54, or even a Foe’s Wand with Heal) — even at 5/5 Health!',
    background: [
      'Players learn Toxic from Effect 26 ("Hits an animal every five actions"), where poisoned Animals lose 1 Health every 5 turns. Naturally, they expect the same 5-turn clock on the Wizard and assume stepping into the next Zone wipes status ailments.',
      'Live v1.10 traces show two surprises in opposite directions: first, Wizard Toxic ticks half as fast (every 10 player actions, counting both Moves and Casts) and survives Zone transitions; second, the engine’s shared `heal_wizard()` helper unconditionally wipes `poisoned = false` and resets the counter — so ANY heal source cures it immediately, even if you are already at full 5 Health!',
    ],
    underTheHood: `function tick_wizard_toxic():
  if Wizard.toxic_counter >= 9:
    Wizard.toxic_counter = 0; Wizard.hp -= 1   // every 10 actions!
  else: Wizard.toxic_counter += 1

function heal_wizard(amount):
  Wizard.hp = min(Wizard.hp + amount, 5)
  Wizard.poisoned = false; Wizard.toxic_counter = 0`,
    howToUseIt:
      'Never panic when poisoned at 5/5 Health — stepping on a Potion, firing Earth Heal south, or using any Artifact Heal upgrade immediately removes Toxic without needing to be wounded first.',
    traceIds: [
      'a2b_wizard_toxic_zone_exit',
      'a2c_wizard_toxic_period_15moves',
      'a2d_wizard_toxic_potion',
      'a2e_wizard_toxic_earth_heal',
    ],
  },
  {
    id: 'myth-17',
    slug: 'adjacent-animal-wakes-sleeping-wizard',
    topic: 'Streak Upgrades',
    title: 'A Foe walking adjacent to a sleeping Wizard wakes the Wizard up',
    hook: 'Sleeping Foes wake up the moment you walk beside them — the sleeping Wizard does NOT.',
    commonBelief:
      'When a hostile Wand with Sleep (#4) puts the Wizard to sleep, the Wizard wakes up as soon as a Foe steps onto an adjacent tile, letting you react before taking a hit.',
    actualRule:
      'Wizard Sleep automatically runs up to 5 full Animal turns (and reinforcement countdown ticks) and ONLY wakes you early if you actually lose Health. A Foe walking adjacent leaves you sound asleep until it strikes you on the following turn!',
    background: [
      'Because sleeping Foe Animals wake up as soon as the Wizard or a Scarecrow stands open-adjacent to them (giving them a turn without being hit), players understandably expect the Wizard’s own Sleep status to work symmetrically.',
      'In live trace `a3b_wand4_sleep_wake_on_hit`, a Rooster walked straight up onto the tile directly adjacent to the sleeping Wizard — and the Wizard did NOT wake up! Only on the subsequent automatic Animal turn, when the Rooster actually struck the Wizard for 1 damage, did `resolve_wizard_sleep` detect `hp < hp_before` and return control to the player.',
    ],
    underTheHood: `for _ in 0..5:
  hp_before = Wizard.hp
  run_animal_phase()
  tick_action_counter()
  if Wizard.hp < hp_before: break   // NO adjacency wake check!`,
    howToUseIt:
      'Treat Wand with Sleep (#4) as an immediate emergency threat whenever multiple Foes are within five steps of you: by the time the first hit wakes you up, nearby Foes may already have surrounded you on every open edge.',
    traceIds: ['a3a_wand4_sleep_walled_full', 'a3b_wand4_sleep_wake_on_hit', 'a3c_wand4_sleep_after_wake_move'],
  },
  {
    id: 'myth-18',
    slug: 'forget-can-roll-golden-with-any-killer',
    topic: 'Wands & Charges',
    title: 'Forget can roll Golden whenever any lower slot kills Animals',
    hook: 'Because of an exact v1.10 loop overwrite, over two-thirds of all Wands have literally 0.00% chance of rolling Golden via Forget!',
    commonBelief:
      'When you use Forget (Effect 47) or Haruspex Upgrade 2 on Slots 1 through 4, Golden (Effect 39) can appear as long as ANY lower slot on that Wand can kill Animals.',
    actualRule:
      'Under v1.10’s exact `sample_slot` routine, Golden can enter the candidate pool ONLY if the slot being re-rolled is Slot 1–4 AND Slot 5 (the very bottom slot) is one of the 19 unlock effects (which also excludes Rooster Death!).',
    background: [
      'Intuitively, Golden needs a killing effect somewhere on the Wand to be useful, so you might expect a Wand with Attack in Slot 2 and Protect in Slot 5 to allow rolling Golden in Slot 1 via Forget.',
      'In v1.10, however, the candidate check for Golden loops over every slot below the re-rolled slot and overwrites `allow_golden = (slots[i] in GOLDEN_UNLOCK)` on each iteration rather than OR-ing it. The final iteration at Slot 5 (`slots[4]`) overwrites every earlier slot! Because conditional killers are top-heavy, only 31.11% of fresh Wands have an unlock effect in Slot 5 — on the other 68.89% of Wands, Forget has a strict 0.000% chance of ever rolling Golden.',
    ],
    underTheHood: `// Exact v1.10 sample_slot rule for Golden (39):
allow_golden = (y < 4) and (slots[4] in GOLDEN_UNLOCK)
// GOLDEN_UNLOCK = 19 damage/kill effects (excludes 9 RoosterDeath!)`,
    howToUseIt:
      'Never waste Forget (Effect 47) or Haruspex Upgrade 2 fishing for Golden on Slot 5, or on any Wand whose revealed Slot 5 is a non-killer (such as Instant, Protect, Savings, Build, or Rooster Death) — even if Slot 1 already has Attack!',
    traceIds: ['wand_o38_g2_w1_k00', 'wand_o38_g3_w1_k00', 'wand_o38_g4_w1_k00'],
  },
  {
    id: 'myth-19',
    slug: 'polymorph-never-rolls-key',
    topic: 'Locks & Economy',
    title: 'Polymorph only turns floor Items into other Treasures (never a Key)',
    hook: 'Cast Polymorph on a Gem, Potion, Book, or Chest and you have a 1-in-4 chance of creating a brand-new Key!',
    commonBelief:
      'Because Keys are not drawn from the Treasure bags, Polymorph (Effect 23) only cycles floor Items among the four Treasures: Gem, Potion, Book, and Chest.',
    actualRule:
      'Polymorph rolls uniformly across all five floor Item IDs {Key, Gem, Potion, Book, Chest} excluding the current Item — giving every non-Key floor Item an exact 25% chance to become a Key!',
    background: [
      'Most players know that Keys never drop from Roosters, Golden, or Hidden Treasure, so it feels natural to assume Polymorph also excludes Keys and only rolls among the four Treasure types (a 1-in-3 shot at a 5-point Chest).',
      'Live oracle trace `eff_o71_23_poly_gem_roll0` proves otherwise: `apply_polymorph` draws uniformly from `0..5` until `k != old`. That drops your odds of Polymorphing a Potion or Book into a Chest from 33.3% to 25.0%, while quietly giving you a secret way to conjure extra Keys for the 5-Key Secret Door!',
    ],
    underTheHood: `// Inside apply_polymorph (step.rs):
old = item.kind as usize       // 0=Key, 1=Gem, 2=Potion, 3=Book, 4=Chest
loop:
  k = rng.next_index(5)        // includes 0 (Key)!
  if k != old: item.kind = Item(k); break`,
    howToUseIt:
      'Remember that Polymorphing an unneeded Book or Potion gives a 25% chance at a 5-point Chest AND a 25% chance at a Key — which in an already-unlocked Zone banks +1 Key toward the Secret Door!',
    traceIds: ['eff_o71_23_poly_gem_roll0', 'eff_o52_23_1item_gem', 'eff_o52_23_1item_key'],
  },
  {
    id: 'myth-20',
    slug: 'east-three-wall-niche-is-best-scout',
    topic: 'Scouting & Strategy',
    title: 'Firing an unknown Wand into a 3-wall niche on the East wall is the best empty-lane scout',
    hook: 'Exact Shannon information-gain math proves a short 3-wall niche actually LOSES over 1.2 bits compared to an East L-corner.',
    commonBelief:
      'When scouting an unidentified Wand on an empty lane, always shoot East into a 3-wall pocket along the right wall so you simultaneously probe Strong Right Arm (17) and Hidden Treasure (37).',
    actualRule:
      'A short 3-wall niche is one of the WORST empty-lane scouts in the game (9.31–9.51 bits), losing over 1.2 bits to a Right-Wall L-Corner (10.61–10.78 bits) or firing through the center tile (2,2) (10.82–11.17 bits).',
    background: [
      'On paper, testing both Strong Right Arm and Hidden Treasure in one shot sounds clever. The hidden cost is what a 1-tile 3-wall U-dead-end disables: Reflection (11.65% per Wand) can NEVER trigger in a U-corner because neither perpendicular edge is open; Build (12.73%) is forbidden because walling off the niche disconnects the room; and a 3-wall pocket contains zero open-space tiles for Thorns (10.29%).',
      'In other words, you sacrifice 34.7% of trigger probability mass just to probe Hidden Treasure (9.76%)! Better still, firing an unknown Wand down a safe lane at a non-adjacent Animal dominates every empty-lane scout on BOTH information gained (13.49–14.40 bits) and Health saved.',
    ],
    underTheHood: `// Exact Shannon Expected Information Gain (500 generated Zones):
Safe-range Animal shot : 13.49 – 14.40 bits  (BEST overall)
Center (2,2) empty lane: 10.82 – 11.17 bits  (tests Earthquake + open space)
East L-corner empty    : 10.61 – 10.78 bits  (tests StrongRightArm + Reflection + Build + Thorns)
East 3-wall niche empty:  9.31 –  9.51 bits  (kills Reflection, Build, Thorns!)`,
    howToUseIt:
      'Only shoot a 3-wall East niche if you can stand at least 2 tiles back along an open corridor (so Build and Thorns still work). Otherwise, scout unknown Wands at safe-range Animals, through the center tile (2,2), down an East L-corner at full Health, or South (Earth Heal) once wounded.',
    traceIds: ['beam_o45_refl_U', 'beam_o45_refl_outer_loop'],
  },
  {
    id: 'myth-21',
    slug: 'looping-around-pillar-flips-melee-parity',
    topic: 'Combat & AI',
    title: 'Walking around a pillar or wall loop lets you steal the first strike',
    hook: 'No maze, pillar, or detour on a 5×5 grid can ever change checkerboard parity — pure walking NEVER flips who hits first.',
    commonBelief:
      'If a Lizard or Frog is an even number of steps away so it will get the first melee hit, you can kite it around a wall or pillar to shift the timing and claim the first strike.',
    actualRule:
      'Every 5×5 Zone is strictly bipartite (checkerboard-colored). Every pure Move flips both your color and the Animal’s color together, so no sequence of walking moves can EVER change relative parity — you must stall 1 turn instead.',
    background: [
      'Color the 5×5 board like a chessboard: light squares where (x + y) is even, dark squares where (x + y) is odd. Every orthogonal step moves from light to dark or dark to light, no matter how tangled the walls are.',
      'When you walk one step and a chasing Lizard walks one step, both of you change square color simultaneously — so if you started on the same color (even distance, meaning the Lizard hits first), you stay on the same color after 1 step, 5 steps, or 50 steps around a pillar! Across 1,258 simulated even-parity Lizard and Frog duels, pure walking loses 1 extra Health 100% of the time.',
    ],
    underTheHood: `parity = (Wizard.x + Wizard.y) XOR (Foe.x + Foe.y) mod 2
Pure Move: both Wizard and Foe step 1 tile -> parity stays UNCHANGED!
To flip parity (0 -> 1): stall 1 turn (cast a non-Instant Wand, use an Artifact,
  hit another Animal, or force Foe to skip via Instant / Toxic / EatCorpses / Shy).`,
    howToUseIt:
      'Check square colors before engaging any Lizard or Frog: if you stand on the same checkerboard color (even distance), stop walking in circles and spend one stalling turn (such as firing a dud Charge from two tiles away) to steal the first strike and save 1 guaranteed Health.',
    traceIds: ['ai_o44_open_d2_0', 'ai_o44_wall_detour_0', 'tb_o43_melee_lizard_h1'],
  },
  {
    id: 'myth-22',
    slug: 'trash-rod-expensive-recycle-is-infinite',
    topic: 'Artifacts',
    title: 'Trash Rod’s Expensive Recycle keeps Trash Rod active for an infinite Gem loop',
    hook: 'Upgrade 77 does not make Trash Rod reusable — it turns Trash Rod into a one-shot double-recycle engine.',
    commonBelief:
      'Trash Rod Upgrade 77 (Reciclar Caro — "Gem: Reuse another artifact") lets you spend 1 Gem to keep Trash Rod in your active tray so you can keep recycling Artifacts as long as you have Gems.',
    actualRule:
      'Upgrade 77 STILL consumes Trash Rod on use: it restores your chosen discarded Artifact to the front of your tray (active[0]), AND if you have at least 1 Gem and another discarded Artifact exists, it spends 1 Gem to ALSO pull a second random discarded Artifact right behind it into active[1]!',
    background: [
      'Because Permutation Sphere (+31) and Escape Cloak (+60) both have "Cobrir Caro" upgrades that spend 1 Gem to stay active without discarding, many players misread Trash Rod’s "Reciclar Caro" as the exact same self-preserving loop.',
      'Live oracle traces (`d_art9_upg77_recycle_gem2` and `_gem0`) reveal the real mechanic: Trash Rod always disappears into the discarded pile, replacing itself at `active[0]` with the Artifact you clicked — and simultaneously spending 1 Gem to resurrect a second discarded Artifact right behind it in `active[1]`.',
    ],
    underTheHood: `// Trash Rod + Upgrade 77 (Reciclar Caro):
active[0] = chosen_discarded_slot
if gems > 0 and other_discarded_slots exist:
  gems -= 1
  insert random other_discarded_slot at active[1]`,
    howToUseIt:
      'Control your discarded pool! If you intentionally spend ONLY your two strongest Artifacts (for example, Mushrooms +53/+55 and Long Hand +12) before activating Trash Rod +77, the random second recycle becomes 100% deterministic — recovering BOTH powerhouses for just 1 Gem!',
    traceIds: ['d_art9_upg77_recycle_gem2', 'd_art9_upg77_recycle_gem0'],
  },
  {
    id: 'myth-23',
    slug: 'long-hand-drunkenness-heals-animals',
    topic: 'Artifacts',
    title: 'Long Hand’s Drunkenness ("Potion heals everyone") heals Animals on the board too',
    hook: 'A quirky Portuguese translation hides one of the cleanest full-heal upgrades in the game.',
    commonBelief:
      'Long Hand Upgrade 9 (Embriaguez — "Poção cura todos" / "Potion heals everyone") restores Health to every Animal on the board alongside the Wizard, making it dangerous to pick.',
    actualRule:
      'Upgrade 9 simply full-heals the Wizard all the way to 5/5 Health (also curing Wizard Toxic) and heals ZERO Animals or Scarecrows!',
    background: [
      'In English, "todos" translates literally as "everyone" or "all," so players reading the Portuguese text "Poção cura todos" understandably worry that grabbing a Potion with Long Hand will patch up wounded Frogs and Roosters across the room.',
      'In Michael Brough’s shorthand Portuguese, "cura todos" means "heals all (of your Health)" — and live trace `d_art1_upg9_potion_all` confirms it calls `heal_wizard(5)` and leaves every Animal’s Health completely untouched.',
    ],
    underTheHood: `// Inside apply_long_hand_item (artifact.rs):
if owned.has_upgrade(9) and item.kind == Potion:
  state.heal_wizard(WIZARD_MAX_HP)   // sets Wizard HP to 5, cures Toxic; Animals untouched`,
    howToUseIt:
      'Draft Long Hand Upgrade 9 enthusiastically in high-Streak runs — saving Long Hand for a single Potion at 1 Health turns a +1 heal into a full +4 lifesaver.',
    traceIds: ['d_art1_upg9_potion_all'],
  },
  {
    id: 'myth-24',
    slug: 'scarecrow-explosion-only-hits-orthogonal-foes',
    topic: 'Artifacts',
    title: 'Scarecrow’s Explosion only hits orthogonal Foes, Treasure drops on kills, and Retaliation works passively',
    hook: 'Three widespread myths about Scarecrow Upgrades 45, 46, and 47 — and getting any of them wrong can cost you a Streak.',
    commonBelief:
      'Scarecrow Upgrade 45 (Explosion) only hits orthogonally adjacent Foes, Upgrade 46 (Treasure) spawns Treasure when Scarecrow kills Foes or dies, and Upgrade 47 (Retaliation) hits back against melee or works passively while owned.',
    actualRule:
      'Explosion (45) blasts ALL 8 surrounding tiles including diagonals, Friends, AND the Wizard; Treasure (46) spawns ONE Treasure strictly on placement; and Retaliation (47) deals 1 damage back ONLY when a hostile Streak Wand hits a live Scarecrow.',
    background: [
      'Because Scarecrow sits on the board like an ally, its three non-attack upgrades are among the most frequently misunderstood mechanics in community guides.',
      'Live traces settle all three cleanly: Upgrade 45 mirrors Wand Explosion (Effect 3), damaging the entire 3×3 Moore neighborhood including the Wizard and diagonal neighbors; Upgrade 46 fires once the instant you place the Scarecrow on the board and never on kills or death; and Upgrade 47 only fires when an upgraded Animal shoots a Streak Wand beam that touches a living Scarecrow on the board.',
    ],
    underTheHood: `Upgrade 45 (Explosion): on Scarecrow death -> 1 dmg to ALL actors with |dx|<=1 and |dy|<=1 (incl. Wizard!)
Upgrade 46 (Treasure) : on Scarecrow placement ONLY -> spawn_extra_treasure(pos)
Upgrade 47 (Retaliation): when hostile Streak Wand beam hits live Scarecrow -> 1 dmg to caster`,
    howToUseIt:
      'Never stand diagonally next to a dying Scarecrow +45, always place a Scarecrow +46 on a clear tile before hitting the Zone’s 10-Treasure cap, and place Scarecrow +47 directly inside hostile Streak Wand lanes to punish ranged casters for free.',
    traceIds: [
      'd_art5_upg45_explosion',
      'd_art5_upg46_place',
      'd_art5_upg46_kill',
      'd_art5_upg46_death',
      'd_art5_upg47_wand_hits_scarecrow',
      'd_art5_upg47_melee_hits_scarecrow',
      'd_art5_upg47_wand_owned_only',
    ],
  },
];

export const WEIRD_SITUATIONS: readonly WeirdSituationEntry[] = [
  {
    id: 'weird-01',
    slug: 'mushrooms-treasure-of-five-overshoots-cap',
    category: 'Artifacts',
    title: 'Mushrooms “Treasure of Five” blasts right past the 10-Treasure Zone cap',
    hook: 'Every other Treasure source stops dead at 10 per Zone — yet Mushrooms +53 can push a single room all the way to 14!',
    setup: [
      'Imagine this board: you are deep in a Zone where you have already generated 9 extra Treasures — from Roosters, Golden kills, or Hidden Treasure — so only 1 slot remains under the Zone’s strict 10-extra-Treasure cap.',
      'Five Animals cluster together in a connected group, and your active front Artifact is Mushrooms (Artifact 6) carrying Upgrade 53 (Treasure of Five). You tap the cluster.',
    ],
    expected:
      'Either Mushrooms spawns only 1 Treasure to top off the 10-Treasure cap, or it stops spawning as soon as the counter hits 10.',
    actual:
      'Mushrooms spawns ALL FIVE Treasures at once, jumping the Zone counter cleanly from 9 straight to 14 extra Treasures! (If you had already hit 10 beforehand, however, it spawns zero.)',
    whyItHappens: [
      'Almost every Treasure spawner in Cinco Paus calls `spawn_extra_treasure` one item at a time, checking `extra_treasures_spawned < 10` before each individual drop.',
      'Mushrooms Upgrade 53 works differently: it checks `extra_treasures_spawned < 10` ONCE before the loop, then pops all five Treasures from `extra_deck` and places all five on shuffled tiles of the hit cluster without re-checking the cap in between. That makes it the sole mechanic in v1.10 capable of breaking past 10 — reaching 12 from 7, or up to 14 from 9!',
    ],
    pseudocode: `if hit_len >= 5:
  shuffle(hit_tiles)               // consumes hit_len draws even if already >= 10
  if extra_treasures_spawned < 10: // checked ONCE for the whole 5-item batch!
    pop 5 Treasures from extra_deck and place all 5
    extra_treasures_spawned += 5   // 9 -> 14!`,
    takeaway:
      'Never fire Mushrooms +53 at 10/10, and do not fire it first in a farming Zone if you have other generators — farm up to 9/10 first, THEN trigger Mushrooms +53 to score 14 extra Treasures in one Zone!',
    traceIds: ['d_art6_upg53_five_cap7', 'd_art6_upg53_five_cap10', 'd_art6_upg53_five_exact5'],
  },
  {
    id: 'weird-02',
    slug: 'mushrooms-heal-plus-treasure-of-one-combo',
    category: 'Artifacts',
    title: 'Mushrooms heals the Wizard AND STILL triggers “Treasure of One” — while ignoring Scarecrow completely',
    hook: 'Standing next to a single Animal with Upgrades 54 + 55 gives you a heal AND two Treasures in the same click.',
    setup: [
      'Imagine this board: you are wounded at 3/5 Health (or poisoned by Toxic), standing directly adjacent to one lone Shrimp. You also have a friendly Scarecrow standing right next to that Shrimp.',
      'Your active front Artifact is Mushrooms (Artifact 6) with both Upgrade 54 (Heal) and Upgrade 55 (Treasure of One). You click the Shrimp.',
    ],
    expected:
      'Because Mushrooms +54 chains through you (and seemingly through your Scarecrow too), the group looks larger than 1 — so Treasure of One should fail to trigger.',
    actual:
      'Mushrooms kills the Shrimp, chains onto YOU to heal +1 Health (and cure Toxic), ignores the Scarecrow completely, AND STILL triggers Treasure of One to spawn TWO full Treasures!',
    whyItHappens: [
      'Two clean engine rules collide beautifully here. First, Mushrooms completely excludes Scarecrow (`ActorKind::Scarecrow`) from targeting, bridging, and counting — to Mushrooms, a Scarecrow might as well be empty floor.',
      'Second, Upgrade 54 allows the flood-fill to traverse through the Wizard’s tile and heal the Wizard, yet the Wizard is tracked via a separate `reached_wizard` boolean and is NEVER added to `hit_len`. So `hit_len` remains exactly 1 — firing Upgrade 55’s v1.10 double-Treasure payout right alongside your heal! (By contrast, a connected Friendly Animal IS counted in `hit_len`.)',
    ],
    pseudocode: `// Inside Artifact::Mushrooms flood-fill:
if tile has Animal (never Scarecrow!): hit_len += 1
else if has_upgrade(54) and tile has Wizard: reached_wizard = true  // not added to hit_len!

if reached_wizard: heal_wizard(1)
if has_upgrade(55) and hit_len == 1: spawn_n_treasures_near(pos, 2)`,
    takeaway:
      'Stack Upgrades 54 and 55 on Mushrooms whenever offered: standing next to an isolated Animal gives you both a free heal/cleanse and two Treasures, and remember you can never use a Scarecrow to bridge two separate Foes for Mushrooms.',
    traceIds: [
      'd_art6_upg54_55_wiz_count',
      'd_art6_upg54_55_friendly_solo',
      'd_art6_core_scarecrow_bridge',
      'art6_mushrooms_upg_55_two_treasures',
    ],
  },
  {
    id: 'weird-03',
    slug: 'long-hand-rooster-on-item-double-loot',
    category: 'Artifacts',
    title: 'Long Hand “Rooster Death” on a Rooster standing on a Gem collects BOTH items at once',
    hook: 'Normally killing a Rooster on top of a floor Item deletes its Treasure drop — Long Hand +8 magically saves both!',
    setup: [
      'Imagine this board: a 4-Health Rooster has stepped directly onto a tile that already holds a Gem (or a Chest). Normally, if you kill a Rooster while it stands on an Item, its Treasure drop has no room to spawn and vanishes forever.',
      'Your active front Artifact is Long Hand (Artifact 1) carrying Upgrade 8 (Rooster Death), and you target the Rooster’s tile.',
    ],
    expected:
      'Either you only collect the Gem underneath, or killing the Rooster first still loses the Rooster’s drop because the Gem occupies the tile.',
    actual:
      'Long Hand kills the Rooster, drops the Rooster’s Treasure cleanly onto the same tile, and collects BOTH the original Gem AND the newly dropped Treasure in a single turn!',
    whyItHappens: [
      'Inside `Artifact::LongHand`, the engine lifts any pre-existing floor Item off the target tile into a temporary variable BEFORE calling `damage_animal` on the Rooster.',
      'Because the tile is momentarily empty when the Rooster dies, the Rooster’s Treasure spawns cleanly onto that tile — and Long Hand immediately collects both the lifted Item and the newly spawned drop (applying Riches, Extra Gem, Deep Study, and Drunkenness to both!).',
    ],
    pseudocode: `existing_item = remove_item_at(pos)        // clears tile first!
kill(Rooster at pos)                       // Rooster drops Treasure onto now-empty pos!
dropped_item  = remove_item_at(pos)
apply_long_hand_item(existing_item)
apply_long_hand_item(dropped_item)`,
    takeaway:
      'If you hold Long Hand +8 (especially with Riches +12!), you actually WANT a Rooster to step onto a Chest or Gem — one click kills the 4-Health Rooster AND doubles the points of both Items simultaneously!',
    traceIds: ['d_art1_upg8_rooster_on_gem', 'd_art1_upg8_rooster_empty'],
  },
  {
    id: 'weird-04',
    slug: 'eat-corpses-skips-adjacent-lethal-melee',
    category: 'Combat & AI',
    title: 'An injured “Eats Corpses” Foe standing right beside you skips a lethal strike to snack on blood',
    hook: 'Blood on the floor outranks killing a 1-Health Wizard in the Animal AI decision tree.',
    setup: [
      'Imagine this board: you are down to 1 Health, cornered right next to a wounded 2/3-Health Frog during a Streak where Frogs carry Trait #12 (Eats corpses to heal).',
      'On the previous turn, a Shrimp died right under that Frog’s tile (or splashed blood onto the Frog’s tile), leaving a fresh bloodstain beneath its feet. You end your turn right next to it.',
    ],
    expected:
      'The Frog is standing directly adjacent to a 1-Health Wizard, so it should obviously take the winning melee hit and end your run.',
    actual:
      'The Frog completely ignores you, wipes up the bloodstain on its own tile to heal from 2 to 3 Health, and ends its turn without attacking — sparing your life!',
    whyItHappens: [
      'In `try_single_actor` (`ai.rs`), the Eats Corpses check sits at Step 2b — strictly BEFORE Step 3 (adjacent melee attacks) and even before shuffling `ai_dirs`.',
      'Whenever an injured holder begins its turn on a bloodstained tile, it immediately eats the blood, gains 1 Health, and returns `Done`. It never checks whether the Wizard is adjacent.',
    ],
    pseudocode: `// try_single_actor order:
// 2b. EatCorpses (BEFORE Step 3 melee!)
if has_trait(12) and tile.blood > 0 and hp < max_hp:
  tile.blood = 0; hp += 1; return Done
// 3. Adjacent melee attack check (never reached!)`,
    takeaway:
      'When fighting an injured Lizard, Frog, or Rooster with Eats Corpses, killing a fragile neighbor next to it can splash blood beneath its feet and buy you an entire free turn without taking a hit!',
    traceIds: ['a1e_eat_corpses_vs_adjacent_melee', 'a1a_eat_corpses_live_kill_same_turn'],
  },
  {
    id: 'weird-05',
    slug: 'foe-wand-heal-cures-wizard-toxic',
    category: 'Combat & AI',
    title: 'A hostile Animal’s “Wand with Heal” beam heals YOU and cures your Toxic poison',
    hook: 'Intercept a hostile medic’s laser and it patches you up — even wiping out Toxic at 5/5 Health.',
    setup: [
      'Imagine this board: you are poisoned with Wizard Toxic (from an earlier Wand with Toxic hit) and missing 1 Health. Across the row stands a wounded Lizard, and behind you on the same row stands an undrained Shrimp carrying Streak Upgrade #1 (Wand with Heal).',
      'You step right into the line between the Shrimp and the wounded Lizard.',
    ],
    expected:
      'A hostile Animal’s Wand with Heal should only heal its fellow Foes and skip the Wizard.',
    actual:
      'The Shrimp fires its healing beam down the row to patch up the wounded Lizard — and the beam heals YOU for +1 Health AND completely cures your Wizard Toxic!',
    whyItHappens: [
      'When selecting a direction, `WandHeal` looks strictly for a lane containing an injured same-faction ally (`friendly == caster.friendly && hp < max_hp`).',
      'Once it decides to fire, however, `fire_animal_wand` loops over EVERY non-entering actor standing on the beam and heals each one by 1 Health — calling `state.heal_wizard(1)` if the Wizard is on the beam, which also wipes Wizard Toxic even at 5/5 Health!',
    ],
    pseudocode: `// WandHeal firing loop (ai.rs):
for pos in beam_tiles:
  if actor at pos is Wizard: heal_wizard(1)   // +1 HP AND cures Wizard Toxic!
  else if actor at pos: actor.hp = min(actor.hp + 1, actor.max_hp)`,
    takeaway:
      'If a harmless species carries Wand with Heal during a Streak, leaving one wounded Foe in a safe hallway lets you step into the beam to steal free healing and cure Toxic!',
    traceIds: ['a5a_wand1_heal_ally', 'a5c_wand1_heal_no_wiz_los', 'a2e_wizard_toxic_earth_heal'],
  },
  {
    id: 'weird-06',
    slug: 'sleeping-wizard-watches-rooster-walk-up',
    category: 'Combat & AI',
    title: 'A sleeping Wizard stays sound asleep while a Rooster walks right up beside them',
    hook: 'Unlike sleeping Foes, you never wake up from proximity — only from actually getting hit.',
    setup: [
      'Imagine this board: a Foe carrying Streak Upgrade #4 (Wand with Sleep) shoots you across an open Zone, putting the Wizard to sleep. Two tiles away stands a 4-Health Rooster.',
      'Your turn ends, triggering the Wizard’s automatic Sleep loop.',
    ],
    expected:
      'On Auto-Turn 1, the Rooster steps adjacent to you and wakes you up immediately (just as walking adjacent to a sleeping Animal wakes it up), letting you act before taking damage.',
    actual:
      'On Auto-Turn 1, the Rooster steps right next to you and you stay fast asleep. On Auto-Turn 2, the Rooster punches you for 1 damage — and ONLY THEN do you wake up!',
    whyItHappens: [
      'Sleeping Foes have an explicit proximity wake check in `try_single_actor` (Step 2). The Wizard’s Sleep loop (`resolve_wizard_sleep` in `step.rs`) has NO proximity check at all.',
      'Instead, it simply executes up to 5 full `run_animal_phase` + `tick_action_counter` iterations and breaks early solely when `Wizard.hp < hp_before` (or if the Wizard dies).',
    ],
    pseudocode: `for _ in 0..5:
  hp_before = Wizard.hp
  run_animal_phase()
  tick_action_counter()
  if Wizard.hp < hp_before: break   // wakes ONLY after taking damage!`,
    takeaway:
      'Never let a Wand with Sleep caster shoot you in a crowded room assuming an approaching Foe will politely tap you awake — you will always eat at least one unblocked hit (and lose reinforcement ticks) before regaining control.',
    traceIds: ['a3b_wand4_sleep_wake_on_hit', 'a3a_wand4_sleep_walled_full'],
  },
  {
    id: 'weird-07',
    slug: 'instant-stays-hidden-in-empty-zone',
    category: 'Beams & Effects',
    title: 'Instant refuses to trigger or reveal when no living Animals remain',
    hook: 'Kill the last Animal in a Zone with an Instant Wand and your free turn vanishes — plus the reinforcement timer still ticks!',
    setup: [
      'Imagine this board: only one 1-Health Shrimp remains alive in the Zone. You fire an unidentified Wand containing Attack (Slot 1) and Instant (Slot 5) at that Shrimp.',
      'Attack kills the Shrimp cleanly, leaving you completely alone in the Zone.',
    ],
    expected:
      'Since Instant is on the Wand, it should reveal itself and skip the end-of-turn step (preserving your reinforcement counter).',
    actual:
      'Instant does NOT trigger and does NOT reveal itself! The turn ends normally, and the Zone’s reinforcement counter ticks down by 1.',
    whyItHappens: [
      'Because there are no living Animals left to "move again" ahead of, Cinco Paus gates Instant behind `state.actor_len > 1` (checked AFTER all five Effect slots have finished running).',
      'When every Animal is dead (`actor_len == 1`, only the Wizard remains), Instant stays dormant and hidden — and the normal end-of-turn `tick_action_counter` still fires.',
    ],
    pseudocode: `// End of step_cast (after slots 0..5):
if has_instant and state.actor_len > 1:
  reveal(Instant)
  return true        // skips Animal phase AND action_counter!
// Otherwise action_counter ticks and Instant stays hidden.`,
    takeaway:
      'Never scout for Instant in an empty room — and if you need Instant to freeze the reinforcement Frog clock in a tight Zone, fire it while at least one Animal (or Scarecrow!) is still alive on the board.',
    traceIds: ['eff_o48_44_instant', 'eff_o49_44_instant_frog'],
  },
  {
    id: 'weird-08',
    slug: 'reflection-double-fire-l-corner',
    category: 'Beams & Effects',
    title: 'A bent Reflection Beam hits an inside corner TWICE with Fire or Debris',
    hook: 'One Reflection L-turn turns a 1-damage Fire or Debris Wand into a surprise 2-damage Lizard killer!',
    setup: [
      'Imagine this board: you fire a Wand with Reflection (Effect 42) and Fire (Effect 1) East along Row 0. At the top-right corner (4, 0), the Beam hits the outer wall and turns 90° South down Column 4.',
      'A 2-Health Lizard sits on the inside corner tile (3, 1), diagonally tucked right inside the bend — open-adjacent to BOTH (3, 0) on the Eastward leg and (4, 1) on the Southward leg.',
    ],
    expected:
      'Fire deals 1 damage to Animals adjacent to the Beam, so the Lizard should take 1 damage and survive with 1 Health left.',
    actual:
      'The Lizard takes 2 damage and dies on the spot! (The exact same double-hit happens with Debris when two inner walls separate the inside corner from both legs of the bend.)',
    whyItHappens: [
      'Both Fire and Debris iterate over every tile along `beam.tiles()` one by one without maintaining a "already damaged this tile" set.',
      'Because tile (3, 1) borders TWO distinct empty tiles on the bent beam — (3, 0) before the turn and (4, 1) after the turn — the loop damages the Lizard once from each leg, dealing 2 total damage in a single cast!',
    ],
    pseudocode: `for pos in beam.tiles:
  // (3,0) hits open neighbor (3,1) -> 1 dmg
  // (4,1) hits open neighbor (3,1) -> 1 more dmg!`,
    takeaway:
      'Whenever you hold Reflection + Fire (or Reflection + Debris), look for inside L-corner tiles: luring a 2-Health Lizard or damaged Frog into the bend doubles your Wand’s damage for free!',
    traceIds: ['c13a_reflection_fire_corner', 'c13b_reflection_debris_corner'],
  },
  {
    id: 'weird-09',
    slug: 'reflection-rotates-duplicate-axis',
    category: 'Beams & Effects',
    title: 'After Reflection turns a Beam 90°, Duplicate copies perpendicular to the NEW axis',
    hook: 'Duplicate does not care which way you fired — it tracks the Beam’s local direction tile by tile.',
    setup: [
      'Imagine this board: you fire a Wand with Reflection (Effect 42) and Duplicate (Effect 24) Eastward. The Beam bounces off a corner and turns South down Column 4, where a 5-point Chest sits on (4, 2) with empty space to its West on (3, 2).',
      'Had Duplicate used your original East cast direction, its perpendicular offsets would be North/South (along Column 4).',
    ],
    expected:
      'A reasonable player might expect Duplicate to copy every target perpendicular to the direction the Wizard fired (North or South).',
    actual:
      'Because the Beam is now traveling South as it enters (4, 2), Duplicate copies the Chest horizontally — West onto (3, 2) — perpendicular to the local bent Beam axis!',
    whyItHappens: [
      'During `beam::trace`, the engine stores a parallel `dirs[]` array recording the exact travel direction upon entering each individual tile.',
      '`apply_duplicate` reads that per-tile `step_dir` (checking `[+90° CW, -90° CCW]`), so every 90° Reflection turn rotates Duplicate’s copy axis right along with the Beam!',
    ],
    pseudocode: `for (pos, step_dir) in zip(beam.tiles, beam.dirs):
  // East/West leg -> copies North/South
  // North/South leg -> copies East/West`,
    takeaway:
      'When positioning a Chest or Rooster against a wall to Duplicate it with a Reflection Wand, align the open neighbor perpendicular to the leg of the Beam that actually crosses the target!',
    traceIds: ['c13d_reflection_duplicate_axis'],
  },
  {
    id: 'weird-10',
    slug: 'thorns-and-toxic-delayed-golden-reveal',
    category: 'Beams & Effects',
    title: 'An unidentified Wand suddenly reveals Golden three turns after you fired it',
    hook: 'You walk quietly across the room, a Frog ticks dead from Toxic or Thorns, a Chest appears, and a Wand in your tray flips face-up!',
    setup: [
      'Imagine this board: three turns ago you fired an unidentified Wand into an open hallway. It revealed Thorns (Effect 33) or Toxic (Effect 26), while its other slots stayed hidden.',
      'Now you simply take a routine walking step. During the Animal phase, a 1-Health Shrimp steps onto those Thorns (or a 1-Health Frog hits its 5th Toxic turn) and dies.',
    ],
    expected:
      'The Animal dies normally and leaves a bloodstain — after all, you did not even fire a Wand on this turn.',
    actual:
      'A Treasure pops out of the dead Animal AND the hidden Golden (Effect 39) slot on the Wand you cast three turns ago flips revealed right in your tray!',
    whyItHappens: [
      'Floor Thorns store `thorns_wand` (0..=5) and poisoned Animals store `poison_wand` (0..=5). When either hazard finishes an Animal off, `damage_animal_from_wand_source` checks if that originating Wand owns Golden.',
      'If Golden drops a Treasure (provided the tile is clear and the Zone is below the 10-Treasure cap), it retroactively reveals Golden on that Wand even turns later!',
    ],
    pseudocode: `// On delayed Thorns / Toxic kill:
has_golden = wands[source_wand].has_effect(Golden)
if killed and has_golden and item_spawned:
  wands[source_wand].reveal(Golden)`,
    takeaway:
      'Never write off a Thorns or Toxic Wand just because it lacks direct burst damage — if it also hides Golden, every passive hazard kill prints free Treasures!',
    traceIds: ['c10a_golden_thorns_delayed_kill', 'c10b_golden_toxic_delayed_kill'],
  },
  {
    id: 'weird-11',
    slug: 'ghost-vs-ghost-ignores-fleeing',
    category: 'Combat & AI',
    title: 'Ghost-on-Ghost melee kills outright instead of pushing the target Ghost away',
    hook: 'Non-Ghosts chase Ghosts across the board, yet a Friendly Ghost executes a hostile Ghost in a single hit anywhere!',
    setup: [
      'Imagine this board: you are in the Ghost-packed Secret Room. You cast Mask (Effect 6) on one Ghost, turning it into a Friendly Ghost, while an awake hostile Ghost floats in the middle of an open 3×3 area with plenty of open escape tiles.',
      'Your Friendly Ghost walks adjacent to the hostile Ghost and attacks it.',
    ],
    expected:
      'Just like when the Wizard or a Friendly Frog bumps an awake Ghost in open space, the hostile Ghost should flee one tile away.',
    actual:
      'Your Friendly Ghost kills the hostile Ghost immediately on the spot — no fleeing, no pushing, straight to bloodstain! (And the reverse is true if a hostile Ghost gets the first strike on your Friendly Ghost.)',
    whyItHappens: [
      'Inside `try_single_actor` (`ai.rs`), when an Animal attacks an awake Ghost, the engine explicitly branches on `if is_ghost` (whether the attacker is also a Ghost).',
      'A non-Ghost attacker calls `try_ghost_flee` and chases the Ghost into its old tile; a Ghost attacking another Ghost skips fleeing completely and deals 1 lethal damage directly.',
    ],
    pseudocode: `if target is awake Ghost:
  if attacker is also Ghost:
    kill target Ghost directly!   // skips try_ghost_flee
  else:
    if try_ghost_flee(target): move attacker into target's old tile
    else: kill cornered Ghost`,
    takeaway:
      'Mask (Effect 6) and Frog Statue Upgrade 33 (Ghost Option) are absurdly strong in Zone 3 and the Secret Room because a single Friendly Ghost deletes rival Ghosts cleanly in open space without wasting turns herding them into corners.',
    traceIds: ['c14a_hostile_ghost_vs_friendly_ghost', 'c14e_friendly_ghost_vs_sleeping_hostile_ghost'],
  },
  {
    id: 'weird-12',
    slug: 'auto-unlock-without-ever-touching-key',
    category: 'Locks & Economy',
    title: 'Bypassing a locked Treasure pops every purple Lock and turns the Key into a free Secret Door Key',
    hook: 'You never even need to touch the Zone’s Key to unlock all purple Locks — just reach or move the locked Treasure first!',
    setup: [
      'Imagine this board: Zone 4 has four purple Locks — two guarding the locked Chest in a corner, plus two purple shortcut Locks across the middle of the room. The Key sits across the board.',
      'Instead of walking to the Key, you grab the Chest through the Lock using Collection (Effect 35) or Long Hand (Artifact 1) — OR you break an adjacent inner Wall with Demolition (Effect 31) so you can walk straight to the Chest without crossing any Lock.',
    ],
    expected:
      'You get the Chest, while all the purple Locks stay shut until you go pick up the Key.',
    actual:
      'The instant the locked Treasure disappears OR becomes reachable from you via open edges, EVERY purple Lock in the entire Zone pops open automatically — and when you walk over the untouched Key afterward, it banks +1 stored Key toward the Secret Door!',
    whyItHappens: [
      'After every player move, every Wand Effect slot, and every Artifact use, the engine runs `auto_unlock_if_treasure_gone`.',
      'That helper checks two conditions: either no floor Item remains on `locked_treasure`, OR a BFS from the Wizard over open edges can now reach `locked_treasure`. Either condition immediately opens every `WallKind::Lock` on the board and sets `locked_treasure = None`, freeing the floor Key to be stored!',
    ],
    pseudocode: `function auto_unlock_if_treasure_gone():
  if locked_treasure is Some(tp):
    if item_at(tp).is_none() or bfs_open_distance(Wizard, tp) < INF:
      unlock_all_locks()
      locked_treasure = None   // untouched floor Key now stores +1 Key!`,
    takeaway:
      'Even Demolition (Effect 31) or Permutation Sphere (Artifact 3) is a secret Key generator: opening ANY non-Lock path into the locked Treasure unlocks the entire Zone and turns the floor Key into Secret Door progress!',
    traceIds: ['eff_o48_35_collection', 'art1_longhand_base', 'd_art1_upg12_13_14_chest_locked'],
  },
  {
    id: 'weird-13',
    slug: 'zone-4-collapse-paradox',
    category: 'Locks & Economy',
    title: 'The Zone 4 Collapse Paradox: the densest maze becomes the shortest walk in the game',
    hook: 'Zone 4 looks like a cramped fortress at Turn 1 — until grabbing the Key collapses nearly four Locks at once.',
    setup: [
      'Imagine this board: you step into Zone 4. The room is packed with walls and nearly four glowing purple Locks, plus 5+ three-wall dead-end pockets everywhere you look.',
      'You grab the Key (or bypass the locked Treasure).',
    ],
    expected:
      'Zone 4 should be one of the longest, slowest rooms in the game to navigate, rivaling Zone 2 and the Secret Room.',
    actual:
      'The instant the Locks vanish, Zone 4 transforms into the SHORTEST optimal loot tour in all of Cinco Paus (averaging just 15.95 actions vs. 18.40 in Zone 2 and 19.56 in the Secret Room!) — while half of its 3-wall niches disappear overnight!',
    whyItHappens: [
      'During Zone 4 generation (`zone.rs`), after building a dense (0.375, 0.375) maze, `apply_zone_shortcuts` scans every inner Wall separating tiles that are at least 5 walking steps apart and converts roughly half of them into purple Locks (guaranteeing at least 1 shortcut Lock).',
      'Because unlocking the Zone opens ALL purple Locks simultaneously, those shortcut walls suddenly evaporate into wide highways — cutting 3-wall Hidden Treasure niches nearly in half (from 5.10 down to 2.61) while turning newly disconnected wall stubs into isolated walls for The Pillar!',
    ],
    takeaway:
      'In Zone 4, ALWAYS fire Hidden Treasure (Effect 37) BEFORE unlocking the room (when 5+ niches exist), and ALWAYS fire The Pillar (Effect 38) AFTER unlocking (when disappearing Locks isolate neighboring walls)!',
    traceIds: ['levelgen_z3_seed_1', 'levelgen_z3_seed_100'],
  },
  {
    id: 'weird-14',
    slug: 'haruspex-forget-plus-archive-double-reveal',
    category: 'Artifacts',
    title: 'Haruspex “Forget + The Archive” reveals copies of BOTH the old AND the new Effect across all 5 Wands',
    hook: 'Wait to use Haruspex +2 on an already-revealed slot — pairing it with +3 scans your whole tray for TWO Effects in one click!',
    setup: [
      'Imagine this board: your active front Artifact is Haruspex (Artifact 0) carrying both Upgrade 2 (Forget) and Upgrade 3 (The Archive).',
      'Wand 1 Slot 1 is already revealed as Left Root (Effect 19). You click board tile (0, 0) to re-roll that already-revealed slot, and it rolls into Attack (Effect 0).',
    ],
    expected:
      'Upgrade 3 (The Archive) should reveal other hidden copies of the new Effect (Attack) across your Wands — or perhaps you expected Upgrade 2 to re-roll unrevealed slots too.',
    actual:
      'First, Upgrade 2 ONLY re-rolls already-revealed slots (clicking an unrevealed slot just reveals it cleanly with zero re-roll!). Second, when you click an already-revealed slot with +2 and +3 together, The Archive reveals EVERY hidden copy of BOTH the old Effect (Left Root) AND the new Effect (Attack) across Wands 1–5 (never Personal Wand)!',
    whyItHappens: [
      'Inside `Artifact::Haruspex`, the engine saves `old_eff` before re-rolling an already-revealed slot into `new_eff` (kept face-up).',
      'Then Upgrade 3 loops across `wands[0..5]` calling both `w.reveal(old_eff)` and `w.reveal(new_eff)` — handing you a double-wide scan of your five active Wands in one action.',
    ],
    pseudocode: `old_eff = wands[x].slots[y].effect
if was_revealed: wands[x].slots[y] = { effect: sample_slot(...), revealed: true }
else:            wands[x].slots[y].revealed = true
new_eff = wands[x].slots[y].effect
if has_upgrade(3):
  for w in wands[0..5]: w.reveal(old_eff); w.reveal(new_eff)`,
    takeaway:
      'Never be afraid that Haruspex +2 will scramble an unknown slot — it only re-rolls slots you already see. And with +2 and +3 combined, targeting a common already-revealed Effect like Left Root or Attack can reveal 3–4 slots across your Wands in a single click!',
    traceIds: [
      'd_art0_upg2_forget',
      'd_art0_upg2_forget_already_rev',
      'd_art0_upg3_archive',
      'd_art0_upg2_3_already_rev',
    ],
  },
  {
    id: 'weird-15',
    slug: 'reinforcement-frog-detours-to-exit',
    category: 'Zones & Carryover',
    title: 'Blocking the Entrance doorway forces the next reinforcement Frog to spawn at the EXIT instead',
    hook: 'Park a Scarecrow on the Entrance tile and think you blocked reinforcements forever? Think again!',
    setup: [
      'Imagine this board: you park a Scarecrow (or stand yourself) permanently on the Zone’s Entrance tile so nothing can walk onto it.',
      'At action 24, the first reinforcement Frog spawns off-board in the Entrance doorway and patiently waits because the tile is occupied. Twenty actions later, the second reinforcement timer hits zero.',
    ],
    expected:
      'Either both reinforcement Frogs queue up harmlessly behind the blocked Entrance tile, or the second Frog fails to spawn.',
    actual:
      'Because one entering reinforcement Frog is already waiting at the Entrance tile, the second reinforcement Frog spawns in the EXIT doorway behind you instead!',
    whyItHappens: [
      'Inside `tick_action_counter` (`step.rs`), the engine checks whether an `entering` actor is already queued at `state.entrance.tile()`.',
      'If `entrance_queued` is true, it immediately redirects `spawn_pos` to `state.exit.tile()` — ensuring you can never completely cheese the anti-stall clock by parking a single Scarecrow on the Entrance.',
    ],
    pseudocode: `entrance_queued = any(a.entering and a.pos == entrance.tile for a in actors)
spawn_pos = exit.tile if entrance_queued else entrance.tile
push_actor(entering Frog at spawn_pos)`,
    takeaway:
      'Standing on (or placing a Scarecrow on) the Entrance buys you 20 extra actions by delaying the first reinforcement Frog — just be sure you leave before the second countdown hits zero, or a Frog will ambush you right at the Exit!',
    traceIds: ['d_art5_ai_reinforce_blocked_1', 'd_art5_ai_reinforce_blocked_2'],
  },
  {
    id: 'weird-16',
    slug: 'zone-5-victory-time-warp-carryover',
    category: 'Zones & Carryover',
    title: 'Time Warp, Follows-to-Next-Zone, and Scarecrow +44 carry straight across Victory into the NEXT Game',
    hook: 'Finishing Zone 5 does not empty the warp queue — you can smuggle Chests and Friends into Game k+1 Zone 1!',
    setup: [
      'Imagine this board: you are about to walk out of Zone 5 to win Game 1 of your Streak. Right before stepping through the East Exit Door at row 2, you cast Time Warp (Effect 27) on a 5-point Chest — and your upgraded Scarecrow (+44) stands alive on the board.',
      'You step through the Exit Door, see "O Triunfo", and start Game 2.',
    ],
    expected:
      'Starting a fresh Game should reset the dungeon completely so Zone 1 begins with only the standard starting wave, Key, and locked Treasure.',
    actual:
      'Game 2 Zone 1 opens directly opposite your Zone 5 Exit (West border, row 2), and waiting right there on the floor of Zone 1 are your Time-Warped Chest AND your living Scarecrow! (And any hostile Trait #19 Animal you left alive in Zone 5 follows you into Game 2 Zone 1 too!)',
    whyItHappens: [
      'In `.monkeystate`, `warped_actors` (Section 2) and `warped_items` (Section 3) live OUTSIDE the single-Game block — specifically so they persist across Zone 5 Victory!',
      'When `start_next_streak_game` creates Game `k+1`, it materializes every warped Actor and warped Item into Zone 1 using `nearest_free_tile` around their saved coordinates, while setting Zone 1’s Entrance opposite Zone 5’s Exit.',
    ],
    pseudocode: `// On Zone 5 Exit -> Victory:
save exit(side, pos), warped_actors, warped_items across Game boundary
// On Game k+1 Zone 1 start:
entrance = Door(prev_exit.side.opposite(), prev_exit.pos)
materialize(warped_actors) and materialize(warped_items) via nearest_free_tile`,
    takeaway:
      'Use Zone 5 Time Warp to smuggle spare Chests, Gems, or charmed allies straight into Game k+1 Zone 1 (where fresh Duplicate Wands and Long Hand Riches await) — and NEVER leave a hostile Trait #19 Foe alive when walking out of Zone 5!',
    traceIds: ['c4_zone5_exit_victory', 'animal_trait19_follow_next_zone', 'd_art5_upg44_timewarp_zone'],
  },
  {
    id: 'weird-17',
    slug: 'wand-with-collection-unlocks-your-zone',
    category: 'Locks & Economy',
    title: 'A hostile “Wand with Collection” can accidentally unlock your Zone for free',
    hook: 'If a greedy Foe zaps your locked Treasure from across the room, every purple Lock pops open — letting you pocket the Key!',
    setup: [
      'Imagine this board: during a deep Streak, a species carries both Streak Upgrade #8 (Wand with Collection) and Trait #14 (Wand passes through walls). You enter a Zone whose locked Treasure happens to be a 1-point Book you barely care about.',
      'On Turn 1, the upgraded Foe lines up with the locked Book through the purple Locks and fires its off-LOS Wand with Collection.',
    ],
    expected:
      'The Book vanishes and the purple Locks stay shut — forcing you to still waste the Zone’s Key if you want shortcuts opened (like in Zone 4).',
    actual:
      'The Foe destroys the locked Book, AND `auto_unlock_if_treasure_gone` immediately pops open every purple Lock in the Zone — turning the untouched floor Key into a free +1 Secret Door Key for you!',
    whyItHappens: [
      'Inside `fire_animal_wand` for `AnimalUpgrade::WandCollection`, right after removing all Items along the hostile beam, the engine calls `crate::step::auto_unlock_if_treasure_gone`.',
      'Seeing that `locked_treasure` no longer has an Item on it, the game opens every `WallKind::Lock` immediately — unintentionally handing you an unlocked room and a free Secret Door Key.',
    ],
    takeaway:
      'While Wand with Collection is terrifying near Chests and Gems, do not forget its silver lining: when it snipes a low-value locked Treasure, grab the untouched Key right away to bank free Secret Room progress!',
    traceIds: ['a7a_wand8_collect_chest', 'a7b_wand8_collect_potion_key', 'a7c_wand8_collect_no_wiz_los'],
  },
  {
    id: 'weird-18',
    slug: 'stop-beams-creates-mid-corridor-exact-target',
    category: 'Beams & Effects',
    title: 'An Animal with “Beams stop here” turns itself into a mid-corridor bullseye for Exact Target and Explosion',
    hook: 'Trait #13 looks purely defensive — until you aim Exact Target at it in wide-open space!',
    setup: [
      'Imagine this board: a 4-Health Rooster carrying Streak Trait #13 (Beams stop here) walks into the middle of an open row with two empty tiles behind it. You hold a Wand with Exact Target (Effect 13) — which normally only kills an Animal standing directly against a Wall or border.',
      'You fire the Exact Target Wand straight at the open-field Rooster.',
    ],
    expected:
      'Because there is no Wall behind the Rooster, Exact Target should fail — or Short Beam might reveal if the Wand also had it.',
    actual:
      'Trait #13 halts your Beam directly on the Rooster’s tile (without revealing Short Beam), making the Rooster the exact final tile of the Beam — so Exact Target instant-kills the 4-Health Rooster right in the open!',
    whyItHappens: [
      'During `beam::trace`, `stop_mask` breaks out of the propagation loop right after appending the Trait #13 Animal’s tile to `beam.tiles`.',
      'That makes the Animal’s tile `beam.end_tile()` everywhere in open space, enabling Exact Target (13) and centering Explosion (3) directly on top of it — while also bypassing `used_short` so Short Beam stays hidden.',
    ],
    pseudocode: `// Inside beam::trace:
append cur to beam.tiles
if cur in stop_mask:
  break        // cur is now beam.end_tile() -> ExactTarget & Explosion trigger right here!`,
    takeaway:
      'Flip Trait #13 against its owners: Exact Target becomes a point-and-click execution anywhere on the map, and Explosion detonates on their exact tile even in an empty corridor!',
    traceIds: ['animal_traits_10_13_15', 'eff_o46_13_exact'],
  },
  {
    id: 'weird-19',
    slug: 'personal-wand-never-recharges-between-zones',
    category: 'Zones & Carryover',
    title: 'Personal Wand never recharges when you walk through a Zone Exit',
    hook: 'Your five regular Wands recharge every Zone — your sixth Personal Wand shares one charge pool for the ENTIRE five-Zone Game!',
    setup: [
      'Imagine this board: you own Personal Wand (Artifact 8) with 2 base Charges and spend 1 Charge in Zone 1, leaving it at 1 Charge. You walk through the Exit Door into Zone 2.',
      'All five of your regular Wands (`wands[0..5]`) click back up to full Charge.',
    ],
    expected:
      'Since Personal Wand behaves like a sixth Wand, players often expect it to refill back to 2 Charges (or gain +1 Charge) when entering Zone 2.',
    actual:
      'Personal Wand stays at 1 Charge! It NEVER recharges on Zone Exits or Secret Door entries — and once it hits 0 Charges, it discards from your active Artifact tray for the rest of the Game until a new Game starts or Trash Rod recycles it.',
    whyItHappens: [
      'Both `exit_zone` (`step.rs`) and `enter_secret_door` (`artifact.rs`) explicitly loop over `&mut state.wands[..5]`, never touching `state.wands[5]`.',
      'Personal Wand is fundamentally an Artifact with multi-use Charges (2 + Savings upgrades 68–71, up to 6 Charges total per Game). Only starting the next Game, adding a Personal Wand Savings upgrade (68–71), or recycling it with Trash Rod restores its Charges.',
    ],
    pseudocode: `// Inside exit_zone & enter_secret_door:
for w in &mut state.wands[..5]:   // wands[5] (PersonalWand) is NEVER touched!
  recharge_wand(w)`,
    takeaway:
      'Budget Personal Wand Charges across all five Zones (plus Secret Room) as a Game-wide reserve — and never casually spend its final Charge in Zone 1 unless you plan to recycle it with Trash Rod!',
    traceIds: ['d_art8_zone_exit_chg1', 'd_art8_zone_exit_chg0', 'd_art8_upg68_71_trashrod_restore'],
  },
  {
    id: 'weird-20',
    slug: 'teleport-other-forbids-wizard-neighbors',
    category: 'Beams & Effects',
    title: 'Teleport Other can NEVER drop an Animal next to you — making it a guaranteed emergency escape',
    hook: 'Worried that Teleport Other might randomly drop a Rooster right back beside you? The engine strictly forbids it!',
    setup: [
      'Imagine this board: you are down to 1 Health with a 4-Health Rooster and a 3-Health Frog closing in along the same corridor. You hold a Wand with Teleport Other (Effect 21).',
      'You hesitate to fire, afraid that "Moves things to other places" might randomly land the Rooster on another tile right beside you.',
    ],
    expected:
      'A purely random teleport across empty board tiles would have up to a ~15–20% chance of landing the Rooster right next to you on another side.',
    actual:
      'Teleport Other is 100% guaranteed NEVER to land any teleported Animal (or Item) on the Beam OR on any tile orthogonally adjacent to the Wizard!',
    whyItHappens: [
      'Before building the candidate landing pool in `apply_teleport_other` (`step.rs`), the engine constructs `forbidden_base` containing every tile of the Beam, the Wizard’s own tile, AND all four orthogonal neighbors of the Wizard.',
      'Only tiles outside that safety zone enter the shuffle pool — meaning even if you are boxed into a tight room, Teleport Other always pushes targets at least two steps away from immediate melee contact! (Likewise, hostile Wand with Teleport forbids landing you on the beam or orthogonally adjacent to the hostile caster.)',
    ],
    pseudocode: `forbidden_base = beam_tiles | Wizard_pos | orthogonal_neighbors(Wizard_pos)
pool = all unoccupied tiles NOT in forbidden_base
shuffle(pool); target.pos = pool[0]`,
    takeaway:
      'Trust Teleport Other completely as a 1-Health panic button — it will never betray you by dropping a teleported Foe onto an adjacent melee square (and it also pulls locked Treasures cleanly out of purple Locks, unlocking the Zone for free!).',
    traceIds: ['eff_o47_21_tp_other', 'a4a_wand7_teleport_clean'],
  },
];

export function getMyth(slug: string): MythEntry | undefined {
  return MYTHS.find((m) => m.slug === slug);
}

export function getWeirdSituation(slug: string): WeirdSituationEntry | undefined {
  return WEIRD_SITUATIONS.find((w) => w.slug === slug);
}
