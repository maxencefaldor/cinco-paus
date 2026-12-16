import { Volume2 } from 'lucide-react';
import { playSfx } from '../lib/sound';

interface SoundButtonProps {
  readonly soundUrl?: string;
  readonly label?: string;
}

export function SoundButton({ soundUrl, label = 'Play sound' }: SoundButtonProps) {
  if (!soundUrl) return null;

  return (
    <button
      type="button"
      className="cp-sound-btn"
      onClick={() => playSfx(soundUrl)}
      aria-label={label}
      title={label}
    >
      <Volume2 size={14} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
