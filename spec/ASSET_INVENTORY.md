# Official Asset Inventory — *Cinco Paus* v1.10 (`1.91`)

All entries below were extracted directly from the unencrypted `data/` directory of `/Applications/CincoPaus.app/Wrapper/CincoPaus.app/data/` and Apple's public App Store lookup API (`id=1249999336`). No third-party guides were used for this document.

## 1. Release & Binary Metadata

- **Bundle ID:** `com.mightyvision.cinco`
- **App Store Display Version:** `1.10` (`2022-01-02T20:57:57Z`)
- **Bundle `CFBundleShortVersionString`:** `1.91` (`CFBundleVersion = 1.0`, `softwareVersionExternalIdentifier = 846291948`)
- **Official v1.10 Release Notes:**
  - `- Não revelar Raio Curto quando não e usado.`
  - `- Cogumelos: Tesouro de Um agora faz dois tesouros.`
- **Framework Fingerprint:** `data/mojo_font.png`, `data/rule_font/rule_font_P_*.png` → **Monkey X / Cerberus X** (`mojo` graphics module), compiled with Clang / Xcode 13.1 (`13A1030d`) to `Mach-O 64-bit executable arm64`.
- **External Text Files:** None in `data/`; Portuguese and German strings are compiled into the executable and must be collected from the live game UI during Phase 1B.

## 2. Sprite Atlas Inventories (`data/*.txt`)

### `creature-ui.txt` (168 entries)

| Prefix | Range | Count | Notes |
|---|---|---:|---|
| `char` | `char0` .. `char6` | 7 | Character / creature sprites (128×128 each) |
| `icon-d-` | `icon-d-2` .. `icon-d-87` | 86 | Ability / effect / status / artifact icons (64×64 each) |
| `key` | `key0` .. `key4` | 5 | Key sprites |
| `ray` | `ray0` .. `ray13` | 14 | Wand beam / ray sprites |
| `ui` | `ui0` .. `ui35` | 36 | UI chrome / indicators |
| `wand` | `wand0` .. `wand19` | 20 | Wand sprites |

### `zone0.txt` .. `zone5.txt` (6 files × 28 entries each)

Each zone atlas contains identical keys:
- `floor0` (168×168)
- `wall-d-2` .. `wall-d-28` (27 wall/tile variants, 168×168 each)

## 3. Official Sound Effect Inventory (`data/sounds/`)

Audio filenames provide a direct fingerprint of discrete game events and mechanics:

- **Artifacts (10):** `art0.mp3` .. `art9.mp3`
- **Enemies (5 types):** `e_die0..4.mp3`, `e_hit0..4.mp3`, `spawn0..4.mp3`, `damage0..4.mp3`
- **Zones (6 audio banks, 5 tracks each):** `zona1_0..4.mp3` .. `zona6_0..4.mp3`
- **Wand Firing & Beam Geometry:**
  - `wand_zap0..5.mp3`, `wand_end0..5.mp3`
  - `wand_wall.mp3`, `wand_corner.mp3`, `wand_wrap.mp3`
  - `charge0..4.mp3`, `recharge0..4.mp3`
- **Resources & Progression:**
  - `gem1..5.mp3`, `key1..5.mp3`, `treasure.mp3`, `point.mp3`, `point2.mp3`
  - `open.mp3`, `exit.mp3`, `secret.mp3`, `win.mp3`, `lose.mp3`, `spend.mp3`
- **Ability & Status Events:**
  - `blood.mp3`, `burst.mp3`, `compare.mp3`, `dopower.mp3`, `drain.mp3`, `dupe.mp3`, `empower.mp3`, `forget.mp3`, `heal.mp3`, `id.mp3`, `id2.mp3`, `left.mp3`, `poison.mp3`, `poison2.mp3`, `poly.mp3`, `quake.mp3`, `remove.mp3`, `senha.mp3`, `sleep.mp3`, `sleep2.mp3`, `smash.mp3`, `tele.mp3`, `thorn.mp3`, `turn.mp3`, `wall.mp3`, `warp.mp3`
- **Movement & UI:**
  - `step0..9.mp3`, `stepa.mp3`, `hit_0.mp3`, `hit_1.mp3`, `button0..2.mp3`, `menu0..1.mp3`
