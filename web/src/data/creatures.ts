import type { CreatureEntry, StreakUpgradeEntry } from './types';

export const CREATURES: readonly CreatureEntry[] = [
  {
    slug: 'wizard',
    animalId: null,
    spriteKey: 'wizard',
    namePt: 'O Bruxo',
    nameEn: 'The Wizard',
    role: 'Player',
    maxHp: 5,
    textPt:
      'Tens cinco varinhas mágicas mas não sabes o que elas fazem. Tenta descobrir seus efeitos e atravessar todas as cinco zonas. Toma os tesouros também se podes!',
    textEn:
      'You have five magic wands, but you do not know what they do. Try to discover their effects and cross all five zones. Take the treasures too if you can!',
    summary:
      'Your character on the 5×5 board, carrying five mysterious Wands, up to five Health, and any Artifacts earned along your Streak.',
    explanation: [
      'You play as the Wizard, starting every new Game at full 5 Health beside the Zone 1 Entrance Door. Each turn you either take one orthogonal step, bump an adjacent Animal for 1 melee damage, fire one charged Wand down an open lane, or activate the Artifact at the front of your tray.',
      'Your Health carries from Zone to Zone across a five-Zone Game and only resets to 5 when a brand-new Game begins. So do several subtle statuses: an armed Strong Right Arm strike and Toxic poison from a Streak Wand both travel with you through Zone Exits until triggered or cured.',
      'Survival in Cinco Paus revolves around action economy and information. Because every step or non-Instant cast lets every living Animal act and ticks the room closer to a reinforcement Frog, knowing when to walk, when to trade melee hits, and when to gamble on an unidentified Wand is the core craft of the game.',
    ],
    behaviorPseudocode: `on player Action:
  Move(dir):
    if rooted_wand >= 0: illegal (must cast any Wand to break Root)
    if stepping through Exit: leave Zone (Victory on Zone 5)
    if stepping through SecretDoor and keys >= 5: spend 5 Keys, enter Secret Room
    if adjacent tile holds an Animal:
      if awake Ghost and StrongRightArm inactive: Ghost flees 1 tile; Wizard steps in
      else: melee strike (lethal with StrongRightArm, else 1 dmg; wakes sleeping target)
    else: step onto tile, collect floor Item (Book reveal waits until after Animals), take Thorns
  Cast(wand, dir):
    clear Root; spend 1 Charge; trace Beam; run 5 Effect slots top-to-bottom
    if Instant and at least one living Animal remains: skip Animal phase & timer
  After player Action:
    auto-unlock Locks if locked Treasure is gone or reachable
    tick Wizard Toxic (every 10 actions -> 1 dmg)
    run Animal turn phase -> tick reinforcement counter -> check 5-Gem modal
    if Wizard is asleep: auto-run up to 5 Animal turns (wake early on HP loss)`,
    spawnProfile: {
      prose: [
        'In a fresh Game, the Wizard enters Zone 1 from the outer Entrance tile (the top-left doorway on a brand-new Streak, or directly opposite your previous Zone 5 Exit Door when continuing a Streak).',
        'Whenever you walk through an Exit Door or a Secret Door, you arrive in the next room on the tile directly opposite the doorway you left through. Every newly generated Animal in a Zone is guaranteed to spawn strictly more than two walking steps away from your starting tile.',
      ],
    },
    quirks: [
      'Strong Right Arm (from Effect 17 or any of the six Artifact Strong Arm upgrades) persists across Zone Exits within the same Game and lets you kill an awake, non-cornered Ghost outright on a melee bump instead of chasing it.',
      'Wizard Toxic from a Streak Wand ticks once every 10 player actions rather than every 5, carries through Zone Exits, and is cured completely by any Wizard heal — even if you are already at full 5 Health.',
      'Wizard Sleep from a Streak Wand runs up to 5 automatic Animal turns and only wakes you early if you actually lose Health. A Foe walking right next to you will not wake you up until it strikes.',
      'Walking onto a Book defers its random Effect reveal until after the Animal turn phase finishes, whereas picking up a Book via Collection, Teleport, or Long Hand reveals it immediately.',
      'Protect (Effect 45) stays armed across an Instant (Effect 44) skipped turn and reflects attacks during the very next Animal turn phase.',
    ],
    strategy: [
      'Track checkerboard parity whenever a Lizard or Frog is chasing you: on even graph distance, stalling one turn (such as firing a dud Wand Charge from two tiles away) hands you the first strike and reliably saves 1 Health.',
      'Avoid firing unknown Wands point-blank at Shrimps or Lizards when you have spare Health — meleeing them is strictly safer on average, while blind-firing Frogs and Roosters saves Health and reveals information.',
      'When your Health drops below 5, firing an unknown Wand toward the bottom wall becomes your safest empty-lane scout because it tests Earth Heal while avoiding West-wall Left Root.',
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
    maxHp: 5,
    textPt: 'Cria um Bruxo falso.',
    textEn: 'Creates a fake Wizard.',
    summary:
      'A 5-Health friendly decoy placed on any empty tile by the Scarecrow Artifact, drawing melee attacks and Streak Wands away from the Wizard.',
    explanation: [
      'Summoned by the Scarecrow Artifact (Artifact 5), the Scarecrow acts as a stationary "fake Wizard" with 5 Health. It never walks across the board, but hostile Animals treat it as a high-priority target — pathing toward it, waking from Sleep if it sits next to them, and choosing to strike it over you whenever they stand adjacent to both.',
      'Upgraded Scarecrows become far more than sponges. Four species upgrades let it automatically hit every adjacent Shrimp, Lizard, Frog, or Rooster for 1 damage each turn, Time Warp lets it follow you into later Zones and even into the next Game, and Retaliation punishes hostile Streak Wands that hit it.',
      'Be careful around your own beams and upgrades, though. Most offensive Wand Effects still hurt a Scarecrow, and its Explosion upgrade blasts all eight surrounding tiles when it falls — including diagonals, Friends, and the Wizard.',
    ],
    behaviorPseudocode: `on Friendly phase (after all Foes have acted):
  if poisoned: tick Toxic (every 5 turns -> 1 dmg & skip turn, even while asleep)
  if asleep: remain asleep (Friends never wake from proximity)
  if owning any of Upgrades 40..=43 (Attacks Shrimp / Lizard / Frog / Rooster):
    shuffle ai_dirs once
    for each open adjacent Foe whose species matches an owned attack upgrade:
      deal 1 melee damage (wakes target if asleep)
  never moves from its tile

on Scarecrow death:
  if owning Upgrade 45 (Explosion):
    deal 1 damage to EVERY actor in the 3x3 neighborhood (including Wizard & diagonals)`,
    spawnProfile: {
      prose: [
        'The Scarecrow never spawns naturally in a Zone. It only enters play when you activate the Scarecrow Artifact on an unoccupied tile.',
        'If your Scarecrow Artifact carries Upgrade 44 (Time Warp), any living Scarecrow on the board when you step through a Zone Exit automatically travels with you into the next Zone — and even crosses Zone 5 Victory into Game k+1 Zone 1, landing on the nearest free tile to its previous coordinates.',
      ],
    },
    quirks: [
      'Hostile Animals strictly prioritize meleeing an adjacent Scarecrow over meleeing an adjacent Wizard, and hostile Streak Wands treat a live Scarecrow as a valid decoy target alongside you.',
      'The Scarecrow is completely excluded from the Mushrooms Artifact (Artifact 6): you cannot target it, Mushrooms cannot chain through it, and Mushrooms Upgrade 54 (Heal) will not heal it.',
      'Upgrade 45 (Explosion) damages the entire 3×3 neighborhood around the dying Scarecrow — including diagonal tiles, Friendly Animals, and the Wizard.',
      'Upgrade 46 (Treasure) creates one extra Treasure on the Scarecrow tile strictly when you place it, never when it kills Animals or dies.',
      'Upgrade 47 (Retaliation) deals 1 damage back to the caster strictly when a hostile Streak Wand beam hits a live Scarecrow; it does nothing against melee attacks or while the Artifact sits unused.',
      'Because the Scarecrow counts as a fake Wizard, sleeping Foes wake up if placed next to it, and Effects that target all Animals (such as Attack, Explosion, Sleep, Toxic, and The Earthquake) affect it too.',
    ],
    strategy: [
      'Drop the Scarecrow right next to a dangerous melee Foe or into a hostile Streak Wand lane so it absorbs hits like Wand with Attack, Wand with Sleep, or Wand Discards Artifact harmlessly.',
      'If you have Upgrade 45 (Explosion), step at least two tiles away (remembering diagonals!) before the Scarecrow takes lethal damage.',
      'Pair Upgrade 44 (Time Warp) with species auto-attacks (40–43) to carry a reusable bodyguard from Zone to Zone and straight into the opening Zone of your next Streak Game.',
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
    maxHp: 1,
    textPt: 'Um crustáceo, delicioso para comer.',
    textEn: 'A crustacean, delicious to eat.',
    summary:
      'A fragile 1-Health pursuer that dies to a single melee bump, yet spawns more often than almost any other species and can be dangerous when upgraded during a Streak.',
    explanation: [
      'The Shrimp is the simplest and most abundant inhabitant of the dungeon. With only 1 Health and standard shortest-path pursuit, a single melee bump removes it cleanly without taking any damage in return — provided you get the first strike.',
      'Despite its fragility, the Shrimp plays two major strategic roles. First, wounded Wizards can turn Shrimps into free healing with Shrimp Cocktail (Effect 5), and Golden Wands love harvesting Shrimps for cheap extra Treasures. Second, because Shrimps appear right from Zone 1 and make up nearly a third of all natural spawns, any lethal Streak Upgrade assigned to Shrimps becomes an immediate run-defining threat.',
      'Shrimps are also the only species that can be conjured mid-Zone by Wand Effects: New Shrimp (Effect 15) and the hostile Streak upgrade Wand with Shrimp both create fresh 1-Health Shrimps at the end of a Beam.',
    ],
    behaviorPseudocode: `each Foe turn (when awake):
  if adjacent to Scarecrow or Wizard across an open edge:
    attack for 1 damage (2 on first hit with First Strike Double)
  else:
    run shortest-path BFS around walls, Locks, and allies toward nearest target
    step 1 tile along the shortest path (deferring if boxed in by unacted allies)`,
    spawnProfile: {
      prose: [
        'Shrimps are the most common early-game species, tied with Lizards as the most frequent regular spawns across a full five-Zone Game. Each Zone picks one of two fixed five-Animal waves with equal 50% probability, giving an average of 7.50 Shrimps per Game — more than three times as many as Roosters.',
        'Shrimps never appear naturally in the Secret Room, though you can still create them there with New Shrimp (Effect 15) or encounter them via a hostile Wand with Shrimp upgrade.',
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
      'Shrimp Cocktail (Effect 5) only kills Shrimps and heals you when your Health is below 5; at full 5 Health it does nothing and stays unrevealed.',
      'Because Shrimps have only 1 maximum Health, the Streak trait Eats Corpses to Heal (#12) is completely harmless on them — a Shrimp can never be injured while alive.',
      'Any newly created Shrimp from New Shrimp (Effect 15) or Wand with Shrimp (#3) skips its action on the turn it appears.',
      'A 1-Health Shrimp cannot benefit from Finish Off (Effect 10) because it is always at full Health, and Goliath (Effect 11) can never kill it since the Wizard always has at least 1 Health while alive.',
    ],
    strategy: [
      'Always melee an adjacent Shrimp instead of blind-firing an unidentified Wand at it: melee costs 0 Health and 0 Charges, whereas a blind cast risks a dud, Polymorphing the Shrimp into a tougher Animal, or Duplicate creating a second threat.',
      'If you have Shrimp Cocktail (Effect 5) or a Golden Wand, consider letting a harmless Shrimp walk closer before spending it — especially when wounded.',
      'During a Streak, always check the Shrimp slot first after every five wins. First Strike Double, Wand with Attack, or Wand with Sleep on Shrimps shows up in Zone 1 before any of your Wands are identified.',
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
    maxHp: 1,
    textPt: 'Uma alma maligna, foge quando ataca.',
    textEn: 'An evil soul; flees when attacked.',
    summary:
      'A slippery 1-Health spirit that flees one tile away whenever you bump it in melee unless it is cornered, asleep, or struck with Strong Right Arm.',
    explanation: [
      'At first glance a Ghost looks as fragile as a Shrimp, with just 1 Health and normal shortest-path pursuit. The twist happens when you try to melee it: instead of dying, an awake Ghost slips one tile away onto any open adjacent tile (other than where you came from), you step into the tile it vacated, and the Ghost skips its turn.',
      'To kill an awake Ghost with ordinary melee bumps, you must herd it into a dead end or pin it against walls and other Animals so it has nowhere left to flee. Once cornered, your next melee bump destroys it cleanly for 0 Health lost.',
      'Several effects override Ghost fleeing completely. Putting a Ghost to Sleep stops it from fleeing so a single melee bump kills it anywhere; an armed Strong Right Arm bypasses fleeing and kills a non-cornered Ghost in one strike; and Mask (Effect 6) turns hostile Ghosts into loyal Friends that hunt down other Foes — and kill other Ghosts directly without pushing them.',
    ],
    behaviorPseudocode: `when Wizard bumps an adjacent awake Ghost:
  if StrongRightArm is armed:
    consume StrongRightArm and kill Ghost immediately (bypasses flee!)
  else:
    shuffle ai_dirs and look for an open, unoccupied neighbor != Wizard tile
    if found: Ghost moves there and skips its turn; Wizard steps into Ghost's old tile
    else (cornered): kill Ghost in place

when Ghost attacks on its own turn:
  if target is Wizard or non-Ghost: deal 1 damage normally
  if Friendly Ghost attacks awake hostile Ghost (or vice versa):
    kill target Ghost directly without pushing!`,
    spawnProfile: {
      prose: [
        'Ghosts are uncommon in the opening two Zones, then spike sharply in Zone 3 and dominate the Secret Room. Across a standard five-Zone Game you encounter an average of 4.00 Ghosts, plus 2 or 3 more whenever you unlock a Secret Room.',
        'During a Streak, Ghosts can also appear anywhere on the board if another species rolls the Ghost when it dies (#10) trait.',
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
      'A Ghost can flee at most ONCE per turn: if a Ghost already fled earlier in the same turn (e.g. pushed by the Wizard or another Animal), a second melee bump on that same turn kills it directly without fleeing!',
      'A Ghost that fled earlier in the turn skips moving/attacking on its faction pass, but STILL ticks its Toxic poison counter (unlike newly spawned or duplicated Animals, which skip Toxic on their spawn turn).',
      'A sleeping Ghost cannot flee: bumping a sleeping Ghost in open space kills it immediately in one hit.',
      'Armed Strong Right Arm (Effect 17 or any Artifact Strong Arm upgrade) bypasses fleeing and kills an awake, non-cornered Ghost on contact.',
      'When a Friendly Ghost (charmed by Mask or Frog Statue Upgrade 33) attacks an awake hostile Ghost — or when a hostile Ghost attacks a Friendly Ghost — it kills the other Ghost directly without pushing it away.',
      'Charming a sleeping Ghost with Mask (Effect 6) makes it your Friend without waking it up, and sleeping Friends never wake from proximity.',
      'Bumping an awake Ghost away moves you onto its former tile, which immediately collects any floor Item sitting there and triggers any floor Thorns on that tile.',
      'Because a bumped Ghost skips its turn, chasing a Ghost in a straight line never lets it strike back — though you must watch out for other Foes moving while you chase it and for the reinforcement Frog timer ticking down.',
    ],
    strategy: [
      'Avoid wasting blind Wand Charges on a lone Ghost in open space; either herd it into a corner for a free melee kill or simply chase it out of your way while walking toward the Key or Exit.',
      'Whenever you reveal Mask (Effect 6), treasure it for Zone 3 and the Secret Room: a Friendly Ghost hunts down high-Health Frogs and Roosters and kills rival Ghosts cleanly in one hit.',
      'Remember that you can deliberately bump a Ghost to "push-step" forward into its tile for free momentum without taking a hit from it.',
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
    maxHp: 2,
    textPt: 'Um réptil perigoso e feroz.',
    textEn: 'A dangerous and fierce reptile.',
    summary:
      'A tough 2-Health melee pursuer that appears in nearly every Zone and punishes careless movement whenever you give up the first strike.',
    explanation: [
      'The Lizard is the backbone combat test of Cinco Paus. With 2 Health, it survives one melee hit and strikes back unless you have an answer — meaning a straight melee duel costs you 1 Health if you land the first blow, or 2 Health if you step into range on the wrong turn and let the Lizard hit first.',
      'Lizards are tied with Shrimps as the most frequent natural spawns in the game, showing up in pairs right from Zone 1 and peaking in Zone 2. That makes the Lizard the defining textbook case for checkerboard parity: watching whether a Lizard starts an odd or even number of steps away saves dozens of Health points across a Streak.',
      'Because Lizards carry 2 Health, they are also the earliest natural targets for Finish Off (Effect 10), Expensive Kill (Effect 48), and species-specific Lizard Death (Effect 7).',
    ],
    behaviorPseudocode: `each Foe turn (when awake):
  if adjacent to Scarecrow or Wizard across an open edge:
    attack for 1 damage (2 on first hit with First Strike Double)
  else:
    run shortest-path BFS toward nearest target
    step 1 tile along the shortest path (retrying if boxed in by unacted allies)`,
    spawnProfile: {
      prose: [
        'Lizards spawn early and often, averaging 7.50 appearances per five-Zone Game — identical to Shrimps and nearly four times as frequent as Roosters. You are guaranteed two Lizards in Zone 1 and either two or three in Zone 2.',
        'Their presence tapers off slightly in Zone 5 and the Secret Room to make room for Frogs, Ghosts, and Roosters.',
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
      'On an exact 50/50 board, Lizards spawn on unfavorable even parity about 46.5% of the time (slightly under half because the spawn rule excludes tiles within two steps of the Wizard).',
      'At 2 Health, a Lizard can be killed immediately by Expensive Kill (Effect 48), Lizard Death (Effect 7), or any 2-damage Effect such as revealed Password (Effect 4).',
      'If a Lizard survives one point of damage and drops to 1 Health, Finish Off (Effect 10) executes it, and a Streak Lizard with Eats Corpses to Heal (#12) will pause to heal on any bloodstain it stands on — even skipping an adjacent melee attack.',
    ],
    strategy: [
      'Whenever you have 2 or more Health and face a Lizard with unknown Wands, prefer meleeing it on favorable odd parity (losing exactly 1 Health) rather than blind-firing an unknown Wand, which loses more Health on average because of duds and backfires.',
      'The exception is when you are down to 1 Health: a melee trade is 100% fatal, while blind-firing an open-lane Wand gives roughly a 62% chance to survive the turn (avoid wall-backed blind shots at 1 Health because Explosion self-kills).',
      'If a Lizard is on unfavorable even parity two steps away, burn a harmless Wand Charge or non-Instant Artifact to stall one turn; forcing the Lizard to step next to you cuts the duel cost in half, from 2 Health down to 1.',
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
    maxHp: 3,
    textPt: 'Um anfíbio grande, segue você.',
    textEn: 'A large amphibian; follows you.',
    summary:
      'A heavy 3-Health pursuer that also arrives through doorways as the game’s escalating anti-stall reinforcement whenever you linger too long in a Zone.',
    explanation: [
      'The Frog is where Cinco Paus shifts from casual melee brawls to true Wand tactics. Fighting a 3-Health Frog head-on costs 2 Health even when you get the first strike — and 3 Health if it strikes first — making blind-firing an unidentified Wand statistically better than trading blows.',
      'Beyond natural Zone waves, Frogs serve as the dungeon’s clock. Every Zone starts with an invisible 24-action countdown. When that counter hits zero, an extra Frog appears in the Entrance doorway and steps onto the board on the following turn; subsequent Frogs arrive faster and faster — after 20, 15, 10, and then every 5 actions — until you leave the room.',
      'Because Frogs are both sturdy and common from Zone 3 onward, turning one into an ally with the Frog Statue Artifact (Artifact 4) gives you a durable 3-Health bruiser that can clear entire rooms for you.',
    ],
    behaviorPseudocode: `each Foe turn (when awake):
  if standing off-board in doorway (newly spawned reinforcement):
    if doorway tile is unoccupied: step onto board (triggering Thorns if present)
    return Done
  if adjacent to Scarecrow or Wizard: attack for 1 damage
  else: run shortest-path BFS toward nearest target and step 1 tile

anti-stall reinforcement schedule (per Zone):
  starts at action_counter = 24 (25 upon entering Secret Room, then 24 once modal closes)
  on each tick 1 -> 0:
    spawn entering Frog at Entrance tile (or at Exit tile if Entrance already has one queued)
    next countdown = max(5, 25 - 5 * reinforcements_spawned)  // 20, 15, 10, 5, 5...`,
    spawnProfile: {
      prose: [
        'Frogs never appear in Zone 1’s initial wave and are rare in Zone 2, then become a staple threat in Zones 3 through 5 and the Secret Room. Across a five-Zone Game you see an average of 4.00 wave Frogs plus 1 guaranteed Frog in the Secret Room.',
        'In addition, any Zone where you spend 24 or more non-Instant actions begins spawning reinforcement Frogs at the doorway on an accelerating 24 → 20 → 15 → 10 → 5 schedule — making winding Zone 2 and Secret Room layouts especially prone to extra Frogs.',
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
      'Despite its official description ("follows you"), a Frog uses the exact same shortest-path AI as every other Animal; the line playfully alludes to reinforcement Frogs walking in behind you through the doorway.',
      'If a reinforcement Frog is already waiting in a blocked Entrance doorway when the next reinforcement timer expires, the second reinforcement Frog spawns in the Exit doorway instead.',
      'An entering reinforcement Frog is off-board until it steps onto its doorway tile, so Wand Effects, Earthquake, and Artifacts cannot hit it until the turn it enters.',
      'Stepping onto Thorns right on the Entrance tile immediately damages an entering reinforcement Frog on the turn it steps in — and can even trigger Golden if that Wand had Effect 39.',
      'Charming a sleeping Frog with Frog Statue (Artifact 4) converts it into a Friend without waking it up.',
    ],
    strategy: [
      'Blind-firing an unidentified Wand at a Frog beats meleeing it in expected Health saved, especially when the Frog has a wall directly behind it (turning on Exact Target) or sits along an East-facing lane (testing Strong Right Arm).',
      'Watch the 24-action clock closely in Zone 2 and the Secret Room, where dense walls often push a full Key-to-Treasure-to-Exit tour close to 20 walking steps.',
      'When you have Frog Statue (Artifact 4), converting a full-Health Frog early in a Zone turns a 2-Health liability into a bodyguard that can kill Shrimps and Lizards for you.',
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
    maxHp: 4,
    textPt: 'Um pássaro real, tem tesouro.',
    textEn: 'A royal bird; carries treasure.',
    summary:
      'A 4-Health late-game heavyweight that drops a free Treasure when killed, as long as its tile is clear and the Zone’s 10-Treasure cap has not been reached.',
    explanation: [
      'The Rooster is the toughest and most rewarding Animal in the dungeon. Standing at 4 Health, fighting a Rooster purely in melee costs 3 Health even with first strike — a steep price that makes Wands, Artifacts, and status effects dramatically more efficient.',
      'Every Rooster carries a Treasure drawn from the shuffled extra-Treasure bag (Gem, Potion, Book, or Chest), which drops onto the floor wherever it dies. Because Roosters appear late in each Game (Zones 4 and 5) and in the Secret Room, deciding whether to kill a Rooster for loot, Duplicate it for extra drops, or Time Warp it into a safer Zone is one of the defining decisions of high-score play.',
      'Roosters are also the safest targets in the entire game for blind-firing unknown Wands: because 4 Health is the highest Animal Health pool, Polymorph can only ever turn a Rooster into a weaker species!',
    ],
    behaviorPseudocode: `each Foe turn (when awake):
  if adjacent to Scarecrow or Wizard: attack for 1 damage
  else: run shortest-path BFS toward nearest target and step 1 tile

on Rooster death at pos:
  if extra_treasures_spawned < 10 and no floor Item is already at pos:
    pop next Treasure from extra_deck (Gem / Potion / Book / Chest)
    place it at pos and increment extra_treasures_spawned += 1
  splatter blood at pos`,
    spawnProfile: {
      prose: [
        'Roosters never appear in Zones 1, 2, or 3. In a regular five-Zone Game you encounter either 1 Rooster (25% chance), 2 Roosters (50% chance), or 3 Roosters (25% chance) across Zones 4 and 5, for an exact average of 2.00 Roosters per Game.',
        'Every Secret Room also guarantees exactly 1 Rooster in both of its possible waves.',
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
      'A Rooster’s Treasure drop shares the Zone’s global 10-extra-Treasure cap: if you have already spawned 10 extra Treasures in the current Zone, killing a Rooster drops nothing.',
      'If a Rooster dies while standing on top of an existing floor Item, its drop is lost — with one famous exception: Long Hand Upgrade 8 (Rooster Death) lifts the existing Item off the tile first, kills the Rooster so its Treasure drops cleanly, and collects both Items at once!',
      'Rooster Death (Effect 9) is specifically excluded from the Golden unlock list during Forget re-rolls, because Roosters already drop a Treasure on death.',
      'Polymorphing a damaged Rooster preserves the damage it has already taken — so a Rooster that has taken 2 damage dies instantly if Polymorphed into a 1-Health Shrimp, 1-Health Ghost, or 2-Health Lizard (and will NOT drop a Rooster Treasure since it is no longer a Rooster!).',
      'Killing a Rooster with a Golden (Effect 39) Wand still drops only ONE Treasure, not two.',
    ],
    strategy: [
      'Always blind-fire unidentified Wands at Roosters instead of meleeing them: you save over a third of a Health point on average, collect huge Wand information, and face 0% risk of Polymorphing the Rooster into something stronger.',
      'Before killing a Rooster, check both the tile under its feet (make sure it is not standing on an Item) and your Zone’s 10-Treasure cap. If the Zone is already capped at 10, Time Warp the Rooster into the next Zone to claim its drop under a fresh cap!',
      'During a Streak, Roosters spawn far less often than Shrimps or Lizards (2.0 vs 7.5 per Game), so a nasty Streak Upgrade landing on Roosters is much kinder than the same upgrade landing on Shrimps.',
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
      'Fires a straight beam that deals 1 damage to every Actor on the beam whenever an opposing target stands in line of sight.',
    explanation: [
      'An Animal with Wand with Attack gains a single-use ranged laser (or two uses if the same species also carries Extra Wand Charge). During the pre-movement Pass 0 Wand phase, it checks all four cardinal lines of sight; if an opposing target (the Wizard, a Friend, or a live Scarecrow) stands along an unobstructed row or column, it fires immediately and deals 1 damage.',
      'Crucially, adjacent open melee still takes priority over firing the Wand — AND the beam hits EVERY non-entering Actor along its path, including the caster’s own allies! You can bait a ranged Foe into shooting straight through its own teammates standing between you.',
    ],
    pseudocode: `if awake and !wand_drained and not open-adjacent to a melee target:
  for dir in shuffled(ai_dirs):
    beam = trace_straight_beam(pos, dir, pierce_walls = has_trait(14))
    if beam contains any opposing target:
      spend 1 Animal Wand charge
      for every non-entering Actor on beam (including allies!):
        deal 1 damage (triggers Scarecrow Retaliation if Scarecrow hit)
      end turn`,
    quirks: [
      'Protect (Effect 45) and Escape Cloak (Artifact 7) only reflect adjacent melee attacks — they do NOT block or reflect Wand with Attack.',
      'Friendly fire is real: Wand with Attack damages EVERY Actor standing on the beam, including other Foes (verified live in P0_3_wandattack_ally).',
      'If the caster is already standing open-adjacent to you (or a Scarecrow or Friend), it chooses melee instead of firing its Wand, saving its Wand charge for later.',
      'A live Scarecrow hit by the beam triggers Scarecrow Upgrade 47 (Retaliation) for 1 damage back to the caster.',
    ],
    counterplay: [
      'Stay off shared rows and columns with undrained holders, especially in open Zone 1 rooms where there are few inner walls for cover.',
      'Stepping directly adjacent to a 1-Health holder like a Shrimp lets you kill it before it ever gets a turn to shoot, and Drain (Effect 25) strips the Wand permanently.',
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
      'Fires down any lane containing an injured ally to heal every actor on the beam by 1 Health — including the Wizard if you stand in the path.',
    explanation: [
      'Unlike most Animal Wands, Wand with Heal does not care where the Wizard is standing. Whenever an undrained holder sees an injured teammate along any straight cardinal lane, it fires immediately to restore 1 Health to every actor on that beam.',
      'It never fires just to heal itself, and it will not waste its shot on teammates that are already at full Health. Because the healing applies indiscriminately to everyone on the line, positioning yourself between the caster and an injured Foe gives you a free heal — and even cures Wizard Toxic!',
    ],
    pseudocode: `if awake and undrained and not adjacent to a melee target:
  for dir in shuffled(ai_dirs):
    beam = trace_straight_beam(pos, dir, pierce_walls = has_trait(14))
    if beam contains an injured OR poisoned same-faction Animal:
      spend 1 Animal Wand charge
      for EVERY non-entering actor on beam:
        heal_actor(actor, 1)   // +1 HP (capped at max) AND cures Toxic on ANY actor!
      end turn`,
    quirks: [
      'Fires completely off-LOS whenever an injured or poisoned teammate lines up with the caster.',
      'Never triggers solely for self-healing or for healthy, non-poisoned teammates.',
      'Healing universally cures Toxic on EVERY actor — Wizard, Animals, and Scarecrows alike (even if the Wizard was already at 5 Health).',
      'Healing a sleeping ally does NOT wake it up.',
    ],
    counterplay: [
      'Finish off wounded Lizards, Frogs, and Roosters in one burst instead of leaving them injured in a healer’s row or column.',
      'If you are poisoned or missing Health, you can deliberately step onto the line between a wounded Foe and a Wand with Heal caster to steal a free heal.',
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
      'Fires a beam that poisons the Wizard (or a Scarecrow), dealing 1 damage to the Wizard every 10 actions until cured by any heal.',
    explanation: [
      'Wand with Toxic fires whenever you or a live Scarecrow step into straight-line view of an undrained caster. While it deals no immediate damage on impact, it inflicts a stubborn Toxic status on the Wizard that ticks down across your turns and deals 1 damage on every tenth action.',
      'Wizard poison behaves quite differently from Animal poison: instead of ticking every 5 actions, it ticks every 10 actions, and it stays on you even when you walk through a Zone Exit into the next Zone. Fortunately, any Wizard heal wipes it away completely.',
    ],
    pseudocode: `on hit:
  for every non-entering Actor on beam (including allies!):
    actor.poisoned = true; actor.toxic_counter = 0   // 10 actions on Wizard, 5 turns on Animals/Scarecrow

each player Action (after Move or Cast):
  if Wizard.poisoned:
    if Wizard.toxic_counter == 9:
      Wizard.toxic_counter = 0; Wizard.hp -= 1
    else:
      Wizard.toxic_counter += 1`,
    quirks: [
      'Wizard Toxic ticks every 10 non-Instant player actions (including Moves, regular Wand casts, and non-Instant Artifacts — skipped on Instant casts/Artifacts), whereas Animal and Scarecrow Toxic tick every 5 turns.',
      'Poison persists across Zone Exits and Secret Door entries until you heal or finish the five-Zone Game.',
      'ANY heal cures Toxic immediately on ANY actor (Wizard, Animal, or Scarecrow) — Potions, Earth Heal, Shrimp Cocktail, Artifact Heal upgrades, Mushrooms Upgrade 54, Eat Corpses, or Wand with Heal!',
      'A Friendly caster with Wand with Toxic (or Wand Attack / Sleep / Teleport) refuses to fire down any beam that also contains the Wizard.',
    ],
    counterplay: [
      'Remember that you do not need to be missing Health to cure Toxic: walking over a Potion or firing an Earth Heal Wand at 5 Health cleanses the poison cleanly.',
      'If you have no heal available, rush the remaining Zone Exits before the 10-action counter ticks multiple times, because winning Zone 5 resets your Wizard state for the next Game.',
    ],
    traceIds: [
      'a2_wand2_toxic_hit',
      'a2b_wizard_toxic_zone_exit',
      'a2c_wizard_toxic_period_15moves',
      'a2d_wizard_toxic_potion',
      'a2e_wizard_toxic_earth_heal',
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
      'Fires down an open lane even without seeing the Wizard, summoning a fresh hostile 1-Health Shrimp on the beam’s final tile.',
    explanation: [
      'Wand with Shrimp is one of the three Animal Wands that acts completely off line of sight. As long as an undrained caster is not already adjacent to a melee target, it picks the first cardinal beam whose final tile is empty and spawns a brand-new 1-Health Shrimp there.',
      'Because this requires no sightline to you, upgraded Animals frequently summon Shrimps on Turn 1 from across the room — adding bodies to body-block corridors and making any Shrimp Streak Upgrades even more prominent.',
    ],
    pseudocode: `if awake and undrained and not adjacent to a melee target:
  for dir in shuffled(ai_dirs):
    beam = trace_straight_beam(pos, dir, pierce_walls = has_trait(14))
    if beam is non-empty and beam.last_tile has no Actor:
      spend 1 Animal Wand charge
      spawn hostile Shrimp at beam.last_tile (skips its spawn turn)
      end turn`,
    quirks: [
      'Fires completely off-LOS — even on Turn 1 behind walls — whenever any cardinal beam ends on an unoccupied tile.',
      'The newly spawned Shrimp cannot act on the turn it appears.',
      'Can turn into a generous farming tool if you hold Golden (Effect 39), Shrimp Cocktail (Effect 5), or Mushrooms Upgrade 53 (Treasure of Five).',
    ],
    counterplay: [
      'If the Shrimp species itself carries a scary Streak Upgrade like First Strike Double or Wand with Sleep, prioritize eliminating or Draining Wand with Shrimp casters before they multiply that threat.',
      'Otherwise, treat extra 1-Health Shrimps calmly as free melee kills, heal fuel for Shrimp Cocktail, or extra bodies for Golden drops.',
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
      'Fires a beam that puts the Wizard to sleep for up to 5 automatic Animal turns, waking you early only if you actually lose Health.',
    explanation: [
      'Wand with Sleep is one of the most dangerous Streak Upgrades in the game. When an undrained caster spots you along an open row or column, its beam knocks the Wizard out cold. At the end of that turn, the game automatically plays up to 5 full Animal turns in a row while you cannot move or cast.',
      'Each skipped turn also advances the Zone’s reinforcement counter by 1, bringing reinforcement Frogs up to five turns closer. Unlike sleeping Foe Animals, the Wizard does NOT wake up merely because an Animal walks adjacent — you only wake up early once an attack or hazard actually reduces your Health.',
    ],
    pseudocode: `on hit:
  for every non-entering Actor on beam (including allies!):
    actor.asleep = true

at end of turn (resolve_wizard_sleep):
  repeat up to 5 times:
    if Game already over: break
    hp_before = Wizard.hp
    run_animal_phase()
    tick_action_counter()
    if Wizard.hp < hp_before: break   // wakes ONLY on actual HP loss!
  Wizard.asleep = false`,
    quirks: [
      'Unlike sleeping Animals, the Wizard does NOT wake up when an Animal walks next to them: in live trace a3b_wand4_sleep_wake_on_hit, a Rooster walked right up adjacent to the sleeping Wizard and the Wizard stayed asleep until the Rooster dealt melee damage on the next turn. When the Wizard finally wakes up, any open-adjacent sleeping Foes also wake up!',
      'Friendly fire applies here too: Wand with Sleep puts EVERY non-entering Actor on its beam to sleep — including other Foes standing in front of you (verified live in P0_6_wandsleep_ally)!',
      'If no Foe can reach you while you sleep — for example, when shot through walls by a Wand Passes Through Walls caster — you sleep through all 5 turns and lose 5 full ticks on the reinforcement Frog clock.',
      'Adjacent melee still beats Pass 0 Wand with Sleep, so a caster standing right next to you will punch you instead of putting you to sleep.',
    ],
    counterplay: [
      'Treat Wand with Sleep lines as lethal danger whenever multiple Foes are nearby: waking up only after taking a hit can still expose you to several adjacent hits during the same Animal phase.',
      'Use walls, Scarecrow decoys, Drain (Effect 25), or Sleep/Teleport Wands to neutralize casters before crossing their row or column.',
    ],
    traceIds: [
      'a3a_wand4_sleep_walled_full',
      'a3b_wand4_sleep_wake_on_hit',
      'a3c_wand4_sleep_after_wake_move',
      'd_bonus_adj_hostile_wandsleep',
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
      'Fires a beam that makes the Wizard forget one Wand Effect — hiding it again and replacing it with a freshly rolled Effect (chosen by the column and row of the tile you are standing on).',
    explanation: [
      'Just like your own Identify (Effect 46) and Forget (Effect 47) Wand Effects, Wand with Forget maps the 5×5 board directly onto your five Wands and their five Effect slots: the column you stand in selects Wands 1 through 5 from left to right, and the row you stand in selects Slots 1 through 5 from top to bottom.',
      'When an undrained caster hits you with this beam, that exact Wand slot is replaced with a newly rolled legal Effect (respecting the Wand’s HardBan and SoftBan rules) and turned face-down again so you no longer know what sits there.',
    ],
    pseudocode: `on hit:
  if Wizard on beam:
    (wx, wy) = (Wizard.x, Wizard.y)   // column = Wand 0..4, row = Slot 0..4
    next_effect = sample_slot(rng, wands[wx].slots, wy, has_upgraded_animals)
    wands[wx].slots[wy] = { effect: next_effect, revealed: false }`,
    quirks: [
      'Because the board column and row determine which slot gets overwritten, you can deliberately bait this beam while standing on a tile that maps to a useless or harmful slot (like Left Root or New Shrimp) to re-roll it for free!',
      'Only fires when the Wizard is standing on an ALREADY REVEALED slot (if the slot at your feet is still hidden, the caster refuses to fire Wand with Forget).',
      'The replacement roll uses the same sample_slot rule as player Forget, so Golden (Effect 39) can only appear in slots 0–3 if slot 4 holds one of the 19 unlock effects.',
      'Never affects your sixth Personal Wand (wands[5]), since the board only has five columns.',
    ],
    counterplay: [
      'Never cross a Wand with Forget sightline while standing on coordinates that map to your best revealed slots (such as Duplicate, Golden, Instant, or Attack).',
      'Conversely, if one of your Wands has a terrible revealed Effect in column x, row y, standing on tile (x, y) turns this hostile Wand into a free re-roll.',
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
      'Fires a beam that roots the Wizard in place, preventing all movement until you cast any Wand.',
    explanation: [
      'When an undrained Wand with Root caster hits you along a straight line, your feet lock to the floor just as if you had triggered Left Root (Effect 19). While rooted, you cannot walk in any direction, melee-bump adjacent Animals, or step through an Exit or Secret Door.',
      'Casting any charged Wand (including your Personal Wand) immediately breaks the Root and restores normal movement.',
    ],
    pseudocode: `on hit:
  if Wizard on beam:
    Wizard.rooted_wand = 50 + caster_species

while Wizard.rooted_wand >= 0:
  Move actions are illegal (cannot walk, melee, or exit)
  casting any Wand (0..=5) resets Wizard.rooted_wand = -1`,
    quirks: [
      'Only fires when at least one of your five active Wands (wands[0..5]) still has Charges > 0 — if all five active Wands are empty, Wand with Root will not fire!',
      'Using most non-Personal-Wand Artifacts does NOT clear Root — casting any Wand OR swapping positions with Permutation Sphere (Artifact 3) immediately clears Root!',
      'Does not root a Scarecrow if it only hits the Scarecrow.',
    ],
    counterplay: [
      'Keep at least one spare Wand Charge in reserve when entering a Zone with Wand with Root so you can never be pinned down with empty Wands.',
      'Treat Root as a mild tax when you still have useful Wands to cast, and break it with an Instant Wand or productive combat shot rather than a wasted cast.',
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
      'Fires a beam that teleports every Actor and floor Item along its path to random tiles away from the beam and the caster.',
    explanation: [
      'Whenever you or a live Scarecrow enter straight-line sight of a Wand with Teleport holder, it sweeps the entire beam tile by tile from the caster outward. Every Actor on that beam — you, other Animals, and Scarecrows — gets whisked to a random empty tile that is neither on the beam nor orthogonally adjacent to the caster.',
      'Every floor Item caught in the same beam is also teleported to a random unoccupied tile not adjacent to the caster, which can even pull a locked Treasure straight out of its purple Locks!',
    ],
    pseudocode: `on hit:
  // scanned_tiles = union of all beams traced across ai_dirs up to and including the fired direction
  forbidden_actors = scanned_tiles | caster_tile | orthogonal_neighbors(caster)
  for tile in beam_tiles (nearest to farthest):
    if Actor at tile:
      teleport Actor to uniform random unoccupied tile outside forbidden_actors
    if Item at tile:
      teleport Item to uniform random empty-item tile outside scanned_tiles`,
    quirks: [
      'Can never drop you directly next to the caster, though it CAN drop you right next to a different hostile Animal waiting elsewhere in the room.',
      'If the beam crosses the Zone’s locked Treasure and teleports it out of its cage, the purple Locks will automatically open on the very next auto-unlock check — saving you the Key!',
      'Landing on a floor Item or floor Thorns via Wand with Teleport DOES immediately resolve it — teleporting the Wizard onto a Potion/Key/Thorns collects the Item and triggers the Thorns immediately, and teleporting an Animal onto Thorns damages it right away!',
    ],
    counterplay: [
      'Be wary of crossing its sightline when your Health is low and multiple other Foes are scattered across the board, since a random landing tile can drop you into a trap.',
      'If the locked Treasure sits in the same lane as you, baiting Wand with Teleport can actually free the Treasure for you without spending the Zone’s Key.',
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
      'Fires down any lane containing a floor Item — even without seeing the Wizard — permanently destroying every Item on the beam.',
    explanation: [
      'Wand with Collection is a score-runner’s nightmare and fires completely off line of sight. Whenever an undrained holder aligns horizontally or vertically with any floor Item — whether a Key, Gem, Potion, Book, or 5-point Chest — it immediately fires and erases every Item along that beam.',
      'If one of the destroyed Items happens to be a Potion, the caster heals 1 Health (up to its maximum). And if it destroys the Zone’s locked Treasure, all purple Locks in the Zone immediately spring open.',
    ],
    pseudocode: `if awake and undrained and not adjacent to a melee target:
  for dir in shuffled(ai_dirs):
    beam = trace_straight_beam(pos, dir, pierce_walls = has_trait(14))
    if beam contains any floor Item:
      spend 1 Animal Wand charge
      for each Item on beam:
        destroy Item permanently
        if Item is Potion: caster.hp = min(caster.hp + 1, caster.max_hp)
      auto_unlock_if_treasure_gone()
      end turn`,
    quirks: [
      'Fires completely off-LOS, so a hostile caster can erase a Chest, Gem, or Key on Turn 1 — and eating a Potion heals the caster +1 Health AND cures its Toxic!',
      'If a FRIENDLY Animal (charmed via Mask or Frog Statue) casts Wand with Collection, it collects every Item on the beam FOR THE WIZARD — awarding Score, Gems, Potions, Books, and Keys directly to you!',
      'If it destroys the Zone’s locked Treasure (possible when paired with Trait #14 Wand Passes Through Walls, or once Locks open), it unlocks all purple Locks at the end of the turn — turning the remaining Key into a free Secret Door Key!',
      'It can also destroy the Zone’s Key, forcing you to either skip the locked Treasure or bypass the Locks with Demolition, Collection, Teleport, or Long Hand.',
    ],
    counterplay: [
      'During a Streak with Wand with Collection, grab high-value Chests, Gems, and Keys immediately — or stash a duplicated Chest into the next Zone with Time Warp before an undrained holder lines up with it.',
      'Keep in mind that a Wand with Collection holder lined up with a Key will prioritize grabbing the Key over chasing you, effectively wasting its own turn if you did not need that Item.',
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
      'Fires a beam that immediately discards your active front Artifact for the rest of the current Game.',
    explanation: [
      'Wand Discards Artifact threatens your meta-progression toolkit directly. Whenever an undrained holder spots you along a straight cardinal lane, its beam pops the Artifact currently sitting at the front of your active tray so you cannot use it for the rest of this five-Zone Game.',
      'The loss is temporary rather than permanent: discarded Artifacts return at the start of the next Game in your Streak, and Trash Rod (Artifact 9) can still pull a discarded Artifact right back into your active tray during the current Game.',
    ],
    pseudocode: `on hit:
  if Wizard on beam:
    pop_front(active_artifacts)   // discards active[0] for this Game
    if PersonalWand is now at active[0]:
      trigger PersonalWand front-of-tray Effect reveal`,
    quirks: [
      'Only fires when your active Artifact tray is non-empty! If Personal Wand sits at active[0] with more than 1 Charge, it strips 1 Charge instead of discarding the entire Wand immediately (discarding it only when charges hit 0).',
      'Does NOT delete the Artifact from your Streak; it shuffles back in on your next Game and remains eligible for Trash Rod.',
      'If a Scarecrow baits the shot without the Wizard on the beam, no Artifact is discarded — and Scarecrow Upgrade 47 (Retaliation) still hits the caster back!',
      'If discarding your front Artifact slides Personal Wand into the front slot, Personal Wand immediately performs its slot-reveal draw.',
    ],
    counterplay: [
      'Never step into line of sight while a high-value Artifact (such as Mushrooms, Long Hand, Escape Cloak, or Personal Wand) sits at the front of your tray.',
      'Use Swap upgrades (Trocar), a Scarecrow decoy, or simply spend a low-priority front Artifact before crossing an undrained caster’s row or column.',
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
      'Whenever an Animal of this species dies (unless its Trait is Drained), a 1-Health Ghost of the same alignment spawns in its place.',
    explanation: [
      'Every Animal of this species whose Trait has not been Drained leaves behind a brand-new 1-Health Ghost on the exact tile where it died, preserving its alignment (a dying Foe spawns a hostile Ghost; a dying Friend spawns a Friendly Ghost). The replacement Ghost does not act on the turn it spawns, giving you a brief window before it starts moving.',
      'On high-frequency species like Shrimp or Lizard, this trait effectively doubles the number of bodies you must clear across every Zone — and if the Ghost species itself happens to roll this trait, killing a Ghost spawns another Ghost until you stop the cycle with Drain, Mask, Polymorph, or Time Warp.',
    ],
    pseudocode: `on Animal death at pos:
  if not actor.trait_drained and species has Trait 10 and pos has no Actor:
    spawn Ghost at pos with friendly = dying_actor.friendly
    add spawned Ghost to skip_mask (skips this turn AND later slots of same Wand cast)`,
    quirks: [
      'The freshly spawned Ghost is protected from later Effect slots on the same Wand cast — for example, a Wand with Attack above Mask will kill the host and spawn the Ghost, but Mask will NOT charm that newly spawned Ghost on the same cast.',
      'If the Ghost species itself receives Trait 10, each un-drained Ghost spawns a replacement Ghost on death — creating an endless Ghost loop (and a Golden Treasure printer up to the 10-cap!) until you use Drain, Mask, Polymorph, or Time Warp.',
      'Drain (Effect 25) strips Trait 10 cleanly so the Animal dies without spawning a Ghost.',
    ],
    counterplay: [
      'Keep Mask (Effect 6) and Drain (Effect 25) in high regard: Mask turns the spawned Ghosts into a friendly army that wipes out other Ghosts directly without pushing them.',
      'When fighting melee, remember that the newly spawned Ghost cannot act on its spawn turn, so you can immediately bump it out of your way or into a corner on the next turn.',
    ],
    traceIds: ['animal_traits_10_13_15'],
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
      'Lets Animals of this species walk straight through inner Walls and purple Locks, while melee attacks still strictly require an open edge.',
    explanation: [
      'Can Pass Through Walls transforms how a Zone’s layout works. Normally, inner walls and purple Locks funnel Animals around predictable corridors. With this trait active, the affected species walks straight through every interior Wall and Lock when pathfinding and moving (with a subtle tie-break preference for wall-phasing routes at equal distance).',
      'Crucially, however, melee attacks STILL strictly require an open edge: a wall-phasing Animal standing directly across a solid inner Wall or purple Lock from you CANNOT strike through the barrier and must step through or around it first. They also cannot walk off the 5×5 outer border, and the trait does not let their Streak Wand beams pass through walls — that requires Trait #14 (Wand Passes Through Walls).',
    ],
    pseudocode: `movement_edge_passable(pos, dir):
  if pos.step(dir) is out of bounds: return false
  if actor has Trait 11 (and !trait_drained): return true   // moves through inner Walls & Locks!
  return edge_wall(pos, dir) == Open

melee_edge_passable(pos, dir):
  return edge_wall(pos, dir) == Open   // melee ALWAYS requires an Open edge!`,
    quirks: [
      'Wall-phasing Foes CANNOT melee attack across a solid inner Wall or purple Lock — standing across a wall buys you one safe turn while they phase onto an open-adjacent tile (verified live in z4_ai_16 and fac_14)!',
      'Wall-phasing Ghosts CAN flee straight through interior Walls and purple Locks when bumped by the Wizard or an opposing Animal!',
      'Because melee requires an open edge, Escape Cloak (Artifact 7) also only counts open-adjacent attacking Foes.',
      'Does NOT allow the Wizard to walk or melee back through the wall — you must step around the wall or break it with Demolition, Penetration, or Explosion.',
    ],
    counterplay: [
      'Use inner walls to manipulate parity and steal a tempo turn: a wall-phasing Foe adjacent across a wall must step through or around instead of hitting you immediately.',
      'Remember that you can still use checkerboard parity against them: because they move one orthogonal tile at a time just like normal Animals, their parity obeys the exact same rule.',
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
      'If an injured Animal of this species starts its turn standing on a bloodstain, it eats the blood to heal 1 Health and skips its movement and attack.',
    explanation: [
      'Eats Corpses to Heal sounds intimidating, but in practice it is one of the gentlest — and most exploitable — Streak traits. Whenever an injured holder starts its turn already standing on a bloodstained tile, it wipes the blood clean, recovers 1 Health, and ends its turn immediately.',
      'It never goes out of its way to walk toward bloodstains, and it never eats blood while at full Health. Best of all, eating blood is checked BEFORE adjacent melee attacks, so an injured Animal on blood will pause to eat instead of hitting you!',
    ],
    pseudocode: `at start of Animal turn (step 2b — BEFORE adjacent melee check!):
  if actor has Trait 12 (not drained) and tile.blood > 0 and actor.hp < actor.max_hp:
    tile.blood = 0
    actor.hp += 1
    return Done   // skips both attack and movement (0 RNG draws)`,
    quirks: [
      'Checked before adjacent melee attacks: an injured Frog or Rooster standing right next to you on a bloodstain eats the blood (+1 Health AND cures Toxic!) and skips its strike, even if that strike would have killed you!',
      'Completely harmless on 1-Health species (Shrimp and Ghost), since they can never be alive while below maximum Health.',
      'Never detours off its normal shortest-path chase to seek blood, and never consumes blood at full Health.',
      'Eating a bloodstain erases the stain cleanly, which can remove setup tiles for Blood (Effect 14).',
    ],
    counterplay: [
      'Kill a fragile Foe next to a wounded Frog or Rooster to splatter blood beneath its feet, forcing it to waste its attack eating the blood instead of hitting you.',
      'When fighting a multi-Health holder on clean tiles, finish it cleanly before it walks across earlier corpses.',
    ],
    traceIds: [
      'a1a_eat_corpses_live_kill_same_turn',
      'a1e_eat_corpses_vs_adjacent_melee',
      'a1f_eat_corpses_full_hp',
      'a1g_eat_corpses_offpath_blood',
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
      'Forces every Wand Beam (both player Wands AND Animal Streak Wands!) that touches this Animal to terminate on its tile without continuing further.',
    explanation: [
      'Normally, your Wand Beams pass straight through every Animal in a row or column until hitting a Wall, Lock, or outer border. Beams Stop Here turns every undrained Animal of that species into a living beam-stopper: your beam hits its tile and immediately ends there.',
      'This can block multi-target lineups and stop beams from reaching the outer wall for Earth Heal, Strong Right Arm, Energy, or The Exit — but clever players can flip it into an advantage by turning that Animal into an instant beam-end bullseye.',
    ],
    pseudocode: `during player beam_trace:
  enter tile cur
  if cur has a non-drained Animal with Trait 13:
    stop beam on cur immediately (does NOT set used_short for Short Beam 43)`,
    quirks: [
      'Stopping a beam via Trait 13 does NOT trigger or reveal Short Beam (Effect 43), even if the Wand carries Short Beam.',
      'Because the beam terminates directly on the Animal’s tile, Exact Target (Effect 13) kills it cleanly in the middle of an open corridor, and Explosion (Effect 3) detonates right on its tile!',
      'Prevents Penetration (Effect 40), Reflection (Effect 42), and Wrap (Effect 41) from firing past that tile, since the beam ends before checking the far edge.',
    ],
    counterplay: [
      'Use Exact Target (Effect 13) or Explosion (Effect 3) Wands against Trait 13 species — their own trait guarantees the beam ends directly on top of them.',
      'Watch out for point-blank shots when a Wand might carry Explosion, because stopping the beam right next to you catches you in the blast.',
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
      'Allows this species’s Streak Wand beams to pierce straight through inner Walls and purple Locks.',
    explanation: [
      'Wand Passes Through Walls gives an Animal species the hostile equivalent of Penetration (Effect 40): whenever it fires its Streak Wand, the beam slices straight through every interior Wall and Lock all the way to the opposite outer border.',
      'On its own, this trait does nothing until the same species also unlocks its Wand upgrade (0–9). Because the 10-upgrade Streak schedule is shuffled randomly, Trait 14 is completely dormant half the time when it first unlocks — and then suddenly turns terrifying once that species receives a Wand like Attack, Sleep, Toxic, Collection, or Discard Artifact.',
    ],
    pseudocode: `trace_animal_beam(origin, dir, pierce_walls):
  while next = cur.step(dir):
    if not pierce_walls and edge_wall(cur, dir) != Open:
      break
    append next to beam`,
    quirks: [
      '100% dormant (has zero effect) until that same species unlocks its Streak Wand upgrade — which happens after Trait 14 in exactly 50% of Streaks.',
      'Paired with Wand with Collection (#8), lets a caster destroy your locked Treasure right through its purple Locks from across the room (which also unlocks the Locks for you!).',
      'Paired with Wand with Sleep (#4), lets a caster across a walled maze put you to sleep for all 5 automatic turns even when no Foe can reach you, burning 5 ticks on the reinforcement Frog clock.',
    ],
    counterplay: [
      'Once this species has both Trait 14 and a dangerous Wand, treat entire shared rows and columns as live fire lanes regardless of how many walls stand between you.',
      'Step off the caster’s row and column early, or strip both upgrades at once with Drain (Effect 25).',
    ],
    traceIds: ['animal_trait14_wand_pierces_wall', 'a3a_wand4_sleep_walled_full'],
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
      'Each individual Animal of this species deals 2 damage instead of 1 on its first unreflected melee hit against the Wizard.',
    explanation: [
      'First Strike Hits for Two is arguably the deadliest passive trait in Cinco Paus. The very first time a given Animal lands a melee blow on the Wizard, it hits for 2 Health instead of 1 — instantly turning a routine Lizard trade into a 2-Health bruise or ending a 2-Health Wizard on the spot.',
      'Each individual Animal tracks its own first strike separately: after landing that double hit, its later melee hits return to normal 1 damage.',
    ],
    pseudocode: `on unreflected melee attack against Wizard:
  if actor has Trait 15 (not drained) and actor.ability_uses == 0:
    actor.ability_uses = 1
    damage = 2
  else:
    damage = 1`,
    quirks: [
      'If Protect (Effect 45) reflects the Animal’s first strike, Protect reflects ALL 2 DAMAGE right back onto the attacker (spending its double-strike)!',
      'Only applies to melee strikes against the Wizard; melee hits against a Scarecrow or Friendly Animal still deal 1 damage and do not spend the double-strike.',
      'Especially lethal on Shrimp or Lizard (which spawn 7.5 times per Game each, starting in Zone 1 before your Wands are identified).',
    ],
    counterplay: [
      'Never give up first strike to a 1-Health Shrimp or 2-Health Lizard carrying First Strike Double — count checkerboard parity carefully and stall from distance 2 whenever needed.',
      'Use Scarecrow decoys, ranged Wands, Sleep, or Drain (Effect 25) before engaging multi-Health holders like Frogs and Roosters.',
    ],
    traceIds: ['animal_traits_10_13_15'],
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
      'Immediately after attacking the Wizard in melee, the Animal teleports to a random empty tile on the board.',
    explanation: [
      'After an Animal with Teleports After Attacking strikes you in melee, it vanishes and reappears on a uniformly chosen empty tile anywhere on the 5×5 board. Because it blinks away right after hitting you, you cannot immediately retaliate on the next turn.',
      'This also fires if the Animal attacks into an active Protect (Effect 45) shield and survives the 1-damage reflection — though if the reflection kills it, it dies on the spot without teleporting.',
    ],
    pseudocode: `after melee attack against Wizard:
  if actor survived (even after Protect reflection) and has Trait 16 (not drained):
    teleport actor to uniform random unoccupied tile on the 5x5 board`,
    quirks: [
      'Triggers even when Protect (Effect 45) reflects the attack, as long as the Animal survives the 1 reflected damage.',
      'Does NOT trigger when the Animal attacks a Scarecrow or a Friendly Animal — only when attacking the Wizard.',
      'Can occasionally save your life by blinking a high-Health Frog or Rooster across the room instead of letting it keep pounding you turn after turn.',
    ],
    counterplay: [
      'Kill 1-Health holders on your own first strike so they never get to attack and blink away.',
      'Against injured Frogs or Roosters that teleport away, keep Finish Off (Effect 10) or ranged Wands ready so you do not have to chase them down twice.',
    ],
    traceIds: [
      'a8a_trait16_tp_after_attack',
      'a8b_trait16_tp_after_protect_survive',
      'a8c_trait16_tp_after_protect_kill',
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
      'Gives each individual Animal of this species a second use of its Streak Wand before running dry.',
    explanation: [
      'Normally, an Animal with a Streak Wand fires once and then becomes drained for the rest of its life. Extra Wand Charge doubles that capacity to two shots per individual Animal: the first cast increments its use counter, and only the second cast drains its Wand.',
      'Like Wand Passes Through Walls, this trait does nothing until the same species actually unlocks its Streak Wand upgrade — meaning it is completely inert half the time when it first arrives.',
    ],
    pseudocode: `on firing Animal Wand:
  if actor has Trait 17 (not drained) and actor.ability_uses == 0:
    actor.ability_uses = 1     // 1 charge still left!
  else:
    actor.drained = true       // out of charges`,
    quirks: [
      '100% dormant until the same species also receives a Streak Wand upgrade (0–9).',
      'Drain (Effect 25) still strips all remaining Wand charges in a single cast by setting drained = true immediately.',
      'Especially scary paired with off-LOS Wands like Wand with Shrimp (#3) or Wand with Collection (#8), letting a single Animal spawn two Shrimps or wipe two lanes of Items.',
    ],
    counterplay: [
      'Never assume a species with Extra Wand Charge is safe to line up with just because it already fired once — track both charges.',
      'Eliminate or Drain double-charge Wand holders early, especially when paired with Wand with Collection or Wand Discards Artifact.',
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
      'Makes hostile Animals refuse to step onto any tile directly adjacent to the Wizard, though they will still hit back if you walk next to them.',
    explanation: [
      'A Shy Animal still runs its normal shortest-path chase toward you, but right before taking a step it checks whether that destination tile is open-adjacent to the Wizard. If it is, the Animal hesitates and stays put instead of stepping into melee range.',
      'This makes Shy one of the friendliest traits a species can roll — with one sharp catch: Shy only stops the Animal from walking next to you. If YOU walk next to a Shy Animal (or if it spawns/teleports adjacent), it still attacks you in melee on its next turn!',
    ],
    pseudocode: `after shortest-path BFS finds next_step:
  if actor is Foe and has Trait 18 (not drained):
    if next_step is open-adjacent to Wizard:
      cancel move and return Done   // stays 2 steps away!
  // Note: adjacent melee check runs BEFORE BFS, so an already-adjacent Shy Foe still attacks!`,
    quirks: [
      'A Shy Foe WILL still strike you in melee if you walk adjacent to it and fail to kill it on the spot.',
      'Does not stop a Shy Foe from firing its Streak Wand — in fact, hovering two tiles away keeps it lined up to cast its Wand rather than stepping into melee!',
      'Applies symmetrically to ALL opposing targets: Shy Foes refuse stepping adjacent to the Wizard, Scarecrow, AND Friends — and Friendly Shy Animals refuse stepping adjacent to Foes!',
    ],
    counterplay: [
      'Because Shy Foes willingly pause two tiles away, you can walk past them safely to grab Keys, Treasures, and Exits without fighting at all.',
      'When you do want to kill a Shy Lizard, Frog, or Rooster, soften it with a ranged Wand first rather than walking adjacent and taking an unnecessary counterattack.',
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
      'Any living Animal of this species left behind when you exit a Zone automatically follows you into the next Zone — and even across Victory into the next Game.',
    explanation: [
      'Normally, stepping through a Zone Exit leaves every surviving Foe behind forever. Follows to the Next Zone breaks that rule: every living, undrained Animal of this species is packed into the inter-Zone warp queue and reappears in the next room as close as possible to its previous coordinates.',
      'This carryover even crosses Zone 5 Victory! Any surviving follower when you finish Zone 5 greets you inside Zone 1 of Game k+1 — which can turn a single neglected Rooster or upgraded Lizard into a snowballing swarm across your Streak.',
    ],
    pseudocode: `on stepping through Exit Door:
  for each living non-drained Animal with Trait 19:
    append actor to warped_actors   // carries into next Zone OR Game k+1 Zone 1!
  on entering next Zone (or Game k+1 Zone 1):
    for each actor in warped_actors:
      place at nearest unoccupied tile (by Manhattan distance) to its saved pos`,
    quirks: [
      'Carries right across Zone 5 Victory into Game k+1 Zone 1 — AND also carries living non-entering followers into the Secret Room when you step through a Secret Door (entering reinforcement Frogs still queued in the doorway are never carried)!',
      'Works on charmed Friends too! If you charm a Trait 19 Ghost (with Mask) or Frog (with Frog Statue), that Friend will follow you into every future Zone and even into your next Game.',
      'Because Trait 19 Roosters carry over intact, leaving an injured Rooster alive until a fresh 0/10 Zone lets you harvest its Treasure drop under a reset cap.',
    ],
    counterplay: [
      'Kill hostile Trait 19 Foes before exiting — especially before leaving Zone 5 — so you do not snowball extra packs into the next room or next Game.',
      'If Trait 19 lands on Ghosts or Frogs, turning one into a Friend turns a curse into a permanent multi-Zone companion.',
    ],
    traceIds: ['animal_trait19_follow_next_zone', 'c4_zone5_exit_victory'],
  },
];

export function getCreature(slug: string): CreatureEntry | undefined {
  return CREATURES.find((c) => c.slug === slug);
}

export function getStreakUpgrade(id: number): StreakUpgradeEntry | undefined {
  return STREAK_UPGRADES.find((u) => u.id === id);
}
