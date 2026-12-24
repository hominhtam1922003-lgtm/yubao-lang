import { useEffect, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  pull?: number;
  shimmer?: boolean;
}

/**
 * Refined Tactile Editorial Button (Apple / Linear / Stripe craft):
 * Rock-solid under the cursor (zero gimmicky cursor-chasing offset),
 * immediate crisp hover lighting and subtle 1px physical press depth.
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
 * Clean Editorial Surface Container (zero flashing mouse-tracking spotlight blobs).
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
 * Ultra-subtle atmospheric sunlit/lamp-lit golden dust motes canvas.
 * Pauses automatically on hidden tab and disables under prefers-reduced-motion.
 */
export function AmbientDustCanvas({ mode }: AmbientDustCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const moteCount = width < 640 ? 10 : 18;
    const motes = Array.from({ length: moteCount }, (_, i) => ({
      x: ((i * 97.3) % 100) * 0.01 * width,
      y: ((i * 53.7) % 100) * 0.01 * height,
      r: 0.8 + (i % 3) * 0.45,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.06 + (i % 5) * 0.02)),
      vy: -(0.08 + (i % 4) * 0.03),
      phase: i * 0.72,
    }));

    const colorRgb = mode === 'morning' ? '186, 140, 72' : '240, 206, 134';

    let last = performance.now();
    const tick = (now: number) => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(36, now - last) / 16.67;
      last = now;

      ctx.clearRect(0, 0, width, height);
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.phase += 0.014 * dt;

        if (m.y < -12) m.y = height + 12;
        if (m.x < -12) m.x = width + 12;
        if (m.x > width + 12) m.x = -12;

        const alpha = (mode === 'morning' ? 0.11 : 0.17) * (0.45 + 0.55 * Math.sin(m.phase));
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${colorRgb}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [mode]);

  return <canvas ref={canvasRef} className="fx-dust-canvas" aria-hidden="true" />;
}
