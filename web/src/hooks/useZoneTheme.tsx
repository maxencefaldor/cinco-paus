import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ZoneThemeId } from '../types/wiki';
import { getZoneSpriteInfo } from './useWikiData';

interface ZoneThemeContextValue {
  zone: ZoneThemeId;
  setZone: (zone: ZoneThemeId) => void;
}

const ZoneThemeContext = createContext<ZoneThemeContextValue | null>(null);

export const ZONE_THEME_OPTIONS: { id: ZoneThemeId; short: string; label: string }[] = [
  { id: '1', short: 'Z1', label: 'Zona 1' },
  { id: '2', short: 'Z2', label: 'Zona 2' },
  { id: '3', short: 'Z3', label: 'Zona 3' },
  { id: '4', short: 'Z4', label: 'Zona 4' },
  { id: '5', short: 'Z5', label: 'Zona 5' },
  { id: 'secret', short: 'Sec', label: 'Secret Room' },
];

function hexToRgbTuple(hex: string): string | null {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return `${r}, ${g}, ${b}`;
}

export function ZoneThemeProvider({ children }: { children: ReactNode }) {
  const [zone, setZone] = useState<ZoneThemeId>(() => {
    try {
      const saved = window.localStorage.getItem('cinco-paus-zone');
      if (saved && ['1', '2', '3', '4', '5', 'secret'].includes(saved)) {
        return saved as ZoneThemeId;
      }
    } catch {
      // Ignore storage failures
    }
    return '1';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-zone', zone);
    const info = getZoneSpriteInfo(zone);
    root.style.setProperty('--zone-tile-url', info?.floor ? `url("${info.floor}")` : 'none');

    if (info?.accent) {
      const rgb = hexToRgbTuple(info.accent);
      root.style.setProperty('--accent', info.accent);
      if (rgb) {
        root.style.setProperty('--accent-rgb', rgb);
        root.style.setProperty('--accent-soft', `rgba(${rgb}, 0.14)`);
        root.style.setProperty('--accent-border', `rgba(${rgb}, 0.38)`);
        root.style.setProperty(
          '--zone-glow',
          `radial-gradient(700px circle at 16% 0%, rgba(${rgb}, 0.13), transparent 65%)`,
        );
      }
    }

    try {
      window.localStorage.setItem('cinco-paus-zone', zone);
    } catch {
      // Ignore storage failures
    }
  }, [zone]);

  return (
    <ZoneThemeContext.Provider value={{ zone, setZone }}>
      {children}
    </ZoneThemeContext.Provider>
  );
}

export function useZoneTheme(): ZoneThemeContextValue {
  const ctx = useContext(ZoneThemeContext);
  if (!ctx) {
    throw new Error('useZoneTheme must be used inside ZoneThemeProvider');
  }
  return ctx;
}
