import { withBase } from './base';

let currentAudio: HTMLAudioElement | null = null;

/**
 * Plays a short sound effect on explicit user button click.
 * Standalone module (no React Context required for Astro islands).
 */
export function playSfx(url: string): void {
  if (!url || typeof Audio === 'undefined') return;
  try {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    }
    const audio = new Audio(withBase(url));
    audio.volume = 0.35;
    currentAudio = audio;
    void audio.play().catch(() => {
      // Ignore browser autoplay or missing-codec rejections
    });
  } catch {
    // Ignore audio errors in headless environments
  }
}
