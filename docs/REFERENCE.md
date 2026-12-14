# *Cinco Paus* v1.10 — Complete Bilingual Reference

Every entry below combines the **verbatim official Portuguese name** from *Cinco Paus* v1.10 (`1.91`), its **English name**, and the **exact live-oracle-verified v1.10 rule** (including subtle `foes` vs. `all animals` distinctions, caps, and edge cases).

> **Targeting legend:** **All animals** = hostile foes, friendly animals, *and* Scarecrow (`idx > 0`). **Foes only** = strictly hostile animals (`!friendly`), sparing friendly animals and Scarecrow.

---

## 1. All 50 Wand Effects (`0..=49`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 0 | **Ataque** | Attack | Deals 1 dmg to **all animals** on the beam. |
| 1 | **O Fogo** | Fire | From each **empty** beam tile (no actor on it), deals 1 dmg across open orthogonal edges to adjacent animals. Multi-hits on `Reflection` L-corners. |
| 2 | **Detritos** | Debris | From each beam tile, deals 1 dmg across orthogonal **walls/locks** to animals on the far side. Multi-hits on `Reflection` L-corners. |
| 3 | **Explosão** | Explosion | Deals 1 dmg to **everyone** (including the **Wizard** and diagonals) in the 3×3 neighborhood of the beam's end tile. |
| 4 | **Senha** | Password | Only triggers if **already revealed**: deals 2 dmg to **foes only** on the beam. |
| 5 | **Coquetel de Camarão** | Shrimp Cocktail | If Wizard HP < 5, kills every `Shrimp` on the beam and heals Wizard +1 HP per kill (cures Toxic). **Fizzles completely at 5/5 HP.** |
| 6 | **Máscara** | Mask | Converts hostile `Ghost`s on the beam into **friends** (does not wake a sleeping `Ghost`). |
| 7 | **Morte de Lagarto** | Lizard Death | Instantly kills every `Lizard` on the beam (all animals). |
| 8 | **Morte de Sapo** | Frog Death | Instantly kills every `Frog` on the beam (all animals). |
| 9 | **Morte de Galo** | Rooster Death | Instantly kills every `Rooster` on the beam (drops its treasure if < 10 cap). Never unlocks `Golden`. |
| 10 | **Acabar** | Finish Off | Instantly kills **all animals** on the beam that are below max HP (`hp < max_hp`). |
| 11 | **Golias** | Goliath | Instantly kills **all animals** on the beam with `hp > wizard.hp`. |
| 12 | **Ímpar e Par** | Odd and Even | Instantly kills the 2nd, 4th, … (every even-indexed) animal encountered along the beam. |
| 13 | **Alvo Preciso** | Exact Target | Instantly kills the animal standing on the beam's **end tile**. |
| 14 | **Sangue** | Blood | Instantly kills any animal on the beam standing on a **bloodstain**. |
| 15 | **Camarão Novo** | New Shrimp | Spawns a hostile 1-HP `Shrimp` on the beam's end tile if unoccupied (skips spawn turn). |
| 16 | **Curar da Terra** | Earth Heal | If beam hits the **bottom** outer border and Wizard HP < 5: heals Wizard +1 HP and cures Toxic. |
| 17 | **Braço Direito Forte** | Strong Right Arm | If beam hits the **right** outer border: next melee attack **one-shots** any foe (even non-cornered `Ghost`s). **Persists across Zone exits** (clears on new Game). |
| 18 | **A Energia** | Energy | If beam hits the **top** outer border at column `x`: recharges `Wand x` (+1 charge, capped at 1 or **6** with `Savings`). |
| 19 | **Raiz Esquerda** | Left Root | If beam hits the **left** outer border (and ≥ 1 wand charge remains): Wizard cannot `Move` until casting any `Wand`. |
| 20 | **Teleporte** | Teleport | Teleports Wizard to the beam's end tile — **blocked** if that tile was occupied at cast start (even if an earlier slot killed the occupant). |
| 21 | **Teleporte Outro** | Teleport Other | Randomly teleports every animal and item on the beam off the beam (animals avoid Wizard + orthogonal neighbors). |
| 22 | **Dormir** | Sleep | Puts **all animals** on the beam to sleep (immobilized until hit, or — for foes — until Wizard/Scarecrow stands open-adjacent). |
| 23 | **Polimorfo** | Polymorph | Transforms animals on the beam into random other species (preserving damage taken; lethal if `new_max_hp <= damage`) and items into random other items (**including `Key`**!). |
| 24 | **Duplicar** | Duplicate | Clones animals (preserving HP, status, faction) and items (respecting 10-treasure cap) onto an open tile perpendicular to the **local beam direction**. |
| 25 | **Esgotar** | Drain | Strips all active `Streak` upgrades from upgraded animals on the beam (only sampled when `Streak` animal upgrades are active). |
| 26 | **O Tóxico** | Toxic | Poisons **all animals** on the beam: deals 1 dmg and skips their turn every **5 actions** (ticks even while asleep; triggers `Golden` if lethal!). |
| 27 | **Urdidura do Tempo** | Time Warp | Removes animals and items on the beam and carries them to the **next Zone** (and from Zone 5 into **Game k+1 Zone 1**!). Warping a locked treasure auto-unlocks locks. |
| 28 | **O Espelho** | The Mirror | Scans **all animals** on the beam (including friends), then kills 1 random off-beam **foe only** of each matching species. |
| 29 | **Adicional** | Additional | Never in slot 0. If the **immediately preceding slot triggered**, deals 1 dmg to 1 random **foe only** on the board not affected by that slot. |
| 30 | **Construir** | Build | Builds an inner wall on the beam's first edge if doing so keeps all 25 tiles connected (respecting locks). |
| 31 | **Demolição** | Demolition | Destroys the blocking inner wall at the beam's end — and with `Penetration`, destroys **every** inner wall pierced along the beam (never outer borders or locks). |
| 32 | **A Saída** | The Exit | Moves the Zone `Exit` door to the outer border hit by the beam (unless already there). In Zone 5, sets Game `k+1` Zone 1's opposite `Entrance`! |
| 33 | **Os Espinhos** | Thorns | Places thorns (1 dmg on step, then cleared) on every **unoccupied** beam tile with all 4 orthogonal edges open. Triggers `Golden` on delayed thorn kills! |
| 34 | **Poupança** | Savings | Allows this wand to stack charges up to **6** (base 1 + 5) via Zone-exit recharge, `Energy`, or `Recharge Lantern`. Reveals when charging above 1. |
| 35 | **Coleção** | Collection | Immediately collects all floor items along the beam. |
| 36 | **Tesouro Perdido** | Lost Treasure | If the beam touches **0 animals** (and < 10 extra treasures this Zone), spawns an extra treasure on the beam's end tile. |
| 37 | **Tesouro Escondido** | Hidden Treasure | On each beam tile bordered by **exactly 3 walls/locks** (and < 10 cap), spawns an extra treasure. |
| 38 | **O Pilar** | The Pillar | Behind any **isolated wall** hit or pierced (`Penetration`) by the beam (and < 10 cap), spawns an extra treasure. |
| 39 | **Dourado** | Golden | Never in slot 4; only sampled if slot 4 is a qualifying damage/kill effect. Any animal killed by this wand — including **delayed `Thorns` or `Toxic` kills** — drops an extra treasure (< 10 cap) and reveals `Golden`. |
| 40 | **Penetração** | Penetration | Beam modifier (priority 2): beam pierces inner walls and locks. |
| 41 | **Envolver** | Wrap | Beam modifier (priority 3): beam wraps across outer borders (still triggers `16..=19`; stops before re-entering Wizard). |
| 42 | **Reflexão** | Reflection | Beam modifier (priority 1): beam turns 90° at exact L-corners (1 perpendicular edge open, 1 walled). |
| 43 | **Raio Curto** | Short Beam | Beam modifier: beam terminates on the first animal hit. In v1.10, **only reveals if it actually shortened the beam**. |
| 44 | **Instante** | Instant | If ≥ 1 animal is alive, skips the animal turn phase and `action_counter` decrement (you act again). |
| 45 | **Proteger** | Protect | Arms reflection shield until the next animal phase (**persists across `Instant`**): reflects 1 dmg onto every melee attacker and blocks their damage; reveals when triggered. |
| 46 | **Identificar** | Identify | Reveals wand slot `(wiz.x, wiz.y)` if currently **unrevealed** (fizzles if already revealed). |
| 47 | **Esquecer** | Forget | Re-rolls wand slot `(wiz.x, wiz.y)` into a new hidden effect if currently **revealed** (fizzles if unrevealed). |
| 48 | **Matar Caro** | Expensive Kill | Spends 1 `Gem` to instantly kill **foes only** on the beam that have `hp > 1` (spares 1-HP foes, friends, and Scarecrow). |
| 49 | **O Terremoto** | The Earthquake | If the beam touches the center tile **`(2, 2)`** and hits ≥ 1 animal, deals 1 dmg to **all animals** on the board (including friends and Scarecrow). |

---

## 2. All 10 Artifacts (`0..=9`)

Each owned `Artifact` sits in your active tray queue (max 5 owned, usable once per `Game`; only the front `active[0]` card can be used). `Trash Rod (9)` never starts in `active[0]` when you own ≥ 2 artifacts.

| ID | Portuguese | English | Exact v1.10 Base Rule |
|---:|---|---|---|
| 0 | **Haruspex** | Haruspex | Target any tile `(x, y)` whose slot `wands[x].slots[y]` is **unrevealed** (no corpse required; does not remove blood) to reveal that slot. |
| 1 | **Mão Longa** | Long Hand | Target any tile with a floor item to collect it remotely (including locked treasures, which auto-unlocks all locks). |
| 2 | **Lampião Recarga** | Recharge Lantern | Target a 0-charge wand (or `< 6` `Savings` wand) among `wands[0..5]` to add +1 charge. Cannot target `Personal Wand`. |
| 3 | **Esfera de Permutação** | Permutation Sphere | Target any non-Wizard animal to **swap positions** with it (any item on its tile moves to Wizard's old tile; `Thorns` deal 1 dmg in **both** directions). |
| 4 | **Estátua de Sapo** | Frog Statue | Target a hostile `Frog` to turn it into a **friend** (rejects already-friendly animals; does not wake sleeping targets). |
| 5 | **Espantalho** | Scarecrow | Target an empty tile to spawn a friendly 5-HP `Scarecrow` decoy. Hostile melee **always prioritizes Scarecrow over Wizard**; hostile Streak wands also target it; excluded from `Mushrooms`. |
| 6 | **Cogumelos** | Mushrooms | Target an animal (not `Scarecrow`) to deal 1 dmg to its entire orthogonally open-connected group of animals. |
| 7 | **Casaco de Escape** | Escape Cloak | **Passive** (when at `active[0]`): automatically triggers if ≥ 2 adjacent foes are about to attack, reflecting 1 dmg to all adjacent foes and discarding itself. |
| 8 | **Varinha Pessoal** | Personal Wand | A 6th wand (`wands[5]`, sampled outside `wands[0..5]`'s copy caps) with **2 base charges** (`0` revealed until it reaches `active[0]`, when 1 random slot reveals). Does **not** recharge on Zone exit. |
| 9 | **Bastão Lixo** | Trash Rod | Target any previously used owned `Artifact` to restore it to `active[0]` (restores `Personal Wand` to its full `2 + extra` charges). |

---

## 3. All 80 Artifact Upgrades (`0..=79`)

Every `Artifact` owns 8 upgrades (`8*id .. 8*id + 7`), and each owned `Artifact` can hold up to **4 upgrades** via Secret Rooms or Stage-2 5-Gem modals.

### 0. Haruspex (`0..=7`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 0 | **Embaralhar** | Shuffle | Always starts **first** (`active[0]`) at the start of every Game. |
| 1 | **Tesouro Escondido** | Hidden Treasure | If target tile has exactly 3 walls/locks (< 10 cap), spawns an extra treasure there. |
| 2 | **Esquecer** | Forget | Allows targeting an **already-revealed** slot, re-rolling it and keeping it **revealed** (does *not* re-roll unrevealed slots). |
| 3 | **O Arquivo** | The Archive | Also reveals all matching copies across `wands[0..5]` (not `Personal Wand`). With `2`, reveals copies of **both** old and new effects. |
| 4 | **Alvo Preciso** | Exact Target | Instantly kills any animal on the target tile (safely skips Wizard). |
| 5 | **Abrir** | Open | Unlocks all `Lock`s in the Zone. |
| 6 | **O Terremoto** | Earthquake | If target is center `(2, 2)`, deals 1 dmg to **all animals** (foes, friends, and Scarecrow). |
| 7 | **Curar** | Heal | Heals Wizard +1 HP and cures Wizard Toxic. |

### 1. Mão Longa / Long Hand (`8..=15`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 8 | **Morte de Galo** | Rooster Death | Can target a `Rooster` (even on an empty tile): kills it, drops its treasure, and collects it. If standing on an existing item, collects **both** items! |
| 9 | **Embriaguez** | Drunkenness | Collecting a `Potion` **full-heals the Wizard to 5/5 HP** and cures Toxic (does *not* heal animals). |
| 10 | **Estudo Profundo** | Deep Study | Collecting a `Book` **replaces** its normal 1-slot reveal with revealing **1 entire random unrevealed wand** from `wands[0..5]`. |
| 11 | **Gema Extra** | Extra Gem | Collecting a `Gem` stores **+2 Gems** instead of +1 (triggers 5-Gem modal at ≥ 5). |
| 12 | **Riquezas** | Riches | **Doubles Score** from every collected item (`Chest`: 5 → 10 pts; others: 1 → 2 pts). |
| 13 | **A Chave** | The Key | **Both** unlocks all `Lock`s (if locked treasure exists) **and** stores +1 Key (capped at 5). |
| 14 | **Braço Forte** | Strong Arm | Arms Strong Arm (next melee one-shots any foe, including non-cornered `Ghost`s; persists across Zone exits). |
| 15 | **Trocar** | Swap | Drag onto another active artifact to swap positions without discarding `Long Hand` (advances turn). |

### 2. Lampião Recarga / Recharge Lantern (`16..=23`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 16 | **Poupança** | Savings | Adds **+2 charges**: charges 0-charge wands `0 → 2` (still rejects 1-charge non-Savings), and charges `Savings` wands `4 → 6` and `5 → 6` (cap 6). |
| 17 | **A Energia** | Energy | Also recharges 1 random **0-charge** wand from `wands[0..5]` (won't re-pick already-charged `Savings` wands). |
| 18 | **Identificar Caro** | Expensive Identify | On a **charged (`> 0`)** unrevealed wand with ≥ 1 Gem: spends 1 Gem to reveal all 5 slots (charges unchanged). On a `0`-charge wand: recharges freely without spending a Gem. |
| 19 | **Embaralhar** | Shuffle | Always starts **second-to-last** (`active[len - 2]`) at Game start (even without `Trash Rod`). |
| 20 | **Curar** | Heal | Heals Wizard +1 HP and cures Wizard Toxic. |
| 21 | **Braço Forte** | Strong Arm | Arms Strong Arm for next melee strike. |
| 22 | **Abrir** | Open | Unlocks all `Lock`s in the Zone. |
| 23 | **Instante** | Instant | Skips the animal turn phase and `action_counter` decrement (you act again). |

### 3. Esfera de Permutação / Permutation Sphere (`24..=31`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 24 | **Curar** | Heal | Heals Wizard +1 HP and cures Wizard Toxic. |
| 25 | **Trocar** | Swap | Swap with another active artifact without discarding `Permutation Sphere`. |
| 26 | **O Tóxico** | Toxic | Poisons the swapped animal (1 dmg & turn skip every 5 actions). |
| 27 | **O Espelho** | The Mirror | Kills 1 random other living **foe** of the same species as the swapped animal. |
| 28 | **A Energia** | Energy | Recharges 1 random 0-charge wand from `wands[0..5]`. |
| 29 | **O Pilar** | The Pillar | Spawns an extra treasure behind **every** isolated wall bordering the **target's tile** (Wizard's landing tile, < 10 cap). |
| 30 | **Braço Forte** | Strong Arm | Arms Strong Arm for next melee strike. |
| 31 | **Cobrir Caro** | Expensive Cover | If you have ≥ 1 Gem, spends 1 Gem to **keep** `Permutation Sphere` at `active[0]` instead of discarding it. |

### 4. Estátua de Sapo / Frog Statue (`32..=39`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 32 | **Braço Forte** | Strong Arm | Arms Strong Arm for next melee strike. |
| 33 | **Opção de Fantasma** | Ghost Option | Can target and charm a hostile `Ghost`. |
| 34 | **Opção de Lagarto** | Lizard Option | Can target and charm a hostile `Lizard`. |
| 35 | **Galo Caro** | Expensive Rooster | Spend 1 `Gem` to target and charm a hostile `Rooster`. |
| 36 | **O Espelho** | The Mirror | Kills 1 random other living **foe** of the same species. |
| 37 | **Duplicar** | Duplicate | Spawns a friendly clone of the charmed target on a random open orthogonal neighbor. |
| 38 | **Urdidura do Tempo** | Time Warp | Warps the charmed original animal (plus any item on its tile) to the next Zone (with `37`, leaves the duplicate on the current board). |
| 39 | **A Energia** | Energy | Recharges 1 random 0-charge wand from `wands[0..5]`. |

### 5. Espantalho / Scarecrow (`40..=47`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 40 | **Ataca Camarão** | Attacks Shrimp | Scarecrow auto-attacks adjacent hostile `Shrimp` for 1 dmg each turn (independent of `41..=43`). |
| 41 | **Ataca Lagarto** | Attacks Lizard | Scarecrow auto-attacks adjacent hostile `Lizard` for 1 dmg each turn (independent of `40, 42, 43`). |
| 42 | **Ataca Sapo** | Attacks Frog | Scarecrow auto-attacks adjacent hostile `Frog` for 1 dmg each turn (independent of `40, 41, 43`). |
| 43 | **Ataca Galo** | Attacks Rooster | Scarecrow auto-attacks adjacent hostile `Rooster` for 1 dmg each turn (independent of `40..=42`). |
| 44 | **Urdidura do Tempo** | Time Warp | Surviving Scarecrow follows you into the next Zone, preserving its remaining HP. |
| 45 | **Explosão** | Explosion | When Scarecrow dies, deals 1 dmg to **all 8 Moore neighbors** — including the **Wizard**, friends, and diagonals! |
| 46 | **Tesouro** | Treasure | Spawns an extra treasure on the Scarecrow's tile **on placement** (< 10 cap; not on kill or death). |
| 47 | **Retaliação** | Retaliation | Deals 1 dmg back whenever a foe fires a **Streak Animal Wand** that hits a live Scarecrow (does not trigger on melee). |

### 6. Cogumelos / Mushrooms (`48..=55`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 48 | **Condutividade** | Conductivity | Flood-fill connects through walls and locks (without breaking locks). |
| 49 | **Conectar Caro** | Expensive Connect | Spend 1 `Gem` to target an empty tile (not Wizard/Scarecrow) adjacent to **≥ 2 animals**, bridging them into one group. |
| 50 | **O Tóxico** | Toxic | Poisons all hit animals (1 dmg & skip every 5 actions). |
| 51 | **Dormir** | Sleep | Puts all hit animals to sleep (immobilized immediately that turn). |
| 52 | **A Energia** | Energy | Recharges 1 random 0-charge wand from `wands[0..5]`. |
| 53 | **Tesouro de Cinco** | Treasure of Five | If **≥ 5 animals** are hit and `extra_treasures_spawned < 10`, spawns **all 5 treasures** on 5 randomly chosen hit-animal tiles (can overshoot 10, e.g. `7 → 12`!). |
| 54 | **Curar** | Heal | Connects **through the Wizard** to reach animals beyond, heals Wizard +1 HP (cures Toxic) and connected friends +1 HP; Wizard does **not** count toward `53`/`55` animal count (friends do). |
| 55 | **Tesouro de Um** | Treasure of One | If exactly **1 animal** is hit, spawns **2 extra treasures** (v1.10 rule; respects 10-cap, avoids Wizard tile). |

### 7. Casaco de Escape / Escape Cloak (`56..=63`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 56 | **Amuleto** | Amulet | Also activates when Wizard has **1 HP** with ≥ 1 adjacent foe. |
| 57 | **A Energia** | Energy | Recharges 1 random 0-charge wand from `wands[0..5]` on activation. |
| 58 | **Trocar** | Swap | Swap with another active artifact without discarding `Escape Cloak`. |
| 59 | **A Saída** | The Exit | Moves the Zone `Exit` door to the **nearest outer border** from Wizard's tile (works even from interior tiles; tie-break `W > E > N > S`). |
| 60 | **Cobrir Caro** | Expensive Cover | If you have ≥ 1 Gem, spends 1 Gem to **keep** `Escape Cloak` instead of discarding it. |
| 61 | **Dourado** | Golden | Each foe killed by Escape Cloak's reflection drops an extra treasure (< 10 cap). |
| 62 | **Curar** | Heal | Heals Wizard +1 HP and cures Wizard Toxic on activation. |
| 63 | **Braço Forte** | Strong Arm | Arms Strong Arm for next melee strike on activation. |

### 8. Varinha Pessoal / Personal Wand (`64..=71`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 64–67 | **Identificar** (×4) | Identify (×4) | Each reveals **+1 additional random slot** on `wands[5]` (up to all 5) when `Personal Wand` reaches `active[0]`. |
| 68–71 | **Poupança** (×4) | Savings (×4) | Each adds **+1 max charge** to `Personal Wand` (base `2`, up to `6` charges). |

### 9. Bastão Lixo / Trash Rod (`72..=79`)

| ID | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|
| 72 | **Curar** | Heal | Heals Wizard +1 HP and cures Wizard Toxic. |
| 73 | **Esquecer** | Forget | Re-rolls `wands[wiz.x].slots[wiz.y]` into a new **hidden** effect if currently revealed. |
| 74 | **A Saída** | The Exit | Moves Zone `Exit` door to the nearest outer border from Wizard (border or interior, `W > E > N > S`). |
| 75 | **Abrir** | Open | Unlocks all `Lock`s in the Zone. |
| 76 | **Braço Forte** | Strong Arm | Arms Strong Arm for next melee strike. |
| 77 | **Reciclar Caro** | Expensive Recycle | Consumes `Trash Rod`, restores your chosen discarded artifact to `active[0]`, and if you have ≥ 1 Gem spends 1 Gem to **also randomly restore a 2nd discarded artifact** into `active[1]`. |
| 78 | **Instante** | Instant | Skips the animal turn phase and `action_counter` decrement (you act again). |
| 79 | **Embaralhar** | Shuffle | Always starts **last** (`active[len - 1]`) at Game start. |

---

## 4. All 20 Streak Animal Upgrades (`0..=19`)

Unlocked at `min((streak + 1) / 5, 10)` across a 50-Game Streak (1 Wand + 1 Trait per species max; stripped by `Effect 25` *Esgotar*). Adjacent foes **melee before casting**; non-adjacent wand-holders cast in a priority pass before movement.

| ID | Category | Portuguese | English | Exact v1.10 Rule |
|---:|---|---|---|---|
| 0 | Wand | **Varinha com Ataque** | Wand with Attack | Fires beam hitting Wizard or live Scarecrow for 1 dmg. |
| 1 | Wand | **Varinha com Curar** | Wand with Heal | Off-LOS: fires in first direction hitting a **damaged ally** (`hp < max_hp`), healing **every actor on the beam** +1 HP (even Wizard!). |
| 2 | Wand | **Varinha com Tóxico** | Wand with Toxic | Poisons Wizard: deals 1 dmg every **10 actions** (persists across Zones; **cured by any Wizard heal**). |
| 3 | Wand | **Varinha com Camarão** | Wand with Shrimp | Off-LOS: fires in first direction whose beam end is empty, spawning a hostile 1-HP `Shrimp`. |
| 4 | Wand | **Varinha com Dormir** | Wand with Sleep | Puts Wizard to sleep for **5 automatic animal turns** (wakes immediately if Wizard takes damage). |
| 5 | Wand | **Varinha com Esquecer** | Wand with Forget | Re-rolls Wizard's standing slot `(wiz.x, wiz.y)` if revealed. |
| 6 | Wand | **Varinha com Raiz** | Wand with Root | Roots Wizard (cannot `Move` until casting any wand). |
| 7 | Wand | **Varinha com Teleporte** | Wand with Teleport | Randomly teleports every actor and item on its beam (1 RNG draw per entity). |
| 8 | Wand | **Varinha com Coleção** | Wand with Collection | Off-LOS: fires in first direction hitting ≥ 1 floor item, destroying all items on the beam (+1 HP to caster per `Potion`). |
| 9 | Wand | **Varinha Descarta Artefato** | Wand Discards Artifact | Discards your front `active[0]` Artifact. |
| 10 | Trait | **Fantasma quando morre** | Ghost when it dies | Spawns a hostile `Ghost` on death (skips spawn turn; immune to later slots of the same cast). |
| 11 | Trait | **Pode passar pelas paredes** | Can pass through walls | Moves and attacks through walls (still blocked by `Lock`s). |
| 12 | Trait | **Come cadáveres para curar** | Eats corpses to heal | At the **start of its turn**, if injured and already standing on blood: clears blood, heals +1 HP, and **skips attacking/moving** (takes priority over melee!). |
| 13 | Trait | **Os raios terminam aqui** | Beams stop here | Stops player beams on its tile (does *not* reveal `Short Beam`). |
| 14 | Trait | **Varinha continua pela parede** | Wand passes through walls | Its Streak Wand pierces walls. |
| 15 | Trait | **Primeiro golpe bate por dois** | First strike hits for two | First melee hit deals **2 dmg** instead of 1 (once per actor). |
| 16 | Trait | **Teleporte depois ataca** | Teleports after attacking | After melee-attacking Wizard, if still alive (even after `Protect`), teleports to a random empty tile. |
| 17 | Trait | **Mais carga de varinha** | Extra wand charge | Can cast its Streak Wand **twice** instead of once before draining. |
| 18 | Trait | **Tímido** | Shy | Runs normal BFS pathfinding, then refuses to step adjacent to Wizard. |
| 19 | Trait | **Persegue para próxima zona** | Follows to the next zone | If still alive when you exit the Zone, warps into the next Zone via `warped_actors`. |
