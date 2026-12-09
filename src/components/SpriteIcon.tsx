import { useState } from 'react';

interface SpriteIconProps {
  src?: string;
  alt: string;
  fallback: string;
  className?: string;
}

/** Картинка с автоматическим откатом на emoji, если файл не загружен. */
export default function SpriteIcon({ src, alt, fallback, className = '' }: SpriteIconProps) {
  const [failed, setFailed] = useState(false);
  const base = `inline-flex items-center justify-center ${className}`;

  if (!src || failed) {
    return (
      <span className={base} role="img" aria-label={alt}>
        {fallback}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={`${base} object-contain`}
      onError={() => setFailed(true)}
    />
  );
}
