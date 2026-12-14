import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { getSoundUrl } from './useWikiData';

interface SoundContextValue {
  muted: boolean;
  toggleMute: () => void;
  setMuted: (muted: boolean) => void;
  playSound: (keyOrUrl: string, force?: boolean) => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export function SoundProvider({ children }: { children: ReactNode }) {
  // Muted by default so audio never surprises the reader
  const [muted, setMuted] = useState<boolean>(true);

  const toggleMute = useCallback(() => {
    setMuted((prev) => !prev);
  }, []);

  const playSound = useCallback(
    (keyOrUrl: string, force = false) => {
      if (muted && !force) return;
      const src =
        keyOrUrl.startsWith('/') || keyOrUrl.startsWith('http')
          ? keyOrUrl
          : getSoundUrl(keyOrUrl);
      if (!src) return;
      try {
        const audio = new Audio(src);
        audio.volume = 0.42;
        void audio.play().catch(() => {
          // Ignore browser autoplay restrictions
        });
      } catch {
        // Ignore audio decoding failures
      }
    },
    [muted],
  );

  return (
    <SoundContext.Provider value={{ muted, toggleMute, setMuted, playSound }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (!ctx) {
    throw new Error('useSound must be used inside SoundProvider');
  }
  return ctx;
}
