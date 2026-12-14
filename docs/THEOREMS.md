# Formal Mathematical Theorems & Quantitative Mastery Atlas for *Cinco Paus* v1.10 (`1.91`)

> **Reproducibility & Epistemic Standard:** Every constant, probability, information-gain measurement, and mechanical rule in this document is derived directly from the bit-for-bit Rust + PyO3 v1.10 (`1.91`) simulator (`cinco-core`, verified 100% against live `CincoPaus.app` v1.10 traces in `spec/traces/*.jsonl`) and computed reproducibly by [`scripts/analyze_theorems.py`](../scripts/analyze_theorems.py):
>
> ```bash
> .venv/bin/python scripts/analyze_theorems.py
> ```
>
> All terminology follows the strict v1.10 ontology (`Game`, `Zone`, `Wizard`, `Animal`, `Friend`/`Foe`, `Wand`, `Effect`, `Charge`, `Beam`, `Wall`/`Lock`, `Door`, `Item`, `Treasure`, `Artifact`, `Health`, `Action`, `Score`, `Streak`).

---

## Executive Summary of Headline Theorems

| # | Theorem | Key Quantitative Result (v1.10 Exact) | Practical Mastery Imperative |
|---:|---|---|---|
| **1** | **Effect Sampling & Positional Skew** | `HARDBAN` has **207** directed edges (`165` asymmetric); `SOFTBAN` has **44** (`22` asymmetric); `{18,24,36,37,38,39}` form a complete mutual $K_6$ clique. `ShrimpCocktail (5)` is **3.34×** more likely in `slot 0` (`2.17%`) than `slot 4` (`0.65%`); `LeftRoot (19)` is the single commonest effect (`13.61%`/wand, `3.38%` in `slot 4`). Under `Forget`/`sample_slot`, `Golden (39)` is possible **iff** `slot < 4` and `slots[4] ∈ GOLDEN_UNLOCK` (**31.11%** of wands; **0.00%** on the other 68.89%). | Expect conditional killers at the **top** of a `Wand` and utility/beam-modifiers at the **bottom**; revealing any 1 of the $K_6$ economy effects eliminates all 5 others on that `Wand`; never `Forget`-fish for `Golden` unless `slots[4]` is one of the 19 unlock effects (not `RoosterDeath`). |
| **2** | **Optimal Shannon EIG Scouting** | Safe-distance `Animal` blind-fire achieves **13.49 bits** (`92.3%` of board-optimal) at Turn 1 and **14.40 bits** (`91.5%`) mid-`Zone` with only `-0.092` mean HP delta. Among empty lanes, `Center (2,2)` (**10.82–11.17 bits**) and `Right-Wall L-Corner` (**10.61–10.78 bits**) strictly dominate a `Right-Wall 3-Wall Niche` (**9.31–9.51 bits**). | Refutes the fan-guide "always scout East 3-wall niches" heuristic: a 3-wall U-niche kills `Reflection`, `Build`, and `Thorns`, losing **1.27–1.30 bits** vs. an East L-corner. Shoot through `(2,2)` or down an East L-corner at full HP, and shoot South (`EarthHeal`) once wounded (`10.79 bits`, `-0.185` HP delta). |
| **3** | **Blind-Fire vs. Melee Crossover** | Exact phase transition at **3 HP** (`N = 50,000` casts/species): blind-fire loses expected HP vs. melee on `Shrimp` (`-0.71` HP), `Ghost` (`-0.64` HP), and `Lizard` (`-0.25` HP open / `-0.17` wall-backed), and **wins** on `Frog` (`+0.07` open / **`+0.17` wall-backed**) and `Rooster` (`+0.34` open / **`+0.42` wall-backed**, `0.00%` upward-polymorph risk). | **Always melee** Shrimps, Ghosts (unless corner-locked without `StrongRightArm`/`Sleep`), and 2-HP Lizards (unless Wizard is at `1 HP`, where blind-fire gives **56.9%–62.5%** survival vs. `0%` melee); **always blind-fire** Frogs and Roosters (preferring wall-backed or East-facing shots). |
| **4** | **Bipartite Parity Conservation** | Every 5×5 `Zone` graph is strictly bipartite under $(x+y)\bmod 2$. No move-only path can ever flip parity against a moving `Foe`. Exactly **46.49%** of Lizards & Frogs spawn on unfavorable even parity; across **1,258/1,258 (100.00%)** even-parity 1-on-1 duels, burning 1 dud `Charge` at distance 2 strictly saves **1.00 HP**. | Count $(x+y)\bmod 2$ before engaging any Lizard or Frog. On even parity, burn a dud `Charge` or non-instant `Artifact` at graph distance 2 to claim first strike, halving Lizard melee damage (`2 → 1` HP) and cutting Frog damage (`3 → 2` HP). |
| **5** | **10-Cap, `extra_deck` Variance & Gem Price** | Shuffled 5-bag `[X,1,2,3,4]` reduces 5-draw score variance by **5× (80%)** vs. i.i.d. ($\text{Var}=3.00$ vs. `15.00` at Stages 1–2; $\text{Var}=2.6875$ vs. `13.4375` at Stage 3). Asymptotic Stage-3 `Gem` floor = **`2.00` pts** → random `extra_deck` mean = **`2.25` pts** vs. deterministic `Chest` `Duplicate` = **`5.00` pts/cap-slot (`2.22×–2.50×`)**. | Never spend a `Zone`'s 10-`Treasure` hard cap on random drops before exhausting `Duplicate (24)` on a `Chest` (theoretical ceiling **+50 pts/`Zone`**). Defer excess Roosters/Chests across `Zone` exits via `TimeWarp (27)`. Card-count `extra_deck`: after 4 non-Chests, the 5th draw is a `Chest` with **100.00%** certainty. |
| **6** | **Procedural `Zone` 1–5 & `SecretZone` Atlas** | Across `60,000` `Zone`s (`10,000` each): **Zone 4** has the **shortest** optimal loot tour (`15.95` actions, `+8.05` Frog margin) because `3.98` shortcut `Lock`s collapse upon grabbing the `Key`; **Zone 2** (`18.40`, `9.60%` > 24 actions) and **Secret Room** (`19.56`, `14.03%` > 24 actions) are the true anti-stall traps. `ThePillar` peaks in Zone 3 (`86.07%`). | In Zone 4, fire `HiddenTreasure` **before** grabbing the `Key` (`5.10 → 2.61` 3-wall niches) and fire `ThePillar` **after** unlocking. In Zone 2 and the Secret Room, plan direct tours immediately or budget for the 24-action reinforcement Frog. |
| **7** | **Streak Meta & Post-v1.10 Artifacts** | Active upgrades = $\min(\lfloor(\text{streak}+1)/5\rfloor, 10)$. `Shrimp` & `Lizard` spawn **7.5×/`Game`** (`3.75×` `Rooster`'s `2.0×`). Any specific upgrade appears in **40.95%** of Streaks. `EatCorpses` skips adjacent melee; Wizard `Toxic` ticks every **10** actions & is cured by **any** heal; `WandHeal`/`WandShrimp`/`WandCollection` fire **off-LOS**; all **80/80** `Artifact` upgrades verified bit-for-bit. | Treat `Shrimp`/`Lizard` upgrades as `3.75×` higher priority than `Rooster`. Exploit `EatCorpses` priority by killing a nearby foe before engaging. Control your discarded pool so `TrashRod +77` (one-shot double-recycle for `1` `Gem`) deterministically recovers two top `Artifact`s; fire `Mushrooms +53` at `cap < 10` to overshoot the 10-cap (`9 → 14`)! |
| **8** | **v1.10 Myth-Busting Table** | **25 verified corrections** to community guides backed by **80 exact trace IDs** confirmed verbatim across **`2,003`** traces (`1,927 / 1,927` live parity suite). | Replace pre-v1.10 / folkloric heuristics (`Savings` cap = `6`, `Mushrooms +55` = `2` Treasures, `Mushrooms +53` crosses `7 → 12`, `TrashRod +77` double-recycles once, `LongHand +9` full-heals `Wizard` only, `Scarecrow +45` hits `Wizard` + diagonals, etc.). |

---

## Theorem 1 — Exact Effect Sampling Laws, Positional Skews & Deduction Matrix

Source: `crates/cinco-core/src/effect.rs` (`HARDBAN`, `SOFTBAN`, `GOLDEN_UNLOCK`, `max_cross_wand_copies`, `sample_slot`) and `crates/cinco-core/src/step.rs` (`generate_wand`).

### 1.1 Directed Compatibility Graph Topology (`HARDBAN` & `SOFTBAN`)

Let $V = \{0, 1, \dots, 49\}$ denote the 50 canonical `Effect`s. Within any 5-slot `Wand` $(e_0, e_1, e_2, e_3, e_4)$, two directed constraint graphs govern every ordered pair $(e_i, e_j)$ with $0 \le i < j \le 4$:

1. **Exact `HARDBAN` Graph $G_H = (V, E_H)$:** Contains exactly **$|E_H| = 207$ directed edges**, decomposing into **21 symmetric mutual-exclusion pairs** (`42` edges) and **165 strictly asymmetric ordering bans** (`HardBan(u, v) = true` while `HardBan(v, u) = false`).
2. **Exact `SOFTBAN` Graph $G_S = (V, E_S)$:** Contains exactly **$|E_S| = 44$ directed edges**, decomposing into **11 symmetric pairs** (`22` edges, including `Mask (6) <-> Sleep (22)`) and **22 strictly asymmetric edges**. Each matching edge draws a uniform $U \sim [0, 1)$ and rejects the candidate unless $U < \frac{1}{3}$ (multiplicative survival weight $\frac{1}{3}$ per active soft-ban partner). Two edges — `(21 → 23)` and `(27 → 23)` — are shadowed by `HARDBAN` yet still consume `MonkeyRng` draws without short-circuiting.
3. **Theorem 1.1 (The $K_6$ Treasure-Economy Clique):** The six economy/duplication effects
   $$\mathcal{C}_6 = \{18\text{ Energy},\; 24\text{ Duplicate},\; 36\text{ LostTreasure},\; 37\text{ HiddenTreasure},\; 38\text{ ThePillar},\; 39\text{ Golden}\}$$
   induce a **complete symmetric clique $K_6 \subset G_H$** (all $6 \times 5 = 30$ directed edges are present).

**Deductive Corollary 1.1:** *At most ONE effect from $\mathcal{C}_6$ can exist on any single `Wand`.* Revealing `Energy (18)` on a `Wand` immediately guarantees $0\%$ probability for `Duplicate (24)`, `LostTreasure (36)`, `HiddenTreasure (37)`, `ThePillar (38)`, and `Golden (39)` across all 4 remaining slots of that `Wand` (and vice versa).

### 1.2 Analytical Origin of Positional Skew & Exact 50-Effect Marginal Table

**Theorem 1.2 (Pool-Shrinkage vs. In-Degree Skew Law):** During sequential top-to-bottom `Wand` generation ($k = 0, 1, 2, 3, 4$), slot $k$ draws uniformly from the surviving eligible pool $\mathcal{P}_k$. Let $d_H^-(e)$ and $d_S^-(e)$ denote the in-degrees of $e$ in `HARDBAN` and `SOFTBAN`. For an effect $e$ with $d_H^-(e) = d_S^-(e) = 0$ (no incoming bans), $e$ is excluded at slot $k$ solely by self-duplication ($e \in \{e_0, \dots, e_{k-1}\}$), while $|\mathcal{P}_k|$ strictly shrinks as earlier slots eliminate their out-neighbors. Hence:
$$\mathbb{P}(e_k = e \mid e \notin \{e_0,\dots,e_{k-1}\}) = \mathbb{E}\!\left[\frac{1}{|\mathcal{P}_k|}\right] \quad \text{strictly increases with } k.$$
Conversely, for effects with large incoming ban degree $d_H^-(e) \ge 7$ (such as `Drain (25)` with $d_H^- = 16$, `TheMirror (28)` with $d_H^- = 15$, `ShrimpCocktail (5)` with $d_H^- = 11$, and conditional killers with $d_H^- = 7\text{–}9$), the cumulative survival factor $\prod_{i < k}(1 - \mathbb{P}(e_i \to_H e))$ decays exponentially faster than $1/|\mathcal{P}_k|$ grows, making them sharply **top-heavy**.

Exact Monte Carlo evaluation across **$N = 100{,}000$ fresh 5-`Wand` hands (`500,000` active `Wand`s)** in single-`Game` mode (`has_upgraded_animals = false`, so `Drain (25) = 0%`):

#### Extremes of Positional Skew

| Rank | Top-Heaviest Effects | Mean Slot $\bar{k}$ | `slot 0` | `slot 4` | Ratio $P_0 / P_4$ | $d_H^-$ | Bottom-Heaviest Effects | Mean Slot $\bar{k}$ | `slot 0` | `slot 4` | Ratio $P_4 / P_0$ | $d_H^-$ |
|---:|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|
| 1 | `#05` Shrimp Cocktail | **1.428** | 2.17% | 0.65% | **3.34×** | 11 | `#29` Additional | **2.593** | 0.00% | 2.87% | $\infty$ | 1 |
| 2 | `#28` The Mirror | **1.436** | 2.22% | 0.74% | **3.00×** | 15 | `#43` Short Beam | **2.256** | 1.99% | 3.33% | **1.67×** | 1 |
| 3 | `#39` Golden | **1.490** | 2.01% | 0.00% | $\infty$ | 5 | `#17` Strong Right Arm | **2.252** | 2.02% | 3.25% | **1.61×** | 0 |
| 4 | `#12` Odd and Even | **1.551** | 2.34% | 0.91% | **2.57×** | 9 | `#45` Protect | **2.246** | 1.95% | 3.20% | **1.64×** | 0 |
| 5 | `#11` Goliath | **1.603** | 2.16% | 0.98% | **2.20×** | 7 | `#46` Identify | **2.220** | 1.70% | 2.67% | **1.57×** | 0 |
| 6 | `#24` Duplicate | **1.614** | 1.87% | 0.91% | **2.05×** | 9 | `#01` Fire | **2.220** | 2.00% | 3.25% | **1.63×** | 0 |
| 7 | `#08` Frog Death | **1.641** | 2.31% | 1.22% | **1.89×** | 8 | `#32` The Exit | **2.219** | 1.71% | 2.63% | **1.54×** | 0 |
| 8 | `#14` Blood | **1.682** | 2.33% | 1.23% | **1.89×** | 8 | `#02` Debris | **2.215** | 2.01% | 3.09% | **1.54×** | 0 |
| 9 | `#13` Exact Target | **1.684** | 2.33% | 1.20% | **1.94×** | 8 | `#19` Left Root | **2.213** | 2.13% | 3.38% | **1.59×** | 0 |
| 10 | `#07` Lizard Death | **1.709** | 2.12% | 1.20% | **1.77×** | 8 | `#31` Demolition | **2.205** | 2.19% | 3.26% | **1.49×** | 0 |

#### Exact Marginal Probability Table for All 50 Effects ($N = 500{,}000$ Active `Wand`s)

| ID | Effect (EN) | `slot 0` | `slot 1` | `slot 2` | `slot 3` | `slot 4` | $P(e \in W)$ | $\mathbb{E}[\text{copies/hand}]$ | $\bar{k}$ | Cap | $d_H^-$ | $d_H^+$ |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | Attack | 2.12% | 1.79% | 1.65% | 1.31% | 1.26% | 8.13% | 0.407 | 1.731 | 3 | 7 | 12 |
| 1 | Fire | 2.00% | 2.39% | 2.76% | 2.80% | 3.25% | 13.21% | 0.660 | 2.220 | 2 | 0 | 2 |
| 2 | Debris | 2.01% | 2.23% | 2.79% | 2.86% | 3.09% | 12.98% | 0.649 | 2.215 | 2 | 0 | 0 |
| 3 | Explosion | 2.11% | 2.33% | 2.39% | 2.43% | 2.38% | 11.63% | 0.582 | 2.055 | 2 | 2 | 1 |
| 4 | Password | 1.76% | 1.57% | 1.41% | 1.27% | 1.01% | 7.02% | 0.351 | 1.743 | 1 | 7 | 11 |
| 5 | Shrimp Cocktail | 2.17% | 1.91% | 1.32% | 0.94% | 0.65% | 7.00% | 0.350 | 1.428 | 2 | 11 | 2 |
| 6 | Mask | 2.40% | 2.14% | 1.75% | 1.57% | 1.54% | 9.41% | 0.471 | 1.757 | 2 | 5 | 1 |
| 7 | Lizard Death | 2.12% | 1.73% | 1.49% | 1.30% | 1.20% | 7.85% | 0.392 | 1.709 | 2 | 8 | 2 |
| 8 | Frog Death | 2.31% | 1.94% | 1.71% | 1.14% | 1.22% | 8.31% | 0.416 | 1.641 | 2 | 8 | 2 |
| 9 | Rooster Death | 1.73% | 1.53% | 1.38% | 1.22% | 1.11% | 6.96% | 0.348 | 1.778 | 1 | 8 | 2 |
| 10 | Finish Off | 2.10% | 1.86% | 1.61% | 1.39% | 1.20% | 8.15% | 0.408 | 1.721 | 2 | 7 | 3 |
| 11 | Goliath | 2.16% | 1.72% | 1.35% | 1.15% | 0.98% | 7.36% | 0.368 | 1.603 | 2 | 7 | 2 |
| 12 | Odd and Even | 2.34% | 1.83% | 1.27% | 1.27% | 0.91% | 7.61% | 0.381 | 1.551 | 2 | 9 | 4 |
| 13 | Exact Target | 2.33% | 1.68% | 1.56% | 1.36% | 1.20% | 8.13% | 0.407 | 1.684 | 2 | 8 | 3 |
| 14 | Blood | 2.33% | 1.74% | 1.66% | 1.31% | 1.23% | 8.27% | 0.414 | 1.682 | 2 | 8 | 3 |
| 15 | New Shrimp | 2.15% | 2.20% | 2.44% | 2.73% | 2.65% | 12.18% | 0.609 | 2.125 | 2 | 1 | 3 |
| 16 | Earth Heal | 2.17% | 2.45% | 2.60% | 2.81% | 3.12% | 13.15% | 0.657 | 2.172 | 2 | 0 | 0 |
| 17 | Strong Right Arm | 2.02% | 2.08% | 2.75% | 2.88% | 3.25% | 12.98% | 0.649 | 2.252 | 2 | 0 | 0 |
| 18 | Energy | 2.09% | 1.99% | 1.67% | 1.81% | 1.93% | 9.49% | 0.475 | 1.947 | 2 | 5 | 5 |
| 19 | Left Root | 2.13% | 2.55% | 2.60% | 2.96% | 3.38% | **13.61%** | 0.681 | 2.213 | 2 | 0 | 0 |
| 20 | Teleport | 2.29% | 2.45% | 2.51% | 2.44% | 2.48% | 12.17% | 0.609 | 2.030 | 2 | 1 | 2 |
| 21 | Teleport Other | 2.26% | 2.10% | 1.77% | 1.63% | 1.55% | 9.30% | 0.465 | 1.796 | 2 | 6 | 22 |
| 22 | Sleep | 2.23% | 2.16% | 2.03% | 2.21% | 2.23% | 10.86% | 0.543 | 2.005 | 2 | 2 | 14 |
| 23 | Polymorph | 2.34% | 2.03% | 1.90% | 1.75% | 1.85% | 9.87% | 0.494 | 1.873 | 2 | 5 | 12 |
| 24 | Duplicate | 1.87% | 1.50% | 1.14% | 0.95% | 0.91% | **6.37%** | 0.319 | 1.614 | 1 | 9 | 6 |
| 25 | Drain *(Streak 5+)* | 0.00% | 0.00% | 0.00% | 0.00% | 0.00% | 0.00% | 0.000 | — | 1 | 16 | 1 |
| 26 | Toxic | 2.19% | 2.14% | 2.30% | 2.28% | 2.62% | 11.52% | 0.576 | 2.086 | 2 | 3 | 13 |
| 27 | Time Warp | 1.70% | 1.78% | 1.66% | 1.64% | 1.64% | 8.41% | 0.421 | 1.968 | 1 | 5 | 22 |
| 28 | The Mirror | 2.22% | 1.60% | 1.13% | 0.86% | 0.74% | 6.56% | 0.328 | 1.436 | 2 | 15 | 0 |
| 29 | Additional | **0.00%** | 2.28% | 2.58% | 2.78% | 2.87% | 10.52% | 0.526 | 2.593 | 2 | 1 | 0 |
| 30 | Build | 2.12% | 2.29% | 2.49% | 2.71% | 3.12% | 12.73% | 0.636 | 2.189 | 2 | 0 | 0 |
| 31 | Demolition | 2.19% | 2.26% | 2.69% | 2.85% | 3.26% | 13.25% | 0.663 | 2.205 | 2 | 0 | 1 |
| 32 | The Exit | 1.71% | 1.81% | 2.28% | 2.32% | 2.63% | 10.75% | 0.538 | 2.219 | 1 | 0 | 0 |
| 33 | Thorns | 1.74% | 1.84% | 2.12% | 2.21% | 2.38% | 10.29% | 0.514 | 2.160 | 1 | 0 | 2 |
| 34 | Savings | 2.19% | 2.35% | 2.71% | 3.22% | 3.07% | 13.54% | 0.677 | 2.194 | 2 | 0 | 0 |
| 35 | Collection | 2.13% | 2.00% | 1.60% | 1.86% | 1.49% | 9.08% | 0.454 | 1.844 | 2 | 6 | 1 |
| 36 | Lost Treasure | 2.16% | 2.16% | 1.95% | 1.81% | 1.63% | 9.71% | 0.485 | 1.855 | 2 | 5 | 9 |
| 37 | Hidden Treasure | 2.08% | 2.16% | 2.03% | 1.89% | 1.60% | 9.76% | 0.488 | 1.874 | 2 | 5 | 9 |
| 38 | The Pillar | 2.10% | 2.07% | 1.96% | 1.80% | 1.71% | 9.66% | 0.483 | 1.892 | 2 | 6 | 6 |
| 39 | Golden | 2.01% | 2.32% | 1.98% | 2.06% | **0.00%** | 8.37% | 0.419 | 1.490 | 2 | 5 | 6 |
| 40 | Penetration | 2.31% | 2.37% | 2.60% | 2.90% | 2.83% | 13.01% | 0.650 | 2.121 | 2 | 1 | 1 |
| 41 | Wrap | 2.11% | 2.19% | 2.69% | 2.60% | 2.89% | 12.49% | 0.624 | 2.158 | 2 | 1 | 1 |
| 42 | Reflection | 2.08% | 2.19% | 2.46% | 2.41% | 2.52% | 11.65% | 0.583 | 2.094 | 2 | 2 | 2 |
| 43 | Short Beam | 1.99% | 2.21% | 2.40% | 2.78% | 3.33% | 12.71% | 0.635 | 2.256 | 2 | 1 | 1 |
| 44 | Instant | 2.11% | 2.40% | 2.70% | 2.90% | 3.08% | 13.19% | 0.660 | 2.184 | 2 | 0 | 1 |
| 45 | Protect | 1.95% | 2.21% | 2.49% | 2.82% | 3.20% | 12.67% | 0.633 | 2.246 | 2 | 0 | 0 |
| 46 | Identify | 1.70% | 1.91% | 1.99% | 2.30% | 2.67% | 10.58% | 0.529 | 2.220 | 1 | 0 | 1 |
| 47 | Forget | 1.80% | 1.80% | 1.97% | 2.15% | 2.24% | 9.96% | 0.498 | 2.125 | 1 | 1 | 0 |
| 48 | Expensive Kill | 2.05% | 2.06% | 2.10% | 1.98% | 1.69% | 9.88% | 0.494 | 1.918 | 2 | 4 | 14 |
| 49 | The Earthquake | 1.81% | 1.71% | 1.60% | 1.40% | 1.19% | 7.71% | 0.386 | 1.798 | 1 | 6 | 2 |

Notice the `2.14×` spread between the rarest active effect (`Duplicate`, `6.37%`/wand, `0.319`/hand) and the commonest (`LeftRoot`, `13.61%`/wand, `0.681`/hand).

### 1.3 Strongest Asymmetric Ordering Laws & Empirical Posterior Lifts

Define the directed co-occurrence lift for ordered pairs $(i < j)$ as:
$$L(v \prec u) = \frac{\mathbb{P}(\exists\, i < j : e_i = v,\; e_j = u)}{\sum_{0 \le i < j \le 4} \mathbb{P}(e_i = v)\,\mathbb{P}(e_j = u)}.$$
Whenever `HardBan(u, v)` is strictly asymmetric, $L(u \prec v) = 0$ identically, while probability mass concentrates in the reverse order $(v \prec u)$:

| Forbidden Order (`u ≺ v`, $L = 0$) | Permitted Reverse (`v ≺ u`) | Reverse Lift $L(v \prec u)$ | Tactical Deduction When Revealing `u` in `slot 0` |
|---|---|---:|---|
| `#35` Collection $\not\prec$ `#24` Duplicate | Duplicate $\prec$ Collection | **2.028×** | Rules out `Duplicate` below `Collection` (no copy-after-collect). |
| `#36` Lost Treasure $\not\prec$ `#21` Teleport Other | Teleport Other $\prec$ Lost Treasure | **1.946×** | Rules out `TeleportOther` & `TimeWarp` below `LostTreasure`. |
| `#10` Finish Off $\not\prec$ `#04` Password | Password $\prec$ Finish Off | **1.840×** | `FinishOff` bans `Password` below it, whereas `Password` allows `FinishOff` below it! |
| `#05` Shrimp Cocktail $\not\prec$ `#28` The Mirror | The Mirror $\prec$ Shrimp Cocktail | **1.813×** | All 10 conditional killers ban `TheMirror` & `Drain` below them. |
| `#48` Expensive Kill $\not\prec$ `#00` Attack | Attack $\prec$ Expensive Kill | **1.808×** | `ExpensiveKill` bans **14** killers/damage effects below it (`0,4,5,7..14,25,28,49`). |
| `#37` Hidden Treasure $\not\prec$ `#27` Time Warp | Time Warp $\prec$ Hidden Treasure | **1.763×** | `HiddenTreasure` bans `TeleportOther`, `TimeWarp`, `Polymorph`, `Collection` + $K_6$. |
| `#27` Time Warp $\not\prec$ `#24` Duplicate | Duplicate $\prec$ Time Warp | **1.721×** | **`TimeWarp (27)` & `TeleportOther (21)` each ban 22 effects below them!** |
| `#01` Fire $\not\prec$ `#21` Teleport Other | Teleport Other $\prec$ Fire | **1.702×** | `Fire (1)` and `Thorns (33)` ban both movers-away (`21`, `27`) below them. |
| `#24` Duplicate $\not\prec$ `#26` Toxic | Toxic $\prec$ Duplicate | **1.686×** | `Duplicate` bans `Toxic` below it (and soft-bans **15** killers below it at $\frac{1}{3}$!). |
| `#27` Time Warp $\not\prec$ `#00` Attack | Attack $\prec$ Time Warp | **1.654×** | Revealing `TimeWarp` or `TeleportOther` in `slot 0` guarantees **zero** direct beam killers anywhere below it! |

### 1.4 Theorem 1.3 — The `Golden (39)` Terminal-Slot Law (Exact Proof)

**Statement:** In Michael Brough's official v1.10 slot-replacement routine `sample_slot(rng, slots, y, has_upgraded)` (used by `Forget (47)`, `Haruspex` Upgrade `2`, `TrashRod` Upgrade `73`, and `AnimalUpgrade::WandForget`, verified `1,406/1,406` in `spec/traces/wand_sampling.jsonl`: `wand_o38_g2_w1_k00`, `wand_o38_g3_w1_k00`, `wand_o38_g4_w1_k00`), `Golden (39)` enters the candidate pool **if and only if**:
$$(y < 4) \;\land\; \bigl(\text{slots}[4] \in \mathcal{G}\bigr),$$
where $|\mathcal{G}| = 19$ is the exact set of non-Rooster damage/kill effects:
$$\mathcal{G} = \{0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 26, 28, 29, 33, 48, 49\},$$
notably **excluding** `RoosterDeath (9)` (because Roosters already drop a `Treasure` on death).

**Proof:** In the v1.10 candidate loop for `cand = 39`, the official engine initializes `allow_golden = false` and loops `for i = y + 1 .. 4`, **overwriting** `allow_golden = (slots[i] in G)` on every iteration rather than OR-ing it (`effect.rs:359`). When $y = 4$, the loop executes 0 times so `allow_golden = false`. When $y < 4$, the final iteration $i = 4$ unconditionally overwrites all earlier iterations $i \in \{y+1, \dots, 3\}$, so `allow_golden` reduces identically to $\mathbb{I}[\text{slots}[4] \in \mathcal{G}]$. $\blacksquare$

**Quantitative Impact (Interacting with Theorem 1.2!):** Naive counting predicts $|\mathcal{G}| / 49 = 38.78\%$ eligibility. Because 13 of the 19 effects in $\mathcal{G}$ are **top-heavy** killers filtered out of `slot 4`, exact evaluation over fresh `Wand`s shows only **`31.11%`** of `Wand`s actually satisfy $\text{slots}[4] \in \mathcal{G}$! On the other **`68.89%`** of `Wand`s, `Forget` / `Haruspex +2` has **strictly `0.000%` probability** of rolling `Golden (39)` on any slot. Given $\text{slots}[4] \in \mathcal{G}$ and no conflicting $K_6$ partner, exact `sample_slot` probabilities of rolling `Golden (39)` are:

| Re-rolled Slot $y$ | `slot 0` | `slot 1` | `slot 2` | `slot 3` | `slot 4` |
|---|---:|---:|---:|---:|---:|
| $\mathbb{P}(\text{roll } 39 \mid \text{slots}[4] \in \mathcal{G})$ | **1.730%** | **1.792%** | **1.813%** | **1.864%** | **0.000%** |
| $\mathbb{P}(\text{roll } 39 \mid \text{slots}[4] \notin \mathcal{G})$ | **0.000%** | **0.000%** | **0.000%** | **0.000%** | **0.000%** |

*(Note: During fresh sequential `Game` generation in `step.rs::generate_wand`, slots are sampled top-to-bottom `0 → 4`, so `slots[4]` is not yet fixed and `Golden` is simply excluded from `slot 4`, giving `[2.008%, 2.317%, 1.984%, 2.062%, 0.000%]` = `8.372%`/wand.)*

**Deductive Corollary 1.2 (Human `Forget`-Fishing Rule):** Never spend `Forget (47)` or `Haruspex` Upgrade `2` fishing for `Golden (39)` on `slot 4`, nor on `slots 0..3` when `slots[4]` is already revealed outside $\mathcal{G}$ (including `RoosterDeath (9)`, `Instant (44)`, `Savings (34)`, `Protect (45)`, or `Build (30)`), even if `slots[0..3]` already contain `Attack (0)`!

### 1.5 Theorem 1.4 — Cross-Wand Exclusion & Sequential Wand-Index Drift

Across the 5 active `Wand`s (`wands[0..5]`), `max_cross_wand_copies(e)` (`effect.rs:324`) imposes exact hand-wide caps:
- **Cap `1` (10 unique effects):** `{4 Password, 9 RoosterDeath, 24 Duplicate, 25 Drain, 27 TimeWarp, 32 TheExit, 33 Thorns, 46 Identify, 47 Forget, 49 TheEarthquake}`.
- **Cap `3` (1 effect):** `{0 Attack}`.
- **Cap `2` (39 effects):** all remaining effects.

1. **Exact Cross-Wand Bayes Factor Shift:** Revealing a cap-`1` effect $u$ on active `Wand` $w$ multiplies its posterior on every unrevealed slot of the other 4 active `Wand`s by **Bayes factor $0$** (`P = 0.000%`), while scaling every remaining eligible effect's per-slot posterior on `w' ≠ w` by a mean factor of **`1.0169×`** (`+1.69%` relative lift per excluded unique effect; stacking to `+10%–16%` when multiple unique or doubled cap-`2` effects are ruled out). Similarly, revealing **2** copies of any cap-`2` effect (e.g., two `Instant (44)`s or two `LostTreasure (36)`s) zeroes it on the remaining 3 active `Wand`s.
2. **Hand Presence Probabilities of the 9 Single-`Game` Unique Effects:** `TheExit (32)` (`53.76%`), `Identify (46)` (`52.91%`), `Thorns (33)` (`51.43%`), `Forget (47)` (`49.80%`), `TimeWarp (27)` (`42.05%`), `TheEarthquake (49)` (`38.57%`), `Password (4)` (`35.08%`), `RoosterDeath (9)` (`34.82%`), `Duplicate (24)` (`31.86%`).
3. **Sequential `Wand`-Column Drift (`w0 → w4`):** Because `step.rs::generate_wand` generates `wands[0..5]` sequentially with a shared accumulator, cap-`1` effects deplete as $w$ increases: mean per-`Wand` presence of a cap-`1` effect drops by **`28.6%` relatively** from **`10.175%` in `Wand 0`** down to **`7.266%` in `Wand 4`** (`[10.18, 9.44, 8.65, 7.83, 7.27]%`), while cap-`2` effects rise (`[10.28, 10.44, 10.62, 10.79, 10.92]%`) and `Attack (0)` rises from **`7.48%` (`Wand 0`)** to **`8.61%` (`Wand 4`)**.
4. **Independence Exception (`PersonalWand` & `Forget`):** `wands[5]` (*Varinha Pessoal*, `Artifact 8`) is generated with `cross_counts = None` (`step.rs:1836`), and `Forget (47)` (`sample_slot`) ignores other `Wand`s (`wand_ctrl_other_wands_*`). Thus revealing `TimeWarp (27)` or `Duplicate (24)` on `wands[0..5]` does **not** exclude a second copy on `PersonalWand` or via `Forget`!

---

## Theorem 2 — Information-Theoretic Optimal Scouting (Shannon EIG vs. Fan Heuristics)

Let $\mathcal{B}$ be the exact Bayesian belief state over all 25 active `Wand` slots (`SingleEnv.slot_beliefs()`, `belief.rs`), with total Shannon entropy:
$$H(\mathcal{B}) = -\sum_{w=0}^{4}\sum_{s=0}^{4}\sum_{e=0}^{49} p_{w,s}(e)\log_2 p_{w,s}(e) \quad (\text{initial } H_0 = 140.070\text{ bits}).$$
The **Expected Information Gain (EIG)** of a legal `Cast` action $a$ on board $B$ is:
$$\text{EIG}(a \mid B) = H(\mathcal{B}) - \mathbb{E}_{W \sim \text{Prior}}\!\left[H\!\left(\mathcal{B}'(B, a, W)\right)\right] = \underbrace{\mathbb{E}[\Delta H \mid \text{rev} \ge 1]\,\mathbb{P}(\text{rev} \ge 1)}_{\text{positive reveal + HardBan cascade}} + \underbrace{\mathbb{E}[\Delta H \mid \text{rev} = 0]\,\mathbb{P}(\text{rev} = 0)}_{\text{pure negative-evidence dud gain}}.$$

Across **$N = 500$ freshly generated `Zone`s** (`100` each across `Zone 1..=5`, Monte Carlo prior-averaged over independent true-prior `Wand`s per shot):

- **Turn-1 Spawn Choice (`HP = 5`, all `Wand`s charged):** Choosing the EIG-optimal legal `Cast` direction on Turn 1 yields **`10.851 bits`** vs. **`9.942 bits`** for a random legal direction (**`+0.909 bits`** gain on Turn 1 alone; by `Zone 1..5`: `[11.875, 10.358, 10.946, 10.310, 10.767]` bits — highest in open `Zone 1` where beams traverse more tiles and `Animal`s).

### Exact Scouting Pattern Benchmark (Two Operational Regimes)

- **Regime 1 (`R1`, Fresh `Zone` Turn 1):** `Wizard HP = 5`, all 5 `Wand`s at `1` `Charge`, `gems = 0`.
- **Regime 2 (`R2`, Mid-`Zone` Scout State):** `Wizard HP = 4`, target-column `Wand` at `0` `Charge`s (so `Energy` can trigger), `gems = 1` (so `ExpensiveKill` can trigger).

| Canonical Scouting Pattern | `R1` EIG (bits) | `R1` % Opt | `R1` Dud IG | `R1` $\mathbb{E}[\Delta\text{HP}]$ | `R2` EIG (bits) | `R2` % Opt | `R2` Dud IG | `R2` $\mathbb{E}[\Delta\text{HP}]$ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Board-Optimal Shot** | **14.626** | 100.0% | 3.036 b | -0.448 | **15.761** | 100.0% | 3.300 b | -0.357 |
| **Blind-Fire Adjacent `Animal`** | **14.073** | 96.3% | 3.067 b | -0.558 | **15.111** | 95.9% | 3.476 b | -0.442 |
| **Center `(2,2)` + `Animal`** | **13.949** | 94.6% | 3.029 b | -0.298 | **14.851** | 93.6% | 3.306 b | -0.217 |
| **Blind-Fire `Animal` (Any Range)** | **13.486** | **92.3%** | **2.773 b** | **-0.175** | **14.402** | **91.5%** | **3.049 b** | **-0.092** |
| **Center `(2,2)` Empty Lane** | **10.822** | 75.5% | 1.929 b | -0.359 | **11.168** | 72.3% | 1.966 b | -0.311 |
| **Bottom-Wall Heal (South)** | 9.809 | 67.2% | 1.601 b | -0.336 | **10.794** | **68.7%** | 1.767 b | **-0.185** |
| **Right-Wall L-Corner (East)** | **10.606** | 72.8% | 1.790 b | -0.324 | **10.776** | 68.3% | 1.787 b | -0.319 |
| **Right-Wall Open (East)** | 10.514 | 72.4% | 1.780 b | -0.346 | 10.597 | 67.6% | 1.776 b | -0.340 |
| **Isolated Pillar Wall (Empty)** | 10.273 | 70.5% | 1.650 b | -0.353 | 10.536 | 66.6% | 1.645 b | -0.345 |
| **Left-Wall Root (West)** | 10.298 | 70.9% | 1.763 b | -0.435 | 10.503 | 67.1% | 1.765 b | -0.435 |
| **Generic Open Lane (Empty)** | 9.882 | 67.8% | 1.603 b | -0.263 | 10.409 | 66.3% | 1.710 b | -0.200 |
| **Top-Wall Energy (North)** | 9.831 | 67.5% | 1.571 b | -0.297 | 10.399 | 66.3% | 1.750 b | -0.291 |
| **Any 3-Wall Niche (Empty)** | 9.144 | 63.2% | 1.457 b | -0.299 | 9.645 | 61.9% | 1.538 b | -0.258 |
| **Right-Wall 3-Wall Niche (East)** | **9.311** | **64.3%** | 1.573 b | -0.354 | **9.509** | **61.3%** | 1.589 b | -0.335 |

### Three Core Information-Theoretic Discoveries

1. **The Safe-Range `Animal` Pareto Dominance Law:** Firing an unrevealed `Wand` down a corridor at a non-adjacent `Animal` (`blind_fire_animal`) strictly dominates **every** empty-lane scout on **both** axes simultaneously: **`+2.66` to `+3.23` extra bits** (`13.49–14.40` bits vs. `10.82–11.17` bits) AND **less HP lost** (`-0.092` to `-0.175` vs. `-0.185` to `-0.435`), because even a complete dud collapses **`2.77–3.05 bits`** of negative evidence (ruling out `Attack`, `Sleep`, `Polymorph`, `Toxic`, `TimeWarp`, species death, `ShortBeam`, `TheMirror`, etc.), while hits actively neutralize incoming threats!
2. **Exact Refutation of the "East 3-Wall Niche" Fan Heuristic (The L-Corner Theorem):** Community guides frequently recommend firing into a 3-wall niche on the East wall to test `StrongRightArm (17)` + `HiddenTreasure (37)`. Quantitatively, `Right-Wall 3-Wall Niche` (`9.31` / `9.51` bits) loses **`1.27–1.30 bits`** compared to a `Right-Wall L-Corner` (`10.61` / `10.78` bits) — and even adding a perfect human oracle's manual dud elimination of `HiddenTreasure (37)` (which `belief.rs` conservatively omits) adds at most $5(\log_2 40 - \log_2 39) \approx +0.18$ bits on duds, leaving a **net `> 1.1` bit deficit**. The geometric proof is immediate:
   - A 3-wall niche is a **U-dead-end** (0 perpendicular open edges), so `Reflection (42)` (`11.65%`) can **never** trigger!
   - A 1-tile 3-wall niche forbids `Build (30)` (`12.73%`, since walling off the niche disconnects it) and contains zero 0-wall tiles for `Thorns (33)` (`10.29%`).
   - Thus a short 3-wall niche sacrifices **`34.67%`** of combined trigger mass (`42 + 30 + 33`) solely to probe `HiddenTreasure (37)` (`9.76%`).
   - **Optimal Synthesis:** Only target a 3-wall East niche when firing from **2+ tiles back** along a corridor that passes through at least one 0-wall tile (`Thorns`) with a non-disconnecting front edge (`Build`). Otherwise, fire down an open lane through **`(2,2)`** or into an **East L-corner**!
3. **State-Gated Directional Value (`R1 → R2`):** At `HP = 5` with full `Charge`s (`R1`), shooting South (`EarthHeal`) or North (`Energy`) yields **zero** extra information (`9.81` / `9.83` bits vs. `9.88` generic). Once wounded (`HP < 5`), **South (`Bottom-Wall Heal`)** jumps by **`+0.985 bits`** (`9.809 → 10.794`) while improving expected HP delta by **`+0.151 HP`** (`-0.336 → -0.185`) — making it the #1 safest empty-lane scout!

---

## Theorem 3 — Exact Blind-Fire vs. Melee Risk-Reward Theorem

Using compiled Rust `SingleEnv`, we simulate **$N = 50{,}000$ independent fresh-prior `Wand` casts** point-blank (distance 1, off-center row `y = 1` so `TheEarthquake` does not artificially distort generic corridors) against each of the 5 `Animal` species in two canonical geometries:
- **Open Point-Blank (East):** `Wizard (1, 1)` fires East at `Animal (2, 1)` with empty tiles `(3, 1), (4, 1)` behind it (`HP = 5`, plus `HP = 4` sensitivity check over `N = 25,000` casts).
- **Wall-Backed Point-Blank:** `Wizard (1, 1)` fires East at `Animal (2, 1)` with a solid `Wall` immediately behind the `Animal` (`v_walls[3][1] = 1`), so unmodified beams terminate **on** `(2, 1)` — activating both `ExactTarget (13)` and point-blank `Explosion (3)` self-damage!

### 3.1 Exact Risk-Reward Matrix ($N = 50{,}000$ Casts / Species)

#### Geometry A: Open Point-Blank (`Wizard (1,1) → Animal (2,1) → (4,1)`, `HP = 5`)

| Species (HP) | 1-Cast Kill | Dmg $\ge 1$ | Safe Turn (`0` HP lost) | Pure Dud | Catastrophic Backfire | Breakdown (`Expl / Dup / NewShr / Poly+`) | $\mathbb{E}[\text{T1 HP Loss}]$ | $\mathbb{E}[\text{Total Enc. HP}]$ | Melee Cost | **Net HP Saved** |
|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
| **Shrimp (1)** | 19.82% | 21.35% | 62.58% | 22.96% | 22.92% | `0.00 / 5.96 / 11.19 / 6.66%` | 0.380 | 0.712 | 0 | **-0.712** |
| **Ghost (1)** | 19.13% | 20.59% | 67.64% | 19.13% | 22.73% | `0.00 / 5.96 / 11.19 / 6.44%` | 0.329 | 0.639 | 0 | **-0.639** |
| **Lizard (2)** | 11.69% | 26.26% | 62.49% | 19.68% | 21.99% | `0.00 / 6.08 / 11.12 / 4.99%` | 0.387 | 1.255 | 1 | **-0.255** |
| **Frog (3)** | 11.33% | 26.77% | 62.67% | 19.56% | 19.65% | `0.00 / 6.04 / 11.13 / 2.22%` | 0.386 | **1.928** | 2 | **+0.072** |
| **Rooster (4)** | 10.10% | 25.61% | 62.04% | 19.95% | 18.10% | `0.00 / 6.32 / 11.14 / 0.00%` | 0.392 | **2.664** | 3 | **+0.336** |

*(At wounded `HP = 4` (`N = 25,000`), `ShrimpCocktail (5)` activates on Shrimps, raising Shrimp 1-cast kill from `19.82% → 25.21%` and lowering `E[T1 HP Loss]` to `0.279`, yet net encounter cost vs. melee remains sharply negative at **`-0.604 HP`**; all other species change by `< 0.01 HP`.)*

#### Geometry B: Wall-Backed Point-Blank (`Wizard (1,1) → Animal (2,1) | Wall`, `HP = 5`)

| Species (HP) | 1-Cast Kill | Dmg $\ge 1$ | Safe Turn (`0` HP lost) | Pure Dud | Catastrophic Backfire | Breakdown (`Expl / Dup / NewShr / Poly+`) | $\mathbb{E}[\text{T1 HP Loss}]$ | $\mathbb{E}[\text{Total Enc. HP}]$ | Melee Cost | **Net HP Saved** |
|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
| **Shrimp (1)** | 30.27% | 31.75% | 57.08% | 23.63% | 24.54% | `10.63 / 5.55 / 3.88 / 6.18%` | 0.432 | 0.641 | 0 | **-0.641** |
| **Ghost (1)** | 29.58% | 31.01% | 61.81% | 19.78% | 24.30% | `10.64 / 5.56 / 3.87 / 5.92%` | 0.385 | 0.579 | 0 | **-0.579** |
| **Lizard (2)** | 18.08% | 36.01% | 56.86% | 20.39% | 23.05% | `10.63 / 5.89 / 3.38 / 4.69%` | 0.470 | 1.167 | 1 | **-0.167** |
| **Frog (3)** | 17.02% | 36.53% | 57.12% | 20.19% | 20.79% | `10.62 / 5.86 / 3.30 / 2.09%` | 0.472 | **1.835** | 2 | **+0.165** |
| **Rooster (4)** | 15.74% | 35.26% | 56.27% | 20.85% | 19.27% | `10.62 / 6.32 / 3.21 / 0.00%` | 0.479 | **2.581** | 3 | **+0.419** |

*(Why does `NewShrimp` still occur `3.2%–3.9%` in Wall-Backed Point-Blank? Either `Penetration (40)` pierces the wall behind the Animal, or an earlier-slot kill clears `(2, 1)` before `NewShrimp (15)` checks `actor_at(end)`! Also note directional modifiers: firing **West** adds a **`13.61%`** `LeftRoot (19)` backfire whenever another `Wand` has a `Charge`.)*

### 3.2 Crisp Decision Rule by Species & Wizard HP

1. **`Shrimp (1 HP)` → ALWAYS MELEE** (`0` HP lost vs. `0.60–0.71` HP expected blind-fire loss + 1 `Charge`).
2. **`Ghost (1 HP)` → NEVER BLIND-FIRE AT POINT-BLANK** (unless `Mask` or a direct kill is revealed):
   - **Normal awake non-cornered Ghost:** Melee bumps chase it (`0` HP lost) until cornered, then kills in 1 hit (`0` HP lost).
   - **`StrongRightArm (17)` Override (`fan_quirks: c5a`):** Armed `StrongRightArm` **bypasses Ghost fleeing entirely** and instant-kills a non-cornered awake Ghost on melee bump (`0` HP, 1 action!).
   - **`Sleep (22)` Override (`fan_quirks: c14d`):** Sleeping Ghosts **cannot flee**, converting melee into a 1-hit `0`-HP kill!
3. **`Lizard (2 HP)` → MELEE AT `HP >= 2`; BLIND-FIRE AT `HP == 1`:**
   - At `HP >= 2`: Melee loses exactly `1.000` HP vs. `1.167–1.255` HP blind-fire (the `~20%` pure-dud + `~22%` backfire tail outweighs the `11.7%–18.1%` 1-cast kill rate).
   - **At `HP == 1`:** Melee is **100% lethal** (`0%` survival), whereas blind-fire provides **`62.49%` immediate survival** (open) or **`56.86%`** (wall-backed — avoid wall-backed at `1 HP` because `10.63%` `Explosion` self-kills!).
4. **`Frog (3 HP)` → BLIND-FIRE** (`+0.072` HP open, **`+0.165` HP wall-backed**, plus `~14` bits of wand scouting!). Prefer wall-backed (if `HP >= 2`) or East-facing (`+StrongRightArm`) and avoid West-facing (`LeftRoot`).
5. **`Rooster (4 HP)` → ALWAYS BLIND-FIRE** (`+0.336` HP open, **`+0.419` HP wall-backed**, **`0.00%` upward-polymorph risk** because Roosters are already at maximum `Animal` HP `4` — any `Polymorph (23)` strictly reduces its HP by `1–3`!).

---

## Theorem 4 — Bipartite Parity Conservation & Turn-Wasting Theorem

### 4.1 Formal Graph-Theoretic Theorem

**Theorem 4.1 (Bipartite Parity Conservation):** Let $G = (V, E)$ be the walkable graph of any *Cinco Paus* `Zone`, where $V = \{0,1,2,3,4\}^2$ and $E$ is the set of `WallKind::Open` orthogonal edges. Define the 2-coloring $\chi(x, y) = (x + y) \bmod 2 \in \{0, 1\}$. Then:

1. **Bipartiteness:** Every edge $(u, v) \in E$ satisfies $\chi(u) \ne \chi(v)$, so $G$ is strictly bipartite and every path between $u$ and $v$ (regardless of wall detours) has length $L \equiv \chi(u) \oplus \chi(v) \pmod 2$.
2. **Parity Invariance Under Pure Movement:** Let $p_t = \chi(\text{pos}_W(t)) \oplus \chi(\text{pos}_A(t))$ be the relative parity between the `Wizard` and a non-Ghost melee `Foe` $A$ at the start of turn $t$. On any turn where the `Wizard` executes a non-bumping `Action::Move` ($\Delta\chi_W = 1$) and $A$ takes a normal 1-tile BFS step ($\Delta\chi_A = 1$):
   $$p_{t+1} = (\chi_W + 1) \oplus (\chi_A + 1) = p_t \pmod 2.$$
   Consequently, **no sequence of pure orthogonal moves — regardless of corridors, loops, or pillars — can ever flip $p_t$ from $0$ (unfavorable even distance) to $1$ (favorable odd distance)!**
3. **Complete Classification of Parity-Flip Operators in v1.10:** Parity flips ($p_{t+1} = p_t \oplus 1$) if and only if $\Delta\chi_W \oplus \Delta\chi_A = 1$, which occurs exclusively via:
   - **Wizard stalls ($\Delta\chi_W = 0, \Delta\chi_A = 1$):** Casting a non-`Instant`, non-odd-`Teleport` `Wand` (including a deliberate dud!), using a non-instant `Artifact`, or melee-striking a *different* adjacent `Animal`.
   - **Even-length teleport ($\Delta\chi_W = 0, \Delta\chi_A = 1$):** `Teleport (20)` over a beam of length 2 or 4, or `PermutationSphere` swapping with an even-parity `Animal`.
   - **Foe stalls ($\Delta\chi_W = 1, \Delta\chi_A = 0$):** `Instant (44)` (free move while `Foe` skips), `Toxic (26)` damage tick on counter `4 → 0`, `EatCorpses (12)` healing on blood, `Shy (18)` refusing adjacency, waking a sleeping `Foe`, or ally-blocked `ActResult::Trapped`.
   - *(Note on `Ghost`s: bumping an adjacent awake Ghost moves the `Wizard` 1 step and forces the Ghost to flee 1 step and skip its turn, preserving $p = 1$ relative to that Ghost.)*
4. **First-Strike Damage Corollary:** Against an $h$-HP melee `Foe`, entering adjacency on even parity ($p = 0$) concedes the first strike and costs exactly **$h$ HP**, whereas flipping parity at graph distance $d_G = 2$ ($p: 0 \to 1$) forces $A$ to step into distance $1$ without attacking, gifting the `Wizard` the first strike and costing exactly **$h - 1$ HP** — a guaranteed **`+1` HP** saving!

### 4.2 Empirical Verification Across 10,000 Procedurally Generated `Zone`s

Generated `10,000` exact Rust `Zone`s (`2,000` each across `Zone 1..=5`) and simulated isolated 1-on-1 Rust `SingleEnv` duels on exact generated wall layouts comparing **Pure-Move Shortest-Path Chase** vs. **1-Dud-Charge Parity Flip at $d_G = 2$**:

| Metric | Value | Notes |
|---|---:|---|
| Even-parity (`p_0 = 0`) `Lizard` spawns | **46.47%** (`6,979 / 15,019`) | Slightly below 50% because excluding `dist_wiz <= 2` removes more same-parity tiles (`d=0` + `d=2`) than opposite-parity tiles (`d=1`)! |
| Even-parity (`p_0 = 0`) `Frog` spawns | **46.52%** (`3,707 / 7,968`) | Combined Lizard + Frog: **46.49%** across all 5 `Zone`s (`[48.52, 45.47, 45.94, 46.47, 46.75]%`). |
| Even-parity `Lizard` 1-on-1 duels (`n = 848`) | **2.0000 → 1.0000 HP** | **848 / 848 (100.00%)** strictly save `1` HP (`-50%` damage!). |
| Even-parity `Frog` 1-on-1 duels (`n = 410`) | **3.0000 → 2.0000 HP** | **410 / 410 (100.00%)** strictly save `1` HP (`-33%` damage!). |
| Combined even-parity duels (`n = 1,258`) | **1,258 / 1,258 (100.00%)** | Zero exceptions across all wall topologies! |
| Odd-parity control duels (`1,045` Lizard / `421` Frog) | **1.0000 / 2.0000 HP** | Pure movement already claims first strike (`0` charges needed). |

---

## Theorem 5 — The 10-Treasure-per-Zone Cap, `extra_deck` Bag Variance & Gem Shadow Price

Source: `crates/cinco-core/src/state.rs` (`MAX_EXTRA_TREASURES = 10`, `pop_extra_treasure`), `step.rs` (`zone_deck`, `collect_item_at`), `artifact.rs` (`choose_modal`, `check_five_gem_offer`).

### 5.1 Exact `extra_deck` Bag Mean, Variance & 5× Variance Reduction Proof

Whenever `extra_deck` empties, v1.10 refills it (`state.rs:641`) by drawing $X \sim \text{Uniform}(\{1\text{ Gem}, 2\text{ Potion}, 3\text{ Book}, 4\text{ Chest}\})$ and shuffling the 5-bag:
$$B = \text{Shuffle}([X, \text{Gem}, \text{Potion}, \text{Book}, \text{Chest}]).$$

**Theorem 5.1 (Exact Bag Moments & Shadow-Price Valuation):**
1. **Uniform Single-Draw Marginals:** Inside any 5-bag, type $t \in \{1,2,3,4\}$ has count $1 + \mathbb{I}[X = t]$, so $\mathbb{P}(B_j = t) = \frac{1}{5}(1 + \frac{1}{4}) = \frac{1}{4}$ for every position $j \in \{1,\dots,5\}$.
2. **Stage 1 (`< 5` `Artifact`s) & Stage 2 (`5` unmaxed `Artifact`s):** Direct pickup scores are $v_{1,2} = (1, 1, 1, 5)$ (plus shadow value of $\frac{1}{5}$ `Artifact` or $\frac{1}{5}$ `Artifact` Upgrade per `Gem`):
   $$\mu_{1,2} = \frac{1+1+1+5}{4} = \mathbf{2.00}\text{ pts/treasure}, \qquad \sigma_{1,2}^2 = \frac{3(1-2)^2 + (5-2)^2}{4} = \mathbf{3.00}\; (\sigma = \sqrt{3} \approx 1.732).$$
   For a full 5-bag sum $S_5 = \sum_{j=1}^5 v(B_j) = 8 + v(X)$:
   $$\mathbb{E}[S_5] = \mathbf{10.00}\text{ pts}, \qquad \text{Var}(S_5) = \text{Var}(v(X)) = \mathbf{3.00} \quad (\text{vs. i.i.d. } 5 \times 3.00 = 15.00 \implies \mathbf{5\times\text{ variance reduction!}})$$
   with exact intra-bag pairwise covariance $\text{Cov}(v_i, v_j) = \frac{3 - 15}{20} = -0.60$ ($\rho = -0.20$). Over a full cap-10 `Zone` (two 5-bags): $\mathbb{E}[S_{10}] = \mathbf{20.00}$, $\text{Var}(S_{10}) = \mathbf{6.00}$ (MC `N = 100,000`: `20.0012`, `Var = 6.0026`).
3. **Stage 3 (`5` maxed `Artifact`s, 20/20 Upgrades):** Every 5 `Gem`s open `[25, -1, -1, 0]` (*Escolha tesouro*) where choice `2` (*O Cofre*) grants **`+5` pts** (`fan_quirks: c3c_5gem_5maxed_opt2`). Adding `+1.0` amortized point to the `+1.0` pickup point establishes the **exact asymptotic `Gem` floor**:
   $$v_3(\text{Gem}) = 1 + \frac{5}{5} = \mathbf{2.00\text{ pts/Gem}}, \qquad v_3 = (2, 1, 1, 5).$$
   Hence:
   $$\mu_3 = \frac{2+1+1+5}{4} = \mathbf{2.25}\text{ pts/treasure}, \qquad \sigma_3^2 = \frac{0.25^2 + 2(1.25)^2 + 2.75^2}{4} = \mathbf{\frac{43}{16} = 2.6875}\; (\sigma \approx 1.639).$$
   For a 5-bag: $\mathbb{E}[S_5^{(3)}] = \mathbf{11.25}$, $\text{Var}(S_5^{(3)}) = \mathbf{2.6875}$ (again **5× smaller** than i.i.d. `13.4375`); for a cap-10 `Zone`: $\mathbb{E}[S_{10}^{(3)}] = \mathbf{22.50}$, $\text{Var}(S_{10}^{(3)}) = \mathbf{5.375}$ (MC `N = 100,000`: `22.5010`, `Var = 5.3802`).
4. **Deterministic `zone_deck` Baseline (`step.rs:1822`):** The 5 locked `Zone` `Treasure`s per `Game` are drawn without replacement from `[Gem, Potion, Book, Book, Chest]` (`9` pts guaranteed) + `5` `Key`s (`5` pts) = **`14` guaranteed base pts/`Game`** (or **`15` pts** at Stage 3 counting the 1 locked `Gem`).

### 5.2 Exact `extra_deck` Bayesian Card-Counting Table

Tracking how many `Chest`s ($k$) have appeared in the first $m$ draws of the current 5-bag yields exact conditional `Chest` probabilities (prior: $\frac{1}{4}$ chance of 2-`Chest` bag, $\frac{3}{4}$ chance of 1-`Chest` bag):

| Draws Seen $m$ | `Chest`s Seen $k$ | $\mathbb{P}(\text{next} = \text{Chest})$ | $\mathbb{E}[\text{next}]$ (Stages 1–2) | $\mathbb{E}[\text{next}]$ (Stage 3) | Tactical Signal |
|---:|---:|---:|---:|---:|---|
| 0 | 0 | **25.00%** | 2.000 pts | 2.250 pts | Fresh 5-bag baseline |
| 1 | 0 | **30.00%** | 2.200 pts | 2.433 pts | Slightly `Chest`-rich |
| 1 | 1 | **10.00%** | 1.400 pts | 1.700 pts | `Chest`-depleted |
| 2 | 0 | **38.10%** | 2.524 pts | 2.730 pts | Elevated `Chest` equity |
| 2 | 1 | **11.11%** | 1.444 pts | 1.741 pts | Low `Chest` equity |
| 2 | 2 | **0.00%** | 1.000 pts | 1.333 pts | Zero `Chest`s remain in bag! |
| 3 | 0 | **53.85%** | 3.154 pts | 3.308 pts | Over half chance of `Chest` |
| 3 | 1 | **12.50%** | 1.500 pts | 1.792 pts | Low `Chest` equity |
| 4 | 0 | **100.00%** | **5.000 pts** | **5.000 pts** | **Guaranteed `Chest` next — feed `LongHand +12` (`+10` pts) or `Duplicate`!** |
| 4 | 1 | **14.29%** | 1.571 pts | 1.857 pts | `1/7` chance of bonus 2nd `Chest` |

### 5.3 The 10-Treasure Hard Cap, Gem Opportunity Cost & Optimal Deferral

- **Global Shared Cap (`extra_treasures_spawned < 10`):** Every extra `Treasure` generator in a `Zone` — `Rooster` drops, `Golden (39)`, `Duplicate (24)` on `Item`s, `LostTreasure (36)`, `HiddenTreasure (37)`, `ThePillar (38)`, and `Artifact` spawns (`Haruspex +1`, `Sphere +29`, `Scarecrow +46`, `Mushrooms +53/+55`, `EscapeCloak +61`) — shares ONE counter capped at **`10`** (`fan_quirks: c1_cap10_*`) and reset to `0` on `Zone` exit or `SecretDoor` entry. **Unique Overshoot Exception:** `Mushrooms +53` (*Tesouro de Cinco*) checks `extra_treasures_spawned < 10` **once** and then spawns all **5** `Treasure`s (`artifact_upgrades: d_art6_upg53_five_cap7` `7 → 12`, `d_art6_upg53_five_cap10` `10 → 10`), letting a `Zone` reach up to **`14/10` extra `Treasure`s** when fired at `9/10`!
- **Theorem 5.2 (Cap-Slot Dominance of `Chest` Duplication):** Each cap slot spent on a random `extra_deck` generator yields `2.00` (Stages 1–2) or `2.25` (Stage 3) expected pts (`20.0–22.5` pts/cap-10 `Zone`), whereas each cap slot spent on **`Duplicate (24)` targeting a `Chest`** yields **`+5.00` deterministic pts** — a **`2.22×–2.50×` efficiency multiplier** with theoretical single-`Zone` cap-10 ceiling **`+50` pts**! Therefore, whenever you hold `Duplicate` + a `Chest`, **never** burn cap slots on random `Golden`/Rooster/`LostTreasure` drops first.
- **Optimal Deferral via `TimeWarp (27)` & `Savings (34)`:** At `extra_treasures_spawned == 10`, killing a Rooster yields `0` drop pts; `TimeWarp`ing that Rooster (or a `Chest`!) into the next `Zone` recovers **`+2.25` pts** (Rooster) or **`+5.00` pts per `Duplicate` charge** (`Chest`) under a fresh `0/10` cap!
- **Gem Shadow Price Rule:** Because picking up a `Gem` already banks `+1` pt, spending `1` stored `Gem` carries an opportunity cost of **`1.00` pt** at Stage 3 (or `0.20` `Artifact`/Upgrade at Stages 1–2). Consequently, at Stage 3:
  - `ExpensiveKill (48)` on a `Rooster` nets **`+2.25 - 1.00 = +1.25` pts** (plus saves up to `3` HP)!
  - `TrashRod +77` (*Reciclar Caro*) consumes `TrashRod` and spends `1` `Gem` to randomly recycle a **second** discarded `Artifact` alongside your chosen recycle — netting **`+3.50` pts/Gem** if the 2nd recycle hits `Mushrooms +55`, **`+4.00` pts/Gem** on `LongHand +12` (`Chest`), or **`+10.25` pts/Gem** on `Mushrooms +53` (`5+` `Animal`s)!

---

## Theorem 6 — Procedural Zone 1–5 & Secret Room Quantitative Atlas

Generated **`N = 10,000` exact procedural `Zone`s for each of `Zone 1..=5` and `SecretZone` (`60,000` total `Zone`s)** via compiled Rust `zone::generate` / `zone::generate_secret`. Optimal loot tour counts exact minimum actions including `+1` final step through `Exit`:
$$T^* = d_{\text{open}}(\text{Wizard}, \text{Key}) + d_{\text{unlocked}}(\text{Key}, \text{Treasure}) + d_{\text{unlocked}}(\text{Treasure}, \text{Exit}) + 1,$$
compared against the **24-action first reinforcement `Frog` deadline** (`action_counter = 24`, then accelerating `20 → 15 → 10 → 5 → 5…` via `max(5, 25 - 5 * cnt)`).

### 6.1 Exact Empirical Structural & Path-Length Atlas (`N = 10,000` Each)

| Room | Init `(H, V)` | Inner Walls ($\mu \pm \sigma$) | `H` / `V` Split | `Lock`s | `W→K` | `K→T` | `T→E` | `W→E` Rush | **Loot Tour $T^*$** (`p90`) | **Frog Margin `24 - T*`** (`p10`) | $P(T^* > 24)$ | $P(T^* > 18)$ |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Zone 1** | `(.125, .125)` | `4.85 ± 1.99` | `2.42 / 2.43` | 1.83 | 4.05 | 5.83 | 5.28 | 5.24 | `16.16 ± 3.20` (`20`) | `+7.84` (`+4`) | 0.87% | 23.9% |
| **Zone 2** | `(.125, .375)` | `9.24 ± 2.20` | **`2.19 / 7.05`** | 1.47 | 4.17 | 6.98 | 6.25 | 5.73 | **`18.40 ± 4.60`** (`24`) | **`+5.60`** (`0`) | **9.60%** | **43.2%** |
| **Zone 3** | `(.375, .375)`* | `9.78 ± 1.90` | `4.66 / 5.12` | 1.30 | 3.97 | 6.28 | 6.11 | 5.26 | `17.36 ± 3.89` (`22`) | `+6.64` (`+2`) | 4.27% | 34.8% |
| **Zone 4** | `(.375, .375)`† | `8.72 ± 1.92` | `4.20 / 4.51` | **3.98** | 4.52 | **5.25** | **5.18** | 5.91 | **`15.95 ± 4.04`** (`21`) | **`+8.05`** (`+3`) | 2.50% | 25.0% |
| **Zone 5** | `(.250, .250)` | `9.01 ± 2.23` | `4.45 / 4.56` | 1.47 | 4.10 | 6.77 | 6.37 | 5.47 | `18.25 ± 4.25` (`24`) | `+5.75` (`0`) | **7.63%** | **43.2%** |
| **Secret** | `(.375, .250)` | **`10.52 ± 2.21`** | **`6.29 / 4.23`** | 1.36 | 4.39 | **7.23** | **6.94** | 5.61 | **`19.56 ± 4.74`** (`26`) | **`+4.44`** (`-2`) | **14.03%** | **54.4%** |

*\*Zone 3 opens detour-$\ge 5$ inner walls with 50% probability. †Zone 4 converts detour-$\ge 5$ inner walls into purple `Lock`s (guaranteed $\ge 1$).*

### 6.2 Economy Geometry & Combat Wave Atlas (`N = 10,000` Each)

| Room | `ThePillar` $\ge 1$ (Mean) | `HiddenTreasure` Pre-Unlock $\ge 1$ (Mean) | `HiddenTreasure` Post-Unlock $\ge 1$ (Mean) | `Thorns` 0-Wall Tiles | Exact Wave A / Wave B (`50%/50%`) | Mean Wave HP | Mean Roosters |
|---|---:|---:|---:|---:|---|---:|---:|
| **Zone 1** | 74.71% (`1.21`) | 84.10% (`1.73`) | 74.27% (`1.43`) | **5.19** | `SSGLL` (7) / `SSSLL` (7) | **7.00** | 0.00 |
| **Zone 2** | 69.56% (`1.12`) | 98.27% (`3.70`) | 96.68% (`3.42`) | 2.81 | `SSLLF` (9) / `SGLLL` (8) | **8.50** | 0.00 |
| **Zone 3** | **86.07%** (`1.75`) | 97.90% (`3.43`) | 97.76% (`3.45`) | 2.37 | `SGGFF` (9) / `SGLLF` (9) | **9.00** | 0.00 |
| **Zone 4** | **49.12%** (`0.67`) | **99.89%** (**`5.10`**) | 92.85% (`2.61`) | 2.10 | `SSGLR` (9) / `GLLFF` (11) | **10.00** | **0.50** |
| **Zone 5** | 65.97% (`1.02`) | 98.24% (`3.67`) | 96.76% (`3.42`) | 3.02 | `SLFFR` (13) / `SSGRR` (11) | **12.00** | **1.50** |
| **Secret** | 57.25% (`0.82`) | 99.62% (`4.52`) | 99.24% (`4.30`) | 2.38 | `GGGFR` (10) / `GGLFR` (11) | **10.50** | **1.00** |

### 6.3 Non-Obvious Atlas Insights

1. **The Zone 4 Collapse Paradox:** Although Zone 4 starts with dense `(0.375, 0.375)` walls, its shortcut pass converts an average of **`2.5+` inner walls into `Lock`s** (`3.98` total `Lock`s!). Picking up the `Key` opens ALL `3.98` `Lock`s simultaneously, giving Zone 4 the **shortest optimal loot tour (`15.95`) and largest Frog safety margin (`+8.05` actions)** in the entire game!
   - **Economy Corollary:** Zone 4 drops from **`5.10`** 3-wall niches pre-unlock to **`2.61`** post-unlock (`-48.8%`)! Fire **`HiddenTreasure (37)` BEFORE** grabbing the `Key` in Zone 4, and conversely fire **`ThePillar (38)` AFTER** grabbing the `Key` (when vanishing `Lock`s restore vertex-degree-1 isolation to adjacent inner walls!).
2. **Zone 2 & Secret Room Are the True Reinforcement Traps:** Zone 2's vertical wall bias (`V = 7.05` vs. `H = 2.19`) forces long serpentine detours where **`9.60%` of layouts exceed `24` actions on pure walking alone** (`43.2%` exceed `18` actions, leaving $\le 6$ combat/cast actions). The **Secret Room** is even harsher: **`10.52` walls**, **`19.56` mean tour**, **`14.03%` exceeding 24 walking actions**, and `2.5` fleeing Ghosts + `1` Frog + `1` Rooster!
3. **Exact Rooster Distribution per 5-`Zone` `Game`:** Without the Secret Room, a `Game` spawns **`2.00` Roosters** in expectation: `1` Rooster (`25%`), `2` Roosters (`50%`), or `3` Roosters (`25%`), all in Zones 4–5.

---

## Theorem 7 — Streak Meta-Strategy, 20 Animal Upgrades & Post-v1.10 Artifact Synergies

### 7.1 Exact Unlock Curve & Schedule Combinatorics

Source: `state.rs:559`, `artifact.rs:962`, `zone.rs:23-120`.

- **Unlock Formula:** Active `Streak` `Animal` upgrades equal $U(s) = \min\!\left(\lfloor(s + 1)/5\rfloor,\; 10\right)$ for `streak` wins $s \ge 0$: `0` upgrades on Games `1–4` (`s = 0..3`; `Effect::Drain (25)` locked out), `1` upgrade on Game `5` (`s = 4`; `Drain` unlocks), incrementing every 5 wins until all `10` upgrades are active at Game `50+` (`s >= 49`).
- **Schedule Geometry:** Each of the 5 species independently draws 1 `Wand` (`0..=9`, with replacement across species) and 1 `Trait` (`10..=19`, with replacement), then the 10 slots are uniformly shuffled:
  - At $k \in \{1,\dots,10\}$ unlocked upgrades, any fixed species has its `Wand` unlocked with probability $k/10$, its `Trait` with $k/10$, and both with $k(k-1)/90$.
  - **Presence of Any Specific Dangerous Upgrade (e.g., `WandSleep`, `WandDiscardArtifact`, `FirstStrikeDouble`, `PhaseWalls`):** Appears on at least 1 species in a Streak with exact probability:
    $$1 - \left(\frac{9}{10}\right)^5 = 1 - 0.59049 = \mathbf{40.951\%}.$$
  - **Dormant Wand-Trait Probability:** For `WandPiercesWalls (14)` or `ExtraWandCharge (17)`, the probability that the trait unlocks *before* its species's `Wand` (rendering it 100% inert until the `Wand` unlocks) is exactly **`50.0%`**.
- **Species Spawn Frequency Threat Multiplier (Exact across 5 Main `Zone`s):**

| Species | Zone 1 | Zone 2 | Zone 3 | Zone 4 | Zone 5 | **Spawns / `Game`** | Share of 25 Spawns | **Multiplier vs. Rooster** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Shrimp** | 2.5 | 1.5 | 1.0 | 1.0 | 1.5 | **7.50** | 30.0% | **3.75×** |
| **Lizard** | 2.0 | 2.5 | 1.0 | 1.5 | 0.5 | **7.50** | 30.0% | **3.75×** |
| **Frog** | 0.0 | 0.5 | 1.5 | 1.0 | 1.0 | **4.00** *(+reinf.)* | 16.0% | **2.00×** |
| **Ghost** | 0.5 | 0.5 | 1.5 | 1.0 | 0.5 | **4.00** *(+2.5 Sec.)* | 16.0% | **2.00×** |
| **Rooster** | 0.0 | 0.0 | 0.0 | 0.5 | 1.5 | **2.00** *(+1.0 Sec.)* | 8.0% | **1.00×** |

An early-unlocked lethal upgrade (`FirstStrikeDouble`, `WandAttack`, `WandSleep`, `WandDiscardArtifact`) on `Shrimp` or `Lizard` triggers **`3.75×` more frequently** than on `Rooster` and strikes in **Zone 1** before a single `Wand` is identified!

### 7.2 Exact Mechanical Threat Laws of Streak Upgrades (`ai.rs`, `step.rs`)

1. **`EatCorpses (12)` Start-of-Turn Priority Over Melee (`ai.rs:602`, `m2_oracle_batch: a1e, a1f, a1g`):** Checked **before** adjacent melee! An injured `EatCorpses` `Animal` standing on blood consumes the blood (`+1` HP) and **skips its attack even while adjacent to the `Wizard`**. It never eats at full HP (`a1f`) and never detours off its BFS path to reach blood (`a1g`). *Tactical exploit:* killing a `Shrimp` beside an injured `EatCorpses` `Frog` denies the `Frog`'s melee strike for 1 turn!
2. **Wizard `Toxic` (`WandToxic`, `2`) — 10-Action Period & Universal-Heal Cure (`step.rs:242`, `state.rs:471`, `m2_oracle_batch: a2b, a2c, a2d, a2e`):** Unlike `Animal`s (which tick every **5** actions and skip movement on tick), a poisoned `Wizard` ticks every **10** actions (`0..=9 → 0`), **carries poison across `Zone` exits** (`a2b`), and is **cured by ANY `Wizard` heal** (`Potion`, `EarthHeal (16)`, `ShrimpCocktail (5)`, `Artifact` Heal upgrades, or even a foe's `WandHeal` beam!) — even at `5/5` HP!
3. **Wizard `Sleep` (`WandSleep`, `4`) — 5-Turn Auto-Skip & Early-Wake (`step.rs:262`, `m2_oracle_batch: a3a, a3b, a3c`):** Auto-executes up to **5** full `Animal` + `action_counter` turns, waking immediately upon ANY `Wizard` HP loss (`a3b`). Against a walled `WandPiercesWalls` caster with no reachable foes, sleeping burns **5 full `action_counter` ticks**, accelerating the reinforcement Frog!
4. **Off-LOS Animal Wand Targeting (`ai.rs:306–338`, `m2_oracle_batch: a4..a7`):** All Animal `Wand`s are checked **after** adjacent melee (`ai.rs:709`), so stepping adjacent forces melee instead of a cast. While 7 Animal `Wand`s require the `Wizard` in LOS (including `WandTeleport (7)`, which teleports **every Actor AND Item** along the entire beam excluding the beam and caster's orthogonal neighbors, `a4a..a4f`), **three Animal `Wand`s fire completely OFF-LOS**:
   - **`WandHeal (1)` (`a5c`):** Fires down any beam containing an injured ally (never solely for self `a5b` or full-HP allies `a5d`); if the `Wizard` stands on that beam, it heals the `Wizard` and cures `Toxic`!
   - **`WandShrimp (3)` (`a6a..a6c`):** Fires along the first `ai_dirs` direction whose beam-end tile is unoccupied — spawning a `Shrimp` on Turn 1 regardless of `Wizard` position!
   - **`WandCollection (8)` (`a7a..a7c`):** Fires down any beam containing ANY floor `Item` (`Key`, `Gem`, `Potion`, `Book`, `Chest`), **permanently destroying it** (healing `+1` HP on `Potion`, and unlocking `Lock`s if it destroys the locked `Treasure`!).

### 7.3 Zone 5 Carryover Theorem & Post-v1.10 Artifact Engines (All 80/80 Upgrades Verified)

- **Zone 5 Carryover Law (`step.rs:420–444`, `artifact.rs:963–1025`, `fan_quirks: c4_zone5_exit_victory, c5b`):**
  1. Exiting Zone 5 through `Door(side, pos)` sets Game $k+1$ Zone 1's `Entrance` to **`Door(side.opposite(), pos)`**.
  2. `warped_actors` and `warped_items` (`TimeWarp (27)`, `FollowNextZone (19)`, `Scarecrow` Upgrade `44`) **carry across Victory into Game $k+1$ Zone 1** (`nearest_free_tile` placement). Warp `Chest`s, charmed allies, or upgraded `Scarecrow`s out of Zone 5; **never** leave a hostile `FollowNextZone` `Rooster` alive on Victory!
  3. `StrongRightArm` (`Effect 17` or any of the 6 `Artifact` *Braço Forte* upgrades writing `6 + owned_slot`) persists across Zones `1 → 2 → 3 → 4 → 5` within a `Game` (`c5b`), resetting only upon melee strike or Victory.
- **Active Artifact Queue Control (`artifact.rs:899, 1029–1105`):**
  - `Embaralhar` upgrades pin `Haruspex (0)` to `active[0]`, `RechargeLantern (19)` to `active[n-2]`, and `TrashRod (79)` to `active[n-1]`. Even **without** Upgrade `79`, **`TrashRod (9)` NEVER lands at `active[0]`** when `owned_count >= 2`!
  - Acquiring a new `Artifact` at 5 `Gem`s inserts it uniformly into `active[1..=alen]` — **never evicting `active[0]`** (`fan_quirks: c3a_*`).
- **Top Post-v1.10 Live-Verified Artifact Engines (`artifact_upgrades.jsonl: 120 / 120`):**
  - **`Mushrooms (6)` + `Tesouro de Cinco (53)` + `Curar (54)` + `Tesouro de Um (55)` (`art6_mushrooms_upg_55_two_treasures`, `d_art6_upg53_five_cap7`, `d_art6_upg54_55_wiz_count`):** `55` spawns **2 `Treasure`s** on a 1-`Animal` hit (`+4.0–4.5` expected pts); `53` checks `cap < 10` once and spawns **all 5 `Treasure`s** (overshooting `7 → 12` up to `9 → 14` = `+11.25` expected Stage-3 pts!); and `54` bridges through and heals the `Wizard +1` (curing `Toxic`) **without counting `Wizard` in `hit_len`** — letting you stack `54 + 55` on a single adjacent `Animal` for BOTH `+1` HP heal AND `+2` `Treasure`s! (`Scarecrow` is 100% excluded from `Mushrooms`.)
  - **`TrashRod (9)` + `Reciclar Caro (77)` Deterministic Double-Recycle (`d_art9_upg77_recycle_gem2`, `_gem0`):** Consumes `TrashRod`, restores your chosen discarded `Artifact` to `active[0]`, and spends `1` `Gem` (`1.0` pt Stage-3 cost) to randomly recycle a **second** discarded `Artifact` into `active[1]` (NOT an infinite `TrashRod` loop!). Control the discarded pool by spending only your two highest-EV `Artifact`s (e.g., `Mushrooms +53/+55` and `LongHand +12` or `PersonalWand`) before using `TrashRod +77` to guarantee **100% deterministic double-recycling**!
  - **`LongHand (1)` + `Morte de Galo (8)` + `Embriaguez (9)` + `Estudo Profundo (10)` + `Riquezas (12)` (`d_art1_upg8_rooster_on_gem`, `d_art1_upg9_potion_all`, `d_art1_upg10_book_s2`):** `Embriaguez (9)` is a **full `5/5` HP `Wizard` heal** (never healing `Animal`s!); `Estudo Profundo (10)` converts a `Book` into an entire 5-slot `Wand` reveal; and `Morte de Galo (8)` on a `Rooster` standing on an `Item` collects **both** items!
  - **`EscapeCloak (7)` + `Amuleto (56)` + `Cobrir Caro (60)` + `Dourado (61)` + `Curar (62)`:** Passive survival-and-farming loop at `1 HP` that reflects all adjacent `Foe`s (without `ai_dirs` shuffles), spends `1` `Gem` to remain active, heals `1 → 2` HP, and drops `Treasure` on kills.
  - **`Scarecrow (5)` Hazard & Synergy Warnings (`d_art5_upg45_explosion`, `d_art5_upg46_*`, `d_art5_upg47_*`):** `Explosão (45)` damages the **entire 3×3 Moore neighborhood including the `Wizard`, `Friend`s, and diagonals** (never stand diagonally adjacent to a dying `Scarecrow +45`!); `Tesouro (46)` triggers **only on placement** (not kills/death); and `Retaliação (47)` reflects `1` dmg **only when a hostile `Streak` `Wand` hits a live `Scarecrow`**.

---

## Section 8 — The v1.10 Myth-Busting Table (Online Guides vs. Oracle-Proven Truth)

Every entry below corrects a widespread misconception in online community guides (such as vivafringe and early-version wikis) and cites its exact live `CincoPaus.app` v1.10 existence-proof trace ID(s) in `spec/traces/*.jsonl` (**`80/80`** cited trace IDs verified verbatim by `scripts/analyze_theorems.py` across **`2,003`** total traces / **`1,927 / 1,927`** live parity suite).

| # | Common Guide / Community Claim | Oracle-Proven v1.10 Truth | Live Oracle Trace Proof (`spec/traces/*.jsonl`) |
|---:|---|---|---|
| **1** | `Savings (34)` (*Poupança*) lets a `Wand` store up to 10 (or unlimited) `Charge`s. | Hard-capped at **`6` `Charge`s** (on `Zone` exit, via `Energy (18)`, and via `RechargeLantern`; `RechargeLantern +16` charges `Savings` `4 → 6` and `5 → 6`). | `m2_oracle_batch.jsonl`: `b1_eff34_savings_cap_zone_exit`, `b2_eff34_cap_energy_chg5`, `b2_eff34_cap_energy_chg6` |
| **2** | Only `LostTreasure`/`HiddenTreasure` are capped; `Rooster` drops and `Golden`/`Duplicate` always spawn `Treasure`. | **ALL** extra `Treasure` sources share ONE cap of **`10` per `Zone`** — at `10`, even killing a `Rooster` drops nothing, `Duplicate` on `Item`s stops, and `Golden` neither spawns nor reveals! Resets on `Zone` exit / `SecretDoor`. *(See #24 for `Mushrooms +53` batch overshoot.)* | `fan_quirks.jsonl`: `c1_cap9_golden`, `c1_cap10_golden`, `c1_cap10_duplicate`, `c1_cap10_rooster_drop`, `c1_cap10_zone_exit_reset` |
| **3** | Once you own 5 `Artifact`s, 5 `Gem`s still give 2 `Gem`s or do nothing. | Exact **3-Stage 5-`Gem` Progression**: Stage 1 (`<5` owned) offers 2 `Artifact`s (inserted into `active[1..]`, never evicting `active[0]`); Stage 2 (`5` unmaxed) opens an Upgrade modal; Stage 3 (`5` maxed) opens *Escolha tesouro* where Option 2 is **`O Cofre` (`+5` pts)**, NOT 2 `Gem`s! | `fan_quirks.jsonl`: `c3a_5gem_2owned_insert_active`, `c3b_5gem_5owned_unmaxed_upgrade`, `c3c_5gem_5maxed_opt2` |
| **4** | `StrongRightArm (17)` only boosts melee damage against non-fleeing `Animal`s and clears when exiting a `Zone`. | Armed `StrongRightArm` **kills a non-cornered awake `Ghost` outright** on melee bump (bypassing flee!) AND **persists across `Zone` exits** within a `Game`! | `fan_quirks.jsonl`: `c5a_sra_melee_noncorner_ghost`, `c5b_sra_zone_exit_persist` |
| **5** | `ShrimpCocktail (5)` kills `Shrimp`s even when the `Wizard` is at full `5/5` HP. | At `hp == 5`, `ShrimpCocktail` is a **complete dud** — it neither kills `Shrimp`s nor reveals itself; it only triggers when `hp < 5`. | `fan_quirks.jsonl`: `c6_shrimp_cocktail_hp5`, `c6_shrimp_cocktail_hp4` |
| **6** | `Golden (39)` only triggers on immediate direct kills during the `Wand` cast. | `Golden (39)` ALSO triggers and reveals on **delayed kills** turns later from `Thorns (33)` or `Toxic (26)` placed by that `Wand`! | `fan_quirks.jsonl`: `c10a_golden_thorns_delayed_kill`, `c10b_golden_toxic_delayed_kill` |
| **7** | `Protect (45)` + `Instant (44)` on the same `Wand` wastes `Protect` because no `Animal`s act that turn. | `Protect (45)` **persists across the `Instant`-skipped turn** and reflects attacks during the *next* `Animal` phase! | `fan_quirks.jsonl`: `c11_protect_plus_instant` |
| **8** | `Demolition (31)` only breaks the final blocking `Wall` at the end of a `Beam` (and `Penetration` must come first). | `Penetration (40)` + `Demolition (31)` destroys **every pierced inner `Wall`** along the entire beam regardless of slot order, and `Penetration` + `ThePillar (38)` triggers behind pierced isolated walls too! | `fan_quirks.jsonl`: `c12a_penetration_demolition_2walls`, `c12b_penetration_pillar_isolated`, `c12c_demolition_before_penetration_2walls` |
| **9** | `Fire (1)` hits every tile adjacent to the beam, and `Duplicate (24)` uses the cast's initial direction. | `Fire (1)` radiates **only from EMPTY beam tiles** (occupied beam tiles do not radiate sideways!). At a `Reflection (42)` corner, `Fire` and `Debris (2)` hit the inside corner **TWICE (`2` dmg!)**, and `Duplicate` duplicates perpendicular to the **local post-bend beam axis**! | `fan_quirks.jsonl`: `c13a_reflection_fire_corner`, `c13b_reflection_debris_corner`, `c13c_fire_adj_occupied_beam`, `c13d_reflection_duplicate_axis` |
| **10** | `ShortBeam (43)` always reveals when hitting an `Animal` (even on the beam's last tile). | Official v1.10 rule: `ShortBeam (43)` reveals **only when it actually shortens the beam** (stays hidden with zero `Animal`s OR when the `Animal` sits on the beam's final tile). | `beam.jsonl`: `beam_o45_short_no_animal`, `beam_o48_short_exact_last` |
| **11** | `Mushrooms (6)` Upgrade `55` (*Tesouro de Um*) makes `1` `Treasure`. | Buffed in v1.10 to produce **TWO `Treasure`s** when hitting a single isolated `Animal` (excluding the `Wizard`'s tile). | `milestone2.jsonl`: `art6_mushrooms_upg_55_two_treasures` |
| **12** | `LeftRoot (19)` always roots the `Wizard` when hitting the West border. | `LeftRoot (19)` **refuses to root** (and stays unrevealed) when fired on your **last remaining `Wand` `Charge`** across `wands[0..5]`, preventing soft-lock! | `effects.jsonl`: `eff_o55_19_last_charge` |
| **13** | `Instant (44)` always reveals and grants a free turn on every cast. | `Instant (44)` only triggers and reveals when **at least one living `Animal` remains** on the board after slot execution. | `effects.jsonl`: `eff_o48_44_instant` |
| **14** | `[Attack (0), Teleport (20)]` kills the end-tile `Shrimp` and teleports the `Wizard` onto its freshly vacated tile. | `Teleport (20)` checks `initial_end_occupied` **before** slot execution — killing the end-tile `Animal` in an earlier slot does **not** allow `Teleport` onto that tile! | `fan_quirks.jsonl`: `c9_attack_then_teleport_end` |
| **15** | Sleeping `Ghost`s still flee melee; `Mask (6)` / `FrogStatue` wake sleeping targets. | **Sleeping `Ghost`s cannot flee** (1-hit melee kill!); Ghost-vs-Ghost attacks kill directly without pushing; charming a sleeping `Animal` with `Mask` or `FrogStatue` converts it **without waking it**! | `fan_quirks.jsonl`: `c14a_hostile_ghost_vs_friendly_ghost`, `c14b_mask_wakes_sleeping_ghost`, `c14c_frogstatue_wakes_sleeping_frog`, `c14d_wizard_melee_sleeping_ghost` |
| **16** | `Toxic` ticks every 5 actions on the `Wizard` and only `Potion` cures it; `EatCorpses` attacks adjacent `Wizard` first. | Wizard `Toxic` ticks every **10** actions, persists across `Zone` exits, and is cured by **any heal** (`EarthHeal`, `Potion`, etc.). Injured `EatCorpses` `Animal`s standing on blood **eat and skip melee** even when adjacent to the `Wizard`! | `m2_oracle_batch.jsonl`: `a1e_eat_corpses_vs_adjacent_melee`, `a2b_wizard_toxic_zone_exit`, `a2c_wizard_toxic_period_15moves`, `a2e_wizard_toxic_earth_heal` |
| **17** | All offensive `Wand` `Effect`s spare your `Friend`s (`Friendly Ghost`, `Friendly Frog`, `Scarecrow`). | **`Attack`, `Explosion`, `Earthquake`, `Sleep`, `Toxic`, `FinishOff`, `Goliath` ALL hit/affect `Friend`s!** Strictly `Foe`-only effects are **`Password (4)`, `TheMirror (28)` target, `Additional (29)`, and `ExpensiveKill (48)`**. | `m2_oracle_batch.jsonl`: `b1_friendly_eff0_attack`, `b1_friendly_eff4_password`, `b1_friendly_eff28_mirror_target_friendly`, `b1_friendly_eff29_additional_friendly_only`, `b1_friendly_eff48_expensive_kill` |
| **18** | `Forget (47)` can roll `Golden (39)` whenever *any* later slot kills `Animal`s, or `Thorns` places on occupied tiles / `Forget` on unrevealed triggers `Additional`. | `Golden (39)` in `sample_slot` checks **only `slots[4] ∈ GOLDEN_UNLOCK`** (excluding `RoosterDeath (9)`!). `Thorns (33)` skips occupied 0-wall tiles, and no-op `Forget` on an unrevealed slot does **not** trigger `Additional (29)`. | `wand_sampling.jsonl`: `wand_o38_g2_w1_k00`, `wand_o38_g3_w1_k00`, `wand_o38_g4_w1_k00`; `fan_quirks.jsonl`: `c7a_forget_unrevealed_additional`, `c8_thorns_occupied_tile` |
| **19** | `TrashRod +77` (*Reciclar Caro*) keeps `TrashRod` in `active` for an infinite Gem-powered loop. | **Consumes `TrashRod`**, restores your chosen discarded slot to `active[0]`, and spends `1` `Gem` (`+1` draw) to **also randomly recycle a second discarded `Artifact` into `active[1]`**! | `artifact_upgrades.jsonl`: `d_art9_upg77_recycle_gem2`, `d_art9_upg77_recycle_gem0` |
| **20** | `LongHand +9` (*Embriaguez* — *"Poção cura todos"*) heals all `Animal`s on the board too. | **Full-heals the `Wizard` to `5/5` HP** (curing Wizard `Toxic`) and heals **zero** `Animal`s or `Scarecrow`s! | `artifact_upgrades.jsonl`: `d_art1_upg9_potion_all` |
| **21** | `LongHand +10` (*Estudo Profundo*) adds a wand reveal on top of the Book's normal 1-slot reveal, and `+8` (*Morte de Galo*) overwrites an item under a `Rooster`. | `Estudo Profundo (10)` **replaces** the 1-slot reveal with a single `1`-draw full-`Wand` reveal (`wands[0..5]`); `Morte de Galo (8)` lifts any existing `Item`, kills the `Rooster`, and collects **BOTH** items! | `artifact_upgrades.jsonl`: `d_art1_upg10_book_s1`, `d_art1_upg10_book_s2`, `d_art1_upg8_rooster_on_gem` |
| **22** | `Haruspex +2` (*Esquecer*) re-rolls unrevealed slots before revealing them. | `Haruspex +2` re-rolls **ONLY already-revealed slots** (`0` `sample_slot` draws on unrevealed slots!); paired with `+3` (*O Arquivo*) on a revealed slot, it reveals copies of **both** old and new effects across `wands[0..5]` (never `wands[5]`). | `artifact_upgrades.jsonl`: `d_art0_upg2_forget`, `d_art0_upg2_forget_already_rev`, `d_art0_upg3_archive`, `d_art0_upg2_3_already_rev` |
| **23** | `Scarecrow +45` (*Explosão*) only hits orthogonally adjacent foes; `+46` (*Tesouro*) drops treasure on death/kills; `+47` (*Retaliação*) works passively while owned. | `Explosão (45)` hits the **full 3×3 Moore neighborhood including the `Wizard`, `Friend`s, and diagonals**; `Tesouro (46)` spawns **ONLY on placement**; `Retaliação (47)` deals `1` dmg back **ONLY when a hostile `Streak` `Wand` hits a live `Scarecrow`** (never melee or owned-only)! | `artifact_upgrades.jsonl`: `d_art5_upg45_explosion`, `d_art5_upg46_place`, `d_art5_upg46_kill`, `d_art5_upg46_death`, `d_art5_upg47_wand_hits_scarecrow`, `d_art5_upg47_wand_owned_only`, `d_art5_upg47_melee_hits_scarecrow` |
| **24** | `Mushrooms +53` (*Tesouro de Cinco*) stops strictly at cap 10; `+54` (*Curar*) counts the `Wizard` in `hit_len`; `Mushrooms` hits or bridges through `Scarecrow`. | `Mushrooms +53` checks `cap < 10` once and spawns **all 5 `Treasure`s** (crossing `7 → 12` up to `9 → 14`!); `Mushrooms +54` bridges through and heals `Wizard +1` **without counting `Wizard` toward `hit_len`** (synergizing with `+55`!); and `Scarecrow` is **100% excluded** from `Mushrooms`! | `artifact_upgrades.jsonl`: `d_art6_upg53_five_cap7`, `d_art6_upg53_five_cap10`, `d_art6_upg54_wiz_and_friendly`, `d_art6_upg54_55_wiz_count`, `d_art6_core_scarecrow_bridge` |
| **25** | `A Energia` (`17, 28, 39, 52, 57`) recharges charged `Savings` wands; `RechargeLantern +18` spends a Gem on `0`-charge wands; `PersonalWand` recharges on `Zone` exit. | `A Energia` **strictly** picks `0`-charge wands in `wands[0..5]`; `Identificar Caro (18)` charges `0`-charge wands **free** (no Gem) and spends `1` `Gem` only on charged unrevealed wands; `PersonalWand (wands[5])` **never** recharges on `Zone` exit within a `Game`! | `artifact_upgrades.jsonl`: `d_art2_upg17_energy_repick_self`, `d_art2_upg18_ident_0chg_gem`, `d_art2_upg18_ident_charged_gem`, `d_art8_zone_exit_chg1`, `d_art8_zone_exit_chg0` |
