import type { MythEntry, WeirdSituationEntry } from './types';

export const MYTHS: readonly MythEntry[] = [
  {
    id: 'myth-01',
    slug: 'teleport-other-vs-attack-teleport-corpse-blocking',
    topic: 'Beams & Effects',
    title: 'Teleport always fails on an initially occupied end tile — whether you kill or move the Animal first',
    hook: '`[Teleport Other, Teleport]` actually WORKS — while `[Attack, Teleport]` and `[Attack, New Shrimp]` fail because fresh corpses block Phase 2c until Phase 3 cleanup!',
    commonBelief:
      'Either putting Attack above Teleport frees the end tile so Teleport lands there, OR Teleport checks a pre-cast snapshot of the end tile so moving an Animal away with Teleport Other or Time Warp cannot free the tile either.',
    actualRule:
      'Teleport (Effect 20) and New Shrimp (Effect 15) both run in Phase 2c BEFORE Phase 3 corpse removal, checking live occupancy PLUS `killed_mask` (corpses killed earlier during the same cast). Moving an Animal away with Teleport Other (Effect 21) or Time Warp (Effect 27) clears the tile cleanly so Teleport SUCCEEDS — while killing the Animal with Attack leaves a fresh corpse that blocks BOTH Teleport and New Shrimp!',
    background: [
      'A classic Cinco Paus puzzle asks why a Wand with Attack in Slot 1 and Teleport in Slot 2 refuses to teleport you onto the end tile even after Slot 1 kills the Shrimp standing there. For years, players guessed Teleport checked whether the end tile had been occupied before Slot 1 began executing.',
      'Live differential traces against v1.10 overturned that guess: casting `[Teleport Other, Teleport]` (or `[Time Warp, Teleport]`) at an Animal standing on the end tile DOES teleport the Wizard cleanly onto that tile! The real distinction is how the cast pipeline stages deaths versus movement.',
      'On-beam tile effects (Phase 2b) move or warp Animals off the board immediately, leaving the tile completely vacant before end-of-beam effects (Phase 2c) run. Kills, however, set `killed_mask` and defer blood splatter, Treasure drops, and corpse removal until Phase 3 cleanup — so any tile where an Animal died earlier during the same cast still blocks Phase-2c landing (`Teleport`) and spawning (`New Shrimp`). (Only Lost Treasure truly checks a pre-cast snapshot: `initial_beam_had_animals`.)',
    ],
    underTheHood: `// Phase 2b (live beam walk):
//   TeleportOther / TimeWarp -> removes/moves Animal immediately (tile is now FREE!)
//   Attack / killers         -> sets killed_mask |= (1 << pos) (corpse cleaned up in Phase 3!)
//
// Phase 2c (end-of-beam, BEFORE Phase 3 corpse removal):
//   Teleport (20) & NewShrimp (15):
if non_wizard_at(end).is_some() or (killed_mask & (1 << end)) != 0:
  return false   // blocked by living actor OR fresh corpse, NOT by moved/warped actors!`,
    howToUseIt:
      'Never rely on `[Attack, Teleport]` to jump onto an occupied end tile — instead, treasure `[Teleport Other, Teleport]` and `[Time Warp, Teleport]` as genuine one-cast breach-and-swap tools that clear an Animal off a corner or locked tile and drop you straight onto its spot!',
    traceIds: ['c9_attack_then_teleport_end', 'adv_eff_tpother_then_tp', 'live_g001_202721_t005'],
  },
  {
    id: 'myth-02',
    slug: 'phase-walls-prefers-walls-but-melee-needs-open',
    topic: 'Streak Upgrades',
    title: 'Animals with Phase Walls can attack you through Walls and treat Walls like ordinary open tiles',
    hook: '`Phase Walls` actively PREFERS wall-phasing routes over equal-length open paths — yet still strictly requires an Open edge to melee-attack you!',
    commonBelief:
      'An Animal carrying Streak Trait #11 (Phase Walls / Atravessa paredes) can both walk and bite straight through inner Walls and purple Locks, and treats walls identically to open floor during pathfinding.',
    actualRule:
      'Phase Walls lets an Animal move through inner Walls and purple Locks during wave-BFS pursuit — and even carries a cumulative tie-break bonus after step 0 (`d > 0`) that makes it actively PREFER wall-phasing paths over equal-length open detours — YET melee attacks STILL strictly require an Open edge (`WallKind::Open`)!',
    background: [
      'When you first see a Phase Walls Lizard glide straight through a solid inner Wall or a sealed purple Lock, it feels like walls no longer exist for that species at all. Most players immediately assume standing on the opposite side of a wall from a Phase Walls Foe is lethal.',
      'Live v1.10 traces reveal a fascinating split between movement and combat. Inside `ai.rs`, melee targeting (`step 3`) and BFS goal checks strictly demand `edge_wall == WallKind::Open` — even for Phase Walls holders. A Phase Walls Rooster standing right across an inner Wall from you CANNOT attack you through that Wall; it has to route around to an Open edge next to you first!',
      'Even weirder, inside the weighted wave-BFS, every wall or lock crossed at distance `d > 0` subtracts from the secondary sort key `(cost, -walls_dgt0)`. That means whenever two shortest paths to an Open edge next to you have the same length, a Phase Walls Animal deterministically prefers the path that phases through MORE Walls rather than the open hallway!',
    ],
    underTheHood: `// Inside unified wave-BFS (ai.rs):
// 1. Melee target check — ALWAYS strictly open-only:
if is_target(next):
  if edge_wall(cur, dir) == Open: found_step = first_step   // NEVER attacks through Wall/Lock!
  continue
// 2. Movement step (when phases == true):
bonus = 1 if (d_cur > 0 and edge_wall(cur, dir) != Open) else 0
key = (d_cur + 1, walls_key - bonus)   // prefers wall-crossing ties at d > 0!`,
    howToUseIt:
      'You CAN safely step directly across an inner Wall from a Phase Walls Foe without eating a melee hit — use that wall as a one-turn tempo buffer, and anticipate that approaching Phase Walls Foes will cut through interior walls rather than following open corridors.',
    traceIds: ['z4_ai_15', 'z4_ai_16', 'fac_14', 'animal_traits_11_12_18', 'live_g0_Turn9'],
  },
  {
    id: 'myth-03',
    slug: 'trash-rod-front-and-upgrading-used-artifacts',
    topic: 'Artifacts',
    title: 'Trash Rod can never start first with zero Artifacts used — and upgrading a spent Artifact recharges it',
    hook: 'How `Bastão Lixo` (`Trash Rod`) can sit at `active[0]` with zero Artifacts spent — and why upgrading a discarded `Personal Wand` with *Poupança* (`68–71`) is the sole exception that recharges it!',
    commonBelief:
      'Because Trash Rod refuses to shuffle into the front slot at Game start, it can never sit at `active[0]` with zero Artifacts spent; meanwhile, spending a 5-Gem or Secret Room modal to upgrade an already-used Artifact should refresh it back into your active tray.',
    actualRule:
      'At new-Game start, `Embaralhar` guarantees Trash Rod NEVER lands at `active[0]` whenever you own 2+ Artifacts (even without Upgrade 79). Yet because newly acquired 5-Gem Artifacts insert strictly BEHIND `active[0]`, drafting Trash Rod as your 1st Artifact and acquiring more Artifacts in the same Game (or swapping via *Trocar*) leaves Trash Rod sitting at `active[0]` with zero Artifacts spent! Meanwhile, upgrading any discarded non-Personal Wand Artifact NEVER recharges it — ONLY upgrading a discarded Personal Wand with *Poupança* (68–71) adds +1 Charge and prepends it straight back into `active[0]`!',
    background: [
      'Every Artifact queue in Cinco Paus obeys strict, non-manual ordering — there is no drag-to-reorder. At the start of each new Game, `shuffle_active_artifacts` pins Haruspex (+0) first, Recharge Lantern (+19) second-to-last, and Trash Rod (+79) last, and explicitly swaps Trash Rod out of `active[0]` whenever you own 2 or more Artifacts even without Upgrade 79.',
      'So how can a player look down mid-Game and see Trash Rod sitting uselessly at `active[0]` with zero Artifacts discarded? Because Stage 1 5-Gem acquisition inserts every new Artifact at `ins = 1 + Int(Rnd() * active.len())` — strictly behind `active[0]`! If Trash Rod was your very first Artifact (so it started alone at `active[0]`), every additional Artifact you pick up during that Game slots in behind it, locking Trash Rod at the front until you start the next Game or swap it with a *Trocar* upgrade (15, 25, 58).',
      'A second common surprise strikes when you upgrade a spent Artifact at a 5-Gem or Secret Room modal: upgrading a discarded Haruspex, Long Hand, Mushrooms, or any other non-Personal Wand Artifact NEVER brings it back into your active queue for the current Game. The lone exception is Personal Wand (Artifact 8): taking any *Poupança* upgrade (68–71) immediately grants +1 Charge and, if Personal Wand had already been discarded at 0 Charges, prepends it straight back to `active[0]` with zero RNG draws!',
    ],
    underTheHood: `// 1. 5-Gem Stage 1 new Artifact insertion (never evicts active[0]!):
if active_len == 0: active[0] = slot
else: insert slot at 1 + next_index(active_len)  // TrashRod stays at active[0] if picked 1st!

// 2. Upgrading a discarded Artifact mid-Game:
//    Non-PersonalWand -> adds upgrade only; stays discarded until next Game / TrashRod!
//    PersonalWand + Poupança (68..=71):
wands[5].charges += 1
if PersonalWand not in active: prepend PersonalWand to active[0]  // 0 RNG draws!`,
    howToUseIt:
      'Think twice before drafting Trash Rod as your very first Artifact on a fresh Streak unless you are willing to wait for the next Game shuffle — and if you spend all Charges of Personal Wand early in a Game, remember that taking a *Poupança* upgrade at a 5-Gem or Secret Room modal instantly resurrects it right at the front of your tray!',
    traceIds: ['c3a_5gem_2owned_insert_active', 'd_art8_upg68_71_trashrod_restore', 'live_E1_E4_personal_wand_upgrade'],
  },
  {
    id: 'myth-04',
    slug: 'energy-recharges-the-very-wand-that-fired-it',
    topic: 'Wands & Charges',
    title: 'Energy cannot recharge the very Wand that just fired it',
    hook: 'Firing an `Energy` Wand North in its own column drops it `1 → 0` in Phase 0 and immediately recharges it `0 → 1` on the exact same shot!',
    commonBelief:
      'Energy (Effect 18, "Recharges a wand when hitting the top wall") can only recharge one of your OTHER four Wands, because the Wand currently firing cannot recharge itself on the same cast.',
    actualRule:
      'Casting spends the Wand’s Charge (`1 → 0`) in Phase 0 BEFORE tracing the Beam and executing slots. When Phase 2c resolves Energy after touching the North outer wall in column `x`, `wands[x]` is already at `0` Charges — so firing Wand `x` straight North from column `x` recharges that exact same Wand (`1 → 0 → 1`)!',
    background: [
      'Column `0` (the leftmost column) maps to Wand 1, Column `1` maps to Wand 2, all the way to Column `4` (rightmost) mapping to Wand 5. Players naturally expect firing Wand 3 North from Column 3 to whiff Energy because Wand 3 is the Wand currently being fired.',
      'In reality, `step_cast` decrements `wands[wand_idx].charges -= 1` at the very start of Phase 0 — before a single Effect runs. By the time Phase 2c calls `apply_energy`, Wand 3 is already sitting cleanly at `0` Charges (or below `6` if it also has Savings). `recharge_wand(&mut wands[col])` sees `charges == 0` and immediately clicks it right back to `1`, making that Wand infinitely castable down its own column!',
      'Even better, because Energy checks `north_hit_col` (the column of the North border contact — including Reflection bounces and Wrap crossings), you do not even have to stand in Column `x` if a Reflection corner redirects the Beam into the North wall of Column `x`!',
    ],
    underTheHood: `// Phase 0 (start of step_cast):
wands[wand_idx].charges -= 1          // 1 -> 0 BEFORE slots execute!

// Phase 2c (Energy #18):
if let Some(col) = beam.north_hit_col:
  recharge_wand(&mut wands[col])      // col == wand_idx -> recharges 0 -> 1!`,
    howToUseIt:
      'Whenever you identify Energy on Wand `x`, step into Column `x` and fire North: you get unlimited free casts of every other Effect on that Wand (Attack, Sleep, Toxic, Earth Heal via Wrap, Build, Demolition, or even Instant!) for zero net Charges!',
    traceIds: ['eff_o49_18_energy_self', 'b2_eff34_cap_energy_chg5', 'b2_eff34_cap_energy_chg6'],
  },
  {
    id: 'myth-05',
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
    id: 'myth-06',
    slug: 'fire-radiates-from-every-beam-tile',
    topic: 'Beams & Effects',
    title: 'Fire hits every adjacent tile around the Beam, even beside Animals standing inside the Beam',
    hook: '`Fire` checks strictly perpendicular edges from empty, corpse-free beam tiles — can hit another arm of a `Reflection` beam — and double-hits inside L-corners!',
    commonBelief:
      'Fire (Effect 1) radiates 1 damage in all 4 directions from every tile the Beam touches, hitting each adjacent off-beam Animal once.',
    actualRule:
      'Fire radiates strictly along the TWO perpendicular open edges (`step_dir.perp()`, never forward/backward along the beam axis) from beam tiles empty of BOTH living Animals AND fresh `hp == 0` corpses killed earlier on that cast (`killed_mask`) — AND CAN hit Animals standing on another arm of a Reflection or Wrap beam! At a Reflection L-corner, both Fire and Debris hit the inside corner tile TWICE for 2 damage.',
    background: [
      'Fire’s official tooltip says "Hits animals adjacent to the beam," which makes it sound like a uniform 4-way halo around the Beam’s path. Yet live v1.10 traces reveal three crisp rules inside `apply_fire_or_debris_tile`: first, Fire checks ONLY `step_dir.perp()` (the two directions perpendicular to the Beam’s local travel direction on that tile), never straight ahead across the Beam’s end tile.',
      'Second, Fire skips any beam tile occupied by a living Animal OR a fresh `hp == 0` corpse killed earlier on that cast (`killed_mask`). So an Animal standing on the Beam — even one just killed by Slot 1 Attack! — shields its perpendicular neighbors from Fire on that tile! (By contrast, Debris checks all 4 blocked edges `Dir::ALL`, even from occupied tiles and even across a beam-entry wall freshly created by Build #30.)',
      'Third, Fire does NOT forbid hitting tiles that belong to another leg of the same Beam, and does not deduplicate targets across steps — so a Reflection Beam can scorch an Animal sitting on its perpendicular second leg AND deals 2 full damage to any Animal tucked into the inside pocket of an L-corner!',
    ],
    underTheHood: `// Inside apply_fire_or_debris_tile (step.rs):
if is_fire and (non_wizard_at(pos).is_some() or (killed_mask & (1 << pos)) != 0):
  return false                                // living actor OR fresh corpse blocks Fire!
dirs = step_dir.perp() if is_fire else ALL    // Fire is strictly perpendicular; Debris is all 4!
for dir in dirs:
  if (edge_wall(pos, dir) == Open) == is_fire and non_wizard_at(pos.step(dir)):
    hit_animal(neighbor, 1)                   // CAN hit another Reflection/Wrap arm & double-hit corners!`,
    howToUseIt:
      'Remember that an Animal (or fresh corpse!) on your Beam blocks sideways Fire on its tile, never expect Fire to spill straight forward past a Stopped Beam, and bait 2-Health Lizards into Reflection L-corners for an instant 2-damage Fire or Debris kill!',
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
    title: 'Sleeping Ghosts still flee when bumped, and sleeping Friends never wake from nearby Foes',
    hook: 'Sleeping wake is 100% SYMMETRIC for Foes and Friends — awake Ghosts are quiet, sleeping Ghosts are not deaf, and waking up disables Ghost fleeing for the rest of that turn!',
    commonBelief:
      'Bumping a sleeping Ghost still makes it slip away unless cornered, charming a sleeping Animal with Mask or Frog Statue wakes it up, and sleeping Friends stay asleep forever when Foes stand next to them.',
    actualRule:
      'Sleeping Ghosts CANNOT flee melee anywhere on the board. Mask (Effect 6) and Frog Statue (Artifact 4) charm sleeping Animals WITHOUT waking them — YET waking is strictly symmetric: ANY sleeping Animal (Foe OR Friend, including a sleeping Ghost!) wakes on its faction turn if open-adjacent to ANY awake, non-Ghost opposing-faction actor. Waking sets `acted_mask`, which ALSO prevents a woken Ghost from fleeing later on the same turn!',
    background: [
      'Three subtle rules govern Sleep and Ghosts in v1.10 (`ai.rs`). First, a sleeping Ghost cannot flee: bumping a sleeping hostile Ghost kills it on the spot in wide-open space, and charming a sleeping Animal with Mask or Frog Statue flips `friendly = true` without clearing `asleep`.',
      'Second, live traces (`S1..S8`, `fac_02`) revealed the Symmetric Sleeping Wake Law: BOTH sleeping Foes AND sleeping Friends wake up on their faction turn whenever ANY awake, non-Ghost opposing-faction actor stands open-adjacent to them (unless put to sleep on this exact cast). Awake Ghosts are completely silent — they never wake sleepers — whereas sleeping Ghosts are NOT deaf and wake up normally next to an awake non-Ghost!',
      'Third, waking up consumes the Animal’s turn and sets `acted_mask`. Under the Unified `acted_mask` Ghost Flee Law (`!asleep && !acted_this_turn`), a hostile Ghost that woke up during the Foe phase cannot flee when your Friendly Frog attacks it during the Friend phase on the very same turn — it dies immediately!',
    ],
    underTheHood: `// Symmetric Sleeping Wake (inside try_single_actor):
if actor.asleep:
  acted_mask |= (1 << my_id)          // spends turn -> woken Ghost CANNOT flee later this turn!
  if not just_slept and open_adjacent to any awake non-Ghost opposing actor:
    actor.asleep = false
  return Done
// Mask / Frog Statue: actor.friendly = true (leaves actor.asleep unchanged!)`,
    howToUseIt:
      'Use Sleep (Effect 22) for effortless 1-hit melee kills on open-field Ghosts, remember that a charmed sleeping Friend will sleep until an awake non-Ghost Foe walks next to it, and use awake non-Ghost Friends (or the Wizard) to wake a hostile Ghost so a second ally can finish it without triggering flee!',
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
    title: 'Demolition and The Pillar only act on the final stopping wall at the end of a Beam',
    hook: 'Both `Demolition` and `The Pillar` trigger on EVERY struck wall — stopping walls, `Penetration`-pierced walls, `Reflection`-bounced inner walls, and even fresh `Build` entry walls!',
    commonBelief:
      'Demolition (Effect 31) and The Pillar (Effect 38) only check the single wall where the Beam ends (or walls pierced by Penetration), ignoring Reflection bounces and walls created by Build.',
    actualRule:
      'During the live beam walk, Demolition and The Pillar act on EVERY struck wall edge along the Beam: the final stopping wall, every inner wall pierced by Penetration (in ANY slot order), AND every inner wall bounced off by Reflection! In addition, because Build (Effect 30) runs before the live beam walk, a freshly built entry wall directly in front of the Wizard also triggers The Pillar and Debris (Effect 2).',
    background: [
      'Because the four Beam Modifiers (Penetration, Wrap, Reflection, Short Beam) trace the full path before any slot executes, the beam records a per-step event mask (`STEP_STOPPED | STEP_PENETRATION | STEP_REFLECTION`) for every blocking edge it contacts along the way.',
      'Whenever the live beam walk reaches a step that struck a wall — whether the beam stopped against it, pierced through it via Penetration, or bounced 90° off it via Reflection — Demolition destroys that inner Wall (never outer borders or purple Locks) and The Pillar spawns a Treasure behind it if that wall is isolated! And when Build (#30) places an inner Wall right in front of the Wizard in Phase 2a, the entry-edge check at the start of Phase 2b immediately fires Debris and The Pillar across that brand-new wall.',
    ],
    underTheHood: `// Phase 2a: Build (30) creates entry wall at (wiz_pos, dir)
// Phase 2b start: entry wall triggers Debris (2) & ThePillar (38)
// Phase 2b step-exit: for every step where hit_edge (STOPPED | PENETRATION | REFLECTION):
if edge is inner Wall:
  Demolition -> open edge (+ auto-unlock check!)
  ThePillar  -> if isolated wall, spawn Treasure behind it`,
    howToUseIt:
      'Pair Demolition or The Pillar with EITHER Penetration OR Reflection to reshape entire rooms or print multiple Treasures per cast — and remember that `[Build, The Pillar]` creates its own isolated wall in wide-open space and immediately pays out a Treasure behind it!',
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
    title: 'Protect and Instant on the same Wand cancel each other out',
    hook: 'Casting Protect + Instant looks like a non-bo because no Animals act that turn — yet Protect patiently waits for the next Animal phase.',
    commonBelief:
      'Since Instant (Effect 44) skips the Animal turn phase, Protect (Effect 45) on the same Wand expires harmlessly before any Foe gets a chance to attack you.',
    actualRule:
      'Protect stays armed in game state across an Instant-skipped turn and reflects all adjacent melee attacks during the very next Animal turn phase!',
    background: [
      'Protect says "Reflects attacks on the next action," so players naturally assume it only guards the end of the current cast. If Instant skips the Animal phase on that cast, it looks like the shield vanished without doing anything.',
      'Under the hood, step_cast sets `state.protect_wand = wand_idx` before checking Instant. Because Instant returns early before `run_animal_phase` ever runs, `state.protect_wand` remains armed until the next turn where `run_animal_phase` actually executes — letting you step right next to two Lizards on your free Instant turn and reflect both of them!',
    ],
    underTheHood: `// Inside step_cast:
if has_protect: state.protect_wand = wand_idx
if has_instant and any_animal_can_act():
  return true                      // protect_wand stays armed!
// Next non-Instant turn calls run_animal_phase(), reflects, then clears protect_wand`,
    howToUseIt:
      'When you discover a Wand with both Instant and Protect, use the cast to arm Protect for free, then walk straight into adjacent range of one or more Foes on your bonus move so they smash themselves against your shield!',
    traceIds: ['c11_protect_plus_instant'],
  },
  {
    id: 'myth-10',
    slug: 'golden-only-triggers-on-instant-kills',
    topic: 'Beams & Effects',
    title: 'Golden only drops Treasure on immediate Wand kills',
    hook: 'Floor Thorns and Toxic poison secretly remember which Wand created them — triggering Golden turns later.',
    commonBelief:
      'Golden (Effect 39) only creates a Treasure when an Animal dies during the Wand cast itself, so Thorns (Effect 33) or Toxic (Effect 26) kills on later turns cannot trigger it.',
    actualRule:
      'Both Thorns tiles and Toxic status store the originating Wand index. When an Animal dies turns later by stepping on Thorns or taking a Toxic tick, if that Wand carries Golden, it drops a Treasure AND reveals Golden in your tray!',
    background: [
      'Every tile with Thorns stores `thorns_wand` (`0..=5`), and every poisoned Animal stores `poison_wand` (`0..=5` for Wands, or `6 + slot` for Artifacts). Most players never notice this hidden provenance link until an unidentified Wand suddenly lights up with Golden three turns after they fired it.',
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
    id: 'myth-11',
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
    id: 'myth-12',
    slug: 'looping-around-pillar-flips-melee-parity',
    topic: 'Combat & AI',
    title: 'Walking around a pillar or wall loop lets you steal the first strike',
    hook: 'No maze, pillar, or detour on a 5×5 grid can ever change checkerboard parity — pure walking NEVER flips who hits first.',
    commonBelief:
      'If a Lizard or Frog is an even number of steps away so it will get the first melee hit, you can kite it around a wall or pillar to shift the timing and claim the first strike.',
    actualRule:
      'Every 5×5 Zone is strictly bipartite (checkerboard-colored). Every pure Move flips both your color and the Animal’s color together, so no sequence of walking moves can EVER change relative parity — you must stall 1 turn instead.',
    background: [
      'Color the 5×5 board like a chessboard: light squares where `(x + y)` is even, dark squares where `(x + y)` is odd. Every orthogonal step moves from light to dark or dark to light, no matter how tangled the walls are.',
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
    id: 'myth-13',
    slug: 'trash-rod-expensive-recycle-is-infinite',
    topic: 'Artifacts',
    title: 'Trash Rod’s Expensive Recycle keeps Trash Rod active for an infinite Gem loop',
    hook: 'Upgrade 77 does not make Trash Rod reusable — it turns Trash Rod into a one-shot double-recycle engine.',
    commonBelief:
      'Trash Rod Upgrade 77 (Reciclar Caro — "Gem: Reuse another artifact") lets you spend 1 Gem to keep Trash Rod in your active tray so you can keep recycling Artifacts as long as you have Gems.',
    actualRule:
      'Upgrade 77 STILL consumes Trash Rod on use: it restores your chosen discarded Artifact to the front of your tray (`active[0]`), AND if you have at least 1 Gem and another discarded Artifact exists, it spends 1 Gem to ALSO pull a second random discarded Artifact right behind it into `active[1]`!',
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
    id: 'myth-14',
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
    id: 'myth-15',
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
  {
    id: 'myth-16',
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
    id: 'myth-17',
    slug: 'shrimp-cocktail-kills-at-full-health',
    topic: 'Beams & Effects',
    title: 'Shrimp Cocktail kills Shrimps even when the Wizard is at full Health',
    hook: 'Firing a Shrimp Cocktail Wand at a Shrimp while at 5/5 Health does absolutely nothing — not even revealing the slot.',
    commonBelief:
      'Shrimp Cocktail (Effect 5) kills any Shrimp on the Beam and then heals the Wizard if injured, so firing it at a Shrimp while at full Health still clears the Shrimp and reveals the Effect.',
    actualRule:
      'At full 5/5 Health, Shrimp Cocktail is a complete dud: it skips every Shrimp on the Beam, deals zero damage, and stays completely unrevealed.',
    background: [
      'Many roguelikes separate "kill target" from "heal if wounded." In Cinco Paus, however, the loop inside `apply_shrimp_cocktail` checks Wizard Health at the very top of every tile step and breaks immediately if Health is already 5.',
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
    id: 'myth-18',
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
      'To prevent that dead end, `step.rs` explicitly gates Left Root behind `wands[0..5].any(charges > 0)`. If you fire a Left Root Wand westward as your final Charge of the room, nothing happens and the slot does not even reveal itself.',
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
    id: 'myth-19',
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
      'In v1.10, `step_move` explicitly checks whether `strong_right_arm_wand` is armed before calling `try_ghost_flee`. If armed, the Ghost never flees and dies on the spot! Even better, `exit_zone` preserves `strong_right_arm_wand` from Zone 1 all the way through Zone 5 — only clearing it when you spend it in melee or start a new Game.',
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
    id: 'myth-20',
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
    id: 'myth-21',
    slug: 'adjacent-animal-wakes-sleeping-wizard',
    topic: 'Streak Upgrades',
    title: 'A Foe walking adjacent to a sleeping Wizard wakes the Wizard up',
    hook: 'Sleeping Animals wake up the moment an awake non-Ghost opposing actor stands beside them — the sleeping Wizard does NOT.',
    commonBelief:
      'When a hostile Wand with Sleep (#4) puts the Wizard to sleep, the Wizard wakes up as soon as a Foe steps onto an adjacent tile, letting you react before taking a hit.',
    actualRule:
      'Wizard Sleep automatically runs up to 5 full Animal turns (and reinforcement countdown ticks) and ONLY wakes you early if you actually lose Health. A Foe walking adjacent leaves you sound asleep until it strikes you on the following turn!',
    background: [
      'Because sleeping Animals (both Foes and Friends) wake up symmetrically as soon as an awake non-Ghost opposing actor stands open-adjacent to them, players understandably expect the Wizard’s own Sleep status to work the same way.',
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
    id: 'myth-22',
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
    id: 'myth-23',
    slug: 'rooster-drops-ignore-treasure-cap',
    topic: 'Locks & Economy',
    title: 'Only Treasure Wands are capped; Roosters and Duplicate always spawn Treasures',
    hook: 'You kill a fresh Rooster in a loot-filled room and nothing drops — not a bug, but a hidden shared cap.',
    commonBelief:
      'The 10-Treasure limit only applies to passive Treasure-creating Effects like Lost Treasure or Hidden Treasure, while Roosters, Golden kills, and Duplicate always spawn loot.',
    actualRule:
      'Every extra Treasure generator in a Zone shares ONE single counter capped at 10 per Zone (resetting on Zone Exit or Secret Door entry). At 10, even Roosters drop nothing, Duplicate stops copying floor Items, and Golden neither spawns nor reveals.',
    background: [
      'To keep infinite Recharge or Duplicate engines from turning a single room into an endless score factory, Cinco Paus tracks a single per-Zone counter called `extra_treasures_spawned`. It resets to 0 every time you enter a new Zone or step into a Secret Room.',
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
    id: 'myth-24',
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
    id: 'myth-25',
    slug: 'short-beam-always-reveals-on-hit',
    topic: 'Beams & Effects',
    title: 'Short Beam reveals itself whenever the Beam hits an Animal',
    hook: 'If an Animal stands right against a wall at the end of your Beam, Short Beam stays quietly hidden in v1.10.',
    commonBelief:
      'Firing a Short Beam (Effect 43) Wand at any Animal reveals Short Beam right away, even if that Animal is sitting on the final tile of the corridor.',
    actualRule:
      'In v1.10, Short Beam ONLY reveals itself when it genuinely shortens the Beam — meaning the Beam would have continued onto at least one more unvisited `(tile, dir)` state past that Animal.',
    background: [
      'In early pre-v1.10 builds of Cinco Paus, Short Beam could give away its identity even when it did not actually shorten the Beam’s trajectory. Michael Brough specifically refined this rule in v1.10 so every beam modifier reveals strictly when it visibly changes the Beam’s path.',
      'If there are no Animals on the Beam, if the first Animal sits against a blocking Wall or outer border (so the Beam would have ended there anyway), or if a Streak Animal with Beams Stop Here (#13) halts the Beam first, Short Beam stays hidden.',
    ],
    underTheHood: `// Inside beam::trace:
if mods.short_beam and tile has Animal
   and next_step would advance onto a new unvisited (tile, dir) state:
  beam.used_short = true
  break`,
    howToUseIt:
      'When scouting an unknown Wand to check for Short Beam, fire at an Animal that has at least one open tile behind it — shooting a wall-backed Animal never tests Short Beam!',
    traceIds: ['beam_o45_short_stop', 'beam_o45_short_no_animal', 'beam_o48_short_exact_last'],
  },
  {
    id: 'myth-26',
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
];

export const WEIRD_SITUATIONS: readonly WeirdSituationEntry[] = [
  {
    id: 'weird-01',
    slug: 'pass-0-friendly-fire-and-toxic-cancel',
    category: 'Combat & AI',
    title: 'Pass-0 Friendly Fire, 2-Pass Hostile Chains & the `tc = 4` Toxic Cancel',
    hook: 'Before a single Animal walks a step in Streak play, hostile Wands blast their own allies, chain `Wand with Teleport → Wand with Attack` across two passes, and get canceled outright by a 5th-turn Toxic tick!',
    setup: [
      'Imagine this deep-Streak board: down Row 2 stand you, a 1-Health hostile Shrimp in front of you, and an undrained hostile Lizard carrying `Wand with Attack` behind the Shrimp. Elsewhere on the board stands an undrained Foe with `Wand with Teleport` — plus a second hostile `Wand with Attack` caster whose `Toxic` counter starts this turn at `4`.',
      'You end your turn and hand control to the Animal phase.',
    ],
    expected:
      'Hostile Animal Wands should spare fellow Foes on the beam, each faction should run a single Pass-0 sweep, and a poisoned Foe should fire its Wand before taking its 5th-turn Toxic hit.',
    actual:
      'Three dramatic rules unfold before ANY Animal moves: (1) Pre-Pass-0 Toxic rolls `4 → 0` first, canceling the poisoned Foe’s Pass-0 Wand completely; (2) the Lizard’s `Wand with Attack` fires straight through its own Shrimp ally, killing the Shrimp via friendly fire on the way to hitting you; and (3) Hostile Pass 0 runs TWO full passes (versus only 1 pass for Friendlies!), so a Pass-1 `Wand with Teleport` can throw you directly into another Foe’s `Wand with Attack` lane on Pass 2!',
    whyItHappens: [
      'Inside `step_animals` (`ai.rs`), the pre-Pass-0 Toxic loop runs BEFORE Pass 0 for every already-poisoned, non-entering, non-skipped Animal: counters `0..3` increment by `+1`, while `4 → 0` sets `toxic_triggered_mask`. Pass 0 explicitly skips every actor in `toxic_triggered_mask` — so hitting the 5th Toxic turn shuts down an Animal’s Streak Wand before it can shoot! (Actors freshly poisoned mid-turn by `Wand with Toxic` start at `0` and stay untouched until next turn.)',
      'Next, Pass 0 runs `2` full passes for Hostiles (`friendly = false`) and `1` pass for Friendlies (`friendly = true`), BEFORE either faction moves. That second hostile pass means an earlier Foe casting `Wand with Teleport` (or clearing a blocker) can unlock a brand-new line of sight for a second Foe to fire on the very same turn!',
      'Finally, `Wand with Attack`, `Wand with Toxic`, and `Wand with Sleep` loop over EVERY non-entering actor standing on the beam regardless of faction — damaging, poisoning, or putting to sleep their own fellow Foes standing between you and the caster.',
    ],
    pseudocode: `// 1. Pre-Pass-0 Toxic tick (BEFORE Pass 0!):
if poisoned and !entering and !skipped:
  if tc >= 4: tc = 0; toxic_triggered_mask |= (1 << id)  // cancels Pass-0 Wand & movement!
  else:       tc += 1

// 2. Pass 0 Streak Wands (BEFORE movement!):
for friendly_phase in [false, true]:
  for _ in 0..(1 if friendly_phase else 2):              // Hostiles get 2 passes; Friendlies 1!
    for id in order where awake, !wand_drained, !skipped, !toxic_triggered:
      fire_animal_wand(...)   // WandAttack/Toxic/Sleep hit EVERY actor on beam (incl. allies!)`,
    takeaway:
      'Hide behind hostile Foes to bait hostile Pass-0 friendly fire (killing Shrimps or putting Foes to sleep for you!), count Toxic ticks knowing turn 5 cancels a Foe’s Wand cast, and remember that `Wand with Teleport` can chain directly into a second Foe’s `Wand with Attack` on the same turn!',
    traceIds: ['live_P0_1_P0_6', 'live_TOX_1b', 'live_TOX_1d', 'live_G0T10', 'live_FP0_1_FP0_4'],
  },
  {
    id: 'weird-02',
    slug: 'escape-cloak-blind-spot-new-shrimp-and-toxic',
    category: 'Artifacts',
    title: '`Escape Cloak`’s Blind Spot: Newly Spawned `New Shrimp` and `tc = 4` Poisoned Foes Don’t Trigger It',
    hook: 'Two Foes stand right beside you with `Escape Cloak` armed in your front slot — yet the cloak never triggers and you eat full melee damage!',
    setup: [
      'Imagine this board: you are at 3/5 Health with `Escape Cloak` (Artifact 7) sitting at the front of your tray (`active[0]`). One awake Lizard already stands open-adjacent to you.',
      'You cast a Wand that spawns a hostile `New Shrimp` (#15) onto a second open-adjacent tile right beside you — OR a second adjacent Lizard is poisoned and sitting on `toxic_counter == 4` entering this turn.',
    ],
    expected:
      'Two hostile Foes stand directly open-adjacent to the Wizard, so `Escape Cloak` should see 2 adjacent Foes, reflect the attack, and keep you completely safe.',
    actual:
      '`Escape Cloak` stays completely dormant — and the awake Lizard bites you unblocked for 1 damage! (And if a hostile `Wand with Discard Artifact` was lined up in Pass 0, it even pops your `Escape Cloak` off `active[0]` BEFORE the cloak ever checks adjacent Foes!)',
    whyItHappens: [
      'In `step_animals` (`ai.rs`), passive `Escape Cloak` is evaluated at the start of the Foe movement pass — strictly AFTER Foe Pass 0 (so `Wand with Discard Artifact` strips it first) and strictly AFTER the pre-Pass-0 `Toxic` tick.',
      'Inside `escape_cloak_check`, the engine filters out every entering reinforcement, sleeping Foe, and any Foe marked in `skip_turn | toxic_triggered_mask`. A freshly spawned `New Shrimp` sits in `skip_mask` on its spawn turn, and a `tc = 4 → 0` poisoned Foe sits in `toxic_triggered_mask` — so neither counts toward `Escape Cloak`’s 2-Foe threshold (or Amulet’s 1-Foe threshold at 1 Health)!',
    ],
    pseudocode: `// Checked AFTER Foe Pass 0 and Pre-Pass-0 Toxic tick:
skip_for_cloak = skip_turn | toxic_triggered_mask
for actor in open_adjacent_to(Wizard):
  if actor.entering or !actor.is_foe() or actor.asleep or (actor in skip_for_cloak):
    continue        // freshly spawned NewShrimp & tc==4 Toxic Foes are IGNORED!
  adj_foes += 1
trigger = (adj_foes >= 2) or (has_amulet_56 and Wizard.hp == 1 and adj_foes >= 1)`,
    takeaway:
      'Never count a freshly spawned `New Shrimp`, a sleeping Foe, or a Foe hitting its 5th Toxic turn toward triggering `Escape Cloak` — and always step out of `Wand with Discard Artifact` sightlines when relying on `Escape Cloak` to save your life!',
    traceIds: ['stk_07', 'stk_02', 'live_g1_Turn9', 'live_TOX_1b'],
  },
  {
    id: 'weird-03',
    slug: 'explosion-clears-thorns-and-reveals-empty',
    category: 'Beams & Effects',
    title: '`Explosion` Sweeps Clean Every `Thorns` Tile in Its 3×3 Blast — Revealing Even With Zero Animals Hit',
    hook: 'Fire an unidentified Wand into an empty corner beside a single patch of `Thorns` and `Explosion` blasts all nearby Thorns away and flips face-up!',
    setup: [
      'Imagine this board: you laid floor `Thorns` (Effect 33) across the middle of the room on an earlier turn. Now you stand 3 tiles away and fire an unidentified Wand down an empty lane whose end tile sits diagonally next to one patch of `Thorns` — with ZERO Animals anywhere in the 3×3 square.',
      'You expect a quiet dud shot that keeps `Explosion` hidden.',
    ],
    expected:
      'Since `Explosion` (Effect 3) has no Animals (and no Wizard) within its 3×3 blast radius, nothing should happen and the slot should stay unrevealed.',
    actual:
      'BOOM! `Explosion` detonates on the end tile, sweeps away EVERY floor `Thorns` tile in the entire 3×3 Chebyshev-1 square around the end tile, AND flips `Explosion` revealed on your Wand even though zero Actors took damage!',
    whyItHappens: [
      'Inside `apply_explosion` (`step.rs`), the 3×3 loop visits every in-bounds tile within `|dx| <= 1, |dy| <= 1` in exact reverse column-major order (`dx = +1, 0, -1`, `dy = +1, 0, -1`).',
      'On every tile in that 3×3 blast, if `tile.has_thorns()`, it immediately clears `thorns_wand = -1` AND sets `hit = true` — which counts as a trigger and reveals `Explosion` even when zero Animals stand nearby! (Note also that `Explosion` runs in Phase 2c BEFORE `Earth Heal`’s deferred mortality check, so a lethal self-Explosion on the South wall can still be saved by `Earth Heal` on the same Wand!)',
    ],
    pseudocode: `// Inside apply_explosion (step.rs, Phase 2c):
for dx in [+1, 0, -1]:
  for dy in [+1, 0, -1]:
    p = (end.x + dx, end.y + dy)
    if tiles[p].has_thorns():
      tiles[p].thorns_wand = -1; hit = true   // clears Thorns & reveals Explosion!
    if non_wizard_at(p):
      hit_animal(p, 1); hit = true`,
    takeaway:
      'Use `Explosion` intentionally to clear annoying floor `Thorns` blocking your Escape route — and during scouting, remember that firing near existing `Thorns` doubles as a safe, zero-damage probe for hidden `Explosion`!',
    traceIds: ['live_g002_t007', 'live_g001_202801_t038', 'adv_eff_edge_explosion_then_earthheal'],
  },
  {
    id: 'weird-04',
    slug: 'wand-teleport-invisible-shadow',
    category: 'Combat & AI',
    title: '`Wand with Teleport`’s Invisible Shadow: Failed `ai_dirs` Beams Still Ban Landing Tiles (While Letting Items Land on the Caster!)',
    hook: 'Before a Foe fires `Wand with Teleport`, every empty hallway it scanned in earlier `ai_dirs` directions quietly stays banned as a landing spot — yet a teleported Chest CAN land directly beneath the caster’s own feet!',
    setup: [
      'Imagine this Streak board: a hostile Frog carrying Streak Upgrade #7 (`Wand with Teleport`) stands in the middle of the room with clear lanes in several directions. You and a floor Chest sit on its East lane.',
      'During Pass 0, the Frog shuffles `ai_dirs` and happens to scan North (empty) and West (empty) before finding you to the East and firing `Wand with Teleport`.',
    ],
    expected:
      'Only tiles on the fired East beam (plus the Frog’s own tile and its orthogonal neighbors) should be excluded as teleport landing spots — and both the Wizard and the Chest should stay off the Frog’s tile.',
    actual:
      'Two wild quirks happen at once: first, EVERY tile traced along the earlier FAILED North and West scan rays stays marked in `scanned_mask`, silently forbidding both you and the Chest from landing on those invisible hallways! Second, for floor Items, `Wand with Teleport` excludes ONLY `scanned_mask | all_items` — NOT `origin` or `caster_adj` — so the Frog can teleport your Chest directly underneath its own feet!',
    whyItHappens: [
      'Inside `select_animal_wand_beam` (`ai.rs`), the engine scans `state.ai_dirs` one direction at a time, OR-ing every traced tile into a single shared `scanned_mask` without clearing it when a direction has no valid target.',
      'When `fire_animal_wand` resolves `WandTeleport`, it walks the fired beam tile-by-tile and teleports each Actor via 1 RNG draw outside `scanned_mask | caster_adj | all_actors`, then teleports each Item via 1 RNG draw outside `scanned_mask | all_items`. Because `origin` and `caster_adj` are omitted from the Item exclusion mask, floor Items can drop right onto or beside the caster while avoiding the invisible shadow of failed scan rays!',
    ],
    pseudocode: `// select_animal_wand_beam accumulates failed scan directions:
for dir in ai_dirs:
  tiles = trace_animal_beam(origin, dir)
  scanned_mask |= mask(tiles)            // NOT cleared on miss!
  if valid(tiles): return (tiles, scanned_mask)

// fire_animal_wand(WandTeleport):
//   Actors exclude: scanned_mask | caster_adj | all_actors   (1 draw)
//   Items  exclude: scanned_mask | all_items                 (1 draw — caster tile allowed!)`,
    takeaway:
      'Count on hostile `Wand with Teleport` never dropping you directly adjacent to the caster (though Pass 2 of Hostile Pass 0 can still snipe your landing spot with a second Foe’s Wand!), and do not be surprised when a teleported Key or Chest appears right under the hostile caster’s tile!',
    traceIds: ['a4a_wand7_teleport_clean', 'live_g1_Turn3', 'live_T1_T6', 'task-7125', 'task-7152'],
  },
  {
    id: 'weird-05',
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
    id: 'weird-06',
    slug: 'mushrooms-heal-plus-treasure-of-one-combo',
    category: 'Artifacts',
    title: 'Mushrooms +54 heals BOTH the Wizard and Scarecrow AND STILL triggers “Treasure of One”',
    hook: 'Standing next to a single Animal with Upgrades 54 + 55 heals you (and an adjacent Scarecrow!) AND drops two Treasures in one click.',
    setup: [
      'Imagine this board: you are wounded at 3/5 Health (or poisoned by Toxic), standing directly adjacent to one lone Shrimp. You also have a wounded friendly Scarecrow standing right next to that Shrimp.',
      'Your active front Artifact is Mushrooms (Artifact 6) with both Upgrade 54 (Heal) and Upgrade 55 (Treasure of One). You click the Shrimp.',
    ],
    expected:
      'Because Mushrooms +54 chains through you and your Scarecrow, the group looks like three actors instead of one — so Treasure of One should fail to trigger.',
    actual:
      'Mushrooms kills the Shrimp, chains onto BOTH you AND the Scarecrow to heal each +1 Health (and cure Wizard Toxic), AND STILL triggers Treasure of One to spawn TWO full Treasures!',
    whyItHappens: [
      'Base Mushrooms (without Upgrade 54) completely excludes both the Wizard and Scarecrow — a Scarecrow cannot even bridge two Foes unless you own Upgrade 54 (`d_art6_core_scarecrow_bridge`).',
      'Once you add Upgrade 54 (Heal), both the Wizard and Scarecrow become valid traversable bridges (they even satisfy Upgrade 49 Expensive Connect’s two-neighbor rule!) and heal +1 Health (`art_12`, `art_13`). Yet NEITHER is added to `hit_len` — only actual `Animal` species increment `hit_len`. So `hit_len` stays at exactly 1, firing Upgrade 55’s v1.10 double-Treasure payout (which also spawns BEFORE damage resolves, `art_15`) right alongside your heals! By contrast, a connected Friendly Animal IS counted in `hit_len`.',
    ],
    pseudocode: `// Inside Artifact::Mushrooms flood-fill:
if tile has Animal: hit_len += 1
else if has_upgrade(54) and tile has Wizard or Scarecrow:
  mark for +1 heal (traversable bridge, NOT added to hit_len!)

if reached_wizard: heal_wizard(1)             // heals +1 HP & cures Toxic
for each reached Scarecrow: scarecrow.hp += 1 // capped at 5 HP
if has_upgrade(55) and hit_len == 1: spawn_n_treasures_near(pos, 2)`,
    takeaway:
      'Stack Upgrades 54 and 55 on Mushrooms whenever offered: standing next to an isolated Animal gives you (and even an adjacent Scarecrow) a free heal/cleanse AND two Treasures simultaneously — while remembering that without +54, Scarecrow cannot bridge Mushrooms at all.',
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
    id: 'weird-08',
    slug: 'instant-stays-hidden-unless-animal-can-act',
    category: 'Beams & Effects',
    title: 'Instant refuses to trigger when only a Scarecrow, a skipped `New Shrimp`, or a walled-off sleeper remains',
    hook: '`Instant` doesn’t just check whether an actor is alive — it checks exact `animal_can_act`, ignoring Scarecrow, skipped spawns, and immobile sleepers!',
    setup: [
      'Imagine this board: you just killed the last mobile Foe in the Zone with an `Instant` (Effect 44) Wand — leaving behind ONLY your friendly `Scarecrow` (or a freshly spawned `New Shrimp` from the same cast, or an Animal completely sealed behind purple Locks with zero open edges, or a sleeping Foe with no adjacent waker).',
      'You expect `Instant` to fire, reveal itself, and freeze the 24-action reinforcement clock.',
    ],
    expected:
      'Because another non-Wizard actor is still standing on the board, `Instant` should reveal and skip the end-of-turn clock tick.',
    actual:
      '`Instant` does NOT trigger and does NOT reveal itself! The turn finishes normally and the Zone’s reinforcement counter still ticks down by 1.',
    whyItHappens: [
      'Rather than checking `actor_len > 1`, `step_cast` runs `animal_can_act(idx)` across every surviving actor after all five Effect slots resolve. An actor can act ONLY if it is a true `Animal` (never a `Scarecrow`!), is NOT in `skip_mask` (so a freshly spawned `New Shrimp` or `GhostOnDeath` spawn does not count!), and actually has an upcoming action:',
      'Specifically, it must either be entering from a doorway, poisoned with `Toxic`, a pre-existing sleeping Foe open-adjacent to the Wizard or Scarecrow (not put to sleep on this cast), OR an awake Animal with at least one Open edge, `Phase Walls`, or an injured `Eat Corpses` blood snack on its tile.',
    ],
    pseudocode: `// End of step_cast — exact animal_can_act check (step.rs):
function animal_can_act(idx):
  if idx in skip_mask or actor is not Animal: return false   // Scarecrow & fresh spawns excluded!
  if entering or poisoned: return true
  if asleep: return is_foe and !just_slept and open_adj_to(Wizard or Scarecrow)
  return has_PhaseWalls or (has_EatCorpses and on_blood and injured) or has_any_open_edge()`,
    takeaway:
      'Never scout for `Instant` in a room containing only a `Scarecrow`, a newly spawned `New Shrimp`, or a completely immobilized sleeper — and if you need `Instant` to freeze the reinforcement Frog clock, fire it while at least one mobile non-`Scarecrow` `Animal` can still act!',
    traceIds: ['eff_o48_44_instant', 'eff_o49_44_instant_frog', 'live_g004_202784_t005'],
  },
  {
    id: 'weird-09',
    slug: 'personal-wand-never-recharges-between-zones',
    category: 'Zones & Carryover',
    title: 'Personal Wand never recharges on Zone Exits — yet upgrading a discarded Personal Wand with *Poupança* pulls it straight to `active[0]`!',
    hook: 'Your sixth Personal Wand shares one Charge pool across all five Zones — until a mid-Game *Poupança* (`68–71`) upgrade resurrects it right at the front of your tray!',
    setup: [
      'Imagine this board: you own Personal Wand (Artifact 8) with 2 base Charges. You spend 1 Charge in Zone 1 and walk into Zone 2 — all five regular Wands recharge, while Personal Wand stays at 1 Charge. Then you spend its last Charge in Zone 2, discarding it from your active tray.',
      'Later in Zone 3, you collect your 5th Gem (or enter a Secret Room) and choose *Poupança* (`68–71`) on Personal Wand.',
    ],
    expected:
      'Players expect Personal Wand to recharge on Zone Exits like a regular Wand — and once discarded at 0 Charges, expect upgrading it to wait until the next Game (just like every other discarded Artifact).',
    actual:
      'Both expectations flip! Personal Wand NEVER recharges on Zone Exits or Secret Door entries — yet taking a *Poupança* upgrade (`68–71`) on an already-discarded Personal Wand immediately grants `+1` Charge AND prepends Personal Wand straight back into `active[0]` with zero RNG draws! (Meanwhile, *Identificar* `64–67` reveals 1 random slot immediately ONLY if Personal Wand is currently at `active[0]`.)',
    whyItHappens: [
      'Both `exit_zone` (`step.rs`) and `enter_secret_door` (`artifact.rs`) explicitly loop over `&mut state.wands[..5]`, never touching `state.wands[5]`. Personal Wand is a Game-wide Charge reserve (`2 + count(68..=71)`, up to 6 Charges).',
      'Inside `apply_personal_wand_upgrade`, however, taking *Poupança* (`68..=71`) increments `wands[5].charges += 1` and checks whether Personal Wand is currently missing from `active` — if so, it shifts the active tray right and inserts Personal Wand directly at `active[0]`! No other Artifact in Cinco Paus recharges itself when upgraded while discarded.',
    ],
    pseudocode: `// On Zone Exit / Secret Door:
for w in &mut wands[..5]: recharge_wand(w)   // wands[5] NEVER touched!

// On choosing PersonalWand Poupança (68..=71) from a modal:
wands[5].charges += 1
if PersonalWand not in active:
  prepend PersonalWand to active[0]          // 0 RNG draws!`,
    takeaway:
      'Budget Personal Wand Charges across the entire five-Zone Game — and if you empty it early while holding 4 Gems (or right before a Secret Door), picking *Poupança* (`68–71`) doubles as an instant mid-Game Trash Rod that snaps it right back to `active[0]`!',
    traceIds: ['d_art8_zone_exit_chg1', 'd_art8_zone_exit_chg0', 'd_art8_upg68_71_trashrod_restore', 'live_E1_E4_personal_wand_upgrade'],
  },
  {
    id: 'weird-10',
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
    id: 'weird-11',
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
    id: 'weird-12',
    slug: 'ghost-vs-ghost-and-acted-mask-flee-law',
    category: 'Combat & AI',
    title: 'Ghost-on-Ghost melee — AND any Friendly non-Ghost hitting a Ghost that already moved this turn — kills outright without fleeing!',
    hook: 'Under the Unified `acted_mask` Ghost Flee Law, a Ghost that moved, woke up, cast a Pass-0 Wand, or fled earlier on the same turn CANNOT flee again!',
    setup: [
      'Imagine two Secret Room setups: (A) you charm a Friendly Ghost with Mask (Effect 6) and it walks up to an awake hostile Ghost in wide-open space; or (B) a hostile Ghost walks adjacent to your Friendly Frog during the Foe phase, and then your Friendly Frog swings back during the Friend phase.',
      'In both cases, the hostile Ghost has three wide-open escape tiles behind it.',
    ],
    expected:
      'Just like when the Wizard bumps an awake Ghost in open space, the hostile Ghost should flee onto an empty neighbor.',
    actual:
      'In BOTH cases, the hostile Ghost dies immediately on the spot — zero fleeing, straight to bloodstain! Ghost-on-Ghost melee always skips fleeing, AND because the hostile Ghost already acted during the Foe phase (`acted_mask` set), your Friendly Frog executes it cleanly in open space too!',
    whyItHappens: [
      'Inside `try_single_actor` (`ai.rs`), two clean rules govern Ghost fleeing. First, Ghost-on-Ghost melee always kills directly (skipping `try_ghost_flee`).',
      'Second, against any non-Ghost attacker, a Ghost flees if and only if `!asleep && !acted_this_turn`. Every completed action — moving, attacking, waking up, casting a Pass-0 Wand, Toxic-skipping, or fleeing — sets `acted_mask`! (Only a Foe Ghost that yielded to an awake non-Ghost Friend leaves `acted_mask` unset.) Since Foes act before Friends, a Foe Ghost that moved or woke during the Foe phase has `acted_mask` already set when your Friendly Frog strikes in the Friend phase — so it cannot flee and dies outright!',
    ],
    pseudocode: `// Unified Ghost Flee Law (ai.rs):
if target is awake Ghost:
  if attacker is Ghost or (target in acted_mask):
    kill target Ghost directly!               // Ghost-vs-Ghost OR already acted/woke/fled!
  else if try_ghost_flee(target):
    acted_mask |= target; fled_mask |= target; step_attacker_in()
  else:
    kill cornered Ghost`,
    takeaway:
      'Mask (Effect 6) and Frog Statue (Artifact 4) are absolute Ghost-slaying machines in Zone 3 and the Secret Room: a Friendly Ghost kills rival Ghosts on contact, and even a Friendly Frog executes any hostile Ghost that steps up to it on the Foe phase!',
    traceIds: ['c14a_hostile_ghost_vs_friendly_ghost', 'c14e_friendly_ghost_vs_sleeping_hostile_ghost', 'live_T33', 'live_S8'],
  },
  {
    id: 'weird-13',
    slug: 'reflection-double-fire-l-corner',
    category: 'Beams & Effects',
    title: 'A bent Reflection Beam hits an inside corner TWICE with Fire or Debris — and Fire can even scorch another arm of the same Beam!',
    hook: 'One Reflection L-turn turns a 1-damage Fire or Debris Wand into a surprise 2-damage Lizard killer!',
    setup: [
      'Imagine this board: you fire a Wand with Reflection (Effect 42) and Fire (Effect 1) East along Row 0. At the top-right corner (4, 0), the Beam hits the outer wall and turns 90° South down Column 4.',
      'A 2-Health Lizard sits on the inside corner tile (3, 1), tucked right inside the bend — perpendicular-adjacent to BOTH the Eastward tile (3, 0) AND the Southward tile (4, 1).',
    ],
    expected:
      'Fire deals 1 damage to Animals adjacent to the Beam, so the Lizard should take 1 damage and survive with 1 Health left.',
    actual:
      'The Lizard takes 2 damage and dies on the spot! (The exact same double-hit happens with Debris across two inner walls — and if an Animal instead stood directly on the Southward leg at (4, 1), the empty corner tile (4, 0) traveling East would even hit it perpendicularly across the Beam’s own second arm!)',
    whyItHappens: [
      'Inside `apply_fire_or_debris_tile`, Fire checks strictly the two perpendicular open edges (`step_dir.perp()`) from every beam tile empty of living Animals and fresh `killed_mask` corpses, without maintaining an "already hit" set and without excluding other legs of the Beam.',
      'Because tile (3, 1) lies perpendicular-South of Eastward tile (3, 0) AND perpendicular-West of Southward tile (4, 1), the loop hits the Lizard once from each empty leg — dealing 2 total damage in a single cast!',
    ],
    pseudocode: `for (pos, step_dir) in zip(beam.tiles, beam.dirs):
  // (3,0) moving East  -> perp South hits (3,1) for 1 dmg
  // (4,1) moving South -> perp West  hits (3,1) for 1 more dmg!`,
    takeaway:
      'Whenever you hold Reflection + Fire (or Reflection + Debris), look for inside L-corner tiles: luring a 2-Health Lizard or damaged Frog into the bend doubles your Wand’s damage for free!',
    traceIds: ['c13a_reflection_fire_corner', 'c13b_reflection_debris_corner', 'live_g001_202781_t036'],
  },
  {
    id: 'weird-14',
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
    id: 'weird-15',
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
      'Floor Thorns store `thorns_wand` (`0..=5`) and poisoned Animals store `poison_wand` (`0..=5`). When either hazard finishes an Animal off, `damage_animal_from_wand_source` checks if that originating Wand owns Golden.',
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
      'Game 2 Zone 1 opens directly opposite your Zone 5 Exit (West border, row 2), and waiting right there on the floor of Zone 1 are your Time-Warped Chest AND your living Scarecrow! (And any hostile Trait #19 Animal you left alive in Zone 5 follows you into Game 2 Zone 1 too — while winning Game 50 resets `streak`, `streak_score`, `gems`, and `keys` back to 0 to close out the 50-Game campaign!)',
    whyItHappens: [
      'In `.monkeystate`, `warped_actors` (Section 2) and `warped_items` (Section 3) live OUTSIDE the single-Game block — specifically so they persist across Zone 5 Victory!',
      'When `start_next_streak_game` creates Game `k+1`, it materializes every warped Actor and warped Item into Zone 1 using `nearest_free_tile` around their saved coordinates, while setting Zone 1’s Entrance opposite Zone 5’s Exit.',
    ],
    pseudocode: `// On Zone 5 Exit -> Victory:
save exit(side, pos), warped_actors, warped_items across Game boundary
if streak + 1 >= 50: reset streak, streak_score, gems, keys = 0
// On Game k+1 Zone 1 start:
entrance = Door(prev_exit.side.opposite(), prev_exit.pos)
materialize(warped_actors) and materialize(warped_items) via nearest_free_tile`,
    takeaway:
      'Use Zone 5 Time Warp to smuggle spare Chests, Gems, or charmed allies straight into Game k+1 Zone 1 (where fresh Duplicate Wands and Long Hand Riches await) — and NEVER leave a hostile Trait #19 Foe alive when walking out of Zone 5!',
    traceIds: ['c4_zone5_exit_victory', 'animal_trait19_follow_next_zone', 'd_art5_upg44_timewarp_zone', 'live_streak50_artifacts_g1'],
  },
  {
    id: 'weird-17',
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
    id: 'weird-20',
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
    id: 'weird-21',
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
    id: 'weird-22',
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
    id: 'weird-23',
    slug: 'sleeping-wizard-watches-rooster-walk-up',
    category: 'Combat & AI',
    title: 'A sleeping Wizard stays sound asleep while a Rooster walks right up beside them',
    hook: 'Unlike sleeping Animals, you never wake up from proximity — only from actually getting hit.',
    setup: [
      'Imagine this board: a Foe carrying Streak Upgrade #4 (Wand with Sleep) shoots you across an open Zone, putting the Wizard to sleep. Two tiles away stands a 4-Health Rooster.',
      'Your turn ends, triggering the Wizard’s automatic Sleep loop.',
    ],
    expected:
      'On Auto-Turn 1, the Rooster steps adjacent to you and wakes you up immediately (just as walking adjacent to a sleeping Animal wakes it up), letting you act before taking damage.',
    actual:
      'On Auto-Turn 1, the Rooster steps right next to you and you stay fast asleep. On Auto-Turn 2, the Rooster punches you for 1 damage — and ONLY THEN do you wake up!',
    whyItHappens: [
      'Sleeping Animals (both Foes and Friends) have a symmetric proximity wake check in `try_single_actor` (Step 2). The Wizard’s Sleep loop (`resolve_wizard_sleep` in `step.rs`) has NO proximity check at all.',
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
    id: 'weird-24',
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
      'Teleport Other is 100% guaranteed NEVER to land any teleported Animal (or Item) on the Beam OR on any tile orthogonally adjacent to the Wizard (unless every single tile outside that safety buffer is completely full)!',
    whyItHappens: [
      'Before building the candidate landing pool in `teleport_other_pool` (`step.rs`), the engine applies three strict fallback tiers: Tier 1 excludes the entire Beam, the Wizard’s tile, all four orthogonal Wizard neighbors, AND occupied tiles. Only if Tier 1 is empty does it drop the Beam exclusion, and only if even Tier 2 is empty does it allow orthogonal neighbors.',
      'In normal play, Tier 1 always has open tiles — meaning Teleport Other always pushes targets at least two steps away from immediate melee contact! (And it processes floor Items BEFORE Animals in beam order, re-appending each moved Item and Animal to the end of its list.)',
    ],
    pseudocode: `// Tiered exclusion fallback (step.rs::teleport_other_pool):
// Tier 1: exclude beam | Wizard_pos | orthogonal_neighbors(Wizard_pos) | occupied
// Tier 2 (if Tier 1 empty): exclude Wizard_pos | orthogonal_neighbors(Wizard_pos) | occupied
// Tier 3 (if Tier 2 empty): exclude Wizard_pos | occupied
shuffle(pool); target.pos = pool[0]`,
    takeaway:
      'Trust Teleport Other completely as a 1-Health panic button — it will never betray you by dropping a teleported Foe onto an adjacent melee square, pulls locked Treasures cleanly out of purple Locks, AND pairs cleanly with Teleport in a later slot!',
    traceIds: ['eff_o47_21_tp_other', 'adv_eff_tpother_board_full', 'adv_eff_tpother_then_tp'],
  },
];

export function getMyth(slug: string): MythEntry | undefined {
  return MYTHS.find((m) => m.slug === slug);
}

export function getWeirdSituation(slug: string): WeirdSituationEntry | undefined {
  return WEIRD_SITUATIONS.find((w) => w.slug === slug);
}
