import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { isSupabaseConfigured, loadPublicConfig } from './lib/config';
import { SetupGuide } from './components/SetupGuide';
import { AuthGate } from './components/AuthGate';
import { OnboardingFlow } from './components/OnboardingFlow';
import { AppShell } from './components/AppShell';
import { ThemeToggle } from './components/ThemeProvider';
import { CursorGlow, OrganicBackdrop, SkeletonCard } from './components/MotionPrimitives';
import type { Profile } from './types/database';

export default function App() {
  const configured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(configured);
  const [loadError, setLoadError] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(false);

  const checkSessionStatus = useCallback(async (accessToken: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/session/status', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      if (!res.ok) return true;
      const data = await res.json();
      if (data.forceLogout) {
        setSessionNotice(
          typeof data.reason === 'string' && data.reason
            ? data.reason
            : 'Your session was signed out by the campus administrator.'
        );
        await supabase?.auth.signOut();
        setSession(null);
        setProfile(null);
        setShowOnboarding(false);
        return false;
      }
      return true;
    } catch {
      return true;
    }
  }, []);

  const loadUserProfile = useCallback(async (userId: string, userEmail?: string, userMeta?: Record<string, unknown>) => {
    if (!supabase) return;
    setLoadError('');
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      setLoadError(
        'Could not load your profile. Make sure you ran supabase/schema.sql in your Supabase SQL Editor.'
      );
      setProfile(null);
      return;
    }

    // If the user existed in auth.users before schema.sql was run, create their profile row automatically
    if (!data && userEmail) {
      const consentAt =
        typeof userMeta?.consent_accepted_at === 'string'
          ? userMeta.consent_accepted_at
          : userMeta?.consent_accepted === true
            ? new Date().toISOString()
            : null;

      const { data: created, error: insertError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: userId,
            email: userEmail.toLowerCase(),
            consent_accepted_at: consentAt,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();

      if (!insertError && created) {
        const createdProfile = created as Profile;
        setProfile(createdProfile);
        if (!createdProfile.onboarding_completed && !createdProfile.is_admin) {
          setShowOnboarding(true);
        }
        return;
      }
    }

    const loaded = data as Profile | null;
    setProfile(loaded);
    if (loaded && !loaded.onboarding_completed && !loaded.is_admin) {
      setShowOnboarding(true);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const { data: sessionData, error } = await supabase.auth.getSession();
      if (error) {
        setLoadError(error.message);
        setSession(null);
        setProfile(null);
        return;
      }

      let activeSession = sessionData.session;
      if (activeSession) {
        // Fetch fresh user verification state from Supabase server instead of relying on stale JWT cache
        const { data: refreshed } = await supabase.auth.refreshSession();
        if (refreshed.session) {
          activeSession = refreshed.session;
        } else {
          const { data: userRes } = await supabase.auth.getUser();
          if (userRes.user) {
            activeSession = { ...activeSession, user: userRes.user };
          }
        }
      }

      setSession(activeSession);
      if (activeSession?.access_token) {
        const stillValid = await checkSessionStatus(activeSession.access_token);
        if (!stillValid) return;
      }

      if (activeSession?.user && activeSession.user.email_confirmed_at) {
        setSessionNotice('');
        await loadUserProfile(
          activeSession.user.id,
          activeSession.user.email,
          activeSession.user.user_metadata
        );
      } else {
        setProfile(null);
      }
    } finally {
      setLoading(false);
    }
  }, [checkSessionStatus, loadUserProfile]);

  useEffect(() => {
    loadPublicConfig();
    if (!supabase) return;

    refreshSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user && nextSession.user.email_confirmed_at) {
        setSessionNotice('');
        loadUserProfile(
          nextSession.user.id,
          nextSession.user.email,
          nextSession.user.user_metadata
        );
      } else {
        setProfile(null);
        setShowOnboarding(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadUserProfile, refreshSession]);

  // Periodic & focus check to enforce admin force-logout or login pause on active sessions
  useEffect(() => {
    if (!session?.access_token) return;
    const token = session.access_token;

    const runCheck = () => {
      checkSessionStatus(token);
    };

    const intervalId = window.setInterval(runCheck, 30_000);
    window.addEventListener('focus', runCheck);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', runCheck);
    };
  }, [checkSessionStatus, session?.access_token]);

  async function handleConfirmConsent() {
    if (!supabase || !session?.user) return;
    const { error } = await supabase
      .from('profiles')
      .update({ consent_accepted_at: new Date().toISOString() })
      .eq('id', session.user.id);

    if (!error) {
      await loadUserProfile(
        session.user.id,
        session.user.email,
        session.user.user_metadata
      );
    }
  }

  // 1. Show beginner setup guide if Supabase environment variables aren't configured yet
  if (!configured) {
    return <SetupGuide />;
  }

  // 2. Gentle shimmer skeleton loading state (never spinners)
  if (loading) {
    return (
      <div className="min-h-screen bg-canvas relative flex items-center justify-center px-4">
        <OrganicBackdrop />
        <div className="relative z-10 w-full max-w-md space-y-4">
          <SkeletonCard className="h-40" />
          <SkeletonCard className="h-28" />
        </div>
      </div>
    );
  }

  // 3. Database setup error state
  if (loadError) {
    return (
      <div className="min-h-screen bg-canvas relative flex items-center justify-center px-4">
        <OrganicBackdrop />
        <div className="relative z-10 max-w-md w-full bg-surface shadow-warm-md rounded-[28px] p-6 text-center space-y-4">
          <h1 className="text-xl font-bold text-ink">Database setup needed</h1>
          <p className="text-sm text-ink-muted leading-relaxed">{loadError}</p>
          <button
            type="button"
            onClick={refreshSession}
            className="min-h-[44px] px-5 rounded-full bg-teal text-white text-sm font-medium hover:bg-teal-dark transition-colors"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  let content = null;

  // 4. Auth & verification gate
  if (!session?.user || !session.user.email_confirmed_at) {
    content = (
      <AuthGate
        user={session?.user ?? null}
        profile={profile}
        sessionNotice={sessionNotice}
        onClearSessionNotice={() => setSessionNotice('')}
        onRefreshSession={refreshSession}
        onConsentConfirmed={handleConfirmConsent}
      />
    );
  } else if (!profile) {
    // 5. Waiting for profile row
    content = (
      <div className="min-h-screen bg-canvas flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-surface shadow-warm-md rounded-[28px] p-6 text-center space-y-4">
          <h1 className="text-xl font-bold text-ink">Finishing account setup...</h1>
          <p className="text-sm text-ink-muted">
            Your email is verified. Click below if your profile takes a moment to appear.
          </p>
          <button
            type="button"
            onClick={() =>
              loadUserProfile(
                session.user.id,
                session.user.email,
                session.user.user_metadata
              )
            }
            className="min-h-[44px] px-5 rounded-full bg-teal text-white text-sm font-medium hover:bg-teal-dark transition-colors"
          >
            Load my profile
          </button>
        </div>
      </div>
    );
  } else if (!profile.consent_accepted_at) {
    content = (
      <AuthGate
        user={session.user}
        profile={profile}
        sessionNotice={sessionNotice}
        onClearSessionNotice={() => setSessionNotice('')}
        onRefreshSession={refreshSession}
        onConsentConfirmed={handleConfirmConsent}
      />
    );
  } else if (profile.is_suspended) {
    // 6. Suspended account gate
    content = (
      <div className="min-h-screen bg-canvas flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-surface shadow-warm-md rounded-[28px] p-6 space-y-4 text-center">
          <h1 className="text-xl font-bold text-accent">Account suspended</h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            Your Student Connect account has been suspended by the campus administrator. Please
            contact your campus coordinator if you believe this is a mistake.
          </p>
          <button
            type="button"
            onClick={() => supabase?.auth.signOut()}
            className="min-h-[44px] px-5 rounded-full bg-surface-muted text-ink text-sm font-medium hover:bg-border-warm transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  } else if ((!profile.onboarding_completed && !profile.is_admin) || showOnboarding) {
    // 7. Guided 10-step Onboarding Flow
    content = (
      <OnboardingFlow
        profile={profile}
        onProfileUpdated={(updated) => setProfile(updated)}
        onFinishOnboarding={() => setShowOnboarding(false)}
        onCancelEdit={
          profile.onboarding_completed || profile.is_admin
            ? () => setShowOnboarding(false)
            : undefined
        }
      />
    );
  } else {
    // 8. Authenticated & Onboarded App Shell (Admin opens straight into Admin Dashboard)
    content = (
      <AppShell
        profile={profile}
        initialTab={profile.is_admin ? 'admin' : 'matches'}
        onProfileUpdated={(updated) => setProfile(updated)}
        onReopenOnboarding={() => {
          setProfile((prev) => (prev ? { ...prev, onboarding_step: 1 } : prev));
          setShowOnboarding(true);
        }}
      />
    );
  }

  const isAuthScreen =
    !session?.user ||
    !session.user.email_confirmed_at ||
    Boolean(profile && !profile.consent_accepted_at);

  return (
    <div className="relative min-h-screen bg-canvas text-ink">
      {!isAuthScreen && <OrganicBackdrop />}
      <CursorGlow />
      {!isAuthScreen && (
        <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40">
          <ThemeToggle />
        </div>
      )}
      <div className="relative z-10">{content}</div>
    </div>
  );
}
