import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import {
  Lock,
  Mail,
  MailCheck,
  MapPin,
  RefreshCw,
  ShieldCheck,
  LogOut,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { APP_CONFIG, isValidCampusEmail, usePublicConfig } from '../lib/config';
import { LandingBackground } from './LandingBackground';
import { SplitFlapTicker } from './SplitFlapTicker';
import { CampusOrbit } from './CampusOrbit';
import { CampusMarquee } from './CampusMarquee';
import {
  ConsentCheckboxTile,
  EditorialInput,
  MagneticAuthButton,
  PasswordEyeToggle,
  PasswordStrengthMeter,
  WarmConfettiBurst,
} from './AuthCardControls';
import { HeroScrollCue, LandingHeader, LandingSections } from './LandingSections';
import { ScrollReveal, ScrollStaggerGroup, ScrollStaggerItem } from './MotionPrimitives';
import type { Profile } from '../types/database';

interface AuthGateProps {
  user: User | null;
  profile: Profile | null;
  sessionNotice?: string;
  onClearSessionNotice?: () => void;
  onRefreshSession: () => Promise<void>;
  onConsentConfirmed: () => Promise<void>;
}

type AuthMode = 'signin' | 'signup';

const HEADLINE_LEAD_WORDS = ['Find', 'your', 'people', 'on', 'campus,', 'then'];
const HEADLINE_ACCENT_WORDS = ['meet', 'offline.'];

const STEP_CARDS = [
  {
    num: '01',
    title: '1. Match online',
    description: 'See why you match by skills, interests, and goals.',
    icon: Users,
  },
  {
    num: '02',
    title: '2. Meet offline',
    description: 'Share handles after acceptance or join public campus meetups.',
    icon: MapPin,
  },
  {
    num: '03',
    title: '3. Data stays yours',
    description: 'Per-field visibility controls and one-tap account deletion.',
    icon: ShieldCheck,
  },
] as const;

export function AuthGate({
  user,
  profile,
  sessionNotice = '',
  onClearSessionNotice,
  onRefreshSession,
  onConsentConfirmed,
}: AuthGateProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const publicConfig = usePublicConfig();
  const [mode, setMode] = useState<AuthMode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [pendingEmail, setPendingEmail] = useState('');
  const [pendingPassword, setPendingPassword] = useState('');
  const [emailShakeKey, setEmailShakeKey] = useState(0);
  const [passwordShakeKey, setPasswordShakeKey] = useState(0);

  // Desktop 3D tilt values for the signup card (max 4 deg)
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const tiltRotateX = useSpring(rawRotateX, { stiffness: 200, damping: 22 });
  const tiltRotateY = useSpring(rawRotateY, { stiffness: 200, damping: 22 });

  function handleCardMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (prefersReducedMotion) return;
    if (!window.matchMedia?.('(pointer: fine)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
    const py = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
    rawRotateX.set(Number((-py * 3.6).toFixed(2))); // restrained ±1.8 deg
    rawRotateY.set(Number((px * 3.6).toFixed(2)));  // restrained ±1.8 deg
  }

  function handleCardMouseLeave() {
    rawRotateX.set(0);
    rawRotateY.set(0);
  }

  function handleJumpToAuth(targetMode?: AuthMode) {
    if (targetMode) {
      setMode(targetMode);
      setErrorMessage('');
      setInfoMessage('');
    }
    const cardEl = document.getElementById('auth-card');
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' });
    }
    window.setTimeout(() => {
      document.getElementById('campus-email')?.focus({ preventScroll: true });
    }, 380);
  }

  // Cooldown timer for resending verification emails
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const trimmedEmail = email.trim().toLowerCase();
  const isRecognizedAdminEmail = Boolean(
    publicConfig.publicAdminEmail && trimmedEmail === publicConfig.publicAdminEmail
  );
  const emailLooksValid = trimmedEmail.length > 0 && isValidCampusEmail(trimmedEmail);
  const emailHasDomainMismatch =
    mode === 'signup' && trimmedEmail.includes('@') && !emailLooksValid;
  const verificationEmail = user?.email || pendingEmail;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;

    setErrorMessage('');
    setInfoMessage('');
    onClearSessionNotice?.();

    if (!trimmedEmail) {
      setEmailShakeKey((k) => k + 1);
      setErrorMessage('Please enter your email address.');
      return;
    }

    if (mode === 'signup' && !isValidCampusEmail(trimmedEmail) && !publicConfig.adminEmailConfigured) {
      setEmailShakeKey((k) => k + 1);
      setErrorMessage(
        `Only @${APP_CONFIG.allowedEmailDomain} email addresses are allowed for ${APP_CONFIG.collegeName}.`
      );
      return;
    }

    if (password.length < 8) {
      setPasswordShakeKey((k) => k + 1);
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (mode === 'signup' && !consentChecked) {
      setErrorMessage('Please tick the consent box so you know how your data is used.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        // 1. Pre-flight backend domain + consent + signup-toggle check
        const checkRes = await fetch('/api/auth/validate-signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: trimmedEmail,
            consentAccepted: consentChecked,
          }),
        });
        const checkData = await checkRes.json();
        if (!checkRes.ok || !checkData.valid) {
          setErrorMessage(checkData.error || 'Unable to verify signup eligibility.');
          return;
        }

        // 2. Create account via Supabase Auth (database trigger also enforces domain)
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              consent_accepted: true,
              consent_accepted_at: new Date().toISOString(),
            },
          },
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }

        // Supabase returns empty identities if the account already exists
        if (data.user && data.user.identities && data.user.identities.length === 0) {
          setErrorMessage('An account with this email already exists. Try signing in instead.');
          setMode('signin');
          return;
        }

        // Remember email & password in memory so "I verified my email, continue" can sign in immediately
        setPendingEmail(trimmedEmail);
        setPendingPassword(password);
        setInfoMessage(
          `Verification link sent to ${trimmedEmail}. Open your inbox and click the link to continue.`
        );
        setResendCooldown(60);

        if (data.session) {
          await onRefreshSession();
        }
      } else {
        // Pre-flight login check (enforces login pause & allows personal admin email)
        const loginCheckRes = await fetch('/api/auth/validate-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: trimmedEmail }),
        });
        const loginCheckData = await loginCheckRes.json();
        if (!loginCheckRes.ok || !loginCheckData.valid) {
          setEmailShakeKey((k) => k + 1);
          setErrorMessage(loginCheckData.error || 'Unable to sign in with this email.');
          return;
        }

        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          if (error.message.toLowerCase().includes('email not confirmed')) {
            setPendingEmail(trimmedEmail);
            setPendingPassword(password);
            setInfoMessage(
              `Please click the verification link sent to ${trimmedEmail}, then tap "I verified my email, continue".`
            );
            return;
          }
          setErrorMessage(error.message);
          return;
        }
        if (data.session) {
          await onRefreshSession();
        }
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCheckVerifiedAndContinue() {
    if (!supabase) return;
    setErrorMessage('');
    setInfoMessage('');
    setLoading(true);
    try {
      // If we don't have a session yet (normal when Confirm Email is ON), sign in with the email+password in memory
      if (!user && pendingEmail && pendingPassword) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: pendingEmail,
          password: pendingPassword,
        });
        if (error) {
          if (error.message.toLowerCase().includes('email not confirmed')) {
            setErrorMessage(
              'Not confirmed yet. Open your email inbox and click the Supabase confirmation link first.'
            );
          } else {
            setErrorMessage(error.message);
          }
          return;
        }
        if (data.session) {
          await onRefreshSession();
          return;
        }
      }

      await onRefreshSession();
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    if (!supabase || !verificationEmail || resendCooldown > 0) return;
    setErrorMessage('');
    setInfoMessage('');
    setLoading(true);

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: verificationEmail,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) {
        setErrorMessage(error.message);
      } else {
        setInfoMessage(`Sent a fresh verification link to ${verificationEmail}.`);
        setResendCooldown(60);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setPendingEmail('');
    setPendingPassword('');
    setErrorMessage('');
    setInfoMessage('');
  }

  // Case A: Waiting for email verification (either logged in unconfirmed OR right after signup)
  if ((user && !user.email_confirmed_at) || (!user && pendingEmail)) {
    return (
      <div className="relative min-h-screen bg-[#FBF6EE] text-[#1D2B2E] flex items-center justify-center px-4 py-10">
        <LandingBackground />
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 22, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          className="relative z-10 w-full max-w-md"
        >
          <WarmConfettiBurst />

          {/* Rotating subtle gradient border */}
          <div className="relative p-[1.5px] rounded-[26px] overflow-hidden shadow-[0_24px_48px_-12px_rgba(15,82,87,0.14),0_8px_20px_-6px_rgba(255,122,61,0.10)]">
            {!prefersReducedMotion && (
              <motion.div
                aria-hidden="true"
                animate={{ rotate: 360 }}
                transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
                className="pointer-events-none absolute inset-[-70%]"
                style={{
                  background:
                    'conic-gradient(from 0deg, #0F5257, #DDEFEC, #FFE6D6, #FF7A3D, #FFE6D6, #0F5257)',
                }}
              />
            )}

            <div className="relative bg-[#FFFFFF] rounded-[24.5px] p-6 md:p-8">
              {/* Envelope flying in */}
              <motion.div
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0, x: -32, y: 16, rotate: -10, scale: 0.8 }
                }
                animate={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 220, damping: 18, delay: 0.08 }}
                className="w-12 h-12 rounded-xl bg-[#DDEFEC]/80 border border-[#0F5257]/15 text-[#0F5257] flex items-center justify-center mb-4 shadow-[0_2px_8px_rgba(15,82,87,0.08)]"
              >
                <MailCheck className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
              </motion.div>

              <p className="text-xs font-display font-semibold text-[#C94E16] mb-1">
                Check your inbox
              </p>
              <h1 className="text-2xl font-semibold text-[#1D2B2E] text-balance">
                Verify your {APP_CONFIG.collegeName} email
              </h1>
              <p className="mt-2.5 text-sm text-[#6B7B7D] leading-relaxed">
                We sent a verification link to{' '}
                <strong className="text-[#1D2B2E]">{verificationEmail}</strong>. Click the link in
                your inbox, then return here.
              </p>
              <p className="mt-2.5 text-xs text-[#6B7B7D] bg-[#FBF6EE] border border-[#1D2B2E]/10 rounded-xl p-3 leading-relaxed">
                Tip: Even if the email link opens a page on{' '}
                <code className="text-[#1D2B2E]">localhost</code> that doesn’t load, clicking it
                still verifies your email—just come back to this tab and tap the button below.
              </p>

              {errorMessage && (
                <div className="mt-4 rounded-xl bg-[#FFE6D6] border border-[#FF7A3D]/25 px-4 py-3 text-sm text-[#9A3A0E]">
                  {errorMessage}
                </div>
              )}
              {infoMessage && (
                <div className="mt-4 rounded-xl bg-[#DDEFEC] border border-[#0F5257]/20 px-4 py-3 text-sm text-[#0F5257]">
                  {infoMessage}
                </div>
              )}

              <div className="mt-6 space-y-2.5">
                <motion.button
                  type="button"
                  onClick={handleCheckVerifiedAndContinue}
                  disabled={loading}
                  whileTap={loading || prefersReducedMotion ? undefined : { scale: 0.985 }}
                  className="w-full min-h-[46px] rounded-xl bg-[#0F5257] text-white font-medium text-sm hover:bg-[#0A3D41] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 shadow-[0_1px_2px_rgba(15,82,87,0.25),inset_0_1px_0_rgba(255,255,255,0.14)]"
                >
                  <RefreshCw className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  {loading ? 'Checking verification...' : 'I verified my email, continue'}
                </motion.button>

                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={loading || resendCooldown > 0}
                  className="w-full min-h-[44px] rounded-xl bg-[#FFFFFF] border border-[#1D2B2E]/12 text-[#1D2B2E] font-medium text-sm hover:bg-[#FBF6EE] hover:border-[#0F5257]/25 transition-colors disabled:opacity-60 tabular-nums"
                >
                  {resendCooldown > 0
                    ? `Resend email in ${resendCooldown}s`
                    : 'Resend verification email'}
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full min-h-[44px] rounded-xl text-[#6B7B7D] hover:text-[#1D2B2E] text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  Use a different email
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // Case B: Verified user whose account was created manually without recording consent
  if (user && user.email_confirmed_at && profile && !profile.consent_accepted_at) {
    return (
      <div className="relative min-h-screen bg-[#FBF6EE] text-[#1D2B2E] flex items-center justify-center px-4 py-10">
        <LandingBackground />
        <div className="relative z-10 w-full max-w-md bg-[#FFFFFF] rounded-3xl border border-[#1D2B2E]/[0.07] p-6 md:p-8 shadow-[0_24px_48px_-12px_rgba(15,82,87,0.12),0_8px_20px_-6px_rgba(29,43,46,0.06)]">
          <div className="w-11 h-11 rounded-xl bg-[#DDEFEC]/75 border border-[#0F5257]/12 text-[#0F5257] flex items-center justify-center mb-5 shadow-[0_1px_2px_rgba(15,82,87,0.06)]">
            <ShieldCheck className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#1D2B2E] text-balance">
            Review how your data works
          </h1>
          <p className="mt-2 text-sm text-[#6B7B7D] leading-relaxed">
            Before entering Student Connect, please confirm our transparent data rules for{' '}
            <strong className="text-[#1D2B2E]">{user.email}</strong>.
          </p>

          <ul className="mt-4 space-y-2.5 text-sm text-[#6B7B7D] bg-[#FBF6EE] border border-[#1D2B2E]/[0.05] rounded-2xl p-4">
            <li>
              <strong className="text-[#1D2B2E]">What we collect:</strong> Your name, year, branch,
              interests, hobbies, skills, free time slots, optional gender, and chosen social handles.
            </li>
            <li>
              <strong className="text-[#1D2B2E]">Why:</strong> To find peer matches, suggest opt-in campus
              meetups, and build anonymized campus charts (groups under 5 are hidden).
            </li>
            <li>
              <strong className="text-[#1D2B2E]">Who sees it:</strong> You choose per-field visibility.
              Your email, gender (hidden by default), and social handles before a match is accepted
              are never shown to other students.
            </li>
          </ul>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={onConsentConfirmed}
              className="w-full min-h-[46px] rounded-xl bg-[#0F5257] text-white font-medium text-sm hover:bg-[#0A3D41] transition-colors shadow-[0_1px_2px_rgba(15,82,87,0.25),inset_0_1px_0_rgba(255,255,255,0.14)]"
            >
              I agree and want to continue
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full min-h-[44px] rounded-xl text-[#6B7B7D] hover:text-[#1D2B2E] text-sm font-medium transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case C: Standard Login / Signup Screen (LIGHT MODE, Warm Editorial Campus Scrollable Page)
  return (
    <div
      id="top"
      className="relative min-h-screen bg-[#FBF6EE] text-[#1D2B2E] flex flex-col"
      style={{
        // Explicitly pin light-mode CSS tokens inside AuthGate
        ['--bg-canvas' as string]: '#FBF6EE',
        ['--bg-card' as string]: '#FFFFFF',
        ['--bg-surface-muted' as string]: '#F4EDE1',
        ['--bg-tint-teal' as string]: '#DDEFEC',
        ['--bg-tint-peach' as string]: '#FFE6D6',
        ['--text-ink' as string]: '#1D2B2E',
        ['--text-muted' as string]: '#6B7B7D',
      }}
    >
      <LandingBackground />
      {publicConfig.siteNotice && (
        <div className="relative z-50 bg-[#0F5257] text-[#FFFFFF] text-xs font-medium text-center px-4 py-2">
          {publicConfig.siteNotice}
        </div>
      )}
      <LandingHeader onJumpToAuth={handleJumpToAuth} />

      <main className="relative z-10 flex-1 pt-6 sm:pt-10 lg:pt-12 pb-8">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-x-12 lg:gap-y-10 items-center">
          {/* 1. Hero copy + Split-Flap Ticker (order 1 mobile, top-left desktop) */}
        <section className="order-1 lg:col-span-6 space-y-5">
          {/* Pill badge with pulsing orange dot & shimmer sweep */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex"
          >
            <div className="relative overflow-hidden inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFE6D6] text-[#9A3A0E] text-xs sm:text-sm font-medium shadow-[0_2px_10px_rgba(255,122,61,0.12)]">
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                {!prefersReducedMotion && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF7A3D] opacity-75" />
                )}
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF7A3D]" />
              </span>
              <span className="relative z-10">
                {APP_CONFIG.collegeName} · Campus Peer Discovery
              </span>
              {!prefersReducedMotion && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent badge-shimmer-sweep"
                />
              )}
            </div>
          </motion.div>

          {/* Word-by-word headline + Newsreader italic "meet offline." with self-drawing orange underline */}
          <h1 className="text-[34px] sm:text-[42px] lg:text-[50px] font-semibold tracking-[-0.025em] text-[#0F5257] text-balance leading-[1.09]">
            {HEADLINE_LEAD_WORDS.map((word, idx) => (
              <motion.span
                key={`${word}-${idx}`}
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0, y: 12, filter: 'blur(5px)' }
                }
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{
                  duration: 0.4,
                  delay: prefersReducedMotion ? 0 : 0.16 + idx * 0.055,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="inline-block mr-[0.25em]"
              >
                {word}
              </motion.span>
            ))}

            <span className="relative inline-block whitespace-nowrap">
              {HEADLINE_ACCENT_WORDS.map((word, idx) => {
                const wordIndex = HEADLINE_LEAD_WORDS.length + idx;
                return (
                  <motion.span
                    key={`${word}-${idx}`}
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, y: 12, filter: 'blur(5px)' }
                    }
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    transition={{
                      duration: 0.42,
                      delay: prefersReducedMotion ? 0 : 0.16 + wordIndex * 0.055,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`inline-block font-editorial-italic font-medium text-[1.06em] ${
                      idx === 0 ? 'mr-[0.22em]' : ''
                    }`}
                  >
                    {word}
                  </motion.span>
                );
              })}

              {/* Hand-drawn orange SVG underline */}
              <svg
                aria-hidden="true"
                viewBox="0 0 220 14"
                fill="none"
                preserveAspectRatio="none"
                className="absolute -bottom-1 left-0 w-full h-2.5 sm:h-3 pointer-events-none overflow-visible"
              >
                <motion.path
                  d="M3 9.5C44 4.5 92 4 136 7C168 9 194 6 217 4.5"
                  stroke="#FF7A3D"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{
                    duration: 0.52,
                    delay: prefersReducedMotion ? 0 : 0.6,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
              </svg>
            </span>
          </h1>

          {/* Existing paragraph copy */}
          <motion.p
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.42,
              delay: prefersReducedMotion ? 0 : 0.6,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="text-[15px] sm:text-[15.5px] text-[#6B7B7D] leading-relaxed max-w-xl"
          >
            Student Connect helps you discover {APP_CONFIG.collegeName} students with matching
            skills, study goals, and hobbies outside your usual circle—without noisy feeds or hidden
            data tracking.
          </motion.p>

          {/* Split-flap departure board ticker */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.4,
              delay: prefersReducedMotion ? 0 : 0.72,
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            <SplitFlapTicker />
          </motion.div>
        </section>

        {/* 2. Right auth card (order 2 on mobile right after shortened hero; right column on desktop) */}
        <motion.section
          id="auth-card"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            type: 'spring',
            stiffness: 210,
            damping: 22,
            delay: prefersReducedMotion ? 0 : 0.88,
          }}
          className="scroll-mt-24 order-2 lg:col-span-6 lg:row-span-2 lg:self-center"
        >
          <div>
            {/* Restrained desktop 3D sheen tilt */}
            <motion.div
              onMouseMove={handleCardMouseMove}
              onMouseLeave={handleCardMouseLeave}
              style={
                prefersReducedMotion
                  ? undefined
                  : {
                      rotateX: tiltRotateX,
                      rotateY: tiltRotateY,
                      transformPerspective: 1000,
                    }
              }
              className="relative p-[1px] rounded-[25px] overflow-hidden shadow-[0_20px_44px_-12px_rgba(15,82,87,0.12),0_6px_18px_-6px_rgba(29,43,46,0.06)]"
            >
              {/* Subtle perimeter gradient hairline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[-70%] opacity-65"
                style={
                  prefersReducedMotion
                    ? {
                        background:
                          'linear-gradient(135deg, rgba(15,82,87,0.28), rgba(255,230,214,0.85), rgba(255,122,61,0.32))',
                      }
                    : undefined
                }
              >
                {!prefersReducedMotion && (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
                    className="w-full h-full"
                    style={{
                      background:
                        'conic-gradient(from 0deg, rgba(15,82,87,0.32), rgba(221,239,236,0.8), rgba(255,230,214,0.85), rgba(255,122,61,0.38), rgba(255,230,214,0.8), rgba(15,82,87,0.32))',
                    }}
                  />
                )}
              </div>

              {/* Inner white card */}
              <div className="relative bg-[#FFFFFF] rounded-[24px] p-6 sm:p-8">
                <div className="flex items-center justify-between gap-4 mb-6">
                  <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-[#1D2B2E]">
                    {mode === 'signup' ? 'Create student account' : 'Welcome back'}
                  </h2>

                  {/* Refined segmented tabs with spring indicator */}
                  <div
                    className="relative flex items-center gap-1 p-1 bg-[#F4EDE1]/90 border border-[#1D2B2E]/[0.06] rounded-xl"
                    role="tablist"
                    aria-label="Authentication mode"
                  >
                    {(['signup', 'signin'] as const).map((tabMode) => {
                      const active = mode === tabMode;
                      return (
                        <button
                          key={tabMode}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setMode(tabMode);
                            setErrorMessage('');
                            setInfoMessage('');
                          }}
                          className={`relative z-10 px-3.5 py-1.5 min-h-[34px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                            active ? 'text-[#0F5257]' : 'text-[#6B7B7D] hover:text-[#1D2B2E]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="auth-mode-pill"
                              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                              className="absolute inset-0 rounded-lg bg-[#FFFFFF] shadow-[0_1px_4px_rgba(29,43,46,0.08)] -z-10"
                            />
                          )}
                          {tabMode === 'signup' ? 'Sign up' : 'Sign in'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {sessionNotice && (
                  <div
                    role="status"
                    className="mb-4 rounded-xl bg-[#FFE6D6] border border-[#FF7A3D]/30 px-4 py-2.5 text-xs font-medium text-[#9A3A0E]"
                  >
                    {sessionNotice}
                  </div>
                )}

                {mode === 'signin' && !publicConfig.loginsEnabled && (
                  <div className="mb-4 rounded-xl bg-[#FFE6D6] border border-[#FF7A3D]/30 px-4 py-2.5 text-xs text-[#9A3A0E]">
                    Student logins are temporarily paused by the campus admin. Only the designated admin email can sign in.
                  </div>
                )}

                {mode === 'signup' && !publicConfig.signupsEnabled && (
                  <div className="mb-4 rounded-xl bg-[#FFE6D6] border border-[#FF7A3D]/30 px-4 py-2.5 text-xs text-[#9A3A0E]">
                    New student registrations are temporarily paused by the campus admin.
                  </div>
                )}

                {/* Cross-fading horizontal slide form container */}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.form
                    key={mode}
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, x: mode === 'signup' ? -12 : 12 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: 0, x: mode === 'signup' ? 12 : -12 }
                    }
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    onSubmit={handleSubmit}
                    className="space-y-4"
                    noValidate
                  >
                    <div>
                      <EditorialInput
                        id="campus-email"
                        type="email"
                        autoComplete="email"
                        required
                        leadingIcon="mail"
                        label={mode === 'signin' ? 'College or admin email' : 'College email'}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        onBlur={() => {
                          if (emailHasDomainMismatch) {
                            setEmailShakeKey((k) => k + 1);
                          }
                        }}
                        isValid={emailLooksValid}
                        hasError={emailHasDomainMismatch}
                        shakeKey={emailShakeKey}
                      />
                      <p className="mt-1.5 text-xs text-[#6B7B7D]">
                        {isRecognizedAdminEmail ? (
                          <span className="text-[#0F5257] font-medium">
                            Designated Campus Admin email recognized.
                          </span>
                        ) : (
                          <>
                            Restricted to verified{' '}
                            <span className="font-medium text-[#1D2B2E]">
                              @{APP_CONFIG.allowedEmailDomain}
                            </span>{' '}
                            {mode === 'signin' ? 'students or designated admin.' : 'addresses.'}
                            {emailHasDomainMismatch && (
                              <span className="text-[#B42318] font-medium ml-1">
                                Must end with @{APP_CONFIG.allowedEmailDomain}.
                              </span>
                            )}
                          </>
                        )}
                      </p>
                    </div>

                    <div>
                      <EditorialInput
                        id="campus-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        required
                        minLength={8}
                        leadingIcon="lock"
                        label="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        hasError={password.length > 0 && password.length < 8 && passwordShakeKey > 0}
                        shakeKey={passwordShakeKey}
                        rightSlot={
                          <PasswordEyeToggle
                            shown={showPassword}
                            onToggle={() => setShowPassword((prev) => !prev)}
                          />
                        }
                      />
                      {mode === 'signup' && <PasswordStrengthMeter password={password} />}
                    </div>

                    {mode === 'signup' && (
                      <ConsentCheckboxTile
                        checked={consentChecked}
                        onChange={setConsentChecked}
                        collegeName={APP_CONFIG.collegeName}
                      />
                    )}

                    {errorMessage && (
                      <motion.div
                        role="alert"
                        initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl bg-[#FFE6D6] border border-[#FF7A3D]/30 px-4 py-3 text-sm text-[#9A3A0E]"
                      >
                        {errorMessage}
                      </motion.div>
                    )}

                    {infoMessage && (
                      <motion.div
                        initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl bg-[#DDEFEC] border border-[#0F5257]/25 px-4 py-3 text-sm text-[#0F5257]"
                      >
                        {infoMessage}
                      </motion.div>
                    )}

                    <MagneticAuthButton
                      label={
                        mode === 'signup'
                          ? 'Create account & send verification'
                          : 'Sign in'
                      }
                      loading={loading}
                      mutedUntilConsent={mode === 'signup' && !consentChecked}
                    />
                  </motion.form>
                </AnimatePresence>
              </div>
            </motion.div>
          </div>

          {/* Trust line + Public Admin Contact Showcase under card */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.4,
              delay: prefersReducedMotion ? 0 : 1.15,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="mt-3.5 space-y-1.5 text-center"
          >
            <p className="flex items-center justify-center gap-1.5 text-xs text-[#6B7B7D]">
              <Lock className="w-3.5 h-3.5 text-[#0F5257]" strokeWidth={1.5} aria-hidden="true" />
              <span>Only verified @{APP_CONFIG.allowedEmailDomain} students</span>
            </p>
            {publicConfig.showcaseAdminEmail && publicConfig.publicAdminEmail && (
              <p className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#6B7B7D]">
                <a
                  href={`mailto:${publicConfig.publicAdminEmail}`}
                  className="inline-flex items-center gap-1.5 text-[#0F5257] hover:underline"
                >
                  <Mail className="w-3.5 h-3.5 text-[#FF7A3D]" strokeWidth={1.5} aria-hidden="true" />
                  <span>Campus Admin: {publicConfig.publicAdminEmail}</span>
                </a>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setEmail(publicConfig.publicAdminEmail);
                    setErrorMessage('');
                    setInfoMessage('');
                    window.setTimeout(() => {
                      document.getElementById('campus-password')?.focus();
                    }, 80);
                  }}
                  className="font-medium text-[#1D2B2E] hover:text-[#0F5257] underline underline-offset-2"
                >
                  Admin sign in
                </button>
              </p>
            )}
          </motion.div>
        </motion.section>

        {/* 3. Orbiting avatars & tags (order 3 mobile; lower-left desktop) */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{
            duration: 0.5,
            delay: prefersReducedMotion ? 0 : 0.8,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="order-3 lg:col-span-6 lg:col-start-1"
        >
          <CampusOrbit />
        </motion.section>

        {/* 4. Scroll Cue */}
        <div className="order-4 lg:col-span-12">
          <HeroScrollCue />
        </div>
          </div>
        </div>

        {/* Continuous animated editorial campus terms line */}
        <div className="mt-10 sm:mt-12">
          <CampusMarquee />
        </div>

        <div className="px-4 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">
            <section
              id="how-it-works"
              aria-label="How Student Connect works"
              className="scroll-mt-24 relative pt-12 sm:pt-16"
            >
              <ScrollReveal y={26} className="text-center max-w-xl mx-auto mb-8 sm:mb-10 space-y-2">
                <p className="text-xs font-display font-semibold tracking-wide text-[#C94E16]">
                  Three thoughtful steps
                </p>
                <h2 className="text-[26px] sm:text-[32px] font-semibold tracking-[-0.02em] text-[#0F5257]">
                  From shared interests to{' '}
                  <span className="font-editorial-italic font-medium text-[1.06em] text-[#FF7A3D]">
                    real campus coffee.
                  </span>
                </h2>
              </ScrollReveal>

              <div className="relative">
                {/* Desktop dashed connector track behind cards */}
                <motion.div
                  aria-hidden="true"
                  initial={prefersReducedMotion ? false : { opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true, amount: 'some', margin: '0px 0px -56px 0px' }}
                  transition={{ duration: 0.6, delay: prefersReducedMotion ? 0 : 0.15 }}
                  className="hidden md:block absolute left-[16%] right-[16%] top-1/2 -translate-y-1/2 h-4 pointer-events-none z-0"
                >
                  <svg viewBox="0 0 800 16" fill="none" className="w-full h-full overflow-visible">
                    <line
                      x1="0"
                      y1="8"
                      x2="800"
                      y2="8"
                      stroke="#0F5257"
                      strokeOpacity="0.18"
                      strokeWidth="1.75"
                      strokeDasharray="6 6"
                      strokeLinecap="round"
                    />
                    {!prefersReducedMotion && (
                      <motion.circle
                        cy="8"
                        r="4.5"
                        fill="#FF7A3D"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                        initial={{ cx: 0, opacity: 0 }}
                        animate={{
                          cx: [0, 400, 800],
                          opacity: [0, 1, 1, 0],
                        }}
                        transition={{
                          duration: 4.4,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                      />
                    )}
                  </svg>
                </motion.div>

                <ScrollStaggerGroup
                  stagger={0.1}
                  className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6"
                >
                  {STEP_CARDS.map((step) => {
                    const Icon = step.icon;
                    return (
                      <ScrollStaggerItem key={step.num} y={28}>
                        <motion.article
                          whileHover={
                            prefersReducedMotion
                              ? undefined
                              : {
                                  y: -4,
                                  transition: { type: 'spring', stiffness: 320, damping: 24 },
                                }
                          }
                          className="h-full group relative bg-[#FFFFFF] rounded-[22px] p-6 border border-[#1D2B2E]/[0.07] shadow-[0_10px_28px_-10px_rgba(29,43,46,0.07),0_2px_8px_-2px_rgba(15,82,87,0.04)] hover:border-[#0F5257]/20 hover:shadow-[0_18px_36px_-12px_rgba(15,82,87,0.12)] transition-all duration-300"
                        >
                          <div className="relative flex items-start justify-between mb-4">
                            {/* Large faded numeral behind icon */}
                            <span
                              aria-hidden="true"
                              className="absolute -top-1 left-2 font-display font-semibold text-[44px] leading-none text-[#0F5257]/[0.07] select-none pointer-events-none tabular-nums"
                            >
                              {step.num}
                            </span>

                            <div className="relative z-10 w-10 h-10 rounded-xl bg-[#DDEFEC]/75 border border-[#0F5257]/12 text-[#0F5257] flex items-center justify-center shadow-[0_1px_2px_rgba(15,82,87,0.06)] transition-colors duration-250 group-hover:bg-[#DDEFEC]">
                              <Icon className="w-[19px] h-[19px]" strokeWidth={1.5} aria-hidden="true" />
                            </div>
                          </div>

                          <h3 className="font-display font-semibold text-base text-[#1D2B2E]">
                            {step.title}
                          </h3>
                          <p className="mt-1.5 text-sm text-[#6B7B7D] leading-relaxed">
                            {step.description}
                          </p>
                        </motion.article>
                      </ScrollStaggerItem>
                    );
                  })}
                </ScrollStaggerGroup>
              </div>
        </section>

        {/* Lengthy scrollable editorial showcase sections */}
        <LandingSections onJumpToAuth={handleJumpToAuth} />
          </div>
        </div>
      </main>
    </div>
  );
}
