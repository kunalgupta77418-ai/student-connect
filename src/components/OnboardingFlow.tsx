import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Sparkles, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { APP_CONFIG } from '../lib/config';
import {
  BRANCH_OPTIONS,
  DEFAULT_VISIBILITY_SETTINGS,
  FREE_SLOT_CHIPS,
  GENDER_OPTIONS,
  HOBBY_CHIPS,
  INTEREST_CHIPS,
  LOOKING_FOR_OPTIONS,
  SKILL_CHIPS,
  YEAR_OPTIONS,
  formatYearLabel,
} from '../lib/campusData';
import type {
  ContactHandles,
  MatchCandidate,
  Profile,
  VisibilityLevel,
  VisibilitySettings,
} from '../types/database';
import { AVATAR_OPTIONS, StudentAvatar } from './Avatar';
import { VisibilityControl } from './VisibilityControl';

interface OnboardingFlowProps {
  profile: Profile;
  onProfileUpdated: (updated: Profile) => void;
  onFinishOnboarding: () => void;
  onCancelEdit?: () => void;
}

const TOTAL_STEPS = 10;

export function OnboardingFlow({
  profile,
  onProfileUpdated,
  onFinishOnboarding,
  onCancelEdit,
}: OnboardingFlowProps) {
  // Resume exactly where the student left off (clamped 1..11)
  const initialStep = Math.min(Math.max(profile.onboarding_step || 1, 1), TOTAL_STEPS + 1);
  const [step, setStep] = useState<number>(initialStep);
  const [direction, setDirection] = useState<1 | -1>(1);

  // Local form state initialized from saved profile
  const [name, setName] = useState(profile.name || '');
  const [avatarId, setAvatarId] = useState(profile.avatar_id || 'avatar_01');
  const [year, setYear] = useState<number | null>(profile.year ?? null);
  const [branch, setBranch] = useState(profile.branch || '');
  const [interests, setInterests] = useState<string[]>(profile.interests || []);
  const [hobbies, setHobbies] = useState<string[]>(profile.hobbies || []);
  const [skillsKnown, setSkillsKnown] = useState<string[]>(profile.skills_known || []);
  const [skillsWanted, setSkillsWanted] = useState<string[]>(profile.skills_wanted || []);
  const [lookingFor, setLookingFor] = useState<string[]>(profile.looking_for || []);
  const [freeSlots, setFreeSlots] = useState<string[]>(profile.free_slots || []);
  const [gender, setGender] = useState(profile.gender || '');
  const [contactHandles, setContactHandles] = useState<ContactHandles>(
    profile.contact_handles || {}
  );
  const [visibility, setVisibility] = useState<VisibilitySettings>({
    ...DEFAULT_VISIBILITY_SETTINGS,
    ...(profile.visibility_settings || {}),
  });

  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [previewMatches, setPreviewMatches] = useState<MatchCandidate[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);

  // Fetch top 3 match preview when reaching the completion reward screen (step 11)
  useEffect(() => {
    if (step !== TOTAL_STEPS + 1 || !supabase) return;
    let active = true;

    async function loadPreviewMatches() {
      if (!supabase) return;
      setLoadingMatches(true);
      try {
        const { data, error } = await supabase.rpc('get_match_candidates', { p_limit: 3 });
        if (!active) return;
        if (!error && Array.isArray(data)) {
          setPreviewMatches(data as MatchCandidate[]);
        } else {
          setPreviewMatches([]);
        }
      } finally {
        if (active) setLoadingMatches(false);
      }
    }

    loadPreviewMatches();

    return () => {
      active = false;
    };
  }, [step]);

  function toggleChip(list: string[], value: string, setter: (next: string[]) => void) {
    setErrorMsg('');
    if (list.includes(value)) {
      setter(list.filter((item) => item !== value));
    } else {
      setter([...list, value]);
    }
  }

  function updateFieldVisibility(
    field: keyof VisibilitySettings,
    nextLevel: VisibilityLevel
  ) {
    setVisibility((prev) => ({ ...prev, [field]: nextLevel }));
  }

  function sanitizeHandles(raw: ContactHandles): ContactHandles {
    const clean: ContactHandles = {};
    if (raw.whatsapp?.trim()) clean.whatsapp = raw.whatsapp.trim().slice(0, 40);
    if (raw.instagram?.trim()) clean.instagram = raw.instagram.trim().slice(0, 40);
    if (raw.linkedin?.trim()) clean.linkedin = raw.linkedin.trim().slice(0, 80);
    if (raw.discord?.trim()) clean.discord = raw.discord.trim().slice(0, 40);
    return clean;
  }

  async function saveStepToDatabase(nextStep: number, markComplete = false): Promise<boolean> {
    if (!supabase) return false;
    setSaving(true);
    setErrorMsg('');
    setSaveNote('');

    const payload = {
      name: name.trim(),
      avatar_id: avatarId,
      year,
      branch,
      interests,
      hobbies,
      skills_known: skillsKnown,
      skills_wanted: skillsWanted,
      looking_for: lookingFor,
      free_slots: freeSlots,
      gender: gender.trim(),
      contact_handles: sanitizeHandles(contactHandles),
      visibility_settings: visibility,
      onboarding_step: nextStep,
      onboarding_completed: markComplete ? true : profile.onboarding_completed,
    };

    try {
      const { data, error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', profile.id)
        .select('*')
        .single();

      if (error) {
        setErrorMsg('Could not save your progress. Please check your connection and try again.');
        return false;
      }

      onProfileUpdated(data as Profile);
      setSaveNote('Saved');
      return true;
    } finally {
      setSaving(false);
    }
  }

  function validateCurrentStep(): string | null {
    if (step === 1 && name.trim().length < 2) {
      return 'Please enter your first name or full name (at least 2 characters).';
    }
    if (step === 2 && !year) {
      return 'Please select your current year.';
    }
    if (step === 3 && !branch) {
      return 'Please pick your branch or department.';
    }
    if (step === 4 && interests.length === 0) {
      return 'Tap at least 1 interest so we can find students like you.';
    }
    if (step === 8 && lookingFor.length === 0) {
      return 'Select at least 1 option for what you are looking for.';
    }
    return null;
  }

  async function handleNext() {
    const validationError = validateCurrentStep();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    const nextStep = Math.min(step + 1, TOTAL_STEPS + 1);
    const isCompleting = step === TOTAL_STEPS;
    const saved = await saveStepToDatabase(nextStep, isCompleting);
    if (saved) {
      setDirection(1);
      setStep(nextStep);
    }
  }

  async function handleSkip() {
    const nextStep = Math.min(step + 1, TOTAL_STEPS + 1);
    const isCompleting = step === TOTAL_STEPS;
    const saved = await saveStepToDatabase(nextStep, isCompleting);
    if (saved) {
      setDirection(1);
      setStep(nextStep);
    }
  }

  async function handleBack() {
    if (step <= 1) return;
    const prevStep = step - 1;
    setDirection(-1);
    setErrorMsg('');
    setStep(prevStep);
    await saveStepToDatabase(prevStep, false);
  }

  const isOptionalStep = [5, 6, 7, 9, 10].includes(step);
  const progressPercent = Math.min((Math.min(step, TOTAL_STEPS) / TOTAL_STEPS) * 100, 100);

  // Reward Screen: First 3 Matches Preview
  if (step === TOTAL_STEPS + 1) {
    return (
      <div className="min-h-screen bg-canvas text-ink px-4 py-8 md:py-12">
        <div className="mx-auto max-w-2xl">
          <div className="bg-surface border border-border-warm rounded-3xl p-6 sm:p-8">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent mb-3">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Profile complete · {APP_CONFIG.collegeName}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-teal text-balance">
              Here are your first 3 matches, {name.trim() || 'friend'}
            </h1>
            <p className="mt-2 text-sm text-ink-muted leading-relaxed">
              Your answers are saved and your privacy settings are active. You can adjust who sees
              any field anytime in the Me tab.
            </p>

            <div className="mt-6 space-y-3">
              {loadingMatches ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-24 rounded-2xl bg-surface-muted border border-border-warm animate-pulse"
                    />
                  ))}
                </div>
              ) : previewMatches.length > 0 ? (
                previewMatches.map((candidate) => (
                  <div
                    key={candidate.id}
                    className="rounded-2xl bg-canvas border border-border-warm p-4 flex items-start gap-3.5"
                  >
                    <StudentAvatar avatarId={candidate.avatar_id} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display font-semibold text-base text-ink truncate">
                          {candidate.name}
                        </h2>
                        <span className="text-sm font-bold text-accent tabular-nums shrink-0">
                          {candidate.match_percent}% match
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {[formatYearLabel(candidate.year), candidate.branch]
                          .filter(Boolean)
                          .join(' · ') || APP_CONFIG.collegeName}
                      </p>
                      <p className="text-xs text-teal font-medium mt-1.5">
                        {candidate.match_reason}
                      </p>
                      {candidate.shared_tags.length > 0 && (
                        <p className="text-xs text-ink-muted mt-1.5">
                          Shared: {candidate.shared_tags.slice(0, 3).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl bg-surface-muted border border-border-warm p-6 text-center space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-teal-soft text-teal flex items-center justify-center mx-auto">
                    <Users className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h2 className="font-display font-semibold text-base text-ink">
                    You’re early on campus!
                  </h2>
                  <p className="text-sm text-ink-muted leading-relaxed">
                    No other students have finished onboarding yet. As soon as classmates join or
                    demo profiles are loaded, your top matches will appear right in the Matches tab.
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onFinishOnboarding}
              className="mt-6 w-full min-h-[48px] rounded-xl bg-teal text-white font-medium text-sm hover:bg-teal-dark transition-colors flex items-center justify-center gap-2"
            >
              Go to Matches
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-between px-4 py-6 md:py-10">
      <div className="mx-auto w-full max-w-xl">
        {/* Progress Header */}
        <header className="mb-6">
          <div className="flex items-center justify-between gap-4 mb-2.5">
            <div className="flex items-center gap-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={saving}
                  className="min-w-[44px] min-h-[44px] -ml-2 px-2 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center gap-1 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {saving ? (
                <span className="text-xs text-ink-muted">Saving...</span>
              ) : saveNote ? (
                <span className="text-xs text-teal font-medium inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  {saveNote}
                </span>
              ) : null}
              <span className="text-xs font-semibold text-ink tabular-nums">
                Step {step} of {TOTAL_STEPS}
              </span>
              {profile.onboarding_completed && onCancelEdit && (
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="text-xs font-medium text-ink-muted hover:text-ink underline underline-offset-4 min-h-[36px] px-1"
                >
                  Exit
                </button>
              )}
            </div>
          </div>

          <div
            className="w-full h-2 rounded-full bg-surface-muted overflow-hidden"
            role="progressbar"
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={TOTAL_STEPS}
          >
            <div
              className="h-full bg-teal rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </header>

        {/* Single-Question Card */}
        <div className="bg-surface border border-border-warm rounded-3xl p-6 sm:p-8 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: direction * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -20 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-5"
            >
              {/* STEP 1: Name & Illustrated Avatar */}
              {step === 1 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-accent">Required</span>
                    <VisibilityControl
                      compact
                      value={visibility.name}
                      onChange={(val) => updateFieldVisibility('name', val)}
                      disabledOptions={['only_me']}
                    />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-ink text-balance">
                      What should classmates call you?
                    </h1>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Pick an illustrated avatar too—no photo uploads needed.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="student-name" className="block text-sm font-medium text-ink mb-1.5">
                      Your name
                    </label>
                    <input
                      id="student-name"
                      type="text"
                      maxLength={80}
                      value={name}
                      onChange={(e) => {
                        setErrorMsg('');
                        setName(e.target.value);
                      }}
                      placeholder="e.g. Ananya Sharma"
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-canvas border border-border-warm text-base text-ink placeholder:text-ink-muted/60 focus:border-teal focus:outline-none"
                    />
                  </div>

                  <div>
                    <p className="text-sm font-medium text-ink mb-2.5">Choose your avatar</p>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                      {AVATAR_OPTIONS.map((opt) => {
                        const selected = avatarId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setAvatarId(opt.id)}
                            aria-label={`Select ${opt.label}`}
                            aria-pressed={selected}
                            className={`p-1.5 rounded-2xl border transition-all flex items-center justify-center min-h-[56px] ${
                              selected
                                ? 'border-teal ring-2 ring-teal/20 bg-teal-soft'
                                : 'border-border-warm bg-canvas hover:border-teal/40'
                            }`}
                          >
                            <StudentAvatar avatarId={opt.id} size="sm" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* STEP 2: Year */}
              {step === 2 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-accent">Required</span>
                    <VisibilityControl
                      compact
                      value={visibility.year}
                      onChange={(val) => updateFieldVisibility('year', val)}
                    />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-ink text-balance">
                      Which year are you in?
                    </h1>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Helps find peers in your batch or seniors to learn from.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {YEAR_OPTIONS.map((opt) => {
                      const active = year === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setErrorMsg('');
                            setYear(opt.value);
                          }}
                          aria-pressed={active}
                          className={`min-h-[48px] px-4 py-3 rounded-2xl border text-left text-sm font-medium transition-colors flex items-center justify-between ${
                            active
                              ? 'bg-teal text-white border-teal'
                              : 'bg-canvas text-ink border-border-warm hover:border-teal/50'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* STEP 3: Branch */}
              {step === 3 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-accent">Required</span>
                    <VisibilityControl
                      compact
                      value={visibility.branch}
                      onChange={(val) => updateFieldVisibility('branch', val)}
                    />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-ink text-balance">
                      What is your branch or program?
                    </h1>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      So we can connect you across departments at {APP_CONFIG.collegeName}.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {BRANCH_OPTIONS.map((opt) => {
                      const active = branch === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setErrorMsg('');
                            setBranch(opt);
                          }}
                          aria-pressed={active}
                          className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${
                            active
                              ? 'bg-teal text-white border-teal'
                              : 'bg-canvas text-ink border-border-warm hover:border-teal/50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* STEP 4: Interests (tappable chips) */}
              {step === 4 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-accent">
                      Required · Pick 1 or more ({interests.length} selected)
                    </span>
                    <VisibilityControl
                      compact
                      value={visibility.interests}
                      onChange={(val) => updateFieldVisibility('interests', val)}
                    />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-ink text-balance">
                      What topics spark your curiosity?
                    </h1>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Tap your interests—picking 3 or more gives noticeably better matches.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {INTEREST_CHIPS.map((chip) => {
                      const active = interests.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => toggleChip(interests, chip, setInterests)}
                          aria-pressed={active}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
                            active
                              ? 'bg-teal text-white border-teal'
                              : 'bg-canvas text-ink border-border-warm hover:border-teal/50'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* STEP 5: Hobbies (optional, tappable chips) */}
              {step === 5 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-ink-muted">
                      Optional ({hobbies.length} selected)
                    </span>
                    <VisibilityControl
                      compact
                      value={visibility.hobbies}
                      onChange={(val) => updateFieldVisibility('hobbies', val)}
                    />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-ink text-balance">
                      What do you enjoy outside classes?
                    </h1>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Great icebreakers when meeting someone on campus for the first time.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {HOBBY_CHIPS.map((chip) => {
                      const active = hobbies.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => toggleChip(hobbies, chip, setHobbies)}
                          aria-pressed={active}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
                            active
                              ? 'bg-accent text-white border-accent'
                              : 'bg-canvas text-ink border-border-warm hover:border-accent/50'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* STEP 6: Skills I know */}
              {step === 6 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-ink-muted">
                      Optional ({skillsKnown.length} selected)
                    </span>
                    <VisibilityControl
                      compact
                      value={visibility.skills_known}
                      onChange={(val) => updateFieldVisibility('skills_known', val)}
                    />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-ink text-balance">
                      Which skills do you already know?
                    </h1>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      We match people who want to learn these skills with you.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {SKILL_CHIPS.map((chip) => {
                      const active = skillsKnown.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => toggleChip(skillsKnown, chip, setSkillsKnown)}
                          aria-pressed={active}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
                            active
                              ? 'bg-teal text-white border-teal'
                              : 'bg-canvas text-ink border-border-warm hover:border-teal/50'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* STEP 7: Skills I want to learn */}
              {step === 7 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-ink-muted">
                      Optional ({skillsWanted.length} selected)
                    </span>
                    <VisibilityControl
                      compact
                      value={visibility.skills_wanted}
                      onChange={(val) => updateFieldVisibility('skills_wanted', val)}
                    />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-ink text-balance">
                      What skills do you want to learn?
                    </h1>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Skill swaps get the highest boost in your match score.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {SKILL_CHIPS.map((chip) => {
                      const active = skillsWanted.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => toggleChip(skillsWanted, chip, setSkillsWanted)}
                          aria-pressed={active}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
                            active
                              ? 'bg-accent text-white border-accent'
                              : 'bg-canvas text-ink border-border-warm hover:border-accent/50'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* STEP 8: What I'm looking for */}
              {step === 8 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-accent">Required</span>
                    <VisibilityControl
                      compact
                      value={visibility.looking_for}
                      onChange={(val) => updateFieldVisibility('looking_for', val)}
                    />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-ink text-balance">
                      What are you looking for on Student Connect?
                    </h1>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      You can pick more than one.
                    </p>
                  </div>
                  <div className="space-y-2.5">
                    {LOOKING_FOR_OPTIONS.map((opt) => {
                      const active = lookingFor.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => toggleChip(lookingFor, opt.value, setLookingFor)}
                          aria-pressed={active}
                          className={`w-full min-h-[56px] p-4 rounded-2xl border text-left transition-colors flex items-center justify-between gap-3 ${
                            active
                              ? 'bg-teal-soft border-teal text-ink'
                              : 'bg-canvas border-border-warm text-ink hover:border-teal/40'
                          }`}
                        >
                          <div>
                            <p className="font-display font-semibold text-sm text-ink">
                              {opt.title}
                            </p>
                            <p className="text-xs text-ink-muted mt-0.5">{opt.subtitle}</p>
                          </div>
                          <div
                            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                              active
                                ? 'bg-teal border-teal text-white'
                                : 'bg-surface border-border-warm'
                            }`}
                          >
                            {active && <Check className="w-4 h-4" aria-hidden="true" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* STEP 9: Free time slots */}
              {step === 9 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-ink-muted">
                      Optional ({freeSlots.length} selected)
                    </span>
                    <VisibilityControl
                      compact
                      value={visibility.free_slots}
                      onChange={(val) => updateFieldVisibility('free_slots', val)}
                    />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-ink text-balance">
                      When are you usually free on campus?
                    </h1>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Used only to match schedules for coffee, study sessions, and Meetup Roulette.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {FREE_SLOT_CHIPS.map((slot) => {
                      const active = freeSlots.includes(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => toggleChip(freeSlots, slot, setFreeSlots)}
                          aria-pressed={active}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
                            active
                              ? 'bg-teal text-white border-teal'
                              : 'bg-canvas text-ink border-border-warm hover:border-teal/50'
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* STEP 10: Gender (optional, hidden by default) + Contact handles for accepted matches */}
              {step === 10 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-ink-muted">
                      Optional · Hidden by default
                    </span>
                    <VisibilityControl
                      compact
                      value={visibility.gender}
                      onChange={(val) => updateFieldVisibility('gender', val)}
                    />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-ink text-balance">
                      Final optional details
                    </h1>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      Gender stays hidden (<strong>Only me</strong>) unless you choose otherwise,
                      and is never shown to non-matches.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {GENDER_OPTIONS.map((opt) => {
                      const active = gender === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setGender(active ? '' : opt)}
                          aria-pressed={active}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-sm font-medium transition-colors ${
                            active
                              ? 'bg-teal text-white border-teal'
                              : 'bg-canvas text-ink border-border-warm hover:border-teal/50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-4 border-t border-border-warm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-semibold text-ink">
                          Contact handles (only revealed after match acceptance)
                        </h2>
                        <p className="text-xs text-ink-muted">
                          Add at least one so accepted matches know how to meet up offline.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="WhatsApp (e.g. +91 98...)"
                        value={contactHandles.whatsapp || ''}
                        onChange={(e) =>
                          setContactHandles((prev) => ({ ...prev, whatsapp: e.target.value }))
                        }
                        className="min-h-[44px] px-3.5 rounded-xl bg-canvas border border-border-warm text-sm text-ink placeholder:text-ink-muted/60 focus:border-teal focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Instagram (e.g. @ananya.dev)"
                        value={contactHandles.instagram || ''}
                        onChange={(e) =>
                          setContactHandles((prev) => ({ ...prev, instagram: e.target.value }))
                        }
                        className="min-h-[44px] px-3.5 rounded-xl bg-canvas border border-border-warm text-sm text-ink placeholder:text-ink-muted/60 focus:border-teal focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="LinkedIn username or URL"
                        value={contactHandles.linkedin || ''}
                        onChange={(e) =>
                          setContactHandles((prev) => ({ ...prev, linkedin: e.target.value }))
                        }
                        className="min-h-[44px] px-3.5 rounded-xl bg-canvas border border-border-warm text-sm text-ink placeholder:text-ink-muted/60 focus:border-teal focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Discord (e.g. ananya#1234)"
                        value={contactHandles.discord || ''}
                        onChange={(e) =>
                          setContactHandles((prev) => ({ ...prev, discord: e.target.value }))
                        }
                        className="min-h-[44px] px-3.5 rounded-xl bg-canvas border border-border-warm text-sm text-ink placeholder:text-ink-muted/60 focus:border-teal focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          {errorMsg && (
            <div
              role="alert"
              className="mt-5 rounded-xl bg-accent-soft border border-accent/25 px-4 py-3 text-sm text-accent"
            >
              {errorMsg}
            </div>
          )}

          {/* Action Bar */}
          <div className="mt-7 pt-5 border-t border-border-warm flex items-center justify-between gap-3">
            {isOptionalStep ? (
              <button
                type="button"
                onClick={handleSkip}
                disabled={saving}
                className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
              >
                Skip for now
              </button>
            ) : (
              <span className="text-xs text-ink-muted">Progress saves automatically</span>
            )}

            <button
              type="button"
              onClick={handleNext}
              disabled={saving}
              className="min-h-[48px] px-6 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-dark transition-colors flex items-center gap-2 disabled:opacity-60 ml-auto"
            >
              <span>{step === TOTAL_STEPS ? 'See my first 3 matches' : 'Continue'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-ink-muted">
        Close anytime—your progress is saved step by step.
      </p>
    </div>
  );
}
