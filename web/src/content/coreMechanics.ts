import type { DocChapter } from '../types/content';

export const MECHANICS_CHAPTERS: DocChapter[] = [
  // =========================================================================
  // TRUNK CHAPTER 1: Turn Resolution & Action Space
  // =========================================================================
  {
    slug: 'turn-pipeline',
    group: 'mechanics',
    order: 1,
    title: 'Turn Resolution & Action Space',
    subtitle: 'Exact 24-action single-Game space, Milestone-2 inputs, turn ordering, and persistent flags',
    summary:
      'Trace every single step from player input through Move, Cast, and Artifact execution to the Animal phase, reinforcement Frog clock, and persistent cross-turn state.',
    sections: [
      {
        id: 'action-space',
        heading: 'Exact Action Space & Legality Rules',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every player decision in a single-`Game` run belongs to an exact **24-action discrete space**, expanded in Milestone 2 (`Streak` / `Artifact` play) by targeted `Artifact` activations, `PersonalWand` casts, and modal choices. Cardinal directions follow the `.monkeystate` encoding `0 = West, 1 = North, 2 = East, 3 = South`.',
          },
          {
            type: 'table',
            caption: 'Complete Legal Action Space in Cinco Paus v1.10',
            headers: ['Action Variant', 'Space', 'Exact Legality Precondition'],
            rows: [
              [
                '`Move(Dir)`',
                '`0..=3` (4)',
                '`wizard.rooted_wand < 0` AND either stepping through `Exit`, stepping through `SecretDoor` (requires `keys >= 5`), or crossing `WallKind::Open` into an in-bounds tile. `WallKind::Lock` is always impassable to `Move`.',
              ],
              [
                '`Cast { wand, dir }`',
                '`4..=23` (20)',
                '`wand ∈ 0..5`, `wands[wand].charges > 0`, AND the edge immediately in front of `Wizard` in `dir` is `WallKind::Open` leading in-bounds — **even when the `Wand` carries `Penetration (40)`**.',
              ],
              [
                '`UseArtifactTile(Pos)`',
                '25 tiles',
                'Front card `active[0]` is `Haruspex`, `LongHand`, `PermutationSphere`, `FrogStatue`, `Scarecrow`, or `Mushrooms`, and `Pos` satisfies that `Artifact`’s target filter (including upgrade gates).',
              ],
              [
                '`UseArtifactWand(w)`',
                '`0..=4`',
                'Front card `active[0]` is `RechargeLantern (2)` and `wands[w]` is `0`-charge, a `Savings (34)` `Wand` below `6` `Charge`s, or (with Upgrade `18`) a charged unrevealed `Wand` while `gems >= 1`.',
              ],
              [
                '`UseArtifactSlot(slot)`',
                '`0..=4`',
                'Front card `active[0]` is `TrashRod (9)` targeting a previously discarded owned slot, OR an `Artifact` with `Trocar` (`15, 25, 58`) swapping with another active slot `active[1..]`.',
              ],
              [
                '`CastPersonalWand(Dir)`',
                '`0..=3`',
                'Front card `active[0]` is `PersonalWand (8)`, `wands[5].charges > 0`, and the first edge in `Dir` is `WallKind::Open` in-bounds.',
              ],
              [
                '`ChooseModal(c)`',
                '`0..=2`',
                'A progression or Secret Room modal is open (`modal[0] >= 0`): `0..=1` for `Artifact` / Upgrade modals, `0..=2` for `[25, -1, -1, 0]` (*Escolha tesouro*).',
              ],
            ],
          },
        ],
      },
      {
        id: 'move-cast-artifact-pipeline',
        heading: 'Step-by-Step Resolution Pipeline: Move vs. Cast vs. Artifact',
        blocks: [
          {
            type: 'paragraph',
            text: 'All three action families share the same post-action tail (`tick_wizard_toxic`, `run_animal_phase`, `tick_action_counter`, `check_five_gem_offer`, `resolve_wizard_sleep`), with two decisive differences: **(1)** `Move` defers `Book` slot reveals until *after* the `Animal` phase (whereas `Collection (35)`, `Teleport (20)`, and `LongHand` reveal immediately), and **(2)** `Instant (44)` or `Artifact` *Instante* (`23`, `78`) short-circuits before the `Animal` phase and `action_counter` decrement.',
          },
          {
            type: 'code',
            title: 'Exact Turn Pipeline Pseudocode (v1.10, crates/cinco-core/src/{step,artifact}.rs)',
            language: 'text',
            code: `function step_move(dir):
    if stepping through Exit:       exit_zone(); return
    if stepping through SecretDoor: enter_secret_door(); return
    if actor at next:
        if target is awake Ghost:
            if strong_right_arm_wand >= 0:
                Shuffle(ai_dirs); ghost_fled = false            // bypasses flee -> instant kill!
            else:
                ghost_fled = try_ghost_flee(target, wizard.pos) // 1 Shuffle(ai_dirs)
        if ghost_fled:
            next_f32(); wizard.pos = next
            collect_item(defer_book = true); apply_wizard_thorns(); skip(target)
        else:
            next_f32()                                          // melee draw
            dmg = if strong_right_arm_wand >= 0 { strong_right_arm_wand = -1; MAX } else { 1 }
            killed = damage_animal(target, dmg, wake_if_asleep = true)
            if not killed and target.was_asleep: skip(target)   // woken Animal skips counter-attack
    else:
        next_f32(); wizard.pos = next
        collect_item(defer_book = true); apply_wizard_thorns()
    auto_unlock_if_treasure_gone()
    tick_wizard_toxic()
    if Playing:
        run_animal_phase(skip_mask)
        if deferred_book: reveal_random_slot()                  // uniform across unrevealed wands[0..5]
        tick_action_counter()
        check_five_gem_offer()
        resolve_wizard_sleep()

function step_cast(wand_idx, dir):
    wizard.rooted_wand = -1
    wands[wand_idx].charges -= 1
    beam = beam_trace(wizard.pos, dir, mods(wand_idx), animal_mask)
    reveal_fired_beam_modifiers(wand_idx, beam)                 // 40..=43 iff actually fired
    snap = snapshot(initial_beam_had_animals, initial_end_occupied, slot_ids[0..5])
    for s in 0..5:
        exec_slot(wand_idx, s, snap, beam)                      // updates prev_triggered / prev_affected
        auto_unlock_if_treasure_gone()
    if golden_dropped_treasure: reveal(wand_idx, Golden(39))
    if wand_has(wand_idx, Protect(45)): protect_wand = wand_idx // persists across Instant!
    tick_wizard_toxic()
    if wand_has(wand_idx, Instant(44)) and living_animals >= 1:
        reveal(wand_idx, Instant(44))
        check_five_gem_offer(); return                          // skips Animal phase & action_counter!
    run_animal_phase(skip_mask)
    tick_action_counter()
    check_five_gem_offer()
    resolve_wizard_sleep()

function finish_artifact_turn(skip_mask, is_instant):
    // Note: Artifact actions run auto_unlock_if_treasure_gone() and tick_wizard_toxic() inside handler
    if is_instant:                                              // RechargeLantern +23, TrashRod +78
        check_five_gem_offer(); return
    run_animal_phase(skip_mask)
    tick_action_counter()
    check_five_gem_offer()
    resolve_wizard_sleep()`,
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'Auto-Unlock Law (auto_unlock_if_treasure_gone)',
            body: 'The engine does **not** require picking up the `Key` to dissolve purple `Lock`s. After every `Move`, every individual `Wand` slot `0..5`, and every `Artifact` action, `auto_unlock_if_treasure_gone()` dissolves **all `Lock`s in the `Zone`** whenever either **(a)** the locked `Treasure` item is no longer on its tile (collected via `Collection (35)` / `LongHand`, warped via `TimeWarp (27)`, teleported via `TeleportOther (21)`, or destroyed by `WandCollection (8)`), **or (b)** the locked `Treasure` becomes reachable from the `Wizard` over `WallKind::Open` edges without crossing any `Lock` (for example, after `Demolition (31)` breaks a wall into the vault or `PermutationSphere (3)` swaps you inside).',
          },
        ],
      },
      {
        id: 'reinforcement-clock',
        heading: 'The Reinforcement Frog Clock (24 → 20 → 15 → 10 → 5)',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every `Zone` enforces an accelerating anti-stall clock tracked by `action_counter` and `reinforcements_spawned` (`header_15_19[0]`). Entering any main `Zone` initializes `action_counter = 24` and `reinforcements_spawned = 0`. Entering the `SecretZone` initializes `action_counter = 25` and decrements `25 → 24` when the entry modal closes, yielding the exact same 24-action first deadline.',
          },
          {
            type: 'math',
            label: 'Reinforcement Schedule',
            latex: '\\text{When } \\text{action\\_counter}: 1 \\to 0,\\quad c \\leftarrow c + 1,\\quad \\text{action\\_counter} \\leftarrow \\max(5,\\; 25 - 5c)',
            caption: 'Successive inter-arrival deadlines: 24, 20, 15, 10, 5, 5, 5, … non-Instant player turns.',
          },
          {
            type: 'paragraph',
            text: 'Each trigger spawns a hostile 3-`Health` **`Frog`** in the entering state (`entering = true`, `0` RNG draws) at `entrance.tile()`. On its first `Animal` turn, it steps onto that tile (triggering floor `Thorns` if present) and ends its turn. If a previous entering reinforcement `Frog` is **still queued on `entrance.tile()`** when the next trigger fires, the engine reroutes the new `Frog` to **`exit.tile()`** instead (`d_art5_ai_reinforce_blocked_2`).',
          },
        ],
      },
      {
        id: 'persistent-state-flags',
        heading: 'Persistent Flags: Instant, Protect & Strong Right Arm',
        blocks: [
          {
            type: 'list',
            items: [
              '**`Instant (44)` Conditional Trigger:** Only triggers and reveals when **at least one living `Animal`** remains on the board after all 5 `Wand` slots resolve (`eff_o48_44_instant`). If your cast kills the last `Animal` in the `Zone`, `Instant` stays hidden and `action_counter` still ticks.',
              '**`Protect (45)` + `Instant (44)` Persistence:** `protect_wand` (`header_15_19[2]`) is armed during `step_cast` and clears only at the end of the next executed `Animal` phase. Therefore, pairing `Protect` and `Instant` on the same `Wand` does **not** waste `Protect` — the reflection shield carries straight across the skipped turn and reflects melee hits on the *following* `Animal` phase (`c11_protect_plus_instant`), revealing `Protect` only when at least one hit is reflected.',
              '**`StrongRightArm (17)` & Unified `Artifact` Sentinel (`6..=10`):** Armed by `Effect 17` (`0..=5`) or any of the 6 `Artifact` *Braço Forte* upgrades (`14, 21, 30, 32, 63, 76`, writing `6 + owned_slot` to `header_15_19[1]`). It **bypasses awake `Ghost` fleeing** for a 1-action instant melee kill (`c5a_sra_melee_noncorner_ghost`), **persists across `Zone` exits** within a `Game` (`c5b_sra_zone_exit_persist`), and clears only upon delivering a melee strike or transitioning across Zone 5 Victory into a new `Game`.',
            ],
          },
        ],
      },
    ],
  },

  // =========================================================================
  // TRUNK CHAPTER 2: Wand Sampling, Constraints & Bayesian Deduction
  // =========================================================================
  {
    slug: 'wand-sampling',
    group: 'mechanics',
    order: 2,
    title: 'Wand Sampling, Constraints & Bayesian Deduction',
    subtitle: 'Exact sample_slot logic, HARDBAN/SOFTBAN topology, the K6 clique, and the Golden Terminal-Slot Law',
    summary:
      'Learn the exact constraint graphs and sampling algorithm that generate all 6 Wands — and how revealing a single slot collapses posterior probability across the entire hand.',
    sections: [
      {
        id: 'sample-slot-algorithm',
        heading: 'The Exact sample_slot Algorithm & Constraint Graphs',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every `Wand`’s 5 vertical `Effect` slots `slots[0..=4]` are governed by two directed compatibility graphs over the 50 effects $V = \\{0, \\dots, 49\\}$ (`crates/cinco-core/src/effect.rs`, verified `1,256 / 1,256` bit-for-bit in `wand_sampling.jsonl`):',
          },
          {
            type: 'list',
            items: [
              '**`HARDBAN(earlier, later)`:** Exactly **207 directed edges** = **21 symmetric mutual-exclusion pairs** (`42` edges) + **165 strictly asymmetric ordering bans** (`HardBan(u, v) = true` while `HardBan(v, u) = false`).',
              '**`SOFTBAN(earlier, later)`:** Exactly **44 directed edges** = **11 symmetric pairs** (`22` edges, e.g., `Mask (6) <-> Sleep (22)`) + **22 strictly asymmetric edges**. Every matching `SOFTBAN` edge **always consumes 1 `next_f32()` draw without short-circuiting** (even for the two `HARDBAN`-shadowed edges `21 → 23` and `27 → 23`) and rejects the candidate unless `next_f32() < 1.0 / 3.0`.',
              '**Slot-level hard rules:** `Drain (25)` requires `has_upgraded_animals == true` (`Streak` Game `5+`); `Additional (29)` is forbidden in `slot 0`; and `Golden (39)` is forbidden in `slot 4`.',
            ],
          },
          {
            type: 'code',
            title: 'Exact v1.10 Slot Replacement Routine (Forget 47, Haruspex +2, TrashRod +73, WandForget)',
            language: 'text',
            code: `function sample_slot(rng, slots[0..5], y, has_upgraded) -> Effect:
    // v1.10 loops i = y+1..5 overwriting allow_golden = (slots[i] in GOLDEN_UNLOCK),
    // so the final iteration i = 4 unconditionally dictates eligibility!
    allow_golden = (y < 4) and (slots[4] in GOLDEN_UNLOCK)
    pool = []
    for c in 0..50:
        ok = true
        if c == Drain(25) and not has_upgraded: ok = false
        if c == Additional(29) and y == 0:      ok = false
        if c == Golden(39) and not allow_golden: ok = false
        for i in 0..5:
            if c == slots[i]: ok = false
            if i == y: continue
            (earlier, later) = (slots[i], c) if i < y else (c, slots[i])
            if HARDBAN(earlier, later): ok = false
            if SOFTBAN(earlier, later) and rng.next_f32() >= 1.0 / 3.0:
                ok = false                      // NEVER short-circuits!
        if ok: pool.push(c)
    return pool[rng.next_index(pool.len)]`,
          },
          {
            type: 'paragraph',
            text: 'During fresh `Game` creation (`step.rs::generate_wand`), slots are sampled sequentially top-to-bottom (`y = 0 → 4`). Because `slots[4]` does not exist yet while sampling `y = 0..3`, `Golden (39)` is simply allowed for `y < 4` and excluded at `y == 4`; additionally, candidates for `wands[0..5]` are rejected if `cross_counts[c] >= max_cross_wand_copies(c)`.',
          },
        ],
      },
      {
        id: 'k6-clique-and-positional-skew',
        heading: 'The K6 Treasure-Economy Clique & Top-vs-Bottom Positional Skew',
        blocks: [
          {
            type: 'math',
            label: 'Complete K6 Exclusion Clique',
            latex: '\\mathcal{C}_6 = \\{18\\text{ Energy},\\; 24\\text{ Duplicate},\\; 36\\text{ LostTreasure},\\; 37\\text{ HiddenTreasure},\\; 38\\text{ ThePillar},\\; 39\\text{ Golden}\\}',
            caption: 'All 30 ordered pairs inside C_6 belong to HARDBAN: at most ONE treasure-economy effect can exist on any single Wand.',
          },
          {
            type: 'paragraph',
            text: 'Because `HARDBAN` is heavily asymmetric (`165` directional edges), conditional killers accumulate large incoming ban degrees $d_H^-$ (`Drain`: `16`, `TheMirror`: `15`, `ShrimpCocktail`: `11`, `OddAndEven`: `9`, `LizardDeath`/`FrogDeath`/`ExactTarget`/`Blood`: `8`), making them sharply **top-heavy**. Conversely, zero-in-degree utility and beam-modifier effects benefit from pool shrinkage $|\\mathcal{P}_k|$ as $k$ increases, making them **bottom-heavy**:',
          },
          {
            type: 'table',
            caption: 'Key Positional Skew Extremes Across 500,000 Fresh Active Wands',
            headers: ['Effect', 'Slot 0', 'Slot 4', 'Skew Ratio', 'Per-Wand Rate', 'Deductive Implication'],
            rows: [
              ['`#05` Shrimp Cocktail', '2.17%', '0.65%', '**3.34× top**', '7.00%', 'Top slots skew heavily toward conditional killers.'],
              ['`#28` The Mirror', '2.22%', '0.74%', '**3.00× top**', '6.56%', 'Banned below all 10 conditional killers ($d_H^- = 15$).'],
              ['`#24` Duplicate', '1.87%', '0.91%', '**2.05× top**', '**6.37%** (rarest)', 'Banned below `Collection`, `TimeWarp`, `HiddenTreasure`, and $K_6$.'],
              ['`#19` Left Root', '2.13%', '3.38%', '**1.59× bottom**', '**13.61%** (commonest)', 'Over `2.14×` more common than `Duplicate`.'],
              ['`#43` Short Beam', '1.99%', '3.33%', '**1.67× bottom**', '12.71%', 'Beam modifiers & `Protect`/`StrongRightArm` cluster at `slots[3..4]`.'],
              ['`#29` Additional', '**0.00%**', '2.87%', '$\\infty$ bottom', '10.52%', 'Impossible in `slot 0`; mean slot $\\bar{k} = 2.593$.'],
            ],
          },
        ],
      },
      {
        id: 'golden-terminal-slot-law',
        heading: 'The Golden (39) Terminal-Slot Law',
        blocks: [
          {
            type: 'callout',
            variant: 'theorem',
            title: 'Golden (39) Replacement Eligibility = 31.11% (0.00% Outside slots[4] ∈ GOLDEN_UNLOCK)',
            body: 'In `sample_slot` (`Forget (47)`, `Haruspex +2`, `TrashRod +73`, `WandForget`), `Golden (39)` is legal **if and only if `y < 4` AND `slots[4] ∈ GOLDEN_UNLOCK`**, where `GOLDEN_UNLOCK` is the 19-effect damage/kill set `{0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 26, 28, 29, 33, 48, 49}` — explicitly **excluding `RoosterDeath (9)`** because Roosters already drop a `Treasure`. Because 13 of those 19 effects are top-heavy killers depleted from `slot 4`, only **`31.11%`** of fresh `Wand`s qualify! On the remaining **`68.89%`** of `Wand`s, `Forget`-fishing for `Golden` has **strictly `0.000%` probability** — even if `slots[0..3]` already hold `Attack (0)`!',
            traceIds: ['wand_o38_g2_w1_k00', 'wand_o38_g3_w1_k00', 'wand_o38_g4_w1_k00'],
          },
        ],
      },
      {
        id: 'cross-wand-caps-and-personal-wand',
        heading: 'Cross-Wand Copy Caps, Column Drift & PersonalWand Independence',
        blocks: [
          {
            type: 'list',
            items: [
              '**`max 3` copies across `wands[0..5]`:** `Attack (0)` only.',
              '**`max 1` copy across `wands[0..5]` (10 unique effects):** `{4 Password, 9 RoosterDeath, 24 Duplicate, 25 Drain, 27 TimeWarp, 32 TheExit, 33 Thorns, 46 Identify, 47 Forget, 49 TheEarthquake}`. Revealing any one of these zeroes its probability on all other active `Wand`s and lifts every remaining candidate by `+1.69%` on average.',
              '**`max 2` copies across `wands[0..5]`:** All remaining 39 effects.',
              '**Sequential Column Drift (`Wand 0 → Wand 4`):** Because `wands[0..5]` are sampled left-to-right with one shared counter, cap-`1` effects deplete by **`28.6%` relatively** from **`10.18%` in `Wand 0`** down to **`7.27%` in `Wand 4`**, while `Attack (0)` climbs from **`7.48%`** to **`8.61%`**.',
              '**`PersonalWand (wands[5])` & `Forget (47)` Independence:** `wands[5]` is generated with `cross_counts = None` (`2` base charges, `0` revealed slots until entering `active[0]`), and `sample_slot` ignores other `Wand`s. Revealing `Duplicate` or `TimeWarp` on `wands[0..5]` never blocks a second copy on `PersonalWand` or via `Forget`!',
            ],
          },
          {
            type: 'widget',
            widget: 'wand-deduction',
          },
        ],
      },
    ],
  },

  // =========================================================================
  // TRUNK CHAPTER 3: Beam Geometry, Modifiers & Cast Laws
  // =========================================================================
  {
    slug: 'beam-geometry',
    group: 'mechanics',
    order: 3,
    title: 'Beam Geometry, Modifiers & Cast Laws',
    subtitle: 'Exact modifier precedence, silent non-reveals, L-corner double-hits, and delayed Golden provenance',
    summary:
      'Master the exact propagation rules of Reflection, Penetration, Wrap, and ShortBeam alongside start-of-cast snapshots, local-axis cloning, and literal animais vs. inimigos targeting.',
    sections: [
      {
        id: 'modifier-priority',
        heading: 'Exact Beam Propagation & Modifier Precedence',
        blocks: [
          {
            type: 'paragraph',
            text: 'A `Beam` starts on the first open tile directly in front of the `Wizard` (never containing the `Wizard`’s own tile) and advances tile-by-tile, tracking a 25-bit `visited` mask seeded with `origin`. Whenever the next edge in travel direction `dir` is blocked by an inner `Wall`, `Lock`, or outer border, the engine resolves modifiers in the **strict priority order `Reflection (42) > Penetration (40) > Wrap (41) > Stop`**:',
          },
          {
            type: 'code',
            title: 'Exact Beam Trace Pseudocode (crates/cinco-core/src/beam.rs)',
            language: 'text',
            code: `function next_step(pos, dir, mods):
    if edge(pos, dir) == Open and pos.step(dir) is in_bounds:
        return Step(next = pos.step(dir), dir)

    // Priority 1: Reflection (42) — exact L-corner (exactly ONE perpendicular edge open)
    if mods.reflection:
        let [p0, p1] = perp(dir)
        let o0 = edge(pos, p0) == Open and in_bounds(pos.step(p0))
        let o1 = edge(pos, p1) == Open and in_bounds(pos.step(p1))
        if o0 XOR o1:
            turn = p0 if o0 else p1
            return Step(next = pos.step(turn), dir = turn, refl = true,
                        bounced_outer = dir if outer_border else None)

    // Priority 2: Penetration (40) — pierce any inner Wall or Lock (records pierced_mask bit)
    if mods.penetration and in_bounds(pos.step(dir)):
        return Step(next = pos.step(dir), dir, pen = true)

    // Priority 3: Wrap (41) — wrap across outer border (also sets touched_outer for 16..=19!)
    if mods.wrap and not in_bounds(pos.step(dir)):
        return Step(next = wrap_step(pos, dir), dir, wrap = true, bounced_outer = dir)

    return Stop(outer = dir if outer_border else None)

// In the propagation loop on tile cur:
//   1. Trait 13 (StopBeams) terminates on cur WITHOUT setting used_short.
//   2. ShortBeam (43) terminates on cur & sets used_short = true IFF:
//      cur has an Animal AND next_step would advance onto an UNVISITED tile.
//   3. If next_step targets an already-visited tile (including Wizard origin):
//      record bounced_outer (and used_reflection if refl), keep used_wrap = false, and break!`,
          },
        ],
      },
      {
        id: 'silent-modifier-laws',
        heading: 'Silent Modifier Laws: ShortBeam (43) & Origin-Loop Wrap (41)',
        blocks: [
          {
            type: 'callout',
            variant: 'warning',
            title: 'Two Silent Modifiers That Fool Even Experienced Players',
            body: '**1. v1.10 `ShortBeam (43)` Silence:** `ShortBeam` reveals **only when it actually shortened the beam** — meaning the `Animal` it struck was NOT already on the final tile (and the next tile would not have looped into a visited tile). Hitting an `Animal` backed by a wall (without `Penetration`/`Reflection`) leaves `ShortBeam` **completely hidden** (`beam_o48_short_exact_last`), as does hitting a `StopBeams (13)` `Animal` or firing down an empty corridor (`beam_o45_short_no_animal`).\n\n**2. `Wrap (41)` Onto Visited Origin Silence:** If the `Wizard` stands on an outer border (e.g., West edge) and casts East across a clear row into the East outer border with `Wrap (41)`, the wrapped target is the `Wizard`’s own visited origin tile! The beam terminates cleanly before re-entering the `Wizard`, still fires East-border effects (`StrongRightArm (17)` via `touched_outer`), and leaves **`Wrap (41)` unrevealed** (`full_game_unsynced_run1_01_z1`)! By contrast, a `Reflection (42)` turn aimed back into a visited tile still sets `used_reflection = true`.',
            traceIds: ['beam_o45_short_no_animal', 'beam_o48_short_exact_last', 'full_game_unsynced_run1_01_z1'],
          },
        ],
      },
      {
        id: 'geometric-slot-laws',
        heading: 'Critical Geometric & Snapshot Cast Laws',
        blocks: [
          {
            type: 'list',
            items: [
              '**`O Fogo (1)` Empty-Beam-Tile Law:** `Fire (1)` radiates orthogonally across open edges **only from beam tiles unoccupied by any actor**. If an `Animal` stands on a beam tile, that tile does **not** radiate `Fire` sideways (`c13c_fire_adj_occupied_beam`)!',
              '**`Reflection (42)` L-Corner Double-Hit (`2` dmg!):** Because both `Fire (1)` and `Debris (2)` iterate tile-by-tile along `beam.tiles()`, an inside corner tile adjacent to **two** orthogonal legs of a reflected beam is hit **twice (`2` dmg)** in a single cast (`c13a_reflection_fire_corner`, `c13b_reflection_debris_corner`) — letting a single `Fire` or `Debris` cast one-shot a `Lizard`!',
              '**`Duplicate (24)` Post-Reflection Local Axis:** `Duplicate` clones each `Animal` or `Item` perpendicular (`[+90° CW, -90° CCW]`) to the **local travel direction `beam.dirs[step_idx]`** at that tile — not the initial cast direction (`c13d_reflection_duplicate_axis`).',
              '**`[Attack (0), Teleport (20)]` Start-of-Cast Occupancy Snapshot:** Before `slots[0..5]` execute, `step_cast` snapshots `initial_end_occupied` and `initial_beam_had_animals`. Killing an `Animal` on `beam.end_tile()` in an earlier slot does **not** permit `Teleport (20)` to land there (`c9_attack_then_teleport_end`), and spawning a `Shrimp` cannot retroactively cancel `LostTreasure (36)`.',
              '**`Penetration (40)` + `Demolition (31)` / `ThePillar (38)`:** Regardless of whether `Demolition` sits above or below `Penetration` on the `Wand`, `Demolition` destroys **every inner `Wall`** recorded in `beam.pierced_mask` plus any inner `Wall` at the end tile (`c12a_penetration_demolition_2walls`, `c12c_demolition_before_penetration_2walls`). Similarly, `ThePillar (38)` spawns a `Treasure` behind **every pierced isolated inner `Wall`** as well as a terminal isolated wall (`c12b_penetration_pillar_isolated`).',
            ],
          },
        ],
      },
      {
        id: 'animais-vs-inimigos-and-delayed-golden',
        heading: 'Literal animais vs. inimigos Targeting & Delayed Golden (39) Provenance',
        blocks: [
          {
            type: 'table',
            caption: 'Exact Faction Targeting Split Across All Offensive & Status Wand Effects',
            headers: ['Targeting Scope', 'Portuguese Keyword', 'Exact v1.10 Effect Set'],
            rows: [
              [
                '**Strictly `Foe`-only** (`!friendly`, spares `Friend`s & `Scarecrow`)',
                '`inimigos`',
                '`4 Password`, `28 TheMirror` *(off-beam victim only; beam trigger may be a `Friend`)*, `29 Additional`, `48 ExpensiveKill` *(also skips 1-HP `Foe`s)*.',
              ],
              [
                '**All Non-`Wizard` Actors** (`idx > 0`, hits `Friend`s & `Scarecrow`!)',
                '`animais` / `todos`',
                '`0 Attack`, `1 Fire`, `2 Debris`, `3 Explosion` *(+ `Wizard`)*, `5 ShrimpCocktail`, `7..9` Species Deaths, `10 FinishOff`, `11 Goliath`, `12 OddAndEven`, `13 ExactTarget`, `14 Blood`, `22 Sleep`, `26 Toxic`, `49 TheEarthquake`, plus `Haruspex +6`.',
              ],
            ],
          },
          {
            type: 'callout',
            variant: 'proof',
            title: 'Delayed Golden (39) Provenance via tiles[x][y].0 and actor.extra[1]',
            body: 'The `.monkeystate` format stores the originating `Wand` index (`0..=5`) directly inside **`tiles[x][y].0`** (`thorns_wand`) when `Thorns (33)` is placed, and inside **`actor.extra[1]`** (`poison_wand`) when `Toxic (26)` is applied. Turns later — even after you have moved elsewhere — if an `Animal` dies by stepping on those `Thorns` or ticking `4 → 0` on that `Toxic`, the engine looks up `wands[src]`: if it carries `Golden (39)`, it spawns an extra `Treasure` (subject to the 10-cap and free tile) and **reveals `Golden (39)` on `wands[src]`**! (`Artifact`-sourced `Toxic` from `PermutationSphere +26` or `Mushrooms +50` writes `6 + owned_slot`, outside `0..=5`, so it never triggers `Wand` `Golden`.)',
            traceIds: ['c10a_golden_thorns_delayed_kill', 'c10b_golden_toxic_delayed_kill'],
          },
        ],
      },
    ],
  },

  // =========================================================================
  // TRUNK CHAPTER 4: Animal AI, Combat & Bipartite Parity
  // =========================================================================
  {
    slug: 'animal-ai',
    group: 'mechanics',
    order: 4,
    title: 'Animal AI, Combat & Bipartite Parity',
    subtitle: '2-Pass AI, persistent ai_dirs pathfinding, Ghost/Scarecrow rules, and the Parity Conservation Theorem',
    summary:
      'Decode exact Animal turn order, multi-wave ally-avoidance BFS, Ghost flee overrides, Scarecrow priorities, and how counting (x + y) mod 2 saves 1 full HP in 100% of even-parity duels.',
    sections: [
      {
        id: 'two-pass-ai',
        heading: 'The 2-Pass Actor Phase & Persistent ai_dirs Pathfinder',
        blocks: [
          {
            type: 'paragraph',
            text: 'All 5 `Animal` species share a single unified pathfinder driven by one persistent 4-element direction array **`ai_dirs: [Dir; 4]`** (initialized `[W, N, E, S]` on launch and shuffled in-place at every decision point and BFS node pop). At the start of the `Animal` phase, the engine shuffles `order = [0..actor_len]` (including the `Wizard` at index `0`), resolves passive `EscapeCloak` if triggered (`0` `ai_dirs` shuffles), runs **Pass 0** for `Streak` `Animal` `Wand`s, and then runs **Pass 1** split by faction (`Foe`s first, `Friend`s & `Scarecrow` second) with a `Trapped` retry sub-pass:',
          },
          {
            type: 'code',
            title: 'Exact 2-Pass Animal AI Pseudocode (crates/cinco-core/src/ai.rs)',
            language: 'text',
            code: `function step_animals_with_cloak(protect, cloak, cloak_golden, skip_mask):
    order = [0..actor_len]; Shuffle(order)                 // includes Wizard at index 0
    if cloak:
        for id in order where adjacent awake Foe:          // 0 ai_dirs shuffles
            damage_animal(id, 1, golden = cloak_golden); skip(id)

    // Pass 0: Streak Animal Wands (awake, undrained Foes with Wand upgrade 0..=9)
    if active_animal_upgrade_count() > 0:
        for id in order where awake, undrained, Foe, has Wand:
            if open_or_phase_adjacent_to_any_hostile_target(id):
                continue                                   // adjacent melee BEATS Pass 0 Wand (0 draws!)
            Shuffle(ai_dirs)
            if select_animal_wand_beam(id, wand_kind, pierce) -> beam:
                fire_animal_wand(id, beam); skip(id)

    // Pass 1: Foes (friendly = false) first, then Friends & Scarecrow (friendly = true)
    for friendly_phase in [false, true]:
        retry = []
        for id in order matching friendly_phase (not skipped):
            if try_single_actor(id) == Trapped and unacted_same_faction_allies_remain:
                retry.push(id)
        for id in retry (not skipped):
            try_single_actor(id)

function try_single_actor(id):
    0. Entering reinforcement Frog: step onto pos (entrance.tile, or exit.tile if entrance queued),
       apply Thorns, return Done (0 draws).
    1. Toxic (BEFORE sleep!): counter 0->1->2->3->4->0; on 4->0 deal 1 dmg (delayed Golden!) & return Done.
    2. Asleep: if Foe and open-adjacent to Wizard OR Scarecrow -> wake up (0 draws); return Done.
       (Friends never wake from proximity; Foes never wake from friendly Animals.)
    2a. Scarecrow: if upgraded (40..=43), 1 Shuffle(ai_dirs) and attack ALL adjacent matching Foes
        independently (1 fake-Wizard draw per hit); return Done.
    2b. EatCorpses (12): BEFORE melee & BEFORE Shuffle(ai_dirs)! If on blood and hp < max_hp:
        clear blood, hp += 1, return Done (0 draws; skips melee even if adjacent to Wizard!).
    3. Adjacent melee (1 Shuffle(ai_dirs); Foes STRICTLY prioritize Scarecrow over Wizard):
        - vs Wizard: Protect reflects 1 dmg; else strike (2 dmg on FirstStrikeDouble 1st hit),
          + Ghost shuffle, + TeleportAfterAttack if survives.
        - vs awake Ghost: Ghost kills Ghost (2 shuffles); non-Ghost pushes Ghost & steps in.
        - vs Scarecrow / other / sleeping Ghost: 1 dmg (+ attacker Ghost shuffle).
    3b. Streak Wand re-check (1 Shuffle(ai_dirs)) in case an earlier mover entered LOS.
    4. BFS #1 avoiding ally tiles (deferring encountered ally tiles; 1 Shuffle(ai_dirs) per popped node).
       If goal reached: step toward goal (Shy (18) runs BFS normally, then refuses adjacency to Wizard).
    5. If BFS #1 failed: check open unblocked neighbor (1 Shuffle(ai_dirs)); if none -> return Trapped.
    6. If deferred ally tiles exist: resume BFS #2 through deferred; take free first step else first open.
    7. Truly walled/locked off: 1 Shuffle(ai_dirs) and take first open unblocked neighbor.`,
          },
        ],
      },
      {
        id: 'ghost-and-scarecrow-combat',
        heading: 'Ghost Flee Overrides, Scarecrow Priority & Blocked Reinforcements',
        blocks: [
          {
            type: 'list',
            items: [
              '**Normal `Ghost` Flee:** Bumping an awake non-cornered `Ghost` forces it to flee to an open neighbor away from the attacker (skipping its turn) while the `Wizard` steps onto its vacated tile (`0` HP lost). Cornering it into zero open escape tiles turns the bump into a 1-hit kill.',
              '**Three Instant Uncornered `Ghost` Kills:** **(1)** Armed **`StrongRightArm`** (`Effect 17` or `Artifact` sentinel `6..=10`) bypasses fleeing and kills an awake non-cornered `Ghost` outright (`c5a_sra_melee_noncorner_ghost`); **(2)** a **sleeping `Ghost`** cannot flee, turning melee from `Wizard` or a `Friend` into a 1-hit kill (`c14d_wizard_melee_sleeping_ghost`); **(3)** a **Ghost-vs-Ghost** attack (hostile `Ghost` vs. friendly `Ghost`) kills directly without pushing (`c14a_hostile_ghost_vs_friendly_ghost`).',
              '**Non-Waking Charm:** Charming a sleeping `Animal` with `Mask (6)` or `FrogStatue (4)` flips `friendly = true` **without waking it** (`c14b_mask_wakes_sleeping_ghost`, `c14c_frogstatue_wakes_sleeping_frog`) — and sleeping `Friend`s never wake from proximity, requiring damage to wake.',
              '**`Scarecrow` Dominance & Back-Door `Frog` Reroute:** Adjacent `Foe`s **strictly prioritize `Scarecrow` over `Wizard`** for melee, and hostile `Streak` `Wand`s also target live `Scarecrow`s (triggering `Scarecrow +47` *Retaliação* for `1` dmg back on `Wand` hits only). If an entering reinforcement `Frog` is blocked from stepping onto `entrance.tile()` (for instance by a `Scarecrow` or actor parked on the entrance) when a *second* reinforcement `Frog` spawns, that second `Frog` automatically reroutes to **`exit.tile()`** (`d_art5_ai_reinforce_blocked_2`)!',
            ],
          },
        ],
      },
      {
        id: 'bipartite-parity-conservation',
        heading: 'Bipartite Parity Conservation & The 3-HP Blind-Fire Crossover',
        blocks: [
          {
            type: 'math',
            label: 'Bipartite 2-Coloring Invariant',
            latex: '\\chi(x, y) = (x + y) \\bmod 2, \\qquad p_t = \\chi(\\text{pos}_W) \\oplus \\chi(\\text{pos}_A), \\qquad p_{t+1} = (\\chi_W + 1) \\oplus (\\chi_A + 1) = p_t',
            caption: 'No sequence of orthogonal Moves can ever flip relative parity against a moving Foe — regardless of walls, loops, or pillars.',
          },
          {
            type: 'paragraph',
            text: 'Because every walkable `Zone` is a subgraph of the 5×5 grid, every path between `Wizard` and `Foe` has length congruent to $p_t \\pmod 2$. Across `10,000` procedural `Zone`s, exactly **`46.49%`** of `Lizard`s (`46.47%`) and `Frog`s (`46.52%`) spawn on **unfavorable even parity** ($p_0 = 0$, slightly under `50%` because excluding `BFS_dist <= 2` removes more even tiles $d \\in \\{0, 2\\}$ than odd tiles $d = 1$). Walking into melee on even parity hands the `Foe` first strike (`2` HP lost vs. `Lizard`, `3` HP vs. `Frog`). Burning **1 dud `Charge` (or non-instant `Artifact`) at graph distance $d_G = 2$** flips $p: 0 \\to 1$, forcing the `Foe` to step adjacent without attacking and **saving exactly `1.00 HP` in `1,258 / 1,258` (`100.00%`) of isolated 1-on-1 duels**!',
          },
          {
            type: 'callout',
            variant: 'theorem',
            title: 'Blind-Fire vs. Melee Exact Phase Transition at 3 HP',
            body: 'Across `N = 50,000` fresh-prior point-blank casts per species, blind-firing loses expected HP versus melee on **`Shrimp`** (`-0.71` HP), **`Ghost`** (`-0.64` HP), and **`Lizard`** (`-0.25` HP open / `-0.17` HP wall-backed), and **wins** on **`Frog`** (`+0.07` open / **`+0.17` wall-backed**) and **`Rooster`** (`+0.34` open / **`+0.42` wall-backed**, with `0.00%` upward-polymorph risk). Exception: at **`Wizard HP == 1`**, melee against a `Lizard` is `0%` survival whereas open blind-fire survives **`62.49%`** of the time (avoid wall-backed at `1 HP` due to `10.63%` `Explosion` self-kill!).',
          },
          {
            type: 'widget',
            widget: 'blind-fire',
          },
        ],
      },
    ],
  },

  // =========================================================================
  // TRUNK CHAPTER 5: Procedural Zone 1–5 & Secret Room Atlas
  // =========================================================================
  {
    slug: 'procedural-atlas',
    group: 'mechanics',
    order: 5,
    title: 'Procedural Zone 1–5 & Secret Room Atlas',
    subtitle: 'Exact levelgen pseudocode, the Zone 4 Collapse Paradox, and Zone 2 / Secret Room anti-stall traps',
    summary:
      'Explore how Cinco Paus constructs every 5×5 Zone and SecretZone — and why Zone 4 is paradoxically the fastest Zone while Zone 2 and the Secret Room are the deadliest anti-stall traps.',
    sections: [
      {
        id: 'zone-generator-pseudocode',
        heading: 'Exact zone::generate & zone::generate_secret Algorithm',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every main `Zone` (`z = 0..=4`) and the `SecretZone` (`z = 5`) executes the exact same 9-stage pipeline (`crates/cinco-core/src/zone.rs`, verified `60 / 60` bit-for-bit in `levelgen.jsonl` plus `b2_secret_enter_*`), parameterized by wall thresholds `(H, V)`, a 50/50 choice between two fixed 5-`Animal` waves, and a Zone-specific shortcut pass:',
          },
          {
            type: 'code',
            title: 'Exact Procedural Generator Pseudocode (zone::generate & zone::generate_secret)',
            language: 'text',
            code: `function generate_inner(rng, z, entrance_side, wizard, has_secret):
    1. exit   = place_door(rng, side != entrance_side, tile != wizard)
    2. secret = if has_secret: place_door(rng, side not in {entrance_side, exit.side}, tile != wizard)
    3. Init outer border Walls; sample inner H walls (col-major) w.p. THRESH[z].H,
       then inner V walls (col-major) w.p. THRESH[z].V.
    4. repair_connectivity(rng, root = (0, 0), target = 25, exclude = None)
       // Collects ALL Wall==1 edges (incl. outer!) in Hcol_Vcol order, shuffles, opens bridging inner walls
    5. wave = ZONE_WAVES[z][0 if rng.next_f32() < 0.5 else 1]
       for kind in wave:
           sample (Int(Rnd()*5), Int(Rnd()*5)) until unoccupied AND BFS_dist(wizard, pos) > 2
    6. key      = Shuffle(col_major free tiles != exit.tile)[0]
    7. treasure = Shuffle(col_major argmax_p [2*d(key, p) + d(wizard, p) + d(exit, p)])[0]
    8. Convert all open inner edges bordering treasure into WallKind::Lock.
    9. repair_connectivity(rng, root = wizard, target = 24, exclude = treasure) // Locks impassable
   10. apply_zone_shortcuts(rng, z, treasure):
         - Zone 3 (z == 2): for inner Wall (non-treasure) with live BFS detour >= 5, open w.p. 0.5
         - Zone 4 (z == 3): repeat until >= 1 converted: inner Wall with detour >= 5 -> Lock w.p. 0.5
         - Zones 1, 2, 5, Secret: no-op (0 draws)`,
          },
          {
            type: 'paragraph',
            text: 'Notice Step 7’s locked `Treasure` objective function: $\\arg\\max_p\\,[2\\,d(\\text{Key}, p) + d(\\text{Wizard}, p) + d(\\text{Exit}, p)]$. Double-weighting the distance from the `Key` deliberately stretches the `Key → Treasure` leg across the entire board, which is why wall orientation and shortcut `Lock`s exert dramatic control over tour length.',
          },
        ],
      },
      {
        id: 'zone-stats-table',
        heading: 'Quantitative 6-Room Atlas (N = 60,000 Procedural Zones)',
        blocks: [
          {
            type: 'table',
            caption: 'Structural, Tour-Length, Economy & Wave Statistics (10,000 Exact Zones Each)',
            headers: [
              'Room',
              'Thresholds (H, V)',
              'Walls (H / V)',
              'Locks',
              'Optimal Tour T* (p90)',
              'P(T* > 24)',
              'ThePillar ≥ 1',
              'Niches Pre → Post',
              'Waves A / B (Mean HP)',
            ],
            rows: [
              [
                '**Zone 1**',
                '`(.125, .125)`',
                '`4.85` (`2.42 / 2.43`)',
                '1.83',
                '`16.16` (`20`)',
                '0.87%',
                '74.71%',
                '`1.73 → 1.43`',
                '`SSGLL` / `SSSLL` (`7.0`)',
              ],
              [
                '**Zone 2**',
                '`(.125, .375)`',
                '`9.24` (`2.19 / 7.05`)',
                '1.47',
                '**`18.40`** (`24`)',
                '**9.60%**',
                '69.56%',
                '`3.70 → 3.42`',
                '`SSLLF` / `SGLLL` (`8.5`)',
              ],
              [
                '**Zone 3**',
                '`(.375, .375)`*',
                '`9.78` (`4.66 / 5.12`)',
                '1.30',
                '`17.36` (`22`)',
                '4.27%',
                '**86.07%**',
                '`3.43 → 3.45`',
                '`SGGFF` / `SGLLF` (`9.0`)',
              ],
              [
                '**Zone 4**',
                '`(.375, .375)`†',
                '`8.72` (`4.20 / 4.51`)',
                '**3.98**',
                '**`15.95`** (`21`)',
                '2.50%',
                '**49.12%**',
                '**`5.10 → 2.61`**',
                '`SSGLR` / `GLLFF` (`10.0`)',
              ],
              [
                '**Zone 5**',
                '`(.250, .250)`',
                '`9.01` (`4.45 / 4.56`)',
                '1.47',
                '`18.25` (`24`)',
                '**7.63%**',
                '65.97%',
                '`3.67 → 3.42`',
                '`SLFFR` / `SSGRR` (`12.0`)',
              ],
              [
                '**Secret**',
                '`(.375, .250)`',
                '**`10.52`** (`6.29 / 4.23`)',
                '1.36',
                '**`19.56`** (`26`)',
                '**14.03%**',
                '57.25%',
                '`4.52 → 4.30`',
                '`GGGFR` / `GGLFR` (`10.5`)',
              ],
            ],
          },
        ],
      },
      {
        id: 'zone-4-collapse-and-traps',
        heading: 'The Zone 4 Collapse Paradox & Zone 2 / Secret Room Traps',
        blocks: [
          {
            type: 'callout',
            variant: 'theorem',
            title: 'The Zone 4 Collapse Paradox (3.98 Locks Vanish Simultaneously)',
            body: 'Zone 4 initializes with dense `(0.375, 0.375)` walls, yet its shortcut pass converts an average of **`2.5+` high-detour inner walls into purple `Lock`s** (`3.98` total `Lock`s). The instant you grab the `Key`, all `3.98` `Lock`s dissolve at once — slashing Zone 4 to the **shortest optimal loot tour (`15.95` actions, `+8.05` Frog safety margin)** in the entire game! Economy consequence: 3-wall niches plummet **`-48.8%`** from **`5.10 → 2.61`** upon unlocking. Therefore, in Zone 4, always fire **`HiddenTreasure (37)` BEFORE** grabbing the `Key`, and fire **`ThePillar (38)` AFTER** grabbing the `Key` (when dissolving `Lock`s restore vertex-degree-1 isolation to neighboring inner walls).',
          },
          {
            type: 'callout',
            variant: 'warning',
            title: 'Zone 2 (9.60%) & Secret Room (14.03%): The Real Anti-Stall Traps',
            body: 'Zone 2’s skewed vertical wall density (`7.05 V` vs. `2.19 H`) forces serpentine north-south detours where **`9.60%`** of boards exceed 24 actions on pure walking alone (`43.2%` exceed 18 actions). The **`SecretZone`** is harsher still: **`10.52` walls** (mostly horizontal `6.29 H`), **`19.56` mean tour**, **`14.03%`** exceeding 24 pure walking steps, and `2.5` fleeing `Ghost`s + `1` `Frog` + `1` `Rooster`. Commit to direct loot lines immediately in Zone 2 and the Secret Room or budget for the 24-action reinforcement `Frog`.',
          },
          {
            type: 'widget',
            widget: 'zone-atlas',
          },
        ],
      },
    ],
  },

  // =========================================================================
  // TRUNK CHAPTER 6: Treasure Economy, Caps & Modals
  // =========================================================================
  {
    slug: 'economy-caps',
    group: 'mechanics',
    order: 6,
    title: 'Treasure Economy, Caps & Modals',
    subtitle: 'The 10-Treasure hard cap, 5-bag variance collapse, Bayesian Chest counting, and 5-Gem / Secret modals',
    summary:
      'Master every scoring constraint in v1.10: the shared 10-Treasure cap, Mushrooms +53 overshoot, 5-Key preservation, 5× extra_deck variance reduction, and Stage 1/2/3 Gem economics.',
    sections: [
      {
        id: 'ten-treasure-and-key-caps',
        heading: 'The 10-Treasure Hard Cap, Mushrooms +53 Overshoot & 5-Key Cap',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every main `Game` guarantees **`14` base points** (`15` at Stage 3): `5` `Key`s (`+1` each) plus `5` locked `Treasure`s popped without replacement from `zone_deck = Shuffle([Gem, Potion, Book, Book, Chest])` (`1 + 1 + 1 + 1 + 5 = 9` pts). All additional `Score` comes from extra `Treasure` spawns, governed by one strict shared counter `extra_treasures_spawned` (`header_15_19[3]`):',
          },
          {
            type: 'list',
            items: [
              '**Unified `10`-`Treasure`-per-`Zone` Hard Cap (`extra_treasures_spawned < 10`):** Shared across **every** extra `Treasure` generator — `Rooster` death drops, `Golden (39)`, `Duplicate (24)` on `Item`s, `LostTreasure (36)`, `HiddenTreasure (37)`, `ThePillar (38)`, and `Artifact` spawns (`Haruspex +1`, `PermutationSphere +29`, `Scarecrow +46`, `Mushrooms +53/+55`, `EscapeCloak +61`). Once `extra_treasures_spawned >= 10`, even killing a `Rooster` drops nothing and `Golden (39)` neither spawns nor reveals (`c1_cap10_rooster_drop`, `c1_cap10_golden`, `c1_cap10_duplicate`). Resets to `0` on `Zone` exit or `SecretDoor` entry (`c1_cap10_zone_exit_reset`).',
              '**Unique Batch Overshoot (`Mushrooms +53` *Tesouro de Cinco*):** When hitting `>= 5` `Animal`s, `Mushrooms +53` checks `extra_treasures_spawned < 10` **once** and then spawns **all 5 `Treasure`s** — cleanly crossing the cap from `7 → 12` up to **`9 → 14` extra `Treasure`s in a single `Zone`** (`d_art6_upg53_five_cap7`, `d_art6_upg53_five_cap10`)!',
              '**`5`-`Key` Hard Cap Preserving `+1` `Score`:** Storing `Key`s across `Zone`s and `Game`s caps at `keys == 5`, yet collecting an unlocked `Key` at `keys == 5` still grants **`+1` `Score`** (`c2_key_cap_at_5`).',
            ],
          },
        ],
      },
      {
        id: 'extra-deck-bag-and-counting',
        heading: 'The extra_deck 5-Bag Law & Bayesian Chest Card-Counting',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every extra `Treasure` (and the `SecretZone`’s locked `Treasure`) is popped from `extra_deck`. Whenever `extra_deck` empties, v1.10 draws one bonus wildcard $X \\sim \\text{Uniform}(\\{\\text{Gem}, \\text{Potion}, \\text{Book}, \\text{Chest}\\})$ and shuffles the 5-bag `Shuffle([X, Gem, Potion, Book, Chest])`. Each single draw has uniform `25%` marginals, yet negative intra-bag correlation ($\\rho = -0.20$) cuts full 5-bag score variance by **exactly `5×` (`80%`)** compared to i.i.d. sampling:',
          },
          {
            type: 'math',
            label: '5-Bag Variance Collapse',
            latex: '\\text{Var}(S_5) = \\text{Var}(v(X)) = \\begin{cases} 3.00 & (\\text{Stages 1–2, vs. } 15.00\\text{ i.i.d.}) \\\\ 2.6875 & (\\text{Stage 3, vs. } 13.4375\\text{ i.i.d.}) \\end{cases}',
            caption: 'Over a cap-10 Zone (two full 5-bags), E[S_10] = 20.00 (Var 6.00) at Stages 1–2 and 22.50 (Var 5.375) at Stage 3.',
          },
          {
            type: 'paragraph',
            text: 'Tracking how many `Chest`s have appeared inside the current 5-bag turns `extra_deck` into a deterministic edge. With **0 `Chest`s seen** after `0, 1, 2, 3, 4` draws of the current bag, the probability that the next spawn is a `Chest` climbs monotonically: **`25.00% → 30.00% → 38.10% → 53.85% → 100.00%`**! Conversely, seeing **2 `Chest`s** inside one 5-bag drops remaining `Chest` probability to **`0.00%`** until the bag refills. Save `LongHand +12` (*Riquezas*, `+10` pts on `Chest`) or `Duplicate (24)` for guaranteed `100%` 5th-draw `Chest`s!',
          },
          {
            type: 'widget',
            widget: 'chest-counter',
          },
        ],
      },
      {
        id: 'five-gem-stages-and-secret-room',
        heading: '5-Gem Progression Stages 1 / 2 / 3 & Secret Room Modals',
        blocks: [
          {
            type: 'paragraph',
            text: 'Whenever `gems >= 5` and no modal is open at turn end, `gems -= 5` and v1.10 dispatches by progression stage:',
          },
          {
            type: 'table',
            caption: 'Exact Modal Semantics: 5-Gem Stages 1–3 vs. Secret Room (0 / 1 / 2+ Unmaxed Artifacts)',
            headers: ['Trigger & Ownership State', 'Modal Code & Flow', 'Exact Verified Mechanics & action_counter Effect'],
            rows: [
              [
                '**5-Gem Stage 1** (`owned < 5`)',
                '`[deck[2k], deck[2k+1], -1, 0]` (*Escolha um artefato*)',
                'Draws two contrasting card RGBs in `[128..255]^3` until each has chroma `|r-m|+|g-m|+|b-m| >= 64` (`rgb_chroma_l1_x3 >= 192`) and `L1(c0, c1) >= 128` (`d_bonus_5gem_rgb_s1..s3`). Inserts chosen `Artifact` at **`ins = 1 + Int(Rnd() * active.len())`** (never evicting `active[0]`, `c3a_5gem_2owned_insert_active`). `ac` unchanged.',
              ],
              [
                '**5-Gem Stage 2** (`owned == 5`, `< 20` upgrades)',
                'Step 1 `[slot_a, slot_b, -1, 1]` (if `>= 2` unmaxed) → Step 2 `[upg_a, upg_b, slot, 1]`',
                'Skips straight to Step 2 if exactly `1` `Artifact` remains unmaxed. Closing leaves `action_counter` **unchanged** (`c3b_5gem_5owned_unmaxed_upgrade`).',
              ],
              [
                '**5-Gem Stage 3** (`owned == 5`, `20/20` maxed)',
                '`[25, -1, -1, 0]` (*Escolha tesouro*)',
                'Card `0` (*Duas Poções*): `heal(2), +2 pts`. Card `1` (*Dois Livros*): `2` random slot reveals, `+2 pts`. Card `2` (***O Cofre***): **`+5 pts`**, `0` draws, `gems` & `ac` unchanged (`c3c_5gem_5maxed_opt2`)! Establishes the exact **`2.00` pt `Gem` floor** and **`2.25` pt random `Treasure` EV**.',
              ],
              [
                '**Secret Room (`0` unmaxed `Artifact`s)** (`owned == 0` OR `20/20` maxed)',
                '`[25, -1, -1, 0]` (*Escolha tesouro*)',
                'Spends `5` `Key`s, preserves `zone`, resets `extra_treasures_spawned = 0`, recharges `wands[0..5]`, draws locked `Treasure` from `extra_deck`. With `0` owned, Card `2` is ***Duas Gemas*** (`+2 gems, +2 pts`); with `5` maxed, Card `2` is ***O Cofre*** (`+5 pts`). Closing decrements **`ac: 25 → 24`** (`b2_secret_enter_0arts`).',
              ],
              [
                '**Secret Room (`1` unmaxed `Artifact`)**',
                'Directly Step 2 `[upg_a, upg_b, slot, 1]`',
                'Offers 2 distinct unowned upgrades from that `Artifact`’s 8-upgrade pool (`b2_secret_enter_1art`). Closing decrements **`ac: 25 → 24`**.',
              ],
              [
                '**Secret Room (`2+` unmaxed `Artifact`s)**',
                'Step 1 `[slot_a, slot_b, -1, 1]` → Step 2 `[upg_a, upg_b, target, 1]`',
                'Shuffles unmaxed slots to pick 2 candidates, then shuffles chosen slot’s unowned upgrades (`b2_secret_enter_2arts`). Closing Step 2 decrements **`ac: 25 → 24`**.',
              ],
            ],
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'Cap-Slot Dominance: Duplicate on Chest = 5.00 pts vs. 2.25 pts Random',
            body: 'At Stage 3, every `Gem` is worth $1 + 5/5 = 2.00$ pts, lifting random `extra_deck` spawns to $\\mu_3 = (2+1+1+5)/4 = 2.25$ pts. Duplicating a `Chest` with `Duplicate (24)` pays **`5.00` deterministic pts per cap slot** (`2.22×–2.50×` efficiency, theoretical cap-10 ceiling **`+50` pts/`Zone`**). Always spend cap slots on `Chest` duplication first, and `TimeWarp (27)` excess `Rooster`s or `Chest`s into the next `Zone`’s fresh `0/10` cap!',
          },
        ],
      },
    ],
  },

  // =========================================================================
  // TRUNK CHAPTER 7: 50-Game Streak Meta-Strategy
  // =========================================================================
  {
    slug: 'streak-meta',
    group: 'mechanics',
    order: 7,
    title: '50-Game Streak Meta-Strategy',
    subtitle: 'Unlock schedule, Zone 5 carryovers, Embaralhar queue control, and countering all 20 Animal upgrades',
    summary:
      'Bridge single-Game tactics to the 50-Game Streak: exact upgrade schedule combinatorics, Zone 5 → Game k+1 smuggling, PersonalWand reveal timing, and counterplay for every Streak threat.',
    sections: [
      {
        id: 'unlock-schedule-and-carryovers',
        heading: 'Unlock Schedule, Species Threat Multipliers & Zone 5 Carryovers',
        blocks: [
          {
            type: 'math',
            label: 'Streak Animal Upgrade Schedule',
            latex: 'U(s) = \\min\\!\\left(\\left\\lfloor\\frac{s + 1}{5}\\right\\rfloor,\\; 10\\right) \\qquad (s = \\text{completed wins} \\ge 0)',
            caption: '0 upgrades on Games 1–4; 1 on Game 5 (unlocking Effect 25 Drain); scaling every 5 wins to all 10 active upgrades on Game 50+.',
          },
          {
            type: 'paragraph',
            text: 'At Streak start (`sec[6]`), each of the 5 `Animal` species receives **exactly 1 `Wand` (`0..=9`) and 1 Trait (`10..=19`)**, and the resulting 10 entries are shuffled into unlock order. Any specific feared upgrade (such as `WandSleep`, `WandDiscardArtifact`, or `FirstStrikeDouble`) appears on at least one species in **`40.951%`** of Streaks ($1 - (9/10)^5$), while `WandPiercesWalls (14)` and `ExtraWandCharge (17)` have an exact **`50.0%`** chance of unlocking before their species’s `Wand` (remaining completely dormant until the `Wand` arrives). Because `Shrimp` and `Lizard` each spawn **`7.50` times per `Game`** versus `Frog` (`4.00`), `Ghost` (`4.00`), and `Rooster` (`2.00`), an upgrade on `Shrimp` or `Lizard` hits **`3.75×` more frequently** — and strikes in `Zone 1` before a single `Wand` is revealed!',
          },
          {
            type: 'table',
            caption: 'Exact Zone 5 Victory → Game k+1 Zone 1 State Carryover Contract',
            headers: ['State Component', '.monkeystate Location', 'Zone 5 Victory Behavior'],
            rows: [
              ['`gems` & `keys`', '`sec[0][12..=13]`', '**Preserved** (`keys` capped at `5`; `gems` carried intact toward next 5-`Gem` modal).'],
              ['`Exit` → `Entrance`', '`sec[0][17..=18]`', 'Zone 5 `Exit(side, pos)` sets Game `k+1` Zone 1’s **`Entrance(side.opposite(), pos)`** (`c4_zone5_exit_victory`).'],
              ['`warped_actors`', '`sec[2]`', '**Carried into Game `k+1` Zone 1** (`TimeWarp (27)`, `FollowNextZone (19)`, `Scarecrow +44`), materialized via `nearest_free_tile`.'],
              ['`warped_items`', '`sec[3]`', '**Carried into Game `k+1` Zone 1** (`TimeWarp (27)` on `Chest`s, `Gem`s, `Book`s, `Potion`s).'],
              ['`StrongRightArm`', '`header_15_19[1]`', '**Cleared** on new `Game` (persists across Zones `1→5` within a `Game`, resets on Victory).'],
              ['`Wizard` `Health` & `Toxic`', '`actors[0]`', '**Reset** to fresh `5/5` HP and clean status on new `Game` (`Toxic` persists across intra-`Game` Zone exits only).'],
            ],
          },
        ],
      },
      {
        id: 'artifact-queue-and-personal-wand',
        heading: 'Embaralhar Queue Control, TrashRod & the PersonalWand Reveal Law',
        blocks: [
          {
            type: 'list',
            items: [
              '**`Embaralhar` (`0 / 19 / 79`) Pinning Law:** At the start of each `Game`, the active `Artifact` queue pins `Haruspex +0` to **`active[0]`** (first), `RechargeLantern +19` to **`active[n-2]`** (second-to-last), and `TrashRod +79` to **`active[n-1]`** (last), shuffling the remaining owned `Artifact`s in between.',
              '**Universal Non-Front `TrashRod` Invariant:** Even **without** Upgrade `79`, **`TrashRod (9)` NEVER starts at `active[0]`** whenever `owned_count >= 2` (ensuring at least one `Artifact` can be used before `TrashRod` surfaces).',
              '**`PersonalWand` (`wands[5]`) Front-of-Tray Reveal Law:** `wands[5]` begins every `Game` with `charges = 2 + count(68..=71)` (up to `6`), **`0` revealed slots**, and **never recharges on `Zone` exit** (`d_art8_zone_exit_chg0`, `d_art8_zone_exit_chg1`). The instant `PersonalWand` reaches `active[0]` (at `Game` start, after spending the card ahead of it, via `Trocar`, or when a `Foe`’s `WandDiscardArtifact` pops the front card), the engine runs a single `5`-draw `Shuffle([0, 1, 2, 3, 4])` revealing **`1 + count(64..=67)`** slots (`b2_cont_fifth_gem_choose_1`).',
              '**Deterministic `TrashRod +77` (*Reciclar Caro*) Pool Control:** Consumes `TrashRod`, restores your chosen discarded `Artifact` to `active[0]`, and spends `1` `Gem` to randomly restore a **second** discarded `Artifact` into `active[1]` (`d_art9_upg77_recycle_gem2`). If you have discarded *only* your two highest-value `Artifact`s (e.g., `Mushrooms +53/+55` and `LongHand +12` or `PersonalWand`) before firing `TrashRod +77`, both restorations become **100% deterministic**!',
            ],
          },
        ],
      },
      {
        id: 'countering-20-animal-upgrades',
        heading: 'Countering All 20 Streak Animal Upgrades',
        blocks: [
          {
            type: 'paragraph',
            text: 'All 10 `Streak` `Wand`s (`0..=9`) fire in **Pass 0** — **only when the holder is NOT open/phase-adjacent to `Wizard`, a `Friend`, or `Scarecrow`**. Stepping adjacent suppresses every `Streak` `Wand` (forcing melee instead), and `Effect 25` (*Esgotar* / `Drain`) permanently strips both `Wand` and Trait from any upgraded `Animal` on the beam.',
          },
          {
            type: 'table',
            caption: 'Tactical Counterplay Reference for All 20 Streak Animal Upgrades',
            headers: ['Upgrade Group', 'IDs & Names', 'Exact Engine Behavior & Optimal Counterplay'],
            rows: [
              [
                '**Off-LOS `Wand` Trio**',
                '`1 WandHeal`, `3 WandShrimp`, `8 WandCollection`',
                'Fire **without `Wizard` LOS**! `WandHeal` targets any beam with an injured ally (heals `Wizard` & cures `Toxic` if you stand in the beam, `a5c_wand1_heal_no_wiz_los`); `WandShrimp` fires Turn 1 down any open-ended lane (`a6a_wand3_shrimp_open`); `WandCollection` permanently destroys floor `Item`s on beam (`a7a_wand8_collect_chest` — rush or `LongHand` `Chest`s immediately!).',
              ],
              [
                '**Status & Tempo `Wand`s**',
                '`2 WandToxic`, `4 WandSleep`, `6 WandRoot`',
                '`WandToxic` ticks every **10** `Wizard` actions, crosses `Zone` exits (`a2b_wizard_toxic_zone_exit`), and is **cured by ANY `Wizard` heal** even at `5/5` HP (`a2e_wizard_toxic_earth_heal`). `WandSleep` forces **5** automatic `Animal` + `action_counter` turns, waking immediately on any HP loss (`a3b_wand4_sleep_wake_on_hit`) — never align with a `WandSleep` caster when the reinforcement clock is low. `WandRoot` clears on any `Wand` cast.',
              ],
              [
                '**Disruption & Damage `Wand`s**',
                '`0 WandAttack`, `5 WandForget`, `7 WandTeleport`, `9 WandDiscardArtifact`',
                'All require LOS to `Wizard` or live `Scarecrow`. Park a `Scarecrow` (ideally with `+47` *Retaliação*) as a lightning rod. Against `WandForget`, never end your turn standing on `(x, y)` of a prized revealed slot; against `WandDiscardArtifact`, protect `active[0]` by stepping adjacent or using `Trocar`.',
              ],
              [
                '**Combat & Mobility Traits**',
                '`11 PhaseWalls`, `12 EatCorpses`, `15 FirstStrikeDouble`, `16 TeleportAfterAttack`, `18 Shy`',
                '**`EatCorpses (12)` exploit:** checked *before* melee — kill a `Shrimp` beside an injured `EatCorpses` `Frog` to make it eat blood and skip attacking (`a1e_eat_corpses_vs_adjacent_melee`)! `FirstStrikeDouble (15)` deals `2` dmg once: never eat an even-parity first hit. `PhaseWalls (11)` still stops at purple `Lock`s. `Shy (18)` refuses adjacency — use `Beam`s or corner-traps. `TeleportAfterAttack (16)` triggers even if `Protect` reflects its attack.',
              ],
              [
                '**Death, Beam & Carry Traits**',
                '`10 GhostOnDeath`, `13 StopBeams`, `14 WandPiercesWalls`, `17 ExtraWandCharge`, `19 FollowNextZone`',
                '`GhostOnDeath (10)` spawns a `Ghost` immune to later slots of the same cast (plan an escape or `StrongRightArm`). `StopBeams (13)` stops beams silently without revealing `ShortBeam`. `FollowNextZone (19)` carries surviving holders across **Zone exits AND Zone 5 Victory** — always kill hostile `FollowNextZone` `Rooster`s/`Frog`s before exiting Zone 5!',
              ],
            ],
          },
        ],
      },
    ],
  },
];
