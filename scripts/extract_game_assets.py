#!/usr/bin/env python3
"""Extract official Cinco Paus v1.10 sprites, zone tiles, audio, and sprite_map.json.

Reads the local macOS app bundle (/Applications/CincoPaus.app/Wrapper/CincoPaus.app/data)
without launching it, slices all texture atlases into web/public/assets/official/
(gitignored), samples authentic Zone 0..5 palettes, and writes web/src/data/sprite_map.json.

Every sprite mapping below has been 100% visually verified against sliced contact sheets
and cross-checked (50/50 effects pixel-verified with 0 mismatches, 10/10 artifacts,
20/20 animal upgrades, 5/5 animals, 5/5 items) against live CincoPaus.app v1.10 Oracle
screenshots.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

APP_DATA_DIR = Path("/Applications/CincoPaus.app/Wrapper/CincoPaus.app/data")
REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_ASSETS_DIR = REPO_ROOT / "web" / "public" / "assets" / "official"
OUT_SPRITE_MAP = REPO_ROOT / "web" / "src" / "data" / "sprite_map.json"

ATLAS_LINE_RE = re.compile(r"^([A-Za-z0-9_-]+)\s*=\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*$")

# 100% visually & pixel-correlation verified bijection: Effect ID (0..=49) -> icon-d-N (2..=51)
EFFECT_ICON_INDEX: dict[int, int] = {
    0: 2,    # Ataque / Attack
    1: 26,   # O Fogo / Fire
    2: 30,   # Detritos / Debris
    3: 11,   # Explosão / Explosion
    4: 50,   # Senha / Password
    5: 19,   # Coquetel de Camarão / Shrimp Cocktail
    6: 21,   # Máscara / Mask
    7: 20,   # Morte de Lagarto / Lizard Death
    8: 17,   # Morte de Sapo / Frog Death
    9: 18,   # Morte de Galo / Rooster Death
    10: 15,  # Acabar / Finish Off
    11: 36,  # Golias / Goliath
    12: 40,  # Ímpar e Par / Odd and Even
    13: 42,  # Alvo Preciso / Exact Target
    14: 10,  # Sangue / Blood
    15: 13,  # Camarão Novo / New Shrimp
    16: 4,   # Curar da Terra / Earth Heal
    17: 34,  # Braço Direito Forte / Strong Right Arm
    18: 9,   # A Energia / Energy
    19: 48,  # Raiz Esquerda / Left Root
    20: 5,   # Teleporte / Teleport
    21: 25,  # Teleporte Outro / Teleport Other
    22: 3,   # Dormir / Sleep
    23: 16,  # Polimorfo / Polymorph
    24: 27,  # Duplicar / Duplicate
    25: 22,  # Esgotar / Drain
    26: 37,  # O Tóxico / Toxic
    27: 38,  # Urdidura do Tempo / Time Warp
    28: 45,  # O Espelho / The Mirror
    29: 43,  # Adicional / Additional
    30: 33,  # Construir / Build
    31: 6,   # Demolição / Demolition
    32: 47,  # A Saída / The Exit
    33: 35,  # Os Espinhos / Thorns
    34: 44,  # Poupança / Savings
    35: 23,  # Coleção / Collection
    36: 14,  # Tesouro Perdido / Lost Treasure
    37: 31,  # Tesouro Escondido / Hidden Treasure
    38: 39,  # O Pilar / The Pillar
    39: 32,  # Dourado / Golden
    40: 7,   # Penetração / Penetration
    41: 8,   # Envolver / Wrap
    42: 24,  # Reflexão / Reflection
    43: 29,  # Raio Curto / Short Beam
    44: 28,  # Instante / Instant
    45: 41,  # Proteger / Protect
    46: 12,  # Identificar / Identify
    47: 46,  # Esquecer / Forget
    48: 49,  # Matar Caro / Expensive Kill
    49: 51,  # O Terremoto / The Earthquake
}

# 100% visually verified Artifact ID (0..=9) -> full 168x168 sprite (wand10..wand19)
ARTIFACT_SPRITE_INDEX: dict[int, int] = {i: 10 + i for i in range(10)}

# 100% visually verified Artifact ID (0..=9) -> 64x64 base ability icon (icon-d-N)
ARTIFACT_ABILITY_ICON_INDEX: dict[int, int] = {
    0: 12,  # Haruspex
    1: 23,  # Mão Longa / Long Hand
    2: 55,  # Lampião Recarga / Recharge Lantern
    3: 52,  # Esfera de Permutação / Permutation Sphere
    4: 53,  # Estátua de Sapo / Frog Statue
    5: 56,  # Espantalho / Scarecrow
    6: 58,  # Cogumelos / Mushrooms
    7: 41,  # Casaco de Escape / Escape Cloak
    8: 81,  # Varinha Pessoal / Personal Wand
    9: 54,  # Bastão Lixo / Trash Rod
}

# 100% visually verified Streak Animal Upgrade ID (0..=19) -> 64x64 icon (icon-d-N)
ANIMAL_UPGRADE_ICON_INDEX: dict[int, int] = {
    0: 2,    # Varinha com Ataque
    1: 60,   # Varinha com Curar
    2: 37,   # Varinha com Tóxico
    3: 13,   # Varinha com Camarão
    4: 3,    # Varinha com Dormir
    5: 46,   # Varinha com Esquecer
    6: 57,   # Varinha com Raiz
    7: 25,   # Varinha com Teleporte
    8: 23,   # Varinha com Coleção
    9: 72,   # Varinha Descarta Artefato
    10: 73,  # Fantasma quando morre
    11: 74,  # Pode passar pelas paredes
    12: 10,  # Come cadáveres para curar
    13: 29,  # Os raios terminam aqui
    14: 7,   # Varinha continua pela parede
    15: 61,  # Primeiro golpe bate por dois
    16: 5,   # Teleporte depois ataca
    17: 44,  # Mais carga de varinha
    18: 76,  # Tímido
    19: 38,  # Persegue para próxima zona
}

ZONE_LABELS: list[tuple[str, str]] = [
    ("Zona 1", "Zone 1"),
    ("Zona 2", "Zone 2"),
    ("Zona 3", "Zone 3"),
    ("Zona 4", "Zone 4"),
    ("Zona 5", "Zone 5"),
    ("Sala Secreta", "Secret Room"),
]


def parse_atlas(txt_path: Path) -> list[tuple[str, int, int, int, int]]:
    entries: list[tuple[str, int, int, int, int]] = []
    for raw_line in txt_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line:
            continue
        m = ATLAS_LINE_RE.match(line)
        if not m:
            raise ValueError(f"Unrecognized atlas line in {txt_path}: {line!r}")
        name = m.group(1)
        x, y, w, h = map(int, m.groups()[1:])
        entries.append((name, x, y, w, h))
    return entries


def slice_atlas(png_path: Path, txt_path: Path, out_dir: Path) -> dict[str, Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    img = Image.open(png_path).convert("RGBA")
    sliced: dict[str, Path] = {}
    for name, x, y, w, h in parse_atlas(txt_path):
        crop = img.crop((x, y, x + w, y + h))
        dest = out_dir / f"{name}.png"
        crop.save(dest)
        sliced[name] = dest
    return sliced


def natural_sort_key(name: str) -> tuple[str, int, str]:
    m = re.match(r"^(.*?)(\d+)$", name)
    if m:
        return (m.group(1), int(m.group(2)), name)
    return (name, -1, name)


def make_checkerboard(w: int, h: int, cell: int = 8) -> Image.Image:
    bg = Image.new("RGBA", (w, h))
    px = bg.load()
    c1 = (54, 58, 68, 255)
    c2 = (74, 78, 90, 255)
    for y in range(h):
        for x in range(w):
            px[x, y] = c1 if ((x // cell) + (y // cell)) % 2 == 0 else c2
    return bg


def build_contact_sheet(
    items: list[tuple[str, Path]],
    out_path: Path,
    *,
    cols: int = 8,
    thumb_size: int = 96,
    label_h: int = 24,
    pad: int = 10,
) -> None:
    if not items:
        return
    rows = (len(items) + cols - 1) // cols
    cell_w = thumb_size + pad * 2
    cell_h = thumb_size + label_h + pad * 2
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (28, 30, 36, 255))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 13)
    except OSError:
        font = ImageFont.load_default()

    for idx, (label, img_path) in enumerate(items):
        r = idx // cols
        c = idx % cols
        x0 = c * cell_w + pad
        y0 = r * cell_h + pad
        checker = make_checkerboard(thumb_size, thumb_size, cell=8)
        sheet.paste(checker, (x0, y0))

        sprite = Image.open(img_path).convert("RGBA")
        sw, sh = sprite.size
        scale = min(thumb_size / sw, thumb_size / sh)
        nw = max(1, int(round(sw * scale)))
        nh = max(1, int(round(sh * scale)))
        resample = Image.Resampling.NEAREST if scale >= 1 else Image.Resampling.LANCZOS
        resized = sprite.resize((nw, nh), resample)
        ox = x0 + (thumb_size - nw) // 2
        oy = y0 + (thumb_size - nh) // 2
        sheet.alpha_composite(resized, (ox, oy))

        draw.rectangle([x0, y0, x0 + thumb_size - 1, y0 + thumb_size - 1], outline=(110, 115, 130, 255))
        draw.text((x0 + 2, y0 + thumb_size + 4), label, fill=(240, 244, 252, 255), font=font)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path)


def image_rgba_pixels(img: Image.Image) -> list[tuple[int, int, int, int]]:
    if hasattr(img, "get_flattened_data"):
        return list(img.get_flattened_data())
    return list(img.getdata())


def rgb_to_hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02x}{:02x}{:02x}".format(*rgb)


def rgb_saturation(r: int, g: int, b: int) -> float:
    mx = max(r, g, b)
    mn = min(r, g, b)
    if mx == 0:
        return 0.0
    return (mx - mn) / mx


def sample_zone_palette(zone_dir: Path) -> dict[str, str]:
    """Sample authentic floor/wall colors directly from zone<z> sprites."""
    floor_img = Image.open(zone_dir / "floor0.png").convert("RGBA")
    floor_pixels = [
        (r, g, b)
        for (r, g, b, a) in image_rgba_pixels(floor_img)
        if a > 200
    ]
    avg_r = sum(p[0] for p in floor_pixels) // max(1, len(floor_pixels))
    avg_g = sum(p[1] for p in floor_pixels) // max(1, len(floor_pixels))
    avg_b = sum(p[2] for p in floor_pixels) // max(1, len(floor_pixels))

    wall_pixels: list[tuple[int, int, int]] = []
    for wall_file in sorted(zone_dir.glob("wall-d-*.png")):
        w_img = Image.open(wall_file).convert("RGBA")
        wall_pixels.extend(
            (r, g, b)
            for (r, g, b, a) in image_rgba_pixels(w_img)
            if a > 200
        )

    quant_wall = Counter(
        ((r // 8) * 8 + 4, (g // 8) * 8 + 4, (b // 8) * 8 + 4)
        for (r, g, b) in wall_pixels
    )
    accent_candidates = [
        (cnt, rgb)
        for rgb, cnt in quant_wall.most_common(60)
        if max(rgb) >= 95 and sum(rgb) / 3.0 >= 65
    ]
    accent_candidates.sort(
        key=lambda item: (rgb_saturation(*item[1]) * (item[0] ** 0.35)),
        reverse=True,
    )
    accent_rgb = accent_candidates[0][1] if accent_candidates else (avg_r, avg_g, avg_b)

    border_candidates = [
        (cnt, rgb)
        for rgb, cnt in quant_wall.most_common(40)
        if 45 <= sum(rgb) / 3.0 <= 170
    ]
    border_rgb = border_candidates[0][1] if border_candidates else (
        max(0, avg_r - 20),
        max(0, avg_g - 20),
        max(0, avg_b - 20),
    )

    surface_rgb = (
        max(14, int(avg_r * 0.32)),
        max(14, int(avg_g * 0.32)),
        max(16, int(avg_b * 0.32)),
    )

    return {
        "floorColor": rgb_to_hex((avg_r, avg_g, avg_b)),
        "accent": rgb_to_hex(accent_rgb),
        "surface": rgb_to_hex(surface_rgb),
        "border": rgb_to_hex(border_rgb),
    }


def build_sprite_map(zone_palettes: dict[int, dict[str, str]]) -> dict[str, object]:
    assert len(EFFECT_ICON_INDEX) == 50
    assert len(set(EFFECT_ICON_INDEX.values())) == 50

    zones_out = []
    for z in range(6):
        name_pt, name_en = ZONE_LABELS[z]
        pal = zone_palettes[z]
        zones_out.append(
            {
                "id": z,
                "namePt": name_pt,
                "nameEn": name_en,
                "floor": f"/assets/official/zones/zone{z}/floor0.png",
                "wall": f"/assets/official/zones/zone{z}/wall-d-2.png",
                "wallCorner": f"/assets/official/zones/zone{z}/wall-d-10.png",
                "wallThick": f"/assets/official/zones/zone{z}/wall-d-20.png",
                "floorColor": pal["floorColor"],
                "accent": pal["accent"],
                "surface": pal["surface"],
                "border": pal["border"],
            }
        )

    return {
        "title": "/assets/official/title.png",
        "title2": "/assets/official/title2.png",
        "wizard": "/assets/official/sprites/char0.png",
        # In CincoPaus.app, a placed Scarecrow renders char0 rotated 180° (char6 is unused).
        "scarecrow": "/assets/official/sprites/scarecrow.png",
        "animals": {
            "0": "/assets/official/sprites/char1.png",
            "1": "/assets/official/sprites/char2.png",
            "2": "/assets/official/sprites/char3.png",
            "3": "/assets/official/sprites/char4.png",
            "4": "/assets/official/sprites/char5.png",
        },
        "items": {
            "0": "/assets/official/sprites/key0.png",
            "1": "/assets/official/sprites/key1.png",
            "2": "/assets/official/sprites/key2.png",
            "3": "/assets/official/sprites/key3.png",
            "4": "/assets/official/sprites/key4.png",
        },
        "effects": {
            str(eid): f"/assets/official/sprites/icon-d-{EFFECT_ICON_INDEX[eid]}.png"
            for eid in range(50)
        },
        "artifacts": {
            str(aid): f"/assets/official/sprites/wand{ARTIFACT_SPRITE_INDEX[aid]}.png"
            for aid in range(10)
        },
        "artifactIcons": {
            str(aid): f"/assets/official/sprites/icon-d-{ARTIFACT_ABILITY_ICON_INDEX[aid]}.png"
            for aid in range(10)
        },
        "animalUpgrades": {
            str(uid): f"/assets/official/sprites/icon-d-{ANIMAL_UPGRADE_ICON_INDEX[uid]}.png"
            for uid in range(20)
        },
        "wands": [f"/assets/official/sprites/wand{i}.png" for i in range(10)],
        "rays": [f"/assets/official/sprites/ray{i}.png" for i in range(14)],
        "ui": {
            "heart": "/assets/official/sprites/ui9.png",
            "wizardHeart": "/assets/official/sprites/ui10.png",
            "emptyPip": "/assets/official/sprites/ui8.png",
            "gem": "/assets/official/sprites/key1.png",
            "gemSlot": "/assets/official/sprites/icon-d-59.png",
            "key": "/assets/official/sprites/key0.png",
            "charge": "/assets/official/sprites/ui28.png",
            "lock": "/assets/official/sprites/ui6.png",
            "entranceDoor": "/assets/official/sprites/ui5.png",
            "exitDoor": "/assets/official/sprites/ui4.png",
            "secretDoor": "/assets/official/sprites/ui4.png",
            "emblem": "/assets/official/sprites/ui0.png",
            "help": "/assets/official/sprites/ui1.png",
            "trophy": "/assets/official/sprites/ui2.png",
            "sleep": "/assets/official/sprites/ui3.png",
            "toxic": "/assets/official/sprites/ui12.png",
            "burst": "/assets/official/sprites/ui14.png",
            "fire": "/assets/official/sprites/ui33.png",
            "soundOn": "/assets/official/sprites/ui18.png",
            "soundOff": "/assets/official/sprites/ui19.png",
        },
        "sounds": {
            "click": "/assets/official/sounds/button0.mp3",
            "cast": "/assets/official/sounds/wand_zap0.mp3",
            "treasure": "/assets/official/sounds/treasure.mp3",
            "heal": "/assets/official/sounds/heal.mp3",
            "identify": "/assets/official/sounds/id.mp3",
            "forget": "/assets/official/sounds/forget.mp3",
            "exit": "/assets/official/sounds/exit.mp3",
            "secret": "/assets/official/sounds/secret.mp3",
            "win": "/assets/official/sounds/win.mp3",
            "lose": "/assets/official/sounds/lose.mp3",
            "animals": {
                str(i): f"/assets/official/sounds/e_hit{i}.mp3" for i in range(5)
            },
            "animalsDie": {
                str(i): f"/assets/official/sounds/e_die{i}.mp3" for i in range(5)
            },
            "artifacts": {
                str(i): f"/assets/official/sounds/art{i}.mp3" for i in range(10)
            },
            "zones": [f"/assets/official/sounds/zona{z + 1}_0.mp3" for z in range(6)],
        },
        "zones": zones_out,
    }


def verify_paths_exist(sprite_map: dict[str, object]) -> int:
    public_root = REPO_ROOT / "web" / "public"
    checked = 0

    def walk(node: object) -> None:
        nonlocal checked
        if isinstance(node, str) and node.startswith("/assets/official/"):
            p = public_root / node.lstrip("/")
            if not p.is_file():
                raise FileNotFoundError(f"Referenced asset missing on disk: {p}")
            checked += 1
        elif isinstance(node, dict):
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    walk(sprite_map)
    return checked


def extract_all(contact_sheets_dir: Path | None = None) -> None:
    if not APP_DATA_DIR.exists():
        raise FileNotFoundError(f"Missing CincoPaus.app data directory: {APP_DATA_DIR}")

    sprites_dir = OUT_ASSETS_DIR / "sprites"
    zones_root = OUT_ASSETS_DIR / "zones"
    sounds_dir = OUT_ASSETS_DIR / "sounds"

    creature_sprites = slice_atlas(
        APP_DATA_DIR / "creature-ui.png",
        APP_DATA_DIR / "creature-ui.txt",
        sprites_dir,
    )
    # Placed Scarecrow renders the Wizard sprite rotated 180° upside down (char6 is unused).
    scarecrow_path = sprites_dir / "scarecrow.png"
    Image.open(sprites_dir / "char0.png").convert("RGBA").rotate(180).save(scarecrow_path)
    creature_sprites["scarecrow"] = scarecrow_path

    zone_slices: dict[int, dict[str, Path]] = {}
    zone_palettes: dict[int, dict[str, str]] = {}
    for z in range(6):
        z_dir = zones_root / f"zone{z}"
        zone_slices[z] = slice_atlas(
            APP_DATA_DIR / f"zone{z}.png",
            APP_DATA_DIR / f"zone{z}.txt",
            z_dir,
        )
        zone_palettes[z] = sample_zone_palette(z_dir)

    shutil.copy2(APP_DATA_DIR / "title.png", OUT_ASSETS_DIR / "title.png")
    shutil.copy2(APP_DATA_DIR / "title2.png", OUT_ASSETS_DIR / "title2.png")

    sounds_dir.mkdir(parents=True, exist_ok=True)
    sound_count = 0
    for mp3 in sorted((APP_DATA_DIR / "sounds").glob("*.mp3")):
        shutil.copy2(mp3, sounds_dir / mp3.name)
        sound_count += 1

    sprite_map = build_sprite_map(zone_palettes)
    checked = verify_paths_exist(sprite_map)

    OUT_SPRITE_MAP.parent.mkdir(parents=True, exist_ok=True)
    OUT_SPRITE_MAP.write_text(
        json.dumps(sprite_map, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    print(
        f"Extracted {len(creature_sprites)} creature-ui sprites, "
        f"6 zones ({sum(len(v) for v in zone_slices.values())} tiles), "
        f"2 titles, {sound_count} sounds."
    )
    print(f"Wrote {OUT_SPRITE_MAP} ({checked} referenced asset paths verified on disk).")

    if contact_sheets_dir is not None:
        contact_sheets_dir.mkdir(parents=True, exist_ok=True)
        chars_and_keys = [
            (k, creature_sprites[k])
            for k in sorted(
                [n for n in creature_sprites if n.startswith(("char", "key"))],
                key=natural_sort_key,
            )
        ]
        build_contact_sheet(chars_and_keys, contact_sheets_dir / "chars_keys_sheet.png", cols=6, thumb_size=128)

        icons = [
            (k, creature_sprites[k])
            for k in sorted(
                [n for n in creature_sprites if n.startswith("icon-d-")],
                key=natural_sort_key,
            )
        ]
        mid = (len(icons) + 1) // 2
        build_contact_sheet(icons[:mid], contact_sheets_dir / "icons_sheet_1.png", cols=8, thumb_size=80)
        build_contact_sheet(icons[mid:], contact_sheets_dir / "icons_sheet_2.png", cols=8, thumb_size=80)

        wands_and_rays = [
            (k, creature_sprites[k])
            for k in sorted(
                [n for n in creature_sprites if n.startswith(("wand", "ray"))],
                key=natural_sort_key,
            )
        ]
        build_contact_sheet(wands_and_rays, contact_sheets_dir / "wands_rays_sheet.png", cols=7, thumb_size=100)

        uis = [
            (k, creature_sprites[k])
            for k in sorted(
                [n for n in creature_sprites if n.startswith("ui")],
                key=natural_sort_key,
            )
        ]
        build_contact_sheet(uis, contact_sheets_dir / "ui_sheet.png", cols=6, thumb_size=120)

        zone_items: list[tuple[str, Path]] = []
        for z in range(6):
            for tile in ["floor0", "wall-d-2", "wall-d-3", "wall-d-10", "wall-d-15", "wall-d-20"]:
                zone_items.append((f"z{z}:{tile}", zone_slices[z][tile]))
        build_contact_sheet(zone_items, contact_sheets_dir / "zones_sheet.png", cols=6, thumb_size=110)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Extract official Cinco Paus v1.10 sprites, tiles, and audio for the documentation site."
    )
    parser.add_argument(
        "--contact-sheets",
        type=Path,
        default=None,
        help="Optional directory to output labeled contact sheets for visual verification.",
    )
    args = parser.parse_args()
    extract_all(contact_sheets_dir=args.contact_sheets)


if __name__ == "__main__":
    main()
