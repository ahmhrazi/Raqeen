import React from 'react';

export type MascotPose =
  | 'primary'
  | 'welcome'
  | 'thinking'
  | 'celebrating'
  | 'learning'
  | 'empty_state'
  | 'silhouette'
  | 'graduate'
  | 'laptop'
  | 'avatar';

export type MascotSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;

export interface RaqenMascotProps {
  pose?: MascotPose;
  size?: MascotSize;
  className?: string;
  ariaLabel?: string;
}

const POSE_IMAGES: Record<MascotPose, string> = {
  primary: '/assets/mascot/mascot_hero.png',
  welcome: '/assets/mascot/mascot_hero.png',
  thinking: '/assets/mascot/mascot_idea.png',
  celebrating: '/assets/mascot/mascot_trophy.png',
  learning: '/assets/mascot/mascot_reading.png',
  empty_state: '/assets/mascot/mascot_reading.png',
  graduate: '/assets/mascot/mascot_graduate.png',
  laptop: '/assets/mascot/mascot_laptop.png',
  avatar: '/assets/mascot/mascot_avatar.png',
  silhouette: '/assets/mascot/mascot_avatar.png',
};

/**
 * Official RAQEN Mascot ("راقين")
 * Character extracted directly from the official brand design system sheet.
 * A celestial creature of playful intelligence — wise, curious, friendly, and empowering.
 */
export const RaqenMascot: React.FC<RaqenMascotProps> = ({
  pose = 'primary',
  size = 'md',
  className = '',
  ariaLabel = 'تميمة راقين',
}) => {
  const pixelSize =
    typeof size === 'number'
      ? size
      : {
          xs: 40,
          sm: 64,
          md: 100,
          lg: 140,
          xl: 180,
        }[size] || 100;

  const imageSrc = POSE_IMAGES[pose] || '/assets/mascot/mascot_hero.png';

  if (pose === 'silhouette') {
    return (
      <svg
        width={pixelSize}
        height={pixelSize}
        viewBox="0 0 48 48"
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
        aria-label={ariaLabel}
        className={className}
      >
        <path d="M24 6C16 6 10 12 10 20C10 24 12 28 15 31C15 35 17 40 24 40C31 40 33 35 33 31C36 28 38 24 38 20C38 12 32 6 24 6ZM18 19C16.9 19 16 18.1 16 17C16 15.9 16.9 15 18 15C19.1 15 20 15.9 20 17C20 18.1 19.1 19 18 19ZM30 19C28.9 19 28 18.1 28 17C28 15.9 28.9 15 30 15C31.1 15 32 15.9 32 17C32 18.1 31.1 19 30 19Z" />
      </svg>
    );
  }

  return (
    <div
      style={{ width: pixelSize, height: pixelSize }}
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
    >
      <img
        src={imageSrc}
        alt={ariaLabel}
        width={pixelSize}
        height={pixelSize}
        className="w-full h-full object-contain rounded-2xl drop-shadow-xs transition-transform duration-300 hover:scale-105"
        loading="lazy"
        onError={(e) => {
          // Fallback to hero mascot if specific pose fails
          const target = e.currentTarget;
          if (target.src !== '/assets/mascot/mascot_hero.png') {
            target.src = '/assets/mascot/mascot_hero.png';
          }
        }}
      />
    </div>
  );
};
