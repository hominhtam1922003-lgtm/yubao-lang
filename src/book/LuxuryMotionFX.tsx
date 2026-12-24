import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  pull?: number;
  shimmer?: boolean;
}

/**
 * Refined Tactile Editorial Button:
 * Rock-solid under the cursor, GPU-lightweight hover lighting and subtle 1px physical press depth.
 */
export function MagneticButton({
  children,
  className = '',
  disabled,
  ...rest
}: MagneticButtonProps) {
  return (
    <button
      className={`fx-tactile-btn ${className}`}
      disabled={disabled}
      {...rest}
    >
      <span className="fx-tactile-inner">{children}</span>
    </button>
  );
}

interface SpotlightSurfaceProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: 'gold' | 'paper';
}

/**
 * Clean Editorial Surface Container.
 */
export function SpotlightSurface({
  children,
  className = '',
  variant = 'gold',
  ...rest
}: SpotlightSurfaceProps) {
  return (
    <div className={`fx-surface is-${variant} ${className}`} {...rest}>
      {children}
    </div>
  );
}

interface AmbientDustCanvasProps {
  mode: 'evening' | 'morning';
}

/**
 * Zero-cost static ambiance placeholder:
 * Removed the continuous 60 FPS full-viewport <canvas> repaint loop that caused
 * Safari/iPadOS & GPU compositor stalls over 3D book layers.
 */
export function AmbientDustCanvas(_props: AmbientDustCanvasProps) {
  return null;
}
