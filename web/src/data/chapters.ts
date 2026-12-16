import type { GuideChapter } from './types';

export const CHAPTERS: readonly GuideChapter[] = [
  {
    slug: 'turn-structure',
    order: 1,
    eyebrow: 'Chapter 1 · Foundations',
    title: 'How a Turn Works',
    subtitle:
      'From a single step on the 5×5 grid to Animal AI, sleeping, and the 24-action clock.',
    readingMinutes: 8,
    summary:
      'Every decision in Cinco Paus happens inside one crisp, deterministic rhythm: your Action, the Animal phase, and the ticking 24-action clock. Master this sequence and the dungeon stops feeling chaotic.',
    sections: [
      {
        id: 'the-board-and-doors',
        heading: 'The 5×5 Dungeon and Its Doors',
        blocks: [
          {
            type: 'paragraph',
            text: 'At first glance, Cinco Paus looks almost impossibly tiny. A single Zone is a five-by-five square of floor tiles — twenty-five spaces in total — bounded by outer walls and divided inside by thin solid Walls and glowing purple Locks. Yet that tight board is the whole reason the game feels electric: there is never an empty hallway to hide in, and every tile you give up matters.',
          },
          {
            type: 'paragraph',
            text: 'A single Game consists of five main Zones (Zone 1 through Zone 5), plus an optional detour into a Secret Room if you bring five Keys to a Secret Door. You play as the Wizard (O Bruxo), who begins each Game with 5 Health and carries that Health from Zone to Zone. Stepping through the Exit Door of Zone 5 wins the Game and extends your Streak by one — all the way through Game 50, where winning your 50th consecutive Game completes the 50-Game Streak campaign and resets your Streak, Streak Score, Gems, and Keys back to zero.',
          },
          {
            type: 'board',
            caption:
              'Anatomy of a typical Zone 1 room on turn 1. The Wizard starts at the Entrance Door, every Animal spawns strictly farther than two walking steps away, and the locked Treasure sits far from both the Key and the Exit.',
            cells: [
              ['.', '.', '.', '.', 'T'],
              ['.', '.', 'K', 'G', '.'],
              ['W', '.', '.', 'S', '.'],
              ['.', '.', 'S', '.', 'L'],
              ['.', 'L', '.', 'E', '.'],
            ],
            legend: [
              'W — Wizard standing at the West Entrance Door (0, 2)',
              'E — Exit Door on the South wall (3, 4)',
              'K — Floor Key waiting to unlock the Zone',
              'T — Locked Treasure enclosed by purple Locks at (4, 0)',
              'S, G, L — Five Animals (Shrimps, Ghost, Lizards), all spawned beyond graph distance 2 from W',
            ],
          },
          {
            type: 'bullets',
            items: [
              'Entrance and Exit Doors sit on different outer sides, and the Exit never spawns on the Wizard’s starting tile. When you exit a Zone, you enter the next Zone on the opposite side in the matching row or column.',
              'One randomly chosen Zone in each Game also holds a Secret Door on a third outer side (never sharing the Entrance side, Exit side, or starting tile).',
              'Inner edges between adjacent tiles are either Open, a solid Wall, or a purple Lock. Both Walls and Locks block normal movement; purple Locks vanish across the entire Zone once unlocked.',
            ],
          },
        ],
      },
      {
        id: 'your-action',
        heading: 'Your Action: Moving, Bumping, Casting, and Artifacts',
        blocks: [
          {
            type: 'paragraph',
            text: 'Cinco Paus is strictly turn-based. Nothing moves until you commit one Action: move one tile orthogonally (West, North, East, or South), cast a charged Wand in one of those four directions, or activate the front Artifact in your tray during Streak play. There is no “wait in place” button — a tiny omission that quietly drives half of the game’s tactics.',
          },
          {
            type: 'ordered',
            items: [
              'Walking onto an open tile moves the Wizard there, immediately picks up any floor Item on that tile, and triggers floor Thorns if present (dealing 1 damage and clearing the Thorns). One subtle timing detail: picking up a Book by walking onto it — or landing on one via Teleport — defers the random Wand slot reveal until the start of the Animal phase, right after actor turn order is shuffled and BEFORE any Animal acts (or right before returning if Instant skips the Animal phase). By contrast, Collection and Long Hand reveal a Book immediately.',
              'Walking through the Exit Door immediately leaves the Zone — no Animal phase runs, your five active Wands each recharge by +1 Charge (capped at 1, or up to 6 with Savings), and Health, Strong Right Arm, and Wizard Toxic carry forward while Protect, Left Root, and the 24-action clock reset.',
              'Bumping an adjacent Animal performs a melee attack for 1 damage without stepping onto its tile (or an instant kill if Strong Right Arm is armed, consuming that buff). If you melee a sleeping Animal without killing it, it wakes up — and skips its counter-attack for that turn.',
              'Casting a Wand is legal only when that Wand has at least 1 Charge AND the tile edge directly in front of the Wizard is Open — even if the Wand has Penetration. Casting clears Left Root, spends 1 Charge, traces the Beam, and executes all five Effect slots strictly top-to-bottom.',
              'Using an Artifact activates the front Artifact in your queue. Most Artifact actions take a full turn and hand control to the Animals, unless upgraded with an Instant upgrade (Recharge Lantern or Trash Rod).',
            ],
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'How Melee Works Against a Ghost',
            paragraphs: [
              'Bumping an awake Ghost is different from bumping any other Animal. Instead of taking damage, the Ghost flees to a random open, unoccupied neighboring tile (never onto the Wizard), the Wizard steps into the Ghost’s former tile, and that Ghost skips its turn. Only when a Ghost has zero legal escape tiles — cornered against Walls, Locks, or other Animals — does your bump deal 1 damage and kill it.',
              'Two rules override Ghost fleeing completely: a sleeping Ghost cannot flee, and an armed Strong Right Arm bypasses fleeing entirely, killing even a wide-open awake Ghost on a single melee bump.',
            ],
          },
          {
            type: 'board',
            caption:
              'A cornered Ghost in (4, 0). The North and East edges are outer walls, the Wizard blocks West (3, 0), and a Shrimp occupies South (4, 1). Bumping East kills the Ghost immediately for zero damage.',
            cells: [
              ['.', '.', '.', 'W', 'G'],
              ['.', '.', '.', '.', 'S'],
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
            ],
            legend: [
              'W — Wizard at (3, 0) bumping East',
              'G — Ghost trapped in the corner (4, 0) with zero free escape tiles',
              'S — Shrimp at (4, 1) sealing the Ghost’s only other open neighbor',
            ],
          },
        ],
      },
      {
        id: 'the-animal-phase',
        heading: 'The Animal Phase: Turn Order, Pathfinding, and Factions',
        blocks: [
          {
            type: 'paragraph',
            text: 'Right after your Action resolves — and after the engine checks whether the locked Treasure is gone or reachable (auto-unlocking all Locks) and ticks Wizard Toxic if poisoned — every surviving Animal takes its turn. Understanding the exact order inside this phase prevents most “how did that hit me?” surprises.',
          },
          {
            type: 'paragraph',
            text: 'First, the engine shuffles all actors on the board into a single turn order for this round — and immediately fires any deferred Book reveal (from walking or Teleporting onto a Book) right after that shuffle, BEFORE a single Animal acts. Next comes the pre-Pass-0 Toxic tick for every already-poisoned Animal, followed by Pass 0 Streak Animal Wands (Hostiles get 2 full passes, then Friendlies get 1 pass) BEFORE either faction moves. Only after Foe Pass 0 finishes does passive Escape Cloak check adjacent threats; then Foes take their movement pass, and finally Friends and Scarecrow take theirs.',
          },
          {
            type: 'code',
            caption: 'Exact per-turn resolution pipeline in Cinco Paus v1.10',
            code: `1. Execute Wizard Action (Move, Melee, Cast Wand, or Use Artifact)
2. Auto-unlock all Locks if locked Treasure is gone OR reachable over Open edges
3. Tick Wizard Toxic (every 10 player Actions -> 1 dmg; cured by any heal)
4. If Cast had Instant AND >= 1 non-Scarecrow Animal can actually act:
       reveal Instant, run deferred Book reveal (if any), check 5-Gem offer,
       and END TURN (skip Animal phase & 24-action clock!)
5. Animal Phase:
       a) Shuffle actor order -> run deferred Book reveal right here (BEFORE any actor acts!)
       b) Pre-Pass-0 Toxic tick (all already-poisoned non-entering, non-skipped Animals):
              tc in 0..3 -> tc += 1
              tc == 4    -> tc = 0, mark toxic_triggered (blocks Pass-0 Wand & movement,
                            queues deferred 1 dmg on its faction wave)
       c) Pass 0 (Streak Game 5+, BEFORE movement):
              Hostiles run 2 passes (enabling WandTeleport -> WandAttack chains;
                  beams hit ALL non-entering actors including friendly fire!)
              Friendlies run 1 pass
       d) Foes pass (friendly = false):
              Check passive Escape Cloak AFTER Foe Pass 0 (counts only awake, non-entering,
                  non-skipped, non-toxic_triggered Foes open-adjacent to Wizard)
              Run Foes in circular trapped-actor retry queue; flush deferred hazards at wave end
       e) Friends & Scarecrow pass (friendly = true):
              Run Friends in their own circular trapped-actor retry queue; flush deferred hazards
6. Tick 24-action clock (on 1 -> 0, queue a Reinforcement Frog)
7. Check 5-Gem modal offer, then resolve Wizard Sleep (up to 5 auto-turns)`,
          },
          {
            type: 'paragraph',
            text: 'Inside the Foe and Friend movement passes, every single Animal follows the exact same decision checklist — all five species share one unified weighted wave-BFS pathfinder, differing only in Health, Ghost fleeing, Rooster drops, and any Streak upgrades they carry:',
          },
          {
            type: 'ordered',
            items: [
              'Entering Reinforcement Frog: steps out of the doorway onto the board tile, queues Thorns if present, marks itself as having acted, and finishes its turn.',
              'Toxic damage trigger (already ticked pre-Pass-0!): every already-poisoned Animal already ticked 0 → 1 → 2 → 3 → 4 → 0 before Pass 0 (including while asleep, while fled, and on Scarecrow; Animals freshly poisoned mid-turn by a hostile Wand with Toxic start at 0). Any Animal that rolled 4 → 0 queues 1 deferred Toxic damage at the end of its faction wave and, if awake, skips its Pass-0 Wand, move, and melee attack for the turn.',
              'Symmetric Sleeping wake: ANY sleeping Animal — Foe OR Friend, including a sleeping Ghost! — wakes up if open-adjacent to ANY awake, non-Ghost opposing-faction actor (unless put to sleep on this exact cast). Awake Ghosts are quiet (they never wake sleepers), while sleeping Ghosts are not deaf — and waking up spends the Animal’s turn (acted_mask), which also prevents a woken Ghost from fleeing later on the same turn.',
              'Scarecrow and Eat Corpses: Scarecrow stays rooted and attacks adjacent matching Foes if upgraded. An injured Animal with Streak trait Eat Corpses standing on blood heals +1 Health and skips attacking — even while standing right beside the Wizard.',
              'Adjacent melee attack (strictly Open edges only!): if open-adjacent to an opposing target, the Animal attacks. Even with Streak trait Phase Walls (#11), melee attacks ALWAYS strictly require an Open edge — an Animal can never bite across a Wall or Lock! Foes strictly prioritize Scarecrow over the Wizard when open-adjacent to both (though an armed Escape Cloak still catches any Wizard-adjacent Foe even if it also borders a Scarecrow, reflecting 1 damage; Wand Protect reflects the attacker’s actual strike damage — including 2 damage back onto First Strike Double!).',
              'Weighted wave-BFS pursuit: if not open-adjacent to a target, the Animal runs a unified wave-BFS from its tile with exact step weights: +1 per open empty tile, +25 to step through an awake ally, +55 to step through a sleeping ally, plus a +100 penalty for an ally standing directly adjacent at step 0. Animals with Phase Walls (#11) can phase across inner Walls and Locks during pursuit — and even prefer equal-length paths that cross Walls after step 0 (d > 0) — yet still route toward an Open edge to land melee. If completely walled off, the Animal steps onto a random open neighbor.',
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Why Allies Never Permanently Traffic-Jam: The Circular Retry Queue',
            paragraphs: [
              'If a Lizard at the back of a one-tile corridor is chosen earlier in the shuffled order than the Shrimp blocking its path, the Lizard expands step 0, sees zero open empty neighbors, and appends itself to the back of a circular trapped-actor retry queue. As long as at least one actor progresses — or a wave-boundary hazard flush (Thorns, Toxic, Protect, or animal-vs-animal melee) kills a blocker and resets the stall counter — the queue keeps rotating so the Lizard immediately steps forward into the freed tile on the very same turn.',
            ],
          },
        ],
      },
      {
        id: 'the-24-action-clock',
        heading: 'The 24-Action Clock and Reinforcement Frogs',
        blocks: [
          {
            type: 'paragraph',
            text: 'Cinco Paus wants you moving forward, not stalling forever to farm Thorns or Toxic ticks. Every Zone begins with an invisible countdown of 24 Actions (the Secret Room starts at 25 and ticks to 24 as soon as you close its opening modal). Every time you finish a normal turn, that counter drops by 1.',
          },
          {
            type: 'paragraph',
            text: 'When the counter reaches zero, an alarm sounds and a Reinforcement Frog (3 Health) queues in the Entrance doorway — or at the Exit doorway if an entering Reinforcement Frog is already waiting at the Entrance. On the next Animal phase, it hops onto the board and joins the chase. Even worse, the timer accelerates with every reinforcement you trigger:',
          },
          {
            type: 'math',
            caption:
              'Actions until the next Reinforcement Frog after spawning n reinforcements in the same Zone.',
            latex: '\\text{next\\_clock}(n) = \\max\\bigl(5,\\; 25 - 5n\\bigr)',
          },
          {
            type: 'table',
            caption: 'Cumulative reinforcement arrival schedule in a single Zone',
            headers: ['Reinforcement #', 'Gap Since Previous', 'Total Actions Elapsed', 'Spawn Doorway'],
            rows: [
              ['1st Frog', '24 Actions', 'Action 24', 'Entrance (or Exit if Entrance queued)'],
              ['2nd Frog', '20 Actions', 'Action 44', 'Entrance (or Exit if Entrance queued)'],
              ['3rd Frog', '15 Actions', 'Action 59', 'Entrance (or Exit if Entrance queued)'],
              ['4th Frog', '10 Actions', 'Action 69', 'Entrance (or Exit if Entrance queued)'],
              ['5th+ Frog', '5 Actions', 'Actions 74, 79, 84…', 'Entrance (or Exit if Entrance queued)'],
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            title: 'How Instant and Wizard Sleep Interact With the Clock',
            paragraphs: [
              'Instant (Effect #44) skips both the Animal phase and the 24-action countdown — buying you genuinely free turns — but ONLY when at least one non-Scarecrow Animal would actually act on the upcoming turn (ignoring skipped actors such as a freshly spawned New Shrimp, sleepers without an adjacent waker, and completely walled-off Animals with no open edge or blood snack). If your shot kills or immobilizes every acting Animal in the Zone, Instant does not trigger or reveal, and the clock still ticks.',
              'In Streak play, being put to Sleep by an Animal’s Wand Sleep auto-runs up to 5 full Animal phases and 5 clock ticks in a row (waking early only if you lose Health). Getting put to Sleep safely behind a wall can quietly burn 5 actions off your Frog timer.',
            ],
          },
        ],
      },
    ],
  },

  {
    slug: 'wands-and-deduction',
    order: 2,
    eyebrow: 'Chapter 2 · Information',
    title: 'Your Five Wands & Deduction',
    subtitle:
      'How Cinco Paus hides its rules inside 25 Wand slots — and how to read them without gambling your life.',
    readingMinutes: 10,
    summary:
      'Every Game deals you five unlabeled Wands carrying twenty-five hidden Effects. Because Effects stay silent until they actually change the board — and because Wand generation obeys strict hidden constraints — careful scouting turns blind mystery into crisp deduction.',
    sections: [
      {
        id: 'twenty-five-hidden-slots',
        heading: 'The Big Idea: Five Wands, Twenty-Five Hidden Slots',
        blocks: [
          {
            type: 'paragraph',
            text: 'The title Cinco Paus literally translates to “Five Sticks” — or in the Wizard’s hands, Five Wands. At the beginning of every Game, the generator deals you five active Wands, each holding five Effect slots stacked from top to bottom (slot 0 at the top down to slot 4 at the bottom). Every single one of those twenty-five slots starts completely hidden.',
          },
          {
            type: 'paragraph',
            text: 'There are 50 official Effects in the game (49 during Games 1 through 4; Effect #25 Drain unlocks starting on Game 5 once Streak Animal upgrades enter the dungeon). Each active Wand begins with 1 Charge and recharges back to 1 whenever you enter a new Zone — or stacks up to a hard cap of 6 Charges if it carries Savings (Poupança). When you fire a Wand, its five slots execute in strict top-to-bottom order.',
          },
          {
            type: 'paragraph',
            text: 'That top-to-bottom order is not cosmetic. A Wand with Attack in slot 0 and Finish Off in slot 3 wounds a full-health Lizard or Frog with the first slot and immediately executes it with the fourth. Better yet, Teleport Other (or Time Warp) above Teleport DOES let you teleport onto the end tile because moving the Animal away clears the tile cleanly before Phase 2c runs! By contrast, Attack above Teleport — or Attack above New Shrimp — fails because of Phase-2c corpse blocking: any tile where an Animal died earlier during the same cast stays occupied by its fresh corpse until Phase 3 cleanup finishes after Phase 2c.',
          },
        ],
      },
      {
        id: 'when-effects-reveal',
        heading: 'The Golden Rule of Revelation: Action, Not Presence',
        blocks: [
          {
            type: 'paragraph',
            text: 'The single most important mental shift in Cinco Paus is understanding when an Effect reveals itself. Firing a Wand does NOT reveal all five of its slots. Instead, an Effect reveals itself if and only if it actually did something on that cast. Everything else stays blank.',
          },
          {
            type: 'paragraph',
            text: 'This turns every cast into a two-sided scientific experiment. Every slot that lights up gives you positive evidence — you now own a known tool for the rest of the Game. Every slot that stays dark gives you negative evidence: it cannot be any Effect whose trigger condition your shot just satisfied.',
          },
          {
            type: 'table',
            caption: 'Concrete examples of when an Effect reveals — and when it stays completely silent',
            headers: ['Effect', 'Fires & Reveals When…', 'Stays Completely Hidden When…'],
            rows: [
              [
                'Attack (#0)',
                'The Beam passes through at least one Animal (Foe, Friend, or Scarecrow).',
                'You fire down an empty corridor containing no Animals.',
              ],
              [
                'Shrimp Cocktail (#5)',
                'You have 4 Health or less AND the Beam hits a Shrimp (kills Shrimp, heals +1 Health).',
                'You are at full 5/5 Health — even if the Beam passes straight through a Shrimp! It neither kills nor reveals.',
              ],
              [
                'Short Beam (#43)',
                'An Animal stands on the Beam AND the Beam would otherwise have continued onto another unvisited (tile, dir) state (v1.10 rule).',
                'No Animal is on the Beam, OR the only Animal stands right against the wall where the Beam ended anyway.',
              ],
              [
                'Earth Heal (#16)',
                'The Beam touches the South outer border while your Health is below 5.',
                'You shoot South at full 5/5 Health (nothing to heal, so it stays silent).',
              ],
              [
                'Left Root (#19)',
                'The Beam touches the West outer border while at least one active Wand still has a Charge.',
                'You fire West using your very last Charge across all five active Wands (refuses to soft-lock you).',
              ],
              [
                'Protect (#45)',
                'An Animal actually swings into you during the next Animal phase and takes reflected damage.',
                'No Animal attacks you before the next Animal phase ends (including across an Instant-skipped turn).',
              ],
              [
                'Golden (#39)',
                'A kill credited to this Wand (even a delayed kill turns later from Thorns or Toxic!) actually spawns a Treasure.',
                'No Animal dies from this Wand, the tile already has an Item, or the Zone is already at the 10-Treasure cap.',
              ],
              [
                'Password (#4)',
                'Never reveals from casting! Only triggers (2 damage to Foes) if ALREADY revealed by a Book, Identify, or Haruspex.',
                'Unrevealed — firing blindly through Foes does zero damage and keeps Password dark.',
              ],
            ],
          },
          {
            type: 'callout',
            tone: 'example',
            title: 'Reading a “Dud” Shot Like a Detective',
            paragraphs: [
              'Suppose you fire an unknown Wand East down a three-tile hallway containing a full-health Lizard, stopping against the East outer wall, and literally nothing happens. That “wasted” Charge just handed you massive knowledge: none of those five slots can be Attack, Lizard Death, Strong Right Arm, Sleep, Toxic, Polymorph, Teleport Other, Time Warp, Duplicate, Short Beam, New Shrimp (if the end tile was empty), Build (if building wouldn’t split the room), or The Exit (unless the Exit was already right there).',
              'Across a single Zone, two or three smart dud shots narrow down the identity of a Wand far faster than waiting for Books.',
            ],
          },
        ],
      },
      {
        id: 'hidden-generation-rules',
        heading: 'The Hidden Structural Rules of Wand Generation',
        blocks: [
          {
            type: 'paragraph',
            text: 'Wands are not five independent lottery tickets. Behind the scenes, the generator enforces three clean families of structural rules so Wands feel coherent and avoid broken self-contradictions. Once you know these rules, revealing even one slot immediately eliminates whole families of candidates from the other slots — and even from your other four Wands.',
          },
          {
            type: 'bullets',
            items: [
              'Hard slot locks: Additional (#29) can never appear in slot 0 (there is no previous slot above it). Golden (#39) can never appear in slot 4 during fresh generation — and when re-rolling a slot with Forget or Haruspex, Golden can ONLY roll in slots 0 through 3 when slot 4 is one of the 19 non-Rooster kill or damage Effects (true on only 31.11% of Wands; strictly 0% on the other 68.89%!).',
              'Top-heavy vs. bottom-heavy skew: Because slots are chosen sequentially from top to bottom and earlier slots forbid incompatible later slots, heavily restricted Effects (especially conditional killers) cluster near the top, while unconstrained utility Effects rise steadily toward the bottom. Shrimp Cocktail is 3.34× more likely in slot 0 (2.17%) than in slot 4 (0.65%), and The Mirror is 3.00× more likely in slot 0. Meanwhile, Left Root climbs to 3.38% in slot 4 and is the single commonest Effect in the game (13.61% per Wand) — more than twice as common as Duplicate (6.37%).',
              'HardBan pairs (207 directed rules): 21 pairs can never coexist on the same Wand in either order, and 165 rules are strictly one-way (order matters). Most famously, the six economy Effects — Energy, Duplicate, Lost Treasure, Hidden Treasure, The Pillar, and Golden — form a complete mutual-exclusion clique: at most ONE of these six can exist on any single Wand!',
              'Key one-way bans: Time Warp and Teleport Other each forbid 22 Effects underneath them, including every direct Beam killer, Sleep, Toxic, Polymorph, Duplicate, and Collection. Reveal Time Warp in slot 0 and you know with 100% certainty there are zero direct killers below it. Likewise, Reflection can never share a Wand with Penetration or Wrap; Demolition cannot sit above The Pillar; and Identify cannot sit above Forget.',
              'SoftBan pairs (44 directed rules): Certain awkward combinations (such as Mask with Sleep, Explosion with Thorns, or Duplicate above killers) are not strictly banned, but each matching edge cuts their chance of appearing together to one-third.',
              'Cross-Wand copy caps across your five active Wands: Exactly ten “unique” Effects can appear at most ONCE across all five active Wands combined: Password, Rooster Death, Duplicate, Drain, Time Warp, The Exit, Thorns, Identify, Forget, and The Earthquake. Only Attack can appear up to 3 times; all remaining 39 Effects cap at 2 copies. (The sixth Personal Wand from Artifact 8 is rolled independently, and Forget ignores other Wands.)',
            ],
          },
          {
            type: 'table',
            caption: 'Highest-value structural deductions you can apply mid-Game',
            headers: ['If You Reveal…', 'What You Instantly Know With 100% Certainty'],
            rows: [
              [
                'Any 1 of {Energy, Duplicate, Lost Treasure, Hidden Treasure, The Pillar, Golden}',
                'All 5 other economy Effects are 0% on the remaining 4 slots of that Wand.',
              ],
              [
                'Time Warp (#27) or Teleport Other (#21) in slot 0',
                'Zero direct Beam killers, Sleep, Toxic, Polymorph, Duplicate, or Collection exist anywhere below it on that Wand.',
              ],
              [
                'Reflection (#42)',
                'Neither Penetration (#40) nor Wrap (#41) can exist on that Wand.',
              ],
              [
                'Any of the 10 cap-1 unique Effects on one active Wand',
                '0% chance of that Effect appearing on any unrevealed slot of your other 4 active Wands.',
              ],
              [
                'Slot 4 is outside the 19 non-Rooster kill/damage Effects (e.g., Rooster Death, Instant, Savings, Build)',
                'Never waste Forget or Haruspex +2 fishing for Golden (#39) on that Wand — its roll probability is exactly 0.00%.',
              ],
            ],
          },
          {
            type: 'widget',
            widget: 'wand-deduction',
          },
        ],
      },
      {
        id: 'safe-scouting-in-practice',
        heading: 'Safe Scouting in Practice: Probing Without Blowing Yourself Up',
        blocks: [
          {
            type: 'paragraph',
            text: 'Because every active Wand recharges when you exit a Zone, leaving Zone 1 with four untouched Wands throws away four free experiments. The trick is choosing shots that test as many Effects as possible while keeping the few genuinely dangerous backfires off your back.',
          },
          {
            type: 'paragraph',
            text: 'Only a handful of Effects can actively hurt you on a blind cast: Explosion (11.63% per Wand) deals 1 damage in the entire 3×3 square around the Beam’s end tile, ignoring walls; Left Root (13.61%) locks your feet in place if the Beam touches the West border while another Wand has a Charge; Teleport (12.17%) moves you to an empty end tile; and New Shrimp (12.18%) or Duplicate (6.37%) can add extra bodies to the room. Every one of those risks shrinks dramatically when you choose the right geometry.',
          },
          {
            type: 'board',
            caption:
              'A textbook safe blind-fire probe. Standing at (1, 2) and firing East through Center (2, 2) at a distant Frog (3, 2) keeps the Wizard completely outside Explosion’s 3×3 blast zone — even if Short Beam stops on the Frog!',
            cells: [
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '×', '×'],
              ['.', 'W', '→', 'F', '★'],
              ['.', '.', '.', '×', '×'],
              ['.', '.', '.', '.', '.'],
            ],
            legend: [
              'W — Wizard at (1, 2), safely 2 tiles away from F and 3 tiles away from ★',
              '→ — Beam passes through Center (2, 2), testing The Earthquake as well',
              'F — Distant Frog at (3, 2), testing all Animal killers, status Effects, and Short Beam',
              '★ — Beam end on East outer wall (4, 2), testing Strong Right Arm, Teleport, New Shrimp, and Wrap',
              '× — 3×3 Explosion radius around ★ (reaches columns 3–4, never touching W)',
            ],
          },
          {
            type: 'bullets',
            items: [
              'Always prefer lanes of length 2 or more when blind-casting: if the Beam stops on a tile directly adjacent to you, a hidden Explosion hits you 10.6% of the time!',
              'Best overall probe — a distant Animal down a length-2+ corridor: Exact information-theoretic analysis across 500 generated Zones shows firing at a non-adjacent Animal yields 13.49–14.40 bits of information (over 91% of theoretical board-optimal!) while barely risking Health (-0.092 average Health change mid-Zone), because even a dud eliminates over a dozen combat Effects at once.',
              'Best empty-lane probes: When no safe Animal lines up, fire through the Center tile (2, 2) (10.82–11.17 bits — tests The Earthquake, Lost Treasure, Build, Thorns, Demolition, and outer borders) or into an East-wall L-corner (10.61–10.78 bits — tests Strong Right Arm, Reflection, Wrap, Build, and The Exit).',
              'Wounded South probe: At full 5/5 Health, firing South reveals nothing extra. The moment you drop to 4 Health or less, firing South into the bottom outer wall jumps by nearly +1 full bit (10.79 bits) and becomes the safest empty-lane scout in the game because Earth Heal can patch you up for free.',
              'Skip 1-tile East 3-wall niches: Older fan advice recommended firing into tight 3-wall East dead-ends to check Hidden Treasure + Strong Right Arm. In reality, a tight 1-tile 3-wall niche loses 1.27–1.30 bits compared to an East L-corner because a U-dead-end can never trigger Reflection, forbids Build (which would disconnect the tile), has zero open tiles for Thorns, AND exposes you to point-blank Explosion! Only probe a 3-wall niche from 2+ tiles back along a hallway.',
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
    eyebrow: 'Chapter 3 · Space & Architecture',
    title: 'Beams, Walls & the Five Zones',
    subtitle:
      'How Beams travel across the board, how the 4 beam modifiers combine, and why every Zone plays differently.',
    readingMinutes: 9,
    summary:
      'A Wand’s Beam is sculpted before a single Effect fires. Knowing the exact priority of the four Beam modifiers — and how each of the five Zones and the Secret Room shapes its walls — unlocks devastating geometric plays.',
    sections: [
      {
        id: 'baseline-beam-travel',
        heading: 'How a Standard Beam Travels',
        blocks: [
          {
            type: 'paragraph',
            text: 'Before any of a Wand’s five Effect slots execute, the engine traces the Beam’s path across the 5×5 board. A baseline Wand with no geometry modifiers follows three simple laws: the edge directly in front of the Wizard must be Open (you can never cast straight into a Wall or Lock immediately touching you), the Beam begins on the tile in front of the Wizard (never including the Wizard’s own tile), and it flies in a straight line through any number of Animals and Items until an inner Wall, purple Lock, or outer border stops it.',
          },
          {
            type: 'paragraph',
            text: 'Every tile the Beam visits is recorded in order, along with the local direction of travel on that tile and whether any outer border was touched. In Streak play (Game 5+), one Animal trait interrupts even standard Beams: an Animal with Stop Beams (Os raios terminam aqui) forces any player Beam to terminate on its tile without triggering or revealing Short Beam.',
          },
        ],
      },
      {
        id: 'four-beam-modifiers',
        heading: 'The Four Beam Modifiers and Their Exact Precedence',
        blocks: [
          {
            type: 'paragraph',
            text: 'Four Effects — Penetration (#40), Wrap (#41), Reflection (#42), and Short Beam (#43) — alter the Beam path itself and reveal immediately if they actually changed where the Beam went. Whenever a Beam hits a blocked edge (an inner Wall, a Lock, or the outer border of the room), the engine resolves modifiers in one strict priority order:',
          },
          {
            type: 'code',
            caption: 'Exact Beam step resolution at any blocked edge (crates/cinco-core/src/beam.rs)',
            code: `At current tile, attempting to step forward in dir:
  if edge is Open and in-bounds:
      advance forward
  else:
      Priority 1 — Reflection (#42):
          if EXACTLY ONE perpendicular edge is Open (an L-corner):
              turn 90° into that open edge
              (inner bounce walls are recorded for Demolition & The Pillar;
               outer bounce borders update touched_outer and last_outer!)
      Priority 2 — Penetration (#40):
          if blocked edge is an inner Wall or Lock:
              pierce straight through and record that edge (for Demolition & The Pillar)
      Priority 3 — Wrap (#41):
          if blocked edge is the outer border:
              update touched_outer and last_outer, then continue from the opposite border tile
      Priority 4 — Stop:
          terminate Beam here (recording inner wall for Demolition & The Pillar,
              or outer border hit in touched_outer and last_outer for The Exit)

Loop guard:
  Visited state is tracked per (tile, dir), while the Wizard’s origin tile blocks all 4 dirs.
  A Reflection Beam CAN cross an earlier beam tile perpendicularly!
  (Wrap does NOT reveal if the wrapped (tile, dir) state was already visited.)
Short Beam (#43, v1.10):
  Stop on the first tile holding an Animal iff the Beam would otherwise step onto
  a new unvisited (tile, dir) state.`,
          },
          {
            type: 'board',
            caption:
              'Reflection (#42) turning at an exact L-corner — and setting up the Fire/Debris inside-corner double-hit. With inner walls on the East and North edges of (3, 1) and a horizontal wall below (3, 2), the Beam bends South at (3, 1) and stops cleanly at the T-junction (3, 2).',
            cells: [
              ['.', '.', '.', '.', '.'],
              ['W', '→', '→', '┐', '.'],
              ['.', '.', 'L', '★', '.'],
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
            ],
            legend: [
              'W — Wizard at (0, 1) casting East with Reflection',
              '→ — Straight horizontal leg through (1, 1) and (2, 1)',
              '┐ — Exact L-corner at (3, 1): East & North blocked, only South open → turns 90° South',
              '★ — Stops at (3, 2): South blocked, both West and East open (T-junction, not an L-corner)',
              'L — Lizard at inside corner (2, 2): adjacent to TWO empty beam tiles (2, 1) and (3, 2) → Fire deals 2 damage!',
            ],
          },
          {
            type: 'board',
            caption:
              'Penetration (#40) and Wrap (#41) working together. Firing East from Center (2, 2) pierces an inner wall between (3, 2) and (4, 2), wraps across the East outer wall back to (0, 2), and terminates at (1, 2) right before re-entering the Wizard’s tile.',
            cells: [
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
              ['→', '★', 'W', '→', '→'],
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
            ],
            legend: [
              'W — Wizard at (2, 2) casting East with Penetration + Wrap',
              '→ — Pierces inner wall (3, 2)|(4, 2), crosses East border (counting as an East-wall touch!), and wraps to (0, 2)',
              '★ — Stops cleanly at (1, 2) because the next tile (2, 2) is the Wizard’s already-visited starting tile',
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'Four Geometric Combos Worth Memorizing',
            paragraphs: [
              '1. Outer-wall triggers and The Exit track EVERY outer contact (last_outer): Bouncing off an outer border with Reflection or crossing it with Wrap still counts as touching that outer wall — activating Strong Right Arm on East, Earth Heal on South, Energy on North, and Left Root on West. Even better, The Exit (#32) uses last_outer — the LAST outer border touched anywhere along the Beam (including Reflection bounces and Wrap crossings), not just terminal stops!',
              '2. Demolition and The Pillar act on EVERY struck wall — including Reflection bounces and Build: Regardless of slot order, Demolition (#31) and The Pillar (#38) act on the final stopping wall, every inner wall pierced by Penetration, AND every inner wall bounced off by Reflection! Because Build (#30) executes before the live beam walk, a freshly created entry wall right in front of the Wizard also triggers Debris (#2) and The Pillar (#38).',
              '3. Fire checks strictly perpendicular edges and respects corpses — while Reflection corners double-hit: Fire (#1) radiates strictly along the two edges perpendicular to the Beam’s local travel direction (step_dir.perp()) from beam tiles empty of BOTH living Animals AND fresh hp = 0 corpses killed earlier on that cast (and CAN hit Animals standing on another arm of a Reflection or Wrap beam!). Meanwhile, Debris (#2) blasts across all four blocked edges around every beam tile. At a Reflection L-corner, an Animal on the inside corner touches two Beam legs and takes 2 damage from a single Fire or Debris slot!',
              '4. Reflection can self-intersect perpendicularly — and rotates Duplicate: Because the loop guard tracks (tile, dir) rather than bare tiles, a reflected Beam can cross its own earlier leg at 90° (only the Wizard’s origin tile blocks all 4 directions). After every Reflection turn, Duplicate (#24) spawns copies perpendicular to the Beam’s local direction on that tile — not the direction you originally pressed.',
            ],
          },
        ],
      },
      {
        id: 'the-five-zones-and-secret-room',
        heading: 'The Five Zones & the Secret Room',
        blocks: [
          {
            type: 'paragraph',
            text: 'Each Zone in Cinco Paus is not just a coat of paint over the same dungeon — every Zone uses its own wall-density parameters, shortcut pass, and two possible five-Animal combat waves. Every room guarantees full 25-tile connectivity before Locks are placed, spawns all five Animals strictly farther than two steps from the Wizard, places the Key on a random free non-Exit tile, and places the locked Treasure at the tile maximizing 2×d(Key) + d(Wizard) + d(Exit) before sealing its open inner edges with purple Locks.',
          },
          {
            type: 'paragraph',
            text: 'Measuring 60,000 freshly generated rooms (10,000 for each of Zones 1–5 plus the Secret Room) reveals how dramatically the dungeon’s geometry shifts from Zone to Zone — and overturns the intuition that later Zones are always tighter walks. Below, Optimal Loot Tour T* counts the minimum pure walking actions from the Wizard to the Key, from the Key to the newly unlocked Treasure, from the Treasure to the Exit, plus one final step through the Exit Door:',
          },
          {
            type: 'math',
            caption:
              'Shortest pure-walking loot tour T* compared against the 24-action Reinforcement Frog deadline.',
            latex:
              'T^* = d_{\\text{locked}}(W, K) + d_{\\text{unlocked}}(K, T) + d_{\\text{unlocked}}(T, E) + 1',
          },
          {
            type: 'table',
            caption:
              'Structural and combat profile of all 5 Zones + the Secret Room across 10,000 generated rooms each (Wave letters: S = Shrimp, G = Ghost, L = Lizard, F = Frog, R = Rooster)',
            headers: [
              'Room',
              'Wall Bias (H, V)',
              'Avg Walls / Locks',
              'Optimal Loot Tour (vs. 24-Clock)',
              '50/50 Animal Waves (Avg Total HP)',
            ],
            rows: [
              [
                'Zone 1',
                '(1/8, 1/8) Wide Open',
                '4.85 walls · 1.83 Locks',
                '16.16 actions (+7.84 margin · 0.87% > 24)',
                'SSGLL or SSSLL (7.0 HP · 0 Roosters)',
              ],
              [
                'Zone 2',
                '(1/8, 3/8) Vertical Maze',
                '9.24 walls (7.05 V!) · 1.47 Locks',
                '18.40 actions (+5.60 margin · 9.60% > 24)',
                'SSLLF or SGLLL (8.5 HP · first Frog)',
              ],
              [
                'Zone 3',
                '(3/8, 3/8) + Open Shortcuts',
                '9.78 walls · 1.30 Locks',
                '17.36 actions (+6.64 margin · 4.27% > 24)',
                'SGGFF or SGLLF (9.0 HP · Ghost/Frog)',
              ],
              [
                'Zone 4',
                '(3/8, 3/8) + Locked Shortcuts',
                '8.72 walls · 3.98 Locks!',
                '15.95 actions (+8.05 margin · 2.50% > 24)',
                'SSGLR or GLLFF (10.0 HP · 0.5 Roosters)',
              ],
              [
                'Zone 5',
                '(2/8, 2/8) Balanced Grid',
                '9.01 walls · 1.47 Locks',
                '18.25 actions (+5.75 margin · 7.63% > 24)',
                'SLFFR or SSGRR (12.0 HP · 1.5 Roosters)',
              ],
              [
                'Secret Room',
                '(3/8, 2/8) Horizontal Maze',
                '10.52 walls · 1.36 Locks',
                '19.56 actions (+4.44 margin · 14.03% > 24)',
                'GGGFR or GGLFR (10.5 HP · 2.5 Ghosts, 1 Rooster)',
              ],
            ],
          },
          {
            type: 'callout',
            tone: 'insight',
            title: 'The Zone 4 Lock Collapse — and Why Zone 2 & Secret Rooms Ambush Stalling',
            paragraphs: [
              'Zone 3 and Zone 4 both start from dense (3/8, 3/8) walls, then inspect every inner wall whose two sides require a walking detour of 5 or more steps. Zone 3 opens each such wall with 50% probability — breaking up long walls and giving Zone 3 the highest Pillar rate in the game (86.07% of rooms have at least one isolated wall for The Pillar).',
              'Zone 4 does something wild: instead of opening those detour walls, it converts them into purple Locks (guaranteed at least one shortcut Lock, averaging 3.98 Locks total!). Before you grab the Key, Zone 4 is packed with 3-wall dead-ends (5.10 niches per room, 99.89% have at least one). The instant you unlock the Zone, all four Locks vanish simultaneously — cutting the optimal loot tour down to 15.95 actions, the shortest in the entire game! Always fire Hidden Treasure BEFORE grabbing Zone 4’s Key (niches plummet from 5.10 to 2.61), and fire The Pillar AFTER unlocking (when vanishing Locks isolate neighboring walls).',
              'Meanwhile, Zone 2 (vertical corridors averaging 7.05 vertical walls vs. 2.19 horizontal) and the Secret Room (10.52 walls plus 2.5 fleeing Ghosts, a Frog, and a Rooster) are the real anti-stall traps: 9.60% of Zone 2 layouts and 14.03% of Secret Rooms exceed 24 actions on pure walking alone!',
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
    eyebrow: 'Chapter 4 · Economy & Progression',
    title: 'Keys, Locks, Treasures & Secret Rooms',
    subtitle:
      'How scoring, Key banking, the 10-Treasure cap, 5-Gem Artifacts, and Secret Rooms fit together.',
    readingMinutes: 9,
    summary:
      'Cinco Paus separates Items from Treasures, governs rewards with two 5-card decks, and enforces a strict 10-Treasure per-Zone ceiling. Understanding the Key rule and card-counting those decks unlocks huge scores and fast Artifact progression.',
    sections: [
      {
        id: 'items-vs-treasures',
        heading: 'Items vs. Treasures: Five Floor Pickups, Four Treasures',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every floor pickup in Cinco Paus is one of five Items — but only four of them are Treasures. That distinction matters because random reward decks and Treasure-generating Effects draw exclusively from the four Treasures, never from Keys (with one famous exception: casting Polymorph on a floor Item rolls among all four other Item kinds, so it CAN turn a Treasure into a fresh Key!).',
          },
          {
            type: 'table',
            caption: 'The five floor Items of Cinco Paus v1.10',
            headers: ['Item', 'Treasure?', 'Score', 'Immediate Effect'],
            rows: [
              [
                'The Key (A Chave)',
                'No',
                '+1 pt',
                'Unlocks all purple Locks if the Zone is still locked — OR stores +1 Key (up to 5) if already unlocked.',
              ],
              [
                'The Gem (A Gema)',
                'Yes',
                '+1 pt',
                'Stores +1 Gem. Reaching 5 stored Gems triggers the Artifact / Upgrade / Stage-3 modal at turn end.',
              ],
              [
                'The Potion (A Poção)',
                'Yes',
                '+1 pt',
                'Restores +1 Health to the Wizard (up to max 5) and cures Wizard Toxic (even at 5/5 Health).',
              ],
              [
                'The Book (O Livro)',
                'Yes',
                '+1 pt',
                'Reveals 1 uniformly random unrevealed slot across your five active Wands.',
              ],
              [
                'The Chest (O Cofre)',
                'Yes',
                '+5 pts',
                'Pure Score — worth five times every other pickup on the board.',
              ],
            ],
          },
        ],
      },
      {
        id: 'the-key-rule',
        heading: 'The Key Rule & Why Lock-Bypassing Is So Strong',
        blocks: [
          {
            type: 'paragraph',
            text: 'Many players assume every Key you pick up adds to your Key total for Secret Doors, or wonder why their Key counter stayed at zero after looting a whole Game. The actual rule in the engine is razor-sharp: a Key serves ONE job at a time, and unlocking the current Zone always comes first.',
          },
          {
            type: 'code',
            caption: 'Exact Key pickup and auto-unlock rules (crates/cinco-core/src/step.rs)',
            code: `On picking up a Key:
    score += 1
    if Zone still has an active locked_treasure:
        open ALL purple Locks in the Zone (clears locked_treasure)
        // Stored Keys unchanged (+0)!
    else if stored keys < 5:
        keys += 1   // banked toward a 5-Key Secret Door!

Auto-Unlock Law (checked after every Move and every Wand slot):
    if locked_treasure is gone (collected, warped, teleported, or destroyed)
    OR locked_treasure becomes reachable from the Wizard over Open edges:
        open ALL purple Locks in the Zone (clears locked_treasure)!`,
          },
          {
            type: 'paragraph',
            text: 'Put those two rules together and one of the strongest plays in Cinco Paus jumps right off the screen. If you bypass the purple Locks FIRST — clearing the locked Treasure before you ever touch the Key — every Lock in the Zone pops open for free. Then, when you walk over the Key a moment later, the Zone is already unlocked, so the Key awards its +1 Score AND goes straight into your pocket toward the five Keys you need for a Secret Door!',
          },
          {
            type: 'board',
            caption:
              'Classic Lock-bypass with Demolition (#31). The locked Treasure T at (4, 0) has an inner Wall on its West edge (3, 0)|(4, 0) and a purple Lock on its South edge. Casting Demolition East from (2, 0) breaks the side Wall, making T reachable and auto-unlocking the Zone — so picking up K at (1, 3) banks +1 Key!',
            cells: [
              ['.', '.', 'W', '→', 'T'],
              ['.', '.', '.', '.', '.'],
              ['.', '.', '.', '.', '.'],
              ['.', 'K', '.', '.', '.'],
              ['.', '.', '.', '.', 'E'],
            ],
            legend: [
              'W — Wizard at (2, 0) firing Demolition East into the inner wall between (3, 0) and (4, 0)',
              'T — Locked Treasure at (4, 0): once the West wall breaks, auto-unlock opens its South Lock',
              'K — Key at (1, 3): picked up AFTER auto-unlock, so it banks +1 stored Key (+1 Score)',
              'E — Exit Door at (4, 4)',
            ],
          },
          {
            type: 'bullets',
            items: [
              'Wand lock-bypasses: Demolition (#31) breaking a side Wall of the locked tile; Penetration (#40) paired with Collection (#35), Teleport (#20), Teleport Other (#21), or Time Warp (#27) reaching straight through the Lock; or Duplicate (#24) copying the Key so the first Key unlocks and the second banks +1.',
              'Artifact lock-bypasses: Long Hand (Artifact 1) plucking the locked Treasure from anywhere on the board (and its A Chave upgrade +13 both unlocks the Zone AND banks +1 Key!); or the Abrir upgrades on Haruspex (+5), Recharge Lantern (+22), and Trash Rod (+75) opening every Lock before you grab the Key.',
              'Bonus Key generation: Polymorph (#23) fired at a low-value floor Item on an already-unlocked board has a 25% chance to turn it into a brand-new Key, and stored Keys persist across Zones and across Games (hard-capped at 5; extra Keys at 5/5 still grant +1 Score).',
            ],
          },
        ],
      },
      {
        id: 'the-two-5-card-decks',
        heading: 'The Two 5-Card Decks and Card-Counting',
        blocks: [
          {
            type: 'paragraph',
            text: 'Behind the scenes, Cinco Paus refuses to leave your Treasures to streaky pure coin flips. Instead, every Game runs two shuffled five-card bags — one governing the five locked rooms of the Game, and a second governing every extra Treasure spawned anywhere on the board.',
          },
          {
            type: 'bullets',
            items: [
              'zone_deck (the 5 locked Zone Treasures): At the start of each Game, the engine shuffles [Gem, Potion, Book, Book, Chest] and deals one card into each of Zones 1 through 5. Every Game therefore guarantees 1 locked Gem, 1 locked Potion, 2 locked Books, and 1 locked Chest (9 locked points + 5 Key points = 14 guaranteed baseline points per Game). If you have not seen the locked Chest by Zone 4, Zone 5 is 100% guaranteed to hold it.',
              'extra_deck (every Rooster drop, Golden kill, Lost/Hidden/Pillar Treasure, Artifact Treasure, AND the Secret Room’s locked Treasure): Whenever this deck empties, it refills with one of each of the four Treasures PLUS one uniform random wildcard X from {Gem, Potion, Book, Chest}, then shuffles all five cards: Shuffle([X, Gem, Potion, Book, Chest]).',
            ],
          },
          {
            type: 'paragraph',
            text: 'That five-card refill rule has two huge consequences. First, every single draw from extra_deck has an exact 25% marginal chance of being each Treasure type, yet the variance across a five-card cycle is 5× (80%) lower than independent random rolls — every five extra Treasures are guaranteed to include at least one Chest (75% chance of one Chest, 25% chance of two Chests). Second, you can card-count the current five-card bag!',
          },
          {
            type: 'math',
            caption:
              'Expected value per extra_deck draw in Stages 1–2 (direct points) vs. Stage 3 (once 5 Gems convert into a +5-pt Chest, giving every Gem an exact floor of 2.00 points).',
            latex:
              '\\mu_{1,2} = \\frac{1 + 1 + 1 + 5}{4} = 2.00\\text{ pts}, \\qquad \\mu_3 = \\frac{2 + 1 + 1 + 5}{4} = 2.25\\text{ pts}',
          },
          {
            type: 'table',
            caption: 'Card-counting extra_deck: exact Chest odds inside the current 5-card bag',
            headers: ['Draws Seen in Bag', 'Chests Seen So Far', 'Chance Next Draw Is Chest', 'Tactical Takeaway'],
            rows: [
              ['0', '0', '25.00%', 'Fresh 5-bag baseline'],
              ['2', '0', '38.10%', 'Bag is Chest-rich'],
              ['2', '2', '0.00%', 'Both Chests already drawn — zero Chests remain in this bag'],
              ['3', '0', '53.85%', 'More than half chance of a Chest next'],
              ['4', '0', '100.00%', 'Guaranteed Chest next! Line up Duplicate or Long Hand +12 (+10 pts)!'],
              ['4', '1', '14.29%', '1-in-7 shot at a bonus wildcard 2nd Chest'],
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
        heading: 'The Shared 10-Treasure Per-Zone Hard Cap',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every Zone (and every Secret Room) enforces a single shared counter capped at 10 extra Treasures per room, resetting to 0 whenever you exit the Zone or step through a Secret Door. This cap is NOT just for Lost Treasure or Hidden Treasure — it is shared across EVERY extra Treasure generator in the game:',
          },
          {
            type: 'bullets',
            items: [
              'Rooster death drops, Golden (#39) kills (including delayed Thorns and Toxic kills), Duplicate (#24) copies of floor Items, Lost Treasure (#36), Hidden Treasure (#37), and The Pillar (#38).',
              'Artifact Treasure generators: Haruspex +1, Permutation Sphere +29, Scarecrow +46, Mushrooms +53 and +55, and Escape Cloak +61.',
              'Once the counter hits 10/10, even killing a Rooster drops nothing, Duplicate stops copying floor Items, and Golden neither spawns a Treasure nor reveals itself.',
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            title: 'The Cap-Slot Priority Law — and One Famous Overshoot Exception',
            paragraphs: [
              'A random extra_deck cap slot averages 2.00 to 2.25 points (20.0–22.5 points for a capped Zone), whereas using Duplicate (#24) on a Chest pays +5.00 deterministic points per cap slot — more than double the return (up to +50 points in a single Zone!). Whenever you hold Duplicate and a Chest, NEVER spend cap slots on random Golden, Rooster, or Lost Treasure spawns first.',
              'At 10/10, use Time Warp (#27) to push remaining Roosters or Chests into the next Zone’s fresh 0/10 cap. And remember the single overshoot quirk in v1.10: Mushrooms +53 (Tesouro de Cinco) checks whether the counter is below 10 just ONCE before spawning all five Treasures — so firing it at 9/10 pushes a single Zone all the way to 14/10 extra Treasures!',
            ],
          },
        ],
      },
      {
        id: 'five-gem-artifacts-and-secret-rooms',
        heading: '5-Gem Artifact Progression and Entering a Secret Room',
        blocks: [
          {
            type: 'paragraph',
            text: 'Both Gems and Keys carry across Zones and across Games throughout your Streak. Whenever you end a turn holding 5 or more Gems (and no modal is already open), the game automatically spends 5 Gems and advances you through three clean progression stages:',
          },
          {
            type: 'ordered',
            items: [
              'Stage 1 (0 to 4 Artifacts owned): Choose 1 of the next 2 Artifacts from your shuffled 10-Artifact deck. If you already hold active Artifacts, your new Artifact inserts randomly behind the front slot — it never evicts your current front Artifact.',
              'Stage 2 (5 Artifacts owned, at least 1 below 4 upgrades): Choose an unmaxed Artifact (from 2 random unmaxed slots, or directly if only 1 remains) and pick 1 of 2 upgrades from its 8-upgrade pool, up to 20 total upgrades across your 5 Artifacts.',
              'Stage 3 (all 5 Artifacts maxed at 20/20 upgrades): Opens the Treasure Choice modal (Escolha tesouro) with three instant payouts — Two Potions (+2 Health, +2 Score), Two Books (2 random Wand slot reveals, +2 Score), or The Chest (+5 Score!). That +5-point Chest for 5 Gems establishes the exact Stage-3 value of every Gem at 1 pickup point + 1 amortized point = 2.00 points.',
            ],
          },
          {
            type: 'paragraph',
            text: 'Spending 5 Keys to step through a Secret Door takes you into the Secret Room without incrementing your Zone number. Your five active Wands recharge +1 (note: Personal Wand does NOT recharge on Zone or Secret Door transitions), your 10-Treasure cap and reinforcement counter reset, and the room’s locked Treasure is drawn from extra_deck so you never lose a card from zone_deck.',
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'What the Secret Room Modal Offers — and When to Enter',
            paragraphs: [
              'The instant you enter a Secret Room, a bonus modal opens: if you own at least one unmaxed Artifact, it grants a free Artifact Upgrade; if you own zero Artifacts, it offers Two Potions, Two Books, or Two Gems (+2 Gems, +2 Score); if all five Artifacts are maxed, the third option becomes The Chest (+5 Score).',
              'Because exiting the Secret Room advances you straight to the next main Zone (or wins the Game if you entered from Zone 5!), always finish looting the current Zone’s Key and Treasure BEFORE stepping through its Secret Door.',
            ],
          },
        ],
      },
    ],
  },

  {
    slug: 'strategy',
    order: 5,
    eyebrow: 'Chapter 5 · Mastery Playbook',
    title: 'The Strategy Playbook',
    subtitle:
      'A calm, principled guide to winning consistently and surviving deep Streaks.',
    readingMinutes: 12,
    summary:
      'Great Cinco Paus play is not memorization — it is balancing three scarce currencies, claiming first strike with checkerboard parity, respecting the exact 3-HP blind-fire crossover, and planning across whole 50-Game Streaks.',
    sections: [
      {
        id: 'three-resources',
        heading: 'The Three Resources of Cinco Paus',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every tactical choice in Cinco Paus trades one of three finite resources for another. Whenever a turn feels hard, ask which of these three currencies is actually scarce right now:',
          },
          {
            type: 'bullets',
            items: [
              'Health (max 5): Your true survival runway across all five Zones. Because zone_deck guarantees only ONE locked Potion per Game, every single point of avoidable melee damage compounds into later Zones.',
              'Information (25 hidden Wand slots): Unidentified Wands are half-useless in emergencies and dangerous to panic-fire. Unspent Charges vanish when you leave a Zone, so Zone 1 and Zone 2 exist to convert surplus Charges into reliable tools before Frogs and Roosters show up.',
              'Tempo (the 24-action clock): Lingering to chase a Ghost around open pillars or zigzagging through Zone 2’s vertical corridors invites a 3-HP Reinforcement Frog — which costs both Health and Charges to clean up.',
            ],
          },
          {
            type: 'paragraph',
            text: 'Novice players hoard Wand Charges until they are cornered, then gamble blindly at 1 Health. Strong players spend Charges early in safe geometry to protect Health, use melee parity to save Charges against weak Animals, and exit tight rooms before the 24-action clock bites.',
          },
        ],
      },
      {
        id: 'opening-and-crossover',
        heading: 'Opening a Zone & the 3-HP Blind-Fire Crossover',
        blocks: [
          {
            type: 'paragraph',
            text: 'Before taking your very first step in any Zone, pause for three seconds and read the whole board: trace your Key → Treasure → Exit tour (especially in Zone 2 and the Secret Room!), check whether any Wand or Artifact can bypass the Locks for a banked Key, and spot which Animals are closest.',
          },
          {
            type: 'paragraph',
            text: 'When you meet an Animal and still hold unidentified Wands, should you fight it in melee or blind-fire an unknown Wand at it? Simulating 50,000 fresh-prior casts against every species reveals a razor-sharp phase transition right at 3 Health:',
          },
          {
            type: 'table',
            caption:
              'Blind-fire vs. melee expected Health cost across all 5 species (50,000 simulated fresh casts each)',
            headers: [
              'Species (HP)',
              'Odd-Parity Melee Cost',
              'Blind-Fire Expected Encounter Cost (Open / Wall-Backed)',
              'Optimal Rule',
            ],
            rows: [
              [
                'Shrimp (1 HP)',
                '0.00 HP',
                '0.71 HP / 0.64 HP',
                'Always melee — blind-firing risks Duplicate, New Shrimp, Explosion, and Polymorph into stronger species.',
              ],
              [
                'Ghost (1 HP)',
                '0.00 HP',
                '0.64 HP / 0.58 HP',
                'Never blind-fire point-blank — herd into a corner, or 1-hit with Strong Right Arm / Sleep.',
              ],
              [
                'Lizard (2 HP)',
                '1.00 HP',
                '1.26 HP / 1.17 HP',
                'Melee at 2+ Health; blind-fire in an open lane ONLY at 1 Health (62.5% survival vs. 0% melee!).',
              ],
              [
                'Frog (3 HP)',
                '2.00 HP',
                '1.93 HP / 1.84 HP',
                'Blind-fire! Saves +0.07 to +0.17 Health AND yields ~14 bits of Wand information.',
              ],
              [
                'Rooster (4 HP)',
                '3.00 HP',
                '2.66 HP / 2.58 HP',
                'Always blind-fire! Saves +0.34 to +0.42 Health with 0.00% upward-Polymorph risk (4 HP is already the max!).',
              ],
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            title: 'Watch the Wall Behind Your Target at 1 Health',
            paragraphs: [
              'Normally, firing at a Frog or Rooster backed right against a Wall is even better than firing down an open lane because it activates Exact Target (#13) while keeping New Shrimp from spawning behind them. The one exception is when you are at 1 Health AND standing point-blank: a wall-backed point-blank shot lets Explosion (#3) self-kill you 10.63% of the time! At 1 Health, prefer an open lane behind the target (62.49% survival vs. 56.86% wall-backed) or fire from 2+ tiles away.',
            ],
          },
          {
            type: 'widget',
            widget: 'blind-fire-matrix',
          },
          {
            type: 'paragraph',
            text: 'For step-by-step tactical checklists built around these thresholds, explore the **Expert Playbook**; for the full Monte Carlo tables, Shannon information-gain formulas, and exact proofs behind the 3-HP crossover, see **Formal Theorems**.',
          },
        ],
      },
      {
        id: 'bipartite-parity',
        heading: 'Bipartite Parity Explained From Scratch',
        blocks: [
          {
            type: 'paragraph',
            text: 'If you learn only one spatial principle from this entire guide, make it checkerboard parity. It sounds abstract until you see it once — and the instant you see it, you will save 2 to 4 Health in every single Game for free.',
          },
          {
            type: 'paragraph',
            text: 'Imagine painting the 5×5 Zone like a chessboard, alternating 0 (light) and 1 (dark) tiles according to whether (x + y) is even or odd. Because every orthogonal step changes either x or y by 1, EVERY single move you or an Animal makes always changes tile color — from 0 to 1, or from 1 to 0. Walls and detours never break this rule: any walking path between two same-color tiles has an EVEN length (2, 4, 6…), and any path between opposite-color tiles has an ODD length (1, 3, 5…).',
          },
          {
            type: 'board',
            caption:
              'Unfavorable even parity on a 5×5 checkerboard. Both the Wizard W at (1, 2) and the Lizard L at (3, 2) sit on “1” tiles, separated by two steps. Walking onto (2, 2) hands the Lizard the first bite!',
            cells: [
              ['0', '1', '0', '1', '0'],
              ['1', '0', '1', '0', '1'],
              ['0', 'W', '0', 'L', '0'],
              ['1', '0', '1', '0', '1'],
              ['0', '1', '0', '1', '0'],
            ],
            legend: [
              '0 / 1 — Alternating checkerboard colors given by (x + y) mod 2',
              'W — Wizard on a “1” tile at (1, 2)',
              'L — 2-HP Lizard on a “1” tile at (3, 2), at even graph distance 2 from W',
            ],
          },
          {
            type: 'paragraph',
            text: 'Now trace the two ways this Lizard duel plays out:',
          },
          {
            type: 'ordered',
            items: [
              'If you step onto (2, 2): You move onto a “0” tile right next to the Lizard. It is now the Animal phase — the Lizard is adjacent and immediately bites you (-1 Health). Next turn you strike it down to 1 Health, and it bites you a second time (-1 Health). On turn 3 you kill it. Total cost: 2 Health.',
              'If you DO NOT move — and instead burn 1 dud Wand Charge (or non-instant Artifact) while standing on (1, 2): You remain on your “1” tile. On the Animal phase, the Lizard steps onto (2, 2) — and an Animal can NEVER move and attack on the same turn! On your next turn, YOU strike first (2 → 1 Health), take only one bite (-1 Health), and finish it off. Total cost: 1 Health — cutting the damage in half!',
            ],
          },
          {
            type: 'paragraph',
            text: 'Why can’t you just walk around a pillar to fix this? Because on every turn where you take one step and the pursuing Foe takes one step, BOTH of you flip tile colors at the same time — so your relative parity never changes! Across 10,000 generated Zones, 46.49% of Lizards and Frogs spawn on unfavorable even parity — and in 1,258 out of 1,258 (100.00%) simulated even-parity duels, flipping parity at distance 2 strictly saves 1.00 Health (2 → 1 on a Lizard, 3 → 2 on a Frog).',
          },
          {
            type: 'math',
            caption:
              'Bipartite parity invariance: writing χ(x, y) = (x + y) mod 2 for tile color, if both Wizard W and Foe A take one orthogonal step, their relative color difference stays locked forever.',
            latex:
              'p_{t+1} = \\bigl(\\chi(W_t) + 1\\bigr) \\oplus \\bigl(\\chi(A_t) + 1\\bigr) = \\chi(W_t) \\oplus \\chi(A_t) = p_t \\pmod{2}',
          },
          {
            type: 'bullets',
            items: [
              'Ways to flip parity by stalling yourself: cast any non-Instant, non-odd-length-Teleport Wand (even a deliberate dud into an empty corridor!), activate a non-instant Artifact, or melee-bump a different adjacent Animal.',
              'Ways to flip parity by stalling the Foe: cast an Instant Wand (free step while Foes wait), let a Toxic tick skip the Foe’s 5th turn, wake a sleeping Foe, let an Eat Corpses Foe stop on blood, or let allies jam a narrow hallway.',
              'Even-length Teleport (#20) across 2 or 4 tiles also lands you on the same color while the Foe advances one step, flipping parity cleanly.',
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
        heading: 'Fighting Each Animal Efficiently',
        blocks: [
          {
            type: 'bullets',
            items: [
              'Shrimp (1 HP) — Free melee: Walk in on odd parity (or flip even parity at distance 2) for a zero-damage kill. The only reasons to leave a Shrimp alive for a turn are fishing for Shrimp Cocktail while wounded, seeding a bloodstain for Blood (#14), or using it as a shield/blocker against a Ghost.',
              'Ghost (1 HP) — Herd, don’t chase: Never run in circles chasing a Ghost across open space — you burn clock ticks while every other Foe closes in. Guide it into a corner, a dead-end, or against another Animal so its escape tiles vanish, OR one-shot it outright with Strong Right Arm (bypasses flee!) or Sleep (sleeping Ghosts cannot flee).',
              'Lizard (2 HP) — Respect parity: Claim first strike so every Lizard costs at most 1 Health in melee. Save offensive Wands for Frogs, Roosters, or multi-Lizard corridors unless you are at 1 Health.',
              'Frog (3 HP) — Spend Wands gladly: Even with odd parity, meleeing a Frog costs 2 Health — 40% of your entire health bar. Frogs are your premier target for blind-firing unknown Wands, Sleep, Toxic, Time Warp, or charming with Frog Statue.',
              'Rooster (4 HP) — High-value priority target: Appears only in Zones 4–5 (averaging 2.0 per Game) and the Secret Room (1.0). Always blind-fire or use dedicated killers on Roosters; at Stage 3, spending 1 Gem on Expensive Kill (#48) against a Rooster nets +1.25 expected points (+2.25 drop minus 1.00 Gem opportunity cost) while saving up to 3 Health! If the Zone is already at the 10-Treasure cap, Time Warp the Rooster into the next Zone rather than killing it for zero drop.',
            ],
          },
        ],
      },
      {
        id: 'lock-bypassing-and-scoring',
        heading: 'Lock-Bypassing, Key Banking & Greedy Scoring',
        blocks: [
          {
            type: 'paragraph',
            text: 'Once you survive reliably, high scoring and fast Artifact growth come from turning routine Zones into disciplined economic puzzles:',
          },
          {
            type: 'ordered',
            items: [
              'Check Lock-bypasses before grabbing the Key: Turning a Zone’s Key into a banked Key gets you into Secret Rooms dramatically faster — and every Secret Room grants a free Artifact Upgrade (or Stage-3 Chest) plus a fresh 10-Treasure cap and a guaranteed Rooster.',
              'Protect your 10-Treasure cap for Chests: Whenever you spot both Duplicate (#24) and a Chest, duplicate the Chest FIRST (+5.00 deterministic points per cap slot) before letting Golden, Roosters, or Lost Treasure fill the counter with 2.00–2.25-point random draws.',
              'Time Zone 4’s Lock collapse: Cast Hidden Treasure (#37) before unlocking (5.10 three-wall niches vs. 2.61 after), and cast The Pillar (#38) after unlocking when disappearing Locks leave neighboring walls isolated.',
              'Exploit Zone 5 Victory carryover: Exiting Zone 5 carries your exit door into the opposite Entrance of Game k+1 Zone 1, AND carries every Time Warped Item, charmed Friend, and Time-Warped Scarecrow (+44) straight into the next Game! Warp spare Chests and allies out of Zone 5 — and NEVER exit Zone 5 while a hostile Follow Next Zone Rooster is still alive!',
            ],
          },
        ],
      },
      {
        id: 'thinking-in-50-game-streaks',
        heading: 'Thinking in 50-Game Streaks',
        blocks: [
          {
            type: 'paragraph',
            text: 'A single 5-Zone Game is only the opening movement. As your Streak climbs toward 50 consecutive wins, the dungeon escalates on a fixed mathematical schedule: one new Animal upgrade activates every five wins, until all ten upgrades (one Wand and one Trait for each of the five species) are active by Game 50. Winning Zone 5 of Game 50 (when your Streak advances from 49 to 50) completes the 50-Game Streak campaign and resets your Streak, Streak Score, Gems, and Keys cleanly back to zero:',
          },
          {
            type: 'math',
            caption:
              'Number of active Streak Animal upgrades after s consecutive wins (0 on Games 1–4; 1 on Game 5, unlocking Drain #25; 10 on Game 50+).',
            latex: 'U(s) = \\min\\!\\left(\\left\\lfloor\\frac{s + 1}{5}\\right\\rfloor,\\; 10\\right)',
          },
          {
            type: 'paragraph',
            text: 'Not all species upgrades are created equal — because the five species do not spawn equally often! Over a five-Zone Game, Shrimps and Lizards each spawn 7.50 times (30% of all 25 spawns each), Frogs and Ghosts spawn 4.00 times each, and Roosters spawn only 2.00 times. An early First Strike Double, Wand Attack, Wand Sleep, or Wand Discard Artifact on Shrimps or Lizards strikes 3.75× more often than on Roosters — and hits you in Zone 1 before a single Wand is identified. Any specific dangerous upgrade appears on at least one species in 40.95% of Streaks.',
          },
          {
            type: 'table',
            caption: 'Species spawn frequency across a 5-Zone Game (why Shrimp and Lizard upgrades dominate Streak threat)',
            headers: ['Species', 'Avg Spawns / Game', 'Share of 25 Spawns', 'Threat Multiplier vs. Rooster'],
            rows: [
              ['Shrimp', '7.50', '30.0%', '3.75× (Zone 1 heavy!)'],
              ['Lizard', '7.50', '30.0%', '3.75× (Zone 1–2 heavy!)'],
              ['Frog', '4.00 (+ reinforcements)', '16.0%', '2.00×'],
              ['Ghost', '4.00 (+ 2.5 in Secret)', '16.0%', '2.00×'],
              ['Rooster', '2.00 (+ 1.0 in Secret)', '8.0%', '1.00× (Zones 4–5 only)'],
            ],
          },
          {
            type: 'bullets',
            items: [
              'Countering Streak Animal Wands (and Pass-0 chains): Adjacent open melee always takes priority over Pass-0 Wand casting — stepping next to a Wand with Sleep or Wand with Discard Artifact Foe forces a predictable 1-damage swing instead of a crippling Wand cast! Remember that Hostile Pass 0 runs TWO passes before movement (allowing Wand with Teleport to fling you straight into a second Foe’s Wand with Attack on the same turn, whereas Friendlies get only 1 pass), hostile Wand with Attack/Toxic/Sleep beams hit ALL non-entering actors including their own fellow Foes, and a 4 → 0 Toxic tick cancels an Animal’s Pass-0 Wand completely. Watch the three off-LOS Animal Wands too (Wand with Heal, Wand with Shrimp, and Wand with Collection): Wand with Collection can destroy the locked Treasure or a Chest from across the room.',
              'Exploiting Eat Corpses, Phase Walls, and curing Wizard Toxic: An injured Eat Corpses Foe standing on blood heals +1 Health and skips melee even when standing right beside you — killing a Shrimp next to a wounded Frog buys you a free turn! A Phase Walls Foe phases eagerly through inner Walls and Locks during pursuit yet still strictly needs an Open edge to attack you in melee. And remember Wizard Toxic ticks every 10 Actions, persists across Zone exits, and is cured by ANY heal (Potion, Earth Heal, Shrimp Cocktail, Artifact heals, or even stepping into a Foe’s Wand with Heal beam — even at 5/5 Health).',
              'Controlling your Artifact queue: Embaralhar upgrades pin Haruspex (+0) first, Recharge Lantern (+19) second-to-last, and Trash Rod (+79) last — and even without upgrade +79, Trash Rod never starts in your front slot when you own 2+ Artifacts (the only ways Trash Rod sits at active[0] with zero Artifacts spent are drafting it as your very first Artifact before later 5-Gem Artifacts insert behind it, or swapping via Trocar). Upgrading a discarded Artifact never recharges it — EXCEPT upgrading a discarded Personal Wand with Poupança (68–71), which restores +1 Charge and prepends it straight back to active[0]! With Trash Rod +77 (Reciclar Caro), spending ONLY your two strongest Artifacts (for instance Mushrooms +53/+55 and Long Hand +12 or Personal Wand) before firing Trash Rod +77 guarantees that the 1-Gem random second recycle returns your exact second favorite Artifact directly into the second active slot.',
              'Top Stage 2/3 Artifact engines: Mushrooms +54 (Curar) bridges through and heals the Wizard WITHOUT counting the Wizard toward Mushrooms +55 (Tesouro de Um), letting a single adjacent Animal grant BOTH +1 Health and 2 Treasures — while Scarecrow is completely excluded from Mushrooms. Long Hand +9 (Embriaguez) full-heals the Wizard to 5/5 Health (never healing Animals), +10 reveals an entire Wand from one Book, and +8 kills a Rooster and collects BOTH its drop and any Item underneath.',
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            title: 'Never Stand Diagonally Beside a Dying Explosive Scarecrow',
            paragraphs: [
              'Scarecrow is one of the finest decoys in Streak play (Foes strictly prioritize attacking Scarecrow over the Wizard, and upgrade +44 carries a living Scarecrow across Zones and across Victory!). Just respect upgrade +45 (Explosão): when an explosive Scarecrow dies, its blast hits the ENTIRE 3×3 neighborhood — including the Wizard, Friends, and all four diagonals.',
            ],
          },
          {
            type: 'paragraph',
            text: 'Ready to push past fundamentals into complete mastery? Continue to the **Expert Playbook** for concrete phase-by-phase tactics across all five stages of a Streak, or visit **Formal Theorems** for every quantitative proof, exact probability table, and mathematical bound derived from our verified engine.',
          },
        ],
      },
    ],
  },
];

export function getChapter(slug: string): GuideChapter | undefined {
  return CHAPTERS.find((chapter) => chapter.slug === slug);
}
