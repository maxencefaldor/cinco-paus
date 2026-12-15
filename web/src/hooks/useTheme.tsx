import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import spriteMap from '../data/sprite_map.json';

export type ZoneKey = 1 | 2 | 3 | 4 | 5 | 'secret';

export interface ZoneMeta {
  readonly key: ZoneKey;
  readonly index: number;
  readonly shortLabel: string;
  readonly nameEn: string;
  readonly namePt: string;
  readonly floor: string;
  readonly wall: string;
  readonly wallCorner: string;
  readonly wallThick: string;
  readonly floorColor: string;
  readonly accent: string;
  readonly surface: string;
  readonly border: string;
  readonly soundUrl: string;
}

const ZONE_KEYS: readonly ZoneKey[] = [1, 2, 3, 4, 5, 'secret'];

export const ZONE_METAS: readonly ZoneMeta[] = spriteMap.zones.map((z, idx) => ({
  key: ZONE_KEYS[idx] ?? 1,
  index: idx,
  shortLabel: idx < 5 ? String(idx + 1) : '★',
  nameEn: z.nameEn,
  namePt: z.namePt,
  floor: z.floor,
  wall: z.wall,
  wallCorner: z.wallCorner,
  wallThick: z.wallThick,
  floorColor: z.floorColor,
  accent: z.accent,
  surface: z.surface,
  border: z.border,
  soundUrl: spriteMap.sounds.zones[idx] ?? spriteMap.sounds.zones[0],
}));

const STORAGE_ZONE_KEY = 'cinco-paus-wiki-zone';
const STORAGE_MUTED_KEY = 'cinco-paus-wiki-muted';

function hexToRgbTuple(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '244, 212, 172';
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

function readStoredZone(): ZoneKey {
  try {
    const raw = window.localStorage.getItem(STORAGE_ZONE_KEY);
    if (raw === 'secret') return 'secret';
    const num = Number(raw);
    if (num >= 1 && num <= 5) return num as ZoneKey;
  } catch {
    // Ignore storage access restrictions
  }
  return 1;
}

function readStoredMuted(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_MUTED_KEY);
    if (raw === 'false') return false;
  } catch {
    // Default muted
  }
  return true;
}

interface ThemeContextValue {
  readonly zone: ZoneKey;
  readonly zoneMeta: ZoneMeta;
  readonly setZone: (next: ZoneKey) => void;
}

interface SoundContextValue {
  readonly muted: boolean;
  readonly toggleMuted: () => void;
  /** Play a sound effect. Respects mute unless `explicit` is true (user clicked a dedicated Listen button). */
  readonly playSfx: (url: string, explicit?: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const SoundContext = createContext<SoundContextValue | null>(null);

export function SoundProvider({ children }: { readonly children: ReactNode }) {
  const [muted, setMuted] = useState<boolean>(readStoredMuted);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const playAudio = useCallback((url: string) => {
    try {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(url);
      audio.volume = 0.35;
      audioRef.current = audio;
      void audio.play().catch(() => {
        // Ignore browser autoplay rejections
      });
    } catch {
      // Ignore audio errors in headless environments
    }
  }, []);

  const playSfx = useCallback(
    (url: string, explicit = false) => {
      if (!explicit && muted) return;
      playAudio(url);
    },
    [muted, playAudio],
  );

  const toggleMuted = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_MUTED_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (!next) {
        playAudio(spriteMap.sounds.click);
      }
      return next;
    });
  }, [playAudio]);

  const value = useMemo<SoundContextValue>(
    () => ({ muted, toggleMuted, playSfx }),
    [muted, toggleMuted, playSfx],
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function ThemeProvider({ children }: { readonly children: ReactNode }) {
  const [zone, setZoneState] = useState<ZoneKey>(readStoredZone);
  const sound = useContext(SoundContext);

  const zoneMeta = useMemo(
    () => ZONE_METAS.find((z) => z.key === zone) ?? ZONE_METAS[0],
    [zone],
  );

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.zone = String(zone);
    // Keep Zone 3 green accent gently lifted for crisp contrast on dark obsidian while honoring official palette
    const accentHex = zone === 3 ? '#74c974' : zoneMeta.accent;
    root.style.setProperty('--accent', accentHex);
    root.style.setProperty('--accent-rgb', hexToRgbTuple(accentHex));
    root.style.setProperty('--zone-floor', zoneMeta.floorColor);
    root.style.setProperty('--zone-surface', zoneMeta.surface);
    root.style.setProperty('--zone-border', zoneMeta.border);
    root.style.setProperty('--zone-tile-url', `url('${zoneMeta.floor}')`);
    try {
      window.localStorage.setItem(STORAGE_ZONE_KEY, String(zone));
    } catch {
      // Ignore storage errors
    }
  }, [zone, zoneMeta]);

  const setZone = useCallback(
    (next: ZoneKey) => {
      setZoneState(next);
      const nextMeta = ZONE_METAS.find((z) => z.key === next);
      if (nextMeta && sound) {
        sound.playSfx(nextMeta.soundUrl, false);
      }
    },
    [sound],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({ zone, zoneMeta, setZone }),
    [zone, zoneMeta, setZone],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}

export function useSound(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (!ctx) {
    throw new Error('useSound must be used inside SoundProvider');
  }
  return ctx;
}
