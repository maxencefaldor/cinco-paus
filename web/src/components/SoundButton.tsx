import { Volume2 } from 'lucide-react';
import { useSound } from '../hooks/useSound';
import { getSoundUrl } from '../hooks/useWikiData';

interface SoundButtonProps {
  soundKey: string;
  label?: string;
}

export function SoundButton({ soundKey, label }: SoundButtonProps) {
  const { muted, setMuted, playSound } = useSound();
  const url = getSoundUrl(soundKey);
  if (!url) return null;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (muted) {
      setMuted(false);
    }
    playSound(url, true);
  };

  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={handleClick}
      title={
        muted
          ? `Enable sound & audition ${label ?? soundKey} SFX`
          : `Play ${label ?? soundKey} SFX`
      }
      aria-label={`Play ${label ?? soundKey} sound`}
    >
      <Volume2 size={13} />
      {label ? <span>{label}</span> : null}
    </button>
  );
}
