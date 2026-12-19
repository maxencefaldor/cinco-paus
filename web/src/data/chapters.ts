import type { GuideChapter } from './types';

export const CHAPTERS: readonly GuideChapter[] = [
  {
    slug: 'turn-structure',
    order: 1,
    eyebrow: 'Chapter 1 - Core Rules',
    title: 'Turn Structure',
    subtitle:
      'Turn sequence, player Actions, Animal AI, Sleep, and the 24-Action timer.',
    readingMinutes: 8,
    summary:
      'Every turn runs in one fixed sequence: player Action, Animal phase, and 24-Action timer. Understanding this order explains every movement, wake, and damage interaction.',
    sections: [
      {
        id: 'the-board-and-doors',
        heading: 'The 5×5 Zone',
        blocks: [
          {
            type: 'paragraph',
            text: 'Each Zone is a 5×5 grid of 25 tiles enclosed by outer borders. Inner edges between adjacent tiles are either Open, a solid Wall, or a purple Lock.',
          },
          {
            type: 'paragraph',
            text: 'One Game contains five main Zones (Zone 1 through Zone 5) plus an optional Secret Room reached with 5 Keys. The Wizard starts every Game with 5 Health, and Health persists across Zones.',
          },
          {
            type: 'paragraph',
            text: 'Stepping through the Zone 5 Exit Door wins the Game and increments your Streak by 1. Winning Game 50 completes the 50-Game Streak campaign and resets Streak, Streak Score, Gems, and Keys to 0.',
          },
          {
            type: 'board',
            caption:
              'Typical Zone 1 layout on Turn 1. Doors sit on the outer border, inner Walls divide tiles, purple Locks seal the locked Treasure, and every Animal spawns beyond walking distance 2.',
            cells: [
              ['.', '.', '.', '.', 'T'],
              ['.', '.', 'K', 'G', '.'],
              ['W', '.', '.', 'S', '.'],
              ['.', '.', 'S', '.', 'L'],
              ['.', 'L', '.', '.', '.'],
            ],
            doors: [
              { kind: 'entrance', side: 'west', slot: 2 },
              { kind: 'exit', side: 'east', slot: 4 },
            ],
            walls: [
              [1, 0, 'south'],
              [2, 2, 'south'],
              [0, 3, 'south'],
              [3, 3, 'east'],
            ],
            locks: [
              [4, 0, 'west'],
              [4, 0, 'south'],
            ],
            legend: [
              '[[ui:entranceDoor]] West Entrance Door beside (0, 2)',
              '[[wizard]] Wizard starting at (0, 2)',
              '[[ui:exitDoor]] Exit Door on the East outer border beside (4, 4)',
              '[[item:0]] Key on an open floor tile at (2, 1)',
              '[[item:4]] Locked Treasure at (4, 0)',
              '[[ui:lock]] Purple Locks sealing (4, 0) on West and South',
              '[[animal:0]] Five Animals spawned beyond distance 2',
            ],
          },
          {
            type: 'bullets',
            items: [
              'Entrance and Exit Doors sit on different outer sides, and the Exit never shares the Wizard’s starting tile. Leaving through an Exit enters the next Zone on the opposite side in the matching row or column.',
              'One random Zone per Game holds a [[ui:secretDoor]] Secret Door on a third outer side, never sharing the Entrance side, Exit side, or starting tile.',
              'Walls and [[ui:lock]] Locks block normal movement. Unlocking a Zone removes every purple Lock in that Zone simultaneously.',
            ],
          },
        ],
      },
      {
        id: 'your-action',
        heading: 'Player Actions',
        blocks: [
          {
            type: 'paragraph',
            text: 'Cinco Paus is strictly turn-based. On each turn you take one Action: move orthogonally by one tile, melee an adjacent Animal, cast a charged Wand, or activate the front Artifact in your tray. There is no wait-in-place Action.',
          },
          {
            type: 'ordered',
            items: [
              '**Move:** Stepping onto an open tile moves the Wizard, collects any floor Item there, and triggers floor Thorns (1 damage, then removes Thorns). Walking onto a Book — or receiving a Book on the Wizard’s final tile via unified end-of-cast or end-of-artifact pickup (Teleport, Duplicate, The Pillar, Haruspex +1, Frog Statue +37) — defers its reveal until actor order shuffles at the start of the Animal phase (or right before returning on Instant); Collection and Long Hand reveal a Book immediately.',
              '**Exit:** Stepping through an Exit Door leaves the Zone immediately with no Animal phase. Your five active Wands recharge by +1 Charge (capped at 1, or 6 with Savings). Health, Strong Right Arm, and Wizard Toxic carry forward; Protect, Left Root, and the 24-Action timer reset. If a warped 5th Gem lands on the Wizard’s arrival tile, the 5-Gem progression modal opens immediately upon entering the new Zone.',
              '**Melee:** Bumping an adjacent Animal deals 1 damage without entering its tile, or kills it immediately if Strong Right Arm is armed (consuming that buff). Bumping a sleeping Animal without killing it wakes it and makes it skip its counter-attack that turn; killing a Ghost on Death Animal spawns a replacement Ghost that skips its spawn turn.',
              '**Cast:** Casting a Wand requires at least 1 Charge and an Open edge directly in front of the Wizard, even with Penetration. Casting clears Left Root, spends 1 Charge, runs Phase 0 at the cast origin (all Forget slots before all Identify slots), traces the Beam, executes slots 0 through 4, and collects any floor Item sitting on the Wizard’s final tile.',
              '**Artifact:** Activating the front Artifact in your tray normally takes a full turn and runs the Animal phase, unless it carries an Instant upgrade (Recharge Lantern or Trash Rod).',
            ],
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Ghost Melee Rules',
            paragraphs: [
              'Moving into an awake Ghost pushes it onto a random open, empty neighbor tile (never onto the Wizard). The Wizard takes the Ghost’s old spot, takes 0 damage, and the Ghost skips its turn.',
              'If the Ghost has no open, empty neighbor tile, moving into it deals 1 damage and kills it. A sleeping Ghost cannot flee, and Strong Right Arm kills an awake Ghost without letting it flee.',
            ],
          },
          {
            type: 'board',
            caption:
              'Cornered Ghost at (4, 0). Outer borders block North and East, the Wizard blocks West, and a Shrimp blocks South. Bumping East kills the Ghost for 0 damage.',
            cells: [
              ['.', '.', '.', 'W', 'G'],
              ['.', '.', '.', '.', 'S'],
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
            ],
            legend: [
              '[[wizard]] Wizard at (3, 0) bumping East',
              '[[animal:1]] Ghost trapped at (4, 0) with 0 escape tiles',
              '[[animal:0]] Shrimp at (4, 1) blocking South',
            ],
          },
        ],
      },
      {
        id: 'the-animal-phase',
        heading: 'Animal Phase',
        blocks: [
          {
            type: 'paragraph',
            text: 'After your Action resolves, the engine runs the auto-unlock check and ticks Wizard Toxic if poisoned. Unless Instant skips the Animal phase, every surviving Animal then takes its turn.',
          },
          {
            type: 'paragraph',
            text: 'First, the engine shuffles all actors into one turn order and executes any deferred Book reveal before any Animal acts. Next, pre-Pass-0 Toxic ticks for every already-poisoned Animal, followed by Pass 0 Streak Animal Wands (Hostiles run 2 passes, then Friendlies run 1 pass) before any Animal moves.',
          },
          {
            type: 'paragraph',
            text: 'Every Animal species (Shrimp, Ghost, Lizard, Frog, and Rooster) can exist as either a hostile Foe or an allied Friend (created via Mask, Frog Statue, or alignment-preserving Effects such as Polymorph and Duplicate). After Pass 0 ends, passive Escape Cloak checks adjacent Foes; Foes then act ahead of Friends and the Scarecrow inside one unified wave queue before deferred hazards flush and trapped actors retry.',
          },
          {
            type: 'code',
            caption: 'Exact per-turn resolution pipeline in Cinco Paus v1.10',
            code: `1. Execute Wizard Action (Move, Melee, Cast, or Artifact)
   (Cast/Artifact end with unified Wizard-tile Item pickup)
2. Auto-unlock Locks if locked Treasure is gone or reachable
3. Tick Wizard Toxic (every 10 Actions -> 1 dmg; cured by heal)
4. If Cast had Instant and >= 1 non-Scarecrow Animal can act:
     reveal Instant, run deferred Book reveal (if any),
     check 5-Gem offer, and END TURN (skip Animals and timer)
5. Animal Phase:
   a) Shuffle actor order -> run deferred Book reveal here
   b) Pre-Pass-0 Toxic tick (poisoned, !entering, !skipped):
        tc in 0..3 -> tc += 1
        tc == 4    -> tc = 0, mark toxic_triggered
                      (blocks Pass-0 Wand & move; 1 deferred dmg)
   c) Pass 0 (Streak Game 5+, before movement):
        Hostiles run 2 passes (enables Teleport -> Attack chains;
          beams hit all non-entering actors, incl. friendly fire)
        Friendlies run 1 pass
   d) Check passive Escape Cloak after Pass 0 (if no Protect;
        counts awake, !entering, !skipped, !toxic_triggered Foes)
   e) Unified movement/melee wave queue (Foes first, then Friends
        & Scarecrow; Escape Cloak precedes Eat Corpses):
        flush Ghost post-attack shuffles/teleports, then FIFO
        deferred hazards (Thorns, Toxic, Protect Golden, melee,
        Scarecrow +45 blast deaths); retry trapped actors
6. Tick 24-Action timer (on 1 -> 0, queue Reinforcement Frog)
7. Check 5-Gem modal, then resolve Wizard Sleep (up to 5 turns;
   pauses immediately if any modal is open)`,
          },
          {
            type: 'paragraph',
            text: 'Inside the Foe and Friend movement wave, all five species follow one shared decision checklist and weighted wave-BFS pathfinder:',
          },
          {
            type: 'ordered',
            items: [
              '**Entering Reinforcement Frog:** Steps from the doorway onto the board tile, queues Thorns if present, marks itself as acted, and ends its turn.',
              '**Toxic Trigger:** Pre-Pass-0 Toxic already incremented counters 0 → 1 → 2 → 3 → 4 → 0 (including asleep, fled, and Scarecrow; Animals freshly poisoned mid-turn start at 0). Rolling 4 → 0 queues 1 deferred damage at wave end and skips Pass-0 Wand, movement, and melee.',
              '**Symmetric Sleep Wake:** Any sleeping Foe or Friend (including a sleeping Ghost) wakes if open-adjacent to any awake, non-Ghost opposing actor, unless put to sleep on that turn (via player Sleep or Pass-0 Wand with Sleep). Awake Ghosts never wake sleepers. Waking sets `acted_mask`, which stops a woken Ghost from fleeing later that turn.',
              '**Scarecrow, Escape Cloak, and Eat Corpses:** Scarecrow stays rooted and attacks adjacent matching Foes in upgrade-ID order (+40 through +43, deferred deaths, never waking sleepers). Passive Escape Cloak runs strictly before Eat Corpses, reflecting full strike damage (including 2 damage from First Strike Double) and triggering Teleport After Attack on survivors. Otherwise, an injured Eat Corpses Animal standing on blood heals 1 Health (curing Toxic) and skips attacking, even beside the Wizard.',
              '**Adjacent Melee:** If open-adjacent to an opposing target, the Animal attacks. Even with Phase Walls (#11), melee requires an Open edge. Foes prioritize Scarecrow over the Wizard, and Protect reflects actual strike damage (including 2 damage from First Strike Double) while carrying the Protect Wand’s Golden trigger into deferred death cleanup.',
              '**Weighted Wave-BFS Pursuit:** If not open-adjacent to a target, the Animal searches with weights +1 per empty open tile, +25 through an awake ally, +55 through a sleeping ally, and +100 for an adjacent ally at step 0. Phase Walls (#11) crosses inner Walls and Locks and breaks equal-length ties toward crossing Walls at distance > 0, while still routing to an Open edge for melee. If completely walled off, it moves to a random open neighbor.',
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Circular Trapped-Actor Retry Queue',
            paragraphs: [
              'If a rear Animal acts before the ally blocking its corridor, it sees 0 empty open neighbors at step 0 and moves to the back of a circular retry queue. Whenever another actor moves — or a wave-end hazard flush (Thorns, Toxic, Protect, or animal-vs-animal melee) clears a blocker — the queue retries so the trapped Animal steps forward on the same turn.',
            ],
          },
        ],
      },
      {
        id: 'the-24-action-clock',
        heading: 'The 24-Action Timer',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every normal Zone starts with a hidden 24-Action countdown. The Secret Room starts at 25 and decrements to 24 when its opening modal closes. Each normal turn reduces the timer by 1.',
          },
          {
            type: 'paragraph',
            text: 'When the timer reaches 0, a 3-Health Reinforcement Frog queues at the Entrance doorway, or at the Exit doorway if an entering Frog is already waiting at the Entrance. On the next Animal phase it steps onto the board, and subsequent gaps shorten:',
          },
          {
            type: 'math',
            caption:
              'Actions until the next Reinforcement Frog after n reinforcements in the same Zone.',
            latex: '\\text{next\\_clock}(n) = \\max\\bigl(5,\\; 25 - 5n\\bigr)',
          },
          {
            type: 'table',
            caption: 'Reinforcement Frog arrival schedule in a single Zone',
            headers: ['Reinforcement', 'Gap', 'Total Actions', 'Spawn Doorway'],
            rows: [
              ['[[animal:3]] 1st Frog', '24 Actions', 'Action 24', 'Entrance (or [[ui:exitDoor]] Exit if queued)'],
              ['[[animal:3]] 2nd Frog', '20 Actions', 'Action 44', 'Entrance (or [[ui:exitDoor]] Exit if queued)'],
              ['[[animal:3]] 3rd Frog', '15 Actions', 'Action 59', 'Entrance (or [[ui:exitDoor]] Exit if queued)'],
              ['[[animal:3]] 4th Frog', '10 Actions', 'Action 69', 'Entrance (or [[ui:exitDoor]] Exit if queued)'],
              ['[[animal:3]] 5th+ Frog', '5 Actions', 'Actions 74, 79, 84…', 'Entrance (or [[ui:exitDoor]] Exit if queued)'],
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            title: 'Timer Edge Cases',
            paragraphs: [
              'Instant (#44) skips both the Animal phase and the 24-Action timer only when at least one non-Scarecrow Animal can actually act. It ignores skipped spawns such as a new New Shrimp, sleepers without an adjacent waker, and walled-off Animals with no open edge or blood heal. If no acting Animal remains, Instant does not reveal and the timer still ticks.',
              'Wizard Sleep from a hostile Wand with Sleep auto-runs up to 5 Animal phases and 5 timer ticks in a row, waking early only when the Wizard loses Health and pausing immediately if a progression modal opens on that turn.',
            ],
          },
        ],
      },
    ],
  },

  {
    slug: 'wands-and-deduction',
    order: 2,
    eyebrow: 'Chapter 2 - Information',
    title: 'Wands',
    subtitle:
      'Hidden Wand slots, reveal triggers, generation constraints, and safe scouting.',
    readingMinutes: 10,
    summary:
      'Each Game deals five Wands holding 25 hidden Effect slots. Effects reveal only when they trigger, and Wand generation obeys strict bans and copy caps.',
    sections: [
      {
        id: 'twenty-five-hidden-slots',
        heading: 'Five Wands',
        blocks: [
          {
            type: 'paragraph',
            text: 'Each Game deals five active Wands, each holding five Effect slots ordered top to bottom (slot 0 through slot 4). All 25 slots start hidden.',
          },
          {
            type: 'paragraph',
            text: 'The pool holds 50 official Effects: 49 in Games 1 through 4, plus Drain (#25) unlocked from Game 5 onward. Each active Wand starts with 1 Charge and recharges to 1 on Zone Exit, or stacks up to 6 Charges with Savings (#34).',
          },
          {
            type: 'paragraph',
            text: 'Slot order controls execution. Attack in slot 0 followed by Finish Off in slot 3 wounds a full-Health Lizard or Frog and then executes it.',
          },
          {
            type: 'paragraph',
            text: 'Teleport Other or Time Warp above Teleport clears an occupied end tile before Phase 2c so Teleport succeeds. Attack above Teleport or New Shrimp fails because a fresh corpse blocks Phase 2c until Phase 3 cleanup.',
          },
        ],
      },
      {
        id: 'when-effects-reveal',
        heading: 'Reveal Rules',
        blocks: [
          {
            type: 'paragraph',
            text: 'Casting a Wand does not reveal all five of its slots. An Effect reveals if and only if its trigger condition executes on that cast.',
          },
          {
            type: 'paragraph',
            text: 'Every cast gives two kinds of evidence. Revealed slots confirm available Effects, while dark slots eliminate every Effect whose trigger condition your cast satisfied.',
          },
          {
            type: 'table',
            caption: 'When key Effects reveal versus stay hidden',
            headers: ['Effect', 'Reveals When…', 'Stays Hidden When…'],
            rows: [
              [
                '[[effect:0]] Attack (#0)',
                'Beam passes through at least one Animal (Foe, Friend, or Scarecrow).',
                'Beam travels along an empty lane with no Animals.',
              ],
              [
                '[[effect:5]] Shrimp Cocktail (#5)',
                'Wizard Health is 4 or less and Beam hits a Shrimp (kills Shrimp, heals +1).',
                'Wizard is at 5 Health, even when Beam passes through a Shrimp.',
              ],
              [
                '[[effect:43]] Short Beam (#43)',
                'Beam hits an Animal and would otherwise reach another unvisited (tile, dir) state.',
                'No Animal is on Beam, or the Animal sits against the stopping wall.',
              ],
              [
                '[[effect:16]] Earth Heal (#16)',
                'Beam touches the South outer border while Wizard Health is below 5.',
                'Wizard fires South at 5 Health.',
              ],
              [
                '[[effect:19]] Left Root (#19)',
                'Beam touches the West outer border while another active Wand has a Charge.',
                'Cast spends the last remaining Charge across all five active Wands.',
              ],
              [
                '[[effect:45]] Protect (#45)',
                'An Animal strikes the Wizard on the next Animal phase and takes reflected damage.',
                'No Animal attacks the Wizard during the next Animal phase.',
              ],
              [
                '[[effect:39]] Golden (#39)',
                'A kill credited to this Wand (including delayed Thorns or Toxic) spawns a Treasure.',
                'No Animal dies from this Wand, the tile holds an Item, or cap is 10/10.',
              ],
              [
                '[[effect:4]] Password (#4)',
                'Never reveals from casting. Triggers (2 damage to Foes) only if already revealed.',
                'Slot is still hidden when cast through Foes.',
              ],
            ],
          },
          {
            type: 'callout',
            tone: 'example',
            title: 'Reading a Dud Cast',
            paragraphs: [
              'Suppose an unknown Wand fired East along a 3-tile lane through a full-Health Lizard to the East border does nothing. None of its five slots can be Attack, Lizard Death, Strong Right Arm, Sleep, Toxic, Polymorph, Teleport Other, Time Warp, Duplicate, Short Beam, New Shrimp (if end tile was empty), Build (if valid), or The Exit (unless already there).',
              'Two or three dud casts across a Zone narrow down Wand contents much faster than waiting for Books.',
            ],
          },
        ],
      },
      {
        id: 'effect-sampling',
        heading: 'Effect Sampling',
        blocks: [
          {
            type: 'paragraph',
            text: 'Wands are not uniform random draws. The engine samples Effects sequentially under fixed slot locks, copy caps, and directed ban rules. Understanding how Effect Sampling works turns every revealed slot into Bayesian evidence about the hidden slots on that Wand and the rest of your tray.',
          },
          {
            type: 'subheading',
            text: 'Algorithm',
          },
          {
            type: 'paragraph',
            text: 'Before reading the sampling loop, keep six terms straight:',
          },
          {
            type: 'bullets',
            items: [
              '**Slot (0 to 4):** Top-to-bottom position on a Wand. The generator fills slot 0 first and slot 4 last; casts execute in the same top-to-bottom order.',
              '**Candidate Pool:** The subset of the 50 Effects that pass every filter for the current slot. The engine picks one Effect uniformly at random from the surviving pool.',
              '**Slot Lock:** A hard positional or progression restriction. Additional (`#29`) cannot appear in slot 0, Golden (`#39`) cannot appear in slot 4 during generation, and Drain (`#25`) unlocks only from Game 5 of a Streak onward.',
              '**Cross-Wand Copy Cap:** Limit on total copies across your five active Wands (`wands[0..4]`). Ten unique Effects cap at 1 copy, Attack (`#0`) caps at 3 copies, and the other 39 Effects cap at 2 copies. Personal Wand (`wands[5]`) and mid-Game slot re-rolls ignore cross-Wand counts.',
              '**HardBan (`A → B`):** A directed exclusion forbidding `B` in any lower slot below `A` (0% probability). Mutual pairs (`A ↔ B`) can never share a Wand in either order.',
              '**SoftBan (`A → B`):** A directed penalty applied while building the candidate pool. For each earlier Effect `A` with a SoftBan onto `B`, the engine rolls a uniform random number and drops `B` unless the roll is below `1/3`, cutting `B`’s chance roughly threefold per active edge.',
            ],
          },
          {
            type: 'code',
            caption: 'Unified v1.10 Effect Sampling for initial 5-Wand generation and mid-Game re-rolls',
            code: `// 1. Initial Game Generation (wands 0..4 left-to-right, slots 0..4 top-to-bottom)
cross_counts = [0; 50]
for wand in 0..5:
  for slot in 0..5:
    pool = []
    for cand in 0..50:
      if cand == Drain (25) and not streak_game_5_plus: continue
      if cand == Additional (29) and slot == 0: continue
      if cand == Golden (39) and slot == 4: continue
      if cross_counts[cand] >= max_copy_cap(cand): continue
      if any earlier in wand[0..slot] == cand or HardBan(earlier, cand):
        continue
      if any earlier in wand[0..slot] has SoftBan(earlier, cand)
         and rnd() >= 1/3:
        continue
      pool.push(cand)
    pick = uniform_random(pool)
    wand[slot] = pick
    cross_counts[pick] += 1
// Personal Wand (wand 5) runs the same inner loop without cross_counts.

// 2. Mid-Game Slot Re-Roll (Forget #47, Haruspex +2, Trash Rod +73, Wand with Forget)
// Re-rolls one slot y against all four remaining slots (no cross_counts check):
//   - checks HardBan(other, cand) and SoftBan(other, cand) for slots above y (i < y)
//   - checks HardBan(cand, other) and SoftBan(cand, other) for slots below y (i > y)
//   - allows Golden (#39) only when y < 4 AND slots[4] is one of the 19 non-Rooster
//     damage/kill Effects (because the engine overwrites the check on each i = y+1..4,
//     leaving only slot 4 in control — true on 31.11% of fresh Wands).`,
          },
          {
            type: 'subheading',
            text: 'Inference Rules',
          },
          {
            type: 'paragraph',
            text: 'The 207 HardBan edges and 44 SoftBan edges are not arbitrary. They reflect gameplay precedence (preventing an earlier slot from making a lower slot useless) and cluster cleanly around the nine groups on the [Wand Effects](/effects/) page. Memorizing six laws captures nearly the entire constraint structure for in-run Bayesian deduction:',
          },
          {
            type: 'ordered',
            items: [
              '**One Economy Effect per Wand (exact, mutual):** The six **Economy** Effects (Energy `#18`, Duplicate `#24`, Lost Treasure `#36`, Hidden Treasure `#37`, The Pillar `#38`, Golden `#39`) form a complete exclusion clique. Revealing any one sets the other five to 0% on that Wand. In addition, the four Treasure spawners (`#36`–`#39`) ban Collection (`#35`) below them, and Duplicate (`#24`) SoftBans 15 killers and disablers below it.',
              '**Displacers Clear Everything Below (exact, one-way):** Teleport Other (`#21`) and Time Warp (`#27`) are mutually exclusive, and each HardBans all 22 **Direct Damage**, **Conditional Killers**, **Status**, Duplicate (`#24`), and Collection (`#35`) Effects in lower slots. Seeing a Displacer in slot 0 eliminates every direct Beam killer below it; seeing a killer in a lower slot rules out both Displacers above it.',
              '**Status Disablers Ban Killers Below (one-way):** Sleep (`#22`), Toxic (`#26`), and Polymorph (`#23`) each HardBan **Direct Damage** and **Conditional Killers** in lower slots (Polymorph softens Goliath `#11` and Expensive Kill `#48` to 1/3× instead of 0%). Killers can still sit above Sleep, Toxic, or Polymorph, so `Attack → Sleep` is legal while `Sleep → Attack` is forbidden.',
              '**Damage Precedence Cascade (one-way):** **Direct Damage** (Expensive Kill `#48`, Attack `#0`, Password `#4`) HardBans **Conditional Killers**, Drain (`#25`), and The Mirror (`#28`) in lower slots (minor exceptions: Attack and Password permit The Earthquake `#49` below, Password permits Finish Off `#10` below, and Expensive Kill also bans Attack and Password below). Every **Conditional Killer** also HardBans Drain (`#25`) and The Mirror (`#28`) below it. Because bans accumulate downward, Conditional Killers, Drain, and The Mirror are strongly top-heavy (2× to 3.34× likelier in slot 0 than slot 4).',
              '**Geometry, End-Tile, and Order Pairs:** Among **Beam Modifiers**, Reflection (`#42`) never shares a Wand with Penetration (`#40`) or Wrap (`#41`), and Short Beam (`#43`) never shares a Wand with Odd and Even (`#12`). Among **Terrain** Effects, New Shrimp (`#15`) and Teleport (`#20`) are mutually exclusive and neither can sit above Explosion (`#3`). Among **Area Damage**, Fire (`#1`), The Thorns (`#33`), and Explosion (`#3`) cannot sit above Displacers. Three single one-way pairs finish the map: Demolition (`#31`) cannot sit above The Pillar (`#38`), Instant (`#44`) cannot sit above Additional (`#29`), and Identify (`#46`) cannot sit above Forget (`#47`).',
              '**Free-Floaters, Slot Locks, and Cap-1 Uniques:** Eight Effects have zero HardBans in either direction — Debris (`#2`), Earth Heal (`#16`), Strong Right Arm (`#17`), Left Root (`#19`), Build (`#30`), The Exit (`#32`), Savings (`#34`), and Protect (`#45`) — so their probability climbs monotonically toward slot 4 as constrained Effects drop out of the pool. Across active Wands 1–5, revealing any of the ten cap-1 unique Effects (Password, Rooster Death, Duplicate, Drain, Time Warp, The Exit, The Thorns, Identify, Forget, The Earthquake) drops its chance to 0% on your other four active Wands.',
            ],
          },
          {
            type: 'table',
            caption: 'Rapid in-run Bayesian deduction guide using the Wand Effects groups',
            headers: ['Observed Clue', 'Immediate Elimination (0% Probability)'],
            rows: [
              [
                'Any 1 **Economy** Effect (`#18`, `#24`, `#36`, `#37`, `#38`, `#39`)',
                'The other 5 **Economy** Effects on every remaining slot of that Wand.',
              ],
              [
                'Any **Displacer** (`#21`, `#27`) in slot $k$',
                'Other Displacer + all **Direct Damage**, **Conditional Killers**, **Status**, Duplicate, and Collection in slots $k+1\\dots 4$.',
              ],
              [
                'Sleep (`#22`), Toxic (`#26`), or Polymorph (`#23`) in slot $k$',
                'All **Direct Damage** and **Conditional Killers** in slots $k+1\\dots 4$ (Polymorph leaves Goliath and Expensive Kill at 1/3×).',
              ],
              [
                'Any **Direct Damage** Effect (`#0`, `#4`, `#48`) in slot $k$',
                'All **Conditional Killers** (except Earthquake; Password permits Finish Off), Drain (`#25`), and The Mirror (`#28`) in slots $k+1\\dots 4$.',
              ],
              [
                'Reflection (`#42`) anywhere on the Wand',
                'Penetration (`#40`) and Wrap (`#41`) on all remaining slots of that Wand.',
              ],
              [
                'Any of the 10 cap-1 unique Effects on an active Wand',
                'That same Effect on every hidden slot of your other four active Wands.',
              ],
              [
                'Slot 4 is outside the 19 non-Rooster kill/damage Effects',
                'Golden (`#39`) on every Forget or Haruspex `+2` re-roll on that Wand (true on 68.89% of Wands).',
              ],
            ],
          },
          {
            type: 'subheading',
            text: 'Sampling Matrix',
          },
          {
            type: 'paragraph',
            text: 'The interactive atlas below renders every consequence of the algorithm with zero omissions. In **Grouped by Ban Theory** mode, the 207 HardBans and 44 SoftBans assemble into the combat precedence staircase and the 6×6 Economy square; switch to **Slot Probabilities** to compare exact per-slot rates (`S0`–`S4`), copy caps, and locks across all 50 Effects.',
          },
          {
            type: 'widget',
            widget: 'effect-sampling-matrix',
          },
          {
            type: 'subheading',
            text: 'Ban Explorer',
          },
          {
            type: 'paragraph',
            text: 'For a focused single-Effect view, pick any Effect by group below and optionally select the slot where you revealed it to see the exact upper-slot, lower-slot, and cross-Wand eliminations it triggers. Click any chip inside the ban lists to step directly to that Effect.',
          },
          {
            type: 'widget',
            widget: 'wand-deduction',
          },
        ],
      },
      {
        id: 'safe-scouting-in-practice',
        heading: 'Safe Scouting',
        blocks: [
          {
            type: 'paragraph',
            text: 'The goal of Cinco Paus is to survive all five Zones and maximize Score, not to identify all 25 Wand slots.',
          },
          {
            type: 'paragraph',
            text: 'Wand knowledge is strictly a means to an end: it prevents lethal backfires (Explosion, New Shrimp, Left Root, Polymorph) and gives you reliable answers against 3-Health Frogs and 4-Health Roosters in later Zones.',
          },
          {
            type: 'paragraph',
            text: 'Active Wands recharge when you exit a Zone, so leaving Zone 1 with unused Wands discards free tests. Stop scouting once you have enough known tools to clear the Zone safely.',
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Expected Information Gain',
            paragraphs: [
              'When you already plan to spend a safe early-Zone Charge testing an unknown Wand, Expected Information Gain (bits) is a proxy score for how many candidate Effects that shot rules out at once, finding dangers and kill tools in fewer wasted Charges.',
            ],
          },
          {
            type: 'paragraph',
            text: 'Five Effects create blind-cast hazards: Explosion (11.63% per Wand) deals 1 damage in a 3×3 square around the end tile; Left Root (13.61%) roots on the West border if another Charge remains; Teleport (12.17%) moves you to an empty end tile; and New Shrimp (12.18%) or Duplicate (6.37%) can add Foes.',
          },
          {
            type: 'board',
            caption:
              'Safe blind-fire probe. Standing at (1, 2) and casting East through Center (2, 2) at a Frog at (3, 2) keeps the Wizard outside Explosion’s 3×3 radius even if Short Beam stops on the Frog.',
            cells: [
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '×', '×'],
              ['.', 'W', '→', 'F', '★'],
              ['.', '.', '.', '×', '×'],
              ['.', '.', '.', '.', '.'],
            ],
            blast: [
              [3, 1],
              [4, 1],
              [3, 2],
              [4, 2],
              [3, 3],
              [4, 3],
            ],
            legend: [
              '[[wizard]] Wizard at (1, 2), 2 tiles from Frog and 3 tiles from ★',
              '→ Beam through Center (2, 2), testing The Earthquake',
              '[[animal:3]] Frog at (3, 2), testing killers, status Effects, and Short Beam',
              '★ Beam end at East border (4, 2), testing Strong Right Arm, Teleport, New Shrimp, Wrap',
              '× 3×3 Explosion area around ★ (columns 3–4 only)',
            ],
          },
          {
            type: 'bullets',
            items: [
              '**Prefer length-2+ lanes:** Stopping on a tile directly adjacent to the Wizard hits you with hidden Explosion 10.6% of the time.',
              '**Best overall probe (distant Animal):** Across 500 generated Zones, casting along a length-2+ lane at a non-adjacent Animal yields 13.49–14.40 bits (>91% of board-optimal) with -0.092 average Health change.',
              '**Best empty-lane probes:** Fire through Center (2, 2) (10.82–11.17 bits: tests The Earthquake, Lost Treasure, Build, Thorns, Demolition, and borders) or into an East L-corner (10.61–10.78 bits: tests Strong Right Arm, Reflection, Wrap, Build, and The Exit).',
              '**Wounded South probe:** At 5 Health, South reveals nothing extra. At 4 Health or less, firing South gains nearly 1 bit (10.79 bits) and tests Earth Heal safely.',
              '**Avoid 1-tile East 3-wall niches:** A tight U-dead-end loses 1.27–1.30 bits versus an East L-corner because Reflection cannot bend, Build cannot disconnect the tile, Thorns has no open space, and Explosion hits point-blank. Probe 3-wall niches only from 2+ tiles back.',
            ],
          },
          {
            type: 'widget',
            widget: 'scouting-chart',
          },
        ],
      },
    ],
  },

  {
    slug: 'beams-and-geometry',
    order: 3,
    eyebrow: 'Chapter 3 - Board Geometry',
    title: 'Board Geometry',
    subtitle:
      'Beam tracing, modifier precedence, geometric interactions, and Zone layouts.',
    readingMinutes: 9,
    summary:
      'The engine traces a Wand’s Beam before executing its Effect slots. Four modifiers alter Beam geometry in fixed priority order, and each Zone follows distinct wall and Animal rules.',
    sections: [
      {
        id: 'baseline-beam-travel',
        heading: 'Beam Tracing',
        blocks: [
          {
            type: 'paragraph',
            text: 'Before executing Effect slots, the engine traces the Beam across the 5×5 board. A standard Beam requires an Open edge in front of the Wizard, starts on the tile ahead of the Wizard (excluding the Wizard’s tile), and travels straight through Animals and Items until a Wall, Lock, or outer border stops it.',
          },
          {
            type: 'paragraph',
            text: 'The trace stores each visited tile, its local entry direction, and all outer borders contacted. From Game 5 onward, an Animal with trait Stop Beams (#13) halts any player Beam on its tile without revealing Short Beam.',
          },
        ],
      },
      {
        id: 'four-beam-modifiers',
        heading: 'Beam Modifiers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Penetration (#40), Wrap (#41), Reflection (#42), and Short Beam (#43) modify the Beam path and reveal only when they change where the Beam goes. At any blocked edge, modifiers resolve in strict priority order:',
          },
          {
            type: 'code',
            caption: 'Beam step precedence at a blocked edge (crates/cinco-core/src/beam.rs)',
            code: `At current tile, stepping forward in dir:
  if edge is Open and in-bounds:
    advance forward
  else:
    Priority 1 - Reflection (#42):
      if exactly 1 perpendicular edge is Open (L-corner):
        turn 90 deg into that open edge
        (record inner bounce wall for Demolition & Pillar;
         outer bounce updates touched_outer & last_outer)
    Priority 2 - Penetration (#40):
      if blocked edge is an inner Wall or Lock:
        pierce through and record edge (Demolition & Pillar)
    Priority 3 - Wrap (#41):
      if blocked edge is outer border:
        update touched_outer & last_outer, wrap to opposite edge
    Priority 4 - Stop:
      end Beam (record inner wall for Demolition & Pillar,
        or outer hit in touched_outer & last_outer)

Loop guard:
  Visited state is tracked per (tile, axis) (horizontal vs.
  vertical); Wizard tile blocks both axes. Reflection can cross
  an earlier tile at 90 deg, while aborting before entering the
  Wizard or a visited (tile, axis) stops WITHOUT triggering or
  revealing Penetration, Wrap, or Reflection.
Short Beam (#43, v1.10):
  Stop on first tile with an Animal iff Beam would otherwise
  enter a new unvisited (tile, axis) state.`,
          },
          {
            type: 'board',
            caption:
              'Reflection (#42) turning at an L-corner and double-hitting an inside corner. Inner walls on East and North of (3, 1) bend the Beam South, and a wall below (3, 2) stops it at the T-junction.',
            cells: [
              ['.', '.', '.', '.', '.'],
              ['W', '→', '→', '┐', '.'],
              ['.', '.', 'L', '★', '.'],
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
            ],
            walls: [
              [3, 1, 'north'],
              [3, 1, 'east'],
              [3, 2, 'south'],
            ],
            legend: [
              '[[wizard]] Wizard at (0, 1) casting East with Reflection',
              '→ Straight horizontal leg through (1, 1) and (2, 1)',
              '┐ L-corner at (3, 1): North and East walls force a 90° South turn',
              '★ Stops at (3, 2): South wall blocks forward travel while West and East stay open',
              '[[animal:2]] Lizard at (2, 2): adjacent to two empty legs (2, 1) and (3, 2), takes 2 Fire damage',
            ],
          },
          {
            type: 'board',
            caption:
              'Penetration (#40) with Wrap (#41). Casting East from (2, 2) pierces the inner wall between (3, 2) and (4, 2), wraps across the East border to (0, 2), and stops at (1, 2) before the Wizard’s tile.',
            cells: [
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
              ['→', '★', 'W', '→', '→'],
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
            ],
            walls: [[3, 2, 'east']],
            legend: [
              '[[wizard]] Wizard at (2, 2) casting East with Penetration + Wrap',
              '→ Pierces wall (3, 2)|(4, 2), counts East border touch, wraps to (0, 2)',
              '★ Stops at (1, 2) because (2, 2) is the Wizard’s origin tile',
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Four Geometric Rules',
            paragraphs: [
              '1. **Outer borders and The Exit:** Bouncing off an outer border with Reflection or crossing it with Wrap counts as touching that border for Strong Right Arm (East), Earth Heal (South), Energy (North), and Left Root (West). The Exit (#32) uses `last_outer`, the final outer border contacted anywhere on the Beam.',
              '2. **Demolition and The Pillar on every struck wall:** Regardless of slot order, Demolition (#31) and The Pillar (#38) trigger on the stopping wall, every inner wall pierced by Penetration, every inner wall bounced off by Reflection, and the beam-end exit edge when Short Beam + Penetration stops on an Animal directly before an inner wall. Because Build (#30) runs before the live beam walk, a new entry wall in front of the Wizard also triggers Debris (#2) and The Pillar (#38). If The Pillar spawns a Treasure onto the Wizard’s own tile, unified end-of-cast pickup collects it automatically.',
              '3. **Perpendicular Fire and L-corner double hits:** Fire (#1) hits strictly along the two perpendicular edges (`step_direction.perpendicular()`) from beam tiles empty of living Animals and fresh `killed_mask` corpses, and can hit Animals on another leg of a Reflection or Wrap Beam. Debris (#2) hits across all four blocked edges. An Animal at an inside Reflection corner touches two legs and takes 2 damage from one Fire or Debris slot.',
              '4. **Self-intersection and rotated Duplicate:** Because visited state tracks tile-and-axis pairs (horizontal vs. vertical), a Reflection or Wrap Beam can cross an earlier leg perpendicularly, while stopping before re-entering any tile along the same or opposite direction. Duplicate (#24) spawns copies perpendicular to each tile’s local `step_dir`, not the original cast direction.',
            ],
          },
        ],
      },
      {
        id: 'the-five-zones-and-secret-room',
        heading: 'The Five Zones',
        blocks: [
          {
            type: 'paragraph',
            text: 'Each Zone uses distinct wall-density parameters, shortcut passes, and two 50/50 five-Animal waves. Every generated room guarantees full 25-tile connectivity before Locks, spawns all five Animals beyond distance 2 from the Wizard, places a Key on a free non-Exit tile, and places the locked Treasure at the tile maximizing 2×d(Key) + d(Wizard) + d(Exit).',
          },
          {
            type: 'paragraph',
            text: 'Across 60,000 generated rooms (10,000 per room type), Optimal Loot Tour T* measures minimum walking actions from Wizard to Key, Key to unlocked Treasure, Treasure to Exit, plus 1 step out:',
          },
          {
            type: 'math',
            caption:
              'Shortest pure-walking loot tour T* compared against the 24-Action Reinforcement Frog timer.',
            latex:
              'T^* = d_{\\text{locked}}(W, K) + d_{\\text{unlocked}}(K, T) + d_{\\text{unlocked}}(T, E) + 1',
          },
          {
            type: 'table',
            caption:
              'Structural and combat profile across 10,000 generated rooms each ([[animal:0]] S = Shrimp, [[animal:1]] G = Ghost, [[animal:2]] L = Lizard, [[animal:3]] F = Frog, [[animal:4]] R = Rooster)',
            headers: [
              'Room',
              'Wall Bias (H, V)',
              'Avg Walls / Locks',
              'Optimal Loot Tour (vs. 24)',
              '50/50 Waves (Avg HP)',
            ],
            rows: [
              [
                'Zone 1',
                '(1/8, 1/8) Open',
                '4.85 Walls, 1.83 [[ui:lock]]',
                '16.16 (+7.84 margin; 0.87% > 24)',
                'SSGLL or SSSLL (7.0 HP, 0 R)',
              ],
              [
                'Zone 2',
                '(1/8, 3/8) Vertical',
                '9.24 Walls (7.05 V), 1.47 [[ui:lock]]',
                '18.40 (+5.60 margin; 9.60% > 24)',
                'SSLLF or SGLLL (8.5 HP, 0.5 F)',
              ],
              [
                'Zone 3',
                '(3/8, 3/8) + Open',
                '9.78 Walls, 1.30 [[ui:lock]]',
                '17.36 (+6.64 margin; 4.27% > 24)',
                'SGGFF or SGLLF (9.0 HP, G/F)',
              ],
              [
                'Zone 4',
                '(3/8, 3/8) + Locks',
                '8.72 Walls, 3.98 [[ui:lock]]',
                '15.95 (+8.05 margin; 2.50% > 24)',
                'SSGLR or GLLFF (10.0 HP, 0.5 R)',
              ],
              [
                'Zone 5',
                '(2/8, 2/8) Balanced',
                '9.01 Walls, 1.47 [[ui:lock]]',
                '18.25 (+5.75 margin; 7.63% > 24)',
                'SLFFR or SSGRR (12.0 HP, 1.5 R)',
              ],
              [
                '[[ui:secretDoor]] Secret Room',
                '(3/8, 2/8) Horizontal',
                '10.52 Walls, 1.36 [[ui:lock]]',
                '19.56 (+4.44 margin; 14.03% > 24)',
                'GGGFR or GGLFR (10.5 HP; 2.5 G, 1 R)',
              ],
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Room Topology Extremes',
            paragraphs: [
              'Zones 3 and 4 start from dense (3/8, 3/8) walls and inspect every inner wall whose two sides are at least 5 walking steps apart. Zone 3 opens each such wall with 50% probability, giving Zone 3 the highest Pillar rate (86.07% of rooms have an isolated wall).',
              'Zone 4 instead converts those detour walls into purple Locks (at least 1 shortcut Lock, averaging 3.98 Locks total). Before unlocking, Zone 4 averages 5.10 three-wall niches (99.89% have at least one).',
              'Unlocking removes every Lock at once, dropping niches to 2.61 and cutting the loot tour to 15.95 Actions. Cast Hidden Treasure before unlocking and The Pillar afterward.',
              'Zone 2 (7.05 vertical vs. 2.19 horizontal walls) and the Secret Room (10.52 walls, 2.5 Ghosts, 1 Frog, 1 Rooster) have the tightest clocks: 9.60% of Zone 2 rooms and 14.03% of Secret Rooms exceed 24 Actions on pure walking alone.',
            ],
          },
          {
            type: 'widget',
            widget: 'zone-atlas',
          },
        ],
      },
    ],
  },

  {
    slug: 'economy-and-rooms',
    order: 4,
    eyebrow: 'Chapter 4 - Economy',
    title: 'Economy',
    subtitle:
      'Floor Items, Keys and Locks, Treasure decks, the 10-Treasure cap, and Secret Rooms.',
    readingMinutes: 9,
    summary:
      'Cinco Paus separates floor Items from Treasures, draws rewards from two 5-card decks, and enforces a 10-extra-Treasure cap per Zone. Key banking and deck counting govern long-run progression.',
    sections: [
      {
        id: 'items-vs-treasures',
        heading: 'Floor Items',
        blocks: [
          {
            type: 'paragraph',
            text: 'Five floor Items exist, and four of them are official Treasures. Reward decks and Treasure-spawning Effects draw only from the four Treasures, never Keys. However, Polymorph (#23) rolls across all four other Item IDs and can turn a Treasure into a Key.',
          },
          {
            type: 'table',
            caption: 'The five floor Items of Cinco Paus v1.10',
            headers: ['Item', 'Treasure?', 'Score', 'Immediate Effect'],
            rows: [
              [
                '[[item:0]] Key',
                'No',
                '+1 pt',
                'Unlocks all purple Locks if Zone is locked; otherwise stores +1 Key (cap 5).',
              ],
              [
                '[[item:1]] Gem',
                'Yes',
                '+1 pt',
                'Stores +1 Gem. Reaching 5 stored Gems opens a progression modal at turn end.',
              ],
              [
                '[[item:2]] Potion',
                'Yes',
                '+1 pt',
                'Restores +1 Health (cap 5) and cures Wizard Toxic even at 5 Health.',
              ],
              [
                '[[item:3]] Book',
                'Yes',
                '+1 pt',
                'Reveals 1 random unrevealed slot across your five active Wands.',
              ],
              [
                '[[item:4]] Chest',
                'Yes',
                '+5 pts',
                'Awards 5 Score with no secondary effect.',
              ],
            ],
          },
        ],
      },
      {
        id: 'the-key-rule',
        heading: 'Key Rules',
        blocks: [
          {
            type: 'paragraph',
            text: 'A floor Key performs one job per pickup, and unlocking the current Zone takes priority over banking a Key for a Secret Door.',
          },
          {
            type: 'code',
            caption: 'Key pickup and auto-unlock rules (crates/cinco-core/src/step.rs)',
            code: `On collecting a Key:
  score += 1
  if Zone still has an active locked_treasure:
    open ALL purple Locks (clears locked_treasure)
    // Stored Keys unchanged (+0)
  else if keys < 5:
    keys += 1   // banked toward 5-Key Secret Door

Auto-Unlock (checked after every Move and Wand slot):
  if locked_treasure is gone (collected, warped, moved, destroyed)
  OR locked_treasure is reachable from Wizard over Open edges:
    open ALL purple Locks (clears locked_treasure)`,
          },
          {
            type: 'paragraph',
            text: 'If you collect, move, or reach the locked Treasure before touching the Key, auto-unlock opens every Lock in the Zone. Picking up the floor Key afterward awards 1 Score and stores 1 Key toward a Secret Door.',
          },
          {
            type: 'board',
            caption:
              'Lock-bypass with Demolition (#31). Locked Treasure at (4, 0) has a solid Wall on its West edge and a purple Lock on its South edge. Breaking the West wall auto-unlocks the Zone so the Key banks +1 Key.',
            cells: [
              ['.', '.', 'W', '→', 'T'],
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
              ['.', 'K', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
            ],
            doors: [{ kind: 'exit', side: 'south', slot: 4 }],
            walls: [[4, 0, 'west']],
            locks: [[4, 0, 'south']],
            legend: [
              '[[wizard]] Wizard at (2, 0) casting Demolition East into wall (3, 0)|(4, 0)',
              '[[item:4]] Locked Treasure at (4, 0) behind a solid West wall',
              '[[ui:lock]] Purple Lock on the South edge of (4, 0), auto-unlocked when the West wall breaks',
              '[[item:0]] Key at (1, 3) collected after unlock to bank +1 Key (+1 Score)',
              '[[ui:exitDoor]] Exit Door on the South outer border below (4, 4)',
            ],
          },
          {
            type: 'bullets',
            items: [
              '**Wand bypasses:** Demolition (#31) breaking a side Wall; Penetration (#40) with Collection (#35), Teleport (#20), Teleport Other (#21), or Time Warp (#27); or Duplicate (#24) copying the Key so the first unlocks and the second stores +1.',
              '**Artifact bypasses:** Long Hand (Artifact 1) collecting the locked Treasure remotely (and Upgrade 13 both unlocks and stores +1 Key); or Open upgrades on Haruspex (+5), Recharge Lantern (+22), and Trash Rod (+75) opening Locks before you grab the Key.',
              '**Extra Keys:** Polymorph (#23) on an unlocked board has a 25% chance to turn any non-Key Item into a Key. Stored Keys persist across Zones and Games up to 5; extra Keys at 5/5 still grant 1 Score.',
            ],
          },
        ],
      },
      {
        id: 'the-two-5-card-decks',
        heading: 'Treasure Decks',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every Game draws Treasures from two shuffled 5-card decks: one for the five locked Zone Treasures and one for all extra Treasures.',
          },
          {
            type: 'bullets',
            items: [
              '`zone_deck` **(5 locked Zone Treasures):** Shuffles [Gem, Potion, Book, Book, Chest] at Game start and deals one to each Zone 1 through 5. Every Game guarantees 1 Gem, 1 Potion, 2 Books, and 1 Chest (9 locked points + 5 Key points = 14 baseline points). If the Chest has not appeared by Zone 4, Zone 5 is guaranteed to hold it.',
              '`extra_deck` **(all extra Treasures and Secret Room locked Treasure):** Refills when empty with one of each of the four Treasures plus one uniform wildcard X from {Gem, Potion, Book, Chest}, shuffled into a 5-card batch.',
            ],
          },
          {
            type: 'paragraph',
            text: 'Every draw from `extra_deck` has an exact 25% marginal chance per Treasure type, with 5× (80%) lower 5-draw variance than independent rolls. Each 5-card cycle contains 1 Chest (75%) or 2 Chests (25%), making card-counting reliable.',
          },
          {
            type: 'math',
            caption:
              'Expected value per extra_deck draw in Stages 1–2 versus Stage 3 (where 5 Gems convert to a 5-point Chest, giving each Gem a 2.00-point floor).',
            latex:
              '\\mu_{1,2} = \\frac{1 + 1 + 1 + 5}{4} = 2.00\\text{ pts}, \\qquad \\mu_3 = \\frac{2 + 1 + 1 + 5}{4} = 2.25\\text{ pts}',
          },
          {
            type: 'table',
            caption: 'Card-counting extra_deck: exact [[item:4]] Chest odds in the current 5-card cycle',
            headers: ['Draws Seen', 'Chests Seen', 'Next Draw Is [[item:4]] Chest', 'Action'],
            rows: [
              ['0', '0', '25.00%', 'Fresh 5-card cycle baseline'],
              ['2', '0', '38.10%', 'Cycle is Chest-heavy'],
              ['2', '2', '0.00%', 'Both Chests drawn; 0 Chests remain in cycle'],
              ['3', '0', '53.85%', 'Over half chance of Chest next'],
              ['4', '0', '100.00%', 'Guaranteed Chest next; prepare Duplicate or Long Hand +12'],
              ['4', '1', '14.29%', '1-in-7 chance at wildcard 2nd Chest'],
            ],
          },
          {
            type: 'widget',
            widget: 'deck-odds',
          },
        ],
      },
      {
        id: 'ten-treasure-hard-cap',
        heading: 'The 10-Treasure Cap',
        blocks: [
          {
            type: 'paragraph',
            text: 'Each Zone and Secret Room tracks one shared counter capped at 10 extra Treasures. It resets to 0 on Zone Exit or Secret Door entry and applies across every extra generator:',
          },
          {
            type: 'bullets',
            items: [
              'Rooster death drops, Golden (#39) kills (including delayed Thorns, Toxic, and Protect reflection kills), Duplicate (#24) copies of floor Items, Lost Treasure (#36), Hidden Treasure (#37), and The Pillar (#38).',
              'Artifact spawns: Haruspex +1, Permutation Sphere +29, Scarecrow +46, Mushrooms +53 and +55, and Escape Cloak +61.',
              'At 10/10, Roosters drop nothing, Duplicate stops copying Items, and Golden neither spawns a Treasure nor reveals.',
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            title: 'Maximizing the 10-Treasure Cap',
            paragraphs: [
              'A random `extra_deck` spawn averages 2.00–2.25 points (20.0–22.5 points per capped Zone), whereas Duplicate (#24) on a Chest pays 5.00 deterministic points per slot (up to +50 points per Zone). Duplicate a Chest before filling cap slots with random drops.',
              'At 10/10, use Time Warp (#27) to move Roosters or Chests into the next Zone’s 0/10 cap. Mushrooms +53 (Treasure of Five) is the sole overshoot quirk: it checks the 10-Treasure limit once before spawning all 5 Treasures, allowing a Zone at 9/10 to reach 14/10.',
            ],
          },
        ],
      },
      {
        id: 'five-gem-artifacts-and-secret-rooms',
        heading: 'Secret Rooms',
        blocks: [
          {
            type: 'paragraph',
            text: 'Gems and Keys carry across Zones and Games throughout a Streak. Ending a turn — or entering a new Zone after a warped 5th Gem lands on the Wizard’s arrival tile — with 5 or more Gems and no open modal spends 5 Gems across three stages:',
          },
          {
            type: 'ordered',
            items: [
              '**Stage 1 (0–4 owned Artifacts):** Choose 1 of the next 2 Artifacts from the shuffled 10-Artifact deck. If the active tray is non-empty, the new Artifact inserts behind the front slot without evicting `active[0]`.',
              '**Stage 2 (5 Artifacts, 1+ unmaxed):** Pick an unmaxed Artifact (from 2 random unmaxed slots, or directly if 1 remains) and choose 1 of 2 never-offered upgrades from its 8-upgrade pool, up to 20 total upgrades.',
              '**Stage 3 (all 5 Artifacts maxed at 20/20):** Opens Treasure Choice (*Escolha tesouro*) with Two Potions (+2 Health, +2 Score), Two Books (2 Wand reveals, +2 Score), or The Chest (+5 Score). This fixes each Gem’s Stage-3 value at 1 + 1 = 2.00 points.',
            ],
          },
          {
            type: 'paragraph',
            text: 'Spending 5 Keys at a Secret Door enters the Secret Room without incrementing the Zone number. The five active Wands recharge +1 (Personal Wand does not recharge), the 10-Treasure cap and timer reset, and the locked Treasure draws from `extra_deck` so `zone_deck` loses no card.',
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Secret Room Entry Rules',
            paragraphs: [
              'Entering a Secret Room opens a modal: with at least 1 unmaxed Artifact it grants an Artifact Upgrade; with 0 Artifacts it offers Two Potions, Two Books, or Two Gems (+2 Gems, +2 Score); with all 5 Artifacts maxed it offers Two Potions, Two Books, or The Chest (+5 Score).',
              'Exiting a Secret Room advances directly to the next main Zone (or wins the Game if entered from Zone 5). Collect the current Zone’s Key and Treasure before entering its Secret Door.',
            ],
          },
        ],
      },
    ],
  },

  {
    slug: 'strategy',
    order: 5,
    eyebrow: 'Chapter 5 - Strategy',
    title: 'Strategy',
    subtitle:
      'Resource trade-offs, blind-fire thresholds, checkerboard parity, and 50-Game Streak rules.',
    readingMinutes: 12,
    summary:
      'Consistent wins depend on balancing Health, Wand information, and the 24-Action timer. This chapter covers blind-fire math, parity control, species tactics, and Streak scaling.',
    sections: [
      {
        id: 'three-resources',
        heading: 'Core Resources',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every tactical decision trades among three finite resources:',
          },
          {
            type: 'bullets',
            items: [
              '**Health (max 5):** Survival runway across all five Zones. Because `zone_deck` guarantees only 1 locked Potion per Game, avoidable melee damage compounds into later Zones.',
              '**Information (25 hidden Wand slots):** Unspent Charges reset on Zone Exit. Zones 1 and 2 convert surplus Charges into identified Effects before Frogs and Roosters appear.',
              '**Tempo (24-Action timer):** Chasing Ghosts across open tiles or zigzagging through Zone 2 risks spawning a 3-Health Reinforcement Frog.',
            ],
          },
          {
            type: 'paragraph',
            text: 'Spend surplus Charges early in safe lanes to scout Wands, use melee parity to save Charges against 1-HP and 2-HP Animals, and exit dense Zones before the 24-Action timer expires.',
          },
        ],
      },
      {
        id: 'opening-and-crossover',
        heading: 'Zone Openings',
        blocks: [
          {
            type: 'paragraph',
            text: 'Before moving on Turn 1, map the Key → Treasure → Exit path (especially in Zone 2 and the Secret Room), check for Lock-bypasses to bank the Key, and measure distance parity to nearby Animals.',
          },
          {
            type: 'paragraph',
            text: 'Simulating 50,000 fresh-prior blind casts per species defines a sharp crossover at 3 Health:',
          },
          {
            type: 'table',
            caption:
              'Blind-fire versus odd-parity melee expected Health cost across all 5 species (50,000 simulated fresh casts each)',
            headers: [
              'Species (HP)',
              'Odd-Parity Melee',
              'Blind-Fire Cost (Open / Wall-Backed)',
              'Optimal Rule',
            ],
            rows: [
              [
                '[[animal:0]] Shrimp (1 HP)',
                '0.00 HP',
                '0.71 HP / 0.64 HP',
                'Always melee. Blind-firing risks Duplicate, New Shrimp, Explosion, and upward Polymorph.',
              ],
              [
                '[[animal:1]] Ghost (1 HP)',
                '0.00 HP',
                '0.64 HP / 0.58 HP',
                'Do not blind-fire point-blank. Corner it, or 1-hit with Strong Right Arm or Sleep.',
              ],
              [
                '[[animal:2]] Lizard (2 HP)',
                '1.00 HP',
                '1.26 HP / 1.17 HP',
                'Melee at 2+ Health. Blind-fire in an open lane only at 1 Health (62.5% survival vs. 0% melee).',
              ],
              [
                '[[animal:3]] Frog (3 HP)',
                '2.00 HP',
                '1.93 HP / 1.84 HP',
                'Blind-fire. Saves 0.07–0.17 Health and yields ~14 bits of Wand information.',
              ],
              [
                '[[animal:4]] Rooster (4 HP)',
                '3.00 HP',
                '2.66 HP / 2.58 HP',
                'Always blind-fire. Saves 0.34–0.42 Health with 0.00% upward-Polymorph risk.',
              ],
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            title: 'Wall-Backed Shots at 1 Health',
            paragraphs: [
              'Firing at a wall-backed Frog or Rooster normally beats an open lane because it enables Exact Target (#13) and blocks New Shrimp behind them. However, at 1 Health and point-blank range, a wall-backed cast lets Explosion (#3) kill you 10.63% of the time. At 1 Health, prefer an open lane behind the target (62.49% survival vs. 56.86% wall-backed) or cast from 2+ tiles away.',
            ],
          },
          {
            type: 'widget',
            widget: 'blind-fire-matrix',
          },
          {
            type: 'paragraph',
            text: 'See **Expert Playbook** for phase checklists built on these thresholds, and **Formal Theorems** for the Monte Carlo tables and proofs.',
          },
        ],
      },
      {
        id: 'bipartite-parity',
        heading: 'Checkerboard Parity',
        blocks: [
          {
            type: 'paragraph',
            text: 'Assign each tile (x, y) color 0 when x + y is even and color 1 when x + y is odd. Every orthogonal step flips color between 0 and 1 regardless of Walls.',
          },
          {
            type: 'paragraph',
            text: 'Same-color tiles always have even walking distance (2, 4, 6…), and opposite-color tiles always have odd distance (1, 3, 5…).',
          },
          {
            type: 'board',
            caption:
              'Even parity on a 5×5 checkerboard. Wizard W at (1, 2) and Lizard L at (3, 2) both stand on color 1, distance 2 apart. Stepping onto (2, 2) hands the Lizard the first attack.',
            cells: [
              ['0', '1', '0', '1', '0'],
              ['1', '0', '1', '0', '1'],
              ['0', 'W', '0', 'L', '0'],
              ['1', '0', '1', '0', '1'],
              ['0', '1', '0', '1', '0'],
            ],
            legend: [
              '0 / 1 Alternating tile colors (x + y) mod 2',
              '[[wizard]] Wizard on color 1 at (1, 2)',
              '[[animal:2]] Lizard (2 HP) on color 1 at (3, 2), even distance 2 from Wizard',
            ],
          },
          {
            type: 'paragraph',
            text: 'Compare the two lines against this Lizard:',
          },
          {
            type: 'ordered',
            items: [
              '**Step onto (2, 2):** You move adjacent on color 0. On the Animal phase, the Lizard attacks first (-1 Health). Next turn you deal 1 damage and take a second hit (-1 Health). On Turn 3 you kill it. Total cost: 2 Health.',
              '**Stall on (1, 2):** Cast a non-Instant dud Wand or non-instant Artifact without moving. On the Animal phase, the Lizard steps onto (2, 2) and cannot attack on the same turn. Next turn you strike first (2 → 1 HP), take one hit (-1 Health), and finish it. Total cost: 1 Health.',
            ],
          },
          {
            type: 'paragraph',
            text: 'Walking around a pillar never fixes even parity because both actors flip color on every step. Across 10,000 generated Zones, 46.49% of Lizards and Frogs spawn on even parity. In 1,258 of 1,258 (100.00%) simulated even-parity duels, flipping parity at distance 2 saves exactly 1.00 Health (2 → 1 on Lizard, 3 → 2 on Frog).',
          },
          {
            type: 'math',
            caption:
              'Bipartite parity invariance: writing χ(x, y) = (x + y) mod 2, simultaneous single steps leave relative color difference unchanged.',
            latex:
              'p_{t+1} = \\bigl(\\chi(W_t) + 1\\bigr) \\oplus \\bigl(\\chi(A_t) + 1\\bigr) = \\chi(W_t) \\oplus \\chi(A_t) = p_t \\pmod{2}',
          },
          {
            type: 'bullets',
            items: [
              '**Self-stall flips:** Cast any non-Instant, non-odd-length-Teleport Wand (including a dud into an empty lane), use a non-instant Artifact, or bump a different adjacent Animal.',
              '**Foe-stall flips:** Cast an Instant Wand, let a 5th-turn Toxic tick skip the Foe, wake a sleeping Foe, let an Eat Corpses Foe heal on blood, or jam allies in a narrow lane.',
              '**Even-length Teleport:** Teleport (#20) across 2 or 4 tiles keeps your tile color while the Foe steps once, flipping parity.',
            ],
          },
          {
            type: 'widget',
            widget: 'parity-explorer',
          },
        ],
      },
      {
        id: 'fighting-each-animal',
        heading: 'Species Combat',
        blocks: [
          {
            type: 'bullets',
            items: [
              '[[animal:0]] **Shrimp (1 HP):** Melee on odd parity (or flip even parity at distance 2) for 0 damage. Leave a Shrimp alive only to trigger Shrimp Cocktail while wounded, create blood for Blood (#14), or block a Ghost escape tile.',
              '[[animal:1]] **Ghost (1 HP):** Do not chase in open space. Herd it into a corner, dead-end, or another Animal so 0 escape tiles remain, or kill directly with Strong Right Arm or Sleep.',
              '[[animal:2]] **Lizard (2 HP):** Claim odd parity so melee costs 1 Health. Save offensive Wands for Frogs, Roosters, or multi-Lizard lanes unless at 1 Health.',
              '[[animal:3]] **Frog (3 HP):** Odd-parity melee costs 2 Health (40% of max Health). Spend blind-fire casts, Sleep, Toxic, Time Warp, or Frog Statue on Frogs.',
              '[[animal:4]] **Rooster (4 HP):** Spawns in Zones 4–5 (avg 2.0 per Game) and Secret Room (1.0). Use blind-fire or dedicated killers. At Stage 3, Expensive Kill (#48) on a Rooster nets +1.25 expected points (+2.25 drop minus 1.00 Gem cost) and saves up to 3 Health. At 10/10 extra Treasures, Time Warp Roosters to the next Zone.',
            ],
          },
        ],
      },
      {
        id: 'lock-bypassing-and-scoring',
        heading: 'Score Optimization',
        blocks: [
          {
            type: 'paragraph',
            text: 'Four economic habits govern high Score and fast Artifact upgrades:',
          },
          {
            type: 'ordered',
            items: [
              '**Bypass Locks before grabbing the Key:** Banking Keys opens Secret Rooms faster for extra Artifact Upgrades (or Stage-3 Chests), a fresh 10-Treasure cap, and a guaranteed Rooster.',
              '**Reserve cap slots for Chests:** With Duplicate (#24) and a Chest, duplicate the Chest first (+5.00 pts per slot) before spending cap slots on random 2.00–2.25-pt drops.',
              '**Sequence Zone 4 around Lock collapse:** Cast Hidden Treasure (#37) before unlocking (5.10 niches vs. 2.61 after), and cast The Pillar (#38) afterward when removed Locks isolate walls.',
              '**Use Zone 5 Victory carryover:** Exiting Zone 5 carries your Exit side into Game k+1 Zone 1 Entrance, plus every Time-Warped Item, charmed Friend, and living Scarecrow (+44). Kill any hostile Follow Next Zone (#19) Foe before exiting Zone 5.',
            ],
          },
        ],
      },
      {
        id: 'thinking-in-50-game-streaks',
        heading: 'Streak Scaling',
        blocks: [
          {
            type: 'paragraph',
            text: 'Across a 50-Game Streak, one new Animal upgrade activates every 5 wins until all 10 upgrades (one Wand and one Trait per species) are active by Game 50. Winning Zone 5 of Game 50 (Streak 49 → 50) completes the campaign and resets Streak, Streak Score, Gems, and Keys to 0:',
          },
          {
            type: 'math',
            caption:
              'Active Streak Animal upgrades after s consecutive wins (0 in Games 1–4; 1 on Game 5 unlocking Drain #25; 10 on Game 50+).',
            latex: 'U(s) = \\min\\!\\left(\\left\\lfloor\\frac{s + 1}{5}\\right\\rfloor,\\; 10\\right)',
          },
          {
            type: 'paragraph',
            text: 'Species spawn weights are uneven across a 5-Zone Game. Shrimps and Lizards spawn 7.50 times each (30% of 25 spawns), Frogs and Ghosts 4.00 times each, and Roosters 2.00 times.',
          },
          {
            type: 'paragraph',
            text: 'An early First Strike Double, Wand Attack, Wand Sleep, or Wand Discard Artifact on Shrimps or Lizards strikes 3.75× more often than on Roosters. Any specific upgrade lands on at least one species in 40.95% of Streaks.',
          },
          {
            type: 'table',
            caption: 'Species spawn frequency across a 5-Zone Game',
            headers: ['Species', 'Avg Spawns / Game', 'Share of 25', 'Relative Frequency'],
            rows: [
              ['[[animal:0]] Shrimp', '7.50', '30.0%', '3.75× (Zone 1 heavy)'],
              ['[[animal:2]] Lizard', '7.50', '30.0%', '3.75× (Zones 1–2 heavy)'],
              ['[[animal:3]] Frog', '4.00 (+ reinforcements)', '16.0%', '2.00×'],
              ['[[animal:1]] Ghost', '4.00 (+ 2.5 Secret)', '16.0%', '2.00×'],
              ['[[animal:4]] Rooster', '2.00 (+ 1.0 Secret)', '8.0%', '1.00× (Zones 4–5 only)'],
            ],
          },
          {
            type: 'bullets',
            items: [
              '**Blocking Pass-0 Animal Wands:** Adjacent open melee outranks Pass-0 Wand casting. Stepping next to a Wand with Sleep or Wand with Discard Artifact Foe forces a 1-damage melee swing instead of its Wand. A 4 → 0 Toxic tick also cancels Pass-0 casting.',
              '**Pass-0 chains and friendly fire:** Hostile Pass 0 runs 2 passes before movement (Friendlies get 1), so Wand with Teleport can move you into a second Foe’s Wand with Attack on the same turn. Hostile Wand with Attack, Toxic, and Sleep hit all non-entering actors including fellow Foes. Watch off-LOS Wands (Heal, Shrimp, Collection) because Wand with Collection can erase locked Treasures or Chests.',
              '**Eat Corpses, Phase Walls, and Wizard Toxic:** An injured Eat Corpses Foe on blood heals +1 Health and skips adjacent melee. Phase Walls phases through inner Walls and Locks during pursuit but still requires an Open edge to melee. Wizard Toxic ticks every 10 Actions, persists across Zones, and is cured by any heal (including a Foe’s Wand with Heal), even at 5 Health.',
              '**Artifact queue ordering:** Embaralhar pins Haruspex (+0) first, Recharge Lantern (+19) second-to-last, and Trash Rod (+79) last. Even without +79, Trash Rod never shuffles into `active[0]` when you own 2+ Artifacts; it can sit at `active[0]` with 0 spent only if drafted first before later Artifacts insert behind it, or via Trocar.',
              '**Upgrading and recycling Artifacts:** Upgrading a discarded Artifact never recharges it, except Personal Wand + Poupança (68–71), which adds +1 Charge and prepends Personal Wand to `active[0]`. With Trash Rod +77 (Reciclar Caro), discard only your two best Artifacts before firing so the 1-Gem random second recycle returns the exact second Artifact into `active[1]`.',
              '**High-value Artifact upgrades:** Mushrooms +54 (Curar) bridges through and heals the Wizard without counting the Wizard in Mushrooms +55 (Tesouro de Um), giving both +1 Health and 2 Treasures from one adjacent Animal (Scarecrow is excluded from base Mushrooms). Long Hand +9 full-heals only the Wizard to 5/5, +10 reveals an entire Wand from one Book, and +8 kills a Rooster and collects both its drop and any underlying Item.',
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            title: 'Explosive Scarecrow Radius',
            paragraphs: [
              'Foes prioritize attacking Scarecrow over the Wizard, and Upgrade 44 carries a living Scarecrow across Zones and Victory. However, when a Scarecrow with Upgrade 45 (Explosão) dies, it deals 1 damage to the entire 3×3 neighborhood, including the Wizard, Friends, and diagonal tiles.',
            ],
          },
          {
            type: 'paragraph',
            text: 'Continue to **Expert Playbook** for phase-by-phase Streak checklists, or visit **Formal Theorems** for proofs, probability tables, and quantitative bounds.',
          },
        ],
      },
    ],
  },
];

export function getChapter(slug: string): GuideChapter | undefined {
  return CHAPTERS.find((chapter) => chapter.slug === slug);
}
