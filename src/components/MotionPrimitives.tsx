import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';

export const SPRING_GENTLE = { type: 'spring' as const, stiffness: 200, damping: 20 };
export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 280, damping: 22 };

// ----------------------------------------------------------------------------
// 1. Desktop Cursor Teal Glow (subtle radial halo following pointer)
// ----------------------------------------------------------------------------
export function CursorGlow() {
  const prefersReducedMotion = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const smoothX = useSpring(mouseX, { stiffness: 160, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 160, damping: 24 });

  useEffect(() => {
    if (prefersReducedMotion || typeof window === 'undefined') return;
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches;
    if (!isFinePointer) return;

    setEnabled(true);
    const onMove = (e: PointerEvent) => {
      mouseX.set(e.clientX - 180);
      mouseY.set(e.clientY - 180);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [mouseX, mouseY, prefersReducedMotion]);

  if (!enabled) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-0 left-0 w-[360px] h-[360px] rounded-full pointer-events-none z-0 opacity-35 dark:opacity-25"
      style={{
        x: smoothX,
        y: smoothY,
        background:
          'radial-gradient(circle, rgba(15, 82, 87, 0.16) 0%, rgba(255, 122, 61, 0.05) 45%, transparent 72%)',
      }}
    />
  );
}

// ----------------------------------------------------------------------------
// 2. Ambient Film Grain + Slowly Drifting Organic Blobs
// ----------------------------------------------------------------------------
export function OrganicBackdrop() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      <motion.div
        animate={
          prefersReducedMotion
            ? undefined
            : { x: [0, 26, -12, 0], y: [0, -18, 14, 0], scale: [1, 1.05, 0.98, 1] }
        }
        transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-28 -left-24 w-[420px] h-[420px] rounded-[46%_54%_62%_38%/42%_48%_52%_58%] bg-teal-soft/70 blur-3xl opacity-70"
      />
      <motion.div
        animate={
          prefersReducedMotion
            ? undefined
            : { x: [0, -24, 18, 0], y: [0, 22, -16, 0], scale: [1, 0.96, 1.04, 1] }
        }
        transition={{ duration: 28, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-1/3 -right-28 w-[380px] h-[380px] rounded-[58%_42%_38%_62%/52%_60%_40%_48%] bg-accent-soft/75 blur-3xl opacity-75"
      />
      <div className="absolute inset-0 film-grain" />
    </div>
  );
}

// ----------------------------------------------------------------------------
// 3. Hand-Drawn Wavy Divider
// ----------------------------------------------------------------------------
export function WavyDivider({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`w-full overflow-hidden py-2 ${className}`}>
      <svg
        viewBox="0 0 600 18"
        fill="none"
        preserveAspectRatio="none"
        className="w-full h-3.5 text-teal-ink/20"
      >
        <path
          d="M2 9C32 3 62 15 92 9C122 3 152 15 182 9C212 3 242 15 272 9C302 3 332 15 362 9C392 3 422 15 452 9C482 3 512 15 542 9C562 5 582 11 598 9"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

// ----------------------------------------------------------------------------
// 4. Magnetic Button (Lift on hover, press-scale on tap, primary shine sweep)
// ----------------------------------------------------------------------------
interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'secondary' | 'ghost';
  children: ReactNode;
}

export function MagneticButton({
  variant = 'primary',
  children,
  className = '',
  disabled,
  ...rest
}: MagneticButtonProps) {
  const prefersReducedMotion = useReducedMotion();
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 240, damping: 18 });
  const springY = useSpring(y, { stiffness: 240, damping: 18 });

  function handleMouseMove(e: MouseEvent<HTMLButtonElement>) {
    if (prefersReducedMotion || disabled || !ref.current) return;
    if (!window.matchMedia?.('(pointer: fine)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const offsetX = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
    const offsetY = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
    x.set(Math.max(-8, Math.min(8, offsetX)));
    y.set(Math.max(-6, Math.min(6, offsetY)));
  }

  function handleMouseLeave() {
    x.set(0);
    y.set(0);
  }

  const variantClasses =
    variant === 'primary'
      ? 'bg-teal text-white shadow-warm-sm hover:bg-teal-dark'
      : variant === 'accent'
        ? 'bg-accent text-white shadow-warm-sm hover:brightness-105'
        : variant === 'secondary'
          ? 'bg-surface text-ink shadow-warm-sm hover:bg-surface-muted'
          : 'bg-transparent text-ink-muted hover:text-ink hover:bg-surface-muted/70';

  return (
    <motion.button
      ref={ref}
      style={prefersReducedMotion ? undefined : { x: springX, y: springY }}
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={SPRING_SNAPPY}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      disabled={disabled}
      className={`group relative overflow-hidden min-h-[44px] px-5 py-2.5 rounded-full font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-55 disabled:pointer-events-none ${variantClasses} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {(variant === 'primary' || variant === 'accent') && !disabled && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </motion.button>
  );
}

// ----------------------------------------------------------------------------
// 5. 3D Tilt Card (Desktop subtle perspective tilt, mobile flat)
// ----------------------------------------------------------------------------
interface TiltCardProps {
  children: ReactNode;
  className?: string;
}

export function TiltCard({ children, className = '' }: TiltCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });

  function handleMove(e: MouseEvent<HTMLDivElement>) {
    if (prefersReducedMotion) return;
    if (!window.matchMedia?.('(pointer: fine)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-py * 4.5).toFixed(2)),
      rotateY: Number((px * 4.5).toFixed(2)),
    });
  }

  return (
    <motion.div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rotateX: 0, rotateY: 0 })}
      animate={prefersReducedMotion ? undefined : tilt}
      transition={{ type: 'spring', stiffness: 220, damping: 22 }}
      style={{ transformPerspective: 900 }}
      className={`bg-surface rounded-[28px] shadow-warm-md ${className}`}
    >
      {children}
    </motion.div>
  );
}

// ----------------------------------------------------------------------------
// 6. Staggered Fade-Up Entrance Primitives
// ----------------------------------------------------------------------------
export function FadeUp({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING_GENTLE, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ----------------------------------------------------------------------------
// 6b. Scroll-Triggered Section & Staggered Element Reveal Primitives
// ----------------------------------------------------------------------------
const SCROLL_VIEWPORT = {
  once: true,
  amount: 'some' as const,
  margin: '0px 0px -56px 0px',
};

const SCROLL_EASE = [0.16, 1, 0.3, 1] as const;

export function ScrollReveal({
  children,
  delay = 0,
  y = 28,
  duration = 0.62,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  duration?: number;
  className?: string;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={SCROLL_VIEWPORT}
      transition={{ duration, delay: prefersReducedMotion ? 0 : delay, ease: SCROLL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ScrollStaggerGroup({
  children,
  stagger = 0.085,
  delayChildren = 0.04,
  className = '',
}: {
  children: ReactNode;
  stagger?: number;
  delayChildren?: number;
  className?: string;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      initial={prefersReducedMotion ? 'visible' : 'hidden'}
      whileInView="visible"
      viewport={SCROLL_VIEWPORT}
      variants={{
        hidden: {},
        visible: {
          transition: prefersReducedMotion
            ? undefined
            : {
                staggerChildren: stagger,
                delayChildren,
              },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ScrollStaggerItem({
  children,
  y = 24,
  className = '',
}: {
  children: ReactNode;
  y?: number;
  className?: string;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      variants={{
        hidden: prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.56,
            ease: SCROLL_EASE,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ----------------------------------------------------------------------------
// 7. Floating-Label Input (Teal focus glow + shake on error)
// ----------------------------------------------------------------------------
interface FloatingInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hasError?: boolean;
  rightSlot?: ReactNode;
}

export function FloatingInput({
  label,
  hasError = false,
  rightSlot,
  id,
  className = '',
  value,
  ...rest
}: FloatingInputProps) {
  return (
    <div className={`relative ${hasError ? 'animate-shake' : ''}`}>
      <input
        id={id}
        value={value}
        placeholder=" "
        className={`peer w-full min-h-[54px] pt-5 pb-2 px-4 ${
          rightSlot ? 'pr-12' : ''
        } rounded-2xl bg-surface-muted/65 border text-[15px] text-ink placeholder-transparent transition-all focus:outline-none focus:bg-surface focus:ring-4 ${
          hasError
            ? 'border-accent focus:border-accent focus:ring-accent/15'
            : 'border-border-warm focus:border-teal focus:ring-teal/15'
        } ${className}`}
        {...rest}
      />
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-4 top-2 text-[11px] font-medium text-ink-muted transition-all peer-placeholder-shown:top-4 peer-placeholder-shown:text-sm peer-focus:top-2 peer-focus:text-[11px] peer-focus:text-teal-ink"
      >
        {label}
      </label>
      {rightSlot && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2">{rightSlot}</div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// 8. Shimmer Skeleton Loader (Never Spinners)
// ----------------------------------------------------------------------------
export function SkeletonCard({ className = 'h-48' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-[28px] bg-surface shadow-warm-sm p-5 space-y-3 ${className}`}
    >
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-full skeleton-shimmer shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-2/3 rounded-full skeleton-shimmer" />
          <div className="h-3 w-1/2 rounded-full skeleton-shimmer" />
        </div>
      </div>
      <div className="h-3 w-full rounded-full skeleton-shimmer" />
      <div className="h-3 w-4/5 rounded-full skeleton-shimmer" />
    </div>
  );
}
