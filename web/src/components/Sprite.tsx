import { GENERATED_ASSETS, type GeneratedZoneMeta } from '../generated/assets';
import { withBase } from '../lib/base';

export type ZoneKey = GeneratedZoneMeta['key'];
export type ZoneMeta = GeneratedZoneMeta;

export const ASSET_MODE = GENERATED_ASSETS.mode;
export const HAS_AUDIO = GENERATED_ASSETS.hasAudio;
export const ZONE_METAS: readonly ZoneMeta[] = GENERATED_ASSETS.zones;

export const OFFICIAL_ASSETS = {
  title: GENERATED_ASSETS.title,
  wizard: GENERATED_ASSETS.wizard,
  scarecrow: GENERATED_ASSETS.scarecrow,
  wands: GENERATED_ASSETS.wands,
} as const;

export function getEffectSprite(id: number): string {
  return GENERATED_ASSETS.effects[String(id)] ?? GENERATED_ASSETS.ui.emblem ?? '';
}

export function getArtifactSprite(id: number): string {
  return GENERATED_ASSETS.artifacts[String(id)] ?? GENERATED_ASSETS.ui.emblem ?? '';
}

export function getArtifactIcon(id: number): string {
  return GENERATED_ASSETS.artifactIcons[String(id)] ?? GENERATED_ASSETS.ui.emblem ?? '';
}

export function getArtifactUpgradeSprite(id: number): string {
  return GENERATED_ASSETS.artifactUpgrades[String(id)] ?? GENERATED_ASSETS.ui.emblem ?? '';
}

export function getCreatureSprite(spriteKey: string): string {
  if (spriteKey === 'wizard') return GENERATED_ASSETS.wizard;
  if (spriteKey === 'scarecrow') return GENERATED_ASSETS.scarecrow;
  return GENERATED_ASSETS.animals[spriteKey] ?? GENERATED_ASSETS.ui.emblem ?? '';
}

export function getAnimalUpgradeSprite(id: number): string {
  return GENERATED_ASSETS.animalUpgrades[String(id)] ?? GENERATED_ASSETS.ui.emblem ?? '';
}

export function getItemSprite(id: number): string {
  return GENERATED_ASSETS.items[String(id)] ?? GENERATED_ASSETS.ui.emblem ?? '';
}

export function getUiSprite(key: string): string {
  if (key.startsWith('wand')) {
    const idx = Number(key.slice(4));
    if (Number.isInteger(idx) && GENERATED_ASSETS.wands[idx]) {
      return GENERATED_ASSETS.wands[idx];
    }
  }
  return GENERATED_ASSETS.ui[key] ?? GENERATED_ASSETS.ui.emblem ?? '';
}

export function getAnimalSound(id: number): string | undefined {
  return GENERATED_ASSETS.sounds.animals[String(id)];
}

export function getAnimalDieSound(id: number): string | undefined {
  return GENERATED_ASSETS.sounds.animalsDie[String(id)];
}

export function getArtifactSound(id: number): string | undefined {
  return GENERATED_ASSETS.sounds.artifacts[String(id)];
}

export function resolveSpriteToken(tokenBody: string): { src: string; alt: string } | null {
  const body = tokenBody.trim();
  if (body === 'wizard') return { src: GENERATED_ASSETS.wizard, alt: 'Wizard' };
  if (body === 'scarecrow') return { src: GENERATED_ASSETS.scarecrow, alt: 'Scarecrow' };

  const sep = body.indexOf(':');
  if (sep === -1) return null;
  const kind = body.slice(0, sep);
  const arg = body.slice(sep + 1);

  if (kind === 'creature') {
    const names = ['Shrimp', 'Ghost', 'Lizard', 'Frog', 'Rooster'];
    const idx = Number(arg);
    return { src: getCreatureSprite(arg), alt: names[idx] ?? 'Animal' };
  }
  if (kind === 'item') {
    const names = ['Key', 'Gem', 'Potion', 'Book', 'Chest'];
    const idx = Number(arg);
    return { src: getItemSprite(idx), alt: names[idx] ?? 'Item' };
  }
  if (kind === 'effect') {
    const idx = Number(arg);
    return { src: getEffectSprite(idx), alt: `Effect #${idx}` };
  }
  if (kind === 'artifact') {
    const idx = Number(arg);
    return { src: getArtifactSprite(idx), alt: `Artifact #${idx}` };
  }
  if (kind === 'artifactIcon') {
    const idx = Number(arg);
    return { src: getArtifactIcon(idx), alt: `Artifact #${idx}` };
  }
  if (kind === 'artifactUpgrade') {
    const idx = Number(arg);
    return { src: getArtifactUpgradeSprite(idx), alt: `Artifact Upgrade #${idx}` };
  }
  if (kind === 'upgrade') {
    const idx = Number(arg);
    return { src: getAnimalUpgradeSprite(idx), alt: `Upgrade #${idx}` };
  }
  if (kind === 'ui') {
    return { src: getUiSprite(arg), alt: arg };
  }
  return null;
}

interface SpriteProps {
  readonly src: string;
  readonly alt: string;
  readonly size?: number;
  readonly framed?: 'sm' | 'lg' | false;
  readonly className?: string;
}

export function Sprite({
  src,
  alt,
  size = 24,
  framed = false,
  className = '',
}: SpriteProps) {
  if (!src) return null;
  const img = (
    <img
      src={withBase(src)}
      alt={alt}
      width={size}
      height={size}
      className={`pixel-art ${className}`.trim()}
      style={{ width: size, height: size, objectFit: 'contain' }}
      loading="lazy"
      decoding="async"
    />
  );

  if (framed === 'lg') {
    return <span className="sprite-well sprite-well-lg">{img}</span>;
  }
  if (framed === 'sm') {
    return <span className="sprite-well">{img}</span>;
  }
  return img;
}
