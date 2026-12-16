import React from 'react';

interface Google1LogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<Google1LogoProps['size']>, string> = {
  xs: 'h-7 w-7',
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-12 w-12',
};

/**
 * Official Google 1 crystal orb app emblem.
 * Uses rounded-full overflow clipping + slight zoom so the circular white 3D sphere
 * integrates seamlessly with zero dark outer corner pixels.
 */
export const Google1Logo: React.FC<Google1LogoProps> = ({ size = 'sm', className = '' }) => {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/90 bg-white shadow-[0_6px_16px_rgba(37,99,235,0.22),inset_0_1px_1px_rgba(255,255,255,0.95)] ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src="/assets/aistudio/image_0a3bee6d.png"
        alt="Control+ logo"
        className="h-full w-full scale-[1.08] object-cover select-none"
        draggable={false}
      />
    </span>
  );
};
