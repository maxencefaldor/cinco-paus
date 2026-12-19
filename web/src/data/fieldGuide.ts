import type { MythEntry, WeirdSituationEntry } from './types';

export const MYTHS: readonly MythEntry[] = [
  {
    id: 'myth-01',
    slug: 'teleport-other-vs-attack-teleport-corpse-blocking',
    topic: 'Beams & Effects',
    title: 'Teleport always fails on an initially occupied end tile',
    hook: 'Teleport Other or Time Warp above Teleport succeeds, whereas Attack above Teleport or New Shrimp fails due to corpse blocking.',
    commonBelief:
      'Either placing Attack above Teleport clears the end tile so Teleport lands there, or Teleport checks a pre-cast snapshot so moving an Animal away cannot free the tile.',
    actualRule:
      'Teleport (Effect 20) and New Shrimp (Effect 15) run in Phase 2c before Phase 3 corpse removal. They check live occupancy plus fresh corpses killed during the same cast. Moving an Animal away with Teleport Other (Effect 21) or Time Warp (Effect 27) clears the tile so Teleport succeeds, while killing it with Attack blocks both Teleport and New Shrimp.',
    background: [
      'A Wand with Attack in Slot 1 and Teleport in Slot 2 does not teleport you onto the end tile after Slot 1 kills an Animal there. Players often infer that Teleport checks pre-cast occupancy.',
      'Differential v1.10 traces show that Teleport Other above Teleport, and Time Warp above Teleport, both land cleanly on the cleared end tile. The difference is how the cast pipeline stages movement versus death.',
      'Phase 2b moves or warps Animals off the board immediately, leaving the tile vacant before Phase 2c runs. Kills instead set `killed_mask` and defer blood, drops, and corpse removal until Phase 3 cleanup, blocking Phase-2c landing (Teleport) and spawning (New Shrimp). Only Lost Treasure checks a pre-cast snapshot (`initial_beam_had_animals`).',
    ],
    underTheHood: `// Phase 2b (live beam walk):
//   TeleportOther / TimeWarp -> moves Animal now (tile is free)
//   Attack / killers -> killed_mask |= (1 << pos) (Phase 3 cleanup)
//
// Phase 2c (end-of-beam, before Phase 3 corpse removal):
//   Teleport (20) and NewShrimp (15):
if non_wizard_at(end).is_some()
   or (killed_mask & (1 << end)) != 0:
  return false   // blocked by living actor or fresh corpse`,
    howToUseIt:
      'Do not expect Attack above Teleport to land on an occupied end tile. Use Teleport Other or Time Warp above Teleport to clear an Animal off a corner or locked tile and land on its spot in one cast.',
    traceIds: ['c9_attack_then_teleport_end', 'adv_eff_tpother_then_tp', 'live_g001_202721_t005'],
  },
  {
    id: 'myth-02',
    slug: 'phase-walls-prefers-walls-but-melee-needs-open',
    topic: 'Streak Upgrades',
    title: 'Phase Walls lets Animals melee through Walls',
    hook: 'Phase Walls prefers wall-crossing pursuit routes over equal-length open paths, yet still requires an Open edge to melee.',
    commonBelief:
      'An Animal carrying Streak Trait #11 (Phase Walls / Atravessa paredes) can walk and attack through inner Walls and purple Locks, treating Walls identically to open floor.',
    actualRule:
      'Phase Walls lets an Animal cross inner Walls and purple Locks during wave-BFS pursuit and breaks equal-length ties toward crossing more Walls after step 0. However, melee attacks still strictly require an Open edge.',
    background: [
      'Because a Phase Walls Animal walks straight through solid inner Walls and purple Locks, players often assume standing on the other side of a Wall is unsafe.',
      'In `ai.rs`, melee targeting and BFS goal checks require `edge_wall == WallKind::Open` even when `phases` is true. A Phase Walls Rooster across an inner Wall from you cannot strike across that Wall and must route to an Open adjacent edge.',
      'Inside the weighted wave-BFS, each Wall or Lock crossed past step 0 lowers the tie-break key `(cost, -walls_dgt0)`. When two shortest paths to an Open edge have equal length, a Phase Walls Animal chooses the path that crosses more Walls.',
    ],
    underTheHood: `// Inside unified wave-BFS (ai.rs):
// 1. Melee target check (always Open edge only):
if is_target(next):
  if edge_wall(cur, dir) == Open:
    found_step = first_step   // never attacks through Wall/Lock
  continue
// 2. Movement step (when phases == true):
bonus = 1 if (d_cur > 0 and edge_wall(cur, dir) != Open) else 0
key = (d_cur + 1, walls_key - bonus)`,
    howToUseIt:
      'You can step directly across an inner Wall from a Phase Walls Foe without taking a melee hit. Use Walls as a one-turn buffer, and expect approaching Phase Walls Foes to cut through interior Walls on tied paths.',
    traceIds: ['z4_ai_15', 'z4_ai_16', 'fac_14', 'animal_traits_11_12_18', 'live_g0_Turn9'],
  },
  {
    id: 'myth-03',
    slug: 'trash-rod-front-and-upgrading-used-artifacts',
    topic: 'Artifacts',
    title: 'Trash Rod never starts in the front Artifact slot',
    hook: 'Drafting Trash Rod first lets it stay in front with 0 Artifacts spent, and Personal Wand Savings is the sole upgrade that recharges a discarded Artifact.',
    commonBelief:
      'Because Trash Rod does not shuffle into the front slot at Game start, it can never sit in front with 0 Artifacts used. Meanwhile, upgrading a discarded Artifact at a modal should recharge it.',
    actualRule:
      'At Game start, Trash Rod never shuffles into the front slot when you own 2 or more Artifacts, even without Upgrade 79. However, new 5-Gem Artifacts insert strictly behind the front slot, so drafting Trash Rod first (or swapping with Trocar) leaves it in front with 0 Artifacts spent. Upgrading a discarded non-Personal Wand Artifact never recharges it; only Personal Wand Savings (68–71) adds +1 Charge and prepends Personal Wand to the front slot.',
    background: [
      'At the start of each Game, `shuffle_active_artifacts` pins Haruspex (+0) first, Recharge Lantern (+19) second-to-last, and Trash Rod (+79) last. Even without Upgrade 79, it swaps Trash Rod out of `active[0]` whenever you own 2 or more Artifacts.',
      'Stage 1 5-Gem acquisition inserts each new Artifact at `1 + Int(Rnd() * active.len())`, strictly behind `active[0]`. If you drafted Trash Rod as your first Artifact, later Artifacts acquired in that Game slot behind it until the next Game or a Trocar swap (15, 25, 58).',
      'Upgrading a discarded Haruspex, Long Hand, Mushrooms, or other standard Artifact never returns it to the active tray during the current Game. Only taking Personal Wand Poupança (68–71) grants +1 Charge and, if discarded at 0 Charges, prepends Personal Wand to `active[0]` with 0 RNG draws.',
    ],
    underTheHood: `// 1. 5-Gem Stage 1 insertion (never evicts active[0]):
if active_len == 0:
  active[0] = slot
else:
  insert slot at 1 + next_index(active_len)

// 2. Upgrading a discarded Artifact mid-Game:
//   Standard Artifact -> adds upgrade only; stays discarded
//   PersonalWand + Savings (68..=71):
wands[5].charges += 1
if PersonalWand not in active:
  prepend PersonalWand to active[0]   // 0 RNG draws`,
    howToUseIt:
      'Avoid drafting Trash Rod as your very first Artifact unless you can wait for the next Game shuffle. If you empty Personal Wand early in a Game, taking Savings (68–71) at a modal restores it to the front slot immediately.',
    traceIds: ['c3a_5gem_2owned_insert_active', 'd_art8_upg68_71_trashrod_restore', 'live_E1_E4_personal_wand_upgrade'],
  },
  {
    id: 'myth-04',
    slug: 'energy-recharges-the-very-wand-that-fired-it',
    topic: 'Wands & Charges',
    title: 'Energy cannot recharge the Wand that fired it',
    hook: 'Casting an Energy Wand North in its own column spends its Charge in Phase 0 and recharges it back to 1 in Phase 2c.',
    commonBelief:
      'Energy (Effect 18) can recharge only one of your other four Wands because the firing Wand cannot recharge itself on the same cast.',
    actualRule:
      'Casting decrements the firing Wand’s Charge (1 to 0) in Phase 0 before tracing the Beam and executing slots. When Phase 2c resolves Energy on the North outer wall in column x, Wand x is already at 0 Charges, so firing Wand x North in column x recharges itself back to 1 Charge.',
    background: [
      'Columns 0 through 4 map left-to-right to Wands 1 through 5. Players often assume firing Wand 3 North from Column 3 cannot recharge Wand 3.',
      'In `step_cast`, `wands[wand_idx].charges -= 1` runs at the start of Phase 0 before any Effect slot executes. When Phase 2c runs `apply_energy`, `recharge_wand(&mut wands[col])` sees 0 Charges (or fewer than 6 with Savings) and adds 1 Charge back to the same Wand.',
      'Because Energy reads `north_hit_col` across the whole traced Beam, including Reflection bounces and Wrap crossings, a Reflection corner that sends the Beam into the North border of column x also recharges Wand x.',
    ],
    underTheHood: `// Phase 0 (start of step_cast):
wands[wand_idx].charges -= 1          // 1 -> 0 before slots run

// Phase 2c (Energy #18):
if let Some(col) = beam.north_hit_col:
  recharge_wand(&mut wands[col])      // col == wand_idx -> 0 -> 1`,
    howToUseIt:
      'Once you identify Energy on Wand x, stand in Column x and cast North for unlimited net-zero-Charge uses of every other Effect on that Wand.',
    traceIds: ['eff_o49_18_energy_self', 'b2_eff34_cap_energy_chg5', 'b2_eff34_cap_energy_chg6'],
  },
  {
    id: 'myth-05',
    slug: 'forget-can-roll-golden-with-any-killer',
    topic: 'Wands & Charges',
    title: 'Forget rolls Golden if any lower slot kills Animals',
    hook: 'Because the v1.10 slot check overwrites on each iteration, 68.89% of Wands have 0.00% chance of rolling Golden via Forget.',
    commonBelief:
      'Using Forget (Effect 47) or Haruspex Upgrade 2 on Slots 1 through 4 can roll Golden (Effect 39) whenever any lower slot on that Wand kills Animals.',
    actualRule:
      'In v1.10, Golden can enter the candidate pool only when re-rolling Slots 1 through 4 and Slot 5 (the bottom slot) holds one of the 19 non-Rooster damage or kill Effects.',
    background: [
      'A Wand with Attack in Slot 2 and Protect in Slot 5 looks like a valid host for Golden in Slot 1.',
      'However, `sample_slot` loops over slots below the re-rolled slot and assigns `allow_golden = (slots[i] in GOLDEN_UNLOCK)` on each step instead of OR-ing. The final check at `slots[4]` overwrites all earlier results. Only 31.11% of generated Wands have an unlock Effect in Slot 5; the remaining 68.89% have 0.00% chance of rolling Golden.',
    ],
    underTheHood: `// Exact v1.10 sample_slot rule for Golden (39):
allow_golden = (y < 4) and (slots[4] in GOLDEN_UNLOCK)
// GOLDEN_UNLOCK = 19 damage/kill effects (excludes RoosterDeath)`,
    howToUseIt:
      'Do not spend Forget (47) or Haruspex Upgrade 2 trying to roll Golden on Slot 5, or on any Wand whose revealed Slot 5 is not one of the 19 damage or kill Effects (including Rooster Death).',
    traceIds: ['wand_o38_g2_w1_k00', 'wand_o38_g3_w1_k00', 'wand_o38_g4_w1_k00'],
  },
  {
    id: 'myth-06',
    slug: 'fire-radiates-from-every-beam-tile',
    topic: 'Beams & Effects',
    title: 'Fire hits every adjacent tile around the Beam',
    hook: 'Fire checks only perpendicular open edges from empty, corpse-free beam tiles, can hit another Reflection leg, and double-hits inside L-corners.',
    commonBelief:
      'Fire (Effect 1) deals 1 damage in all 4 directions from every tile on the Beam, hitting each adjacent off-beam Animal once.',
    actualRule:
      'Fire checks only the two perpendicular open edges from beam tiles empty of both living Animals and fresh corpses killed earlier on that cast. It can hit Animals on another arm of a Reflection or Wrap Beam, and both Fire and Debris hit inside Reflection L-corners twice for 2 damage.',
    background: [
      'In `apply_fire_or_debris_tile`, Fire checks only `step_direction.perpendicular()`, never straight forward or backward along the Beam axis.',
      'Fire skips any beam tile holding a living Animal or a fresh 0-Health corpse in `killed_mask`, so an Animal killed by Slot 1 Attack still blocks perpendicular Fire from its tile. By contrast, Debris checks all four blocked edges (`Direction::ALL`), even from occupied tiles and across a Build (#30) entry wall.',
      'Fire does not exclude tiles belonging to another leg of the Beam and does not deduplicate targets across steps. At a Reflection L-corner, an Animal on the inside corner borders two perpendicular legs and takes 2 damage.',
    ],
    underTheHood: `// Inside apply_fire_or_debris_tile (step.rs):
if is_fire and (non_wizard_at(pos).is_some()
   or (killed_mask & (1 << pos)) != 0):
  return false              // living actor or corpse blocks Fire
dirs = step_direction.perpendicular() if is_fire else Direction::ALL
for dir in dirs:
  if (edge_wall(pos, dir) == Open) == is_fire
     and non_wizard_at(pos.step(dir)):
    hit_animal(neighbor, 1) // can hit other leg / double-hit`,
    howToUseIt:
      'Remember that an Animal or fresh corpse on the Beam shields its perpendicular neighbors from Fire, and lure 2-Health Lizards into Reflection L-corners for a 2-damage Fire or Debris kill.',
    traceIds: [
      'c13a_reflection_fire_corner',
      'c13b_reflection_debris_corner',
      'c13c_fire_adj_occupied_beam',
      'live_g001_202781_t036',
    ],
  },
  {
    id: 'myth-07',
    slug: 'sleeping-ghosts-still-flee-melee',
    topic: 'Combat & AI',
    title: 'Sleeping Ghosts still flee when bumped in open space',
    hook: 'Sleeping Ghosts cannot flee, sleep waking is symmetric across factions, awake Ghosts stay quiet, and waking disables Ghost fleeing for that turn.',
    commonBelief:
      'Bumping a sleeping Ghost still makes it flee unless cornered, charming a sleeping Animal wakes it, and sleeping Friends stay asleep beside Foes.',
    actualRule:
      'Sleeping Ghosts cannot flee melee anywhere on the board. Mask (Effect 6) and Frog Statue (Artifact 4) charm sleeping Animals without waking them. Any sleeping Foe or Friend (including a sleeping Ghost) wakes on its faction turn if open-adjacent to any awake, non-Ghost opposing actor, and waking blocks Ghost fleeing for the rest of that turn.',
    background: [
      'Bumping a sleeping hostile Ghost kills it in open space. Mask and Frog Statue flip `friendly = true` without changing `asleep`.',
      'Live traces confirm symmetric waking in `ai.rs`: both sleeping Foes and sleeping Friends wake on their faction turn when open-adjacent to any awake, non-Ghost opposing actor (unless put to sleep on that cast). Awake Ghosts never wake sleepers, whereas sleeping Ghosts wake normally beside awake non-Ghosts.',
      'Waking consumes the turn and sets `acted_mask`. Because a Ghost flees only when awake and not yet acted this turn, a hostile Ghost that woke during the Foe phase cannot flee when a Friendly Frog attacks it during the Friend phase.',
    ],
    underTheHood: `// Symmetric Sleep Wake (inside try_single_actor):
if actor.asleep:
  acted_mask |= (1 << my_id)   // woken Ghost cannot flee later
  if !just_slept and open_adj_to_awake_non_ghost_opponent():
    actor.asleep = false
  return Done
// Mask / Frog Statue: actor.friendly = true (asleep unchanged)`,
    howToUseIt:
      'Use Sleep (Effect 22) for direct melee kills on open-field Ghosts. Remember that a charmed sleeping Friend stays asleep until an awake non-Ghost Foe stands beside it, and waking a hostile Ghost lets a Friend kill it without flee.',
    traceIds: [
      'c14a_hostile_ghost_vs_friendly_ghost',
      'c14b_mask_wakes_sleeping_ghost',
      'c14c_frogstatue_wakes_sleeping_frog',
      'c14d_wizard_melee_sleeping_ghost',
      'live_S1_S8_symmetric_wake',
    ],
  },
  {
    id: 'myth-08',
    slug: 'demolition-only-breaks-end-wall',
    topic: 'Beams & Effects',
    title: 'Wall-hit Effects check only the final stopping wall',
    hook: 'Both Effects trigger on every struck inner wall: stopping walls, Penetration-pierced walls, Reflection bounce walls, and Build entry walls.',
    commonBelief:
      'Demolition (Effect 31) and The Pillar (Effect 38) check only the stopping wall at the end of the Beam, ignoring Reflection bounces and Build entry walls.',
    actualRule:
      'During the live beam walk, Demolition and The Pillar act on every inner Wall struck along the Beam: the final stopping wall, every wall pierced by Penetration in any slot order, and every inner wall bounced off by Reflection. Because Build (Effect 30) runs before the live beam walk, its new entry wall also triggers Debris and The Pillar.',
    background: [
      'Because Beam modifiers trace the full path before slots execute, each step records a bitmask (`STEP_STOPPED | STEP_PENETRATION | STEP_REFLECTION`) for every contacted edge.',
      'At each step with a struck inner Wall (never outer borders or purple Locks), Demolition opens that Wall and The Pillar spawns a Treasure behind it if isolated. When Build (#30) places an inner Wall directly ahead of the Wizard in Phase 2a, the Phase 2b entry-edge check immediately fires Debris and The Pillar across it.',
    ],
    underTheHood: `// Phase 2a: Build (30) creates entry wall at (wiz_pos, dir)
// Phase 2b start: entry wall triggers Debris (2) & Pillar (38)
// Phase 2b step-exit (STOPPED | PENETRATION | REFLECTION):
if edge is inner Wall:
  Demolition -> open edge (runs auto-unlock check)
  ThePillar  -> if isolated wall, spawn Treasure behind it`,
    howToUseIt:
      'Combine Demolition or The Pillar with Penetration or Reflection to clear multiple Walls or spawn multiple Treasures per cast. Build plus The Pillar creates its own isolated wall in open space and pays out a Treasure immediately.',
    traceIds: [
      'c12a_penetration_demolition_2walls',
      'c12b_penetration_pillar_isolated',
      'c12c_demolition_before_penetration_2walls',
      'live_g003_t012',
      'live_g003_202763_t032',
    ],
  },
  {
    id: 'myth-09',
    slug: 'protect-and-instant-waste-each-other',
    topic: 'Beams & Effects',
    title: 'Instant cancels Protect on the same Wand',
    hook: 'Instant skips the current Animal phase, and Protect remains armed until the next Animal phase runs.',
    commonBelief:
      'Because Instant (Effect 44) skips the Animal phase, Protect (Effect 45) on the same Wand expires before any Foe can attack.',
    actualRule:
      'Protect remains armed across an Instant-skipped turn and reflects adjacent melee attacks during the very next Animal phase.',
    background: [
      'Because Protect states it reflects attacks on the next Action, players often assume skipping the Animal phase wastes it.',
      'In `step_cast`, `state.protect_wand = wand_idx` is set before checking Instant. When Instant returns early before `run_animal_phase`, `state.protect_wand` stays armed until the next turn where `run_animal_phase` actually runs.',
    ],
    underTheHood: `// Inside step_cast:
if has_protect:
  state.protect_wand = wand_idx
if has_instant and any_animal_can_act():
  return true   // protect_wand stays armed
// Next non-Instant turn calls run_animal_phase() and reflects`,
    howToUseIt:
      'With Instant and Protect on the same Wand, cast to arm Protect for free, then walk adjacent to one or more Foes on your bonus turn so their melee hits reflect.',
    traceIds: ['c11_protect_plus_instant'],
  },
  {
    id: 'myth-10',
    slug: 'golden-only-triggers-on-instant-kills',
    topic: 'Beams & Effects',
    title: 'Golden drops Treasure only on immediate Wand kills',
    hook: 'Floor Thorns and Toxic store their originating Wand index, triggering and revealing Golden turns later.',
    commonBelief:
      'Golden (Effect 39) spawns a Treasure only when an Animal dies during the Wand cast itself, not from delayed Thorns or Toxic kills.',
    actualRule:
      'Thorns tiles and Toxic status store the originating Wand index. When an Animal dies on a later turn from Thorns or Toxic created by a Golden Wand, Golden drops a Treasure and reveals itself.',
    background: [
      'Each Thorns tile stores `thorns_wand` (0 to 5), and each poisoned Animal stores `poison_wand` (0 to 5 for Wands, or 6 plus slot for Artifacts).',
      'When Thorns or Toxic delivers a killing blow, the engine checks whether the originating Wand has Golden (#39). If the tile has no Item and the Zone is below 10 extra Treasures, it spawns a Treasure and reveals Golden.',
    ],
    underTheHood: `// On Animal death from Thorns or Toxic:
wi = tile.thorns_wand (or actor.poison_wand)
has_golden = (wi in 0..6) and wands[wi].has_effect(Golden)
if killed and has_golden and treasure_spawned:
  wands[wi].reveal(Golden)`,
    howToUseIt:
      'Use Thorns or Toxic Wands that carry Golden to farm passive Treasures from delayed kills while repositioning.',
    traceIds: ['c10a_golden_thorns_delayed_kill', 'c10b_golden_toxic_delayed_kill'],
  },
  {
    id: 'myth-11',
    slug: 'east-three-wall-niche-is-best-scout',
    topic: 'Scouting & Strategy',
    title: 'East 3-wall niches are the best empty-lane scout',
    hook: 'Exact information-gain math shows a 1-tile East 3-wall niche loses over 1.2 bits versus an East L-corner.',
    commonBelief:
      'When scouting an unknown Wand on an empty lane, fire East into a 3-wall niche to test Strong Right Arm (17) and Hidden Treasure (37) together.',
    actualRule:
      'A 1-tile East 3-wall niche yields only 9.31–9.51 bits, losing over 1.2 bits to an East L-corner (10.61–10.78 bits) or firing through Center (2, 2) (10.82–11.17 bits).',
    background: [
      'A 1-tile 3-wall U-dead-end disables three common Effects: Reflection (11.65% per Wand) cannot bend because neither perpendicular edge is open, Build (12.73%) cannot disconnect the tile, and Thorns (10.29%) has no open interior tiles.',
      'You give up 34.7% of trigger probability mass to test Hidden Treasure (9.76%), while exposing yourself to point-blank Explosion. Firing down a safe lane at a non-adjacent Animal beats every empty-lane scout in both information (13.49–14.40 bits) and Health saved.',
    ],
    underTheHood: `// Expected Information Gain (500 generated Zones):
Safe-range Animal shot : 13.49 - 14.40 bits (best overall)
Center (2,2) empty lane: 10.82 - 11.17 bits (Earthquake + open)
East L-corner empty    : 10.61 - 10.78 bits (SRA+Refl+Build+Th)
East 3-wall niche empty:  9.31 -  9.51 bits (blocks 3 Effects)`,
    howToUseIt:
      'Probe a 3-wall East niche only from 2 or more tiles back so Build and Thorns remain active. Otherwise scout at safe-range Animals, through Center (2, 2), into an East L-corner at 5 Health, or South when wounded.',
    traceIds: ['beam_o45_refl_U', 'beam_o45_refl_outer_loop'],
  },
  {
    id: 'myth-12',
    slug: 'looping-around-pillar-flips-melee-parity',
    topic: 'Combat & AI',
    title: 'Walking around a pillar flips melee parity',
    hook: 'Every 5×5 Zone is bipartite, so pure walking moves never change relative checkerboard parity.',
    commonBelief:
      'When a Lizard or Frog stands an even number of steps away, kiting it around a Wall or pillar changes who strikes first.',
    actualRule:
      'Every 5×5 Zone is strictly bipartite. Every pure Move flips both the Wizard’s tile color and the Animal’s tile color together, so walking never changes relative parity. You must stall 1 turn instead.',
    background: [
      'Color each tile by (x + y) mod 2. Every orthogonal step moves from even to odd or odd to even regardless of Walls.',
      'When both you and a chasing Animal take one step, both colors flip together, leaving relative parity unchanged after any number of steps. Across 1,258 simulated even-parity Lizard and Frog duels, pure walking loses 1 extra Health 100% of the time.',
    ],
    underTheHood: `parity = (Wizard.x + Wizard.y) XOR (Foe.x + Foe.y) mod 2
Pure Move: both step 1 tile -> parity stays unchanged
Flip parity (0 -> 1): stall 1 turn (non-Instant Wand, Artifact,
  bump another Animal, or stall Foe via Toxic/EatCorpses/Instant)`,
    howToUseIt:
      'Check tile colors before engaging a Lizard or Frog. On matching colors (even distance), spend 1 stalling turn (such as casting a dud Charge from distance 2) to claim the first hit and save 1 Health.',
    traceIds: ['ai_o44_open_d2_0', 'ai_o44_wall_detour_0', 'tb_o43_melee_lizard_h1'],
  },
  {
    id: 'myth-13',
    slug: 'trash-rod-expensive-recycle-is-infinite',
    topic: 'Artifacts',
    title: 'Trash Rod Expensive Recycle creates an infinite loop',
    hook: 'Upgrade 77 still discards Trash Rod; it spends 1 Gem to restore a second random discarded Artifact into slot 2.',
    commonBelief:
      'Trash Rod Upgrade 77 (Reciclar Caro) spends 1 Gem to keep Trash Rod active so you can keep recycling Artifacts as long as you hold Gems.',
    actualRule:
      'Upgrade 77 still consumes Trash Rod. It places your chosen discarded Artifact into the front slot, and if you have at least 1 Gem and another discarded Artifact exists, it spends 1 Gem to place a second random discarded Artifact right behind it.',
    background: [
      'Because Permutation Sphere (+31) and Escape Cloak (+60) have Expensive Cover upgrades that spend 1 Gem to stay active, players often assume Trash Rod +77 preserves Trash Rod.',
      'Live traces confirm that Trash Rod always discards itself, puts the selected Artifact at `active[0]`, and spends 1 Gem to insert a second random discarded Artifact at `active[1]`.',
    ],
    underTheHood: `// Trash Rod + Upgrade 77 (Reciclar Caro):
active[0] = chosen_discarded_slot
if gems > 0 and other_discarded_slots exist:
  gems -= 1
  insert random other_discarded_slot at active[1]`,
    howToUseIt:
      'Spend only your two strongest Artifacts (such as Mushrooms +53/+55 and Long Hand +12) before activating Trash Rod +77. With only two Artifacts in the discard pool, the random second recycle deterministically returns both.',
    traceIds: ['d_art9_upg77_recycle_gem2', 'd_art9_upg77_recycle_gem0'],
  },
  {
    id: 'myth-14',
    slug: 'all-wand-effects-spare-friends',
    topic: 'Combat & AI',
    title: 'Your Wand Effects never hit allied actors',
    hook: 'Only four Wand Effects restrict targeting to Foes; almost all other combat Effects hit Friends and Scarecrow too.',
    commonBelief:
      'Charmed Friends and Scarecrow are immune to your own offensive Wand Effects.',
    actualRule:
      'Only four Effects target Foes exclusively: Password (4), The Mirror’s off-beam victim (28), Additional (29), and Expensive Kill (48). Attack, Fire, Debris, Explosion, Finish Off, Goliath, Odd and Even, Exact Target, Blood, Sleep, Toxic, and The Earthquake all hit Friends and Scarecrow.',
    background: [
      'Official Portuguese tooltips distinguish *animais* (all non-Wizard actors) from *inimigos* (hostile Foes only).',
      'Live differential traces confirm this split across all 50 Effects. The Mirror (#28) is asymmetric: hitting a Friend on the Beam triggers The Mirror, and its off-beam victim is chosen only from living hostile Foes of that species.',
    ],
    underTheHood: `// Foe-only (actor.is_foe()):
{ 4 Password, 28 Mirror (off-beam), 29 Additional,
  48 ExpensiveKill }

// All non-Wizard actors (hits Friends and Scarecrow):
{ 0 Attack, 1 Fire, 2 Debris, 3 Explosion, 10 FinishOff,
  11 Goliath, 12 OddEven, 13 Exact, 14 Blood, 22 Sleep,
  26 Toxic, 49 Earthquake }`,
    howToUseIt:
      'Check Friendly and Scarecrow positions before firing Attack, Explosion, Sleep, or The Earthquake. Use Password, Additional, and Expensive Kill when you need friendly-fire-free kills.',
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
    id: 'myth-15',
    slug: 'scarecrow-explosion-only-hits-orthogonal-foes',
    topic: 'Artifacts',
    title: 'Scarecrow Explosion hits only orthogonal Foes',
    hook: 'Explosion (45) hits all 8 neighbors including diagonals and Wizard, Treasure (46) fires only on placement, and Retaliation (47) fires only on live Wand hits.',
    commonBelief:
      'Scarecrow Upgrade 45 hits only orthogonal Foes, Upgrade 46 spawns Treasure on Scarecrow kills or death, and Upgrade 47 triggers on melee or passively.',
    actualRule:
      'Explosion (45) deals 1 damage to all 8 surrounding tiles including diagonals, Friends, and the Wizard on Scarecrow death. Treasure (46) spawns 1 Treasure strictly on placement. Retaliation (47) deals 1 damage to the caster only when a hostile Streak Wand hits a live Scarecrow.',
    background: [
      'Live traces resolve all three non-attack Scarecrow upgrades cleanly.',
      'Upgrade 45 mirrors Wand Explosion (#3) across the entire 3×3 Moore neighborhood including the Wizard. Upgrade 46 runs once when Scarecrow is placed and never on kills or death. Upgrade 47 requires a living Scarecrow on the board to be hit by a hostile Streak Wand beam.',
    ],
    underTheHood: `Upg 45 (Explosion): on death -> 1 dmg to |dx|<=1, |dy|<=1
  (includes Wizard, Friends, and diagonals)
Upg 46 (Treasure): on placement only -> spawn_extra_treasure
Upg 47 (Retaliation): hostile Streak Wand hits live Scarecrow
  -> 1 dmg to caster`,
    howToUseIt:
      'Do not stand diagonally adjacent to a dying Scarecrow +45. Place Scarecrow +46 on an empty tile below the 10-Treasure cap, and place Scarecrow +47 inside hostile Streak Wand lanes.',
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
  {
    id: 'myth-16',
    slug: 'long-hand-drunkenness-heals-animals',
    topic: 'Artifacts',
    title: 'Long Hand Drunkenness heals Animals on the board',
    hook: 'Long Hand Upgrade 9 heals only the Wizard to 5 Health and heals 0 Animals.',
    commonBelief:
      'Long Hand Upgrade 9 (Embriaguez, "Poção cura todos") restores Health to Animals on the board as well as the Wizard.',
    actualRule:
      'Upgrade 9 sets Wizard Health to 5, cures Wizard Toxic, and heals 0 Animals and 0 Scarecrows.',
    background: [
      'Because "todos" literally translates as "all" or "everyone," players often expect Upgrade 9 to heal Foes across the room.',
      'In this tooltip, "cura todos" means healing all of the Wizard’s Health. Oracle traces confirm it calls `heal_wizard(5)` and leaves every Animal unchanged.',
    ],
    underTheHood: `// Inside apply_long_hand_item (artifact.rs):
if owned.has_upgrade(9) and item.kind == Potion:
  state.heal_wizard(WIZARD_MAX_HEALTH) // Wizard -> 5 Health; 0 Animals`,
    howToUseIt:
      'Draft Long Hand Upgrade 9 in Streak runs and save it for a Potion at 1 or 2 Health for a full recovery.',
    traceIds: ['d_art1_upg9_potion_all'],
  },
  {
    id: 'myth-17',
    slug: 'shrimp-cocktail-kills-at-full-health',
    topic: 'Beams & Effects',
    title: 'Shrimp Cocktail kills Shrimps at full Health',
    hook: 'At 5 Health, Shrimp Cocktail skips every Shrimp on the Beam, deals 0 damage, and stays hidden.',
    commonBelief:
      'Shrimp Cocktail (Effect 5) kills Shrimps on the Beam even at 5 Health and reveals the slot.',
    actualRule:
      'At 5 Health, Shrimp Cocktail exits immediately, skipping every Shrimp on the Beam, dealing 0 damage, and staying unrevealed.',
    background: [
      'Inside `apply_shrimp_cocktail`, the loop checks Wizard Health at the top of each tile step and breaks immediately if Health is 5.',
      'Casting an unknown Wand through a Shrimp at 5 Health gives 0 negative evidence against Shrimp Cocktail. It fires only at 4 Health or less, killing one Shrimp per missing Health point.',
    ],
    underTheHood: `for pos in beam.tiles:
  if Wizard.health >= 5:
    break                       // exits immediately at 5 Health
  if Animal at pos is Shrimp:
    kill(Shrimp); heal_wizard(1); revealed = true`,
    howToUseIt:
      'Do not expect Shrimp Cocktail to kill Shrimps at 5 Health. During Zone 1 scouting at full Health, a dud shot through a Shrimp can still hide Shrimp Cocktail.',
    traceIds: ['c6_shrimp_cocktail_hp5', 'c6_shrimp_cocktail_hp4'],
  },
  {
    id: 'myth-18',
    slug: 'left-root-always-roots-on-west-wall',
    topic: 'Beams & Effects',
    title: 'Left Root always triggers on the West border',
    hook: 'On your final remaining active Wand Charge, Left Root refuses to root you and stays hidden.',
    commonBelief:
      'Casting a Left Root (Effect 19) Wand into the West outer border always roots you, even with 0 Charges left.',
    actualRule:
      'Left Root checks whether at least one of your five active Wands still has a Charge after spending the current Charge. On your last active Charge, Left Root does not root you and stays hidden.',
    background: [
      'Because Root blocks movement until you cast a Wand, rooting at 0 remaining active Charges would soft-lock the run if no Artifact could help.',
      'In `step.rs`, Left Root requires `wands[0..5].any(charges > 0)` after the cast spends its Charge. On the final active Charge, it skips rooting and leaves the slot dark.',
    ],
    underTheHood: `if beam.hit_outer(West)
   and any(w.charges > 0 for w in wands[0..5]):
  Wizard.rooted_wand = wand_idx
  return true
return false   // no root and no reveal on last active Charge`,
    howToUseIt:
      'When a useful combat Wand also carries Left Root, fire it West as your last Charge of the Zone to avoid Root completely.',
    traceIds: ['eff_o55_19_last_charge'],
  },
  {
    id: 'myth-19',
    slug: 'strong-right-arm-only-boosts-damage',
    topic: 'Combat & AI',
    title: 'Strong Right Arm still lets awake Ghosts flee',
    hook: 'An armed Strong Right Arm bypasses Ghost fleeing to kill open-field Ghosts and persists across Zone Exits.',
    commonBelief:
      'Strong Right Arm (Effect 17) boosts melee damage only against non-fleeing Animals, so awake Ghosts still flee, and Zone Exits clear the buff.',
    actualRule:
      'An armed Strong Right Arm bypasses Ghost fleeing completely, killing an awake Ghost in open space on contact. It also persists across Zone Exits within the same Game until spent in melee.',
    background: [
      'Normally, bumping an awake Ghost pushes it to an open neighbor without damaging it.',
      'In `step_move`, the engine checks `strong_right_arm_wand >= 0` before calling `try_ghost_flee`. When armed, the Ghost does not flee and dies immediately. In `exit_zone`, `strong_right_arm_wand` carries across Zones 1 through 5 until spent or a new Game starts.',
    ],
    underTheHood: `if target is awake Ghost:
  if strong_right_arm_wand >= 0:
    shuffle(ai_dirs)
    ghost_fled = false   // skips flee -> immediate lethal hit
  else:
    ghost_fled = try_ghost_flee(target, wizard.position)`,
    howToUseIt:
      'Arm Strong Right Arm (or an Artifact Strong Arm upgrade) before leaving a cleared Zone to carry a 1-hit kill into the next Zone for a Rooster or Ghost.',
    traceIds: ['c5a_sra_melee_noncorner_ghost', 'c5b_sra_zone_exit_persist', 'd_art1_upg14_strongarm_melee'],
  },
  {
    id: 'myth-20',
    slug: 'wizard-toxic-matches-animal-toxic',
    topic: 'Streak Upgrades',
    title: 'Wizard Toxic ticks every 5 turns like Animal Toxic',
    hook: 'Wizard Toxic ticks every 10 Actions, persists across Zone Exits, and is cured by any Wizard heal even at 5 Health.',
    commonBelief:
      'Hostile Wand with Toxic (#2) damages the Wizard every 5 turns, clears on Zone Exit, and requires a Potion to remove.',
    actualRule:
      'Wizard Toxic ticks every 10 player Actions, persists across Zone Exits and Secret Doors, and is cured by any Wizard heal (Potion, Earth Heal, Shrimp Cocktail, Artifact heals, Mushrooms +54, or a Foe’s Wand with Heal), even at 5 Health.',
    background: [
      'Because Animal Toxic (Effect 26) deals 1 damage every 5 turns, players expect the same 5-turn period and Zone-Exit cleanup on the Wizard.',
      'Live v1.10 traces show Wizard Toxic ticks every 10 Actions (Moves and Casts) and survives Zone transitions. However, `heal_wizard()` unconditionally clears `poisoned = false` and resets `toxic_counter = 0`, so any heal cures it even at 5 Health.',
    ],
    underTheHood: `function tick_wizard_toxic():
  if Wizard.toxic_counter >= 9:
    Wizard.toxic_counter = 0; Wizard.health -= 1   // every 10 Actions
  else:
    Wizard.toxic_counter += 1

function heal_wizard(amount):
  Wizard.health = min(Wizard.health + amount, 5)
  Wizard.poisoned = false; Wizard.toxic_counter = 0`,
    howToUseIt:
      'When poisoned at 5 Health, use any Potion, South Earth Heal, Artifact Heal upgrade, or Foe Wand with Heal beam to remove Toxic immediately.',
    traceIds: [
      'a2b_wizard_toxic_zone_exit',
      'a2c_wizard_toxic_period_15moves',
      'a2d_wizard_toxic_potion',
      'a2e_wizard_toxic_earth_heal',
    ],
  },
  {
    id: 'myth-21',
    slug: 'adjacent-animal-wakes-sleeping-wizard',
    topic: 'Streak Upgrades',
    title: 'An adjacent Foe wakes a sleeping Wizard',
    hook: 'Sleeping Animals wake from adjacency, whereas a sleeping Wizard wakes early only after losing Health.',
    commonBelief:
      'When hostile Wand with Sleep (#4) puts the Wizard to sleep, a Foe stepping adjacent wakes the Wizard before attacking.',
    actualRule:
      'Wizard Sleep auto-runs up to 5 Animal phases and 5 timer ticks, waking early only when Wizard Health decreases. A Foe stepping adjacent does not wake the Wizard.',
    background: [
      'Because sleeping Animals wake when an awake non-Ghost opponent stands open-adjacent, players expect Wizard Sleep to behave the same way.',
      'In live traces, a Rooster walked adjacent to the sleeping Wizard without waking it. Only on the next automatic turn, when the Rooster dealt 1 damage, did `resolve_wizard_sleep` detect `health < health_before` and end Sleep.',
    ],
    underTheHood: `for _ in 0..5:
  health_before = Wizard.health
  run_animal_phase()
  tick_action_counter()
  if Wizard.health < health_before:
    break   // no adjacency wake check`,
    howToUseIt:
      'Avoid Wand with Sleep (#4) lanes whenever multiple Foes are within five steps, because nearby Foes can surround you before the first hit wakes you.',
    traceIds: ['a3a_wand4_sleep_walled_full', 'a3b_wand4_sleep_wake_on_hit', 'a3c_wand4_sleep_after_wake_move'],
  },
  {
    id: 'myth-22',
    slug: 'polymorph-never-rolls-key',
    topic: 'Locks & Economy',
    title: 'Polymorph turns floor Items only into Treasures',
    hook: 'Polymorph rolls uniformly across all five floor Item IDs excluding the current one, giving a 25% chance to create a Key.',
    commonBelief:
      'Because Keys are not in the Treasure decks, Polymorph (Effect 23) cycles floor Items only among Gem, Potion, Book, and Chest.',
    actualRule:
      'Polymorph rolls uniformly across all five Item IDs {Key, Gem, Potion, Book, Chest} excluding the current Item. Every non-Key floor Item has a 25% chance to become a Key.',
    background: [
      'Keys never drop from Roosters, Golden, or Hidden Treasure, so players often assume Polymorph gives a 1-in-3 chance of rolling a Chest.',
      'Oracle traces confirm `apply_polymorph` draws uniformly from 0 through 4 until the rolled Item differs from the current one. Chest odds are 25% rather than 33.3%, and Polymorph can generate extra Keys for the Secret Door.',
    ],
    underTheHood: `// Inside apply_polymorph (step.rs):
old = item.kind as usize   // 0=Key,1=Gem,2=Pot,3=Book,4=Chest
loop:
  k = rng.next_index(5)    // includes 0 (Key)
  if k != old:
    item.kind = Item(k); break`,
    howToUseIt:
      'Polymorphing a spare Book or Potion gives a 25% chance of a 5-point Chest and a 25% chance of a Key, which banks +1 Secret Door Key on an unlocked board.',
    traceIds: ['eff_o71_23_poly_gem_roll0', 'eff_o52_23_1item_gem', 'eff_o52_23_1item_key'],
  },
  {
    id: 'myth-23',
    slug: 'rooster-drops-ignore-treasure-cap',
    topic: 'Locks & Economy',
    title: 'Rooster drops ignore the 10-Treasure per-Zone cap',
    hook: 'Every extra Treasure source in a Zone shares one counter capped at 10, including Roosters and Duplicate.',
    commonBelief:
      'The 10-Treasure limit applies only to Effects like Lost Treasure or Hidden Treasure, while Roosters, Golden, and Duplicate always spawn Items.',
    actualRule:
      'Every extra Treasure generator shares one counter capped at 10 per Zone and reset on Zone Exit or Secret Door entry. At 10, Roosters drop nothing, Duplicate stops copying floor Items, and Golden neither spawns nor reveals.',
    background: [
      'Every Zone tracks `extra_treasures_spawned`, resetting to 0 upon leaving the Zone or entering a Secret Room.',
      'Rooster drops, Golden kills, Duplicate copies of floor Items, Lost Treasure, Hidden Treasure, The Pillar, and Artifact Treasure spawns all share this counter. Only Mushrooms Upgrade 53 (Treasure of Five) can overshoot 10 because it checks the cap once before spawning all five Treasures.',
    ],
    underTheHood: `// Shared across Rooster, Golden, Duplicate(Item),
// Lost/Hidden/Pillar, and Artifact Treasure spawns:
if extra_treasures_spawned < 10 and tile has no Item:
  spawn_item()
  extra_treasures_spawned += 1`,
    howToUseIt:
      'Reserve cap slots for Chest copies (+5 pts each) when holding Duplicate (24) and a Chest. If the Zone reaches 10/10, Time Warp remaining Roosters into the next Zone.',
    traceIds: [
      'c1_cap9_golden',
      'c1_cap10_golden',
      'c1_cap10_duplicate',
      'c1_cap10_rooster_drop',
      'c1_cap10_zone_exit_reset',
    ],
  },
  {
    id: 'myth-24',
    slug: 'savings-unlimited-charges',
    topic: 'Wands & Charges',
    title: 'Savings lets a Wand hold unlimited or 10 Charges',
    hook: 'In v1.10, Savings caps strictly at 6 Charges across Zone Exits, Energy, and Recharge Lantern.',
    commonBelief:
      'A Wand with Savings (Effect 34) can store up to 10 Charges or accumulate Charges without limit.',
    actualRule:
      'Savings caps strictly at 6 Charges (1 base Charge plus 5 extra) across Zone Exits, Energy (Effect 18), and Recharge Lantern.',
    background: [
      'The tooltip for Savings states only that the Wand can hold additional Charges, without naming a limit.',
      'Live v1.10 tests across Zone Exits, Energy, and Recharge Lantern Upgrade 16 (+2 Charges) confirm a strict ceiling of 6 Charges. At 6 Charges, further recharges add 0 Charges, and Recharge Lantern +16 clamps 5 Charges to 6.',
    ],
    underTheHood: `const MAX_SAVINGS_CHARGES = 6
function recharge_wand(wand):
  if wand.charges == 0:
    wand.charges = 1
  else if wand.has_effect(Savings) and wand.charges < 6:
    wand.charges += 1
    wand.reveal(Savings)`,
    howToUseIt:
      'Spend at least 1 Charge from a 6-Charge Savings Wand before exiting a Zone or casting Energy North so you do not waste a recharge.',
    traceIds: [
      'b1_eff34_savings_cap_zone_exit',
      'b2_eff34_cap_energy_chg5',
      'b2_eff34_cap_energy_chg6',
      'd_art2_upg16_savings_on_sav4',
    ],
  },
  {
    id: 'myth-25',
    slug: 'short-beam-always-reveals-on-hit',
    topic: 'Beams & Effects',
    title: 'Short Beam reveals whenever the Beam hits an Animal',
    hook: 'In v1.10, Short Beam stays hidden if the Animal sits on the tile where the Beam would have stopped anyway.',
    commonBelief:
      'Casting a Short Beam (Effect 43) Wand through any Animal reveals Short Beam immediately, even against a wall.',
    actualRule:
      'In v1.10, Short Beam reveals only when it genuinely shortens the Beam, meaning the Beam would otherwise have entered at least one more unvisited (tile, direction) state past that Animal.',
    background: [
      'In v1.10, every Beam modifier reveals only when it visibly alters the traced path.',
      'If no Animal stands on the Beam, if the first Animal stands against a stopping Wall or border, or if Streak Trait #13 (Beams stop here) halts the Beam first, Short Beam does not trigger and stays hidden.',
    ],
    underTheHood: `// Inside beam::trace:
if mods.short_beam and tile has Animal
   and next_step enters a new unvisited (tile, dir) state:
  beam.used_short = true
  break`,
    howToUseIt:
      'To test an unknown Wand for Short Beam, fire at an Animal with at least one open tile behind it. Shooting a wall-backed Animal never tests Short Beam.',
    traceIds: ['beam_o45_short_stop', 'beam_o45_short_no_animal', 'beam_o48_short_exact_last'],
  },
  {
    id: 'myth-26',
    slug: 'five-gems-at-max-artifacts-gives-two-gems',
    topic: 'Artifacts',
    title: 'At 5 maxed Artifacts, 5 Gems give Two Gems or nothing',
    hook: 'At Stage 3 (all 5 Artifacts maxed), the third card of the Treasure Choice modal becomes a 5-point Chest.',
    commonBelief:
      'After all 5 owned Artifacts reach 4 upgrades (20 total), 5 Gems either stop opening a modal or offer Two Potions, Two Books, or Two Gems.',
    actualRule:
      '5-Gem progression has three stages: Stage 1 (<5 Artifacts) offers 2 Artifacts; Stage 2 (5 Artifacts, unmaxed) upgrades one Artifact; Stage 3 (all 5 maxed) opens Treasure Choice with The Chest (+5 Score) as the third card instead of Two Gems.',
    background: [
      'Players who see the 0-Artifact Secret Room modal (Two Potions, Two Books, Two Gems) often assume Stage 3 reuses the same three cards.',
      'Inside the Treasure Choice modal, the game checks whether you own 5 Artifacts. With 5 maxed Artifacts, option 2 switches from Two Gems to The Chest (+5 Score), giving each Stage-3 Gem a 2.00-point floor (1 on pickup plus 1 amortized).',
    ],
    underTheHood: `// Inside Escolha tesouro ([25, -1, -1, 0]) choice 2:
if owned_artifacts >= 5:
  score += 5              // O Cofre (+5 pts)
else:
  gems += 2; score += 2   // Duas Gemas (0-Artifact Secret Room)`,
    howToUseIt:
      'Keep collecting Gems in Stage 3: every Gem is worth at least 2 points, and spending 1 stored Gem on an Expensive Effect or upgrade has a 1-point opportunity cost.',
    traceIds: ['c3a_5gem_2owned_insert_active', 'c3b_5gem_5owned_unmaxed_upgrade', 'c3c_5gem_5maxed_opt2'],
  },
];

export const WEIRD_SITUATIONS: readonly WeirdSituationEntry[] = [
  {
    id: 'weird-01',
    slug: 'pass-0-friendly-fire-and-toxic-cancel',
    category: 'Combat & AI',
    title: 'Pass-0 Animal Wand resolution order',
    hook: 'Before movement starts in Streak play, pre-Pass-0 Toxic cancels casting, hostile beams hit allies, and Hostile Pass 0 runs twice.',
    setup: [
      'Row 2 holds the Wizard, a 1-Health hostile Shrimp, and an undrained hostile Lizard with Wand with Attack behind the Shrimp.',
      'Elsewhere stand an undrained Foe with Wand with Teleport and a poisoned hostile Wand with Attack caster starting this turn at Toxic counter 4. You end your turn.',
    ],
    expected:
      'Hostile Animal Wands should spare fellow Foes, each faction should run one Pass-0 sweep, and the poisoned Foe should cast before its 5th-turn Toxic tick.',
    actual:
      'Before any Animal moves, three rules execute: pre-Pass-0 Toxic rolls 4 to 0 and cancels the poisoned Foe’s Pass-0 Wand; the Lizard’s Wand with Attack kills its own Shrimp ally on the way to hitting you; and Hostile Pass 0 runs 2 full passes (vs. 1 for Friendlies), allowing Wand with Teleport on Pass 1 to move you into a second Foe’s Wand with Attack on Pass 2.',
    whyItHappens: [
      'In `step_animals` (`ai.rs`), the pre-Pass-0 Toxic loop runs before Pass 0 for every already-poisoned, non-entering, non-skipped Animal. Counters 0–3 increment by 1, while 4 → 0 sets `toxic_triggered_mask`, which skips both Pass 0 and movement. Actors freshly poisoned mid-turn start at 0.',
      'Next, Pass 0 runs 2 passes for Hostiles (`friendly = false`) and 1 pass for Friendlies (`friendly = true`) before either faction moves. Pass 1 Teleport or kills can open a new line of sight for Pass 2.',
      'Wand with Attack, Wand with Toxic, and Wand with Sleep hit every non-entering actor along the beam regardless of faction, causing hostile friendly fire.',
    ],
    pseudocode: `// 1. Pre-Pass-0 Toxic tick (before Pass 0):
if poisoned and !entering and !skipped:
  if tc >= 4:
    tc = 0
    toxic_triggered_mask |= (1 << id)  // skips Pass-0 & move
  else:
    tc += 1

// 2. Pass 0 Streak Wands (before movement):
for friendly_phase in [false, true]:
  passes = 1 if friendly_phase else 2  // Hostiles 2, Friends 1
  for _ in 0..passes:
    for id in order where awake, !wand_drained,
        !skipped, !toxic_triggered:
      fire_animal_wand(...)   // hits every actor on beam`,
    takeaway:
      'Place fragile Foes between yourself and hostile casters to trigger friendly fire. Track Toxic turn 5 to cancel a Foe’s Wand cast, and account for 2-pass Teleport-into-Attack chains.',
    traceIds: ['live_P0_1_P0_6', 'live_TOX_1b', 'live_TOX_1d', 'live_G0T10', 'live_FP0_1_FP0_4'],
  },
  {
    id: 'weird-02',
    slug: 'escape-cloak-blind-spot-new-shrimp-and-toxic',
    category: 'Artifacts',
    title: 'Escape Cloak skips inactive adjacent Foes',
    hook: 'Freshly spawned New Shrimps and turn-5 Toxic Foes are skipped by Escape Cloak’s adjacent-Foe count.',
    setup: [
      'The Wizard is at 3 Health with Escape Cloak (Artifact 7) in the front active slot and one awake Lizard open-adjacent.',
      'Your cast spawns a hostile New Shrimp (#15) on a second open-adjacent tile, or a second adjacent Lizard enters the turn poisoned at Toxic counter 4.',
    ],
    expected:
      'Two Foes stand open-adjacent to the Wizard, so Escape Cloak should trigger, reflect the melee attack, and prevent damage.',
    actual:
      'Escape Cloak does not trigger, and the awake Lizard deals 1 melee damage. In addition, if a hostile Wand with Discard Artifact fires in Pass 0, it discards Escape Cloak before the cloak check runs.',
    whyItHappens: [
      'In `step_animals` (`ai.rs`), passive Escape Cloak is checked at the start of the Foe movement pass, after Foe Pass 0 and after the pre-Pass-0 Toxic tick.',
      'Inside `escape_cloak_check`, entering reinforcements, sleeping Foes, and any Foe in `skip_turn | toxic_triggered_mask` are ignored. A newly spawned New Shrimp sits in `skip_mask`, and a 4 → 0 Toxic Foe sits in `toxic_triggered_mask`, so neither counts toward the 2-Foe threshold (or Amulet’s 1-Foe threshold at 1 Health).',
    ],
    pseudocode: `// Checked after Foe Pass 0 and Pre-Pass-0 Toxic tick:
skip_for_cloak = skip_turn | toxic_triggered_mask
for actor in open_adjacent_to(Wizard):
  if actor.entering or !actor.is_foe() or actor.asleep
     or (actor in skip_for_cloak):
    continue   // ignores fresh NewShrimp and tc==4 Toxic Foes
  adj_foes += 1
trigger = (adj_foes >= 2)
          or (has_amulet_56 and Wizard.health == 1 and adj_foes >= 1)`,
    takeaway:
      'Do not count a freshly spawned New Shrimp, sleeping Foe, or turn-5 Toxic Foe toward Escape Cloak, and stay out of Wand with Discard Artifact lanes when relying on it.',
    traceIds: ['stk_07', 'stk_02', 'live_g1_Turn9', 'live_TOX_1b'],
  },
  {
    id: 'weird-03',
    slug: 'explosion-clears-thorns-and-reveals-empty',
    category: 'Beams & Effects',
    title: 'Explosion reveals on empty Thorns with 0 Animals hit',
    hook: 'Casting an unknown Explosion Wand near floor Thorns removes every Thorns tile in the 3×3 square and reveals Explosion.',
    setup: [
      'Floor Thorns (Effect 33) sit in the middle of the Zone from an earlier turn.',
      'Standing 3 tiles away, you cast an unknown Wand along an empty lane whose end tile is diagonally adjacent to one Thorns tile, with 0 Animals in the 3×3 square.',
    ],
    expected:
      'Because 0 Animals and no Wizard occupy the 3×3 area around the end tile, Explosion (Effect 3) should not trigger or reveal.',
    actual:
      'Explosion clears every Thorns tile in the 3×3 Chebyshev-1 square around the end tile and reveals Explosion on the Wand with 0 Actors damaged.',
    whyItHappens: [
      'In `apply_explosion` (`step.rs`), the 3×3 loop visits every in-bounds tile within 1 Chebyshev step in reverse column-major order (dx then dy from +1 down to -1).',
      'Whenever `tile.has_thorns()` is true, it clears `thorns_wand = -1` and sets `hit = true`, which triggers and reveals Explosion even with 0 Animals hit. Explosion also runs in Phase 2c before Earth Heal’s deferred death check, so Earth Heal on the same Wand can save a lethal self-Explosion on the South wall.',
    ],
    pseudocode: `// Inside apply_explosion (step.rs, Phase 2c):
for dx in [+1, 0, -1]:
  for dy in [+1, 0, -1]:
    p = (end.x + dx, end.y + dy)
    if tiles[p].has_thorns():
      tiles[p].thorns_wand = -1; hit = true   // reveals Explosion
    if non_wizard_at(p):
      hit_animal(p, 1); hit = true`,
    takeaway:
      'Use Explosion to clear blocking Thorns on an exit route, and fire unknown Wands near existing Thorns from safe range to test for Explosion without risking Animals.',
    traceIds: ['live_g002_t007', 'live_g001_202801_t038', 'adv_eff_edge_explosion_then_earthheal'],
  },
  {
    id: 'weird-04',
    slug: 'wand-teleport-invisible-shadow',
    category: 'Combat & AI',
    title: 'Wand with Teleport keeps failed scan rays excluded',
    hook: 'Empty directions scanned before firing stay excluded from landing pools, while floor Items can still land directly under the caster.',
    setup: [
      'A hostile Frog carrying Streak Upgrade #7 (Wand with Teleport) stands in the middle of the Zone with clear lanes in several directions. The Wizard and a Chest sit on its East lane.',
      'In Pass 0, the Frog shuffles its direction order and scans empty North and West rays before finding the Wizard East and casting Wand with Teleport.',
    ],
    expected:
      'Only the fired East beam, the Frog’s tile, and its orthogonal neighbors should be excluded as landing spots for both the Wizard and the Chest.',
    actual:
      'Every tile along the failed North and West scan rays stays banned in the exclusion mask for both Actors and Items. Meanwhile, floor Items exclude only scanned tiles and existing Items, not the caster’s tile or neighbors, so the Chest can land directly beneath the Frog.',
    whyItHappens: [
      'In `select_animal_wand_beam` (`ai.rs`), each direction in `state.ai_dirs` is traced and OR-ed into one `scanned_mask` without clearing it on misses.',
      'When `fire_animal_wand` resolves `WandTeleport`, each Actor uses 1 RNG draw outside `scanned_mask | caster_adj | all_actors`, and each Item uses 1 RNG draw outside `scanned_mask | all_items`. Omitting `origin` and `caster_adj` lets Items land on or beside the caster.',
    ],
    pseudocode: `// select_animal_wand_beam keeps failed scan rays:
for dir in ai_dirs:
  tiles = trace_animal_beam(origin, dir)
  scanned_mask |= mask(tiles)         // not cleared on miss
  if valid(tiles):
    return (tiles, scanned_mask)

// fire_animal_wand(WandTeleport):
//   Actors exclude: scanned_mask | caster_adj | all_actors
//   Items  exclude: scanned_mask | all_items (caster allowed)`,
    takeaway:
      'Hostile Wand with Teleport will not drop the Wizard directly adjacent to the caster (though Pass 2 of Hostile Pass 0 can still target your landing tile), and teleported Items can land directly beneath the caster.',
    traceIds: ['a4a_wand7_teleport_clean', 'live_g1_Turn3', 'live_T1_T6', 'task-7125', 'task-7152'],
  },
  {
    id: 'weird-05',
    slug: 'mushrooms-treasure-of-five-overshoots-cap',
    category: 'Artifacts',
    title: 'Mushrooms Treasure of Five overshoots the 10-Treasure cap',
    hook: 'Every other Treasure source stops at 10 per Zone, whereas Mushrooms +53 can jump a Zone from 9 to 14.',
    setup: [
      'The current Zone already has 9 extra Treasures generated from Roosters, Golden kills, or Hidden Treasure, leaving 1 slot under the 10-Treasure cap.',
      'Five Animals stand in a connected cluster, and Mushrooms (Artifact 6) with Upgrade 53 (Treasure of Five) sits at the front of your tray. You activate it on the cluster.',
    ],
    expected:
      'Mushrooms should spawn either 1 Treasure to reach 10 or stop spawning as soon as the counter reaches 10.',
    actual:
      'Mushrooms spawns all 5 Treasures together, raising the Zone counter from 9 to 14. If the counter was already 10 beforehand, it spawns 0.',
    whyItHappens: [
      'Standard Treasure spawners call `spawn_extra_treasure` one Item at a time, checking `extra_treasures_spawned < 10` before each drop.',
      'Mushrooms Upgrade 53 checks `extra_treasures_spawned < 10` once before spawning the whole 5-item batch on shuffled tiles of the hit cluster. It is the sole mechanic in v1.10 that can exceed 10 (reaching 12 from 7, or 14 from 9).',
    ],
    pseudocode: `if hit_len >= 5:
  shuffle(hit_tiles)               // consumes draws even at >= 10
  if extra_treasures_spawned < 10: // checked once for all 5
    pop 5 Treasures from extra_deck and place all 5
    extra_treasures_spawned += 5   // 9 -> 14`,
    takeaway:
      'Do not fire Mushrooms +53 at 10/10. Farm a Zone to 9/10 with other generators first, then trigger Mushrooms +53 to reach 14 extra Treasures in one Zone.',
    traceIds: ['d_art6_upg53_five_cap7', 'd_art6_upg53_five_cap10', 'd_art6_upg53_five_exact5'],
  },
  {
    id: 'weird-06',
    slug: 'mushrooms-heal-plus-treasure-of-one-combo',
    category: 'Artifacts',
    title: 'Mushrooms Heal bridges allies without breaking +55',
    hook: 'With Upgrades 54 and 55, one adjacent Animal heals both Wizard and Scarecrow and still drops two Treasures.',
    setup: [
      'The Wizard is at 3 Health (or poisoned) adjacent to a single Shrimp, and a wounded friendly Scarecrow also borders that Shrimp.',
      'Mushrooms (Artifact 6) with Upgrade 54 (Heal) and Upgrade 55 (Treasure of One) is active in front. You target the Shrimp.',
    ],
    expected:
      'Chaining through the Wizard and Scarecrow makes the connected group size 3, so Treasure of One should fail to trigger.',
    actual:
      'Mushrooms kills the Shrimp, chains onto both the Wizard and Scarecrow to heal each by 1 Health (and cure Wizard Toxic), and still triggers Treasure of One to spawn 2 Treasures.',
    whyItHappens: [
      'Without Upgrade 54, Mushrooms excludes both Wizard and Scarecrow, so Scarecrow cannot bridge two Foes.',
      'With Upgrade 54, both Wizard and Scarecrow become traversable bridges (counting toward Upgrade 49 Expensive Connect’s 2-neighbor rule) and heal +1 Health. Neither increments `hit_len`; only true Animal species do (including Friendly Animals). Because `hit_len` stays 1, Upgrade 55 spawns its 2 Treasures before damage resolves.',
    ],
    pseudocode: `// Inside Artifact::Mushrooms flood-fill:
if tile has Animal:
  hit_len += 1
else if has_upgrade(54) and tile has Wizard or Scarecrow:
  mark for +1 heal   // bridge only; not added to hit_len

if reached_wizard: heal_wizard(1)
for each reached Scarecrow: scarecrow.health = min(scarecrow.health + 1, 5)
if has_upgrade(55) and hit_len == 1:
  spawn_n_treasures_near(pos, 2)`,
    takeaway:
      'Pair Upgrades 54 and 55 on Mushrooms: targeting one adjacent Animal grants a free heal/cleanse (and Scarecrow heal) plus 2 Treasures. Without +54, do not expect Scarecrow to bridge Mushrooms.',
    traceIds: [
      'd_art6_upg54_55_wiz_count',
      'd_art6_upg54_55_friendly_solo',
      'd_art6_core_scarecrow_bridge',
      'art_12',
      'art_13',
      'art_15',
      'art6_mushrooms_upg_55_two_treasures',
    ],
  },
  {
    id: 'weird-07',
    slug: 'long-hand-rooster-on-item-double-loot',
    category: 'Artifacts',
    title: 'Long Hand Rooster Death collects double loot on one tile',
    hook: 'Long Hand +8 lifts the existing floor Item first so the dying Rooster’s Treasure spawns and both are collected.',
    setup: [
      'A 4-Health Rooster stands directly on top of a floor Gem or Chest. Normally, killing a Rooster on an Item deletes its drop because the tile is occupied.',
      'Long Hand (Artifact 1) with Upgrade 8 (Rooster Death) is in front, and you target the Rooster’s tile.',
    ],
    expected:
      'Either you collect only the Item underneath, or the Rooster’s drop is lost because the tile already holds an Item.',
    actual:
      'Long Hand kills the Rooster, drops the Rooster’s Treasure onto the cleared tile, and collects both the original Item and the new drop in one turn.',
    whyItHappens: [
      'In `Artifact::LongHand`, any existing floor Item is lifted into a local variable before `damage_animal` kills the Rooster.',
      'Because the tile is empty when the Rooster dies, its Treasure spawns cleanly on that tile, and Long Hand applies all Item upgrades (Riches, Extra Gem, Deep Study, Drunkenness) to both Items.',
    ],
    pseudocode: `existing_item = remove_item_at(pos)   // clears tile first
kill(Rooster at pos)                  // drops onto empty tile
dropped_item = remove_item_at(pos)
apply_long_hand_item(existing_item)
apply_long_hand_item(dropped_item)`,
    takeaway:
      'With Long Hand +8 (especially plus Riches +12), let a Rooster step onto a Chest or Gem so one use kills the Rooster and collects both Items with full upgrade bonuses.',
    traceIds: ['d_art1_upg8_rooster_on_gem', 'd_art1_upg8_rooster_empty'],
  },
  {
    id: 'weird-08',
    slug: 'instant-stays-hidden-unless-animal-can-act',
    category: 'Beams & Effects',
    title: 'Instant stays hidden if only Scarecrow or sleepers remain',
    hook: 'Instant checks whether any non-Scarecrow Animal can actually act, ignoring Scarecrow, skipped spawns, and immobile sleepers.',
    setup: [
      'You kill the last mobile Foe in the Zone using an Instant (Effect 44) Wand.',
      'Only a friendly Scarecrow, a freshly spawned New Shrimp from that cast, a locked-in Animal with 0 open edges, or a sleeping Foe with no adjacent waker remains on the board.',
    ],
    expected:
      'Because another non-Wizard actor stands on the board, Instant should reveal and prevent the 24-Action timer from ticking.',
    actual:
      'Instant does not trigger and does not reveal. The turn ends normally and the 24-Action timer ticks down by 1.',
    whyItHappens: [
      'At the end of `step_cast`, the engine checks `animal_can_act(idx)` across all surviving actors. Scarecrow and any actor in `skip_mask` (such as a newly spawned New Shrimp or GhostOnDeath spawn) return false.',
      'A remaining Animal counts only if it is entering from a doorway, poisoned with Toxic, a pre-existing sleeping Foe open-adjacent to the Wizard or Scarecrow (not put to sleep on this cast), or an awake Animal with an Open edge, Phase Walls, or an injured Eat Corpses blood tile.',
    ],
    pseudocode: `// End of step_cast (step.rs):
function animal_can_act(idx):
  if idx in skip_mask or actor is not Animal:
    return false   // excludes Scarecrow and fresh spawns
  if entering or poisoned:
    return true
  if asleep:
    return is_foe and !just_slept
           and open_adj_to(Wizard or Scarecrow)
  return has_PhaseWalls
         or (has_EatCorpses and on_blood and injured)
         or has_any_open_edge()`,
    takeaway:
      'Do not scout for Instant in a room with only a Scarecrow, fresh New Shrimp, or immobile sleeper. Cast Instant while at least one mobile Animal can still act if you want to freeze the timer.',
    traceIds: ['eff_o48_44_instant', 'eff_o49_44_instant_frog', 'live_g004_202784_t005'],
  },
  {
    id: 'weird-09',
    slug: 'personal-wand-never-recharges-between-zones',
    category: 'Zones & Carryover',
    title: 'Personal Wand skips Zone recharge, revived by Savings',
    hook: 'Personal Wand does not recharge on Zone Exits, yet taking Savings (68–71) on a discarded Personal Wand restores it to the front slot.',
    setup: [
      'You own Personal Wand (Artifact 8) with 2 base Charges. You spend 1 Charge in Zone 1 and exit to Zone 2, where it stays at 1 Charge. You spend its final Charge in Zone 2, discarding it.',
      'In Zone 3, a 5-Gem or Secret Room modal offers Savings (68–71) on Personal Wand, and you pick it.',
    ],
    expected:
      'Personal Wand should recharge on Zone Exits like a normal Wand, and once discarded, upgrading it should not restore it until the next Game.',
    actual:
      'Personal Wand never recharges on Zone Exits or Secret Door entries. However, selecting Savings (68–71) on a discarded Personal Wand immediately adds +1 Charge and prepends Personal Wand to the front active slot with 0 RNG draws. Identify (64–67) reveals 1 slot immediately only if Personal Wand is currently in the front slot.',
    whyItHappens: [
      'Both `exit_zone` (`step.rs`) and `enter_secret_door` (`artifact.rs`) recharge `&mut state.wands[..5]` only, never `state.wands[5]`. Personal Wand holds a Game-wide Charge pool (2 plus the count of Savings upgrades 68–71, up to 6 Charges).',
      'In `apply_personal_wand_upgrade`, choosing Savings (68–71) increments `wands[5].charges` by 1 and, if Personal Wand is not in `active`, shifts the active tray right and inserts it at `active[0]`. No other Artifact recharges on upgrade while discarded.',
    ],
    pseudocode: `// On Zone Exit / Secret Door:
for w in &mut wands[..5]:
  recharge_wand(w)   // wands[5] is never touched

// On choosing PersonalWand Savings (68..=71):
wands[5].charges += 1
if PersonalWand not in active:
  prepend PersonalWand to active[0]   // 0 RNG draws`,
    takeaway:
      'Budget Personal Wand Charges across all five Zones. If you empty it right before a 5-Gem modal or Secret Door, picking Savings (68–71) immediately returns it to the front of your tray.',
    traceIds: ['d_art8_zone_exit_chg1', 'd_art8_zone_exit_chg0', 'd_art8_upg68_71_trashrod_restore', 'live_E1_E4_personal_wand_upgrade'],
  },
  {
    id: 'weird-10',
    slug: 'eat-corpses-skips-adjacent-lethal-melee',
    category: 'Combat & AI',
    title: 'Injured Eat Corpses Foe skips lethal melee to eat blood',
    hook: 'Healing on a bloodstained tile runs before adjacent melee checks in the Animal AI checklist.',
    setup: [
      'The Wizard is at 1 Health, open-adjacent to a wounded 2/3-Health Frog carrying Streak Trait #12 (Eat Corpses).',
      'A bloodstain sits directly under the Frog from an earlier kill, and you end your turn.',
    ],
    expected:
      'Standing adjacent to a 1-Health Wizard, the Frog should take the lethal melee attack.',
    actual:
      'The Frog eats the bloodstain on its tile to heal from 2 to 3 Health and ends its turn without attacking.',
    whyItHappens: [
      'In `try_single_actor` (`ai.rs`), the Eat Corpses check sits at Step 2b, strictly before Step 3 (adjacent melee) and before shuffling `ai_dirs`.',
      'Whenever an injured Trait #12 Animal starts its turn on blood, it clears the blood, gains 1 Health, and ends its turn without checking adjacency.',
    ],
    pseudocode: `// try_single_actor order:
// 2b. EatCorpses (before Step 3 melee):
if has_trait(12) and tile.blood > 0 and health < max_health:
  tile.blood = 0
  health += 1
  return Done
// 3. Adjacent melee check (not reached)`,
    takeaway:
      'Against an injured Eat Corpses Lizard, Frog, or Rooster, killing an adjacent weak Animal can splash blood beneath it and buy a free turn without taking melee damage.',
    traceIds: ['a1e_eat_corpses_vs_adjacent_melee', 'a1a_eat_corpses_live_kill_same_turn'],
  },
  {
    id: 'weird-11',
    slug: 'foe-wand-heal-cures-wizard-toxic',
    category: 'Combat & AI',
    title: 'Hostile Wand with Heal cures Wizard Toxic',
    hook: 'Stepping between a hostile healer and a wounded Foe heals you by 1 Health and clears Wizard Toxic.',
    setup: [
      'The Wizard has Wizard Toxic and is missing 1 Health. Down the same row sit a wounded Lizard and an undrained Shrimp carrying Streak Upgrade #1 (Wand with Heal).',
      'You step onto the tile between the Shrimp and the wounded Lizard.',
    ],
    expected:
      'A hostile Animal’s Wand with Heal should heal only fellow Foes and skip the Wizard.',
    actual:
      'The Shrimp casts its healing beam down the row to heal the Lizard, and the beam also heals the Wizard by 1 Health and cures Wizard Toxic.',
    whyItHappens: [
      'When choosing a direction, `WandHeal` checks only whether a lane holds an injured same-faction ally (`friendly == caster.friendly && health < max_health`).',
      'When firing, `fire_animal_wand` loops over every non-entering actor on the beam and heals each by 1 Health. On the Wizard, it calls `state.heal_wizard(1)`, which also cures Toxic even at 5 Health.',
    ],
    pseudocode: `// WandHeal firing loop (ai.rs):
for pos in beam_tiles:
  if actor at pos is Wizard:
    heal_wizard(1)   // +1 Health and cures Wizard Toxic
  else if actor at pos:
    actor.health = min(actor.health + 1, actor.max_health)`,
    takeaway:
      'If a weak species carries Wand with Heal during a Streak, leaving one wounded Foe in a safe lane lets you intercept the beam for free healing and Toxic cleansing.',
    traceIds: ['a5a_wand1_heal_ally', 'a5c_wand1_heal_no_wiz_los', 'a2e_wizard_toxic_earth_heal'],
  },
  {
    id: 'weird-12',
    slug: 'ghost-vs-ghost-and-acted-mask-flee-law',
    category: 'Combat & AI',
    title: 'Ghosts that already acted cannot flee melee',
    hook: 'A Ghost that moved, woke up, cast a Pass-0 Wand, or fled earlier on the same turn cannot flee again.',
    setup: [
      'Setup A: a charmed Friendly Ghost attacks an awake hostile Ghost in open space. Setup B: a hostile Ghost walks adjacent to a Friendly Frog during the Foe phase, and the Friendly Frog attacks back during the Friend phase.',
      'In both setups, the hostile Ghost has three open escape tiles.',
    ],
    expected:
      'Just like Wizard melee against an open-field Ghost, the hostile Ghost should flee onto an empty neighbor.',
    actual:
      'In both setups, the hostile Ghost dies immediately without fleeing. Ghost-on-Ghost melee always skips fleeing, and because the hostile Ghost already acted during the Foe phase, the Friendly Frog kills it outright during the Friend phase.',
    whyItHappens: [
      'In `try_single_actor` (`ai.rs`), Ghost-on-Ghost melee always kills directly without calling `try_ghost_flee`.',
      'Against a non-Ghost attacker, a Ghost flees only when awake and not yet acted this turn. Moving, attacking, waking up, casting a Pass-0 Wand, Toxic-skipping, or fleeing all set `acted_mask` (only yielding to an awake non-Ghost Friend leaves it unset). Because Foes act before Friends, any Foe Ghost that moved or woke during the Foe phase cannot flee in the Friend phase.',
    ],
    pseudocode: `// Unified Ghost Flee Law (ai.rs):
if target is awake Ghost:
  if attacker is Ghost or (target in acted_mask):
    kill target Ghost directly
  else if try_ghost_flee(target):
    acted_mask |= target; fled_mask |= target
    step_attacker_in()
  else:
    kill cornered Ghost`,
    takeaway:
      'Use Mask (Effect 6) and Frog Statue (Artifact 4) against Ghosts in Zone 3 and the Secret Room: a Friendly Ghost kills Ghosts on contact, and a Friendly Frog kills any hostile Ghost that steps up to it.',
    traceIds: ['c14a_hostile_ghost_vs_friendly_ghost', 'c14e_friendly_ghost_vs_sleeping_hostile_ghost', 'live_T33', 'live_S8'],
  },
  {
    id: 'weird-13',
    slug: 'reflection-double-fire-l-corner',
    category: 'Beams & Effects',
    title: 'Reflection bends double-hit L-corners with Fire or Debris',
    hook: 'An Animal tucked inside a 90-degree Reflection bend takes 2 damage from one Fire or Debris slot.',
    setup: [
      'You cast a Wand with Reflection (Effect 42) and Fire (Effect 1) East along Row 0. At corner (4, 0), the Beam bends 90 degrees South down Column 4.',
      'A 2-Health Lizard sits at (3, 1), perpendicular-adjacent to both Eastward tile (3, 0) and Southward tile (4, 1).',
    ],
    expected:
      'Fire deals 1 damage to Animals adjacent to the Beam, leaving the Lizard at 1 Health.',
    actual:
      'The Lizard takes 2 damage and dies immediately. Debris deals the same 2-damage double hit across two inner Walls at an L-corner, and Fire can also hit an Animal standing on the perpendicular second leg of the Beam.',
    whyItHappens: [
      'In `apply_fire_or_debris_tile`, Fire hits along the two perpendicular open edges (`step_direction.perpendicular()`) from every beam tile empty of living Animals and fresh `killed_mask` corpses, without deduplicating targets or excluding other legs of the Beam.',
      'Because (3, 1) lies perpendicular-South of (3, 0) and perpendicular-West of (4, 1), it gets hit once from each empty leg for 2 total damage.',
    ],
    pseudocode: `for (pos, step_dir) in zip(beam.tiles, beam.dirs):
  // (3,0) moving East  -> perp South hits (3,1) for 1 dmg
  // (4,1) moving South -> perp West  hits (3,1) for 1 dmg`,
    takeaway:
      'With Reflection plus Fire or Debris, lure 2-Health Lizards or wounded Frogs into inside L-corners to deal 2 damage in one cast.',
    traceIds: ['c13a_reflection_fire_corner', 'c13b_reflection_debris_corner', 'live_g001_202781_t036'],
  },
  {
    id: 'weird-14',
    slug: 'reflection-rotates-duplicate-axis',
    category: 'Beams & Effects',
    title: 'Reflection rotates the perpendicular axis of Duplicate',
    hook: 'Duplicate uses each tile’s local Beam direction, not the direction you originally cast.',
    setup: [
      'You cast a Wand with Reflection (Effect 42) and Duplicate (Effect 24) East. The Beam bounces at a corner and travels South down Column 4 across a Chest at (4, 2), with empty space to its West at (3, 2).',
      'Had Duplicate used your original East cast direction, perpendicular offsets would be North and South along Column 4.',
    ],
    expected:
      'Duplicate should copy targets perpendicular to the original East cast direction (North or South).',
    actual:
      'Because the Beam enters (4, 2) traveling South, Duplicate copies the Chest horizontally onto (3, 2), perpendicular to the local Southward leg.',
    whyItHappens: [
      'During `beam::trace`, the engine records each tile’s local entry direction in `beam.dirs[]`.',
      '`apply_duplicate` reads that per-tile `step_dir` (checking clockwise and counterclockwise perpendicular neighbors), rotating the copy axis after every 90-degree Reflection turn.',
    ],
    pseudocode: `for (pos, step_dir) in zip(beam.tiles, beam.dirs):
  // East/West leg   -> copies North/South
  // North/South leg -> copies East/West`,
    takeaway:
      'When lining up a Chest or Rooster for Duplicate with Reflection, leave an open tile perpendicular to the specific leg of the Beam that crosses the target.',
    traceIds: ['c13d_reflection_duplicate_axis'],
  },
  {
    id: 'weird-15',
    slug: 'thorns-and-toxic-delayed-golden-reveal',
    category: 'Beams & Effects',
    title: 'Delayed Thorns or Toxic kill reveals Golden turns later',
    hook: 'A Wand cast turns earlier can spawn a Treasure and flip Golden face-up on a routine walking turn.',
    setup: [
      'Three turns ago, an unknown Wand revealed Thorns (Effect 33) or Toxic (Effect 26) while leaving its remaining slots hidden.',
      'You take a normal walking step. During the Animal phase, a 1-Health Shrimp steps onto those Thorns, or a 1-Health Frog reaches its 5th Toxic turn, and dies.',
    ],
    expected:
      'The Animal dies and leaves blood with no Wand interaction because you did not cast a Wand on this turn.',
    actual:
      'A Treasure spawns on the dead Animal’s tile and the hidden Golden (Effect 39) slot on the earlier Wand reveals in your tray.',
    whyItHappens: [
      'Floor Thorns store `thorns_wand` (0 to 5) and poisoned Animals store `poison_wand` (0 to 5). When either hazard kills an Animal, `damage_animal_from_wand_source` checks if that Wand owns Golden.',
      'If Golden spawns a Treasure (empty tile and below the 10-Treasure cap), it reveals Golden retroactively on the originating Wand.',
    ],
    pseudocode: `// On delayed Thorns or Toxic kill:
has_golden = wands[source_wand].has_effect(Golden)
if killed and has_golden and item_spawned:
  wands[source_wand].reveal(Golden)`,
    takeaway:
      'Thorns and Toxic Wands paired with Golden generate passive Treasures from delayed kills even without direct burst damage.',
    traceIds: ['c10a_golden_thorns_delayed_kill', 'c10b_golden_toxic_delayed_kill'],
  },
  {
    id: 'weird-16',
    slug: 'zone-5-victory-time-warp-carryover',
    category: 'Zones & Carryover',
    title: 'Warped entities carry across Zone 5 Victory',
    hook: 'Finishing Zone 5 preserves warped Items, warped Friends, Follow Next Zone Foes, and Scarecrow +44 into Game k+1 Zone 1.',
    setup: [
      'In Zone 5 before stepping through the East Exit Door at row 2, you cast Time Warp (Effect 27) on a 5-point Chest while an upgraded Scarecrow (+44) stands alive on the board.',
      'You step through the Exit Door to win the Game and begin the next Streak Game.',
    ],
    expected:
      'Starting a new Game should reset the board so Zone 1 contains only the standard starting wave, Key, and locked Treasure.',
    actual:
      'Game k+1 Zone 1 opens on the opposite side (West border, row 2) with your Time-Warped Chest and living Scarecrow waiting on the floor. Any living hostile Trait #19 Animal also follows into Zone 1. Winning Game 50 resets Streak, Streak Score, Gems, and Keys to 0.',
    whyItHappens: [
      'In `.monkeystate`, `warped_actors` (Section 2) and `warped_items` (Section 3) live outside the single-Game block so they survive Victory.',
      'When `start_next_streak_game` initializes Game k+1, it sets Zone 1’s Entrance opposite Zone 5’s Exit and places all warped Actors and Items using `nearest_free_tile` around their saved coordinates.',
    ],
    pseudocode: `// On Zone 5 Exit -> Victory:
save exit(side, pos), warped_actors, warped_items
if streak + 1 >= 50:
  reset streak, streak_score, gems, keys = 0
// On Game k+1 Zone 1 start:
entrance = Door(prev_exit.side.opposite(), prev_exit.position)
materialize warped_actors and warped_items via nearest_free_tile`,
    takeaway:
      'Use Zone 5 Time Warp to carry spare Chests, Gems, or Friends into Game k+1 Zone 1 (with fresh Duplicate Wands and Long Hand Riches), and always kill hostile Trait #19 Foes before exiting Zone 5.',
    traceIds: ['c4_zone5_exit_victory', 'animal_trait19_follow_next_zone', 'd_art5_upg44_timewarp_zone', 'live_streak50_artifacts_g1'],
  },
  {
    id: 'weird-17',
    slug: 'haruspex-forget-plus-archive-double-reveal',
    category: 'Artifacts',
    title: 'Haruspex Archive reveals both replaced Effects',
    hook: 'Haruspex +2 re-rolls only already-revealed slots, and with +3 reveals hidden copies of both the old and new Effect.',
    setup: [
      'Haruspex (Artifact 0) with Upgrade 2 (Forget) and Upgrade 3 (The Archive) is active in front.',
      'Wand 1 Slot 1 is already revealed as Left Root (Effect 19). You click tile (0, 0), and it re-rolls into Attack (Effect 0).',
    ],
    expected:
      'Upgrade 3 should reveal hidden copies of only the new Effect (Attack), or Upgrade 2 should also re-roll unrevealed slots.',
    actual:
      'Upgrade 2 re-rolls only already-revealed slots; clicking an unrevealed slot simply reveals it without re-rolling. When re-rolling a revealed slot with +2 and +3 together, The Archive reveals every hidden copy of both Left Root and Attack across Wands 1–5 (never Personal Wand).',
    whyItHappens: [
      'In `Artifact::Haruspex`, the engine saves `old_eff` before re-rolling an already-revealed slot into `new_eff` (kept revealed).',
      'Upgrade 3 then loops over `wands[0..5]` calling both `w.reveal(old_eff)` and `w.reveal(new_eff)`.',
    ],
    pseudocode: `old_eff = wands[x].slots[y].effect
if was_revealed:
  wands[x].slots[y] = { effect: sample_slot(...), revealed: true }
else:
  wands[x].slots[y].revealed = true
new_eff = wands[x].slots[y].effect
if has_upgrade(3):
  for w in wands[0..5]:
    w.reveal(old_eff); w.reveal(new_eff)`,
    takeaway:
      'Target an unrevealed slot safely with Haruspex +2 without scrambling it. With +2 and +3 combined, re-rolling a common revealed Effect such as Left Root or Attack scans your whole tray for two Effects at once.',
    traceIds: [
      'd_art0_upg2_forget',
      'd_art0_upg2_forget_already_rev',
      'd_art0_upg3_archive',
      'd_art0_upg2_3_already_rev',
    ],
  },
  {
    id: 'weird-18',
    slug: 'stop-beams-creates-mid-corridor-exact-target',
    category: 'Beams & Effects',
    title: 'Stop Beams enables mid-corridor Exact Target kills',
    hook: 'Trait #13 ends the Beam directly on the Animal’s tile in open space, enabling Exact Target and centering Explosion.',
    setup: [
      'A 4-Health Rooster carrying Streak Trait #13 (Beams stop here) stands in the middle of an open row with two empty tiles behind it.',
      'You cast a Wand carrying Exact Target (Effect 13) directly at the Rooster.',
    ],
    expected:
      'With no Wall behind the Rooster, Exact Target should fail to trigger, or Short Beam should reveal if present.',
    actual:
      'Trait #13 halts the Beam on the Rooster’s tile without revealing Short Beam. Because the Rooster occupies the final beam tile, Exact Target kills the 4-Health Rooster immediately in open space.',
    whyItHappens: [
      'In `beam::trace`, `stop_mask` breaks out of the beam loop immediately after appending the Trait #13 Animal’s tile to `beam.tiles`.',
      'That tile becomes `beam.end_tile()`, allowing Exact Target (#13) and Explosion (#3) to center on the Animal anywhere in open space while leaving `used_short` false.',
    ],
    pseudocode: `// Inside beam::trace:
append cur to beam.tiles
if cur in stop_mask:
  break   // cur is beam.end_tile() -> ExactTarget & Explosion hit`,
    takeaway:
      'Use Exact Target and Explosion freely against Trait #13 Foes in open corridors; they act as their own backstop wall.',
    traceIds: ['animal_traits_10_13_15', 'eff_o46_13_exact'],
  },
  {
    id: 'weird-19',
    slug: 'reinforcement-frog-detours-to-exit',
    category: 'Zones & Carryover',
    title: 'Blocking Entrance redirects the 2nd Frog to Exit',
    hook: 'When an entering Reinforcement Frog is already queued at Entrance, the next Frog spawns in the Exit doorway.',
    setup: [
      'You place a Scarecrow or stand on the Zone’s Entrance tile so nothing can step onto it.',
      'At Action 24, the first Reinforcement Frog queues at the Entrance doorway and waits. At Action 44, the second timer hits 0.',
    ],
    expected:
      'Either both Frogs wait behind the blocked Entrance tile, or the second Frog fails to spawn.',
    actual:
      'Because an entering Frog is already waiting at Entrance, the second Reinforcement Frog spawns in the Exit doorway instead.',
    whyItHappens: [
      'In `tick_action_counter` (`step.rs`), the engine checks whether any `entering` actor is already queued at `state.entrance.tile()`.',
      'If `entrance_queued` is true, it sets `spawn_pos = state.exit.tile()`, preventing a single blocked doorway from stalling reinforcements indefinitely.',
    ],
    pseudocode: `entrance_queued = any(a.entering and a.position == entrance.tile
                      for a in actors)
spawn_pos = exit.tile if entrance_queued else entrance.tile
push_actor(entering Frog at spawn_pos)`,
    takeaway:
      'Blocking the Entrance delays the first Reinforcement Frog for 20 Actions, but leave the Zone before Action 44 so the second Frog does not spawn at the Exit.',
    traceIds: ['d_art5_ai_reinforce_blocked_1', 'd_art5_ai_reinforce_blocked_2'],
  },
  {
    id: 'weird-20',
    slug: 'wand-with-collection-unlocks-your-zone',
    category: 'Locks & Economy',
    title: 'Hostile Wand with Collection unlocks your Zone',
    hook: 'If a Foe destroys the locked Treasure from across the Zone, auto-unlock opens every purple Lock and frees the floor Key.',
    setup: [
      'During a Streak, a species carries Upgrade #8 (Wand with Collection) and Trait #14 (Wand passes through walls). The locked Treasure is a low-value Book.',
      'On Turn 1, the Foe aligns with the locked Book through the purple Locks and fires Wand with Collection.',
    ],
    expected:
      'The Book disappears while the purple Locks remain closed, forcing you to spend the floor Key to open Zone shortcuts.',
    actual:
      'Destroying the locked Book triggers auto-unlock immediately, removing every purple Lock in the Zone and turning the floor Key into a stored Secret Door Key.',
    whyItHappens: [
      'In `fire_animal_wand` for `AnimalUpgrade::WandCollection`, the engine calls `crate::step::auto_unlock_if_treasure_gone` right after removing Items along the hostile beam.',
      'Seeing no Item left on `locked_treasure`, it opens every `WallKind::Lock` and clears `locked_treasure`.',
    ],
    takeaway:
      'When a hostile Wand with Collection destroys a low-value locked Treasure, collect the untouched floor Key to bank +1 Secret Door Key.',
    traceIds: ['a7a_wand8_collect_chest', 'a7b_wand8_collect_potion_key', 'a7c_wand8_collect_no_wiz_los'],
  },
  {
    id: 'weird-21',
    slug: 'zone-4-collapse-paradox',
    category: 'Locks & Economy',
    title: 'Zone 4 Collapse: dense maze becomes the shortest tour',
    hook: 'Unlocking Zone 4 deletes nearly four shortcut Locks at once, cutting its loot tour to the shortest in the game.',
    setup: [
      'On Turn 1 in Zone 4, the room holds dense Walls, nearly four purple Locks, and an average of 5.10 three-wall dead-end pockets.',
      'You pick up the Key or bypass the locked Treasure.',
    ],
    expected:
      'Zone 4 should remain a slow, dense maze comparable to Zone 2 or the Secret Room.',
    actual:
      'Removing all purple Locks opens long shortcuts across the room, cutting the optimal loot tour to 15.95 Actions (shortest of all rooms, vs. 18.40 in Zone 2 and 19.56 in Secret Room) while cutting 3-wall niches roughly in half.',
    whyItHappens: [
      'In `zone.rs`, Zone 4 builds a dense (3/8, 3/8) wall layout, then `apply_zone_shortcuts` converts roughly half of inner Walls separating 5+-step detours into purple Locks (guaranteeing at least 1 shortcut Lock).',
      'Unlocking opens all purple Locks simultaneously, dropping 3-wall Hidden Treasure niches from 5.10 to 2.61 while isolating neighboring wall stubs for The Pillar.',
    ],
    takeaway:
      'In Zone 4, cast Hidden Treasure (Effect 37) before unlocking the Zone, and cast The Pillar (Effect 38) after unlocking.',
    traceIds: ['levelgen_z3_seed_1', 'levelgen_z3_seed_100'],
  },
  {
    id: 'weird-22',
    slug: 'auto-unlock-without-ever-touching-key',
    category: 'Locks & Economy',
    title: 'Bypassing a locked Treasure auto-unlocks the Zone',
    hook: 'Reaching or removing the locked Treasure before touching the Key opens every Lock and lets the Key bank for Secret Doors.',
    setup: [
      'Zone 4 holds purple Locks guarding a corner Chest plus purple shortcut Locks across the middle, while the Key sits across the room.',
      'Instead of collecting the Key, you grab the Chest via Collection (35) or Long Hand (Artifact 1), or break an adjacent inner Wall with Demolition (31) to open a path to it.',
    ],
    expected:
      'You collect or reach the Chest while the purple Locks stay shut until you pick up the Key.',
    actual:
      'As soon as the locked Treasure is removed or reachable over open edges, every purple Lock in the Zone opens automatically. Picking up the floor Key afterward banks +1 stored Key.',
    whyItHappens: [
      'After every player Move, Wand slot, and Artifact use, the engine runs `auto_unlock_if_treasure_gone`.',
      'If no Item remains at `locked_treasure` or an open-edge BFS from the Wizard reaches `locked_treasure`, every `WallKind::Lock` opens and `locked_treasure` is cleared.',
    ],
    pseudocode: `function auto_unlock_if_treasure_gone():
  if locked_treasure is Some(tp):
    if item_at(tp).is_none()
       or bfs_open_distance(Wizard, tp) < INF:
      unlock_all_locks()
      locked_treasure = None   // floor Key now stores +1 Key`,
    takeaway:
      'Use Demolition (31), Penetration combos, Long Hand, or Permutation Sphere to open or collect the locked Treasure first so every floor Key banks toward a Secret Door.',
    traceIds: ['eff_o48_35_collection', 'art1_longhand_base', 'd_art1_upg12_13_14_chest_locked'],
  },
  {
    id: 'weird-23',
    slug: 'sleeping-wizard-watches-rooster-walk-up',
    category: 'Combat & AI',
    title: 'Sleeping Wizard stays asleep when a Rooster walks adjacent',
    hook: 'Unlike sleeping Animals, a sleeping Wizard wakes early only after taking damage, never from adjacency.',
    setup: [
      'A Foe with Upgrade #4 (Wand with Sleep) shoots the Wizard in an open Zone, putting the Wizard to sleep while a 4-Health Rooster stands 2 tiles away.',
      'Your turn ends and Wizard Sleep starts running automatic turns.',
    ],
    expected:
      'On Auto-Turn 1, the Rooster steps adjacent and wakes the Wizard immediately so you can act before getting hit.',
    actual:
      'On Auto-Turn 1, the Rooster steps adjacent while the Wizard remains asleep. On Auto-Turn 2, the Rooster hits the Wizard for 1 damage, and only then does the Wizard wake up.',
    whyItHappens: [
      'Sleeping Animals check adjacency in `try_single_actor` (Step 2), whereas `resolve_wizard_sleep` (`step.rs`) has no proximity check.',
      'It runs up to 5 loops of `run_animal_phase` and `tick_action_counter`, breaking early only if `Wizard.health < health_before` or the Wizard dies.',
    ],
    pseudocode: `for _ in 0..5:
  health_before = Wizard.health
  run_animal_phase()
  tick_action_counter()
  if Wizard.health < health_before:
    break   // wakes only after losing Health`,
    takeaway:
      'Do not enter a Wand with Sleep lane assuming an approaching Foe will wake you on adjacency; you will absorb at least one hit and lose timer ticks before acting.',
    traceIds: ['a3b_wand4_sleep_wake_on_hit', 'a3a_wand4_sleep_walled_full'],
  },
  {
    id: 'weird-24',
    slug: 'teleport-other-forbids-wizard-neighbors',
    category: 'Beams & Effects',
    title: 'Teleport Other forbids tiles adjacent to the Wizard',
    hook: 'Teleport Other excludes the Beam and all four orthogonal Wizard neighbors unless every safer tile is occupied.',
    setup: [
      'The Wizard is at 1 Health with a 4-Health Rooster and a 3-Health Frog approaching along one corridor.',
      'You hold a Wand with Teleport Other (Effect 21) and want to clear the lane without dropping a Foe adjacent to you.',
    ],
    expected:
      'A uniform random teleport across empty tiles would have a 15–20% chance of landing the Rooster adjacent to the Wizard.',
    actual:
      'Teleport Other never lands a teleported Animal or Item on the Beam or on any tile orthogonally adjacent to the Wizard unless every tile outside that buffer is occupied.',
    whyItHappens: [
      'In `teleport_other_pool` (`step.rs`), Tier 1 excludes the Beam, the Wizard’s tile, all four orthogonal Wizard neighbors, and occupied tiles. Only if Tier 1 is empty does Tier 2 drop the Beam exclusion, and only if Tier 2 is empty does Tier 3 allow Wizard neighbors.',
      'In normal play, Tier 1 is non-empty, pushing targets at least 2 steps away. Teleport Other moves floor Items before Animals in beam order, re-appending each moved entity to its list.',
    ],
    pseudocode: `// Tiered fallback (step.rs::teleport_other_pool):
// Tier 1: exclude beam | Wizard | ortho_adj(Wizard) | occupied
// Tier 2 (if empty): exclude Wizard | ortho_adj(Wizard) | occ
// Tier 3 (if empty): exclude Wizard | occupied
shuffle(pool)
target.position = pool[0]`,
    takeaway:
      'Use Teleport Other safely as a 1-Health escape tool: it avoids adjacent squares, extracts locked Treasures out of purple Locks, and pairs cleanly above Teleport.',
    traceIds: ['eff_o47_21_tp_other', 'adv_eff_tpother_board_full', 'adv_eff_tpother_then_tp'],
  },
];

export function getMyth(slug: string): MythEntry | undefined {
  return MYTHS.find((m) => m.slug === slug);
}

export function getWeirdSituation(slug: string): WeirdSituationEntry | undefined {
  return WEIRD_SITUATIONS.find((w) => w.slug === slug);
}
