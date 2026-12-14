import rawCincoData from '../data/cinco_data.json';
import rawSpriteMap from '../data/sprite_map.json';
import type {
  AnimalEntry,
  ArtifactEntry,
  CincoData,
  EffectEntry,
  SpriteMap,
  ZoneSpriteInfo,
  ZoneThemeId,
} from '../types/wiki';

export const cincoData: CincoData = rawCincoData as unknown as CincoData;
export const spriteMap: SpriteMap = rawSpriteMap as unknown as SpriteMap;

export function getEffectById(id: number): EffectEntry | undefined {
  return cincoData.effects.find((eff) => eff.id === id);
}

export function getAnimalById(id: number): AnimalEntry | undefined {
  return cincoData.animals.find((a) => a.id === id);
}

export function getArtifactById(id: number): ArtifactEntry | undefined {
  return cincoData.artifacts.find((art) => art.id === id);
}

export function getEffectSprite(id: number): string | undefined {
  return spriteMap.effects?.[String(id)];
}

export function getArtifactSprite(id: number): string | undefined {
  return spriteMap.artifacts?.[String(id)];
}

export function getArtifactIcon(id: number): string | undefined {
  return spriteMap.artifactIcons?.[String(id)] ?? spriteMap.artifacts?.[String(id)];
}

export function getAnimalUpgradeSprite(id: number): string | undefined {
  return spriteMap.animalUpgrades?.[String(id)];
}

export function getAnimalSprite(idOrKey: number | string): string | undefined {
  const map = spriteMap.animals ?? {};
  if (typeof idOrKey === 'string') {
    return map[idOrKey] ?? map[idOrKey.toLowerCase()];
  }
  return map[String(idOrKey)];
}

export function getItemSprite(idOrKey: number | string): string | undefined {
  const map = spriteMap.items ?? {};
  if (typeof idOrKey === 'string') {
    return map[idOrKey] ?? map[idOrKey.toLowerCase()];
  }
  return map[String(idOrKey)];
}

export function getZoneSpriteInfo(zone: ZoneThemeId): ZoneSpriteInfo | undefined {
  const zones = spriteMap.zones;
  if (!Array.isArray(zones)) return undefined;
  const idx = zone === 'secret' ? 5 : Number(zone) - 1;
  return zones[idx];
}

export function getZoneFloorTile(zone: ZoneThemeId): string | undefined {
  return getZoneSpriteInfo(zone)?.floor;
}

export function getSoundUrl(key: string): string | undefined {
  const sounds = spriteMap.sounds;
  if (!sounds) return undefined;

  // Support nested lookups like "animal:0", "animalDie:3", "artifact:6", "zone:2"
  if (key.startsWith('animal:')) {
    return sounds.animals?.[key.slice(7)];
  }
  if (key.startsWith('animalDie:')) {
    return sounds.animalsDie?.[key.slice(10)];
  }
  if (key.startsWith('artifact:')) {
    return sounds.artifacts?.[key.slice(9)];
  }
  if (key.startsWith('zone:')) {
    const idx = Number(key.slice(5));
    return sounds.zones?.[idx];
  }

  const direct = sounds[key];
  if (typeof direct === 'string') return direct;
  return undefined;
}
