import { Volume2 } from 'lucide-react';
import spriteMap from '../data/sprite_map.json';
import { useSound } from '../hooks/useTheme';

const effectSprites: Record<string, string> = spriteMap.effects;
const artifactSprites: Record<string, string> = spriteMap.artifacts;
const artifactIconSprites: Record<string, string> = spriteMap.artifactIcons;
const animalSprites: Record<string, string> = spriteMap.animals;
const animalUpgradeSprites: Record<string, string> = spriteMap.animalUpgrades;
const itemSprites: Record<string, string> = spriteMap.items;
const uiSprites: Record<string, string> = spriteMap.ui;
const animalSounds: Record<string, string> = spriteMap.sounds.animals;
const animalDieSounds: Record<string, string> = spriteMap.sounds.animalsDie;
const artifactSounds: Record<string, string> = spriteMap.sounds.artifacts;

export const OFFICIAL_ASSETS = {
  title: spriteMap.title,
  title2: spriteMap.title2,
  wizard: spriteMap.wizard,
  scarecrow: spriteMap.scarecrow,
  wands: spriteMap.wands,
  sounds: spriteMap.sounds,
} as const;

export function getEffectSprite(id: number): string {
  return effectSprites[String(id)] ?? uiSprites.emblem;
}

export function getArtifactSprite(id: number): string {
  return artifactSprites[String(id)] ?? uiSprites.emblem;
}

export function getArtifactIcon(id: number): string {
  return artifactIconSprites[String(id)] ?? uiSprites.emblem;
}

export function getCreatureSprite(spriteKey: string): string {
  if (spriteKey === 'wizard') return spriteMap.wizard;
  if (spriteKey === 'scarecrow') return spriteMap.scarecrow;
  return animalSprites[spriteKey] ?? uiSprites.emblem;
}

export function getAnimalUpgradeSprite(id: number): string {
  return animalUpgradeSprites[String(id)] ?? uiSprites.emblem;
}

export function getItemSprite(id: number): string {
  return itemSprites[String(id)] ?? uiSprites.emblem;
}

export function getUiSprite(key: keyof typeof spriteMap.ui): string {
  return spriteMap.ui[key];
}

export function getAnimalSound(id: number): string | undefined {
  return animalSounds[String(id)];
}

export function getAnimalDieSound(id: number): string | undefined {
  return animalDieSounds[String(id)];
}

export function getArtifactSound(id: number): string | undefined {
  return artifactSounds[String(id)];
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
  size = 28,
  framed = false,
  className = '',
}: SpriteProps) {
  if (!src) return null;
  const img = (
    <img
      src={src}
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
    return <span className="sprite-frame sprite-frame-lg">{img}</span>;
  }
  if (framed === 'sm') {
    return <span className="sprite-frame">{img}</span>;
  }
  return img;
}

interface SoundButtonProps {
  readonly soundUrl: string;
  readonly label?: string;
}

export function SoundButton({ soundUrl, label = 'Audition SFX' }: SoundButtonProps) {
  const { playSfx } = useSound();

  return (
    <button
      type="button"
      className="sound-btn"
      onClick={() => playSfx(soundUrl, true)}
      aria-label={label}
      title={label}
    >
      <Volume2 size={13} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
