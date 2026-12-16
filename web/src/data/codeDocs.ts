import type { CodeDocPage } from './types';

export const CODE_DOCS: readonly CodeDocPage[] = [
  /* ==========================================================================
     1. Installation & Quickstart (`project/quickstart`)
     ========================================================================== */
  {
    slug: 'project/quickstart',
    sidebarLabel: 'Installation & Quickstart',
    title: 'Installation & Quickstart',
    description:
      'Prerequisites, Rust and Python build commands, runnable examples, benchmarks, theorem scripts, and local documentation serving.',
    sectionGroup: 'getting-started',
    specBar: [
      { label: 'Rust', value: 'Edition 2024 (>= 1.100)', mono: true },
      { label: 'Python', value: '>= 3.11 + uv + maturin', mono: true },
      { label: 'Target', value: 'Cinco Paus v1.10 (1.91)', mono: true },
    ],
    intro: [
      'This page covers toolchain setup, building the Rust workspace and PyO3 extension, running all verification suites, and launching the local documentation site.',
    ],
    sections: [
      {
        id: 'prerequisites',
        heading: 'Prerequisites',
        blocks: [
          {
            type: 'paragraph',
            text: 'Install the core Rust and Python toolchains below to compile `cinco-core`, run oracle parity tests, and build the `cinco_paus` Python extension.',
          },
          {
            type: 'table',
            headers: ['Component', 'Requirement', 'Source'],
            rows: [
              ['Rust toolchain', 'Edition `2024`, MSRV `1.100`', '`Cargo.toml`'],
              ['Python runtime', 'Python `>= 3.11`, managed with `uv`', '`pyproject.toml`'],
              ['Extension builder', '`maturin >= 1.16, < 2.0`', '`pyproject.toml`'],
              ['Python packages', '`numpy >= 2.0`; optional `jax >= 0.5`, `pytest >= 8.0`', '`pyproject.toml`'],
              ['Documentation site', 'Node.js and `pnpm` (Astro `7.5`, Starlight `0.43`)', '`web/package.json`'],
              ['macOS live oracle (optional)', 'Local `/Applications/CincoPaus.app` v1.10 and `swiftc`', '`scripts/oracle.py`'],
            ],
          },
        ],
      },
      {
        id: 'build-and-test-rust',
        heading: 'Build and Test (Rust)',
        blocks: [
          {
            type: 'paragraph',
            text: 'The Cargo workspace contains three crates: `cinco-core`, `cinco-oracle`, and `cinco-py`. Run the full release test suite and pedantic Clippy checks from the repository root.',
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Run Rust unit, solver, mechanics, and oracle parity tests',
            code: `cargo test --release
cargo clippy --all-targets -- -D warnings`,
          },
          {
            type: 'bullets',
            items: [
              '`cinco-core` runs unit tests (`rng`, `obs`, `step`, `belief`), `exhaustive_mechanics.rs`, and `solver_tests.rs`.',
              '`cinco-oracle` runs lossless `.monkeystate` roundtrip tests plus `wand_sampling_parity`, `levelgen_parity`, and `full_step_parity` against `spec/traces/*.jsonl`.',
              'The workspace enforces `unsafe_code = "forbid"` in `Cargo.toml` (`deny` in `cinco-py` for PyO3 macro glue) and Clippy `all` + `pedantic` warnings.',
            ],
          },
        ],
      },
      {
        id: 'build-and-test-python',
        heading: 'Build and Test (Python & JAX)',
        blocks: [
          {
            type: 'paragraph',
            text: 'Create an isolated virtual environment with `uv`, install dependencies, compile `cinco_paus._core` in release mode with `maturin`, and run the Python test suite.',
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Build the PyO3 extension and run pytest',
            code: `uv venv
uv pip install maturin numpy jax pytest
.venv/bin/maturin develop --release
.venv/bin/pytest -v`,
          },
          {
            type: 'paragraph',
            text: 'The `pytest` suite verifies `VecEnv` and `BufferedVecEnv` determinism, all three observation modes, JAX JIT rollout gradients, the mastery toolkit, and `SingleEnv.solve_action`.',
          },
        ],
      },
      {
        id: 'minimal-examples',
        heading: 'Minimal Runnable Examples',
        blocks: [
          {
            type: 'paragraph',
            text: 'Use `cinco_core` directly for zero-allocation Rust simulations, `SingleEnv` for interactive analysis and tracing, or `BufferedVecEnv` for batched JAX rollouts.',
          },
          {
            type: 'code',
            lang: 'rust',
            caption: 'Rust: step a GameState and update WandBelief',
            code: `use cinco_core::{
    Action, GameState, NoopTrace, Outcome, WandBelief,
    legal_actions_mask, step,
};

let mut state = GameState::new(7);
let mut belief = WandBelief::new();

while state.outcome == Outcome::Playing {
    let mask = legal_actions_mask(&state);
    let idx = mask.trailing_zeros() as usize;
    let act = Action::from_index(idx).expect("legal action");
    let pre = state;
    if step(&mut state, act, &mut NoopTrace) {
        belief.observe_step(&pre, act, &state);
    }
}`,
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'Python: interactive SingleEnv step, trace, and solver',
            code: `from cinco_paus import SingleEnv

env = SingleEnv(seed=7, obs_mode="belief")
print(env.render_ascii())

res = env.solve_action(determinizations=8, depth=2, beam_width=6)
if res["action"] is not None:
    events, ok = env.step_trace(int(res["action"]))
    print(f"executed={ok}, events={len(events)}")`,
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'JAX: zero-allocation batched rollout with BufferedVecEnv',
            code: `import jax.numpy as jnp
import numpy as np
from cinco_paus.jax_env import BufferedVecEnv

env = BufferedVecEnv(num_envs=1024, seed=0, obs_mode="belief")
batch = env.reset(seed=0)

for _ in range(100):
    board = jnp.asarray(batch.board)
    wands = jnp.asarray(batch.wands)
    glob = jnp.asarray(batch.globals)
    mask = jnp.asarray(batch.action_mask)
    actions = np.asarray(jnp.argmax(mask, axis=-1), dtype=np.int32)
    batch = env.step(actions)`,
          },
        ],
      },
      {
        id: 'benchmarks-theorems-mastery',
        heading: 'Benchmarks, Theorems, and Mastery CLI',
        blocks: [
          {
            type: 'paragraph',
            text: 'Three built-in entrypoints measure vectorized step throughput, reproduce all quantitative theorems, and trace turns with Bayesian wand deduction.',
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Run benchmarks, theorem analysis, and mastery CLI',
            code: `# Benchmark realistic, omniscient, and belief throughput (2048 envs)
.venv/bin/python scripts/bench_env.py

# Reproduce all quantitative proofs in docs/THEOREMS.md
.venv/bin/python scripts/analyze_theorems.py

# Trace turns with Shannon information gain and wand posteriors
.venv/bin/python -m cinco_paus.mastery --seed 7 --steps 4`,
          },
          {
            type: 'paragraph',
            text: 'See [Python & JAX RL API](/api/python-rl/) for benchmark numbers, [Bayesian Belief & GOFAI Solver](/api/solver/) for mastery CLI flags, and [Oracle Harness & Verification](/api/oracle/) for differential fuzzing commands.',
          },
        ],
      },
      {
        id: 'local-docs-site',
        heading: 'Running the Documentation Site Locally',
        blocks: [
          {
            type: 'paragraph',
            text: 'The site under `web/` uses Astro Starlight. A generator script (`web/scripts/generate_docs.ts`) builds all MDX pages, sidebar navigation, and asset manifests from typed TypeScript data modules.',
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Extract optional local sprites and run or build the docs site',
            code: `# Optional: slice local sprites from /Applications/CincoPaus.app
.venv/bin/python scripts/extract_wiki_assets.py

# Install Node dependencies and start dev server on 127.0.0.1:5173
pnpm --dir web install
pnpm --dir web run dev

# Build static HTML + Pagefind search index
pnpm --dir web run build
BASE_PATH=/cinco-paus pnpm --dir web run build`,
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Clean-Room Asset Fallback',
            paragraphs: [
              'Official sprites extracted into `web/public/assets/official/` are gitignored. If `/Applications/CincoPaus.app` is unavailable or `CLEAN_ASSETS=1` is set, `generate_docs.ts` automatically emits self-contained clean-room SVG icons into `web/public/assets/clean/`.',
            ],
          },
        ],
      },
    ],
  },

  /* ==========================================================================
     2. Architecture & Ontology (`project/architecture`)
     ========================================================================== */
  {
    slug: 'project/architecture',
    sidebarLabel: 'Architecture & Ontology',
    title: 'Architecture & Ontology',
    description:
      'Repository layout, crate boundaries, zero-allocation simulation invariants, CPU-to-JAX pipeline, and the canonical Portuguese-to-English glossary.',
    sectionGroup: 'getting-started',
    specBar: [
      { label: 'Crates', value: 'cinco-core · cinco-oracle · cinco-py', mono: true },
      { label: 'State Model', value: 'Copy · Zero Heap Alloc', mono: true },
      { label: 'Safety', value: '#![forbid(unsafe_code)]', mono: true },
    ],
    intro: [
      'The repository separates deterministic simulation, save serialization and oracle verification, batched Python/JAX bindings, and human-readable documentation into distinct layers with minimal dependencies.',
    ],
    sections: [
      {
        id: 'workspace-layout',
        heading: 'Workspace Layout',
        blocks: [
          {
            type: 'table',
            headers: ['Path', 'Role', 'Key Contents'],
            rows: [
              ['`crates/cinco-core/`', 'Pure simulation library', 'Zero-dependency Rust v1.10 rules, PRNG, levelgen, AI, artifacts, belief, observations, and solver'],
              ['`crates/cinco-oracle/`', 'Oracle codec and parity suite', 'Lossless 10-section `.monkeystate` codec (`save.rs`), state converter (`convert.rs`), JSONL trace loader, and parity tests'],
              ['`crates/cinco-py/`', 'PyO3 + Rayon extension', 'Compiled `cinco_paus._core` module exposing `VecEnv` and `SingleEnv`'],
              ['`python/cinco_paus/`', 'Python RL and mastery API', 'Public exports (`__init__.py`), `BufferedVecEnv` (`jax_env.py`), and mastery tracer (`mastery.py`)'],
              ['`tests/`', 'Python test suite', 'End-to-end tests for NumPy/JAX rollouts, mastery functions, and solver behavior'],
              ['`spec/`', 'Specifications and traces', 'Formal `SPEC.md`, verbatim PT/EN `tables/*.toml`, and permanent live oracle traces (`traces/*.jsonl`)'],
              ['`docs/`', 'Markdown references', 'Bilingual quick reference (`REFERENCE.md`) and theorem writeups (`THEOREMS.md`)'],
              ['`scripts/`', 'Verification and tools', 'Black-box macOS UI oracle, differential fuzzer, theorem analyzer, benchmark runner, and sprite extractor'],
              ['`web/`', 'Astro Starlight site', 'Typed data modules, MDX generator, interactive widgets, and unified codebase + game docs'],
            ],
          },
          {
            type: 'code',
            lang: 'text',
            caption: 'Crate and package dependency flow',
            code: `crates/cinco-core          (zero external dependencies, Copy state)
       |
       +--> crates/cinco-oracle   (serde, serde_json, thiserror)
       |           |
       +-----------+--> crates/cinco-py  (pyo3, numpy, rayon)
                               |
                               v
                      python/cinco_paus
                       |      |       |
                       v      v       v
                  jax_env  mastery  scripts/diff_fuzzer.py`,
          },
        ],
      },
      {
        id: 'core-design-invariants',
        heading: 'Core Design Invariants',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Zero heap allocations per step:** `GameState`, `WandBelief`, `Beam`, and `Zone` store all entities in fixed-size arrays (`[Actor; 25]`, `[FloorItem; 25]`, `[Tile; 25]`, `[WallKind; 30]`, `[Wand; 6]`) and derive `Copy`. Cloning a state for counterfactual lookahead or determinization is a flat memory copy.',
              '**Memory safety and lints:** Workspace lints set `unsafe_code = "forbid"` across `cinco-core` and `cinco-oracle`. `crates/cinco-py/Cargo.toml` sets `unsafe_code = "deny"` to accommodate PyO3 proc-macro FFI glue while keeping all handwritten Rust code free of `unsafe`.',
              '**Zero-cost static tracing:** `step<T: Trace>` uses monomorphized static dispatch. RL rollouts pass `NoopTrace` so every trace hook compiles away, whereas interactive calls (`SingleEnv.step_trace`) pass `VecTrace` to record structured `TraceEvent` items.',
              '**CPU Rayon to contiguous NumPy to JAX pipeline:** `VecEnv` releases the Python GIL via `py.detach` and steps environments in parallel across Rayon worker threads. `BufferedVecEnv` allocates contiguous C-order NumPy arrays once and passes mutable slices into `VecEnv.step_into`, ready for `jax.numpy.asarray` with zero per-step allocation.',
              '**Unified POMDP observation views:** `Omniscient`, `Realistic`, and `Belief` modes write identical shapes (`board`, `wands`, `globals`, `action_mask`) from one core `GameState`, enabling asymmetric actor-critic training without network shape changes.',
              '**Zero-cheating belief and solver isolation:** `WandBelief` and `cinco_core::solver` read only publicly observable fields. Unit tests explicitly scramble unrevealed slots, hidden seeds, and hidden decks to prove output invariance.',
            ],
          },
        ],
      },
      {
        id: 'canonical-ontology',
        heading: 'Canonical Ontology (AGENTS.md)',
        blocks: [
          {
            type: 'paragraph',
            text: 'The codebase enforces a strict one-name-per-concept vocabulary grounded in Michael Brough’s official Portuguese prose. Do not substitute synonyms across modules, docs, or tests.',
          },
          {
            type: 'table',
            headers: ['Portuguese', 'Canonical Name', 'Meaning'],
            rows: [
              ['`jogo`', '**`Game`**', 'Single 5-zone run (chain of up to 50 games = **`Streak`**)'],
              ['`zona`', '**`Zone`**', 'Single 5x5 room (`Zone 1..=5`, plus `SecretZone`)'],
              ['`Bruxo`', '**`Wizard`**', 'The player actor (`kind = -1`, max health `5`)'],
              ['`animal`', '**`Animal`**', 'One of the 5 non-player species (`Shrimp`, `Ghost`, `Lizard`, `Frog`, `Rooster`) with `friendly: bool`'],
              ['`amigo` / `inimigo`', '**`Friend`** / **`Foe`**', 'Alignment of an `Animal` (`friendly = true` vs. `friendly = false`)'],
              ['`varinha`', '**`Wand`**', 'One of the 5 active wands (`0..=4`) plus optional 6th wand (`5`, *Varinha Pessoal*)'],
              ['`efeito`', '**`Effect`**', 'One of the 50 wand effects (`0..=49`) occupying the 5 slots of a `Wand`'],
              ['`carga`', '**`Charge`**', 'Remaining uses of a `Wand`'],
              ['`raio`', '**`Beam`**', 'Trajectory cast by firing a `Wand` in a `Dir`'],
              ['`parede` / `obstrução`', '**`Wall`** / **`Lock`**', 'Tile-edge barrier (`1` = `Wall`, `2` = purple `Lock` opened by `Key`)'],
              ['`porta`', '**`Door`**', 'Outer-wall portal (`Entrance`, `Exit`, `SecretDoor`)'],
              ['`espinhos`', '**`Thorns`**', 'Floor hazard created by `Effect` #33 (*Os Espinhos*)'],
              ['*(floor object `0..=4`)*', '**`Item`**', 'Floor pickup (`Key`, `Gem`, `Potion`, `Book`, `Chest`)'],
              ['`tesouro`', '**`Treasure`**', 'Official treasure subset of `Item` (`Gem`, `Potion`, `Book`, `Chest`; excludes `Key`)'],
              ['`artefato`', '**`Artifact`**', 'One of the 10 run-spanning artifacts (`0..=9`)'],
              ['`saúde`', '**`Health`** (`hp`)', 'Hit points of the `Wizard`, an `Animal`, or a `Scarecrow`'],
              ['`ação`', '**`Action`**', 'One player input (`Move(Dir)`, `Cast { wand, dir }`, artifact target, or modal choice)'],
              ['`pontos`', '**`Score`**', 'Points accumulated in the current `Game`'],
            ],
          },
        ],
      },
      {
        id: 'coordinate-and-indexing-conventions',
        heading: 'Coordinate and Indexing Conventions',
        blocks: [
          {
            type: 'table',
            headers: ['Structure', 'Layout / Formula', 'Notes'],
            rows: [
              ['`Pos { x, y }`', '`x` in `0..5` (col), `y` in `0..5` (row)', 'Origin `(0, 0)` is top-left'],
              ['`Pos::index()`', '`x * 5 + y` (`0..25`)', 'Column-major flat tile index used by `tiles` and bitmasks'],
              ['`h_walls: [WallKind; 30]`', '`x * 6 + y` (`x in 0..5, y in 0..6`)', 'North edge of `(x, y)` is `x * 6 + y`; South is `x * 6 + y + 1`'],
              ['`v_walls: [WallKind; 30]`', '`x * 5 + y` (`x in 0..6, y in 0..5`)', 'West edge of `(x, y)` is `x * 5 + y`; East is `(x + 1) * 5 + y`'],
              ['`Dir` enum', '`West = 0, North = 1, East = 2, South = 3`', 'Matches `.monkeystate` door side encoding and `Action` indices'],
              ['RL `board` tensor', '`[y, x, c]` (`(5, 5, 31)`)', 'Row-major `(H, W, C)` layout for convolutional networks'],
            ],
          },
        ],
      },
    ],
  },

  /* ==========================================================================
     3. Rust Core (`api/rust-core`)
     ========================================================================== */
  {
    slug: 'api/rust-core',
    sidebarLabel: 'Rust Core (cinco-core)',
    title: 'Rust Core (cinco-core)',
    description:
      'Complete module-by-module reference for crates/cinco-core: types, MonkeyRng, GameState, step, Trace, beam tracing, and Rust examples.',
    sectionGroup: 'codebase-api',
    specBar: [
      { label: 'Crate', value: 'cinco-core', mono: true },
      { label: 'Dependencies', value: '0 (std only)', mono: true },
      { label: 'Modules', value: '12 public modules', mono: true },
    ],
    intro: [
      '`cinco-core` implements the complete *Cinco Paus* v1.10 (`1.91`) simulation with zero external crate dependencies and zero heap allocations during gameplay. All primary types are re-exported from the crate root (`crates/cinco-core/src/lib.rs`).',
    ],
    sections: [
      {
        id: 'module-reference',
        heading: 'Module Reference',
        blocks: [
          {
            type: 'table',
            headers: ['Module', 'Primary Symbols', 'Responsibility'],
            rows: [
              ['`rng`', '`MonkeyRng`', 'Exact 32-bit Monkey X LCG (`1664525`, `1013904223`) and forward-swap shuffle'],
              ['`types`', '`Dir`, `Pos`, `Door`, `WallKind`, `Animal`, `Item`, `Artifact`, `Action`, `AnimalUpgrade`, `Outcome`', 'Canonical enums, coordinates, `BOARD_SIZE = 5`, `TILE_COUNT = 25`'],
              ['`effect`', '`Effect`, `sample_slot`, `is_hard_ban`, `is_soft_ban`, `max_cross_wand_copies`', '50 effect IDs (`0..=49`), directed ban bitmasks, and exact slot sampling'],
              ['`zone`', '`Zone`, `generate`, `generate_secret`, `bfs_distances`', 'Procedural 5x5 room layout, connectivity repair, shortcuts, and BFS'],
              ['`beam`', '`Beam`, `BeamModifiers`, `edge_wall`, `trace`, `STEP_*`', 'Ray propagation with `Reflection > Penetration > Wrap` and `ShortBeam` rules'],
              ['`state`', '`GameState`, `Actor`, `ActorKind`, `Wand`, `WandSlot`, `Tile`, `FloorItem`, `ArtifactState`, `OwnedArtifact`, `Trace`, `NoopTrace`, `TraceEvent`', 'Fixed-size `Copy` simulation state and zero-cost trace hooks'],
              ['`step`', '`GameState::new`, `legal_actions_mask`, `step`', 'Fresh game initialization, 24-bit action mask, and full turn execution'],
              ['`ai`', '`step_animals`, `damage_animal`, `try_ghost_flee`, `splatter_blood`', 'Two-faction animal phase, BFS/retry pathfinding, and blood splatter'],
              ['`artifact`', '`use_artifact_tile`, `use_artifact_wand`, `use_artifact_slot`, `cast_personal_wand`, `choose_modal`, `enter_secret_door`, `start_next_streak_game`, `generate_animal_upgrades`, `escape_cloak_check`, `consume_escape_cloak`', 'All 10 artifacts, 80 upgrades (`0..=79`), Secret Room, modals, and Streak carryover'],
              ['`belief`', '`WandBelief`', 'Sound negative-evidence deduction and exact slot posterior computation'],
              ['`obs`', '`ObsMode`, `write_obs`, `write_action_mask`, `BOARD_CHANNELS`, `WAND_SLOT_DIM`, `GLOBAL_DIM`, `ACTION_COUNT`', 'Contiguous tensor encoding for `Omniscient`, `Realistic`, and `Belief` views'],
              ['`solver`', '`SolverConfig`, `SolverResult`, `MAX_LEGAL_ACTIONS`, `legal_actions`, `sample_world`, `evaluate`, `choose_action`', 'Zero-allocation POMDP determinized beam search and static evaluator'],
            ],
          },
        ],
      },
      {
        id: 'monkey-rng',
        heading: 'MonkeyRng (Exact 32-Bit LCG)',
        blocks: [
          {
            type: 'paragraph',
            text: '`MonkeyRng` replicates `monkey.random.Rnd()` bit-for-bit using wrapping 32-bit signed arithmetic. Every draw updates `seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223)` and returns `(((seed as u32) >> 8) & 0x00ff_ffff) as f32 / 16_777_216.0`.',
          },
          {
            type: 'table',
            headers: ['Method', 'Signature', 'Behavior'],
            rows: [
              ['`new`', '`const fn new(seed: i32) -> Self`', 'Initialize from a signed 32-bit Monkey X seed'],
              ['`seed`', '`const fn seed(self) -> i32`', 'Return the current 32-bit signed seed'],
              ['`next_f32`', '`fn next_f32(&mut self) -> f32`', 'Advance LCG once and return uniform float in `[0.0, 1.0)`'],
              ['`next_range_f32`', '`fn next_range_f32(&mut self, low: f32, high: f32) -> f32`', 'Advance once and map into `[low, high)`'],
              ['`next_index`', '`fn next_index(&mut self, len: usize) -> usize`', 'Return `(next_f32() * len as f32) as usize` clamped to `len - 1`'],
              ['`shuffle`', '`fn shuffle<T>(&mut self, slice: &mut [T])`', 'Exact forward swap loop (`for i in 0..len { swap(i, next_index(len)) }`)'],
            ],
          },
        ],
      },
      {
        id: 'action-and-outcome',
        heading: 'Action and Outcome',
        blocks: [
          {
            type: 'paragraph',
            text: '`Action` represents both single-`Game` RL inputs (`0..24`) and Milestone-2 `Artifact` and modal inputs. `Outcome` tracks whether the current 5-`Zone` run is `Playing`, `Won`, or `Lost`.',
          },
          {
            type: 'table',
            headers: ['Variant', 'Flat Index (`to_index`)', 'Meaning'],
            rows: [
              ['`Action::Move(Dir)`', '`Some(0..4)`', 'Move Wizard 1 tile, melee adjacent Animal, or enter Exit / Secret Door'],
              ['`Action::Cast { wand, dir }`', '`Some(4..24)` for `wand < 5`', 'Fire active Wand `0..=4` in `dir` (`4 + wand * 4 + dir as usize`)'],
              ['`Action::UseArtifactTile(Pos)`', '`None`', 'Target board tile with front active Artifact (`Haruspex`, `LongHand`, `PermutationSphere`, `FrogStatue`, `Scarecrow`, `Mushrooms`)'],
              ['`Action::UseArtifactWand(u8)`', '`None`', 'Target active Wand `0..5` with `RechargeLantern`'],
              ['`Action::UseArtifactSlot(u8)`', '`None`', 'Target owned Artifact slot `0..5` with `TrashRod` or `Trocar` swap'],
              ['`Action::CastPersonalWand(Dir)`', '`None`', 'Fire `PersonalWand` (`wands[5]`) in `dir`'],
              ['`Action::ChooseModal(u8)`', '`None`', 'Select option `0..=2` in an open modal dialog'],
            ],
          },
          {
            type: 'paragraph',
            text: 'Use `Action::from_index(idx: usize) -> Option<Action>` to decode indices in `0..Action::COUNT` (`24`). Indices outside `0..24` return `None`.',
          },
        ],
      },
      {
        id: 'gamestate-layout',
        heading: 'GameState Fields and Helpers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Construct a fresh single 5-`Zone` `Game` via `GameState::new(seed: i32)`. It initializes `entrance = Door::new(Dir::West, 0)`, samples all 6 `Wand`s with exact cross-wand copy caps, shuffles `extra_deck`, `zone_deck`, and `artifacts.deck`, and generates Zone 1.',
          },
          {
            type: 'table',
            headers: ['Field Group', 'Fields', 'Notes'],
            rows: [
              ['PRNG & AI order', '`rng: MonkeyRng`, `ai_dirs: [Dir; 4]`', '`ai_dirs` persists and shuffles in-place across turns'],
              ['Progression & counters', '`zone: u8`, `score: u16`, `gems: u8`, `keys: u8`, `action_counter: u8`, `reinforcements_spawned: u8`, `extra_treasures_spawned: u8`, `outcome: Outcome`', '`zone` is `0..=4`; `extra_treasures_spawned` caps at `MAX_EXTRA_TREASURES = 10`'],
              ['Doors & room flags', '`entrance: Door`, `exit: Door`, `secret_door: Option<Door>`, `locked_treasure: Option<Pos>`, `in_secret_room: bool`, `secret_zone: u8`', '`locked_treasure` becomes `None` when unlocked or removed'],
              ['Active turn buffs', '`strong_right_arm_wand: i8`, `protect_wand: i8`', '`-1` inactive, `0..=5` wand index, `6..=10` owned artifact sentinel (`6 + slot`)'],
              ['Board geometry', '`h_walls: [WallKind; 30]`, `v_walls: [WallKind; 30]`, `tiles: [Tile; 25]`', '`Tile { thorns_wand: i8, blood: u8 }`'],
              ['Wands', '`wands: [Wand; 6]`', '`wands[0..5]` active wands; `wands[5]` is `PersonalWand`; each holds `slots: [WandSlot; 5]` and `charges: u8`'],
              ['Entities & warp queues', '`actors: [Actor; 25]`, `actor_len: u8`, `wizard_slot: u8`, `warped_actors`, `items: [FloorItem; 25]`, `item_len: u8`, `warped_items`', '`actors[0]` is always the `Wizard`; `wizard_slot` preserves Monkey X serialized list position'],
              ['Treasure decks', '`extra_deck: [Item; 5]`, `extra_deck_len: u8`, `zone_deck: [Item; 5]`, `zone_deck_len: u8`', 'Popped from front (`index 0`)'],
              ['Streak & Artifacts', '`streak: u16`, `streak_score: u32`, `animal_upgrades: [u8; 10]`, `has_upgraded_animals: bool`, `artifacts: ArtifactState`', 'Active animal upgrades count is `((streak + 1) / 5).min(10)`'],
            ],
          },
          {
            type: 'table',
            headers: ['Method', 'Return Type', 'Purpose'],
            rows: [
              ['`actors()` / `items()`', '`&[Actor]` / `&[FloorItem]`', 'Live slices up to `actor_len` / `item_len`'],
              ['`wizard()` / `wizard_mut()`', '`&Actor` / `&mut Actor`', 'Direct reference to `actors[0]`'],
              ['`actor_at(pos)` / `item_at(pos)`', '`Option<usize>`', 'Index of on-board non-entering actor or floor item at `pos`'],
              ['`animal_mask()` / `beam_stop_mask()`', '`u32`', '25-bit tile masks for living animals and Trait #13 (`StopBeams`)'],
              ['`heal_actor(idx, amt)` / `heal_wizard(amt)`', '`()`', 'Heals up to archetype `max_hp()` and clears `Toxic`'],
              ['`active_animal_upgrade_count()`', '`usize`', 'Returns `((streak + 1) / 5).min(10)`'],
              ['`species_wand_upgrade(sp)` / `species_trait_upgrade(sp)`', '`Option<AnimalUpgrade>`', 'Active Streak wand (`0..=9`) or trait (`10..=19`) for `sp`'],
              ['`pop_extra_treasure()`', '`Item`', 'Pops front of `extra_deck`, refilling shuffled 5-bag when empty'],
            ],
          },
        ],
      },
      {
        id: 'step-legal-actions-trace',
        heading: 'Stepping, Legal Actions, and Tracing',
        blocks: [
          {
            type: 'paragraph',
            text: '`legal_actions_mask(state: &GameState) -> u32` returns a 24-bit mask where bit `i` is `1` iff `Action::from_index(i)` is legal. When `state.outcome != Outcome::Playing`, it returns `0`. For Milestone-2 Artifact and modal legality, call `cinco_core::solver::legal_actions(state, &mut buf)`.',
          },
          {
            type: 'paragraph',
            text: '`step<T: Trace>(state: &mut GameState, action: Action, trace: &mut T) -> bool` executes `action` in-place. It returns `true` if a turn executed and `false` if the action was illegal (leaving `state` unchanged).',
          },
          {
            type: 'table',
            headers: ['`TraceEvent` Variant', 'Fields'],
            rows: [
              ['`WizardMoved`', '`from: Pos, to: Pos`'],
              ['`WizardMelee`', '`target: Pos, damage: u8, killed: bool`'],
              ['`ItemCollected`', '`kind: Item, pos: Pos`'],
              ['`LocksOpened`', '*(unit)*'],
              ['`WandCast`', '`wand: u8, dir: Dir, beam_len: u8`'],
              ['`EffectTriggered`', '`slot: u8, effect: Effect`'],
              ['`AnimalDamaged`', '`pos: Pos, damage: u8, killed: bool`'],
              ['`AnimalMoved`', '`from: Pos, to: Pos`'],
              ['`AnimalAttacked`', '`from: Pos, reflected: bool`'],
              ['`AnimalWandCast`', '`from: Pos, upgrade: AnimalUpgrade`'],
              ['`ArtifactUsed`', '`artifact: Artifact`'],
              ['`SecretDoorEntered`', '*(unit)*'],
              ['`ModalResolved`', '`choice: u8`'],
              ['`ReinforcementSpawned`', '`pos: Pos`'],
              ['`ZoneEntered`', '`zone: u8`'],
            ],
          },
        ],
      },
      {
        id: 'beam-and-effect-helpers',
        heading: 'Beam Ray-Casting and Effect Sampling',
        blocks: [
          {
            type: 'paragraph',
            text: 'Low-level ray-casting and sampling functions are public so bots, solvers, and tests can inspect beam geometry or wand bans without stepping the full state.',
          },
          {
            type: 'code',
            lang: 'rust',
            caption: 'Inspect beam propagation and directed ban bitmasks',
            code: `use cinco_core::beam::{self, BeamModifiers};
use cinco_core::effect::{self, Effect};
use cinco_core::{Dir, GameState};

let state = GameState::new(42);
let mods = BeamModifiers {
    reflection: true,
    stop_mask: state.beam_stop_mask(),
    ..BeamModifiers::default()
};
let ray = beam::trace(
    &state.h_walls,
    &state.v_walls,
    state.wizard().pos,
    Dir::East,
    mods,
    state.animal_mask(),
);
let tiles = ray.tiles();
let banned = effect::is_hard_ban(Effect::Attack, Effect::Drain);
assert!(banned);`,
          },
        ],
      },
      {
        id: 'rust-bot-and-test-examples',
        heading: 'Custom Bot and Unit Test Examples',
        blocks: [
          {
            type: 'code',
            lang: 'rust',
            caption: 'Custom Rust Trace collector and test verifying turn events',
            code: `use cinco_core::{
    Action, GameState, Outcome, Trace, TraceEvent, WandBelief,
    legal_actions_mask, step,
};

#[derive(Default)]
struct LogTrace(Vec<TraceEvent>);

impl Trace for LogTrace {
    fn on_event(&mut self, event: TraceEvent) {
        self.0.push(event);
    }
}

#[test]
fn cast_emits_wand_event_and_keeps_sound_belief() {
    let mut state = GameState::new(101);
    let mut belief = WandBelief::new();
    let mask = legal_actions_mask(&state);

    // Pick first legal Cast action (indices 4..24).
    let cast_idx = (4..24).find(|&i| (mask & (1u32 << i)) != 0).unwrap();
    let action = Action::from_index(cast_idx).unwrap();

    let pre = state;
    let mut trace = LogTrace::default();
    assert!(step(&mut state, action, &mut trace));
    belief.observe_step(&pre, action, &state);

    assert!(trace.0.iter().any(|e| matches!(e, TraceEvent::WandCast { .. })));
    assert_ne!(state.outcome, Outcome::Won);

    for w in 0..5 {
        for s in 0..5 {
            let eff = state.wands[w].slots[s].effect;
            let dist = belief.slot_distribution(&state, w, s);
            assert!(dist[eff.id()] > 0.0);
        }
    }
}`,
          },
        ],
      },
    ],
  },

  /* ==========================================================================
     4. Python & JAX RL API (`api/python-rl`)
     ========================================================================== */
  {
    slug: 'api/python-rl',
    sidebarLabel: 'Python & JAX RL API',
    title: 'Python & JAX RL API',
    description:
      'Complete reference for cinco_paus: SingleEnv, VecEnv, BufferedVecEnv, all 24 action indices, exact 31/51/29 observation channels, auto-reset semantics, JAX rollout, and benchmarks.',
    sectionGroup: 'codebase-api',
    specBar: [
      { label: 'Package', value: 'cinco_paus', mono: true },
      { label: 'Obs Shapes', value: '(5,5,31) · (5,5,51) · (29,)', mono: true },
      { label: 'Actions', value: 'Discrete(24)', mono: true },
    ],
    intro: [
      'The `cinco_paus` package wraps `cinco-core` via PyO3, NumPy, and Rayon. It provides `VecEnv` and `BufferedVecEnv` for batched RL training in NumPy or JAX, plus `SingleEnv` for interactive simulation, tracing, `.monkeystate` loading, and solver queries.',
    ],
    sections: [
      {
        id: 'exports-and-constants',
        heading: 'Package Exports and Constants',
        blocks: [
          {
            type: 'table',
            headers: ['Symbol', 'Module', 'Value / Type'],
            rows: [
              ['`BOARD_CHANNELS`', '`cinco_paus`', '`31` (channels per 5x5 tile)'],
              ['`WAND_SLOT_DIM`', '`cinco_paus`', '`51` (`50` effects + `1` revealed flag)'],
              ['`GLOBAL_DIM`', '`cinco_paus`', '`29` (scalar state features)'],
              ['`ACTION_COUNT`', '`cinco_paus`', '`24` (`4` moves + `20` wand casts)'],
              ['`EFFECT_COUNT`', '`cinco_paus`', '`50` (canonical Wand Effect count)'],
              ['`ACTION_NAMES`', '`cinco_paus`', '24-element `tuple[str, ...]` (`"Move(West)"` to `"Cast(w4, South)"`)'],
              ['`VecEnv`, `SingleEnv`', '`cinco_paus`', 'Native PyO3 classes compiled in `cinco_paus._core`'],
              ['`BufferedVecEnv`, `StepBatch`', '`cinco_paus.jax_env`', 'Pre-allocated contiguous buffer wrapper for JAX'],
            ],
          },
        ],
      },
      {
        id: 'vecenv-and-buffered-vecenv',
        heading: 'VecEnv and BufferedVecEnv',
        blocks: [
          {
            type: 'paragraph',
            text: '`VecEnv` runs `num_envs` independent games in parallel across Rayon threads with the Python GIL released. `BufferedVecEnv` wraps `VecEnv` and reuses 11 pre-allocated C-contiguous NumPy buffers via `step_into` for zero per-step allocation.',
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'Constructor signature shared by VecEnv and BufferedVecEnv',
            code: `VecEnv(
    num_envs: int,
    seed: int = 0,
    obs_mode: str = "belief",      # "omniscient" | "realistic" | "belief"
    max_steps: int = 500,          # 0 disables truncation
    win_bonus: float = 0.0,
    loss_penalty: float = 0.0,
    zone_bonus: float = 0.0,
    num_threads: int = 0,          # 0 uses Rayon global thread pool
)`,
          },
          {
            type: 'table',
            headers: ['Class & Method', 'Returns', 'Notes'],
            rows: [
              ['`VecEnv.num_envs`', '`int`', 'Read-only batch size'],
              ['`VecEnv.reset(seed=None)`', '`(board, wands, globals, action_mask)`', 'Reseeds all envs if `seed` is given; else advances per-env reset RNG'],
              ['`VecEnv.observe(obs_mode=None)`', '`(board, wands, globals, action_mask)`', 'Re-encodes current states under any mode without stepping'],
              ['`VecEnv.step(actions)`', '`(board, wands, globals, mask, reward, done, truncated, info)`', '`actions` is contiguous 1D `int32`; `info` holds `episode_*` arrays'],
              ['`VecEnv.step_into(actions, ...11 arrays)`', '`None`', 'Writes outputs in-place into C-contiguous buffers'],
              ['`BufferedVecEnv.reset(seed=None)`', '`StepBatch`', 'Resets and refreshes pre-allocated host buffers'],
              ['`BufferedVecEnv.step(actions)`', '`StepBatch`', 'Converts `actions` to contiguous `int32` and calls `step_into`'],
              ['`BufferedVecEnv.observe(obs_mode)`', '`(board, wands, globals, action_mask)`', 'Allocates an auxiliary view (e.g. `"omniscient"` critic obs)'],
            ],
          },
          {
            type: 'table',
            caption: 'Fields of `StepBatch` (frozen dataclass returned by `BufferedVecEnv`)',
            headers: ['Field', 'Shape', 'Dtype', 'Description'],
            rows: [
              ['`board`', '`(N, 5, 5, 31)`', '`float32`', 'Spatial tile tensor `[env, y, x, c]`'],
              ['`wands`', '`(N, 5, 5, 51)`', '`float32`', 'Active wand slot features `[env, wand, slot, feat]`'],
              ['`globals`', '`(N, 29)`', '`float32`', 'Normalized scalar game features'],
              ['`action_mask`', '`(N, 24)`', '`bool`', 'Strict legality mask for next action'],
              ['`reward`', '`(N,)`', '`float32`', 'Step reward including configured bonuses'],
              ['`done`', '`(N,)`', '`bool`', 'True when `outcome` became `Won` or `Lost`'],
              ['`truncated`', '`(N,)`', '`bool`', 'True when `!done` and `steps >= max_steps`'],
              ['`episode_score`', '`(N,)`', '`int32`', 'Terminal score (nonzero only when `done` or `truncated`)'],
              ['`episode_zone`', '`(N,)`', '`uint8`', 'Terminal 0-based zone index (`0..=4`)'],
              ['`episode_won`', '`(N,)`', '`bool`', 'True iff episode ended in `Outcome::Won`'],
              ['`episode_steps`', '`(N,)`', '`uint32`', 'Total executed actions in the finished episode'],
            ],
          },
        ],
      },
      {
        id: 'single-env',
        heading: 'SingleEnv API',
        blocks: [
          {
            type: 'paragraph',
            text: '`SingleEnv` manages a single `GameState` and `WandBelief`. Unlike `VecEnv`, it never auto-resets on game end and exposes full tracing, counterfactual cloning, Milestone-2 artifact/modal actions, `.monkeystate` loading, and the Rust lookahead solver.',
          },
          {
            type: 'table',
            headers: ['Method', 'Signature', 'Returns / Behavior'],
            rows: [
              ['`SingleEnv(...)`', '`(seed=1, obs_mode="belief")`', 'Start a fresh single 5-Zone game'],
              ['`from_monkeystate(...)`', '`@staticmethod (raw, obs_mode="belief")`', 'Decode any live `.monkeystate` string into `SingleEnv` (raises `ValueError` on Title Menu saves)'],
              ['`copy()`', '`() -> SingleEnv`', 'Zero-overhead deep clone of state and belief'],
              ['`reset(seed=1)`', '`(seed=1) -> (board, wands, globals, mask)`', 'Reset to a fresh game and clear belief'],
              ['`observe(obs_mode=None)`', '`(obs_mode=None) -> (board, wands, globals, mask)`', 'Single-env arrays `(5,5,31)`, `(5,5,51)`, `(29,)`, `(24,)`'],
              ['`step(action)`', '`(action: int) -> (b, w, g, m, reward, done, info)`', 'Raw score-delta reward; `info` has `executed`, `score`, `zone`, `hp`, `outcome`, `steps`'],
              ['`step_trace(action)`', '`(action: int) -> (list[dict], bool)`', 'Step with `VecTrace` and return `(events, executed)`'],
              ['`legal_actions()`', '`() -> list[int]`', 'Currently legal action indices in `0..24`'],
              ['`solve_action(...)`', '`(determinizations=8, depth=2, beam_width=6, seed=0)`', 'Run GIL-free POMDP solver; returns action dict (see [Solver](/api/solver/))'],
              ['`slot_beliefs()`', '`() -> ndarray (5, 5, 50) float32`', 'Exact per-slot Bayesian posterior distributions'],
              ['`eliminated_masks()`', '`() -> list[list[int]]`', '5x5 array of 64-bit sound negative-evidence bitmasks'],
              ['`render_ascii()`', '`() -> str`', 'Compact ASCII diagram of board, walls, actors, items, and wands'],
              ['`summary()`', '`() -> dict`', 'State dict including `wands` (omniscient IDs + revealed flags), `streak`, `active_artifacts`, `modal`, `owned_artifacts`'],
              ['`use_artifact_tile(x, y)`', '`(x: int, y: int) -> (events, executed)`', 'Execute `Action::UseArtifactTile(Pos::new(x, y))`'],
              ['`use_artifact_wand(wand)`', '`(wand: int) -> (events, executed)`', 'Execute `RechargeLantern` on wand `0..5`'],
              ['`use_artifact_slot(slot)`', '`(slot: int) -> (events, executed)`', 'Execute `TrashRod` restore or `Trocar` swap on slot `0..5`'],
              ['`cast_personal_wand(dir)`', '`(dir: str) -> (events, executed)`', 'Accepts `"west"`/`"w"`/`"left"`, `"north"`/`"n"`/`"up"`, `"east"`/`"e"`/`"right"`, `"south"`/`"s"`/`"down"`'],
              ['`choose_modal(choice)`', '`(choice: int) -> (events, executed)`', 'Resolve open modal choice `0..=2`'],
              ['`start_next_streak_game()`', '`() -> None`', 'Advance to next game in a Streak, preserving owned artifacts and upgrades'],
            ],
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'No to_monkeystate on SingleEnv',
            paragraphs: [
              '`SingleEnv` supports loading saves via `SingleEnv.from_monkeystate(raw)`, not serializing back to `.monkeystate`. Use `cinco_oracle::SaveState::encode` in Rust or `scripts/diff_fuzzer.py` in Python when constructing `.monkeystate` payloads.',
            ],
          },
        ],
      },
      {
        id: 'action-space',
        heading: 'Action Space Encoding (24 Discrete Actions)',
        blocks: [
          {
            type: 'paragraph',
            text: 'All RL environments use a flat discrete action space of size `ACTION_COUNT = 24`. Direction ordering is always `West (0)`, `North (1)`, `East (2)`, `South (3)`. Wand casts map via `index = 4 + wand * 4 + dir`.',
          },
          {
            type: 'table',
            headers: ['Index', '`ACTION_NAMES[i]`', 'Rust `Action`', 'Legality Rule'],
            rows: [
              ['`0`', '`Move(West)`', '`Action::Move(Dir::West)`', 'Wizard unrooted and West edge Open, Exit Door, or Secret Door (`keys >= 5`)'],
              ['`1`', '`Move(North)`', '`Action::Move(Dir::North)`', 'Wizard unrooted and North edge Open, Exit Door, or Secret Door (`keys >= 5`)'],
              ['`2`', '`Move(East)`', '`Action::Move(Dir::East)`', 'Wizard unrooted and East edge Open, Exit Door, or Secret Door (`keys >= 5`)'],
              ['`3`', '`Move(South)`', '`Action::Move(Dir::South)`', 'Wizard unrooted and South edge Open, Exit Door, or Secret Door (`keys >= 5`)'],
              ['`4`', '`Cast(w0, West)`', '`Action::Cast { wand: 0, dir: West }`', 'Wand 0 `charges > 0` and West edge Open + in-bounds'],
              ['`5`', '`Cast(w0, North)`', '`Action::Cast { wand: 0, dir: North }`', 'Wand 0 `charges > 0` and North edge Open + in-bounds'],
              ['`6`', '`Cast(w0, East)`', '`Action::Cast { wand: 0, dir: East }`', 'Wand 0 `charges > 0` and East edge Open + in-bounds'],
              ['`7`', '`Cast(w0, South)`', '`Action::Cast { wand: 0, dir: South }`', 'Wand 0 `charges > 0` and South edge Open + in-bounds'],
              ['`8`', '`Cast(w1, West)`', '`Action::Cast { wand: 1, dir: West }`', 'Wand 1 `charges > 0` and West edge Open + in-bounds'],
              ['`9`', '`Cast(w1, North)`', '`Action::Cast { wand: 1, dir: North }`', 'Wand 1 `charges > 0` and North edge Open + in-bounds'],
              ['`10`', '`Cast(w1, East)`', '`Action::Cast { wand: 1, dir: East }`', 'Wand 1 `charges > 0` and East edge Open + in-bounds'],
              ['`11`', '`Cast(w1, South)`', '`Action::Cast { wand: 1, dir: South }`', 'Wand 1 `charges > 0` and South edge Open + in-bounds'],
              ['`12`', '`Cast(w2, West)`', '`Action::Cast { wand: 2, dir: West }`', 'Wand 2 `charges > 0` and West edge Open + in-bounds'],
              ['`13`', '`Cast(w2, North)`', '`Action::Cast { wand: 2, dir: North }`', 'Wand 2 `charges > 0` and North edge Open + in-bounds'],
              ['`14`', '`Cast(w2, East)`', '`Action::Cast { wand: 2, dir: East }`', 'Wand 2 `charges > 0` and East edge Open + in-bounds'],
              ['`15`', '`Cast(w2, South)`', '`Action::Cast { wand: 2, dir: South }`', 'Wand 2 `charges > 0` and South edge Open + in-bounds'],
              ['`16`', '`Cast(w3, West)`', '`Action::Cast { wand: 3, dir: West }`', 'Wand 3 `charges > 0` and West edge Open + in-bounds'],
              ['`17`', '`Cast(w3, North)`', '`Action::Cast { wand: 3, dir: North }`', 'Wand 3 `charges > 0` and North edge Open + in-bounds'],
              ['`18`', '`Cast(w3, East)`', '`Action::Cast { wand: 3, dir: East }`', 'Wand 3 `charges > 0` and East edge Open + in-bounds'],
              ['`19`', '`Cast(w3, South)`', '`Action::Cast { wand: 3, dir: South }`', 'Wand 3 `charges > 0` and South edge Open + in-bounds'],
              ['`20`', '`Cast(w4, West)`', '`Action::Cast { wand: 4, dir: West }`', 'Wand 4 `charges > 0` and West edge Open + in-bounds'],
              ['`21`', '`Cast(w4, North)`', '`Action::Cast { wand: 4, dir: North }`', 'Wand 4 `charges > 0` and North edge Open + in-bounds'],
              ['`22`', '`Cast(w4, East)`', '`Action::Cast { wand: 4, dir: East }`', 'Wand 4 `charges > 0` and East edge Open + in-bounds'],
              ['`23`', '`Cast(w4, South)`', '`Action::Cast { wand: 4, dir: South }`', 'Wand 4 `charges > 0` and South edge Open + in-bounds'],
            ],
          },
          {
            type: 'paragraph',
            text: 'Passing an illegal action index (`action_mask[a] == False`) executes a no-op: state and `steps` remain unchanged, and `SingleEnv.step` reports `info["executed"] = False`. Always mask policy logits with `action_mask`.',
          },
        ],
      },
      {
        id: 'observation-space',
        heading: 'Observation Space Specification',
        blocks: [
          {
            type: 'paragraph',
            text: 'All three `obs_mode` settings emit identical shapes from `crates/cinco-core/src/obs.rs`: `board` `(5, 5, 31)`, `wands` `(5, 5, 51)`, `globals` `(29,)`, and `action_mask` `(24,)` (prefixed by batch dimension `N` in `VecEnv` and `BufferedVecEnv`).',
          },
          {
            type: 'table',
            headers: ['Mode', 'Unrevealed `wands[w, s, 0..50]`', '`wands[w, s, 50]`', 'Intended Use'],
            rows: [
              ['`omniscient`', 'One-hot ground-truth `Effect` (`1.0` at true ID)', '`0.0` (`1.0` if revealed)', 'Privileged oracle critics and upper-bound RL'],
              ['`realistic`', 'All zeros (`0.0`); skips belief tracking during step', '`0.0` (`1.0` if revealed)', 'Strict raw POMDP policies (recurrent or memory networks)'],
              ['`belief`', 'Exact `WandBelief` marginal probabilities summing to `1.0`', '`0.0` (`1.0` if revealed)', 'Belief-augmented POMDP policies and human mastery'],
            ],
          },
          {
            type: 'table',
            caption: 'Spatial `board` channels (`[y, x, c]`, `BOARD_CHANNELS = 31`, verified against `obs.rs`)',
            headers: ['Channel', 'Feature', 'Value / Normalization'],
            rows: [
              ['`0`', 'Wizard present', '`1.0` on Wizard tile'],
              ['`1`', 'Wizard Health', '`wizard.hp / 5.0`'],
              ['`2`', 'Shrimp present', '`1.0` (`Animal::Shrimp = 0`)'],
              ['`3`', 'Ghost present', '`1.0` (`Animal::Ghost = 1`)'],
              ['`4`', 'Lizard present', '`1.0` (`Animal::Lizard = 2`)'],
              ['`5`', 'Frog present', '`1.0` (`Animal::Frog = 3`)'],
              ['`6`', 'Rooster present', '`1.0` (`Animal::Rooster = 4`)'],
              ['`7`', 'Non-Wizard actor Health', '`animal.hp / 4.0`, or `scarecrow.hp / 5.0`'],
              ['`8`', 'Animal asleep', '`1.0` if `actor.asleep`'],
              ['`9`', 'Animal poisoned (Toxic)', '`1.0` if `actor.poisoned`'],
              ['`10`', 'Animal toxic counter', '`actor.toxic_counter / 4.0`'],
              ['`11`', 'Friendly alignment', '`1.0` for friendly Animal or Scarecrow'],
              ['`12`', 'Entering flag', '`1.0` for reinforcement Frog waiting at Entrance'],
              ['`13`', 'Floor Key', '`1.0` (`Item::Key = 0`)'],
              ['`14`', 'Floor Gem', '`1.0` (`Item::Gem = 1`)'],
              ['`15`', 'Floor Potion', '`1.0` (`Item::Potion = 2`)'],
              ['`16`', 'Floor Book', '`1.0` (`Item::Book = 3`)'],
              ['`17`', 'Floor Chest', '`1.0` (`Item::Chest = 4`)'],
              ['`18`', 'Floor Thorns', '`1.0` if `tile.has_thorns()`'],
              ['`19`', 'Floor Blood', '`1.0` if `tile.blood > 0`'],
              ['`20..23`', 'Solid `Wall` on edge', '`20`: West, `21`: North, `22`: East, `23`: South'],
              ['`24..27`', 'Purple `Lock` on edge', '`24`: West, `25`: North, `26`: East, `27`: South'],
              ['`28`', 'Exit Door tile', '`1.0` at `state.exit.tile()`'],
              ['`29`', 'Entrance Door tile', '`1.0` at `state.entrance.tile()`'],
              ['`30`', 'Locked Treasure tile', '`1.0` at `state.locked_treasure` (`0.0` once unlocked)'],
            ],
          },
          {
            type: 'table',
            caption: 'Active `wands` tensor (`[wand 0..5, slot 0..5, c]`, `WAND_SLOT_DIM = 51`)',
            headers: ['Channel', 'Feature', 'Value'],
            rows: [
              ['`0..49`', 'Effect ID `0..49`', 'Revealed: one-hot `1.0`; unrevealed: mode-dependent (`omniscient` one-hot, `realistic` `0.0`, `belief` posterior)'],
              ['`50`', 'Revealed flag', '`1.0` if `slot.revealed`, else `0.0`'],
            ],
          },
          {
            type: 'table',
            caption: 'Global scalar vector `globals` (`GLOBAL_DIM = 29`, verified against `obs.rs`)',
            headers: ['Index', 'Feature', 'Value / Normalization'],
            rows: [
              ['`0..4`', 'Active wand charges', '`wands[w].charges / 10.0` for `w in 0..5`'],
              ['`5..9`', 'Active wand chargeable flag', '`1.0` if `wands[w].charges > 0`, else `0.0`'],
              ['`10..14`', 'Current Zone one-hot', '`1.0` at `10 + state.zone` (`zone in 0..5`)'],
              ['`15`', 'Wizard Health', '`wizard.hp / 5.0`'],
              ['`16`', 'Current Score', '`state.score / 50.0`'],
              ['`17`', 'Stored Gems', '`state.gems / 5.0`'],
              ['`18`', 'Stored Keys', '`state.keys / 5.0`'],
              ['`19`', 'Action counter', '`state.action_counter / 24.0`'],
              ['`20`', 'Reinforcements spawned', '`state.reinforcements_spawned / 5.0`'],
              ['`21`', 'Wizard rooted flag', '`1.0` if `wizard.rooted_wand >= 0`, else `0.0`'],
              ['`22`', 'Strong Right Arm flag', '`1.0` if `strong_right_arm_wand >= 0`, else `0.0`'],
              ['`23`', 'Warped actors count', '`state.warped_actor_len / 5.0`'],
              ['`24`', 'Warped items count', '`state.warped_item_len / 5.0`'],
              ['`25..28`', 'Exit Door side one-hot', '`25`: West, `26`: North, `27`: East, `28`: South'],
            ],
          },
        ],
      },
      {
        id: 'reward-and-autoreset',
        heading: 'Reward, Termination, Truncation, and Auto-Reset',
        blocks: [
          {
            type: 'paragraph',
            text: 'Each `VecEnv` step computes reward from the pre-reset transition state:',
          },
          {
            type: 'code',
            lang: 'text',
            caption: 'Exact per-step reward formula in crates/cinco-py/src/lib.rs',
            code: `reward = (post.score - pre.score)
       + (zone_bonus    if post.zone > pre.zone else 0.0)
       + (win_bonus     if post.outcome == Won  else 0.0)
       - (loss_penalty  if post.outcome == Lost else 0.0)`,
          },
          {
            type: 'bullets',
            items: [
              '**Termination:** `done = (outcome != Outcome::Playing)`.',
              '**Truncation:** `truncated = !done && max_steps > 0 && steps >= max_steps`. Passing `max_steps = 0` disables step-limit truncation.',
              '**Auto-reset (`VecEnv` and `BufferedVecEnv`):** When `done || truncated`, final metrics (`episode_score`, `episode_zone`, `episode_won`, `episode_steps`) are recorded from the terminating state, then the slot immediately resets to its next seeded episode. The returned `board`, `wands`, `globals`, and `action_mask` belong to the newly reset episode.',
              '**Non-terminal metrics:** Whenever `!(done || truncated)`, `episode_score`, `episode_zone`, `episode_steps` are `0` and `episode_won` is `False`.',
              '**SingleEnv:** `SingleEnv.step` uses raw `reward = post.score - pre.score` and does not auto-reset.',
            ],
          },
        ],
      },
      {
        id: 'asymmetric-actor-critic-jax',
        heading: 'Asymmetric Actor-Critic JAX Rollout Example',
        blocks: [
          {
            type: 'paragraph',
            text: 'Because `belief` and `omniscient` observations share identical tensor shapes, an actor can consume `batch` directly while a privileged critic reads `env.observe("omniscient")` at the same timestep.',
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'Asymmetric belief actor + omniscient critic rollout in JAX',
            code: `import jax
import jax.numpy as jnp
import numpy as np
from cinco_paus.jax_env import BufferedVecEnv

env = BufferedVecEnv(
    num_envs=512,
    seed=42,
    obs_mode="belief",
    win_bonus=10.0,
    zone_bonus=1.0,
)
batch = env.reset(seed=42)
key = jax.random.key(0)

@jax.jit
def sample_masked(logits: jax.Array, mask: jax.Array, k: jax.Array):
    masked = jnp.where(mask, logits, -1e9)
    k, sub = jax.random.split(k)
    acts = jax.random.categorical(sub, masked, axis=-1)
    return acts.astype(jnp.int32), k

for _ in range(32):
    # Actor inputs (belief POMDP, zero-copy views)
    actor_board = jnp.asarray(batch.board)
    actor_wands = jnp.asarray(batch.wands)
    actor_glob = jnp.asarray(batch.globals)
    mask = jnp.asarray(batch.action_mask)

    # Critic inputs (omniscient ground-truth wand effects)
    cb, cw, cg, _ = env.observe("omniscient")
    critic_wands = jnp.asarray(cw)

    # Replace uniform zeros with actor_net(actor_board, actor_wands, ...)
    logits = jnp.zeros((env.num_envs, 24), dtype=jnp.float32)
    acts_j, key = sample_masked(logits, mask, key)
    batch = env.step(np.asarray(acts_j))`,
          },
        ],
      },
      {
        id: 'benchmark-throughput',
        heading: 'Benchmark Throughput',
        blocks: [
          {
            type: 'paragraph',
            text: 'Measured on Apple Silicon M-series hardware at `num_envs = 2048` using `scripts/bench_env.py` (`400` vectorized steps = `819,200` transitions per mode).',
          },
          {
            type: 'table',
            headers: ['Observation Mode', 'Raw Rust + Rayon (`step_into`)', 'End-to-End Python + NumPy'],
            rows: [
              ['`realistic` (strict POMDP)', '`3.13M` steps/sec', '`2.69M` steps/sec'],
              ['`omniscient` (oracle critic)', '`2.93M` steps/sec', '`2.68M` steps/sec'],
              ['`belief` (Bayesian POMDP)', '`2.16M` steps/sec', '`1.96M` steps/sec'],
            ],
          },
        ],
      },
    ],
  },

  /* ==========================================================================
     5. Bayesian Belief & GOFAI Solver (`api/solver`)
     ========================================================================== */
  {
    slug: 'api/solver',
    sidebarLabel: 'Bayesian Belief & GOFAI Solver',
    title: 'Bayesian Belief & GOFAI Solver',
    description:
      'Sound negative-evidence WandBelief deduction, POMDP determinized lookahead solver in Rust and Python, and the cinco_paus.mastery CLI and toolkit.',
    sectionGroup: 'codebase-api',
    specBar: [
      { label: 'Belief', value: 'WandBelief (200 B, Copy)', mono: true },
      { label: 'Solver', value: 'cinco_core::solver', mono: true },
      { label: 'Mastery CLI', value: 'python -m cinco_paus.mastery', mono: true },
    ],
    intro: [
      'Three cooperating components handle partial observability and planning: `WandBelief` computes sound per-slot posteriors, `cinco_core::solver` runs belief-determinized expectimax/beam search, and `cinco_paus.mastery` provides human-readable turn narration and counterfactual probe ranking.',
    ],
    sections: [
      {
        id: 'wand-belief',
        heading: 'Bayesian Deduction (WandBelief)',
        blocks: [
          {
            type: 'paragraph',
            text: '`WandBelief` (`crates/cinco-core/src/belief.rs`) stores a `5 x 5` matrix of 64-bit elimination masks (`eliminated: [[u64; 5]; 5]`, `200` bytes, `Copy`). Bit `e` in `eliminated[w][s]` is set iff `Effect(e)` has been soundly ruled out for slot `s` of active `Wand` `w` using only observable history.',
          },
          {
            type: 'paragraph',
            text: 'The soundness unit test (`belief_elimination_is_100_percent_sound_across_3000_games`) verifies across 3,000 full games that the true hidden `Effect` is never eliminated and always keeps strictly positive posterior mass.',
          },
          {
            type: 'table',
            caption: 'Observable negative-evidence rules in `WandBelief::observe_step`',
            headers: ['Observation Context', 'Deduced Eliminations / Hygiene'],
            rows: [
              ['Zone exit (`post.zone > pre.zone`)', 'Rules out `Savings (34)` on any active wand whose `charges` in `1..6` did not increase'],
              ['Slot hidden or replaced (`Forget`, `Haruspex +2`, `TrashRod +73`, `WandForget`)', 'Clears `eliminated[w][s] = 0` on affected slots so stale negative evidence is never retained'],
              ['Wizard tile `(x, y)` visibility', 'Rules out `Identify (46)` if unrevealed stayed unrevealed, or `Forget (47)` if revealed stayed revealed (when no `Teleport`/`Forget`)'],
              ['Beam stop condition (`obs_beam`)', 'Reconstructs the beam using revealed modifiers only; rules out `Penetration (40)`, `Wrap (41)`, `Reflection (42)`, and `ShortBeam (43)` when their trigger conditions were met without firing'],
              ['Outer border hits', 'Rules out `StrongRightArm (17)` (East), `EarthHeal (16)` (South when wounded), `Energy (18)` (North column at 0 charges), `LeftRoot (19)` (West with charge remaining), `TheExit (32)` (when `last_outer` did not become `post.exit`)'],
              ['Turn-phase outcomes', 'Rules out `Instant (44)` when an active `Animal` acted and timer advanced; rules out `Protect (45)` when Wizard lost HP to enemy attack'],
              ['Wall geometry', 'Rules out `Build (30)` if adding the front wall keeps connectivity, `Demolition (31)` if beam hit an inner wall, `Thorns (33)` if beam crossed an empty 0-wall tile'],
              ['Pure non-mutating casts', 'Rules out `Attack`, `Polymorph`, `TimeWarp`, `Sleep`, `Toxic`, species deaths, `FinishOff`, `Goliath`, `ExpensiveKill`, `Blood`, `TheMirror`, `Collection`, `OddAndEven`, `ExactTarget`, `Teleport`, `NewShrimp`, `LostTreasure`, `Explosion`, `TheEarthquake` when their observable targets were present'],
            ],
          },
          {
            type: 'paragraph',
            text: 'Calling `write_slot_distribution(state, wand, slot, out)` or `slot_distribution(state, wand, slot) -> [f32; 50]` combines `eliminated[w][s]`, positional bans (`Additional != slot 0`, `Golden != slot 4`), `Drain` availability (`state.has_upgraded_animals`), duplicate bans, compile-time directed `HardBan` bitmasks (`hard_ban_after` / `hard_ban_before`), and exact `(1/3)^k` weighting over revealed directed `SoftBan` partners (`soft_ban_after` / `soft_ban_before`).',
          },
        ],
      },
      {
        id: 'gofai-solver-architecture',
        heading: 'Determinized Lookahead Solver (cinco_core::solver)',
        blocks: [
          {
            type: 'paragraph',
            text: 'The solver (`crates/cinco-core/src/solver.rs`) operates strictly under POMDP observability. Its determinization seed (`observable_seed`) hashes only public fields (`zone`, `score`, `action_counter`, Wizard `pos`/`hp`, `actor_len`), and `sample_world` resamples all hidden RNG, `ai_dirs`, Treasure decks, `secret_zone`, unoffered Artifact deck tail, and unrevealed wand slots (including `PersonalWand`).',
          },
          {
            type: 'table',
            headers: ['Symbol', 'Signature / Fields', 'Description'],
            rows: [
              ['`MAX_LEGAL_ACTIONS`', '`pub const MAX_LEGAL_ACTIONS: usize = 64`', 'Fixed stack buffer capacity for `legal_actions`'],
              ['`SolverConfig`', '`{ determinizations, depth, beam_width, seed }`', '`Default`: `(8, 2, 6, 0)`; `SolverConfig::strong()`: `(16, 3, 8, 0)`'],
              ['`SolverResult`', '`{ action: Action, value: f32, legal_count: usize }`', 'Chosen action, expected risk-averse value, and total legal actions'],
              ['`legal_actions`', '`fn(state, &mut [Action; 64]) -> usize`', 'Enumerates modals, 24 base actions, `PersonalWand`, active Artifact targets, and `Trocar` swaps'],
              ['`sample_world`', '`fn(state, belief, &mut MonkeyRng) -> GameState`', 'Samples one consistent world respecting `WandBelief`, intra-wand bans, and `max_cross_wand_copies`'],
              ['`evaluate`', '`fn(state, belief) -> f32`', 'Static heuristic combining concave `HP_VALUE`, `ZONE_VALUE`, BFS distances, bipartite parity, artifacts, economy, and information value'],
              ['`choose_action`', '`fn(state, belief, cfg) -> Option<SolverResult>`', 'Runs root wand deduplication, determinized beam search, and loss-averse scoring (`lambda = 1.35`)'],
            ],
          },
          {
            type: 'ordered',
            items: [
              '**Root symmetry pruning:** `wand_representatives` collapses observably identical active wands (same charges, same elimination masks, same revealed slots) and caps root candidates at `(beam_width * 2).max(12)` while keeping all legal `Move` and `ChooseModal` actions.',
              '**Determinized rollouts:** For each of `determinizations` sampled worlds, `choose_action` steps every root candidate and updates a cloned `WandBelief`.',
              '**Discounted beam follow-up:** For `depth > 1`, `search_ply` combines `0.03 * immediate + 0.97 * search_ply(...)` across the top `beam_width` follow-ups. At `ply >= 2`, casts are restricted to wands with at least one revealed slot whenever legal moves exist.',
              '**Loss-averse aggregation:** Downside deltas `v < base_eval` are scaled by `1.35` relative to `base_eval` before averaging across determinized worlds.',
            ],
          },
          {
            type: 'code',
            lang: 'rust',
            caption: 'Rust: running the solver loop with SolverConfig',
            code: `use cinco_core::{
    GameState, NoopTrace, Outcome, SolverConfig, WandBelief,
    choose_action, step,
};

let mut state = GameState::new(7);
let mut belief = WandBelief::new();
let cfg = SolverConfig::default();

while state.outcome == Outcome::Playing {
    let Some(res) = choose_action(&state, &belief, cfg) else {
        break;
    };
    let pre = state;
    if step(&mut state, res.action, &mut NoopTrace) {
        belief.observe_step(&pre, res.action, &state);
    }
}`,
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'Python: dispatching SingleEnv.solve_action across all Action kinds',
            code: `from cinco_paus import SingleEnv

env = SingleEnv(seed=7, obs_mode="belief")
res = env.solve_action(determinizations=8, depth=2, beam_width=6, seed=0)

kind = res["action_kind"]
if kind in ("move", "cast"):
    events, ok = env.step_trace(int(res["action"]))
elif kind == "use_artifact_tile":
    x, y = res["pos"]
    events, ok = env.use_artifact_tile(x, y)
elif kind == "use_artifact_wand":
    events, ok = env.use_artifact_wand(int(res["wand"]))
elif kind == "use_artifact_slot":
    events, ok = env.use_artifact_slot(int(res["slot"]))
elif kind == "cast_personal_wand":
    events, ok = env.cast_personal_wand(str(res["dir"]))
elif kind == "choose_modal":
    events, ok = env.choose_modal(int(res["choice"]))`,
          },
          {
            type: 'paragraph',
            text: 'When `state.outcome != Outcome::Playing`, `SingleEnv.solve_action` returns `{"action": None, "action_kind": "none", "value": float, "legal_count": 0}`. Passing `0` for `determinizations`, `depth`, or `beam_width` raises `ValueError`.',
          },
        ],
      },
      {
        id: 'mastery-toolkit',
        heading: 'Human-Mastery Toolkit (cinco_paus.mastery)',
        blocks: [
          {
            type: 'paragraph',
            text: '`python/cinco_paus/mastery.py` pairs `SingleEnv` with the verbatim Portuguese and English tables in `spec/tables/*.toml` to narrate turns, compute Shannon entropy in bits, rank counterfactual probes, and inspect live `.monkeystate` files.',
          },
          {
            type: 'table',
            headers: ['Function', 'Signature', 'Output'],
            rows: [
              ['`load_catalog`', '`(tables_dir=SPEC_TABLES_DIR) -> Catalog`', 'Loads `effects`, `animals`, `items`, `artifacts`, `artifact_upgrades`, and `animal_upgrades` from TOML'],
              ['`slot_entropies`', '`(env: SingleEnv) -> np.ndarray`', 'Shape `(5, 5)` `float64` Shannon entropy in bits per active wand slot'],
              ['`total_entropy`', '`(env: SingleEnv) -> float`', 'Sum of Shannon entropy across all 25 active wand slots'],
              ['`rank_probe_actions`', '`(env: SingleEnv) -> list[ProbeRecommendation]`', 'Clones `env` per legal action and sorts by `(won, survived, hp_delta >= 0, round(info_gain_bits, 4), score_delta)`'],
              ['`explain_turn`', '`(env, action, catalog=None) -> TurnReport`', 'Steps `env` via `step_trace`, computes entropy reduction, and formats narration lines (`report.render()`)'],
              ['`describe_wand`', '`(env, wand, *, top_k=5, catalog=None) -> str`', 'Renders known effects or top-`k` Bayesian candidates, entropy, and elimination counts for wand `0..=4`'],
              ['`inspect_save`', '`(raw_monkeystate, *, catalog=None) -> str`', 'Renders ASCII board, Streak/Artifact inventory, all 5 wand belief tables, and top 5 probes'],
            ],
          },
          {
            type: 'table',
            caption: 'CLI flags for `python -m cinco_paus.mastery`',
            headers: ['Flag', 'Type / Default', 'Effect'],
            rows: [
              ['`--seed`', '`int` (default `1`)', 'Seed for a fresh `SingleEnv(seed, obs_mode="belief")`'],
              ['`--steps`', '`int` (default `3`)', 'Number of highest-information-gain turns to trace'],
              ['`--save`', '`Path` (default `None`)', 'Path to a `.monkeystate` text file; runs `inspect_save` and exits'],
            ],
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'Python: probe ranking, turn narration, and wand posterior printout',
            code: `from cinco_paus import SingleEnv
from cinco_paus.mastery import (
    describe_wand,
    explain_turn,
    inspect_save,
    rank_probe_actions,
)

env = SingleEnv(seed=7, obs_mode="belief")
best = rank_probe_actions(env)[0]
print(explain_turn(env, best.action).render())
print(describe_wand(env, 0, top_k=5))

# Inspect any live .monkeystate string directly:
# print(inspect_save(raw_monkeystate_str))`,
          },
        ],
      },
    ],
  },

  /* ==========================================================================
     6. Oracle Harness & Verification (`api/oracle`)
     ========================================================================== */
  {
    slug: 'api/oracle',
    sidebarLabel: 'Oracle Harness & Verification',
    title: 'Oracle Harness & Verification',
    description:
      'Lossless .monkeystate codec (cinco-oracle), JSONL trace schema, permanent trace corpus, black-box macOS UI oracle, differential fuzzer CLI, theorem reproduction, and save safety.',
    sectionGroup: 'codebase-api',
    specBar: [
      { label: 'Codec', value: 'crates/cinco-oracle', mono: true },
      { label: 'Traces', value: 'spec/traces/*.jsonl', mono: true },
      { label: 'Fuzzer', value: 'scripts/diff_fuzzer.py', mono: true },
    ],
    intro: [
      'Every game rule in `cinco-core` is verified against the official macOS build of *Cinco Paus* v1.10 (`1.91`) using lossless `.monkeystate` serialization, permanent `(before, actions, after)` trace corpora, and an automated differential fuzzer.',
    ],
    sections: [
      {
        id: 'monkeystate-codec',
        heading: 'Lossless .monkeystate Codec (cinco-oracle)',
        blocks: [
          {
            type: 'paragraph',
            text: '`crates/cinco-oracle/src/save.rs` decodes and re-encodes `.monkeystate` strings byte-for-byte. Every save string consists of 10 semicolon-delimited CSV sections.',
          },
          {
            type: 'table',
            headers: ['Section', 'Struct Field', 'Layout and Contents'],
            rows: [
              ['`0`', '`meta: Vec<i32>`', 'Format version (`40`) and 20 global settings/stats ints (`meta[1]` streak score, `meta[2]` streak wins, `meta[12]` gems, `meta[13]` keys, `meta[17..19]` exit coord; no trailing comma)'],
              ['`1`', '`game: Option<GameSave>`', 'Empty on Title Menu; otherwise active `Game` header (`seed`, `zone`, `score`, `gems`, `keys`, doors, `action_counter`, `header_15_19`), `h_walls` (`5x6`), `v_walls` (`6x5`), `tiles` (`5x5`), `wands` (`6`), `actors` / `warped_actors` (`11` ints each), `items` / `warped_items` (`3` ints each), `active_artifacts`, `modal[4]`, `deck_a`, `remaining_themes`, `tail` (`secret_zone`)'],
              ['`2`', '`extra_2: Vec<i32>`', 'Warped actors carried across Zone 5 Victory (`[count, 10 ints per actor]`, or `[0]`)'],
              ['`3`', '`extra_3: Vec<i32>`', 'Warped items carried across Zone 5 Victory (`[count, 3 ints per item]`, or `[0]`)'],
              ['`4`', '`discovered_effects: [i32; 50]`', '50 discovered-Effect encyclopedia flags (`0..=49`)'],
              ['`5`', '`artifacts: [ArtifactSlot; 5]`', '5 owned Artifact slots (`fields: [id, u0, u1, u2, u3]`, `rgb: [r, g, b]`)'],
              ['`6`', '`extra_6: [i32; 10]`', '10 encoded Streak Animal upgrades (`kind * 5 + species`, `0..=99`)'],
              ['`7`', '`artifact_deck: [i32; 12]`', '`[owned_count, _, 10 shuffled Artifact IDs]`'],
              ['`8`', '`extra_8: Vec<i32>`', 'Offered Artifact upgrade history (`[count, id...]`)'],
              ['`9`', '`extra_9: Vec<i32>`', 'Raw trailing CSV ints'],
            ],
          },
          {
            type: 'table',
            caption: 'Key Rust functions in `crates/cinco-oracle`',
            headers: ['Symbol', 'Module', 'Purpose'],
            rows: [
              ['`SaveState::decode(&str)`', '`save`', 'Parse all 10 sections into `Result<SaveState, SaveError>`'],
              ['`SaveState::encode(&self)`', '`save`', 'Re-emit exact `.monkeystate` string verbatim'],
              ['`SaveState::normalized(&self)`', '`save`', 'Zero visual-only wand `rgb` and `hue_raw` fields for gameplay comparison'],
              ['`save_to_game_state(&SaveState, &GameSave, ai_dirs)`', '`convert`', 'Convert decoded save into `cinco_core::GameState`, keeping `actors[0]` as Wizard and setting `wizard_slot`'],
              ['`load_traces(&Path)`', '`trace`', 'Parse a `.jsonl` trace file into `Result<Vec<Trace>, TraceError>`'],
            ],
          },
        ],
      },
      {
        id: 'trace-schema-and-corpus',
        heading: 'Trace Schema and Permanent Suites',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every ground-truth run recorded from `CincoPaus.app` is stored as one JSON object per line under `spec/traces/*.jsonl`, matching `cinco_oracle::Trace`.',
          },
          {
            type: 'code',
            lang: 'json',
            caption: 'Canonical cinco_oracle::Trace JSONL record schema',
            code: `{
  "id": "example_trace_01",
  "note": "Short description of verified mechanic",
  "before": "<10-section .monkeystate string>",
  "actions": [
    { "kind": "move", "dir": "east" },
    { "kind": "cast", "wand": 0, "dir": "north" }
  ],
  "after": "<10-section .monkeystate string>"
}`,
          },
          {
            type: 'paragraph',
            text: 'Supported tagged `Action` kinds in `crates/cinco-oracle/src/trace.rs` are `move` (`dir`), `cast` (`wand`, `dir`), `use_artifact_tile` (`x`, `y`), `use_artifact_wand` (`wand`), `use_artifact_slot` (`slot`), `cast_personal_wand` (`dir`), and `choose_modal` (`choice`).',
          },
          {
            type: 'table',
            caption: 'Permanent trace files in `spec/traces/` and their Cargo parity tests',
            headers: ['File', 'Parity Test', 'Coverage'],
            rows: [
              ['`wand_sampling.jsonl`', '`wand_sampling_parity`', '`HardBan`, non-short-circuiting `SoftBan` `1/3` rolls, `Golden` & `Additional` slot rules'],
              ['`levelgen.jsonl`', '`levelgen_parity`', 'Procedural wall generation, shortcuts, locks, doors, items, and spawns across Zones 1–5'],
              ['`turn_basics.jsonl`, `beam.jsonl`, `animal_ai.jsonl`, `effects.jsonl`', '`full_step_parity`', 'Core moves, melee, beam modifier priority (`42 > 40 > 41`, `43`), animal AI/retry, and all single-Game effects'],
              ['`milestone2.jsonl`, `m2_oracle_batch.jsonl`, `fan_quirks.jsonl`', '`full_step_parity`', 'All 10 Artifacts, 20 Streak Animal upgrades, Secret Room, 3-stage 5-Gem modals, and v1.10 quirks'],
              ['`artifact_upgrades.jsonl`', '`full_step_parity`', 'All 80 official Artifact upgrades (`0..=79`), including sentinel IDs and edge interactions'],
              ['`full_game_replay.jsonl`', '`full_step_parity`', 'Continuous un-synced multi-Zone replays through Zone 5 Victory'],
              ['`fuzz_adversarial.jsonl`, `fuzz_live_games.jsonl`', '`full_step_parity`', 'Synthesized adversarial suites and multi-turn live differential trajectories'],
              ['`fuzz_regressions.jsonl`', '*(divergence log)*', 'Empty when zero live divergences remain; captures any 1-turn mismatch'],
            ],
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Cold-Boot Item Shimmer Parity',
            paragraphs: [
              'On Frame 1 after launching from a `.monkeystate` save, `CincoPaus.app` draws 1 LCG float per on-screen floor `Item` for its shimmer timer (and per cold-loaded `warped_items` entry when it materializes in the next `Zone`). Both `full_step_parity.rs` and `scripts/diff_fuzzer.py` model this exact cold-boot draw count so 32-bit `Seed` checks match with zero false positives.',
            ],
          },
        ],
      },
      {
        id: 'black-box-ui-oracle',
        heading: 'Black-Box macOS UI Oracle and Save Safety',
        blocks: [
          {
            type: 'paragraph',
            text: '`scripts/oracle.py` and `scripts/oracle_driver.swift` treat `CincoPaus.app` strictly as a black box. No binary patching, decryption, or memory inspection is ever performed.',
          },
          {
            type: 'ordered',
            items: [
              'Compile `scripts/oracle_driver.swift` with `swiftc -O` to `/tmp/cinco_oracle_driver` if outdated.',
              'Terminate any running instance of `com.mightyvision.cinco` and write the `.monkeystate` string via `defaults write` to `~/Library/Containers/com.mightyvision.cinco/Data/Library/Preferences/com.mightyvision.cinco`.',
              'Launch `CincoPaus.app`, wait `boot_wait >= 2.4` seconds for splash fade-in, and drive native CoreGraphics `CGEvent` drags/taps via `oracle_driver.swift`.',
              'Quit the app cleanly, read the resulting `.monkeystate` via `defaults read`, validate the `Trace` schema, and restore the user’s baseline save.',
            ],
          },
          {
            type: 'table',
            caption: 'Commands supported by `scripts/oracle_driver.swift`',
            headers: ['Command', 'Arguments', 'Action'],
            rows: [
              ['`move` / `fastmove`', '`north|south|east|west`', 'Board swipe drag (`950ms` or `250ms` settle wait)'],
              ['`cast` / `fastcast`', '`<wand 0..4>:<dir>[:<wx>:<wy>]`', 'Drag wand from top rack onto directional tile adjacent to Wizard'],
              ['`tap` / `dbltap`', '`<x>:<y>`', 'Single or double click at window-relative coordinates'],
              ['`hold`', '`<x>:<y>:<ms>`', 'Press and hold at window-relative coordinates'],
              ['`drag`', '`<x0>:<y0>:<x1>:<y1>`', 'Arbitrary drag gesture across the window'],
              ['`wait`', '`<ms>`', 'Sleep for `<ms>` milliseconds'],
              ['`shot` / `pressshot`', '`<path>` / `<x>:<y>:<path>`', 'Capture window screenshot via `screencapture` (optional held press)'],
              ['`repl`', '*(stdin loop)*', 'Keep driver attached to window; execute one command per line until `quit`'],
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            title: 'Save-File Safety Protocol',
            paragraphs: [
              'The user’s original save plist is backed up at `spec/oracle_cases/initial_save_backup.plist`. Always run `oracle.restore_backup()` in a `finally` block so the original save is restored after any oracle or fuzzer run.',
              'Never commit personal metadata (Apple ID or Game Center plist keys) or copyrighted assets from `CincoPaus.app`. Commit only sanitized `.monkeystate` strings and structured traces.',
            ],
          },
        ],
      },
      {
        id: 'differential-fuzzer',
        heading: 'Differential Fuzzer (scripts/diff_fuzzer.py)',
        blocks: [
          {
            type: 'paragraph',
            text: '`scripts/diff_fuzzer.py` combines a lossless Python `.monkeystate` codec with an exact `SingleEnv` parity comparator and three execution modes.',
          },
          {
            type: 'table',
            headers: ['CLI Flag', 'Choices / Default', 'Purpose'],
            rows: [
              ['`--dry-run`', 'boolean flag', 'Zero-GUI check: codec roundtrip on `spec/traces/*.jsonl`, historical trace sanity check, adversarial case simulation, and CPU `SingleEnv` invariant fuzzing'],
              ['`--mode`', '`adversarial` | `live-games`', 'Live GUI differential execution against `CincoPaus.app`'],
              ['`--suite`', '`effects`, `ai_artifacts`, `all`, `redteam_cast`, `redteam_ai`, `redteam_streak`, `redteam_artifacts`, `redteam` (default `all`)', 'Selects adversarial test suite modules (`fuzz_cases_*.py`)'],
              ['`--policy`', '`random` | `gofai` (default `gofai`)', 'Action selection policy for `--mode live-games`'],
              ['`--games` / `--max-turns`', '`5` / `60`', 'Game count and turn cap for `--mode live-games`'],
              ['`--cpu-games` / `--cpu-max-turns`', '`25` / `60`', 'CPU invariant fuzzing budget during `--dry-run`'],
              ['`--seed`', '`202601`', 'Base RNG seed for live games and random policy'],
              ['`--filter` / `--resume`', '`None` / flag', 'Substring filter on adversarial case IDs; skip cases already logged in `fuzz_adversarial.jsonl`'],
              ['`--boot-wait` / `--post-wait`', '`2.6` / `0.45`', 'App launch wait (`>= 2.4s`) and post-action settle wait in seconds'],
            ],
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Differential fuzzer usage (CPU dry-run and live GUI modes)',
            code: `# 1. Zero-GUI validation (safe to run headless or in CI)
.venv/bin/python scripts/diff_fuzzer.py --dry-run --suite all

# 2. Live GUI adversarial suite against CincoPaus.app
.venv/bin/python scripts/diff_fuzzer.py \\
  --mode adversarial --suite redteam --resume

# 3. Live GUI multi-turn differential games driven by GOFAI solver
.venv/bin/python scripts/diff_fuzzer.py \\
  --mode live-games --policy gofai --games 5 --max-turns 60`,
          },
        ],
      },
      {
        id: 'theorem-reproduction',
        heading: 'Theorem Reproduction (scripts/analyze_theorems.py)',
        blocks: [
          {
            type: 'paragraph',
            text: '`scripts/analyze_theorems.py` derives every quantitative table in `docs/THEOREMS.md` and [07. Mathematical Proofs](/theorems/) directly from the compiled `cinco_paus` extension and verifies every cited trace ID against `spec/traces/*.jsonl`.',
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Recompute all theorems and verify cited trace IDs',
            code: `.venv/bin/python scripts/analyze_theorems.py`,
          },
          {
            type: 'bullets',
            items: [
              '**Theorem 1 & Wand Sampling:** Exact `HARDBAN` clique structure, `ShrimpCocktail (5)` positional skew (`3.34x`), and the `Golden (39)` terminal-slot unlock (`31.11%` of wands vs. `0.00%`).',
              '**Theorem 2 & Scouting EIG:** Expected Shannon information gain across target types and board geometries (East L-corners vs. 3-wall U-niches).',
              '**Theorem 3 & 4 (Combat & Parity):** Blind-fire vs. melee 3-HP crossover (`N = 50,000` casts/species) and bipartite parity conservation (`N = 10,000` Zones, 1-on-1 Rust duels).',
              '**Theorem 5 & 6 (Economy & Atlas):** `extra_deck` 5-bag `5x` variance reduction (`N = 100,000`), exact card-counting tables, and procedural Zone 1–5 + Secret Room statistics (`60,000` Zones total).',
              '**Trace Cross-Check:** Confirms every cited trace ID exists verbatim in `spec/traces/*.jsonl`.',
            ],
          },
        ],
      },
    ],
  },
];
