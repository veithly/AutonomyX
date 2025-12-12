import React from "react";

export const PixelStar: React.FC<{ className?: string; size?: number }> = ({ className, size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M12 2V6H16V10H20V14H16V18H12V22H8V18H4V14H8V10H12V2Z" />
  </svg>
);

export const PixelArrowRight: React.FC<{ className?: string; size?: number }> = ({ className, size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M4 10H14V6L20 12L14 18V14H4V10Z" />
  </svg>
);

export const PixelHeart: React.FC<{ className?: string; size?: number }> = ({ className, size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M4 4H8V8H4V4ZM16 4H20V8H16V4ZM8 8H12V12H8V8ZM12 8H16V12H12V8ZM4 8H8V12H4V8ZM16 8H20V12H16V8ZM4 12H8V16H4V12ZM16 12H20V16H16V12ZM8 16H12V20H8V16ZM12 16H16V20H12V16ZM12 20H16V24H12V20Z" />
  </svg>
);

export const PixelCheck: React.FC<{ className?: string; size?: number }> = ({ className, size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M20 6H24V10H20V6ZM16 10H20V14H16V10ZM12 14H16V18H12V14ZM8 14H12V18H8V14ZM4 10H8V14H4V10Z" />
  </svg>
);

export const PixelCross: React.FC<{ className?: string; size?: number }> = ({ className, size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M4 4H8V8H4V4ZM20 4H24V8H20V4ZM8 8H12V12H8V8ZM16 8H20V12H16V8ZM12 12H16V16H12V12ZM8 16H12V20H8V16ZM16 16H20V20H16V16ZM4 20H8V24H4V20ZM20 20H24V24H20V20Z" />
  </svg>
);

export const PixelSparkle: React.FC<{ className?: string; size?: number }> = ({ className, size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M10 0H14V4H18V8H14V12H10V8H6V4H10V0ZM20 16H24V20H20V16ZM20 0H24V4H20V0ZM0 20H4V24H0V20ZM0 16H4V20H0V16Z" />
  </svg>
);

export const PixelLoading: React.FC<{ className?: string; size?: number }> = ({ className, size = 24 }) => (
  <div className={`animate-spin ${className}`} style={{ width: size, height: size }}>
    <svg width="100%" height="100%" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 4H8V8H4V4ZM16 4H20V8H16V4ZM20 8H24V12H20V8ZM20 16H24V20H20V16ZM16 20H20V24H16V20ZM4 20H8V24H4V20ZM0 16H4V20H0V16ZM0 8H4V12H0V8Z" />
    </svg>
  </div>
);

export const Stickers = {
  Star: PixelStar,
  ArrowRight: PixelArrowRight,
  Heart: PixelHeart,
  Check: PixelCheck,
  Cross: PixelCross,
  Sparkle: PixelSparkle,
  Loading: PixelLoading,
};








