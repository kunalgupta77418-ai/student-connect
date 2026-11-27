import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { StudentAvatar } from './Avatar';

interface OrbitAvatarNode {
  id: string;
  avatarId: string;
  ring: 1 | 2 | 3;
  baseAngle: number; // radians
  mobileVisible?: boolean;
}

interface OrbitChipNode {
  id: string;
  label: string;
  ring: 1 | 2 | 3;
  baseAngle: number;
  mobileVisible?: boolean;
  accent?: boolean;
}

const ORBIT_AVATARS: OrbitAvatarNode[] = [
  { id: 'a1', avatarId: 'avatar_01', ring: 1, baseAngle: 0.4, mobileVisible: true },
  { id: 'a2', avatarId: 'avatar_02', ring: 1, baseAngle: 3.5, mobileVisible: true },
  { id: 'a3', avatarId: 'avatar_03', ring: 2, baseAngle: 1.1, mobileVisible: true },
  { id: 'a4', avatarId: 'avatar_04', ring: 2, baseAngle: 2.9 },
  { id: 'a5', avatarId: 'avatar_05', ring: 2, baseAngle: 4.8, mobileVisible: true },
  { id: 'a6', avatarId: 'avatar_06', ring: 3, baseAngle: 0.1 },
  { id: 'a7', avatarId: 'avatar_07', ring: 3, baseAngle: 2.2 },
  { id: 'a8', avatarId: 'avatar_08', ring: 3, baseAngle: 4.1 },
];

const ORBIT_CHIPS: OrbitChipNode[] = [
  { id: 'c1', label: 'Python', ring: 2, baseAngle: 0.25, mobileVisible: true },
  { id: 'c2', label: 'Photography', ring: 3, baseAngle: 1.25 },
  { id: 'c3', label: 'Chess', ring: 1, baseAngle: 2.0, mobileVisible: true },
  { id: 'c4', label: 'Video editing', ring: 3, baseAngle: 3.15 },
  {
    id: 'c5',
    label: 'Looking for: project team',
    ring: 3,
    baseAngle: 5.15,
    accent: true,
  },
];

const MATCH_PAIRS: Array<{ a: string; b: string; label: string }> = [
  { a: 'a1', b: 'a3', label: '92% match' },
  { a: 'a2', b: 'a5', label: '92% match' },
  { a: 'a4', b: 'a7', label: '92% match' },
  { a: 'a6', b: 'a1', label: '92% match' },
];

// Ring radii & angular speeds (rad/s) for desktop and mobile
const RING_RADII_DESKTOP = { 1: 72, 2: 122, 3: 168 };
const RING_RADII_MOBILE = { 1: 60, 2: 108, 3: 108 };
const RING_SPEEDS = { 1: 0.11, 2: -0.075, 3: 0.052 };

export function CampusOrbit() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const containerRef = useRef<HTMLDivElement>(null);

  const [isMobile, setIsMobile] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });
  const [pairIndex, setPairIndex] = useState(0);
  const [pulseProgress, setPulseProgress] = useState(0);
  const [showMatchPill, setShowMatchPill] = useState(true);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });
  const scrollParallaxY = useTransform(scrollYProgress, [0, 1], [14, -14]);

  useEffect(() => {
    const updateSize = () => setIsMobile(window.innerWidth < 640);
    updateSize();
    window.addEventListener('resize', updateSize, { passive: true });
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Desktop mouse parallax
  useEffect(() => {
    if (prefersReducedMotion || isMobile) return;
    if (!window.matchMedia?.('(pointer: fine)').matches) return;

    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
      setPointerOffset({ x: nx * 9, y: ny * 7 });
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [prefersReducedMotion, isMobile]);

  // Smooth orbital RAF loop + match pair cycle
  useEffect(() => {
    if (prefersReducedMotion) return;

    let rafId = 0;
    let last = performance.now();
    let totalTime = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
      last = now;
      totalTime += dt;

      setElapsed(totalTime);

      // 3.6s cycle per match pair: line appears -> pulse dot travels -> "92% match" pill fades in
      const cycle = totalTime % 3.6;
      const currentPair = Math.max(0, Math.floor(totalTime / 3.6)) % MATCH_PAIRS.length;
      setPairIndex(currentPair);
      setPulseProgress(Math.min(1, Math.max(0, cycle / 1.5)));
      setShowMatchPill(cycle >= 0.9 && cycle <= 3.35);

      if (!document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else {
        last = performance.now();
        if (!rafId) rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden) rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [prefersReducedMotion]);

  const radii = isMobile ? RING_RADII_MOBILE : RING_RADII_DESKTOP;
  const visibleAvatars = isMobile
    ? ORBIT_AVATARS.filter((a) => a.mobileVisible)
    : ORBIT_AVATARS;
  const visibleChips = isMobile ? ORBIT_CHIPS.filter((c) => c.mobileVisible) : ORBIT_CHIPS;

  const getPosition = (ring: 1 | 2 | 3, baseAngle: number) => {
    const r = radii[ring];
    const angle = prefersReducedMotion ? baseAngle : baseAngle + elapsed * RING_SPEEDS[ring];
    // Slight vertical squash (0.86) gives an editorial orbital perspective
    return {
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r * 0.86,
    };
  };

  const safeIndex = Math.abs(pairIndex);
  const activePair =
    (isMobile
      ? MATCH_PAIRS[safeIndex % 2]
      : MATCH_PAIRS[safeIndex % MATCH_PAIRS.length]) ?? MATCH_PAIRS[0];
  const nodeA =
    visibleAvatars.find((a) => a.id === activePair.a) ?? visibleAvatars[0];
  const nodeB =
    visibleAvatars.find((a) => a.id === activePair.b) ?? visibleAvatars[1];

  const posA = getPosition(nodeA.ring, nodeA.baseAngle);
  const posB = getPosition(nodeB.ring, nodeB.baseAngle);
  const pulseX = posA.x + (posB.x - posA.x) * (prefersReducedMotion ? 0.5 : pulseProgress);
  const pulseY = posA.y + (posB.y - posA.y) * (prefersReducedMotion ? 0.5 : pulseProgress);
  const midX = (posA.x + posB.x) / 2;
  const midY = (posA.y + posB.y) / 2;

  const stageSize = isMobile ? 256 : 368;
  const half = stageSize / 2;

  return (
    <motion.div
      ref={containerRef}
      style={prefersReducedMotion ? undefined : { y: isMobile ? scrollParallaxY : 0 }}
      className="relative mx-auto flex items-center justify-center select-none"
      aria-label="Interactive illustration of campus students orbiting and connecting"
    >
      <div
        className="relative"
        style={{ width: stageSize, height: isMobile ? 230 : 326 }}
      >
        {/* Concentric dashed orbit rings */}
        {(isMobile ? ([1, 2] as const) : ([1, 2, 3] as const)).map((ringNum) => {
          const r = radii[ringNum];
          const w = r * 2;
          const h = r * 2 * 0.86;
          return (
            <div
              key={ringNum}
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 rounded-full border border-dashed border-[#0F5257]/18"
              style={{
                width: w,
                height: h,
                transform: `translate(-50%, -50%) translate3d(${pointerOffset.x * ringNum * 0.18}px, ${pointerOffset.y * ringNum * 0.18}px, 0)`,
              }}
            />
          );
        })}

        {/* Central soft-glow campus dot */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
        >
          <div className="w-20 h-20 rounded-full bg-[#FFE6D6]/75 blur-xl" />
          <div className="absolute w-12 h-12 rounded-full bg-[#DDEFEC] border border-[#0F5257]/15 shadow-warm-sm flex items-center justify-center">
            <span className="w-3.5 h-3.5 rounded-full bg-[#0F5257] shadow-[0_0_0_5px_rgba(255,122,61,0.22)]" />
          </div>
          <span className="absolute top-12 text-[10px] font-display font-semibold tracking-tight text-[#0F5257]/75 whitespace-nowrap">
            campus
          </span>
        </div>

        {/* Dynamic SVG connection line + travelling pulse dot */}
        <svg
          aria-hidden="true"
          viewBox={`${-half} ${-half * 0.88} ${stageSize} ${stageSize * 0.88}`}
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
        >
          <defs>
            <linearGradient id="orbit-connect-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0F5257" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#FF7A3D" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <line
            x1={posA.x}
            y1={posA.y}
            x2={posB.x}
            y2={posB.y}
            stroke="url(#orbit-connect-grad)"
            strokeWidth="1.75"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
          <circle
            cx={pulseX}
            cy={pulseY}
            r="4.2"
            fill="#FF7A3D"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
        </svg>

        {/* Match percentage pill at line midpoint */}
        <motion.div
          aria-hidden="true"
          animate={{ opacity: showMatchPill || prefersReducedMotion ? 1 : 0, scale: showMatchPill || prefersReducedMotion ? 1 : 0.9 }}
          transition={{ duration: 0.25 }}
          style={{
            left: '50%',
            top: '50%',
            transform: `translate(-50%, -50%) translate3d(${midX}px, ${midY}px, 0)`,
          }}
          className="absolute z-30 px-2.5 py-1 rounded-full bg-[#FFFFFF] text-[#0F5257] text-[11px] font-display font-bold shadow-[0_6px_18px_rgba(15,82,87,0.14)] border border-[#FF7A3D]/30 whitespace-nowrap pointer-events-none tabular-nums"
        >
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#FF7A3D] mr-1.5 align-middle" />
          {activePair.label}
        </motion.div>

        {/* Orbiting Chips */}
        {visibleChips.map((chip) => {
          const p = getPosition(chip.ring, chip.baseAngle);
          const px = p.x + pointerOffset.x * (chip.ring * 0.28);
          const py = p.y + pointerOffset.y * (chip.ring * 0.28);

          return (
            <div
              key={chip.id}
              aria-hidden="true"
              style={{
                left: '50%',
                top: '50%',
                transform: `translate(-50%, -50%) translate3d(${px}px, ${py}px, 0)`,
              }}
              className={`absolute z-20 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shadow-[0_4px_14px_rgba(29,43,46,0.08)] pointer-events-none ${
                chip.accent
                  ? 'bg-[#FFE6D6] text-[#9A3A0E] border border-[#FF7A3D]/25'
                  : 'bg-[#FFFFFF]/95 text-[#1D2B2E] border border-[#0F5257]/10'
              }`}
            >
              {chip.label}
            </div>
          );
        })}

        {/* Orbiting Illustrated Avatars */}
        {visibleAvatars.map((item) => {
          const p = getPosition(item.ring, item.baseAngle);
          const px = p.x + pointerOffset.x * (item.ring * 0.32);
          const py = p.y + pointerOffset.y * (item.ring * 0.32);
          const isHighlighted = item.id === nodeA.id || item.id === nodeB.id;

          return (
            <div
              key={item.id}
              style={{
                left: '50%',
                top: '50%',
                transform: `translate(-50%, -50%) translate3d(${px}px, ${py}px, 0) scale(${
                  isHighlighted ? 1.08 : 1
                })`,
                transition: 'scale 250ms ease-out',
              }}
              className="absolute z-20 rounded-full bg-[#FFFFFF] p-0.5 shadow-[0_8px_20px_rgba(15,82,87,0.12)]"
            >
              <StudentAvatar avatarId={item.avatarId} size={isMobile ? 'sm' : 'md'} />
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
