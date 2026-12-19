import fs from 'node:fs';
import path from 'node:path';
import type { EffectEntry, SpriteMap, StreakUpgradeEntry } from '../src/data/types';

export interface CleanAssetManifest {
  readonly mode: 'official' | 'clean';
  readonly hasAudio: boolean;
  readonly title: string;
  readonly wizard: string;
  readonly scarecrow: string;
  readonly animals: Record<string, string>;
  readonly items: Record<string, string>;
  readonly effects: Record<string, string>;
  readonly artifacts: Record<string, string>;
  readonly artifactIcons: Record<string, string>;
  readonly artifactUpgrades: Record<string, string>;
  readonly animalUpgrades: Record<string, string>;
  readonly wands: string[];
  readonly ui: Record<string, string>;
  readonly sounds: {
    readonly animals: Record<string, string>;
    readonly animalsDie: Record<string, string>;
    readonly artifacts: Record<string, string>;
  };
  readonly zones: {
    readonly key: 1 | 2 | 3 | 4 | 5 | 'secret';
    readonly index: number;
    readonly shortLabel: string;
    readonly nameEn: string;
    readonly namePt: string;
    readonly floor: string;
    readonly wall: string;
    readonly floorColor: string;
    readonly accent: string;
    readonly border: string;
  }[];
}

function writeSvg(dir: string, filename: string, svg: string): string {
  fs.writeFileSync(path.join(dir, filename), svg.trim() + '\n', 'utf8');
  return `/assets/clean/${filename}`;
}

function categoryColor(cat: EffectEntry['category']): { bg: string; fg: string; border: string; glyph: string } {
  switch (cat) {
    case 'Direct Damage':
      return { bg: '#fee2e2', fg: '#991b1b', border: '#fca5a5', glyph: 'M12 5 L15 11 L12 19 L9 11 Z' };
    case 'Conditional Killers':
      return { bg: '#ffedd5', fg: '#9a3412', border: '#fdba74', glyph: 'M12 5 L17 12 L12 19 L7 12 Z' };
    case 'Area Damage':
      return { bg: '#fce7f3', fg: '#9d174d', border: '#f9a8d4', glyph: 'M12 4 L14.5 9.5 L20 12 L14.5 14.5 L12 20 L9.5 14.5 L4 12 L9.5 9.5 Z' };
    case 'Status':
      return { bg: '#f3e8ff', fg: '#6b21a8', border: '#d8b4fe', glyph: 'M12 6 A6 6 0 1 1 11.9 6 Z' };
    case 'Displacers':
      return { bg: '#e0e7ff', fg: '#3730a3', border: '#a5b4fc', glyph: 'M6 12 H18 M13 7 L18 12 L13 17' };
    case 'Economy':
      return { bg: '#e0f2fe', fg: '#075985', border: '#7dd3fc', glyph: 'M12 5 L18 12 L12 19 L6 12 Z' };
    case 'Beam Modifier':
      return { bg: '#fef3c7', fg: '#92400e', border: '#fcd34d', glyph: 'M5 16 L12 8 L19 16' };
    case 'Terrain':
      return { bg: '#dcfce7', fg: '#166534', border: '#86efac', glyph: 'M5 12 H19 M14 7 L19 12 L14 17' };
    case 'Utility':
      return { bg: '#dbeafe', fg: '#1e40af', border: '#93c5fd', glyph: 'M12 5 L18 8 V13 C18 16.5 15 18.8 12 20 C9 18.8 6 16.5 6 13 V8 Z' };
  }
}

export function generateCleanRoomAssets(
  webRoot: string,
  spriteMap: SpriteMap,
  effects: readonly EffectEntry[],
  upgrades: readonly StreakUpgradeEntry[],
): { manifest: CleanAssetManifest; siteLogoSvg: string } {
  const cleanDir = path.join(webRoot, 'public/assets/clean');
  fs.rmSync(cleanDir, { recursive: true, force: true });
  fs.mkdirSync(cleanDir, { recursive: true });

  // Clean-room title emblem (original geometric 5-tile motif + crisp wordmark)
  const titleSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 264 52" width="264" height="52" role="img" aria-label="Cinco Paus">
  <rect x="2" y="6" width="40" height="40" rx="8" fill="#1d4ed8"/>
  <rect x="9" y="13" width="6" height="6" rx="1.5" fill="#ffffff"/>
  <rect x="29" y="13" width="6" height="6" rx="1.5" fill="#ffffff"/>
  <rect x="19" y="23" width="6" height="6" rx="1.5" fill="#93c5fd"/>
  <rect x="9" y="33" width="6" height="6" rx="1.5" fill="#ffffff"/>
  <rect x="29" y="33" width="6" height="6" rx="1.5" fill="#ffffff"/>
  <text x="54" y="35" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif" font-size="28" font-weight="700" letter-spacing="-0.02em" fill="#111827">Cinco Paus</text>
</svg>`;
  const title = writeSvg(cleanDir, 'title.svg', titleSvg);

  // Wizard (clean geometric pointed hat + star)
  const wizardSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#eff6ff" stroke="#93c5fd" stroke-width="2"/>
  <path d="M16 6 L23 20 H9 Z" fill="#1d4ed8"/>
  <rect x="6" y="20" width="20" height="3.5" rx="1.75" fill="#1e3a8a"/>
  <circle cx="16" cy="14" r="2" fill="#fde047"/>
</svg>`;
  const wizard = writeSvg(cleanDir, 'wizard.svg', wizardSvg);

  // Scarecrow (clean geometric post & hat)
  const scarecrowSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
  <path d="M16 9 V25 M9 15 H23" stroke="#92400e" stroke-width="3" stroke-linecap="round"/>
  <circle cx="16" cy="10" r="4" fill="#d97706"/>
</svg>`;
  const scarecrow = writeSvg(cleanDir, 'scarecrow.svg', scarecrowSvg);

  // 5 Animal Species (distinct geometric silhouettes + species colors)
  const animalConfigs: readonly { id: string; bg: string; border: string; fg: string; label: string; shape: string }[] = [
    {
      id: '0',
      bg: '#fff1f2',
      border: '#fda4af',
      fg: '#be123c',
      label: 'S',
      shape: '<path d="M9 20 C9 12 22 10 23 16 C23 19 18 20 16 17" fill="none" stroke="#be123c" stroke-width="3" stroke-linecap="round"/><circle cx="21" cy="14" r="1.5" fill="#be123c"/>',
    },
    {
      id: '1',
      bg: '#f1f5f9',
      border: '#94a3b8',
      fg: '#334155',
      label: 'G',
      shape: '<path d="M10 23 V14 A6 6 0 0 1 22 14 V23 L19 20.5 L16 23 L13 20.5 Z" fill="#475569"/><circle cx="14" cy="14" r="1.4" fill="#ffffff"/><circle cx="18" cy="14" r="1.4" fill="#ffffff"/>',
    },
    {
      id: '2',
      bg: '#ecfdf5',
      border: '#6ee7b7',
      fg: '#047857',
      label: 'L',
      shape: '<path d="M8 20 L15 11 L24 14 L20 21 Z" fill="#047857"/><circle cx="19" cy="14.5" r="1.4" fill="#ffffff"/>',
    },
    {
      id: '3',
      bg: '#f0fdf4',
      border: '#86efac',
      fg: '#15803d',
      label: 'F',
      shape: '<ellipse cx="16" cy="18" rx="8" ry="6" fill="#15803d"/><circle cx="12" cy="12" r="2.6" fill="#15803d"/><circle cx="20" cy="12" r="2.6" fill="#15803d"/><circle cx="12" cy="12" r="1.1" fill="#ffffff"/><circle cx="20" cy="12" r="1.1" fill="#ffffff"/>',
    },
    {
      id: '4',
      bg: '#fef2f2',
      border: '#f87171',
      fg: '#b91c1c',
      label: 'R',
      shape: '<path d="M10 22 C10 14 14 10 20 11 L24 14 L20 16 V22 Z" fill="#b91c1c"/><path d="M14 10 L16 6 L18 10" fill="#dc2626"/><circle cx="19" cy="13" r="1.2" fill="#ffffff"/>',
    },
  ];

  const animals: Record<string, string> = {};
  for (const a of animalConfigs) {
    animals[a.id] = writeSvg(
      cleanDir,
      `animal-${a.id}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="${a.bg}" stroke="${a.border}" stroke-width="2"/>
  ${a.shape}
</svg>`,
    );
  }

  // 5 Floor Items: Key, Gem, Potion, Book, Chest
  const itemSvgs: Record<string, string> = {
    '0': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#fefce8" stroke="#eab308" stroke-width="2"/>
  <circle cx="12" cy="16" r="4.5" fill="none" stroke="#a16207" stroke-width="2.6"/>
  <path d="M16.5 16 H25 M21 16 V20 M24 16 V19" stroke="#a16207" stroke-width="2.6" stroke-linecap="round"/>
</svg>`,
    '1': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#ecfeff" stroke="#06b6d4" stroke-width="2"/>
  <polygon points="16,7 24,14 16,25 8,14" fill="#0891b2"/>
  <polygon points="16,7 20,14 16,25 12,14" fill="#22d3ee"/>
</svg>`,
    '2': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#fef2f2" stroke="#f87171" stroke-width="2"/>
  <rect x="13" y="7" width="6" height="4" rx="1" fill="#991b1b"/>
  <path d="M13 11 L9 20 A4 4 0 0 0 12.6 25 H19.4 A4 4 0 0 0 23 20 L19 11 Z" fill="#dc2626"/>
</svg>`,
    '3': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#eff6ff" stroke="#60a5fa" stroke-width="2"/>
  <rect x="9" y="8" width="14" height="16" rx="2" fill="#1d4ed8"/>
  <path d="M12 12 H20 M12 16 H20 M12 20 H17" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
</svg>`,
    '4': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#fffbeb" stroke="#f59e0b" stroke-width="2"/>
  <rect x="7" y="10" width="18" height="14" rx="2" fill="#b45309"/>
  <rect x="7" y="15" width="18" height="2.5" fill="#fbbf24"/>
  <rect x="14" y="14" width="4" height="5" rx="1" fill="#fde047"/>
</svg>`,
  };
  const items: Record<string, string> = {};
  for (const [id, svg] of Object.entries(itemSvgs)) {
    items[id] = writeSvg(cleanDir, `item-${id}.svg`, svg);
  }

  // 50 Wand Effects (category-colored geometric icon + ID)
  const effectsMap: Record<string, string> = {};
  for (const eff of effects) {
    const c = categoryColor(eff.category);
    effectsMap[String(eff.id)] = writeSvg(
      cleanDir,
      `effect-${eff.id}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="${c.bg}" stroke="${c.border}" stroke-width="2"/>
  <path d="${c.glyph}" fill="none" stroke="${c.fg}" stroke-width="1.8" opacity="0.35" transform="translate(4, -2) scale(0.95)"/>
  <text x="16" y="21" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700" fill="${c.fg}">${eff.id}</text>
</svg>`,
    );
  }

  // 10 Artifacts + Artifact Icons
  const artifactPalette = [
    '#1d4ed8', '#7c3aed', '#0f766e', '#b45309', '#be123c',
    '#4338ca', '#15803d', '#0369a1', '#9333ea', '#c2410c',
  ];
  const artifacts: Record<string, string> = {};
  const artifactIcons: Record<string, string> = {};
  for (let i = 0; i < 10; i++) {
    const accent = artifactPalette[i % artifactPalette.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#f8fafc" stroke="${accent}" stroke-width="2"/>
  <polygon points="16,6 25,16 16,26 7,16" fill="${accent}" opacity="0.16"/>
  <text x="16" y="20.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700" fill="${accent}">A${i}</text>
</svg>`;
    const url = writeSvg(cleanDir, `artifact-${i}.svg`, svg);
    artifacts[String(i)] = url;
    artifactIcons[String(i)] = url;
  }

  // 80 Artifact Upgrades (colored by parent Artifact)
  const artifactUpgrades: Record<string, string> = {};
  for (let id = 0; id < 80; id++) {
    const accent = artifactPalette[Math.floor(id / 8) % artifactPalette.length];
    artifactUpgrades[String(id)] = writeSvg(
      cleanDir,
      `artifact-upgrade-${id}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#f8fafc" stroke="${accent}" stroke-width="2"/>
  <text x="16" y="20.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" fill="${accent}">U${id}</text>
</svg>`,
    );
  }

  // 20 Streak Animal Upgrades
  const animalUpgrades: Record<string, string> = {};
  for (const upg of upgrades) {
    const isWand = upg.kind === 'Wand';
    const bg = isWand ? '#eff6ff' : '#fef3c7';
    const border = isWand ? '#93c5fd' : '#fcd34d';
    const fg = isWand ? '#1d4ed8' : '#92400e';
    animalUpgrades[String(upg.id)] = writeSvg(
      cleanDir,
      `upgrade-${upg.id}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="${bg}" stroke="${border}" stroke-width="2"/>
  <text x="16" y="20.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="700" fill="${fg}">${isWand ? 'W' : 'T'}${upg.id}</text>
</svg>`,
    );
  }

  // Wands 0..9
  const wandColors = ['#1d4ed8', '#dc2626', '#15803d', '#9333ea', '#d97706'];
  const wands: string[] = [];
  for (let i = 0; i < 10; i++) {
    const col = wandColors[i % wandColors.length];
    wands.push(
      writeSvg(
        cleanDir,
        `wand-${i}.svg`,
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
  <line x1="9" y1="23" x2="21" y2="11" stroke="${col}" stroke-width="3.2" stroke-linecap="round"/>
  <circle cx="22" cy="10" r="3" fill="${col}"/>
</svg>`,
      ),
    );
  }

  // UI Icons
  const ui: Record<string, string> = {
    exitDoor: writeSvg(
      cleanDir,
      'ui-exitDoor.svg',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#ecfdf5" stroke="#34d399" stroke-width="2"/>
  <path d="M10 24 V13 A6 6 0 0 1 22 13 V24 Z" fill="#059669"/>
  <circle cx="19" cy="17" r="1.4" fill="#ffffff"/>
</svg>`,
    ),
    secretDoor: writeSvg(
      cleanDir,
      'ui-secretDoor.svg',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#f5f3ff" stroke="#a78bfa" stroke-width="2"/>
  <path d="M10 24 V13 A6 6 0 0 1 22 13 V24 Z" fill="#6d28d9"/>
  <polygon points="16,12 17.5,15.5 21,16 18.2,18.2 19,21.5 16,19.8 13,21.5 13.8,18.2 11,16 14.5,15.5" fill="#fde047"/>
</svg>`,
    ),
    lock: writeSvg(
      cleanDir,
      'ui-lock.svg',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#f3e8ff" stroke="#c084fc" stroke-width="2"/>
  <path d="M12 14 V11 A4 4 0 0 1 20 11 V14" fill="none" stroke="#7e22ce" stroke-width="2.5"/>
  <rect x="9" y="14" width="14" height="10" rx="2" fill="#7e22ce"/>
</svg>`,
    ),
    heart: writeSvg(
      cleanDir,
      'ui-heart.svg',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#fef2f2" stroke="#fca5a5" stroke-width="2"/>
  <path d="M16 24 L9 17 A4.5 4.5 0 0 1 16 11.5 A4.5 4.5 0 0 1 23 17 Z" fill="#dc2626"/>
</svg>`,
    ),
    emblem: writeSvg(
      cleanDir,
      'ui-emblem.svg',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="2" y="2" width="28" height="28" rx="6" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/>
  <circle cx="16" cy="16" r="5" fill="#1d4ed8"/>
</svg>`,
    ),
  };
  // Map secondary UI keys cleanly to generated icons
  ui.wizardHeart = ui.heart;
  ui.key = items['0'];
  ui.gem = items['1'];
  ui.gemSlot = items['1'];
  ui.charge = ui.emblem;
  ui.emptyPip = ui.emblem;
  ui.help = ui.emblem;
  ui.trophy = items['4'];
  ui.sleep = ui.emblem;
  ui.toxic = ui.emblem;
  ui.burst = ui.emblem;
  ui.fire = ui.emblem;
  ui.soundOn = ui.emblem;
  ui.soundOff = ui.emblem;

  // 6 Zone Floor & Wall Geometric Tiles (for ZoneAtlas)
  const zoneKeys: readonly (1 | 2 | 3 | 4 | 5 | 'secret')[] = [1, 2, 3, 4, 5, 'secret'];
  const zones = spriteMap.zones.map((z, idx) => {
    const floor = writeSvg(
      cleanDir,
      `zone-${idx}-floor.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36">
  <rect width="36" height="36" fill="${z.floorColor}"/>
  <rect x="2" y="2" width="32" height="32" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
  <rect x="14" y="14" width="8" height="8" rx="1" fill="rgba(255,255,255,0.14)"/>
</svg>`,
    );
    const wall = writeSvg(
      cleanDir,
      `zone-${idx}-wall.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36">
  <rect width="36" height="36" fill="${z.floorColor}"/>
  <rect x="3" y="3" width="30" height="30" rx="3" fill="rgba(15,23,42,0.45)" stroke="${z.border}" stroke-width="2"/>
  <path d="M5 18 H31 M18 5 V18 M12 18 V31 M24 18 V31" stroke="rgba(255,255,255,0.25)" stroke-width="1.5"/>
</svg>`,
    );
    return {
      key: zoneKeys[idx] ?? 1,
      index: idx,
      shortLabel: idx < 5 ? String(idx + 1) : '★',
      nameEn: z.nameEn,
      namePt: z.namePt,
      floor,
      wall,
      floorColor: z.floorColor,
      accent: z.accent,
      border: z.border,
    };
  });

  return {
    manifest: {
      mode: 'clean',
      hasAudio: false,
      title,
      wizard,
      scarecrow,
      animals,
      items,
      effects: effectsMap,
      artifacts,
      artifactIcons,
      artifactUpgrades,
      animalUpgrades,
      wands,
      ui,
      sounds: { animals: {}, animalsDie: {}, artifacts: {} },
      zones,
    },
    siteLogoSvg: wizardSvg,
  };
}
