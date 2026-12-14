import { useEffect, useState } from 'react';

interface SpriteProps {
  src?: string;
  alt: string;
  size?: number;
  fallbackText?: string;
  className?: string;
  title?: string;
}

export function Sprite({
  src,
  alt,
  size = 32,
  fallbackText,
  className = '',
  title,
}: SpriteProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    const label = fallbackText ?? alt.slice(0, 2).toUpperCase();
    return (
      <span
        className={`sprite-fallback ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.34)) }}
        title={title ?? alt}
        aria-label={alt}
      >
        {label}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      title={title ?? alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`pixel-sprite ${className}`}
      style={{ width: size, height: size, objectFit: 'contain' }}
    />
  );
}
