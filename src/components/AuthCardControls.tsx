import {
  useEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';

// ----------------------------------------------------------------------------
// 1. Confetti Burst (Teal, Orange, Cream only)
// ----------------------------------------------------------------------------
const CONFETTI_PIECES = [
  { x: -120, y: -70, r: -45, color: '#0F5257', w: 9, h: 5 },
  { x: -95, y: -105, r: 32, color: '#FF7A3D', w: 7, h: 7 },
  { x: -65, y: -85, r: -28, color: '#DDEFEC', w: 10, h: 5 },
  { x: -40, y: -115, r: 65, color: '#FF7A3D', w: 8, h: 5 },
  { x: -18, y: -95, r: -50, color: '#0F5257', w: 6, h: 6 },
  { x: 12, y: -118, r: 42, color: '#FFE6D6', w: 9, h: 5 },
  { x: 42, y: -92, r: -60, color: '#FF7A3D', w: 7, h: 7 },
  { x: 74, y: -108, r: 28, color: '#0F5257', w: 10, h: 5 },
  { x: 105, y: -78, r: 54, color: '#DDEFEC', w: 8, h: 5 },
  { x: 128, y: -62, r: -35, color: '#FF7A3D', w: 7, h: 5 },
  { x: -105, y: -38, r: 22, color: '#FFE6D6', w: 8, h: 4 },
  { x: -55, y: -52, r: -72, color: '#0F5257', w: 6, h: 6 },
  { x: 58, y: -48, r: 78, color: '#FBF6EE', w: 8, h: 5 },
  { x: 112, y: -35, r: -24, color: '#0F5257', w: 7, h: 5 },
  { x: -28, y: -68, r: 18, color: '#FF7A3D', w: 6, h: 6 },
  { x: 26, y: -72, r: -42, color: '#DDEFEC', w: 9, h: 5 },
];

export function WarmConfettiBurst() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  if (prefersReducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-10 -translate-x-1/2 z-30"
    >
      {CONFETTI_PIECES.map((piece, idx) => (
        <motion.span
          key={idx}
          initial={{ x: 0, y: 0, scale: 0, rotate: 0, opacity: 1 }}
          animate={{
            x: piece.x,
            y: [0, piece.y, piece.y + 42],
            scale: [0, 1.1, 0.9],
            rotate: piece.r * 2.5,
            opacity: [1, 1, 0],
          }}
          transition={{
            duration: 1.35,
            delay: 0.08 + idx * 0.015,
            ease: [0.16, 1, 0.3, 1],
          }}
          style={{
            width: piece.w,
            height: piece.h,
            backgroundColor: piece.color,
          }}
          className="absolute rounded-[2px] shadow-xs"
        />
      ))}
    </div>
  );
}

// ----------------------------------------------------------------------------
// 2. Floating-Label Email & Password Inputs
// ----------------------------------------------------------------------------
interface EditorialInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  leadingIcon: 'mail' | 'lock';
  isValid?: boolean;
  hasError?: boolean;
  shakeKey?: number;
  rightSlot?: ReactNode;
}

export function EditorialInput({
  label,
  leadingIcon,
  isValid = false,
  hasError = false,
  shakeKey = 0,
  rightSlot,
  id,
  className = '',
  ...rest
}: EditorialInputProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [shaking, setShaking] = useState(false);
  const Icon = leadingIcon === 'mail' ? Mail : Lock;

  useEffect(() => {
    if (shakeKey <= 0 || prefersReducedMotion) return;
    setShaking(true);
    const t = window.setTimeout(() => setShaking(false), 380);
    return () => window.clearTimeout(t);
  }, [shakeKey, prefersReducedMotion]);

  return (
    <div className={`relative group ${shaking ? 'animate-shake' : ''}`}>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
          hasError
            ? 'text-[#B42318]'
            : isValid
              ? 'text-[#0F5257]'
              : 'text-[#6B7B7D] group-focus-within:text-[#0F5257]'
        }`}
      >
        <Icon className="w-[17px] h-[17px]" strokeWidth={1.5} />
      </span>

      <input
        id={id}
        placeholder=" "
        className={`peer w-full min-h-[54px] pt-5 pb-2 pl-11 ${
          rightSlot || isValid ? 'pr-12' : 'pr-4'
        } rounded-2xl bg-[#FBF6EE] border text-[15px] text-[#1D2B2E] placeholder-transparent transition-all focus:outline-none focus:bg-[#FFFFFF] focus:ring-4 ${
          hasError
            ? 'border-[#C94E16] focus:border-[#C94E16] focus:ring-[#FF7A3D]/18'
            : 'border-[#1D2B2E]/10 focus:border-[#0F5257] focus:ring-[#0F5257]/12'
        } ${className}`}
        {...rest}
      />

      <label
        htmlFor={id}
        className={`pointer-events-none absolute left-11 top-1.5 text-[11px] font-medium transition-all peer-placeholder-shown:top-4 peer-placeholder-shown:text-sm peer-focus:top-1.5 peer-focus:text-[11px] ${
          hasError
            ? 'text-[#B42318] peer-focus:text-[#B42318]'
            : 'text-[#6B7B7D] peer-focus:text-[#0F5257]'
        }`}
      >
        {label}
      </label>

      {isValid && !rightSlot && (
        <span
          aria-label="Valid campus email"
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#DDEFEC] flex items-center justify-center"
        >
          <svg viewBox="0 0 20 20" fill="none" className="w-3.5 h-3.5">
            <motion.path
              d="M4.5 10.5L8.2 14.2L15.5 6.5"
              stroke="#0F5257"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
        </span>
      )}

      {rightSlot && (
        <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{rightSlot}</div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// 3. Animated Eye Password Toggle + Slim Strength Meter
// ----------------------------------------------------------------------------
export function PasswordEyeToggle({
  shown,
  onToggle,
}: {
  shown: boolean;
  onToggle: () => void;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? 'Hide password' : 'Show password'}
      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#6B7B7D] hover:text-[#0F5257] rounded-xl transition-colors"
    >
      <AnimatePresence mode="wait" initial={false}>
        {shown ? (
          <motion.span
            key="eye-off"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.75, rotate: -15 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.75, rotate: 15 }}
            transition={{ duration: 0.16 }}
            className="flex items-center justify-center"
          >
            <EyeOff className="w-[17px] h-[17px]" strokeWidth={1.5} aria-hidden="true" />
          </motion.span>
        ) : (
          <motion.span
            key="eye-on"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.75, rotate: 15 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.75, rotate: -15 }}
            transition={{ duration: 0.16 }}
            className="flex items-center justify-center"
          >
            <Eye className="w-[17px] h-[17px]" strokeWidth={1.5} aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;

  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (password.length >= 11 || /[^A-Za-z0-9]/.test(password)) score += 1;

  const level = Math.max(1, Math.min(3, password.length < 8 ? 1 : score));
  const label = level === 1 ? 'Needs 8+ chars or variety' : level === 2 ? 'Good' : 'Strong';
  const activeColors = ['#FFE6D6', '#FF7A3D', '#0F5257'];
  const activeColor = level === 1 ? '#E69F7B' : activeColors[level - 1];

  return (
    <div className="mt-2 flex items-center gap-2" aria-live="polite">
      <div className="flex-1 grid grid-cols-3 gap-1.5" aria-hidden="true">
        {[1, 2, 3].map((step) => {
          const filled = step <= level;
          const stepColor =
            step === 1 && level === 1
              ? '#E69F7B'
              : step <= 2 && level === 2
                ? '#FF7A3D'
                : filled
                  ? '#0F5257'
                  : 'rgba(29, 43, 46, 0.08)';
          return (
            <div
              key={step}
              className="h-1.5 rounded-full transition-colors duration-300"
              style={{ backgroundColor: filled ? stepColor : 'rgba(29, 43, 46, 0.08)' }}
            />
          );
        })}
      </div>
      <span
        className="text-[11px] font-medium whitespace-nowrap tabular-nums"
        style={{ color: level === 3 ? '#0F5257' : level === 2 ? '#C94E16' : '#6B7B7D' }}
      >
        {label}
      </span>
      <span className="sr-only">Password strength: {label} ({activeColor})</span>
    </div>
  );
}

// ----------------------------------------------------------------------------
// 4. Animated Consent Checkbox with Self-Drawing Check & Pop
// ----------------------------------------------------------------------------
export function ConsentCheckboxTile({
  checked,
  onChange,
  collegeName,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  collegeName: string;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <div
      className={`rounded-2xl p-4 border transition-all duration-300 ${
        checked
          ? 'bg-[#DDEFEC]/40 border-[#0F5257]/35 shadow-[0_0_0_4px_rgba(15,82,87,0.08)]'
          : 'bg-[#F4EDE1]/70 border-[#1D2B2E]/[0.08]'
      }`}
    >
      <label className="flex items-start gap-3 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only peer"
        />
        <motion.span
          aria-hidden="true"
          animate={
            checked && !prefersReducedMotion
              ? { scale: [1, 1.16, 1] }
              : { scale: 1 }
          }
          transition={{ duration: 0.28, times: [0, 0.45, 1], ease: [0.22, 1, 0.36, 1] }}
          className={`mt-0.5 w-[22px] h-[22px] rounded-[7px] flex items-center justify-center shrink-0 border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#FF7A3D] ${
            checked
              ? 'bg-[#0F5257] border-[#0F5257]'
              : 'bg-[#FFFFFF] border-[#1D2B2E]/25'
          }`}
        >
          {checked && (
            <svg viewBox="0 0 18 18" fill="none" className="w-3.5 h-3.5">
              <motion.path
                d="M3.8 9.4L7.4 13L14.2 5.4"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
          )}
        </motion.span>
        <span className="text-xs text-[#6B7B7D] leading-relaxed">
          <strong className="text-[#1D2B2E] block mb-1">
            Data transparency consent (required)
          </strong>
          I understand Student Connect collects my profile details (year, branch, interests,
          hobbies, skills, free time slots, optional gender, and social handles I choose to add)
          solely to match me with {collegeName} peers, run opt-in meetups, and compute anonymized
          campus charts. My email and unaccepted contact handles stay private, and I can change
          visibility or delete my account anytime.
        </span>
      </label>
    </div>
  );
}

// ----------------------------------------------------------------------------
// 5. Magnetic Auth Pill Button with Cursor-Origin Fill, Sliding Lock & Dots
// ----------------------------------------------------------------------------
interface MagneticAuthButtonProps {
  label: string;
  loading: boolean;
  mutedUntilConsent: boolean;
}

export function MagneticAuthButton({
  label,
  loading,
  mutedUntilConsent,
}: MagneticAuthButtonProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const btnRef = useRef<HTMLButtonElement>(null);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 260, damping: 18 });
  const springY = useSpring(y, { stiffness: 260, damping: 18 });

  const [hovered, setHovered] = useState(false);
  const [fillOrigin, setFillOrigin] = useState({ x: 50, y: 50 });

  const isDisabled = loading || mutedUntilConsent;

  function updateCursorOrigin(e: MouseEvent<HTMLButtonElement>) {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
    const relY = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100;
    setFillOrigin({ x: relX, y: relY });

    if (!prefersReducedMotion && !isDisabled && window.matchMedia?.('(pointer: fine)').matches) {
      const pullX = (e.clientX - (rect.left + rect.width / 2)) * 0.04;
      const pullY = (e.clientY - (rect.top + rect.height / 2)) * 0.06;
      x.set(Math.max(-3, Math.min(3, pullX)));
      y.set(Math.max(-2.5, Math.min(2.5, pullY)));
    }
  }

  function handleMouseEnter(e: MouseEvent<HTMLButtonElement>) {
    if (isDisabled) return;
    setHovered(true);
    updateCursorOrigin(e);
  }

  function handleMouseLeave() {
    setHovered(false);
    x.set(0);
    y.set(0);
  }

  return (
    <motion.button
      ref={btnRef}
      type="submit"
      disabled={isDisabled}
      style={prefersReducedMotion || isDisabled ? undefined : { x: springX, y: springY }}
      whileTap={isDisabled ? undefined : { scale: 0.985 }}
      onMouseEnter={handleMouseEnter}
      onMouseMove={updateCursorOrigin}
      onMouseLeave={handleMouseLeave}
      className={`group relative overflow-hidden w-full min-h-[48px] px-6 rounded-xl font-display font-semibold text-sm tracking-[-0.01em] flex items-center justify-center gap-2 transition-all duration-250 ${
        mutedUntilConsent
          ? 'bg-[#0F5257]/12 text-[#1D2B2E]/45 border border-[#1D2B2E]/10 cursor-not-allowed shadow-none'
          : 'bg-[#0F5257] text-[#FFFFFF] shadow-[0_1px_2px_rgba(15,82,87,0.28),0_10px_22px_-8px_rgba(15,82,87,0.34),inset_0_1px_0_rgba(255,255,255,0.16)] cursor-pointer'
      }`}
    >
      {/* Expanding radial teal fill from cursor position on hover */}
      {!isDisabled && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute w-[260%] aspect-square rounded-full bg-[#0A3D41] transition-transform duration-500 ease-out"
          style={{
            left: `${fillOrigin.x}%`,
            top: `${fillOrigin.y}%`,
            transform: `translate(-50%, -50%) scale(${hovered ? 1 : 0})`,
          }}
        />
      )}

      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {loading ? (
          <span className="inline-flex items-center gap-1.5 py-1" aria-label="Submitting">
            {[0, 1, 2].map((dot) => (
              <motion.span
                key={dot}
                animate={
                  prefersReducedMotion
                    ? undefined
                    : { y: [0, -4, 0], opacity: [0.55, 1, 0.55] }
                }
                transition={{
                  duration: 0.65,
                  repeat: Infinity,
                  delay: dot * 0.14,
                  ease: 'easeInOut',
                }}
                className="w-1.5 h-1.5 rounded-full bg-[#FFFFFF]"
              />
            ))}
          </span>
        ) : (
          <>
            {!mutedUntilConsent && (
              <motion.span
                aria-hidden="true"
                initial={false}
                animate={
                  hovered && !prefersReducedMotion
                    ? { opacity: 1, x: 0, width: 15 }
                    : { opacity: 0, x: -6, width: 0 }
                }
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                className="overflow-hidden inline-flex items-center justify-center"
              >
                <Lock className="w-[15px] h-[15px] shrink-0" strokeWidth={1.5} />
              </motion.span>
            )}
            <span>{label}</span>
          </>
        )}
      </span>
    </motion.button>
  );
}
