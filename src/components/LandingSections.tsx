import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Compass,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { APP_CONFIG, usePublicConfig } from '../lib/config';
import { StudentAvatar } from './Avatar';
import {
  ScrollReveal,
  ScrollStaggerGroup,
  ScrollStaggerItem,
  WavyDivider,
} from './MotionPrimitives';

interface LandingHeaderProps {
  onJumpToAuth: (mode?: 'signup' | 'signin') => void;
}

export function LandingHeader({ onJumpToAuth }: LandingHeaderProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { scrollYProgress } = useScroll();

  return (
    <header className="sticky top-0 z-40 bg-[#FBF6EE]/86 backdrop-blur-md border-b border-[#1D2B2E]/[0.07]">
      {/* Scroll progress hairline */}
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: scrollYProgress, transformOrigin: '0% 50%' }}
          className="h-[2px] w-full bg-gradient-to-r from-[#0F5257] via-[#FF7A3D] to-[#0F5257]"
        />
      )}

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single clean wordmark */}
        <a
          href="#top"
          className="font-display font-semibold text-[17px] tracking-[-0.02em] text-[#0F5257] whitespace-nowrap shrink-0"
        >
          Student Connect
        </a>

        {/* Zone 2: Single-line section navigation */}
        <nav
          aria-label="Landing sections"
          className="hidden md:flex items-center gap-7 text-[13.5px] font-medium text-[#6B7B7D]"
        >
          <a
            href="#how-it-works"
            className="hover:text-[#0F5257] transition-colors whitespace-nowrap shrink-0 py-2"
          >
            How it works
          </a>
          <a
            href="#match-preview"
            className="hover:text-[#0F5257] transition-colors whitespace-nowrap shrink-0 py-2"
          >
            Matching
          </a>
          <a
            href="#meetups"
            className="hover:text-[#0F5257] transition-colors whitespace-nowrap shrink-0 py-2"
          >
            Meetups
          </a>
          <a
            href="#privacy"
            className="hover:text-[#0F5257] transition-colors whitespace-nowrap shrink-0 py-2"
          >
            Privacy
          </a>
          <a
            href="#faq"
            className="hover:text-[#0F5257] transition-colors whitespace-nowrap shrink-0 py-2"
          >
            FAQ
          </a>
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => onJumpToAuth('signup')}
            className="min-h-[40px] px-4 sm:px-4.5 rounded-xl bg-[#0F5257] text-[#FFFFFF] text-[13px] font-medium tracking-[-0.01em] hover:bg-[#0A3D41] transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 shadow-[0_1px_2px_rgba(15,82,87,0.22),inset_0_1px_0_rgba(255,255,255,0.14)]"
          >
            <span>Get started</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}

export function HeroScrollCue() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: prefersReducedMotion ? 0 : 1.15 }}
      className="pt-6 flex justify-center"
    >
      <a
        href="#how-it-works"
        className="group inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#FFFFFF]/85 backdrop-blur-xs text-xs font-medium text-[#6B7B7D] hover:text-[#0F5257] hover:border-[#0F5257]/20 shadow-[0_2px_10px_rgba(29,43,46,0.04)] border border-[#1D2B2E]/[0.08] transition-all"
      >
        <span>Explore how campus matching works</span>
        <motion.span
          aria-hidden="true"
          animate={prefersReducedMotion ? undefined : { y: [0, 2.5, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className="inline-flex"
        >
          <ArrowDown className="w-3.5 h-3.5 text-[#0F5257]" strokeWidth={1.5} />
        </motion.span>
      </a>
    </motion.div>
  );
}

const PREVIEW_FIELDS = [
  { key: 'branch', label: 'Year & branch', defaultPublic: true },
  { key: 'skills', label: 'Skills & study goals', defaultPublic: true },
  { key: 'slots', label: 'Free campus time slots', defaultPublic: true },
  { key: 'gender', label: 'Optional gender field', defaultPublic: false },
] as const;

const INSIGHT_BARS = [
  { label: 'B.Tech CSE', value: 84, highlight: true },
  { label: 'Design & Media', value: 62, highlight: false },
  { label: 'BBA / Commerce', value: 54, highlight: false },
  { label: 'B.Tech ECE', value: 46, highlight: false },
];

const FAQ_ITEMS = [
  {
    q: `Who can join Student Connect?`,
    a: `Only students with a verified @${APP_CONFIG.allowedEmailDomain} email address at ${APP_CONFIG.collegeName}. Signups from public or external domains are blocked at both the API and database layers.`,
  },
  {
    q: 'Are my email or social handles visible before I accept someone?',
    a: 'Never. Your campus email stays private always, and your chosen social handles (WhatsApp, Instagram, LinkedIn, or Discord) are only shared after both students accept a connection.',
  },
  {
    q: 'How does the campus Insights chart protect privacy?',
    a: 'All campus charts compute anonymized aggregates directly in SQL and automatically suppress any category or cohort with fewer than 5 students.',
  },
  {
    q: 'Can I delete my profile and data permanently?',
    a: 'Yes. Inside the My Data tab, a one-tap permanent deletion removes your profile, connections, meetup entries, and authentication record immediately.',
  },
];

export function LandingSections({
  onJumpToAuth,
}: {
  onJumpToAuth: (mode?: 'signup' | 'signin') => void;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const publicConfig = usePublicConfig();
  const meetupRef = useRef<HTMLDivElement>(null);
  const matchRef = useRef<HTMLDivElement>(null);

  const [visibilityMap, setVisibilityMap] = useState<Record<string, boolean>>({
    branch: true,
    skills: true,
    slots: true,
    gender: false,
  });
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Scroll-linked parallax & wheel rotation
  const { scrollYProgress: matchScroll } = useScroll({
    target: matchRef,
    offset: ['start end', 'end start'],
  });
  const matchCardOffset = useTransform(matchScroll, [0, 1], [16, -16]);
  const secondaryCardOffset = useTransform(matchScroll, [0, 1], [-10, 12]);

  const { scrollYProgress: meetupScroll } = useScroll({
    target: meetupRef,
    offset: ['start end', 'end start'],
  });
  const wheelRotate = useTransform(meetupScroll, [0, 1], [-30, 45]);

  return (
    <div className="relative z-10 mx-auto w-full max-w-6xl space-y-20 sm:space-y-28 pb-16 pt-14 sm:pt-20">
      {/* ====================================================================
          SECTION 3: Match Preview & Mutual Handle Reveal Bento
         ==================================================================== */}
      <section id="match-preview" ref={matchRef} className="scroll-mt-24 space-y-10">
        <ScrollReveal y={16}>
          <WavyDivider />
        </ScrollReveal>

        <ScrollStaggerGroup stagger={0.08} className="max-w-2xl space-y-3">
          <ScrollStaggerItem y={20}>
            <p className="text-xs font-display font-semibold tracking-wide text-[#C94E16]">
              Explainable campus matching
            </p>
          </ScrollStaggerItem>
          <ScrollStaggerItem y={24}>
            <h2 className="text-[28px] sm:text-[36px] lg:text-[42px] font-semibold tracking-[-0.02em] text-[#0F5257] leading-[1.12] text-balance">
              See why you click before you say{' '}
              <span className="font-editorial-italic font-medium text-[1.06em] text-[#FF7A3D]">
                hello.
              </span>
            </h2>
          </ScrollStaggerItem>
          <ScrollStaggerItem y={24}>
            <p className="text-[15.5px] text-[#6B7B7D] leading-relaxed">
              No endless swiping or popularity algorithms. Every match card highlights exact shared
              skills, hobbies, and overlapping free hours on campus.
            </p>
          </ScrollStaggerItem>
        </ScrollStaggerGroup>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left tall illustrative match card */}
          <motion.div
            style={prefersReducedMotion ? undefined : { y: matchCardOffset }}
            className="lg:col-span-7"
          >
            <ScrollReveal y={30} className="h-full">
              <div className="h-full bg-[#FFFFFF] rounded-[24px] p-6 sm:p-8 border border-[#1D2B2E]/[0.07] shadow-[0_14px_36px_-12px_rgba(15,82,87,0.09),0_4px_14px_-4px_rgba(29,43,46,0.05)] flex flex-col justify-between gap-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <StudentAvatar avatarId="avatar_04" size="lg" />
                    <div>
                      <p className="text-xs font-medium text-[#6B7B7D]">
                        Example match preview · 2nd Year CSE
                      </p>
                      <h3 className="font-display font-semibold text-lg sm:text-xl text-[#1D2B2E]">
                        Shared Hackathon & Photography Circle
                      </h3>
                    </div>
                  </div>

                  {/* Self-drawing circular match percentage ring */}
                  <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
                      <circle
                        cx="32"
                        cy="32"
                        r="26"
                        fill="none"
                        stroke="#DDEFEC"
                        strokeWidth="4.5"
                      />
                      <motion.circle
                        cx="32"
                        cy="32"
                        r="26"
                        fill="none"
                        stroke="#FF7A3D"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 26}
                        initial={
                          prefersReducedMotion
                            ? { strokeDashoffset: 2 * Math.PI * 26 * 0.11 }
                            : { strokeDashoffset: 2 * Math.PI * 26 }
                        }
                        whileInView={{ strokeDashoffset: 2 * Math.PI * 26 * 0.11 }}
                        viewport={{ once: true, amount: 'some', margin: '0px 0px -48px 0px' }}
                        transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </svg>
                    <span className="absolute font-display font-semibold text-sm text-[#0F5257] tabular-nums">
                      89%
                    </span>
                  </div>
                </div>

                {/* Reason breakdown */}
                <div className="rounded-2xl bg-[#FBF6EE] border border-[#1D2B2E]/[0.05] p-4 sm:p-5 space-y-3">
                  <p className="text-xs font-display font-semibold text-[#0F5257]">
                    Why you matched
                  </p>
                  <ScrollStaggerGroup stagger={0.045} className="flex flex-wrap gap-2">
                    {['Python', 'UI Design', 'Campus Photography', 'Tue 4–6 PM Free'].map((tag) => (
                      <ScrollStaggerItem key={tag} y={12}>
                        <span className="inline-block px-3 py-1 rounded-lg bg-[#FFE6D6] text-[#9A3A0E] text-xs font-medium">
                          {tag}
                        </span>
                      </ScrollStaggerItem>
                    ))}
                    {['Chess', 'Acoustic Guitar'].map((tag) => (
                      <ScrollStaggerItem key={tag} y={12}>
                        <span className="inline-block px-3 py-1 rounded-lg bg-[#FFFFFF] border border-[#1D2B2E]/[0.07] text-[#1D2B2E] text-xs font-medium">
                          {tag}
                        </span>
                      </ScrollStaggerItem>
                    ))}
                  </ScrollStaggerGroup>
                </div>

                {/* 3-step mutual connection strip */}
                <ScrollStaggerGroup stagger={0.08} className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-1">
                  {[
                    { label: '1. Send request', sub: 'One tap + undo' },
                    { label: '2. Mutual accept', sub: 'Zero cold DMs' },
                    { label: '3. Meet on campus', sub: 'Share chosen handle' },
                  ].map((item) => (
                    <ScrollStaggerItem key={item.label} y={16}>
                      <div className="h-full rounded-xl bg-[#DDEFEC]/50 border border-[#0F5257]/[0.08] p-3">
                        <p className="font-display font-semibold text-xs text-[#0F5257]">{item.label}</p>
                        <p className="text-[11px] text-[#6B7B7D] mt-0.5">{item.sub}</p>
                      </div>
                    </ScrollStaggerItem>
                  ))}
                </ScrollStaggerGroup>
              </div>
            </ScrollReveal>
          </motion.div>

          {/* Right stacked bento cards */}
          <motion.div
            style={prefersReducedMotion ? undefined : { y: secondaryCardOffset }}
            className="lg:col-span-5"
          >
            <ScrollStaggerGroup stagger={0.12} className="flex flex-col gap-6 h-full">
              <ScrollStaggerItem y={28} className="flex-1">
                <div className="h-full bg-[#FFFFFF] rounded-[24px] p-6 border border-[#1D2B2E]/[0.07] shadow-[0_10px_26px_-10px_rgba(29,43,46,0.07)] flex flex-col justify-between gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#FFE6D6]/75 border border-[#FF7A3D]/20 text-[#C94E16] flex items-center justify-center shadow-[0_1px_2px_rgba(255,122,61,0.08)]">
                    <UserCheck className="w-[19px] h-[19px]" strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-[17px] text-[#1D2B2E]">
                      No built-in noisy chat feed
                    </h3>
                    <p className="mt-1.5 text-sm text-[#6B7B7D] leading-relaxed">
                      Once both students accept, Student Connect reveals only the handle you chose—WhatsApp,
                      Instagram, LinkedIn, or Discord—so you can plan an offline coffee or study session.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs font-medium text-[#0F5257]">
                    {['WhatsApp', 'Instagram', 'LinkedIn', 'Discord'].map((platform) => (
                      <span
                        key={platform}
                        className="px-2.5 py-1 rounded-lg bg-[#DDEFEC]/70 border border-[#0F5257]/10"
                      >
                        {platform}
                      </span>
                    ))}
                  </div>
                </div>
              </ScrollStaggerItem>

              <ScrollStaggerItem y={28}>
                <div className="bg-[#FFFFFF] rounded-[24px] p-6 border border-[#1D2B2E]/[0.07] shadow-[0_10px_26px_-10px_rgba(29,43,46,0.07)] space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display font-semibold text-base text-[#1D2B2E]">
                      10-step guided onboarding
                    </h3>
                    <span className="text-xs font-display font-semibold text-[#0F5257] tabular-nums">
                      ~2 min
                    </span>
                  </div>
                  <p className="text-sm text-[#6B7B7D] leading-relaxed">
                    Every step auto-saves as you go, with inline visibility controls right beside your
                    answers.
                  </p>
                  {/* Animated walking avatar track (compositor transforms only) */}
                  <div className="relative pt-3 pb-1">
                    <div className="h-2 w-full rounded-full bg-[#F4EDE1] overflow-hidden">
                      <motion.div
                        initial={prefersReducedMotion ? { scaleX: 0.75 } : { scaleX: 0.12 }}
                        whileInView={{ scaleX: 0.75 }}
                        viewport={{ once: true, amount: 'some', margin: '0px 0px -40px 0px' }}
                        transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
                        style={{ transformOrigin: '0% 50%' }}
                        className="h-full w-full rounded-full bg-gradient-to-r from-[#0F5257] to-[#FF7A3D]"
                      />
                    </div>
                    <motion.div
                      initial={prefersReducedMotion ? { x: 0 } : { x: -120 }}
                      whileInView={{ x: 0 }}
                      viewport={{ once: true, amount: 'some', margin: '0px 0px -40px 0px' }}
                      transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute left-[72%] -top-0.5 -translate-x-1/2 bg-[#FFFFFF] rounded-full p-0.5 shadow-warm-sm"
                    >
                      <StudentAvatar avatarId="avatar_10" size="xs" />
                    </motion.div>
                  </div>
                </div>
              </ScrollStaggerItem>
            </ScrollStaggerGroup>
          </motion.div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 4: Meetup Roulette (Scroll-driven spinning wheel + pin drop)
         ==================================================================== */}
      <ScrollReveal y={32}>
        <section
          id="meetups"
          ref={meetupRef}
          className="scroll-mt-24 rounded-[28px] bg-[#FFFFFF]/90 backdrop-blur-sm p-6 sm:p-10 lg:p-12 border border-[#1D2B2E]/[0.07] shadow-[0_18px_40px_-14px_rgba(15,82,87,0.09),0_6px_18px_-6px_rgba(29,43,46,0.05)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <ScrollStaggerGroup stagger={0.08} className="lg:col-span-6 space-y-4">
              <ScrollStaggerItem y={18}>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#DDEFEC]/80 border border-[#0F5257]/12 text-[#0F5257] text-xs font-medium">
                  <Compass className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Weekly Opt-in Meetup Roulette
                </span>
              </ScrollStaggerItem>

              <ScrollStaggerItem y={22}>
                <h2 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.02em] text-[#0F5257] leading-[1.12] text-balance">
                  Skip the awkward{' '}
                  <span className="font-editorial-italic font-medium text-[1.06em] text-[#FF7A3D]">
                    small talk.
                  </span>
                </h2>
              </ScrollStaggerItem>

              <ScrollStaggerItem y={22}>
                <p className="text-[15.5px] text-[#6B7B7D] leading-relaxed">
                  Opt in before Thursday and get grouped with 3–4 compatible {APP_CONFIG.collegeName}{' '}
                  students at a bright, public campus spot—Central Lawn, Library Café Courtyard, or the
                  Innovation Block Steps.
                </p>
              </ScrollStaggerItem>

              <ScrollStaggerItem y={20}>
                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onJumpToAuth('signup')}
                    className="min-h-[46px] px-5.5 rounded-xl bg-[#0F5257] text-[#FFFFFF] text-sm font-medium tracking-[-0.01em] hover:bg-[#0A3D41] transition-all inline-flex items-center gap-2 shadow-[0_1px_2px_rgba(15,82,87,0.24),0_8px_18px_-6px_rgba(15,82,87,0.3),inset_0_1px_0_rgba(255,255,255,0.14)]"
                  >
                    <Users className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                    <span>Join campus meetups</span>
                  </button>
                  <span className="text-xs text-[#6B7B7D]">
                    Public campus spots only · Tap out anytime
                  </span>
                </div>
              </ScrollStaggerItem>
            </ScrollStaggerGroup>

          {/* Scroll-rotating Compass Wheel + Group Reveal Circle + Map Pin Drop */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="relative w-[280px] h-[280px] sm:w-[320px] sm:h-[320px] flex items-center justify-center">
              {/* Soft glow */}
              <div
                aria-hidden="true"
                className="absolute inset-8 rounded-full bg-gradient-to-tr from-[#DDEFEC] via-[#FBF6EE] to-[#FFE6D6] opacity-90"
              />

              {/* Rotating compass wheel tied to scroll */}
              <motion.svg
                aria-hidden="true"
                viewBox="0 0 260 260"
                style={prefersReducedMotion ? undefined : { rotate: wheelRotate }}
                className="w-full h-full"
              >
                <circle
                  cx="130"
                  cy="130"
                  r="116"
                  fill="none"
                  stroke="#0F5257"
                  strokeOpacity="0.16"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                />
                <circle
                  cx="130"
                  cy="130"
                  r="76"
                  fill="none"
                  stroke="#FF7A3D"
                  strokeOpacity="0.24"
                  strokeWidth="1.5"
                  strokeDasharray="4 5"
                />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                  <line
                    key={deg}
                    x1="130"
                    y1="22"
                    x2="130"
                    y2="34"
                    stroke="#0F5257"
                    strokeOpacity="0.28"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    transform={`rotate(${deg} 130 130)`}
                  />
                ))}
              </motion.svg>

              {/* 4 avatars sliding radially into the circle */}
              {[
                { id: 'avatar_02', x: 0, y: -102 },
                { id: 'avatar_05', x: 102, y: 0 },
                { id: 'avatar_07', x: 0, y: 102 },
                { id: 'avatar_12', x: -102, y: 0 },
              ].map((member, idx) => (
                <motion.div
                  key={member.id}
                  initial={
                    prefersReducedMotion
                      ? { x: member.x, y: member.y, opacity: 1 }
                      : { x: member.x * 1.45, y: member.y * 1.45, opacity: 0, scale: 0.7 }
                  }
                  whileInView={{ x: member.x, y: member.y, opacity: 1, scale: 1 }}
                  viewport={{ once: true, amount: 'some', margin: '0px 0px -56px 0px' }}
                  transition={{
                    type: 'spring',
                    stiffness: 200,
                    damping: 20,
                    delay: prefersReducedMotion ? 0 : 0.08 + idx * 0.08,
                  }}
                  className="absolute rounded-full bg-[#FFFFFF] p-1 shadow-[0_8px_20px_rgba(15,82,87,0.12)]"
                >
                  <StudentAvatar avatarId={member.id} size="md" />
                </motion.div>
              ))}

              {/* Center dropping map pin badge */}
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { opacity: 1, y: 0, scale: 1 }
                    : { opacity: 0, y: -24, scale: 0.85 }
                }
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 'some', margin: '0px 0px -56px 0px' }}
                transition={{
                  type: 'spring',
                  stiffness: 260,
                  damping: 18,
                  delay: prefersReducedMotion ? 0 : 0.3,
                }}
                className="relative z-20 flex flex-col items-center gap-1.5"
              >
                <div className="w-11 h-11 rounded-xl bg-[#0F5257] text-[#FFFFFF] shadow-[0_8px_20px_rgba(15,82,87,0.28)] flex items-center justify-center border border-[#FFFFFF]/20">
                  <MapPin className="w-[19px] h-[19px] text-[#FF7A3D]" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <span className="px-3 py-1 rounded-lg bg-[#FFFFFF] border border-[#1D2B2E]/[0.07] text-[#0F5257] text-[11px] font-display font-semibold shadow-warm-sm whitespace-nowrap">
                  Library Café · Thu 4:30 PM
                </span>
              </motion.div>
            </div>
          </div>
        </div>
        </section>
      </ScrollReveal>

      {/* ====================================================================
          SECTION 5: Radical Privacy Ledger & Anonymized Insights Preview
         ==================================================================== */}
      <section id="privacy" className="scroll-mt-24 space-y-10">
        <ScrollStaggerGroup stagger={0.08} className="max-w-2xl space-y-3">
          <ScrollStaggerItem y={20}>
            <p className="text-xs font-display font-semibold tracking-wide text-[#C94E16]">
              Data transparency ledger
            </p>
          </ScrollStaggerItem>
          <ScrollStaggerItem y={24}>
            <h2 className="text-[28px] sm:text-[36px] lg:text-[42px] font-semibold tracking-[-0.02em] text-[#0F5257] leading-[1.12] text-balance">
              Built on campus for{' '}
              <span className="font-editorial-italic font-medium text-[1.06em] text-[#FF7A3D]">
                trust.
              </span>
            </h2>
          </ScrollStaggerItem>
          <ScrollStaggerItem y={24}>
            <p className="text-[15.5px] text-[#6B7B7D] leading-relaxed">
              Try the interactive visibility controls below—every profile field has an explicit toggle,
              and you can audit or wipe your account anytime.
            </p>
          </ScrollStaggerItem>
        </ScrollStaggerGroup>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Interactive per-field visibility preview card */}
          <ScrollReveal
            y={28}
            className="md:col-span-6 bg-[#FFFFFF] rounded-[24px] p-6 sm:p-7 border border-[#1D2B2E]/[0.07] shadow-[0_10px_28px_-10px_rgba(29,43,46,0.07)] space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#DDEFEC]/75 border border-[#0F5257]/12 text-[#0F5257] flex items-center justify-center">
                <ShieldCheck className="w-[19px] h-[19px]" strokeWidth={1.5} aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-base text-[#1D2B2E]">
                  Per-field visibility controls
                </h3>
                <p className="text-xs text-[#6B7B7D]">Select any row to preview how controls work</p>
              </div>
            </div>

            <ScrollStaggerGroup stagger={0.06} className="space-y-2.5">
              {PREVIEW_FIELDS.map((field) => {
                const isVisible = visibilityMap[field.key];
                return (
                  <ScrollStaggerItem key={field.key} y={14}>
                    <button
                      type="button"
                      onClick={() =>
                        setVisibilityMap((prev) => ({
                          ...prev,
                          [field.key]: !prev[field.key],
                        }))
                      }
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FBF6EE] border border-[#1D2B2E]/[0.05] hover:border-[#0F5257]/20 transition-colors flex items-center justify-between gap-3 text-left"
                    >
                      <span className="text-sm font-medium text-[#1D2B2E]">{field.label}</span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                          isVisible
                            ? 'bg-[#DDEFEC] text-[#0F5257]'
                            : 'bg-[#FFE6D6] text-[#9A3A0E]'
                        }`}
                      >
                        {isVisible ? (
                          <>
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                            Shown on matches
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                            Hidden
                          </>
                        )}
                      </span>
                    </button>
                  </ScrollStaggerItem>
                );
              })}

              <ScrollStaggerItem y={14}>
                <div className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#F4EDE1]/60 border border-[#1D2B2E]/[0.05] flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-[#6B7B7D]">
                    Campus email (@{APP_CONFIG.allowedEmailDomain})
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#1D2B2E]/[0.07] text-[#0F5257] text-xs font-medium">
                    <Lock className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                    Always private
                  </span>
                </div>
              </ScrollStaggerItem>
            </ScrollStaggerGroup>
          </ScrollReveal>

          {/* Animated Insights preview card + One-tap delete card */}
          <ScrollStaggerGroup stagger={0.12} className="md:col-span-6 flex flex-col gap-6">
            <ScrollStaggerItem y={28}>
              <div className="bg-[#FFFFFF] rounded-[24px] p-6 sm:p-7 border border-[#1D2B2E]/[0.07] shadow-[0_10px_28px_-10px_rgba(29,43,46,0.07)] space-y-4">
                <div>
                  <h3 className="font-display font-semibold text-base text-[#1D2B2E]">
                    Anonymized campus insights (k ≥ 5 rule)
                  </h3>
                  <p className="mt-1 text-sm text-[#6B7B7D]">
                    Charts reveal broad campus trends while automatically hiding any cohort smaller
                    than 5 students.
                  </p>
                </div>

                <div className="space-y-2.5 pt-1">
                  {INSIGHT_BARS.map((bar, idx) => (
                    <div key={bar.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#1D2B2E]">{bar.label}</span>
                        <span className="text-[#6B7B7D] tabular-nums">Cohort</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#F4EDE1] overflow-hidden">
                        <motion.div
                          initial={
                            prefersReducedMotion ? { scaleX: bar.value / 100 } : { scaleX: 0 }
                          }
                          whileInView={{ scaleX: bar.value / 100 }}
                          viewport={{ once: true, amount: 'some', margin: '0px 0px -40px 0px' }}
                          transition={{
                            duration: 0.75,
                            delay: prefersReducedMotion ? 0 : idx * 0.09,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          style={{ transformOrigin: '0% 50%' }}
                          className={`h-full w-full rounded-full ${
                            bar.highlight ? 'bg-[#FF7A3D]' : 'bg-[#0F5257]'
                          }`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollStaggerItem>

            <ScrollStaggerItem y={28} className="flex-1">
              <div className="h-full bg-[#FFFFFF] rounded-[24px] p-6 border border-[#1D2B2E]/[0.07] shadow-[0_10px_28px_-10px_rgba(29,43,46,0.07)] flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#FFE6D6]/75 border border-[#FF7A3D]/20 text-[#C94E16] flex items-center justify-center shrink-0">
                  <Trash2 className="w-[19px] h-[19px]" strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-base text-[#1D2B2E]">
                    Permanent one-tap deletion
                  </h3>
                  <p className="mt-1 text-sm text-[#6B7B7D] leading-relaxed">
                    Leave whenever you want. Deleting your account wipes your profile, match requests,
                    meetup history, and login record completely—no retention queues.
                  </p>
                </div>
              </div>
            </ScrollStaggerItem>
          </ScrollStaggerGroup>
        </div>
      </section>

      {/* ====================================================================
          SECTION 6: Animated FAQ Accordion
         ==================================================================== */}
      <section id="faq" className="scroll-mt-24 max-w-3xl mx-auto space-y-6">
        <ScrollReveal y={24} className="text-center space-y-2">
          <p className="text-xs font-display font-semibold tracking-wide text-[#C94E16]">
            Questions & answers
          </p>
          <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.02em] text-[#0F5257]">
            Before you{' '}
            <span className="font-editorial-italic font-medium text-[1.06em] text-[#FF7A3D]">
              join.
            </span>
          </h2>
        </ScrollReveal>

        <ScrollStaggerGroup stagger={0.07} className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <ScrollStaggerItem key={item.q} y={20}>
                <div className="bg-[#FFFFFF] rounded-2xl border border-[#1D2B2E]/[0.07] shadow-[0_4px_14px_-6px_rgba(29,43,46,0.06)] overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full min-h-[54px] px-6 py-4 flex items-center justify-between gap-4 text-left font-display font-semibold text-sm sm:text-[15px] text-[#1D2B2E] hover:text-[#0F5257] transition-colors"
                  >
                    <span>{item.q}</span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="shrink-0 text-[#0F5257]"
                      aria-hidden="true"
                    >
                      <ChevronDown className="w-4 h-4" strokeWidth={1.5} />
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="px-6 pb-5 text-sm text-[#6B7B7D] leading-relaxed">{item.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </ScrollStaggerItem>
            );
          })}
        </ScrollStaggerGroup>
      </section>

      {/* ====================================================================
          SECTION 7: Closing Editorial Banner + Quiet Footer
         ==================================================================== */}
      <ScrollReveal y={32}>
        <section className="relative overflow-hidden rounded-[28px] bg-[#0F5257] text-[#FFFFFF] p-8 sm:p-12 text-center shadow-[0_24px_48px_-14px_rgba(15,82,87,0.3)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#FF7A3D]/18 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#DDEFEC]/14 blur-3xl"
          />

          <ScrollStaggerGroup stagger={0.07} className="relative z-10 max-w-xl mx-auto space-y-5">
            <ScrollStaggerItem y={16}>
              <div className="flex items-center justify-center -space-x-2.5">
                {['avatar_01', 'avatar_06', 'avatar_09', 'avatar_14'].map((avId) => (
                  <div key={avId} className="rounded-full ring-2 ring-[#0F5257] bg-[#FFFFFF]">
                    <StudentAvatar avatarId={avId} size="sm" />
                  </div>
                ))}
              </div>
            </ScrollStaggerItem>

            <ScrollStaggerItem y={20}>
              <h2 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.02em] text-balance">
                Ready to meet your{' '}
                <span className="font-editorial-italic font-medium text-[1.08em] text-[#FFE6D6]">
                  campus circle?
                </span>
              </h2>
            </ScrollStaggerItem>

            <ScrollStaggerItem y={20}>
              <p className="text-sm sm:text-[15.5px] text-[#DDEFEC]/90 leading-relaxed">
                Verify with your @{APP_CONFIG.allowedEmailDomain} email, pick your interests and free
                slots, and discover peers across {APP_CONFIG.collegeName}.
              </p>
            </ScrollStaggerItem>

            <ScrollStaggerItem y={18}>
              <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onJumpToAuth('signup')}
                  className="min-h-[46px] px-6 rounded-xl bg-[#FFFFFF] text-[#0F5257] font-display font-semibold text-sm tracking-[-0.01em] hover:bg-[#FBF6EE] transition-all shadow-[0_6px_18px_rgba(11,29,31,0.2)] inline-flex items-center gap-2"
                >
                  <span>Create student account</span>
                  <ArrowRight className="w-4 h-4 text-[#FF7A3D]" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToAuth('signin')}
                  className="min-h-[46px] px-5.5 rounded-xl border border-[#FFFFFF]/22 bg-[#FFFFFF]/[0.08] text-[#FFFFFF] font-medium text-sm hover:bg-[#FFFFFF]/[0.16] transition-colors"
                >
                  Sign in instead
                </button>
              </div>
            </ScrollStaggerItem>
          </ScrollStaggerGroup>
        </section>
      </ScrollReveal>

      <ScrollReveal y={18}>
        <footer className="pt-5 border-t border-[#1D2B2E]/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7B7D]">
          <p className="font-display font-semibold text-[#1D2B2E]">
            Student Connect · {APP_CONFIG.collegeName}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#how-it-works" className="hover:text-[#0F5257] transition-colors">
              How it works
            </a>
            <a href="#match-preview" className="hover:text-[#0F5257] transition-colors">
              Matching
            </a>
            <a href="#meetups" className="hover:text-[#0F5257] transition-colors">
              Meetups
            </a>
            <a href="#privacy" className="hover:text-[#0F5257] transition-colors">
              Privacy
            </a>
            <a href="#faq" className="hover:text-[#0F5257] transition-colors">
              FAQ
            </a>
          </div>
          {publicConfig.showcaseAdminEmail && publicConfig.publicAdminEmail ? (
            <a
              href={`mailto:${publicConfig.publicAdminEmail}`}
              className="inline-flex items-center gap-1.5 font-medium text-[#0F5257] hover:underline"
            >
              <Mail className="w-3.5 h-3.5 text-[#FF7A3D]" strokeWidth={1.5} aria-hidden="true" />
              <span>Campus Admin: {publicConfig.publicAdminEmail}</span>
            </a>
          ) : (
            <p>Verified @{APP_CONFIG.allowedEmailDomain} peer discovery</p>
          )}
        </footer>
      </ScrollReveal>
    </div>
  );
}
