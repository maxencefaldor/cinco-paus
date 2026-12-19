import type { AnimalEntry, StreakUpgradeEntry } from './types';

export const ANIMALS: readonly AnimalEntry[] = [
  {
    slug: 'wizard',
    animalId: null,
    spriteKey: 'wizard',
    namePt: 'O Bruxo',
    nameEn: 'The Wizard',
    role: 'Player',
    maxHealth: 5,
    textPt:
      'Tens cinco varinhas mágicas mas não sabes o que elas fazem. Tenta descobrir seus efeitos e atravessar todas as cinco zonas. Toma os tesouros também se podes!',
    textEn:
      'You have five magic wands, but you do not know what they do. Try to discover their effects and cross all five zones. Take the treasures too if you can!',
    summary:
      'The player actor on the 5×5 Zone board. Starts each Game with 5 Health, five unidentified Wands, and any Artifacts earned during the Streak.',
    explanation: [
      'The Wizard starts each new Game at 5 Health beside the Zone 1 Entrance Door. Each turn, the player performs one Action: move one orthogonal tile, melee an adjacent Animal, cast a charged Wand, or use the front Artifact.',
      'Wizard Health carries between Zones within a five-Zone Game and resets to 5 when a new Game begins. Armed Strong Right Arm and Toxic from a Streak Wand also persist across Zone Exits until consumed or cured.',
      'Every Move, melee strike, or non-Instant Wand cast runs the Animal phase and advances the Zone reinforcement timer. Managing Action count, melee parity, and Wand identification determines survival.',
    ],
    behaviorPseudocode: `on player Action:
  Move(dir):
    if rooted_wand >= 0:
      illegal (cast any Wand to clear Root)
    if stepping through Exit:
      leave Zone (Victory on Zone 5; checks 5-Gem modal on warped Gem)
    if stepping through SecretDoor and keys >= 5:
      spend 5 Keys and enter Secret Room
    if adjacent tile holds an Animal:
      if awake Ghost and StrongRightArm inactive:
        Ghost flees 1 tile; Wizard steps into its tile
      else:
        melee strike (lethal with StrongRightArm, else 1 dmg;
          GhostOnDeath replacement Ghost skips its spawn turn)
        wake sleeping target
    else:
      step onto tile and collect floor Item
      (Book reveal waits until actor order shuffles)
      apply floor Thorns if present
  Cast(wand, dir):
    clear Root; spend 1 Charge; run Phase 0 (Forget before Identify)
    trace Beam; run all 5 Effect slots; collect Item on Wizard tile
    if Instant and at least one non-Scarecrow Animal can act:
      skip Animal phase and reinforcement timer
  After player Action:
    auto-unlock Locks if locked Treasure is gone or reachable
    tick Wizard Toxic (every 10 Actions -> 1 dmg)
    run Animal phase -> tick reinforcement timer
    check 5-Gem Artifact modal
    if Wizard is asleep and no modal is open:
      run up to 5 Animal turns (wake early on Health loss)`,
    spawnProfile: {
      prose: [
        'In a new Game, the Wizard enters Zone 1 from the Entrance Door. On a new Streak, this is the top-left doorway. On continuing Streak Games, it is opposite the previous Zone 5 Exit Door.',
        'When the Wizard steps through an Exit Door or Secret Door, the Wizard arrives on the tile opposite that doorway. Every newly spawned Animal starts strictly more than two walking steps away from the Wizard.',
      ],
    },
    quirks: [
      'Strong Right Arm (from Effect 17 or any of the six Artifact Strong Arm upgrades) persists across Zone Exits within the same Game. It kills an awake, non-cornered Ghost in one melee strike instead of pushing it.',
      'Wizard Toxic from a Streak Wand deals 1 damage every 10 non-Instant player Actions instead of every 5 turns. It persists across Zone Exits and is cured by any Wizard heal, including Shrimp Cocktail and Earth Heal even at 5 Health.',
      'Wizard Sleep from a Streak Wand runs up to 5 automatic Animal turns, pausing immediately if a progression modal opens on that turn. The Wizard wakes early only upon losing Health; an adjacent Foe does not wake the Wizard until it deals damage.',
      'Walking onto a Book, Teleporting onto one, or receiving a Book under the Wizard’s feet via unified end-of-cast or end-of-artifact pickup defers its reveal until actor order shuffles at the start of the Animal phase (or immediately on Instant). Only Collection and Long Hand reveal a Book mid-action.',
      'Protect (Effect 45) remains active across an Instant (Effect 44) skipped turn, reflects melee attacks during the next Animal phase, and triggers Golden if that Protect Wand also carries Golden.',
    ],
    strategy: [
      'Track checkerboard parity against chasing Lizards and Frogs. At even graph distance, stalling one turn (for example, casting a harmless Wand Charge from two tiles away) grants first strike and saves 1 Health.',
      'With spare Health, melee adjacent Shrimps and Lizards instead of blind-firing unknown Wands at them. Blind-firing unknown Wands is safer on average against Frogs and Roosters.',
      'When Health is below 5, fire unknown Wands south toward the bottom wall to scout empty lanes. This tests Earth Heal while avoiding West-wall Left Root.',
    ],
    traceIds: [
      'tb_o43_03_open_step',
      'c5a_sra_melee_noncorner_ghost',
      'c5b_sra_zone_exit_persist',
      'a2c_wizard_toxic_period_15moves',
      'a3b_wand4_sleep_wake_on_hit',
    ],
  },
  {
    slug: 'scarecrow',
    animalId: null,
    spriteKey: 'scarecrow',
    namePt: 'O Espantalho',
    nameEn: 'The Scarecrow',
    role: 'Ally Construct',
    maxHealth: 5,
    textPt: 'Cria um Bruxo falso.',
    textEn: 'Creates a fake Wizard.',
    summary:
      'A stationary 5-Health friendly decoy placed on an empty tile by the Scarecrow Artifact. Hostile Animals prioritize attacking it, and Streak Wands treat it as a valid target.',
    explanation: [
      'Summoned by the Scarecrow Artifact (Artifact 5), the Scarecrow acts as a stationary fake Wizard with 5 Health. It never moves from its tile.',
      'Hostile Animals path toward the Scarecrow, wake from Sleep when adjacent to it, and attack it instead of the Wizard when adjacent to both.',
      'Upgrades add direct utility. Four species upgrades make it deal 1 damage each turn to adjacent Shrimps, Lizards, Frogs, or Roosters. Time Warp carries it into later Zones and the next Game, and Retaliation damages Streak Wand casters that hit it.',
      'Most offensive Wand Effects still damage a Scarecrow. When it dies with the Explosion upgrade, it deals 1 damage to all eight surrounding tiles, including diagonals, Friends, and the Wizard.',
    ],
    behaviorPseudocode: `on Friendly phase (after all Foes have acted):
  if poisoned:
    tick Toxic (every 5 turns -> 1 dmg & skip turn, even asleep)
  if asleep:
    if open-adjacent to awake non-Ghost Foe: wake up
    return Done
  if owning any of Upgrades 40..=43 (Attacks species):
    shuffle ai_dirs once
    for each owned upgrade in order (40 Shrimp -> 41 Lizard -> 42 Frog -> 43 Rooster):
      for each open adjacent Foe of that species:
        deal 1 deferred damage (does not wake sleeping target)
  never moves from its tile

on Scarecrow death:
  if owning Upgrade 45 (Explosion):
    deal 1 damage to every actor in the 3x3 area
    (includes Wizard, Friends, and diagonals)`,
    spawnProfile: {
      prose: [
        'The Scarecrow never spawns naturally in a Zone. It enters play only when the Wizard activates the Scarecrow Artifact on an unoccupied tile.',
        'With Upgrade 44 (Time Warp), any living Scarecrow travels with the Wizard through Zone Exits and across Zone 5 Victory into Game k+1 Zone 1, landing on the nearest free tile to its previous coordinates.',
      ],
    },
    quirks: [
      'Hostile Animals prioritize meleeing an adjacent Scarecrow over meleeing an adjacent Wizard. Hostile Streak Wands also treat a live Scarecrow as a valid target alongside the Wizard.',
      'Without Upgrade 54 (Heal), the Scarecrow is excluded from the Mushrooms Artifact (Artifact 6). With Heal (+54), Mushrooms can bridge through and heal the Scarecrow by 1 Health without counting it in the Animal hit count.',
      'Upgrade 45 (Explosion) damages the entire 3×3 neighborhood around the dying Scarecrow, including diagonal tiles, Friendly Animals, and the Wizard.',
      'Upgrade 46 (Treasure) spawns one extra Treasure on the Scarecrow tile strictly upon placement, never on kills or death.',
      'Upgrade 47 (Retaliation) deals 1 damage back to the caster strictly when a hostile Streak Wand Beam hits a live Scarecrow. It does nothing against melee attacks or while the Artifact sits unused.',
      'Because the Scarecrow counts as a fake Wizard, sleeping Foes wake when placed adjacent to it. Effects that hit all Animals (such as Attack, Explosion, Sleep, Toxic, and The Earthquake) also affect it.',
    ],
    strategy: [
      'Place the Scarecrow next to a high-damage melee Foe or inside a hostile Streak Wand lane so it absorbs Wand with Attack, Wand with Sleep, or Wand Discards Artifact.',
      'If you own Upgrade 45 (Explosion), move at least two tiles away (including diagonals) before the Scarecrow takes lethal damage.',
      'Combine Upgrade 44 (Time Warp) with species auto-attacks (40–43) to carry an active ally across Zones and into Zone 1 of the next Streak Game.',
    ],
    traceIds: [
      'art5_scarecrow_base',
      'd_art5_ai_melee_prio_s1',
      'd_art5_upg40_41_multi_attack',
      'd_art5_upg44_timewarp_zone',
      'd_art5_upg45_explosion',
      'd_art5_upg47_wand_hits_scarecrow',
      'd_art6_core_scarecrow_bridge',
    ],
  },
  {
    slug: 'shrimp',
    animalId: 0,
    spriteKey: '0',
    soundKey: '0',
    namePt: 'O Camarão',
    nameEn: 'The Shrimp',
    role: 'Animal Species',
    maxHealth: 1,
    textPt: 'Um crustáceo, delicioso para comer.',
    textEn: 'A crustacean, delicious to eat.',
    summary:
      'A 1-Health pursuer that dies to a single melee strike. It is tied with the Lizard as the most frequent natural spawn and becomes high-impact when upgraded in a Streak.',
    explanation: [
      'The Shrimp has 1 Health and uses standard shortest-path pursuit. A single melee bump kills it with 0 Health lost whenever the Wizard strikes first.',
      'Wounded Wizards can kill Shrimps to heal with Shrimp Cocktail (Effect 5), and Golden Wands harvest Shrimps for extra Treasures. Because Shrimps spawn from Zone 1 onward and make up nearly a third of natural spawns, any strong Shrimp Streak Upgrade affects the entire run.',
      'Shrimps are also the only species created mid-Zone by Wand Effects. New Shrimp (Effect 15) and the hostile Streak upgrade Wand with Shrimp both spawn 1-Health Shrimps at the end of a Beam.',
    ],
    behaviorPseudocode: `each Foe turn (when awake):
  if adjacent to Scarecrow or Wizard across an open edge:
    attack for 1 damage (2 on first hit with First Strike Double)
  else:
    run shortest-path BFS around Walls, Locks, and allies
    step 1 tile toward nearest target
    (defer if blocked by unacted allies)`,
    spawnProfile: {
      prose: [
        'Shrimps are tied with Lizards as the most frequent regular spawns across a five-Zone Game. Each Zone picks one of two fixed five-Animal waves with 50% probability, averaging 7.50 Shrimps per Game (more than triple the Rooster average).',
        'Shrimps never spawn naturally in the Secret Room. However, New Shrimp (Effect 15) and hostile Wand with Shrimp can still create them there.',
      ],
      byZone: [
        { zone: 'Zone 1', count: '2 or 3 (avg 2.5)' },
        { zone: 'Zone 2', count: '1 or 2 (avg 1.5)' },
        { zone: 'Zone 3', count: 'Always 1' },
        { zone: 'Zone 4', count: '0 or 2 (avg 1.0)' },
        { zone: 'Zone 5', count: '1 or 2 (avg 1.5)' },
        { zone: 'Secret Room', count: '0' },
      ],
    },
    quirks: [
      'Shrimp Cocktail (Effect 5) kills Shrimps and heals the Wizard when Wizard Health is below 5 or the Wizard is poisoned by Toxic (curing Toxic even at 5 Health). When clean at 5 Health it does nothing and stays unrevealed.',
      'Because Shrimps have 1 maximum Health, the Streak trait Eats Corpses to Heal (#12) never triggers on them. A living Shrimp cannot be injured.',
      'A newly created Shrimp from New Shrimp (Effect 15) or Wand with Shrimp (#3) skips its turn on the turn it spawns.',
      'Finish Off (Effect 10) cannot kill a Shrimp because it is always at full Health. Goliath (Effect 11) cannot kill it because a living Wizard always has at least 1 Health.',
    ],
    strategy: [
      'Melee an adjacent Shrimp instead of blind-firing an unknown Wand at it. Melee costs 0 Health and 0 Charges, whereas a blind cast risks a dud, Polymorph into a stronger species, or Duplicate.',
      'If you hold Shrimp Cocktail (Effect 5) or a Golden Wand, let a Shrimp walk into range before spending the Charge, especially when wounded.',
      'During a Streak, check the Shrimp upgrade slot after every five wins. First Strike Double, Wand with Attack, or Wand with Sleep on Shrimps appears in Zone 1 before Wands are identified.',
    ],
    traceIds: [
      'tb_o43_melee_shrimp_full_h1',
      'ai_o44_arch_shrimp_0',
      'c6_shrimp_cocktail_hp5',
      'c6_shrimp_cocktail_hp4',
      'a6a_wand3_shrimp_open',
    ],
  },
  {
    slug: 'ghost',
    animalId: 1,
    spriteKey: '1',
    soundKey: '1',
    namePt: 'A Fantasma',
    nameEn: 'The Ghost',
    role: 'Animal Species',
    maxHealth: 1,
    textPt: 'Uma alma maligna, foge quando ataca.',
    textEn: 'An evil soul; flees when attacked.',
    summary:
      'A 1-Health pursuer that flees one tile when bumped in melee. It dies to melee only when cornered, asleep, or struck with Strong Right Arm.',
    explanation: [
      'A Ghost has 1 Health and uses standard shortest-path pursuit. When the Wizard bumps an awake Ghost in melee, it flees onto an open adjacent tile (not the Wizard tile), the Wizard steps into its tile, and it skips its turn.',
      'To kill an awake Ghost with ordinary melee bumps, herd it into a dead end or pin it against Walls and other Animals so no flee tile exists. Once cornered, the next melee bump kills it for 0 Health lost.',
      'Several mechanics override Ghost fleeing. Sleep stops fleeing so one melee strike kills it anywhere, armed Strong Right Arm kills an awake Ghost in open space, and Mask (Effect 6) turns hostile Ghosts into Friends that kill other Ghosts without pushing them.',
    ],
    behaviorPseudocode: `when Wizard bumps an adjacent awake Ghost:
  if StrongRightArm is armed:
    consume StrongRightArm and kill Ghost (bypasses flee)
  else:
    shuffle ai_dirs and find open unoccupied tile != Wizard tile
    if found:
      Ghost moves there and skips its turn
      Wizard steps into Ghost's old tile
    else (cornered):
      kill Ghost in place

when Ghost attacks on its own turn:
  if target is Wizard or non-Ghost:
    deal 1 damage normally
  if Friendly Ghost attacks awake hostile Ghost (or vice versa):
    kill target Ghost directly without pushing`,
    spawnProfile: {
      prose: [
        'Ghosts are rare in Zones 1 and 2, increase in Zone 3, and are common in the Secret Room. A five-Zone Game averages 4.00 Ghosts, plus 2 or 3 more in the Secret Room.',
        'During a Streak, Ghosts can also appear in any Zone when another species has the Ghost when it dies (#10) trait.',
      ],
      byZone: [
        { zone: 'Zone 1', count: '0 or 1 (avg 0.5)' },
        { zone: 'Zone 2', count: '0 or 1 (avg 0.5)' },
        { zone: 'Zone 3', count: '1 or 2 (avg 1.5)' },
        { zone: 'Zone 4', count: 'Always 1' },
        { zone: 'Zone 5', count: '0 or 1 (avg 0.5)' },
        { zone: 'Secret Room', count: '2 or 3 (avg 2.5)' },
      ],
    },
    quirks: [
      'A Ghost can flee at most once per turn. If a Ghost already fled earlier in the same turn (pushed by the Wizard or another Animal), a second melee bump on that turn kills it without fleeing.',
      'A Ghost that fled skips moving and attacking during its faction pass, but still ticks its Toxic counter (unlike newly spawned or duplicated Animals, which skip Toxic on their spawn turn).',
      'A sleeping Ghost cannot flee. Bumping a sleeping Ghost in open space kills it in one strike.',
      'Armed Strong Right Arm (Effect 17 or any Artifact Strong Arm upgrade) bypasses fleeing and kills an awake, non-cornered Ghost on contact.',
      'When a Friendly Ghost (charmed by Mask or Frog Statue Upgrade 33) attacks an awake hostile Ghost, or vice versa, it kills the target Ghost directly without pushing it.',
      'Charming a sleeping Ghost with Mask (Effect 6) makes it a Friend without waking it. Walking next to a sleeping Friend does not wake it; only an open-adjacent awake non-Ghost Foe (or taking damage) wakes a sleeping Friend.',
      'Bumping an awake Ghost moves the Wizard onto its vacated tile, which collects any floor Item and triggers any floor Thorns there.',
      'Because a bumped Ghost skips its turn, chasing a Ghost in a straight line prevents it from striking back. However, other Foes still act and the reinforcement Frog timer still ticks.',
    ],
    strategy: [
      'Avoid spending blind Wand Charges on a lone Ghost in open space. Herd it into a corner for a free melee kill or push it aside while moving toward the Key or Exit.',
      'Save Mask (Effect 6) for Zone 3 and the Secret Room. A Friendly Ghost damages high-Health Frogs and Roosters and kills hostile Ghosts in one hit.',
      'Bump an awake Ghost intentionally when you want to advance into its tile without taking melee damage from it.',
    ],
    traceIds: [
      'tb_o43_melee_ghost_h1',
      'ai_o50_ghost_flee_e0',
      'ai_o50_ghost_cornered',
      'c5a_sra_melee_noncorner_ghost',
      'c14a_hostile_ghost_vs_friendly_ghost',
      'c14d_wizard_melee_sleeping_ghost',
    ],
  },
  {
    slug: 'lizard',
    animalId: 2,
    spriteKey: '2',
    soundKey: '2',
    namePt: 'O Lagarto',
    nameEn: 'The Lizard',
    role: 'Animal Species',
    maxHealth: 2,
    textPt: 'Um réptil perigoso e feroz.',
    textEn: 'A dangerous and fierce reptile.',
    summary:
      'A 2-Health melee pursuer that appears in nearly every Zone. A melee duel costs 1 Health with first strike or 2 Health if the Lizard strikes first.',
    explanation: [
      'The Lizard has 2 Health and survives one normal melee strike. A straight melee fight costs 1 Health when the Wizard lands the first hit, or 2 Health if the Lizard strikes first.',
      'Lizards are tied with Shrimps as the most frequent natural spawns, appearing in pairs in Zone 1 and peaking in Zone 2. Tracking odd versus even graph distance against Lizards prevents avoidable Health loss across a Streak.',
      'Because Lizards have 2 Health, they are the earliest natural targets for Finish Off (Effect 10), Expensive Kill (Effect 48), and Lizard Death (Effect 7).',
    ],
    behaviorPseudocode: `each Foe turn (when awake):
  if adjacent to Scarecrow or Wizard across an open edge:
    attack for 1 damage (2 on first hit with First Strike Double)
  else:
    run shortest-path BFS toward nearest target
    step 1 tile along shortest path
    (retry if blocked by unacted allies)`,
    spawnProfile: {
      prose: [
        'Lizards spawn frequently in early Zones, averaging 7.50 per five-Zone Game (equal to Shrimps and nearly four times the Rooster average). Zone 1 always spawns two Lizards, and Zone 2 spawns two or three.',
        'Lizard counts decrease in Zone 5 and the Secret Room as Frogs, Ghosts, and Roosters become more frequent.',
      ],
      byZone: [
        { zone: 'Zone 1', count: 'Always 2' },
        { zone: 'Zone 2', count: '2 or 3 (avg 2.5)' },
        { zone: 'Zone 3', count: '0 or 2 (avg 1.0)' },
        { zone: 'Zone 4', count: '1 or 2 (avg 1.5)' },
        { zone: 'Zone 5', count: '0 or 1 (avg 0.5)' },
        { zone: 'Secret Room', count: '0 or 1 (avg 0.5)' },
      ],
    },
    quirks: [
      'Lizards spawn on unfavorable even parity about 46.5% of the time (slightly below half because spawns exclude tiles within two steps of the Wizard).',
      'At 2 Health, a Lizard dies immediately to Expensive Kill (Effect 48), Lizard Death (Effect 7), or any 2-damage Effect such as revealed Password (Effect 4).',
      'After taking 1 damage, a 1-Health Lizard can be killed by Finish Off (Effect 10). With Eats Corpses to Heal (#12), an injured Lizard standing on blood heals instead of attacking.',
    ],
    strategy: [
      'At 2 or more Health, melee a Lizard on favorable odd parity (losing 1 Health) instead of blind-firing an unknown Wand, which averages higher Health loss from duds and backfires.',
      'At 1 Health, melee is always fatal, whereas blind-firing an open-lane Wand gives roughly a 62% survival rate. Avoid wall-backed blind shots at 1 Health because Explosion deals self-damage.',
      'If a Lizard stands on even parity two steps away, spend a harmless Wand Charge or non-Instant Artifact to stall one turn. Forcing the Lizard to step adjacent reduces the melee cost from 2 Health to 1.',
    ],
    traceIds: [
      'tb_o43_melee_lizard_h1',
      'tb_o43_melee_lizard_h2',
      'ai_o44_two_lizards_0',
      'eff_o46_07_lizard_death',
    ],
  },
  {
    slug: 'frog',
    animalId: 3,
    spriteKey: '3',
    soundKey: '3',
    namePt: 'O Sapo',
    nameEn: 'The Frog',
    role: 'Animal Species',
    maxHealth: 3,
    textPt: 'Um anfíbio grande, segue você.',
    textEn: 'A large amphibian; follows you.',
    summary:
      'A 3-Health pursuer that also spawns through doorways as an accelerating anti-stall reinforcement when the Wizard stays too long in a Zone.',
    explanation: [
      'A Frog has 3 Health. Fighting a Frog purely in melee costs 2 Health with first strike or 3 Health if the Frog strikes first, so blind-firing an unidentified Wand is statistically safer than trading melee hits.',
      'Frogs also enforce the Zone reinforcement timer. Each Zone starts with a hidden 24-Action countdown. When it reaches 0, a reinforcement Frog spawns in the Entrance doorway and enters on the next turn.',
      'Subsequent reinforcement Frogs spawn after 20, 15, 10, and then every 5 Actions until the Wizard exits the Zone. Converting a Frog with Frog Statue (Artifact 4) creates a durable 3-Health Friend.',
    ],
    behaviorPseudocode: `each Foe turn (when awake):
  if off-board in doorway (newly spawned reinforcement):
    if doorway tile is unoccupied:
      step onto board (triggers Thorns if present)
    return Done
  if adjacent to Scarecrow or Wizard:
    attack for 1 damage
  else:
    run shortest-path BFS toward nearest target and step 1 tile

anti-stall reinforcement schedule (per Zone):
  starts at action_counter = 24
  (25 on entering Secret Room, then 24 after modal closes)
  on each tick 1 -> 0:
    spawn entering Frog at Entrance tile
    (or at Exit tile if Entrance already has one queued)
    next = max(5, 25 - 5 * reinforcements_spawned) // 20,15,10,5`,
    spawnProfile: {
      prose: [
        'Frogs do not appear in Zone 1 initial waves and are uncommon in Zone 2, then appear regularly in Zones 3 through 5 and the Secret Room. A five-Zone Game averages 4.00 wave Frogs, plus 1 guaranteed Frog in the Secret Room.',
        'Any Zone where the Wizard takes 24 or more non-Instant Actions spawns reinforcement Frogs on a 24 → 20 → 15 → 10 → 5 schedule. Winding Zone 2 and Secret Room layouts reach this threshold most often.',
      ],
      byZone: [
        { zone: 'Zone 1', count: '0 (reinforcements only)' },
        { zone: 'Zone 2', count: '0 or 1 (avg 0.5)' },
        { zone: 'Zone 3', count: '1 or 2 (avg 1.5)' },
        { zone: 'Zone 4', count: '0 or 2 (avg 1.0)' },
        { zone: 'Zone 5', count: '0 or 2 (avg 1.0)' },
        { zone: 'Secret Room', count: 'Always 1' },
      ],
    },
    quirks: [
      'Despite its official text ("follows you"), a Frog uses the exact same shortest-path AI as every other Animal. The line refers to reinforcement Frogs entering behind the Wizard through the doorway.',
      'If a reinforcement Frog is already waiting in a blocked Entrance doorway when the next timer expires, the second reinforcement Frog spawns in the Exit doorway instead.',
      'An entering reinforcement Frog is off-board until it steps onto its doorway tile. Wand Effects, The Earthquake, and Artifacts cannot affect it until it enters.',
      'Thorns on the Entrance tile damage an entering reinforcement Frog on the turn it steps onto the board. If lethal, this can also trigger Golden from the Wand that created those Thorns.',
      'Charming a sleeping Frog with Frog Statue (Artifact 4) converts it into a Friend without waking it.',
    ],
    strategy: [
      'Blind-fire unidentified Wands at Frogs instead of meleeing them. Shooting a Frog backed by a wall also tests Exact Target, and firing East tests Strong Right Arm.',
      'Track the 24-Action timer in Zone 2 and the Secret Room, where dense walls often extend a full Key-to-Treasure-to-Exit path near 20 steps.',
      'With Frog Statue (Artifact 4), convert a full-Health Frog early in the Zone so it clears Shrimps and Lizards for you.',
    ],
    traceIds: [
      'ai_o44_arch_frog_0',
      'ai_o48_frog_follow_exit',
      'd_art5_ai_reinforce_blocked_2',
      'art4_frogstatue_base',
      'c14c_frogstatue_wakes_sleeping_frog',
    ],
  },
  {
    slug: 'rooster',
    animalId: 4,
    spriteKey: '4',
    soundKey: '4',
    namePt: 'O Galo',
    nameEn: 'The Rooster',
    role: 'Animal Species',
    maxHealth: 4,
    textPt: 'Um pássaro real, tem tesouro.',
    textEn: 'A royal bird; carries treasure.',
    summary:
      'A 4-Health late-Zone Animal that drops one extra Treasure on death when its tile has no Item and the Zone 10-extra-Treasure cap is not reached.',
    explanation: [
      'The Rooster has 4 Health, the highest Health pool of any Animal. Fighting a Rooster purely in melee costs 3 Health even with first strike, so Wands, Artifacts, and status effects are much more efficient.',
      'When a Rooster dies, it drops one Treasure drawn from the shuffled extra-Treasure deck (Gem, Potion, Book, or Chest) onto its tile. Because Roosters appear in Zones 4, 5, and the Secret Room, duplicating or Time Warping them strongly affects Score.',
      'Roosters are also the safest targets for blind-firing unknown Wands. Because 4 Health is the maximum Animal Health, Polymorph can only transform a Rooster into a lower-Health species.',
    ],
    behaviorPseudocode: `each Foe turn (when awake):
  if adjacent to Scarecrow or Wizard:
    attack for 1 damage
  else:
    run shortest-path BFS toward nearest target and step 1 tile

on Rooster death at pos:
  if extra_treasures_spawned < 10 and no floor Item at pos:
    pop next Treasure from extra_deck (Gem/Potion/Book/Chest)
    place it at pos and increment extra_treasures_spawned += 1
  splatter blood at pos`,
    spawnProfile: {
      prose: [
        'Roosters never spawn in Zones 1, 2, or 3. Across Zones 4 and 5, a five-Zone Game spawns 1 Rooster (25%), 2 Roosters (50%), or 3 Roosters (25%), averaging 2.00 Roosters per Game.',
        'Every Secret Room also spawns exactly 1 Rooster in both of its possible waves.',
      ],
      byZone: [
        { zone: 'Zone 1', count: '0' },
        { zone: 'Zone 2', count: '0' },
        { zone: 'Zone 3', count: '0' },
        { zone: 'Zone 4', count: '0 or 1 (avg 0.5)' },
        { zone: 'Zone 5', count: '1 or 2 (avg 1.5)' },
        { zone: 'Secret Room', count: 'Always 1' },
      ],
    },
    quirks: [
      'A Rooster Treasure drop counts toward the Zone global 10-extra-Treasure cap. If 10 extra Treasures have already spawned in the Zone, killing a Rooster drops nothing.',
      'If a Rooster dies while standing on an existing floor Item, its Treasure drop is lost. The exception is Long Hand Upgrade 8 (Rooster Death), which removes the existing Item first, kills the Rooster so its Treasure drops, and collects both Items.',
      'Rooster Death (Effect 9) is excluded from the Golden unlock list during Forget re-rolls because Roosters already drop a Treasure on death.',
      'Polymorphing a damaged Rooster preserves damage already taken. A Rooster with 2 damage dies immediately if Polymorphed into a 1-Health Shrimp, 1-Health Ghost, or 2-Health Lizard, and drops no Rooster Treasure because it is no longer a Rooster.',
      'Killing a Rooster with a Golden (Effect 39) Wand drops only one Treasure, not two.',
    ],
    strategy: [
      'Blind-fire unknown Wands at Roosters instead of meleeing them. This saves more than one-third of a Health point on average, reveals Wand slots, and carries 0% risk of Polymorphing into a tougher Animal.',
      'Before killing a Rooster, verify that its tile is empty of Items and that the Zone is below its 10-extra-Treasure cap. If the Zone is capped at 10, Time Warp the Rooster into the next Zone to claim its drop under a fresh cap.',
      'During a Streak, Roosters spawn far less often than Shrimps or Lizards (2.0 vs 7.5 per Game), so dangerous Streak Upgrades on Roosters trigger less frequently.',
    ],
    traceIds: [
      'tb_o43_melee_rooster_h1',
      'tb2_rooster_last_deck',
      'c1_cap9_rooster_drop',
      'c1_cap10_rooster_drop',
      'd_art1_upg8_rooster_on_gem',
    ],
  },
];

export const STREAK_UPGRADES: readonly StreakUpgradeEntry[] = [
  {
    id: 0,
    kind: 'Wand',
    threat: 'High',
    namePt: 'Varinha com Ataque.',
    nameEn: 'Wand with Attack.',
    textPt: 'Varinha com Ataque.',
    textEn: 'Wand with Attack.',
    summary:
      'Deals 1 damage to every actor on a straight cardinal Beam whenever an opposing target stands in line of sight.',
    explanation: [
      'An Animal with Wand with Attack has one ranged Charge (or two with Extra Wand Charge). Before movement in Pass 0, it checks all four cardinal lines of sight and fires if the Wizard, a Friend, or a live Scarecrow stands unobstructed.',
      'Adjacent open melee takes priority over firing the Wand. The Beam damages every non-entering actor along its path, including the caster’s own allies, so a Foe can shoot through other Foes standing between it and the Wizard.',
    ],
    pseudocode: `if awake and !wand_drained and not open-adjacent to melee target:
  for dir in shuffled(ai_dirs):
    beam = trace_straight_beam(pos, dir, pierce = has_trait(14))
    if beam contains any opposing target:
      spend 1 Animal Wand charge
      for every non-entering actor on beam (including allies):
        deal 1 damage
        (triggers Scarecrow Retaliation if Scarecrow hit)
      end turn`,
    quirks: [
      'Protect (Effect 45) and Escape Cloak (Artifact 7) reflect only adjacent melee attacks. They do not block or reflect Wand with Attack.',
      'Wand with Attack damages every actor on the Beam, including other Foes (verified in live trace P0_3_wandattack_ally).',
      'If the caster stands open-adjacent to the Wizard, a Scarecrow, or a Friend, it performs melee instead of firing and keeps its Wand Charge.',
      'Hitting a live Scarecrow triggers Scarecrow Upgrade 47 (Retaliation), dealing 1 damage back to the caster.',
    ],
    counterplay: [
      'Stay off shared rows and columns with undrained holders, especially in open Zone 1 layouts with few inner Walls.',
      'Step adjacent to a 1-Health holder such as a Shrimp to kill it before it acts, or strip its Wand permanently with Drain (Effect 25).',
    ],
    traceIds: [
      'animal_wand0_attack_1st',
      'animal_wand0_attack_2nd',
      'd_bonus_adj_hostile_wand0',
      'd_art5_upg47_wand_hits_scarecrow',
    ],
  },
  {
    id: 1,
    kind: 'Wand',
    threat: 'Low',
    namePt: 'Varinha com Curar.',
    nameEn: 'Wand with Heal.',
    textPt: 'Varinha com Curar.',
    textEn: 'Wand with Heal.',
    summary:
      'Heals every actor on a straight Beam by 1 Health and cures Toxic whenever an injured or poisoned ally stands on that lane.',
    explanation: [
      'Wand with Heal does not check line of sight to the Wizard. Whenever an undrained holder aligns cardinally with an injured or poisoned teammate, it fires immediately and heals every actor on that Beam by 1 Health.',
      'The caster never fires solely to heal itself or healthy, non-poisoned teammates. Because healing applies to every actor on the Beam, standing between the caster and an injured Foe heals the Wizard and cures Wizard Toxic.',
    ],
    pseudocode: `if awake and undrained and not adjacent to a melee target:
  for dir in shuffled(ai_dirs):
    beam = trace_straight_beam(pos, dir, pierce = has_trait(14))
    if beam contains an injured or poisoned same-faction Animal:
      spend 1 Animal Wand charge
      for every non-entering actor on beam:
        heal_actor(actor, 1) // +1 HP (capped) and cures Toxic
      end turn`,
    quirks: [
      'Fires off line of sight whenever an injured or poisoned teammate aligns cardinally with the caster.',
      'Never triggers solely for self-healing or for full-Health, non-poisoned teammates.',
      'Healing cures Toxic on every actor (Wizard, Animals, and Scarecrow), even if the Wizard is already at 5 Health.',
      'Healing a sleeping ally does not wake it.',
    ],
    counterplay: [
      'Kill wounded Lizards, Frogs, and Roosters in one burst instead of leaving them injured in a healer’s row or column.',
      'If poisoned or below 5 Health, step onto the lane between a wounded Foe and a Wand with Heal caster to receive the heal.',
    ],
    traceIds: [
      'a5a_wand1_heal_ally',
      'a5b_wand1_heal_self_no_ally',
      'a5c_wand1_heal_no_wiz_los',
      'a5d_wand1_heal_full_ally',
    ],
  },
  {
    id: 2,
    kind: 'Wand',
    threat: 'High',
    namePt: 'Varinha com Tóxico.',
    nameEn: 'Wand with Toxic.',
    textPt: 'Varinha com Tóxico.',
    textEn: 'Wand with Toxic.',
    summary:
      'Poisons every actor on the Beam. A poisoned Wizard takes 1 damage every 10 non-Instant player Actions until cured by any heal.',
    explanation: [
      'Wand with Toxic fires whenever the Wizard or a live Scarecrow enters straight-line sight of an undrained caster. It deals no immediate damage on hit, and instead applies Toxic to every non-entering actor on the Beam.',
      'Wizard Toxic differs from Animal Toxic. Instead of ticking every 5 turns, Wizard Toxic deals 1 damage every 10 non-Instant Actions and persists across Zone Exits until cured by any heal.',
    ],
    pseudocode: `on hit:
  for every unpoisoned non-entering actor on beam (including allies):
    actor.poisoned = true
    actor.toxic_counter = 0 // 10 Actions Wizard, 5 turns others
    // already-poisoned actors are skipped (keeps existing counter)

each player Action (after Move or Cast):
  if Wizard.poisoned:
    if Wizard.toxic_counter == 9:
      Wizard.toxic_counter = 0
      Wizard.health -= 1
    else:
      Wizard.toxic_counter += 1`,
    quirks: [
      'Wizard Toxic ticks every 10 non-Instant player Actions (Moves, regular Wand casts, and non-Instant Artifacts; skipped on Instant casts and Instant Artifacts). Animal and Scarecrow Toxic tick every 5 turns.',
      'Poison persists across Zone Exits and Secret Door entries until healed or until the five-Zone Game ends.',
      'Matches player Toxic (Effect 26) by skipping actors that are already poisoned, leaving their existing toxic counter untouched.',
      'Any heal cures Toxic immediately on any actor (Wizard, Animal, or Scarecrow), including Potions, Earth Heal, Shrimp Cocktail (even at 5 Health), Artifact Heal upgrades, Mushrooms Upgrade 54, Eats Corpses, and Wand with Heal.',
      'A Friendly caster with Wand with Toxic, Attack, Sleep, or Teleport refuses to fire down any Beam containing the Wizard.',
    ],
    counterplay: [
      'You can cure Toxic at full 5 Health by stepping on a Potion or casting Earth Heal or Shrimp Cocktail.',
      'If no heal is available, exit Zones quickly to minimize ticks, because Zone 5 Victory resets Wizard status for the next Game.',
    ],
    traceIds: [
      'a2_wand2_toxic_hit',
      'a2b_wizard_toxic_zone_exit',
      'a2c_wizard_toxic_period_15moves',
      'a2d_wizard_toxic_potion',
      'a2e_wizard_toxic_earth_heal',
      'w2_stk_21_wandtoxic_resets_tc_and_wandroot_pw_charges',
    ],
  },
  {
    id: 3,
    kind: 'Wand',
    threat: 'Medium',
    namePt: 'Varinha com Camarão.',
    nameEn: 'Wand with Shrimp.',
    textPt: 'Varinha com Camarão.',
    textEn: 'Wand with Shrimp.',
    summary:
      'Spawns a hostile 1-Health Shrimp on the final tile of an open cardinal Beam, firing even without line of sight to the Wizard.',
    explanation: [
      'Wand with Shrimp fires without line of sight to the Wizard. When an undrained holder is not adjacent to a melee target, it picks the first cardinal Beam ending on an empty tile and spawns a 1-Health Shrimp there.',
      'Because no sightline is required, holders often summon Shrimps on Turn 1 behind Walls. Extra Shrimps block corridors and amplify any Streak Upgrades assigned to the Shrimp species.',
    ],
    pseudocode: `if awake and undrained and not adjacent to a melee target:
  for dir in shuffled(ai_dirs):
    beam = trace_straight_beam(pos, dir, pierce = has_trait(14))
    if beam is non-empty and beam.last_tile has no actor:
      spend 1 Animal Wand charge
      spawn hostile Shrimp at beam.last_tile (skips spawn turn)
      end turn`,
    quirks: [
      'Fires off line of sight, including on Turn 1 behind Walls, whenever any cardinal Beam ends on an unoccupied tile.',
      'The newly spawned Shrimp skips its action on the turn it appears.',
      'Extra Shrimps provide targets for Golden (Effect 39), Shrimp Cocktail (Effect 5), and Mushrooms Upgrade 53 (Treasure of Five).',
    ],
    counterplay: [
      'If Shrimps carry high-threat Streak Upgrades such as First Strike Double or Wand with Sleep, kill or Drain Wand with Shrimp casters first.',
      'Otherwise, clear spawned 1-Health Shrimps in melee or convert them with Shrimp Cocktail and Golden Wands.',
    ],
    traceIds: ['a6a_wand3_shrimp_open', 'a6b_wand3_shrimp_behind_wiz', 'a6c_wand3_shrimp_full_beam'],
  },
  {
    id: 4,
    kind: 'Wand',
    threat: 'High',
    namePt: 'Varinha com Dormir.',
    nameEn: 'Wand with Sleep.',
    textPt: 'Varinha com Dormir.',
    textEn: 'Wand with Sleep.',
    summary:
      'Puts the Wizard to sleep for up to 5 automatic Animal turns when hit by its Beam. The Wizard wakes early only upon losing Health.',
    explanation: [
      'When an undrained holder sees the Wizard along an open row or column, its Beam puts every non-entering actor on that lane to sleep. At the end of the turn, the engine automatically runs up to 5 Animal phases while the Wizard cannot act.',
      'Each skipped turn also ticks the Zone reinforcement counter by 1. Unlike sleeping Foe Animals, the Wizard does not wake when a Foe walks adjacent; the Wizard wakes early only when an attack or hazard reduces Wizard Health.',
    ],
    pseudocode: `// Two-part targeting check (Friendly casters refuse beams with Wizard):
// 1. Beam holds an opposing target not at max sleep
//    (Wizard not just slept this Pass 0; Animal must be awake)
// 2. Beam holds at least one awake living actor (either faction)
on hit:
  for every awake non-entering actor on beam (including allies):
    actor.asleep = true
    mark actor in just_slept_mask (won't wake this turn)

at end of turn (resolve_wizard_sleep):
  if modal is open: return // pauses while 5-Gem or Secret modal is open
  repeat up to 5 times:
    if Game already over: break
    health_before = Wizard.health
    run_animal_phase()
    tick_action_counter()
    if Wizard.health < health_before: break // wakes only on Health loss
  Wizard.asleep = false`,
    quirks: [
      'Uses a two-part targeting check: the Beam must contain an opposing target not already at max sleep (an awake Animal, or a Wizard not just put to sleep earlier in the same Pass 0) AND at least one awake living actor. Firing updates just_slept_mask live so a Foe slept by a Friendly caster stays asleep even if adjacent to the Wizard, and a second hostile caster will not fire at a Wizard just put to sleep this turn.',
      'Unlike sleeping Animals, the Wizard does not wake from proximity. In live trace a3b_wand4_sleep_wake_on_hit, a Rooster stepped adjacent to the sleeping Wizard and the Wizard stayed asleep until the Rooster dealt damage on the next turn. When the Wizard wakes, open-adjacent sleeping Foes also wake.',
      'If a progression modal (such as a 5-Gem modal triggered by Friendly Wand with Collection) opens on the same turn the Wizard falls asleep, automatic Sleep turns pause until the modal is resolved.',
      'Friendly fire applies: Wand with Sleep puts every awake non-entering actor on its Beam to sleep, including other Foes standing in front of the Wizard (verified in live trace P0_6_wandsleep_ally).',
      'If no Foe can reach the Wizard during Sleep (for example, when hit through Walls via Trait 14), all 5 automatic turns elapse and advance the reinforcement Frog timer by 5.',
      'Adjacent melee takes priority over Pass 0 Wand with Sleep, so an adjacent caster attacks in melee instead of casting Sleep.',
    ],
    counterplay: [
      'Avoid Wand with Sleep lines when multiple Foes are nearby. Waking only after Health loss can still expose the Wizard to multiple hits in the same Animal phase.',
      'Use Walls, Scarecrow decoys, Drain (Effect 25), or Sleep and Teleport Wands to stop casters before crossing their row or column.',
    ],
    traceIds: [
      'a3a_wand4_sleep_walled_full',
      'a3b_wand4_sleep_wake_on_hit',
      'a3c_wand4_sleep_after_wake_move',
      'd_bonus_adj_hostile_wandsleep',
      'w2_stk_20_wandsleep_ally_awake_and_no_just_slept_mask',
      'w2_stk_22_wizard_sleep_toxic_5gem_and_sleeping_friend',
      'ctrl_04_wandsleep_wizard_vs_friend_with_awake_ally',
      'ctrl_04c_wandsleep_asleep_wizard_with_awake_ally_rooster_first',
    ],
  },
  {
    id: 5,
    kind: 'Wand',
    threat: 'Medium',
    namePt: 'Varinha com Esquecer.',
    nameEn: 'Wand with Forget.',
    textPt: 'Varinha com Esquecer.',
    textEn: 'Wand with Forget.',
    summary:
      'Makes the Wizard forget one revealed Wand Effect slot, hiding it and replacing it with a newly rolled Effect selected by the Wizard’s board column and row.',
    explanation: [
      'Like Identify (Effect 46) and Forget (Effect 47), Wand with Forget maps the 5×5 board onto the five active Wands. Column 1 through 5 selects Wands 1 through 5 left to right, and row 1 through 5 selects slots 1 through 5 top to bottom.',
      'When an undrained caster hits the Wizard with this Beam, that mapped slot is replaced by a newly rolled legal Effect (obeying HardBan and SoftBan rules) and turned face-down.',
    ],
    pseudocode: `on hit:
  if Wizard on beam:
    (wx, wy) = (Wizard.x, Wizard.y) // col=Wand 0..4, row=Slot
    next_effect = sample_slot(
      rng, wands[wx].slots, wy, has_upgraded_animals
    )
    wands[wx].slots[wy] = {
      effect: next_effect,
      revealed: false,
    }`,
    quirks: [
      'Because the Wizard’s column and row choose the overwritten slot, standing on a tile mapped to a bad revealed Effect (such as Left Root or New Shrimp) re-rolls that slot for free.',
      'Fires only when the Wizard stands on a tile whose corresponding Wand slot is already revealed. If that slot is still hidden, the caster does not fire.',
      'The replacement roll uses the same `sample_slot` rule as player Forget, so Golden (Effect 39) can appear in slots 0–3 only when slot 4 holds one of the 19 unlock Effects.',
      'Never affects Personal Wand (`wands[5]`), because the board has only five columns.',
    ],
    counterplay: [
      'Do not enter a Wand with Forget sightline while standing on coordinates mapped to high-value revealed slots such as Duplicate, Golden, Instant, or Attack.',
      'If a Wand holds a harmful revealed Effect at column x, row y, stand on tile (x, y) to use the caster as a free re-roll.',
    ],
    traceIds: ['animal_wand5_forget'],
  },
  {
    id: 6,
    kind: 'Wand',
    threat: 'Medium',
    namePt: 'Varinha com Raiz.',
    nameEn: 'Wand with Root.',
    textPt: 'Varinha com Raiz.',
    textEn: 'Wand with Root.',
    summary:
      'Roots the Wizard in place on hit, disabling all movement and melee Actions until the Wizard casts any Wand.',
    explanation: [
      'When an undrained Wand with Root caster hits the Wizard along a cardinal line, the Wizard becomes rooted exactly as with Left Root (Effect 19). While rooted, the Wizard cannot move, melee adjacent Animals, or step through Exit or Secret Doors.',
      'Casting any charged Wand (including Personal Wand) clears the Root and restores movement immediately.',
    ],
    pseudocode: `on hit:
  if Wizard on beam:
    Wizard.rooted_wand = 50 + caster_species

while Wizard.rooted_wand >= 0:
  Move actions are illegal (no walk, melee, or Exit)
  casting any Wand (0..=5) resets Wizard.rooted_wand = -1`,
    quirks: [
      'Fires only when at least one of the five active Wands (`wands[0..5]`) has Charges > 0. If all five active Wands are empty, Wand with Root does not fire.',
      'Most non-Personal-Wand Artifacts do not clear Root. Casting any Wand or swapping positions with Permutation Sphere (Artifact 3) clears Root immediately.',
      'Does not root a Scarecrow when only the Scarecrow stands on the Beam.',
    ],
    counterplay: [
      'Keep at least one spare Wand Charge when entering Zones with Wand with Root so you are never trapped with empty Wands.',
      'Clear Root with an Instant Wand or a productive combat cast instead of wasting a Charge on an empty lane.',
    ],
    traceIds: ['animal_wand6_root'],
  },
  {
    id: 7,
    kind: 'Wand',
    threat: 'Medium',
    namePt: 'Varinha com Teleporte.',
    nameEn: 'Wand with Teleport.',
    textPt: 'Varinha com Teleporte.',
    textEn: 'Wand with Teleport.',
    summary:
      'Teleports every actor and floor Item along the Beam to random tiles away from the Beam and the caster.',
    explanation: [
      'When the Wizard or a Scarecrow enters line of sight of a Wand with Teleport holder, it sweeps the Beam nearest to farthest. Every actor on the Beam moves to a random free tile outside the scanned Beams and not adjacent to the caster.',
      'Every floor Item on the Beam also teleports to a random empty-Item tile outside the scanned Beams. This can move a locked Treasure outside its purple Locks.',
    ],
    pseudocode: `on hit:
  // scanned_tiles = union of beams traced up to fired dir
  forbidden = scanned_tiles | caster_tile | adj(caster)
  for tile in beam_tiles (nearest to farthest):
    if actor at tile:
      teleport actor to random free tile outside forbidden
    if Item at tile:
      teleport Item to random empty-Item tile
      outside scanned_tiles`,
    quirks: [
      'Cannot place the Wizard orthogonally adjacent to the caster, but can place the Wizard adjacent to another hostile Animal elsewhere in the Zone.',
      'If the Beam teleports the Zone’s locked Treasure out of its enclosure, the purple Locks auto-unlock on the next unlock check without spending the Key.',
      'Landing on a floor Item or floor Thorns via Wand with Teleport resolves immediately. The Wizard collects the Item and takes Thorns damage right away, and a teleported Animal takes Thorns damage immediately.',
    ],
    counterplay: [
      'Avoid crossing its sightline at low Health when multiple Foes are spread across the Zone, because a random destination can place you next to a Foe.',
      'If the locked Treasure lies on the same lane as the Wizard, baiting Wand with Teleport can free the Treasure without using the Key.',
    ],
    traceIds: [
      'a4a_wand7_teleport_clean',
      'a4c_wand7_teleport_lizard_gem',
      'a4d_wand7_teleport_wiz_gem',
      'a4f_wand7_teleport_chest_gem_wiz',
    ],
  },
  {
    id: 8,
    kind: 'Wand',
    threat: 'High',
    namePt: 'Varinha com Coleção.',
    nameEn: 'Wand with Collection.',
    textPt: 'Varinha com Coleção.',
    textEn: 'Wand with Collection.',
    summary:
      'Destroys every floor Item along any cardinal lane containing an Item, firing even without line of sight to the Wizard.',
    explanation: [
      'Wand with Collection fires without requiring line of sight to the Wizard. Whenever an undrained holder aligns horizontally or vertically with any floor Item (Key, Gem, Potion, Book, or Chest), it fires and destroys every Item along that Beam.',
      'If a destroyed Item is a Potion, the caster heals 1 Health (up to maximum Health) and cures its Toxic. If it destroys the Zone’s locked Treasure, all purple Locks in the Zone auto-unlock.',
    ],
    pseudocode: `if awake and undrained and not adjacent to a melee target:
  for dir in shuffled(ai_dirs):
    beam = trace_straight_beam(pos, dir, pierce = has_trait(14))
    if beam contains any floor Item:
      spend 1 Animal Wand charge
      for each Item on beam:
        destroy Item permanently
        if Item is Potion:
          heal_actor(caster, 1) // +1 HP and cures Toxic
      auto_unlock_if_treasure_gone()
      end turn`,
    quirks: [
      'Fires off line of sight, so a hostile caster can destroy a Chest, Gem, or Key on Turn 1. Consuming a Potion heals the caster by 1 Health and cures its Toxic.',
      'If a Friendly Animal (charmed via Mask or Frog Statue) fires Wand with Collection, it collects every Item on the Beam for the Wizard, granting Score, Gems, Potions, Books, and Keys.',
      'If it destroys the Zone’s locked Treasure (for example via Trait 14 Wand Passes Through Walls or after Locks open), all purple Locks open at end of turn, freeing the Zone Key for the Secret Door.',
      'It can destroy the Zone’s Key, forcing you to bypass the Locks with Demolition, Collection, Teleport, or Long Hand, or skip the locked Treasure.',
    ],
    counterplay: [
      'Collect Chests, Gems, and Keys promptly when Wand with Collection is active, or move a duplicated Chest into the next Zone with Time Warp before a caster aligns with it.',
      'A holder lined up with a low-priority Item spends its turn and Charge destroying that Item instead of pursuing the Wizard.',
    ],
    traceIds: [
      'a7a_wand8_collect_chest',
      'a7b_wand8_collect_potion_key',
      'a7c_wand8_collect_no_wiz_los',
    ],
  },
  {
    id: 9,
    kind: 'Wand',
    threat: 'High',
    namePt: 'Varinha Descarta Artefato.',
    nameEn: 'Wand Discards Artifact.',
    textPt: 'Varinha Descarta Artefato.',
    textEn: 'Wand Discards Artifact.',
    summary:
      'Discards the front Artifact in your active tray for the remainder of the current Game when its Beam hits the Wizard.',
    explanation: [
      'When an undrained holder sees the Wizard along a straight cardinal lane, its Beam removes the Artifact at the front of your active tray so it cannot be used for the rest of the current five-Zone Game.',
      'Discarded Artifacts are not permanently lost. They return at the start of the next Game in the Streak, and Trash Rod (Artifact 9) can recover a discarded Artifact during the current Game.',
    ],
    pseudocode: `on hit:
  if Wizard on beam:
    pop_front(active_artifacts) // discards active[0] this Game
    if PersonalWand is now at active[0]:
      trigger PersonalWand front-of-tray Effect reveal`,
    quirks: [
      'Fires only when the active Artifact tray is non-empty. If Personal Wand sits at `active[0]` with more than 1 Charge, it removes 1 Charge instead of discarding it, discarding only when Charges hit 0.',
      'Does not delete the Artifact from the Streak. It returns in the next Game and remains recoverable by Trash Rod.',
      'If a Scarecrow baits the Beam without the Wizard on the lane, no Artifact is discarded and Scarecrow Upgrade 47 (Retaliation) still deals 1 damage to the caster.',
      'If discarding the front Artifact shifts Personal Wand into the front slot, Personal Wand immediately triggers its front-of-tray Effect reveal.',
    ],
    counterplay: [
      'Do not cross line of sight while a key Artifact (such as Mushrooms, Long Hand, Escape Cloak, or Personal Wand) sits at the front of your tray.',
      'Use Swap upgrades, a Scarecrow decoy, or spend a lower-priority front Artifact before entering an undrained caster’s row or column.',
    ],
    traceIds: ['animal_wand9_discard_art'],
  },
  {
    id: 10,
    kind: 'Trait',
    threat: 'High',
    namePt: 'Fantasma quando morre.',
    nameEn: 'Ghost when it dies.',
    textPt: 'Fantasma quando morre.',
    textEn: 'Ghost when it dies.',
    summary:
      'Spawns a 1-Health Ghost of the same alignment on the tile where an undrained Animal of this species dies.',
    explanation: [
      'When an Animal of this species dies without its Trait drained, a 1-Health Ghost spawns on its death tile with the same alignment (hostile for Foes, friendly for Friends). The new Ghost skips its action on the turn it spawns.',
      'On frequent species like Shrimp or Lizard, this trait doubles the number of bodies per Zone. If the Ghost species itself rolls this trait, each killed Ghost spawns another Ghost until stopped by Drain, Mask, Polymorph, or Time Warp.',
    ],
    pseudocode: `on Animal death at pos:
  if !actor.trait_drained and species has Trait 10
     and pos has no actor:
    spawn Ghost at pos with friendly = dying_actor.friendly
    add spawned Ghost to skip_mask
    (skips this turn and later slots of the same Wand cast)`,
    quirks: [
      'The newly spawned Ghost skips its spawn turn across every player kill path — Wand casts, Wizard melee, Thorns, Permutation Sphere swaps onto Thorns, Haruspex (+4 and +6), Long Hand (+8), The Mirror (+27 and +36), and Mushrooms.',
      'The newly spawned Ghost is also skipped by later Effect slots on the same Wand cast. For example, Attack above Mask kills the host and spawns the Ghost, and Mask does not charm that new Ghost on the same cast.',
      'If the Ghost species has Trait 10, each undrained Ghost spawns a replacement Ghost on death. This continues until Drain, Mask, Polymorph, or Time Warp ends the cycle (and can trigger Golden drops up to the 10-Treasure cap).',
      'Drain (Effect 25) disables Trait 10 so the Animal dies without spawning a Ghost.',
    ],
    counterplay: [
      'Prioritize Mask (Effect 6) and Drain (Effect 25). Mask converts spawned Ghosts into Friends that kill other Ghosts directly without pushing them.',
      'In melee, remember that the newly spawned Ghost skips its spawn turn, giving you a free turn to push it into a corner or step past it.',
    ],
    traceIds: ['animal_traits_10_13_15', 'w2_art_10_haruspex_6_quake_forward_vs_rev_ghost_on_death', 'w2_art_15_sphere_swap_locked_room_golden_thorns_ghost_death', 'w2_art_16_melee_kill_ghost_on_death_skip_turn'],
  },
  {
    id: 11,
    kind: 'Trait',
    threat: 'High',
    namePt: 'Pode passar pelas paredes.',
    nameEn: 'Can pass through walls.',
    textPt: 'Pode passar pelas paredes.',
    textEn: 'Can pass through walls.',
    summary:
      'Allows Animals of this species to walk through inner Walls and purple Locks, while melee attacks still require an open edge.',
    explanation: [
      'Normally, inner Walls and purple Locks block Animal movement. With this trait active, the species pathfinds and walks directly through all interior Walls and Locks (with a tie-break preference for wall-phasing routes at equal distance).',
      'However, melee attacks still require an open edge. A wall-phasing Animal across a solid Wall or Lock cannot attack through it and must step onto an open-adjacent tile first. It cannot cross outer borders, and its Streak Wand still requires Trait 14 to pierce Walls.',
    ],
    pseudocode: `movement_edge_passable(pos, dir):
  if pos.step(dir) is out of bounds: return false
  if actor has Trait 11 and !trait_drained:
    return true // walks through inner Walls and Locks
  return edge_wall(pos, dir) == Open

melee_edge_passable(pos, dir):
  return edge_wall(pos, dir) == Open // always requires Open edge`,
    quirks: [
      'Wall-phasing Foes cannot melee across a solid inner Wall or purple Lock. Standing across a Wall buys one turn while they step around or through it (verified in live traces z4_ai_16 and fac_14).',
      'Wall-phasing Ghosts can flee through interior Walls and purple Locks when bumped by the Wizard or an opposing Animal.',
      'Because melee requires an open edge, Escape Cloak (Artifact 7) counts only open-adjacent attacking Foes.',
      'The Wizard cannot walk or melee back through the Wall and must walk around or remove it with Demolition, Penetration, or Explosion.',
    ],
    counterplay: [
      'Stand across an inner Wall to gain a tempo turn and adjust parity, because the Foe must move before it can attack.',
      'Checkerboard parity still holds against wall-phasing Animals because they still move one orthogonal tile per turn.',
    ],
    traceIds: ['animal_traits_11_12_18', 'z4_ai_15_phasewalls_bfs_through_lock', 'z4_ai_16_phasewalls_no_melee_through_wall'],
  },
  {
    id: 12,
    kind: 'Trait',
    threat: 'Low',
    namePt: 'Come cadáveres para curar.',
    nameEn: 'Eats corpses to heal.',
    textPt: 'Come cadáveres para curar.',
    textEn: 'Eats corpses to heal.',
    summary:
      'When an injured Animal of this species starts its turn on a bloodstain, it removes the blood, heals 1 Health, cures Toxic, and skips its turn.',
    explanation: [
      'Whenever an injured holder starts its turn already standing on a bloodstained tile, it clears the bloodstain, recovers 1 Health, cures Toxic, and ends its turn immediately.',
      'It never detours toward bloodstains and never eats blood at full Health. Because blood-eating is checked before adjacent melee attacks, an injured Animal on blood skips its melee strike to heal.',
    ],
    pseudocode: `at start of Animal turn (step 2c, AFTER Escape Cloak 2b, before melee 3):
  if actor has Trait 12 and !trait_drained
     and tile.blood > 0 and actor.health < actor.max_health:
    tile.blood = 0
    heal_actor(actor, 1) // +1 HP and cures Toxic
    return Done          // skips attack and movement (0 RNG)`,
    quirks: [
      'Checked before normal adjacent melee attacks, but strictly after passive Escape Cloak (Artifact 7): an injured Eat Corpses Foe standing on blood adjacent to the Wizard still counts toward Escape Cloak’s 2-Foe threshold and gets reflected instead of eating blood.',
      'When Escape Cloak does not trigger, an injured Frog or Rooster adjacent to the Wizard on a bloodstain eats the blood (+1 Health and cures Toxic) and skips attacking, even when an attack would be lethal.',
      'Has no effect on 1-Health species (Shrimp and Ghost), because they cannot be alive while below maximum Health.',
      'Never leaves its normal shortest-path chase to seek blood, and never consumes blood at full Health.',
      'Eating a bloodstain clears the tile, removing setup tiles for Blood (Effect 14).',
    ],
    counterplay: [
      'Kill a 1-Health Foe next to an injured Frog or Rooster to place blood under it, forcing it to skip an attack when it steps onto that tile.',
      'Finish injured multi-Health holders on clean tiles before they cross existing bloodstains.',
    ],
    traceIds: [
      'a1a_eat_corpses_live_kill_same_turn',
      'a1e_eat_corpses_vs_adjacent_melee',
      'a1f_eat_corpses_full_hp',
      'a1g_eat_corpses_offpath_blood',
      'w2_stk_23_eatcorpses_vs_escape_cloak_2foe_threshold',
    ],
  },
  {
    id: 13,
    kind: 'Trait',
    threat: 'Medium',
    namePt: 'Os raios terminam aqui.',
    nameEn: 'Beams stop here.',
    textPt: 'Os raios terminam aqui.',
    textEn: 'Beams stop here.',
    summary:
      'Stops every player Wand Beam and Animal Streak Wand Beam on this Animal’s tile without continuing further.',
    explanation: [
      'Normally, Wand Beams pass through Animals until hitting a Wall, Lock, or outer border. With Beams Stop Here, every undrained Animal of this species terminates any Beam on its tile.',
      'This prevents hitting targets behind that Animal and can stop Beams from reaching outer walls for Earth Heal, Strong Right Arm, Energy, or The Exit. However, it also makes that Animal an automatic Beam end tile for Exact Target and Explosion.',
    ],
    pseudocode: `during player beam_trace:
  enter tile cur
  if cur has a non-drained Animal with Trait 13:
    stop beam on cur immediately
    (does not set used_short for Short Beam 43)`,
    quirks: [
      'Stopping a Beam via Trait 13 does not trigger or reveal Short Beam (Effect 43), even if the Wand carries Short Beam.',
      'Because the Beam ends on the Animal’s tile, Exact Target (Effect 13) kills it in open lanes and Explosion (Effect 3) centers directly on its tile.',
      'Prevents Penetration (Effect 40), Reflection (Effect 42), and Wrap (Effect 41) from firing past that tile, because the Beam terminates before reaching the far edge.',
    ],
    counterplay: [
      'Use Exact Target (Effect 13) or Explosion (Effect 3) against Trait 13 species, because the trait forces the Beam to end on their tile.',
      'Avoid point-blank casts with Wands that may hold Explosion, because stopping the Beam on an adjacent tile places the Wizard inside the 3×3 blast.',
    ],
    traceIds: ['animal_traits_10_13_15'],
  },
  {
    id: 14,
    kind: 'Trait',
    threat: 'Medium',
    namePt: 'Varinha continua pela parede.',
    nameEn: 'Wand passes through walls.',
    textPt: 'Varinha continua pela parede.',
    textEn: 'Wand passes through walls.',
    summary:
      'Allows this species’s Streak Wand Beams to pass through inner Walls and purple Locks after leaving the Animal’s tile. The edge directly in front of the Animal must still be open.',
    explanation: [
      'Wand Passes Through Walls acts like Penetration (Effect 40) for Animal Streak Wands. Once the Beam leaves the caster’s tile across an open edge, it passes straight through interior Walls and purple Locks until reaching the opposite outer border or an Animal with Beams Stop Here (#13).',
      'Just like the Wizard casting with Penetration, an Animal standing directly against a Wall or purple Lock cannot fire through that immediately adjacent edge. The first step out of the Animal’s tile must be open; only inner Walls and Locks further along the Beam are pierced.',
      'On its own, this trait does nothing until the same species also receives a Streak Wand upgrade (0–9). Because the 10-upgrade Streak order is shuffled, Trait 14 is dormant half the time when first unlocked.',
    ],
    pseudocode: `trace_animal_beam(origin, dir, pierce_walls):
  len = 0
  while next = cur.step(dir):
    if (len == 0 or not pierce_walls) and edge_wall(cur, dir) != Open:
      break
    append next to beam
    len += 1`,
    quirks: [
      'Cannot initiate a Beam through a Wall or purple Lock directly bordering the Animal’s own tile. The first edge leaving the caster’s tile must be open, matching the Wizard’s Penetration (Effect 40) rule.',
      'Completely inactive until the same species unlocks its Streak Wand upgrade, which happens after Trait 14 in 50% of Streaks.',
      'With Wand with Collection (#8), a caster with an open first edge can destroy the locked Treasure through its purple Locks from across the Zone (which then unlocks the Locks).',
      'With Wand with Sleep (#4), a caster behind interior Walls (at least one open tile away from the Wall) can put the Wizard to sleep for all 5 automatic turns even when no Foe can reach the Wizard, advancing the reinforcement Frog timer by 5.',
    ],
    counterplay: [
      'Once the species has both Trait 14 and a hostile Wand, treat any row or column where the caster has an open edge in your direction as a live fire lane regardless of further Walls.',
      'Walls directly adjacent to the caster still block its shot in that direction, giving safe shelter until it steps away from the Wall.',
      'Move off the caster’s row and column early, or strip both upgrades at once with Drain (Effect 25).',
    ],
    traceIds: [
      'animal_trait14_wand_pierces_wall',
      'a3a_wand4_sleep_walled_full',
      'stk_08_wandpierceswalls_adj_wall_blocks',
    ],
  },
  {
    id: 15,
    kind: 'Trait',
    threat: 'High',
    namePt: 'Primeiro golpe bate por dois.',
    nameEn: 'First strike hits for two.',
    textPt: 'Primeiro golpe bate por dois.',
    textEn: 'First strike hits for two.',
    summary:
      'Each Animal of this species deals 2 damage instead of 1 on its first melee attack against the Wizard.',
    explanation: [
      'The first time an individual Animal with this trait strikes the Wizard in melee, it deals 2 Health damage instead of 1. This doubles the cost of losing first strike to a Shrimp or Lizard.',
      'Each individual Animal tracks its own first strike separately. After that first melee strike against the Wizard, its subsequent melee hits deal 1 damage.',
    ],
    pseudocode: `on melee attack against Wizard:
  if actor has Trait 15 and !trait_drained
     and actor.ability_uses == 0:
    actor.ability_uses = 1
    damage = 2
  else:
    damage = 1`,
    quirks: [
      'Both Protect (Effect 45) and Escape Cloak (Artifact 7) reflect all 2 damage back to the attacker on its first strike and spend its double-strike.',
      'Applies only to melee strikes against the Wizard. Melee hits against a Scarecrow or Friend deal 1 damage and do not spend the double-strike.',
      'Highest impact on Shrimp or Lizard, which spawn 7.5 times per Game each starting in Zone 1 before Wands are identified.',
    ],
    counterplay: [
      'Maintain odd parity against 1-Health Shrimps and 2-Health Lizards with First Strike Double by stalling from distance 2 when necessary.',
      'Use Scarecrow decoys, ranged Wands, Sleep, or Drain (Effect 25) before engaging multi-Health Frogs and Roosters.',
    ],
    traceIds: ['animal_traits_10_13_15', 'w2_modal_07_trashrod_restores_cloak_vs_firststrike_ghostdeath'],
  },
  {
    id: 16,
    kind: 'Trait',
    threat: 'Medium',
    namePt: 'Teleporte depois ataca.',
    nameEn: 'Teleports after attacking.',
    textPt: 'Teleporte depois ataca.',
    textEn: 'Teleports after attacking.',
    summary:
      'Teleports the Animal to a random unoccupied tile immediately after it attacks the Wizard in melee (including surviving Protect or Escape Cloak reflection).',
    explanation: [
      'After an Animal with Teleports After Attacking strikes the Wizard in melee, it moves to a uniformly chosen unoccupied tile on the 5×5 board. Because it relocates right after hitting, the Wizard cannot counterattack in melee on the next turn.',
      'This also triggers when the Animal attacks into an active Protect (Effect 45) shield or passive Escape Cloak (Artifact 7) and survives the reflected damage. If the reflected damage kills it, it dies on its tile without teleporting.',
    ],
    pseudocode: `after melee attack against Wizard:
  if actor survived (including Protect or Escape Cloak reflection)
     and has Trait 16 and !trait_drained:
    teleport actor to uniform random empty tile on 5x5 board
    // Ghosts run this during wave flush right after post-attack shuffle`,
    quirks: [
      'Triggers even when Protect (Effect 45) or Escape Cloak (Artifact 7) reflects the attack, provided the Animal survives the reflected damage.',
      'For Ghosts with Trait 16, the teleport runs during wave flush right after the Ghost’s deferred post-attack direction shuffle, before deferred deaths flush.',
      'Can separate a high-Health Frog or Rooster from the Wizard after one hit instead of letting it deal consecutive melee hits.',
    ],
    counterplay: [
      'Kill 1-Health holders on first strike so they never attack and teleport.',
      'Keep Finish Off (Effect 10) or ranged Wands available to eliminate injured Frogs or Roosters after they relocate.',
    ],
    traceIds: [
      'a8a_trait16_tp_after_attack',
      'a8b_trait16_tp_after_protect_survive',
      'a8c_trait16_tp_after_protect_kill',
      'w2_stk_24_tp_after_attack_cloak_and_ghost_shuffle_order',
    ],
  },
  {
    id: 17,
    kind: 'Trait',
    threat: 'Medium',
    namePt: 'Mais carga de varinha.',
    nameEn: 'Extra wand charge.',
    textPt: 'Mais carga de varinha.',
    textEn: 'Extra wand charge.',
    summary:
      'Gives each individual Animal of this species a second Charge on its Streak Wand before becoming drained.',
    explanation: [
      'Normally, an Animal with a Streak Wand fires once and becomes drained for the rest of its life. Extra Wand Charge grants two uses per individual Animal: the first cast increments its use counter, and the second cast drains the Wand.',
      'Like Wand Passes Through Walls, this trait does nothing until the same species also receives a Streak Wand upgrade, so it is inactive half the time when first unlocked.',
    ],
    pseudocode: `on firing Animal Wand:
  if actor has Trait 17 and !trait_drained
     and actor.ability_uses == 0:
    actor.ability_uses = 1 // 1 charge remaining
  else:
    actor.drained = true   // out of charges`,
    quirks: [
      'Completely inactive until the same species also receives a Streak Wand upgrade (0–9).',
      'Drain (Effect 25) still removes all remaining Wand Charges in one cast by setting `drained` to true immediately.',
      'High impact with off-LOS Wands such as Wand with Shrimp (#3) or Wand with Collection (#8), allowing one Animal to spawn two Shrimps or clear two Item lanes.',
    ],
    counterplay: [
      'Track both Charges before crossing a holder’s row or column; firing once does not make a Trait 17 caster safe.',
      'Kill or Drain double-charge holders early, especially when paired with Wand with Collection or Wand Discards Artifact.',
    ],
    traceIds: ['animal_wand0_attack_2nd'],
  },
  {
    id: 18,
    kind: 'Trait',
    threat: 'Low',
    namePt: 'Tímido.',
    nameEn: 'Shy.',
    textPt: 'Tímido.',
    textEn: 'Shy.',
    summary:
      'Prevents Animals of this species from stepping onto any tile open-adjacent to an opposing target, though they still attack if already adjacent.',
    explanation: [
      'A Shy Animal runs normal shortest-path pursuit, then checks whether its next tile is open-adjacent to an opposing target. If so, it cancels the step and stays on its current tile.',
      'Shy blocks only stepping into melee range. If the Wizard walks adjacent to a Shy Foe, or if it spawns or teleports adjacent, the adjacent melee check runs before movement and the Shy Foe still attacks.',
    ],
    pseudocode: `after shortest-path BFS finds next_step:
  if actor has Trait 18 and !trait_drained:
    if next_step is open-adjacent to any opposing target:
      cancel move and return Done // stays 2 steps away
  // Adjacent melee runs before BFS, so adjacent Shy Foes attack`,
    quirks: [
      'A Shy Foe still strikes in melee if you walk adjacent to it and do not kill it on that turn.',
      'Does not stop a Shy Foe from firing its Streak Wand. Pausing two tiles away often keeps it aligned to fire its Wand instead of closing to melee.',
      'Applies symmetrically to all opposing targets: Shy Foes refuse to step adjacent to the Wizard, Scarecrow, or Friends, and Friendly Shy Animals refuse to step adjacent to Foes.',
    ],
    counterplay: [
      'Walk past Shy Foes to collect Keys, Treasures, and Exits without fighting them.',
      'Soften Shy Lizards, Frogs, and Roosters with ranged Wands before stepping adjacent so you avoid taking a counterattack.',
    ],
    traceIds: ['animal_traits_11_12_18'],
  },
  {
    id: 19,
    kind: 'Trait',
    threat: 'Medium',
    namePt: 'Persegue para próxima zona.',
    nameEn: 'Follows to the next zone.',
    textPt: 'Persegue para próxima zona.',
    textEn: 'Follows to the next zone.',
    summary:
      'Carries every living undrained Animal of this species through Zone Exits, Secret Doors, and Zone 5 Victory into the next Zone or Game.',
    explanation: [
      'Normally, exiting a Zone leaves surviving Animals behind. With Follows to the Next Zone, every living, undrained on-board Animal of this species is added to the inter-Zone warp queue and placed in the next Zone nearest its previous coordinates.',
      'This carryover crosses Zone 5 Victory as well. Surviving followers from Zone 5 appear in Zone 1 of Game k+1, which can accumulate extra Foes across Games if left alive.',
    ],
    pseudocode: `on stepping through Exit Door or Secret Door:
  for each living on-board undrained Animal with Trait 19:
    append actor to warped_actors
    // carries into next Zone, Secret Room, or Game k+1 Zone 1
  on entering destination Zone:
    for each actor in warped_actors:
      place at nearest free tile (Manhattan dist) to saved pos`,
    quirks: [
      'Carries living on-board followers across Zone 5 Victory into Game k+1 Zone 1, and into the Secret Room through a Secret Door. Doorway-queued entering reinforcement Frogs are not carried.',
      'Applies to Friends as well. A charmed Trait 19 Ghost (Mask) or Frog (Frog Statue) follows the Wizard into future Zones and the next Game.',
      'Leaving an injured Trait 19 Rooster alive until a new 0/10 Zone lets you claim its Treasure drop under a reset 10-Treasure cap.',
    ],
    counterplay: [
      'Kill hostile Trait 19 Foes before exiting, especially in Zone 5, so they do not stack in later Zones or the next Game.',
      'If Trait 19 lands on Ghosts or Frogs, charming one creates a persistent multi-Zone Friend.',
    ],
    traceIds: ['animal_trait19_follow_next_zone', 'c4_zone5_exit_victory'],
  },
];

export function getAnimal(slug: string): AnimalEntry | undefined {
  return ANIMALS.find((a) => a.slug === slug);
}

export function getStreakUpgrade(id: number): StreakUpgradeEntry | undefined {
  return STREAK_UPGRADES.find((u) => u.id === id);
}
