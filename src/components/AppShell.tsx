import { useState } from 'react';
import { BarChart3, CalendarDays, LogOut, Mail, Shield, UserRound, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { loadPublicConfig, usePublicConfig } from '../lib/config';
import type { AppTab, Profile } from '../types/database';
import { MatchesTab } from './MatchesTab';
import { MyDataTab } from './MyDataTab';
import { MeetupsTab } from './MeetupsTab';
import { InsightsTab } from './InsightsTab';
import { AdminTab } from './AdminTab';

interface AppShellProps {
  profile: Profile;
  initialTab?: AppTab;
  onProfileUpdated: (updated: Profile) => void;
  onReopenOnboarding: () => void;
}

export function AppShell({
  profile,
  initialTab = 'matches',
  onProfileUpdated,
  onReopenOnboarding,
}: AppShellProps) {
  const publicConfig = usePublicConfig();
  const [activeTab, setActiveTab] = useState<AppTab>(initialTab);
  const [signingOut, setSigningOut] = useState(false);

  const isAdminAllowed =
    profile.is_admin &&
    (!publicConfig.publicAdminEmail ||
      profile.email.toLowerCase() === publicConfig.publicAdminEmail);

  const navItems: { id: AppTab; label: string; icon: typeof Users }[] = [
    { id: 'matches', label: 'Matches', icon: Users },
    { id: 'meetups', label: 'Meetups', icon: CalendarDays },
    { id: 'insights', label: 'Insights', icon: BarChart3 },
    { id: 'me', label: 'Me', icon: UserRound },
  ];

  if (isAdminAllowed) {
    navItems.push({ id: 'admin', label: 'Admin', icon: Shield });
  }

  async function handleSignOut() {
    if (!supabase) return;
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink pb-24 md:pb-10 flex flex-col">
      {/* Optional Campus Admin Notice Banner */}
      {publicConfig.siteNotice && (
        <div className="bg-teal text-white text-xs text-center px-4 py-2 font-medium">
          {publicConfig.siteNotice}
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-border-warm">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="/"
            className="font-display text-lg font-bold tracking-tight text-teal whitespace-nowrap shrink-0"
          >
            Student Connect
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'text-teal underline underline-offset-8 decoration-2 decoration-accent'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="px-3.5 py-2 min-h-[40px] rounded-xl border border-border-warm text-xs font-medium text-ink hover:bg-surface-muted transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 md:py-10">
        {activeTab === 'matches' ? (
          <MatchesTab profile={profile} onEditProfile={onReopenOnboarding} />
        ) : activeTab === 'meetups' ? (
          <MeetupsTab profile={profile} />
        ) : activeTab === 'insights' ? (
          <InsightsTab profile={profile} onProfileUpdated={onProfileUpdated} />
        ) : activeTab === 'me' ? (
          <MyDataTab
            profile={profile}
            onProfileUpdated={onProfileUpdated}
            onEditProfile={onReopenOnboarding}
          />
        ) : activeTab === 'admin' && isAdminAllowed ? (
          <AdminTab
            onNavigateTab={(tab) => setActiveTab(tab)}
            onPreviewOnboarding={onReopenOnboarding}
            onConfigChanged={() => {
              loadPublicConfig();
            }}
          />
        ) : (
          <MatchesTab profile={profile} onEditProfile={onReopenOnboarding} />
        )}
      </main>

      {/* Public Campus Admin Contact Showcase */}
      {publicConfig.showcaseAdminEmail && publicConfig.publicAdminEmail && (
        <footer className="mx-auto w-full max-w-6xl px-4 sm:px-6 pt-4 pb-2 border-t border-border-warm flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            {publicConfig.collegeName} · Peer Discovery Platform
          </span>
          <a
            href={`mailto:${publicConfig.publicAdminEmail}`}
            className="inline-flex items-center gap-1.5 font-medium text-teal hover:underline"
          >
            <Mail className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Campus Admin: {publicConfig.publicAdminEmail}</span>
          </a>
        </footer>
      )}

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-md border-t border-border-warm pb-safe"
      >
        <div
          className={`grid h-16 items-center ${
            isAdminAllowed ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? 'text-teal' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`}
                  aria-hidden="true"
                />
                <span
                  className={`text-[11px] leading-none ${
                    isActive ? 'font-semibold text-teal' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
