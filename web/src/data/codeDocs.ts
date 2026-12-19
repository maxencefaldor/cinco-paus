import type { CodeDocPage } from './types';

export const CODE_DOCS: readonly CodeDocPage[] = [
  /* ==========================================================================
     1. Quickstart (`project/quickstart`)
     ========================================================================== */
  {
    slug: 'project/quickstart',
    sidebarLabel: 'Quickstart',
    title: 'Quickstart',
    description:
      'Prerequisites, Rust and Python build commands, runnable examples, CLI tools, and local documentation preview.',
    sectionGroup: 'getting-started',
    intro: [
      'This page covers toolchain setup, building the Rust workspace and Python extension, running the test suites, and serving the documentation locally.',
    ],
    sections: [
      {
        id: 'prerequisites',
        heading: 'Prerequisites',
        blocks: [
          {
            type: 'paragraph',
            text: 'Install the Rust and Python toolchains below to compile `cinco-core`, run oracle parity tests, and build the `cinco_paus` Python extension.',
          },
          {
            type: 'table',
            headers: ['Component', 'Requirement', 'Source'],
            rows: [
              ['Rust toolchain', 'Edition `2024`, minimum Rust `1.100`', '`Cargo.toml`'],
              [
                'Python runtime',
                'Python >= 3.11 declared in `pyproject.toml` (verified locally on Python 3.15.2)',
                '`pyproject.toml`',
              ],
              ['Extension builder', '`maturin >= 1.16, < 2.0`, managed with `uv`', '`pyproject.toml`'],
              ['Python packages', '`numpy >= 2.0`; optional `jax >= 0.5`, `pytest >= 8.0`', '`pyproject.toml`'],
              ['Documentation site', 'Node.js and `pnpm` (Astro `7.5`, Starlight `0.43`)', '`web/package.json`'],
              ['macOS live oracle (optional)', 'Local `/Applications/CincoPaus.app` v1.10 and `swiftc`', '`scripts/oracle.py`'],
            ],
          },
        ],
      },
      {
        id: 'build-and-test-rust',
        heading: 'Rust Build',
        blocks: [
          {
            type: 'paragraph',
            text: 'The Cargo workspace contains three crates: `cinco-core`, `cinco-oracle`, and `cinco-python`. Run the release test suite and Clippy checks from the repository root.',
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Run the Rust test suite',
            code: `cargo test --release
cargo clippy --all-targets -- -D warnings`,
          },
          {
            type: 'bullets',
            items: [
              '`cinco-core` runs unit tests (`rng`, `observation`, `step`, `belief`), `exhaustive_mechanics.rs`, and `solver_tests.rs`.',
              '`cinco-oracle` runs lossless `.monkeystate` roundtrip tests plus `wand_sampling_parity`, `zone_generation_parity`, and `full_step_parity` against `spec/traces/*.jsonl`.',
              'The workspace sets `unsafe_code = "forbid"` in `Cargo.toml` (`deny` in `cinco-python` only for PyO3’s generated Python wrapper code) and enables Clippy `all` plus `pedantic` lints.',
            ],
          },
        ],
      },
      {
        id: 'build-and-test-python',
        heading: 'Python Build',
        blocks: [
          {
            type: 'paragraph',
            text: 'Create an isolated virtual environment with `uv`, install dependencies, compile `cinco_paus._core` in release mode with `maturin`, and run the Python test suite.',
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Build the Python extension',
            code: `uv venv
source .venv/bin/activate
uv pip install maturin numpy jax pytest
maturin develop --release
pytest -v`,
          },
          {
            type: 'paragraph',
            text: 'The `pytest` suite checks environment determinism, observation shapes, JAX rollouts, turn inspection, and solver actions.',
          },
        ],
      },
      {
        id: 'minimal-examples',
        heading: 'Examples',
        blocks: [
          {
            type: 'paragraph',
            text: 'Start with a single deterministic game in Python (`Environment`) or pure Rust (`cinco_core`).',
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'Python Environment example',
            code: `from cinco_paus import Environment

environment = Environment(seed=7)
actions = environment.legal_actions()
action = actions[0]
board, wands, globals, mask, reward, done, info = environment.step(action)
print(f"score={info['score']} health={info['health']} done={done}")`,
          },
          {
            type: 'bullets',
            items: [
              '`Environment(seed=7)` starts one deterministic five-Zone game from seed `7`.',
              '`environment.legal_actions()` returns the list of legal action indices (`0` to `23`) for the current turn.',
              '`environment.step(action)` executes the chosen action and returns observation arrays, `reward`, `done`, and `info`.',
              '`info["score"]`, `info["health"]`, and `done` report the Wizard’s Score, Health, and game-over state after the turn.',
            ],
          },
          {
            type: 'paragraph',
            text: 'See [Python](/api/python/) for batched training environments and [Solver](/api/solver/) for belief tracking and lookahead search.',
          },
          {
            type: 'code',
            lang: 'rust',
            caption: 'Rust cinco_core example',
            code: `use cinco_core::{Action, DiscardTrace, GameState, legal_actions_mask, step};

let mut state = GameState::new(7);
let mask = legal_actions_mask(&state);
let index = mask.trailing_zeros() as usize;
let action = Action::from_index(index).expect("legal action");
step(&mut state, action, &mut DiscardTrace);
println!("score={} outcome={:?}", state.score, state.outcome);`,
          },
          {
            type: 'paragraph',
            text: '`GameState::new(7)` starts a deterministic game, `legal_actions_mask` returns a 24-bit mask of legal inputs, and `step` advances `state` in place with `DiscardTrace` so the compiler removes all logging overhead.',
          },
        ],
      },
      {
        id: 'benchmarks',
        heading: 'Benchmarks',
        blocks: [
          {
            type: 'paragraph',
            text: 'Two scripts measure vectorized simulator throughput and reproduce every quantitative theorem table.',
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Benchmark CLI commands',
            code: `# Benchmark parallel simulator throughput across observation modes (2048 games)
python scripts/benchmark_environment.py

# Reproduce all quantitative proofs in docs/THEOREMS.md
python scripts/verify_theorems.py`,
          },
          {
            type: 'paragraph',
            text: 'See [Python](/api/python/) for throughput numbers, [Solver](/api/solver/) for the turn inspector CLI, and [Oracle](/api/oracle/) for differential fuzzing commands.',
          },
        ],
      },
      {
        id: 'local-docs-site',
        heading: 'Local Docs',
        blocks: [
          {
            type: 'paragraph',
            text: 'The site under `web/` uses Astro Starlight. A generator script (`web/scripts/generate_docs.ts`) builds all MDX pages, sidebar navigation, and asset manifests from typed TypeScript data modules.',
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Serve or build the documentation site',
            code: `# Optional: re-extract sprites or optional sound effects from /Applications/CincoPaus.app
python scripts/extract_game_assets.py

# Install Node dependencies and start dev server on 127.0.0.1:5173
pnpm --dir web install
pnpm --dir web run dev

# Build static HTML and Pagefind search index
pnpm --dir web run build
BASE_PATH=/cinco-paus pnpm --dir web run build`,
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Visual Assets',
            paragraphs: [
              'Official visual sprites in `web/public/assets/official/` (`title.png`, `title2.png`, `sprites/`, and `zones/`) are tracked in git, so the site renders official game sprites out of the box. Only extracted audio files under `web/public/assets/official/sounds/` are gitignored.',
              'Run `scripts/extract_game_assets.py` only when re-extracting local sprites or adding optional sound effects from `/Applications/CincoPaus.app`. Setting `CLEAN_ASSETS=1` makes `generate_docs.ts` emit self-contained clean-room SVG icons under `web/public/assets/clean/`.',
            ],
          },
        ],
      },
    ],
  },

  /* ==========================================================================
     2. Architecture (`project/architecture`)
     ========================================================================== */
  {
    slug: 'project/architecture',
    sidebarLabel: 'Architecture',
    title: 'Architecture',
    description:
      'Repository layout, package boundaries, core design rules, and the canonical game glossary.',
    sectionGroup: 'getting-started',
    intro: [
      'The repository separates deterministic simulation, save verification, Python bindings, and documentation into distinct layers with minimal dependencies.',
    ],
    sections: [
      {
        id: 'package-layers',
        heading: 'Package Layers',
        blocks: [
          {
            type: 'paragraph',
            text: 'The project keeps pure Rust simulation code separate from the Python package that users import. You never import `cinco-python` directly; `maturin` compiles `cinco-python` into a native binary inside `cinco_paus`.',
          },
          {
            type: 'table',
            headers: ['Package', 'Location', 'Role'],
            rows: [
              [
                '`cinco-core`',
                '`crates/cinco-core/`',
                'Pure Rust simulator with zero external dependencies. Implements all v1.10 rules, belief tracking, observation arrays, and lookahead search.',
              ],
              [
                '`cinco-oracle`',
                '`crates/cinco-oracle/`',
                'Rust save codec and parity test crate. Decodes `.monkeystate` files and verifies `cinco-core` against recorded game traces.',
              ],
              [
                '`cinco-python`',
                '`crates/cinco-python/`',
                'Internal Rust crate compiled by `maturin` into the native extension binary `cinco_paus._core`. Exposes `VectorizedEnvironment` and `Environment` via PyO3 and Rayon.',
              ],
              [
                '`cinco_paus`',
                '`python/cinco_paus/`',
                'Public Python package that you `import cinco_paus` from. Wraps `cinco_paus._core` and adds `BufferedVectorizedEnvironment` (`jax_environment.py`) plus the turn inspector CLI (`inspector.py`).',
              ],
            ],
          },
          {
            type: 'code',
            lang: 'text',
            caption: 'Workspace dependency flow',
            code: `crates/cinco-core          (zero external dependencies, fixed-size state)
       |
       +--> crates/cinco-oracle   (serde, serde_json, thiserror)
       |           |
       +-----------+--> crates/cinco-python  (pyo3, numpy, rayon)
                               |
                               v
                      python/cinco_paus
                       |         |         |
                       v         v         v
             jax_environment  inspector  scripts/differential_fuzzer.py`,
          },
        ],
      },
      {
        id: 'workspace-layout',
        heading: 'Crate Layout',
        blocks: [
          {
            type: 'table',
            headers: ['Path', 'Role', 'Key Contents'],
            rows: [
              ['`crates/cinco-core/`', 'Pure simulation library', 'Zero-dependency Rust v1.10 rules, random number generator, zone generation, AI, artifacts, belief, observations, and solver'],
              ['`crates/cinco-oracle/`', 'Oracle codec crate', 'Lossless 10-section `.monkeystate` codec (`save.rs`), state converter (`convert.rs`), JSONL trace loader, and parity tests'],
              ['`crates/cinco-python/`', 'Internal PyO3 crate', 'Compiled into `cinco_paus._core`, exposing `VectorizedEnvironment` and `Environment`'],
              ['`python/cinco_paus/`', 'Public Python package', 'Public exports (`__init__.py`), `BufferedVectorizedEnvironment` (`jax_environment.py`), and turn inspector (`inspector.py`)'],
              ['`tests/`', 'Python test suite', 'End-to-end tests for NumPy and JAX rollouts, inspector functions, and solver behavior'],
              ['`spec/`', 'Specifications', 'Formal `SPEC.md`, verbatim PT/EN `tables/*.toml`, and permanent live oracle traces (`traces/*.jsonl`)'],
              ['`docs/`', 'Markdown references', 'Bilingual quick reference (`REFERENCE.md`) and theorem writeups (`THEOREMS.md`)'],
              ['`scripts/`', 'Verification scripts', 'Black-box macOS UI oracle, differential fuzzer, theorem verifier, benchmark runner, and asset extractor'],
              ['`web/`', 'Astro Starlight site', 'Typed data modules, MDX generator, interactive widgets, and documentation pages'],
            ],
          },
        ],
      },
      {
        id: 'core-design-invariants',
        heading: 'Design Rules',
        blocks: [
          {
            type: 'bullets',
            items: [
              '**Fixed-Size State (No Heap Allocations):** `GameState`, `WandBelief`, `Beam`, and `Zone` store all tiles, walls, actors, items, and wands in fixed-size arrays directly inside each struct instead of dynamically grown heap lists (`Vec` or `HashMap`). They implement Rust `Copy`, meaning Rust duplicates them with a fast direct byte copy and no heap allocation or custom clone code. Advancing a turn never asks the memory allocator for space, and copying a state to test candidate moves is instant.',
              '**No Unsafe Rust:** `cinco-core` and `cinco-oracle` forbid `unsafe` blocks at compile time to prevent memory bugs. `crates/cinco-python/Cargo.toml` sets `deny` instead of `forbid` only because PyO3’s generated Python wrapper code emits internal `unsafe` blocks, while all handwritten Rust code stays completely safe.',
              '**Optional Turn Tracing:** `step` takes a `Trace` hook that receives turn events. When you pass `DiscardTrace`, the compiler removes all logging code so training loops pay zero speed cost. When you want a turn log (such as `Environment.step_with_trace`), pass a trace collector instead to record every move, damage hit, and effect trigger.',
              '**Pre-Allocated Python Buffers:** `VectorizedEnvironment` releases Python’s Global Interpreter Lock (GIL, which normally lets only one Python thread run at a time) so Rayon CPU threads step thousands of games at once. `BufferedVectorizedEnvironment` allocates plain NumPy arrays once at startup and lets Rust overwrite them in place each step via `step_into`, avoiding Python allocation overhead.',
              '**Uniform Observation Shapes:** All three visibility modes (`omniscient` with hidden wands exposed, `realistic` with hidden wands masked, and `belief` with Bayesian wand probabilities) output identical array shapes (`board`, `wands`, `globals`, `action_mask`). You can switch modes or pair a hidden-state policy with a full-information value network during training without changing model input shapes.',
              '**No Hidden-State Leaks:** `WandBelief` and `cinco_core::solver` read only what a human player can see on screen. Unit tests scramble all hidden wand slots, random seeds, and upcoming decks to prove the solver produces the exact same output.',
            ],
          },
        ],
      },
      {
        id: 'canonical-ontology',
        heading: 'Canonical Glossary',
        blocks: [
          {
            type: 'paragraph',
            text: 'The codebase enforces one canonical term per concept grounded in Michael Brough’s official Portuguese text. Do not substitute synonyms across modules, docs, or tests.',
          },
          {
            type: 'table',
            headers: ['Portuguese', 'Canonical Name', 'Meaning'],
            rows: [
              ['`jogo`', '**`Game`**', 'Single 5-Zone run'],
              ['*(meta-run)*', '**`Streak`**', 'Chain of up to 50 consecutive Games'],
              ['`zona`', '**`Zone`**', 'Single 5x5 room (`Zone 1..=5`, plus `SecretZone`)'],
              ['`Bruxo`', '**`Wizard`**', 'The player actor (`kind = -1`, maximum Health `5`)'],
              ['`animal`', '**`Animal`**', 'One of the 5 non-player species (`Shrimp`, `Ghost`, `Lizard`, `Frog`, `Rooster`)'],
              ['`amigo`', '**`Friend`**', 'Allied `Animal` (`friendly = true`)'],
              ['`inimigo`', '**`Foe`**', 'Hostile `Animal` (`friendly = false`)'],
              ['`Espantalho`', '**`Scarecrow`**', 'Friendly 5-Health decoy spawned by the Scarecrow Artifact (not an Animal species)'],
              ['`varinha`', '**`Wand`**', 'One of the 5 active wands (`0..=4`) plus optional 6th wand (`5`, *Varinha Pessoal*)'],
              ['`efeito`', '**`Effect`**', 'One of the 50 wand effects (`0..=49`) occupying the 5 slots of a `Wand`'],
              ['`carga`', '**`Charge`**', 'Remaining uses of a `Wand`'],
              ['`raio`', '**`Beam`**', 'Trajectory cast by firing a `Wand` in a `Direction`'],
              ['`parede`', '**`Wall`**', 'Solid tile-edge barrier (`WallKind::Wall`)'],
              ['`obstrução`', '**`Lock`**', 'Purple tile-edge barrier opened by a `Key` (`WallKind::Lock`)'],
              ['`porta`', '**`Door`**', 'Outer-wall portal (`Entrance`, `Exit`, or `SecretDoor`)'],
              ['`espinhos`', '**`Thorns`**', 'Floor hazard created by `Effect` #33 (*Os Espinhos*)'],
              ['*(floor object `0..=4`)*', '**`Item`**', 'Floor pickup (`Key`, `Gem`, `Potion`, `Book`, or `Chest`)'],
              ['`tesouro`', '**`Treasure`**', 'Official treasure subset of `Item` (`Gem`, `Potion`, `Book`, or `Chest`; excludes `Key`)'],
              ['`artefato`', '**`Artifact`**', 'One of the 10 run-spanning artifacts (`0..=9`)'],
              ['`saúde`', '**`Health`** (`health`)', 'Hit points of the `Wizard`, an `Animal`, or a `Scarecrow`'],
              ['`ação`', '**`Action`**', 'One player input (`Move(Direction)`, `Cast { wand, direction }`, artifact target, or modal choice)'],
              ['`pontos`', '**`Score`**', 'Points accumulated in the current `Game`'],
            ],
          },
        ],
      },
      {
        id: 'coordinate-and-indexing-conventions',
        heading: 'Coordinates',
        blocks: [
          {
            type: 'table',
            headers: ['Structure', 'Layout', 'Notes'],
            rows: [
              ['`Position { x, y }`', '`x` in `0..5` (col), `y` in `0..5` (row)', 'Origin `(0, 0)` is top-left'],
              ['`Position::index()`', '`x * 5 + y` (`0..25`)', 'Column-major flat tile index used by `tiles` and bitmasks'],
              ['`h_walls: [WallKind; 30]`', '`x * 6 + y` (`x in 0..5, y in 0..6`)', 'North edge of `(x, y)` is `x * 6 + y`; South is `x * 6 + y + 1`'],
              ['`v_walls: [WallKind; 30]`', '`x * 5 + y` (`x in 0..6, y in 0..5`)', 'West edge of `(x, y)` is `x * 5 + y`; East is `(x + 1) * 5 + y`'],
              ['`Direction` enum', '`West = 0, North = 1, East = 2, South = 3`', 'Matches `.monkeystate` door side encoding and `Action` indices'],
              ['Observation `board` array', '`[y, x, c]` (`(5, 5, 31)`)', 'Row-major `(height, width, channels)` layout for neural networks'],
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
    sidebarLabel: 'Rust Core',
    title: 'Rust Core',
    description:
      'Module reference for crates/cinco-core: types, MonkeyRng, GameState, step, Trace, beam tracing, and Rust examples.',
    sectionGroup: 'codebase-api',
    intro: [
      '`cinco-core` implements the complete *Cinco Paus* v1.10 (`1.91`) simulation with zero external crate dependencies and fixed-size arrays that avoid heap allocation during gameplay. All primary types are re-exported from the crate root (`crates/cinco-core/src/lib.rs`).',
    ],
    sections: [
      {
        id: 'module-reference',
        heading: 'Modules',
        blocks: [
          {
            type: 'table',
            headers: ['Module', 'Primary Symbols', 'Responsibility'],
            rows: [
              ['`rng`', '`MonkeyRng`', 'Exact 32-bit Monkey X linear congruential generator (multiply-and-add random formula) and forward-swap shuffle'],
              ['`types`', '`Direction`, `Position`, `Door`, `WallKind`, `Animal`, `Item`, `Artifact`, `Action`, `AnimalUpgrade`, `Outcome`', 'Canonical enums, coordinates, `BOARD_SIZE = 5`, `TILE_COUNT = 25`, `Direction::perpendicular`, `Door::border_coordinates`, `Door::from_border_coordinates`'],
              ['`effect`', '`Effect`, `sample_slot`, `is_hard_ban`, `is_soft_ban`, `max_cross_wand_copies`', '50 effect IDs (`0..=49`), directed ban bitmasks, and exact slot sampling'],
              ['`zone`', '`Zone`, `generate`, `generate_secret`, `bfs_distances`', 'Procedural 5x5 room layout, connectivity repair, shortcuts, and shortest-path distances'],
              ['`beam`', '`Beam`, `BeamModifiers`, `MAX_BEAM_LENGTH`, `edge_wall`, `trace`, `STEP_*`', 'Ray propagation with `Reflection > Penetration > Wrap` and `ShortBeam` rules'],
              ['`state`', '`GameState`, `Actor`, `ActorKind`, `Wand`, `WandSlot`, `Tile`, `FloorItem`, `ArtifactState`, `OwnedArtifact`, `WIZARD_MAX_HEALTH`, `Trace`, `DiscardTrace`, `TraceEvent`', 'Fixed-size `Copy` state (fast direct byte copy, no heap allocation) and optional trace hooks'],
              ['`step`', '`GameState::new`, `legal_actions_mask`, `step`', 'Fresh game initialization, 24-bit action mask, and full turn execution'],
              ['`ai`', '`step_animals`, `damage_animal`, `try_ghost_flee`, `splatter_blood`', 'Two-faction animal phase, shortest-path pursuit with retry, and blood splatter'],
              ['`artifact`', '`use_artifact_tile`, `use_artifact_wand`, `use_artifact_slot`, `cast_personal_wand`, `choose_modal`, `enter_secret_door`, `start_next_streak_game`, `generate_animal_upgrades`, `escape_cloak_check`, `consume_escape_cloak`', 'All 10 artifacts, 80 upgrades (`0..=79`), Secret Room, modals, and Streak carryover'],
              ['`belief`', '`WandBelief`', 'Bayesian wand-slot deduction from observed turns and exact per-slot probability tables'],
              ['`observation`', '`ObservationMode`, `write_observation`, `write_action_mask`, `BOARD_CHANNELS`, `BOARD_FLAT_SIZE`, `WAND_SLOT_FEATURES`, `WANDS_FLAT_SIZE`, `GLOBAL_FEATURES`, `ACTION_COUNT`', 'Flat numeric observation encoding for `Omniscient`, `Realistic`, and `Belief` views'],
              ['`solver`', '`SolverConfig`, `SolverResult`, `MAX_LEGAL_ACTIONS`, `legal_actions`, `sample_world`, `evaluate`, `choose_action`', 'Fixed-memory lookahead search over sampled hidden wand assignments and board evaluator'],
            ],
          },
        ],
      },
      {
        id: 'monkey-rng',
        heading: 'MonkeyRng',
        blocks: [
          {
            type: 'paragraph',
            text: '`MonkeyRng` replicates `monkey.random.Rnd()` bit-for-bit using a 32-bit linear congruential generator (a simple multiply-and-add formula that produces a repeatable random sequence from one integer seed). Every draw updates `seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223)` and returns `(((seed as u32) >> 8) & 0x00ff_ffff) as f32 / 16_777_216.0`.',
          },
          {
            type: 'table',
            headers: ['Method', 'Signature', 'Behavior'],
            rows: [
              ['`new`', '`const fn new(seed: i32) -> Self`', 'Initialize from a signed 32-bit Monkey X seed'],
              ['`seed`', '`const fn seed(self) -> i32`', 'Return the current 32-bit signed seed'],
              ['`next_f32`', '`fn next_f32(&mut self) -> f32`', 'Advance the generator once and return a uniform float in `[0.0, 1.0)`'],
              ['`next_range_f32`', '`fn next_range_f32(&mut self, low: f32, high: f32) -> f32`', 'Advance once and map into `[low, high)`'],
              ['`next_index`', '`fn next_index(&mut self, len: usize) -> usize`', 'Return `(next_f32() * len as f32) as usize` clamped to `len - 1`'],
              ['`shuffle`', '`fn shuffle<T>(&mut self, slice: &mut [T])`', 'Exact forward swap loop (`for i in 0..len { swap(i, next_index(len)) }`)'],
            ],
          },
        ],
      },
      {
        id: 'action-and-outcome',
        heading: 'Core Types',
        blocks: [
          {
            type: 'paragraph',
            text: '`Action` represents both the 24 single-`Game` board inputs (`0..24`) and full-Streak `Artifact` and modal inputs. `Outcome` tracks whether the current 5-`Zone` run is `Playing`, `Won`, or `Lost`.',
          },
          {
            type: 'table',
            headers: ['Variant', 'Flat Index (`to_index`)', 'Meaning'],
            rows: [
              ['`Action::Move(Direction)`', '`Some(0..4)`', 'Move Wizard 1 tile, melee adjacent Animal, or enter Exit / Secret Door'],
              ['`Action::Cast { wand, direction }`', '`Some(4..24)` for `wand < 5`', 'Fire active Wand `0..=4` in `direction` (`4 + wand * 4 + direction as usize`)'],
              ['`Action::UseArtifactTile(Position)`', '`None`', 'Target board tile with front active Artifact (`Haruspex`, `LongHand`, `PermutationSphere`, `FrogStatue`, `Scarecrow`, `Mushrooms`)'],
              ['`Action::UseArtifactWand(u8)`', '`None`', 'Target active Wand `0..5` with `RechargeLantern`'],
              ['`Action::UseArtifactSlot(u8)`', '`None`', 'Target owned Artifact slot `0..5` with `TrashRod` or `Trocar` swap'],
              ['`Action::CastPersonalWand(Direction)`', '`None`', 'Fire `PersonalWand` (`wands[5]`) in `direction`'],
              ['`Action::ChooseModal(u8)`', '`None`', 'Select option `0..=2` in an open modal dialog'],
            ],
          },
          {
            type: 'paragraph',
            text: 'Use `Action::from_index(index: usize) -> Option<Action>` to decode indices in `0..Action::COUNT` (`24`). Indices outside `0..24` return `None`.',
          },
        ],
      },
      {
        id: 'gamestate-layout',
        heading: 'GameState',
        blocks: [
          {
            type: 'paragraph',
            text: 'Construct a fresh single 5-`Zone` `Game` via `GameState::new(seed: i32)`. It sets `entrance = Door::new(Direction::West, 0)`, samples all 6 `Wand`s with exact cross-wand copy caps, shuffles `extra_deck`, `zone_deck`, and `artifacts.deck`, and generates Zone 1.',
          },
          {
            type: 'table',
            headers: ['Field Group', 'Fields', 'Notes'],
            rows: [
              ['Randomness', '`rng: MonkeyRng`, `ai_dirs: [Direction; 4]`', '`ai_dirs` persists and shuffles in place across turns'],
              ['Progression', '`zone: u8`, `score: u16`, `gems: u8`, `keys: u8`, `action_counter: u8`, `reinforcements_spawned: u8`, `extra_treasures_spawned: u8`, `outcome: Outcome`', '`zone` is `0..=4`; `extra_treasures_spawned` caps at `MAX_EXTRA_TREASURES = 10`'],
              ['Doors', '`entrance: Door`, `exit: Door`, `secret_door: Option<Door>`, `locked_treasure: Option<Position>`, `in_secret_room: bool`, `secret_zone: u8`', '`locked_treasure` becomes `None` when unlocked or removed'],
              ['Turn Buffs', '`strong_right_arm_wand: i8`, `protect_wand: i8`', '`-1` inactive, `0..=5` wand index, `6..=10` owned artifact sentinel (`6 + slot`)'],
              ['Board Geometry', '`h_walls: [WallKind; 30]`, `v_walls: [WallKind; 30]`, `tiles: [Tile; 25]`', '`Tile { thorns_wand: i8, blood: u8 }`'],
              ['Wands', '`wands: [Wand; 6]`', '`wands[0..5]` active wands; `wands[5]` is `PersonalWand`; each holds `slots: [WandSlot; 5]` and `charges: u8`'],
              ['Entities', '`actors: [Actor; 25]`, `actor_len: u8`, `wizard_slot: u8`, `warped_actors`, `items: [FloorItem; 25]`, `item_len: u8`, `warped_items`', '`actors[0]` is always the `Wizard`; each `Actor` stores `position: Position` and `health: u8`'],
              ['Treasure Decks', '`extra_deck: [Item; 5]`, `extra_deck_len: u8`, `zone_deck: [Item; 5]`, `zone_deck_len: u8`', 'Popped from front (`index 0`)'],
              ['Streak', '`streak: u16`, `streak_score: u32`, `animal_upgrades: [u8; 10]`, `has_upgraded_animals: bool`, `artifacts: ArtifactState`', 'Active animal upgrades count is `((streak + 1) / 5).min(10)`'],
            ],
          },
          {
            type: 'table',
            headers: ['Method', 'Return Type', 'Purpose'],
            rows: [
              ['`actors()` / `items()`', '`&[Actor]` / `&[FloorItem]`', 'Live slices up to `actor_len` / `item_len`'],
              ['`wizard()` / `wizard_mut()`', '`&Actor` / `&mut Actor`', 'Direct reference to `actors[0]`'],
              ['`actor_at(position)` / `item_at(position)`', '`Option<usize>`', 'Index of on-board non-entering actor or floor item at `position`'],
              ['`animal_mask()` / `beam_stop_mask()`', '`u32`', '25-bit tile masks for living animals and Trait #13 (`StopBeams`)'],
              ['`heal_actor(index, amount)` / `heal_wizard(amount)`', '`()`', 'Heals up to `max_health()` and clears `Toxic`'],
              ['`active_animal_upgrade_count()`', '`usize`', 'Returns `((streak + 1) / 5).min(10)`'],
              ['`species_wand_upgrade(species)` / `species_trait_upgrade(species)`', '`Option<AnimalUpgrade>`', 'Active Streak wand (`0..=9`) or trait (`10..=19`) for `species`'],
              ['`pop_extra_treasure()`', '`Item`', 'Pops front of `extra_deck`, refilling shuffled 5-bag when empty'],
            ],
          },
        ],
      },
      {
        id: 'step-legal-actions-trace',
        heading: 'Step Pipeline',
        blocks: [
          {
            type: 'paragraph',
            text: '`legal_actions_mask(state: &GameState) -> u32` returns a 24-bit mask where bit `i` is `1` whenever `Action::from_index(i)` is legal. When `state.outcome != Outcome::Playing`, it returns `0`. For Artifact and modal legality, call `cinco_core::solver::legal_actions(state, &mut buffer)`.',
          },
          {
            type: 'paragraph',
            text: '`step<T: Trace>(state: &mut GameState, action: Action, trace: &mut T) -> bool` executes `action` in place. It returns `true` if a turn executed and `false` if the action was illegal (leaving `state` unchanged).',
          },
          {
            type: 'table',
            headers: ['`TraceEvent` Variant', 'Fields'],
            rows: [
              ['`WizardMoved`', '`from: Position, to: Position`'],
              ['`WizardMelee`', '`target: Position, damage: u8, killed: bool`'],
              ['`ItemCollected`', '`kind: Item, position: Position`'],
              ['`LocksOpened`', '*(unit)*'],
              ['`WandCast`', '`wand: u8, direction: Direction, beam_length: u8`'],
              ['`EffectTriggered`', '`slot: u8, effect: Effect`'],
              ['`AnimalDamaged`', '`position: Position, damage: u8, killed: bool`'],
              ['`AnimalMoved`', '`from: Position, to: Position`'],
              ['`AnimalAttacked`', '`from: Position, reflected: bool`'],
              ['`AnimalWandCast`', '`from: Position, upgrade: AnimalUpgrade`'],
              ['`ArtifactUsed`', '`artifact: Artifact`'],
              ['`SecretDoorEntered`', '*(unit)*'],
              ['`ModalResolved`', '`choice: u8`'],
              ['`ReinforcementSpawned`', '`position: Position`'],
              ['`ZoneEntered`', '`zone: u8`'],
            ],
          },
        ],
      },
      {
        id: 'beam-and-effect-helpers',
        heading: 'Beam Helpers',
        blocks: [
          {
            type: 'paragraph',
            text: 'Low-level ray-casting and sampling functions are public so bots, solvers, and tests can inspect beam geometry or wand bans without advancing the full game state.',
          },
          {
            type: 'code',
            lang: 'rust',
            caption: 'Beam propagation example',
            code: `use cinco_core::beam::{self, BeamModifiers};
use cinco_core::effect::{self, Effect};
use cinco_core::{Direction, GameState};

let state = GameState::new(42);
let modifiers = BeamModifiers {
    reflection: true,
    stop_mask: state.beam_stop_mask(),
    ..BeamModifiers::default()
};
let beam = beam::trace(
    &state.h_walls,
    &state.v_walls,
    state.wizard().position,
    Direction::East,
    modifiers,
    state.animal_mask(),
);
let tiles = beam.tiles();
let banned = effect::is_hard_ban(Effect::Attack, Effect::Drain);
assert!(banned);`,
          },
        ],
      },
      {
        id: 'rust-bot-and-test-examples',
        heading: 'Tracing',
        blocks: [
          {
            type: 'code',
            lang: 'rust',
            caption: 'Custom Trace test',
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
    let cast_index = (4..24).find(|&i| (mask & (1u32 << i)) != 0).unwrap();
    let action = Action::from_index(cast_index).unwrap();

    let previous_state = state;
    let mut trace = LogTrace::default();
    assert!(step(&mut state, action, &mut trace));
    belief.observe_step(&previous_state, action, &state);

    assert!(trace.0.iter().any(|event| matches!(event, TraceEvent::WandCast { .. })));
    assert_ne!(state.outcome, Outcome::Won);

    for wand in 0..5 {
        for slot in 0..5 {
            let effect = state.wands[wand].slots[slot].effect;
            let distribution = belief.slot_distribution(&state, wand, slot);
            assert!(distribution[effect.id()] > 0.0);
        }
    }
}`,
          },
        ],
      },
    ],
  },

  /* ==========================================================================
     4. Python (`api/python`)
     ========================================================================== */
  {
    slug: 'api/python',
    sidebarLabel: 'Python',
    title: 'Python',
    description:
      'Reference for cinco_paus: Environment, VectorizedEnvironment, BufferedVectorizedEnvironment, 24 actions, observation arrays, step semantics, and benchmarks.',
    sectionGroup: 'codebase-api',
    intro: [
      'The `cinco_paus` package wraps `cinco-core` via PyO3, NumPy, and Rayon. It provides `VectorizedEnvironment` and `BufferedVectorizedEnvironment` for running many games in parallel in NumPy or JAX, plus `Environment` for single-game simulation, turn tracing, `.monkeystate` save loading, and solver queries.',
    ],
    sections: [
      {
        id: 'exports-and-constants',
        heading: 'Constants',
        blocks: [
          {
            type: 'table',
            headers: ['Symbol', 'Module', 'Value / Type'],
            rows: [
              ['`BOARD_CHANNELS`', '`cinco_paus`', '`31` (channels per 5x5 tile)'],
              ['`WAND_SLOT_FEATURES`', '`cinco_paus`', '`51` (`50` effects plus `1` revealed flag)'],
              ['`GLOBAL_FEATURES`', '`cinco_paus`', '`29` (scalar state features)'],
              ['`ACTION_COUNT`', '`cinco_paus`', '`24` (`4` moves plus `20` wand casts)'],
              ['`EFFECT_COUNT`', '`cinco_paus`', '`50` (canonical Wand Effect count)'],
              ['`ACTION_NAMES`', '`cinco_paus`', '24-element `tuple[str, ...]` (`"Move(West)"` to `"Cast(w4, South)"`)'],
              ['`VectorizedEnvironment`, `Environment`', '`cinco_paus`', 'Native Rust classes compiled in `cinco_paus._core`'],
              ['`BufferedVectorizedEnvironment`, `StepBatch`', '`cinco_paus.jax_environment`', 'Pre-allocated NumPy buffer wrapper for JAX'],
            ],
          },
        ],
      },
      {
        id: 'vectorized-environments',
        heading: 'Vectorized Environments',
        blocks: [
          {
            type: 'paragraph',
            text: '`VectorizedEnvironment` runs `num_environments` independent games in parallel across CPU threads by releasing Python’s Global Interpreter Lock (GIL, which normally allows only one Python thread to run at a time). `BufferedVectorizedEnvironment` wraps `VectorizedEnvironment`, allocates 11 plain NumPy arrays once at startup, and lets Rust overwrite them in place each step via `step_into` so stepping never allocates new Python arrays.',
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'VectorizedEnvironment constructor signature',
            code: `VectorizedEnvironment(
    num_environments: int,
    seed: int = 0,
    observation_mode: str = "belief",  # "omniscient" | "realistic" | "belief"
    max_steps: int = 500,              # 0 disables step-limit truncation
    win_bonus: float = 0.0,
    loss_penalty: float = 0.0,
    zone_bonus: float = 0.0,
    num_threads: int = 0,              # 0 uses all available Rayon worker threads
)`,
          },
          {
            type: 'table',
            headers: ['Method', 'Returns', 'Notes'],
            rows: [
              ['`VectorizedEnvironment.num_environments`', '`int`', 'Read-only batch size'],
              ['`VectorizedEnvironment.reset(seed=None)`', '`(board, wands, globals, action_mask)`', 'Reseeds all games if `seed` is given; otherwise advances each game’s reset generator'],
              ['`VectorizedEnvironment.observe(observation_mode=None)`', '`(board, wands, globals, action_mask)`', 'Re-encodes current states under any visibility mode without stepping'],
              ['`VectorizedEnvironment.step(actions)`', '`(board, wands, globals, mask, reward, done, truncated, info)`', '`actions` is a 1D `int32` array; `info` holds `episode_*` arrays'],
              ['`VectorizedEnvironment.step_into(actions, ...11 arrays)`', '`None`', 'Writes outputs in place into pre-allocated NumPy arrays'],
              ['`BufferedVectorizedEnvironment.reset(seed=None)`', '`StepBatch`', 'Resets all games and refills the pre-allocated arrays'],
              ['`BufferedVectorizedEnvironment.step(actions)`', '`StepBatch`', 'Converts `actions` to contiguous `int32` and calls `step_into`'],
              ['`BufferedVectorizedEnvironment.observe(observation_mode)`', '`(board, wands, globals, action_mask)`', 'Returns an extra observation view (for example, `"omniscient"` for a training value network)'],
            ],
          },
          {
            type: 'table',
            caption: 'Fields of `StepBatch` (frozen dataclass returned by `BufferedVectorizedEnvironment`)',
            headers: ['Field', 'Shape', 'Dtype', 'Description'],
            rows: [
              ['`board`', '`(N, 5, 5, 31)`', '`float32`', 'Spatial tile array `[environment, y, x, channel]`'],
              ['`wands`', '`(N, 5, 5, 51)`', '`float32`', 'Active wand slot features `[environment, wand, slot, feature]`'],
              ['`globals`', '`(N, 29)`', '`float32`', 'Normalized scalar game features'],
              ['`action_mask`', '`(N, 24)`', '`bool`', 'Strict legality mask for next action'],
              ['`reward`', '`(N,)`', '`float32`', 'Step reward including configured bonuses'],
              ['`done`', '`(N,)`', '`bool`', 'True when `outcome` became `Won` or `Lost`'],
              ['`truncated`', '`(N,)`', '`bool`', 'True when `!done` and `steps >= max_steps`'],
              ['`episode_score`', '`(N,)`', '`int32`', 'Final score (nonzero only when `done` or `truncated`)'],
              ['`episode_zone`', '`(N,)`', '`uint8`', 'Final 0-based zone index (`0..=4`)'],
              ['`episode_won`', '`(N,)`', '`bool`', 'True when the finished episode ended in `Outcome::Won`'],
              ['`episode_steps`', '`(N,)`', '`uint32`', 'Total executed actions in the finished episode'],
            ],
          },
        ],
      },
      {
        id: 'single-environment',
        heading: 'Single Environment',
        blocks: [
          {
            type: 'paragraph',
            text: '`Environment` manages one `GameState` and one `WandBelief`. Unlike `VectorizedEnvironment`, it never auto-resets on game end and exposes turn tracing, instant state copying to test candidate moves, Artifact and modal actions, `.monkeystate` save loading, and the built-in lookahead solver.',
          },
          {
            type: 'table',
            headers: ['Method', 'Signature', 'Returns / Behavior'],
            rows: [
              ['`Environment(...)`', '`(seed=1, observation_mode="belief")`', 'Start a fresh single 5-Zone game'],
              ['`from_monkeystate(...)`', '`@staticmethod (raw, observation_mode="belief")`', 'Decode any live `.monkeystate` string into `Environment` (raises `ValueError` on Title Menu saves)'],
              ['`copy()`', '`() -> Environment`', 'Fast independent copy of game state and belief'],
              ['`reset(seed=1)`', '`(seed=1) -> (board, wands, globals, mask)`', 'Reset to a fresh game and clear belief'],
              ['`observe(observation_mode=None)`', '`(observation_mode=None) -> (board, wands, globals, mask)`', 'Single-game arrays `(5,5,31)`, `(5,5,51)`, `(29,)`, `(24,)`'],
              ['`step(action)`', '`(action: int) -> (board, wands, globals, mask, reward, done, info)`', 'Raw score-delta reward; `info` has `executed`, `score`, `zone`, `health`, `outcome`, `steps`'],
              ['`step_with_trace(action)`', '`(action: int) -> (list[dict], bool)`', 'Step with a trace collector and return `(events, executed)`'],
              ['`legal_actions()`', '`() -> list[int]`', 'Currently legal action indices in `0..24`'],
              ['`solve_action(...)`', '`(determinizations=8, depth=2, beam_width=6, seed=0)`', 'Run the lookahead solver with Python’s GIL released; returns an action dict (see [Solver](/api/solver/))'],
              ['`slot_beliefs()`', '`() -> ndarray (5, 5, 50) float32`', 'Exact per-slot Bayesian probability distributions'],
              ['`eliminated_masks()`', '`() -> list[list[int]]`', '5x5 array of 64-bit bitmasks marking Effects ruled out by observed turns'],
              ['`render_board()`', '`() -> str`', 'Compact text diagram of board, walls, actors, items, and wands'],
              ['`summary()`', '`() -> dict`', 'State dict including `health`, `wizard_position`, `wands` (true IDs and revealed flags), `streak`, `active_artifacts`, `modal`, and `owned_artifacts`'],
              ['`use_artifact_tile(x, y)`', '`(x: int, y: int) -> (events, executed)`', 'Execute `Action::UseArtifactTile(Position::new(x, y))`'],
              ['`use_artifact_wand(wand)`', '`(wand: int) -> (events, executed)`', 'Execute `RechargeLantern` on wand `0..5`'],
              ['`use_artifact_slot(slot)`', '`(slot: int) -> (events, executed)`', 'Execute `TrashRod` restore or `Trocar` swap on slot `0..5`'],
              ['`cast_personal_wand(direction)`', '`(direction: str) -> (events, executed)`', 'Accepts `"west"`/`"w"`/`"left"`, `"north"`/`"n"`/`"up"`, `"east"`/`"e"`/`"right"`, `"south"`/`"s"`/`"down"`'],
              ['`choose_modal(choice)`', '`(choice: int) -> (events, executed)`', 'Resolve open modal choice `0..=2`'],
              ['`start_next_streak_game()`', '`() -> None`', 'Advance to the next game in a Streak, preserving owned artifacts and upgrades'],
            ],
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Read-Only Saves',
            paragraphs: [
              '`Environment` supports loading saves via `Environment.from_monkeystate(raw)`, not serializing back to `.monkeystate`. Use `cinco_oracle::SaveState::encode` in Rust or `scripts/differential_fuzzer.py` in Python when constructing `.monkeystate` payloads.',
            ],
          },
        ],
      },
      {
        id: 'action-space',
        heading: 'Action Space',
        blocks: [
          {
            type: 'paragraph',
            text: 'All Python environments use a flat discrete action space of size `ACTION_COUNT = 24`. Direction ordering is always `West (0)`, `North (1)`, `East (2)`, `South (3)`. Wand casts map via `index = 4 + wand * 4 + direction`.',
          },
          {
            type: 'table',
            headers: ['Index', '`ACTION_NAMES[i]`', 'Rust `Action`', 'Legality Rule'],
            rows: [
              ['`0`', '`Move(West)`', '`Action::Move(Direction::West)`', 'Wizard unrooted and West edge Open, Exit Door, or Secret Door (`keys >= 5`)'],
              ['`1`', '`Move(North)`', '`Action::Move(Direction::North)`', 'Wizard unrooted and North edge Open, Exit Door, or Secret Door (`keys >= 5`)'],
              ['`2`', '`Move(East)`', '`Action::Move(Direction::East)`', 'Wizard unrooted and East edge Open, Exit Door, or Secret Door (`keys >= 5`)'],
              ['`3`', '`Move(South)`', '`Action::Move(Direction::South)`', 'Wizard unrooted and South edge Open, Exit Door, or Secret Door (`keys >= 5`)'],
              ['`4`', '`Cast(w0, West)`', '`Action::Cast { wand: 0, direction: West }`', 'Wand 0 `charges > 0` and West edge Open and in-bounds'],
              ['`5`', '`Cast(w0, North)`', '`Action::Cast { wand: 0, direction: North }`', 'Wand 0 `charges > 0` and North edge Open and in-bounds'],
              ['`6`', '`Cast(w0, East)`', '`Action::Cast { wand: 0, direction: East }`', 'Wand 0 `charges > 0` and East edge Open and in-bounds'],
              ['`7`', '`Cast(w0, South)`', '`Action::Cast { wand: 0, direction: South }`', 'Wand 0 `charges > 0` and South edge Open and in-bounds'],
              ['`8`', '`Cast(w1, West)`', '`Action::Cast { wand: 1, direction: West }`', 'Wand 1 `charges > 0` and West edge Open and in-bounds'],
              ['`9`', '`Cast(w1, North)`', '`Action::Cast { wand: 1, direction: North }`', 'Wand 1 `charges > 0` and North edge Open and in-bounds'],
              ['`10`', '`Cast(w1, East)`', '`Action::Cast { wand: 1, direction: East }`', 'Wand 1 `charges > 0` and East edge Open and in-bounds'],
              ['`11`', '`Cast(w1, South)`', '`Action::Cast { wand: 1, direction: South }`', 'Wand 1 `charges > 0` and South edge Open and in-bounds'],
              ['`12`', '`Cast(w2, West)`', '`Action::Cast { wand: 2, direction: West }`', 'Wand 2 `charges > 0` and West edge Open and in-bounds'],
              ['`13`', '`Cast(w2, North)`', '`Action::Cast { wand: 2, direction: North }`', 'Wand 2 `charges > 0` and North edge Open and in-bounds'],
              ['`14`', '`Cast(w2, East)`', '`Action::Cast { wand: 2, direction: East }`', 'Wand 2 `charges > 0` and East edge Open and in-bounds'],
              ['`15`', '`Cast(w2, South)`', '`Action::Cast { wand: 2, direction: South }`', 'Wand 2 `charges > 0` and South edge Open and in-bounds'],
              ['`16`', '`Cast(w3, West)`', '`Action::Cast { wand: 3, direction: West }`', 'Wand 3 `charges > 0` and West edge Open and in-bounds'],
              ['`17`', '`Cast(w3, North)`', '`Action::Cast { wand: 3, direction: North }`', 'Wand 3 `charges > 0` and North edge Open and in-bounds'],
              ['`18`', '`Cast(w3, East)`', '`Action::Cast { wand: 3, direction: East }`', 'Wand 3 `charges > 0` and East edge Open and in-bounds'],
              ['`19`', '`Cast(w3, South)`', '`Action::Cast { wand: 3, direction: South }`', 'Wand 3 `charges > 0` and South edge Open and in-bounds'],
              ['`20`', '`Cast(w4, West)`', '`Action::Cast { wand: 4, direction: West }`', 'Wand 4 `charges > 0` and West edge Open and in-bounds'],
              ['`21`', '`Cast(w4, North)`', '`Action::Cast { wand: 4, direction: North }`', 'Wand 4 `charges > 0` and North edge Open and in-bounds'],
              ['`22`', '`Cast(w4, East)`', '`Action::Cast { wand: 4, direction: East }`', 'Wand 4 `charges > 0` and East edge Open and in-bounds'],
              ['`23`', '`Cast(w4, South)`', '`Action::Cast { wand: 4, direction: South }`', 'Wand 4 `charges > 0` and South edge Open and in-bounds'],
            ],
          },
          {
            type: 'paragraph',
            text: 'Passing an illegal action index (`action_mask[action] == False`) does nothing: the game state and `steps` stay unchanged, and `Environment.step` reports `info["executed"] = False`. Always mask policy outputs with `action_mask`.',
          },
        ],
      },
      {
        id: 'observation-space',
        heading: 'Observation Space',
        blocks: [
          {
            type: 'paragraph',
            text: 'All three `observation_mode` settings emit identical shapes from `crates/cinco-core/src/observation.rs`: `board` `(5, 5, 31)`, `wands` `(5, 5, 51)`, `globals` `(29,)`, and `action_mask` `(24,)` (prefixed by batch dimension `N` in `VectorizedEnvironment` and `BufferedVectorizedEnvironment`).',
          },
          {
            type: 'table',
            headers: ['Mode', 'Unrevealed `wands[wand, slot, 0..50]`', '`wands[wand, slot, 50]`', 'Intended Use'],
            rows: [
              ['`omniscient`', 'One-hot true `Effect` (`1.0` at true ID)', '`0.0` (`1.0` if revealed)', 'Full-information value networks and upper-bound benchmarks'],
              ['`realistic`', 'All zeros (`0.0`); skips belief tracking during step', '`0.0` (`1.0` if revealed)', 'Strict hidden-information policies (recurrent or memory models)'],
              ['`belief`', 'Exact `WandBelief` slot probabilities summing to `1.0`', '`0.0` (`1.0` if revealed)', 'Hidden-information policies with Bayesian deduction and turn inspection'],
            ],
          },
          {
            type: 'table',
            caption: 'Spatial `board` channels (`[y, x, c]`, `BOARD_CHANNELS = 31`, verified against `observation.rs`)',
            headers: ['Channel', 'Feature', 'Value / Normalization'],
            rows: [
              ['`0`', 'Wizard present', '`1.0` on Wizard tile'],
              ['`1`', 'Wizard Health', '`wizard.health / 5.0`'],
              ['`2`', 'Shrimp present', '`1.0` (`Animal::Shrimp = 0`)'],
              ['`3`', 'Ghost present', '`1.0` (`Animal::Ghost = 1`)'],
              ['`4`', 'Lizard present', '`1.0` (`Animal::Lizard = 2`)'],
              ['`5`', 'Frog present', '`1.0` (`Animal::Frog = 3`)'],
              ['`6`', 'Rooster present', '`1.0` (`Animal::Rooster = 4`)'],
              ['`7`', 'Non-Wizard actor Health', '`animal.health / 4.0`, or `scarecrow.health / 5.0`'],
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
            caption: 'Active `wands` array (`[wand 0..5, slot 0..5, c]`, `WAND_SLOT_FEATURES = 51`)',
            headers: ['Channel', 'Feature', 'Value'],
            rows: [
              ['`0..49`', 'Effect ID `0..49`', 'Revealed: one-hot `1.0`; unrevealed: mode-dependent (`omniscient` one-hot, `realistic` `0.0`, `belief` probabilities)'],
              ['`50`', 'Revealed flag', '`1.0` if `slot.revealed`, else `0.0`'],
            ],
          },
          {
            type: 'table',
            caption: 'Global scalar vector `globals` (`GLOBAL_FEATURES = 29`, verified against `observation.rs`)',
            headers: ['Index', 'Feature', 'Value / Normalization'],
            rows: [
              ['`0..4`', 'Active wand charges', '`wands[wand].charges / 10.0` for `wand in 0..5`'],
              ['`5..9`', 'Active wand chargeable flag', '`1.0` if `wands[wand].charges > 0`, else `0.0`'],
              ['`10..14`', 'Current Zone one-hot', '`1.0` at `10 + state.zone` (`zone in 0..5`)'],
              ['`15`', 'Wizard Health', '`wizard.health / 5.0`'],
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
        heading: 'Step Semantics',
        blocks: [
          {
            type: 'paragraph',
            text: 'Each `VectorizedEnvironment` step computes reward from the transition right before any auto-reset:',
          },
          {
            type: 'code',
            lang: 'text',
            caption: 'Per-step reward formula in crates/cinco-python/src/lib.rs',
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
              '**Auto-reset (`VectorizedEnvironment` and `BufferedVectorizedEnvironment`):** When `done || truncated`, final metrics (`episode_score`, `episode_zone`, `episode_won`, `episode_steps`) are recorded from the finished game, then that slot immediately resets to its next seeded episode. The returned `board`, `wands`, `globals`, and `action_mask` belong to the newly started episode.',
              '**Non-terminal metrics:** Whenever `!(done || truncated)`, `episode_score`, `episode_zone`, `episode_steps` are `0` and `episode_won` is `False`.',
              '**Single game (`Environment`):** `Environment.step` uses raw `reward = post.score - pre.score` and never auto-resets.',
            ],
          },
        ],
      },
      {
        id: 'jax-rollout',
        heading: 'JAX Rollout',
        blocks: [
          {
            type: 'paragraph',
            text: 'Because `belief` and `omniscient` modes output identical array shapes, you can train two networks side by side: a policy network reads `batch` (only what a player can see), while a value network reads `environment.observe("omniscient")` (the true hidden Wand Effects) at the same turn.',
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'JAX rollout with separate policy and value views',
            code: `import jax
import jax.numpy as jnp
import numpy as np
from cinco_paus.jax_environment import BufferedVectorizedEnvironment

environment = BufferedVectorizedEnvironment(
    num_environments=512,
    seed=42,
    observation_mode="belief",
    win_bonus=10.0,
    zone_bonus=1.0,
)
batch = environment.reset(seed=42)
random_key = jax.random.key(0)

@jax.jit
def sample_masked(logits: jax.Array, mask: jax.Array, key: jax.Array):
    masked_logits = jnp.where(mask, logits, -1e9)
    next_key, subkey = jax.random.split(key)
    actions = jax.random.categorical(subkey, masked_logits, axis=-1)
    return actions.astype(jnp.int32), next_key

for _ in range(32):
    # Policy inputs: only public clues and WandBelief probabilities
    actor_board = jnp.asarray(batch.board)
    actor_wands = jnp.asarray(batch.wands)
    actor_globals = jnp.asarray(batch.globals)
    mask = jnp.asarray(batch.action_mask)

    # Value inputs: true hidden Wand Effects for training-time scoring
    critic_board, critic_wands, critic_globals, _ = environment.observe("omniscient")
    critic_wands = jnp.asarray(critic_wands)

    # Replace uniform zeros with policy_network(actor_board, actor_wands, ...)
    logits = jnp.zeros((environment.num_environments, 24), dtype=jnp.float32)
    actions, random_key = sample_masked(logits, mask, random_key)
    batch = environment.step(np.asarray(actions))`,
          },
        ],
      },
      {
        id: 'benchmark-throughput',
        heading: 'Throughput',
        blocks: [
          {
            type: 'paragraph',
            text: 'Measured on Apple Silicon M-series hardware at `num_environments = 2048` using `scripts/benchmark_environment.py` (`400` vectorized steps = `819,200` transitions per mode).',
          },
          {
            type: 'table',
            headers: ['Observation Mode', 'Raw Rust + Rayon (`step_into`)', 'End-to-End Python + NumPy'],
            rows: [
              ['`realistic` (hidden wands masked)', '`3.13M` steps/sec', '`2.69M` steps/sec'],
              ['`omniscient` (hidden wands exposed)', '`2.93M` steps/sec', '`2.68M` steps/sec'],
              ['`belief` (Bayesian wand probabilities)', '`2.16M` steps/sec', '`1.96M` steps/sec'],
            ],
          },
        ],
      },
    ],
  },

  /* ==========================================================================
     5. Solver (`api/solver`)
     ========================================================================== */
  {
    slug: 'api/solver',
    sidebarLabel: 'Solver',
    title: 'Solver',
    description:
      'Bayesian WandBelief deduction, lookahead search in Rust and Python, and the cinco_paus.inspector CLI.',
    sectionGroup: 'codebase-api',
    intro: [
      'Three cooperating components handle hidden Wand Effects and turn planning: `WandBelief` tracks which Effects remain possible in each slot, `cinco_core::solver` runs lookahead search over sampled wand assignments, and `cinco_paus.inspector` narrates turns and compares candidate actions.',
    ],
    sections: [
      {
        id: 'wand-belief',
        heading: 'Belief Tracking',
        blocks: [
          {
            type: 'paragraph',
            text: 'Every Wand starts a Game with five hidden Effects, and an Effect is revealed only when its trigger condition happens during play. `WandBelief` maintains the exact set of Effects still possible in each hidden slot given the actions and outcomes observed so far. Whenever a cast could have triggered an Effect but did not, `WandBelief` rules that Effect out without ever reading hidden state.',
          },
          {
            type: 'paragraph',
            text: 'Under the hood, `WandBelief` (`crates/cinco-core/src/belief.rs`) stores a `5 x 5` grid of 64-bit elimination masks (`eliminated: [[u64; 5]; 5]`, `200` bytes). It implements Rust `Copy`, so duplicating a belief table is a direct 200-byte copy with no heap allocation or custom clone code. Bit `e` in `eliminated[wand][slot]` is set once `Effect(e)` has been ruled out by observed turn outcomes for `slot` of active `Wand` `wand`.',
          },
          {
            type: 'paragraph',
            text: 'The consistency unit test (`belief_elimination_is_100_percent_sound_across_3000_games`) verifies across 3,000 full games that the true hidden `Effect` is never ruled out and always keeps strictly positive probability.',
          },
          {
            type: 'table',
            caption: 'Observable negative-evidence rules in `WandBelief::observe_step`',
            headers: ['Observation Context', 'Deduced Eliminations'],
            rows: [
              ['Zone exit (`post.zone > pre.zone`)', 'Rules out `Savings (34)` on any active wand whose `charges` in `1..6` did not increase'],
              ['Slot hidden or replaced (`Forget`, `Haruspex +2`, `TrashRod +73`, `WandForget`)', 'Clears `eliminated[wand][slot] = 0` on affected slots so stale negative evidence is never retained'],
              ['Wizard tile `(x, y)` visibility', 'Rules out `Identify (46)` if unrevealed stayed unrevealed, or `Forget (47)` if revealed stayed revealed (when no `Teleport`/`Forget`)'],
              ['Beam stop condition (`obs_beam`)', 'Reconstructs the beam using revealed modifiers only; rules out `Penetration (40)`, `Wrap (41)`, `Reflection (42)`, and `ShortBeam (43)` when their trigger conditions were met without firing'],
              ['Outer border hits', 'Rules out `StrongRightArm (17)` (East), `EarthHeal (16)` (South when wounded), `Energy (18)` (North column at 0 charges), `LeftRoot (19)` (West with charge remaining), `TheExit (32)` (when `last_outer` did not become `post.exit`)'],
              ['Turn-phase outcomes', 'Rules out `Instant (44)` when an active `Animal` acted and timer advanced; rules out `Protect (45)` when Wizard lost Health to enemy attack'],
              ['Wall geometry', 'Rules out `Build (30)` if adding the front wall keeps connectivity, `Demolition (31)` if beam hit an inner wall, `Thorns (33)` if beam crossed an empty 0-wall tile'],
              ['Pure non-mutating casts', 'Rules out `Attack`, `Polymorph`, `TimeWarp`, `Sleep`, `Toxic`, species deaths, `FinishOff`, `Goliath`, `ExpensiveKill`, `Blood`, `TheMirror`, `Collection`, `OddAndEven`, `ExactTarget`, `Teleport`, `NewShrimp`, `LostTreasure`, `Explosion`, `TheEarthquake` when their observable targets were present'],
            ],
          },
          {
            type: 'paragraph',
            text: 'Calling `write_slot_distribution(state, wand, slot, out)` or `slot_distribution(state, wand, slot) -> [f32; 50]` combines `eliminated[wand][slot]`, positional bans (`Additional != slot 0`, `Golden != slot 4`), `Drain` availability (`state.has_upgraded_animals`), duplicate bans, compile-time directed `HardBan` bitmasks (`hard_ban_after` / `hard_ban_before`), and exact `(1/3)^k` weighting over revealed directed `SoftBan` partners (`soft_ban_after` / `soft_ban_before`).',
          },
        ],
      },
      {
        id: 'lookahead-solver',
        heading: 'Lookahead Solver',
        blocks: [
          {
            type: 'paragraph',
            text: 'Because hidden Wand Effects are unknown to the player, the solver (`crates/cinco-core/src/solver.rs`) cannot simulate the true hidden game directly. Instead, it uses determinization: it samples several plausible full assignments of the hidden wand slots that match every clue in `WandBelief`, runs a short lookahead search inside each sampled game (keeping only the top few highest-scoring branches each turn), and picks the move with the highest risk-adjusted average score.',
          },
          {
            type: 'paragraph',
            text: 'To prevent any hidden-state leaks, the sampling seed (`observable_seed`) hashes only public fields (`zone`, `score`, `action_counter`, Wizard `position` and `health`, and `actor_len`), and `sample_world` re-rolls the hidden random seed, `ai_dirs`, Treasure decks, `secret_zone`, unoffered Artifact deck tail, and all unrevealed wand slots (including `PersonalWand`).',
          },
          {
            type: 'table',
            headers: ['Symbol', 'Signature / Fields', 'Description'],
            rows: [
              ['`MAX_LEGAL_ACTIONS`', '`pub const MAX_LEGAL_ACTIONS: usize = 64`', 'Fixed stack array capacity for `legal_actions`'],
              ['`SolverConfig`', '`{ determinizations, depth, beam_width, seed }`', '`Default`: `(8, 2, 6, 0)`; `SolverConfig::strong()`: `(16, 3, 8, 0)`'],
              ['`SolverResult`', '`{ action: Action, value: f32, legal_count: usize }`', 'Chosen action, risk-adjusted average score, and total legal actions'],
              ['`legal_actions`', '`fn(state, &mut [Action; 64]) -> usize`', 'Lists modals, 24 base actions, `PersonalWand`, active Artifact targets, and `Trocar` swaps'],
              ['`sample_world`', '`fn(state, belief, &mut MonkeyRng) -> GameState`', 'Samples one plausible full game matching `WandBelief`, intra-wand bans, and `max_cross_wand_copies`'],
              ['`evaluate`', '`fn(state, belief) -> f32`', 'Scores a board position from Wizard Health (weighing low Health heavily to avoid death), Zone progress, shortest-path distances, melee parity, Artifacts, economy, and remaining wand uncertainty'],
              ['`choose_action`', '`fn(state, belief, config) -> Option<SolverResult>`', 'Deduplicates identical wands, searches across sampled worlds, and averages scores with a `1.35x` penalty on downside outcomes'],
            ],
          },
          {
            type: 'ordered',
            items: [
              '**Deduplicating identical wands:** `wand_representatives` merges active wands that look identical to the player (same charges, same ruled-out effects, and same revealed slots) and caps root candidates at `(beam_width * 2).max(12)` while keeping every legal `Move` and `ChooseModal` action.',
              '**Simulating sampled worlds:** For each of the `determinizations` sampled hidden-wand assignments, `choose_action` steps every candidate move and updates a separate copy of `WandBelief`.',
              '**Multi-turn lookahead:** When `depth > 1`, `search_ply` keeps the top `beam_width` follow-up moves at each turn and blends immediate and future value (`0.03 * immediate + 0.97 * search_ply(...)`). From turn 2 onward, it casts only wands with at least one revealed slot whenever legal moves exist.',
              '**Penalizing bad outcomes:** Before averaging across sampled worlds, any outcome worse than the starting position (`value < base_eval`) has its drop multiplied by `1.35` so the solver prefers safe moves over risky gambles.',
            ],
          },
          {
            type: 'code',
            lang: 'rust',
            caption: 'Rust solver loop',
            code: `use cinco_core::{
    DiscardTrace, GameState, Outcome, SolverConfig, WandBelief,
    choose_action, step,
};

let mut state = GameState::new(7);
let mut belief = WandBelief::new();
let config = SolverConfig::default();

while state.outcome == Outcome::Playing {
    let Some(result) = choose_action(&state, &belief, config) else {
        break;
    };
    let previous_state = state;
    if step(&mut state, result.action, &mut DiscardTrace) {
        belief.observe_step(&previous_state, result.action, &state);
    }
}`,
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'Python solver dispatch',
            code: `from cinco_paus import Environment

environment = Environment(seed=7, observation_mode="belief")
result = environment.solve_action(determinizations=8, depth=2, beam_width=6, seed=0)

kind = result["action_kind"]
if kind in ("move", "cast"):
    events, executed = environment.step_with_trace(int(result["action"]))
elif kind == "use_artifact_tile":
    x, y = result["position"]
    events, executed = environment.use_artifact_tile(x, y)
elif kind == "use_artifact_wand":
    events, executed = environment.use_artifact_wand(int(result["wand"]))
elif kind == "use_artifact_slot":
    events, executed = environment.use_artifact_slot(int(result["slot"]))
elif kind == "cast_personal_wand":
    events, executed = environment.cast_personal_wand(str(result["direction"]))
elif kind == "choose_modal":
    events, executed = environment.choose_modal(int(result["choice"]))`,
          },
          {
            type: 'paragraph',
            text: 'When `state.outcome != Outcome::Playing`, `Environment.solve_action` returns `{"action": None, "action_kind": "none", "value": float, "legal_count": 0}`. Passing `0` for `determinizations`, `depth`, or `beam_width` raises `ValueError`.',
          },
        ],
      },
      {
        id: 'inspector',
        heading: 'Inspector',
        blocks: [
          {
            type: 'paragraph',
            text: '`python/cinco_paus/inspector.py` pairs `Environment` with the verbatim Portuguese and English tables in `spec/tables/*.toml` to narrate turns, measure remaining wand uncertainty in bits (Shannon entropy), compare every legal action on a temporary copy of the game, and inspect live `.monkeystate` save files.',
          },
          {
            type: 'table',
            headers: ['Function', 'Signature', 'Output'],
            rows: [
              ['`load_catalog`', '`(tables_directory=SPEC_TABLES_DIRECTORY) -> Catalog`', 'Loads `effects`, `animals`, `items`, `artifacts`, `artifact_upgrades`, and `animal_upgrades` from TOML'],
              ['`slot_entropies`', '`(environment: Environment) -> np.ndarray`', 'Shape `(5, 5)` `float64` Shannon entropy in bits per active wand slot'],
              ['`total_entropy`', '`(environment: Environment) -> float`', 'Sum of Shannon entropy across all 25 active wand slots'],
              ['`rank_actions`', '`(environment: Environment) -> list[ActionEvaluation]`', 'Copies `environment` for each legal action and sorts by `(won, survived, health_delta >= 0, round(information_gain_bits, 4), score_delta)`'],
              ['`explain_turn`', '`(environment, action, catalog=None) -> TurnReport`', 'Steps `environment` via `step_with_trace`, computes entropy reduction, and formats narration lines (`report.render()`)'],
              ['`describe_wand`', '`(environment, wand, *, top_k=5, catalog=None) -> str`', 'Renders known effects or top-`k` likely candidates, remaining entropy, and elimination counts for wand `0..=4`'],
              ['`inspect_save`', '`(raw_monkeystate, *, catalog=None) -> str`', 'Renders the board diagram, Streak and Artifact inventory, all 5 wand belief tables, and top 5 actions'],
            ],
          },
          {
            type: 'table',
            caption: 'CLI flags for `python -m cinco_paus.inspector`',
            headers: ['Flag', 'Type / Default', 'Effect'],
            rows: [
              ['`--seed`', '`int` (default `1`)', 'Seed for a fresh `Environment(seed, observation_mode="belief")`'],
              ['`--steps`', '`int` (default `3`)', 'Number of highest-information-gain turns to trace'],
              ['`--save`', '`Path` (default `None`)', 'Path to a `.monkeystate` text file; runs `inspect_save` and exits'],
            ],
          },
          {
            type: 'code',
            lang: 'python',
            caption: 'Python inspector example',
            code: `from cinco_paus import Environment
from cinco_paus.inspector import (
    describe_wand,
    explain_turn,
    inspect_save,
    rank_actions,
)

environment = Environment(seed=7, observation_mode="belief")
best = rank_actions(environment)[0]
print(explain_turn(environment, best.action).render())
print(describe_wand(environment, 0, top_k=5))

# Inspect any live .monkeystate string directly:
# print(inspect_save(raw_monkeystate_str))`,
          },
        ],
      },
    ],
  },

  /* ==========================================================================
     6. Oracle (`api/oracle`)
     ========================================================================== */
  {
    slug: 'api/oracle',
    sidebarLabel: 'Oracle',
    title: 'Oracle',
    description:
      'Lossless .monkeystate codec (cinco-oracle), permanent trace corpus, black-box macOS UI oracle, differential fuzzer, and theorem scripts.',
    sectionGroup: 'codebase-api',
    intro: [
      'Every game rule in `cinco-core` is verified against the official macOS build of *Cinco Paus* v1.10 (`1.91`) using lossless `.monkeystate` serialization, permanent `(before, actions, after)` trace corpora, and an automated differential fuzzer.',
    ],
    sections: [
      {
        id: 'monkeystate-codec',
        heading: 'Save Codec',
        blocks: [
          {
            type: 'paragraph',
            text: '`crates/cinco-oracle/src/save.rs` decodes and re-encodes `.monkeystate` strings byte-for-byte. Every save string consists of 10 semicolon-delimited CSV sections.',
          },
          {
            type: 'table',
            headers: ['Section', 'Struct Field', 'Contents'],
            rows: [
              ['`0`', '`meta: Vec<i32>`', 'Format version (`40`) and 20 global settings/stats ints (`meta[1]` streak score, `meta[2]` streak wins, `meta[12]` gems, `meta[13]` keys, `meta[17..19]` exit coordinates; no trailing comma)'],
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
        heading: 'Trace Format',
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
            caption: 'Permanent trace corpus in `spec/traces/`',
            headers: ['File', 'Parity Test', 'Coverage'],
            rows: [
              ['`wand_sampling.jsonl`', '`wand_sampling_parity`', '`HardBan`, non-short-circuiting `SoftBan` `1/3` rolls, `Golden` and `Additional` slot rules'],
              ['`levelgen.jsonl`', '`zone_generation_parity`', 'Procedural wall generation, shortcuts, locks, doors, items, and spawns across Zones 1–5'],
              ['`turn_basics.jsonl`, `beam.jsonl`, `animal_ai.jsonl`, `effects.jsonl`', '`full_step_parity`', 'Core moves, melee, beam modifier priority (`42 > 40 > 41`, `43`), animal AI/retry, and all single-Game effects'],
              ['`milestone2.jsonl`, `m2_oracle_batch.jsonl`, `fan_quirks.jsonl`', '`full_step_parity`', 'All 10 Artifacts, 20 Streak Animal upgrades, Secret Room, 3-stage 5-Gem modals, and v1.10 quirks'],
              ['`artifact_upgrades.jsonl`', '`full_step_parity`', 'All 80 official Artifact upgrades (`0..=79`), including sentinel IDs and edge interactions'],
              ['`full_game_replay.jsonl`', '`full_step_parity`', 'Continuous un-synced multi-Zone replays through Zone 5 Victory'],
              ['`fuzz_adversarial.jsonl`, `fuzz_live_games.jsonl`', '`full_step_parity`', 'Synthesized adversarial suites and multi-turn live differential trajectories'],
              ['`pillar_hidden_terrain.jsonl`, `weird_effect_combos.jsonl`, `redteam_wave2.jsonl`, `engine_controls.jsonl`, `high_streak_terrain.jsonl`', '`full_step_parity`', 'Pillar/Hidden/Lock terrain, Phase 0 & beam-end combos, Wave 2 red-team laws, engine controls, and high-streak terrain (1,096 / 1,096 total parity)'],
              ['`fuzz_regressions.jsonl`', '*(divergence log)*', 'Empty when zero live divergences remain; captures any 1-turn mismatch'],
            ],
          },
          {
            type: 'callout',
            tone: 'rule',
            title: 'Cold-Boot Item Shimmer Parity',
            paragraphs: [
              'On Frame 1 after launching from a `.monkeystate` save, `CincoPaus.app` draws 1 random float per on-screen floor `Item` for its shimmer timer (and per cold-loaded `warped_items` entry when it materializes in the next `Zone`). Both `full_step_parity.rs` and `scripts/differential_fuzzer.py` model this exact cold-boot draw count so 32-bit `Seed` checks match with zero false positives.',
            ],
          },
        ],
      },
      {
        id: 'black-box-ui-oracle',
        heading: 'Live Oracle',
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
              'Launch `CincoPaus.app`, wait `boot_wait >= 2.4` seconds for splash fade-in, and drive native CoreGraphics `CGEvent` drags and taps via `oracle_driver.swift`.',
              'Quit the app cleanly, read the resulting `.monkeystate` via `defaults read`, validate the `Trace` schema, and restore the user’s baseline save.',
            ],
          },
          {
            type: 'table',
            caption: 'Commands supported by `scripts/oracle_driver.swift`',
            headers: ['Command', 'Arguments', 'Action'],
            rows: [
              ['`move` / `fastmove`', '`north|south|east|west`', 'Board swipe drag (`950ms` or `250ms` settle wait)'],
              ['`cast` / `fastcast`', '`<wand 0..4>:<direction>[:<wx>:<wy>]`', 'Drag wand from top rack onto directional tile adjacent to Wizard'],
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
              'Never commit personal metadata (Apple ID or Game Center plist keys) or private audio files from `CincoPaus.app`. Commit only sanitized `.monkeystate` strings and structured traces.',
            ],
          },
        ],
      },
      {
        id: 'differential-fuzzer',
        heading: 'Differential Fuzzer',
        blocks: [
          {
            type: 'paragraph',
            text: '`scripts/differential_fuzzer.py` combines a lossless Python `.monkeystate` codec with an exact `Environment` parity comparator and three execution modes. For multi-game Streak verification, run `scripts/fuzz_streak.py`.',
          },
          {
            type: 'table',
            headers: ['CLI Flag', 'Choices / Default', 'Purpose'],
            rows: [
              ['`--dry-run`', 'boolean flag', 'Zero-GUI check: codec roundtrip on `spec/traces/*.jsonl`, historical trace sanity check, adversarial case simulation, and CPU `Environment` invariant fuzzing'],
              ['`--mode`', '`adversarial` | `live-games`', 'Live GUI differential execution against `CincoPaus.app`'],
              ['`--suite`', '`effects`, `ai_artifacts`, `all`, `redteam_cast`, `redteam_ai`, `redteam_streak`, `redteam_artifacts`, `redteam` (default `all`)', 'Selects adversarial test suite modules (`scripts/fuzzer_cases_*.py`)'],
              ['`--policy`', '`random` | `gofai` (default `gofai`)', 'Action selection policy for `--mode live-games` (`gofai` runs the built-in lookahead solver)'],
              ['`--games` / `--max-turns`', '`5` / `60`', 'Game count and turn cap for `--mode live-games`'],
              ['`--cpu-games` / `--cpu-max-turns`', '`25` / `60`', 'CPU invariant fuzzing budget during `--dry-run`'],
              ['`--seed`', '`202601`', 'Base random seed for live games and random policy'],
              ['`--filter` / `--resume`', '`None` / flag', 'Substring filter on adversarial case IDs; skip cases already logged in `fuzz_adversarial.jsonl`'],
              ['`--boot-wait` / `--post-wait`', '`2.6` / `0.45`', 'App launch wait (`>= 2.4s`) and post-action settle wait in seconds'],
            ],
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Differential fuzzer commands',
            code: `# 1. Zero-GUI validation (safe to run headless or in CI)
python scripts/differential_fuzzer.py --dry-run --suite all

# 2. Live GUI adversarial suite against CincoPaus.app
python scripts/differential_fuzzer.py \\
  --mode adversarial --suite redteam --resume

# 3. Live GUI multi-turn differential games driven by the lookahead solver
python scripts/differential_fuzzer.py \\
  --mode live-games --policy gofai --games 5 --max-turns 60`,
          },
        ],
      },
      {
        id: 'theorem-reproduction',
        heading: 'Theorem Scripts',
        blocks: [
          {
            type: 'paragraph',
            text: '`scripts/verify_theorems.py` derives every quantitative table in `docs/THEOREMS.md` and [07. Theorems](/theorems/) directly from the compiled `cinco_paus` extension and verifies every cited trace ID against `spec/traces/*.jsonl`.',
          },
          {
            type: 'code',
            lang: 'bash',
            caption: 'Recompute all theorems',
            code: `python scripts/verify_theorems.py`,
          },
          {
            type: 'bullets',
            items: [
              '**Theorem 1 (Wand Sampling):** Exact `HARDBAN` clique structure, `ShrimpCocktail (5)` positional skew (`3.34x`), and the `Golden (39)` terminal-slot unlock (`31.11%` of wands vs. `0.00%`).',
              '**Theorem 2 (Scouting Information Gain):** Expected Shannon information gain across target types and board geometries (East L-corners vs. 3-wall U-niches).',
              '**Theorems 3–4 (Combat Parity):** Blind-fire vs. melee 3-Health crossover (`N = 50,000` casts per species) and bipartite parity conservation (`N = 10,000` Zones, 1-on-1 Rust duels).',
              '**Theorems 5–6 (Economy):** `extra_deck` 5-bag `5x` variance reduction (`N = 100,000`), exact card-counting tables, and procedural Zone 1–5 plus Secret Room statistics (`60,000` Zones total).',
              '**Trace Cross-Check:** Confirms every cited trace ID exists verbatim in `spec/traces/*.jsonl`.',
            ],
          },
        ],
      },
    ],
  },
];
