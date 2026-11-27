import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  Flag,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  MapPin,
  Play,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getCurrentWeekKey } from '../lib/weekKey';
import { formatYearLabel } from '../lib/campusData';
import type {
  AdminMeetupGroupDetail,
  AdminOverviewData,
  AdminReportItem,
  AdminStudentSummary,
  AppTab,
  SiteSettings,
} from '../types/database';

interface AdminTabProps {
  onNavigateTab?: (tab: AppTab) => void;
  onPreviewOnboarding?: () => void;
  onConfigChanged?: () => void;
}

type AdminSectionTab = 'overview' | 'users' | 'settings' | 'meetups';
type UserFilter = 'all' | 'verified' | 'pending' | 'suspended' | 'real' | 'seed';

function formatShortDate(iso?: string | null): string {
  if (!iso) return 'Never';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return 'Never';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(parsed));
}

export function AdminTab({
  onNavigateTab,
  onPreviewOnboarding,
  onConfigChanged,
}: AdminTabProps) {
  const weekKey = getCurrentWeekKey();

  const [section, setSection] = useState<AdminSectionTab>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>({
    adminEmail: '',
    loginsEnabled: true,
    signupsEnabled: true,
    showcaseAdminEmail: true,
    siteNotice: '',
    forceLogoutAllAt: null,
  });
  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [students, setStudents] = useState<AdminStudentSummary[]>([]);
  const [meetupStats, setMeetupStats] = useState({
    weekKey,
    optedInCount: 0,
    ungroupedCount: 0,
    groupCount: 0,
  });
  const [meetupGroups, setMeetupGroups] = useState<AdminMeetupGroupDetail[]>([]);
  const [featureStats, setFeatureStats] = useState<AdminOverviewData['featureStats']>({
    totalUsers: 0,
    verifiedUsers: 0,
    unverifiedUsers: 0,
    onboardedUsers: 0,
    realUsers: 0,
    seedUsers: 0,
    suspendedUsers: 0,
    insightsOptInCount: 0,
    connectionsTotal: 0,
    connectionsPending: 0,
    connectionsAccepted: 0,
    blocksCount: 0,
    openReportsCount: 0,
  });

  // Form draft for settings tab
  const [draftAdminEmail, setDraftAdminEmail] = useState('');
  const [draftLoginsEnabled, setDraftLoginsEnabled] = useState(true);
  const [draftSignupsEnabled, setDraftSignupsEnabled] = useState(true);
  const [draftShowcaseEmail, setDraftShowcaseEmail] = useState(true);
  const [draftSiteNotice, setDraftSiteNotice] = useState('');

  // Directory filtering & inline actions
  const [searchQuery, setSearchQuery] = useState('');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [runningGrouping, setRunningGrouping] = useState(false);
  const [forcingAllLogout, setForcingAllLogout] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  async function getAuthHeader(): Promise<Record<string, string>> {
    if (!supabase) return {};
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
  }

  const loadOverview = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg('');

      try {
        const headers = await getAuthHeader();
        const res = await fetch(`/api/admin/overview?weekKey=${encodeURIComponent(weekKey)}`, {
          headers,
          cache: 'no-store',
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || 'Could not load admin dashboard.');
          return;
        }

        const typed = data as AdminOverviewData;
        setReports(typed.reports || []);
        setStudents(typed.students || []);
        if (typed.meetupStats) setMeetupStats(typed.meetupStats);
        setMeetupGroups(typed.meetupGroups || []);
        if (typed.featureStats) setFeatureStats(typed.featureStats);
        if (typed.siteSettings) {
          setSiteSettings(typed.siteSettings);
          setDraftAdminEmail(typed.siteSettings.adminEmail || '');
          setDraftLoginsEnabled(typed.siteSettings.loginsEnabled);
          setDraftSignupsEnabled(typed.siteSettings.signupsEnabled);
          setDraftShowcaseEmail(typed.siteSettings.showcaseAdminEmail);
          setDraftSiteNotice(typed.siteSettings.siteNotice || '');
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin overview.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [weekKey]
  );

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  function flashCopy(key: string, text: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }

  async function handleSaveSettings(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setSavingSettings(true);
    setErrorMsg('');
    setFeedback('');

    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          adminEmail: draftAdminEmail.trim().toLowerCase(),
          loginsEnabled: draftLoginsEnabled,
          signupsEnabled: draftSignupsEnabled,
          showcaseAdminEmail: draftShowcaseEmail,
          siteNotice: draftSiteNotice.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to save website settings.');
        return;
      }

      setFeedback('Website access controls and admin showcase settings saved.');
      onConfigChanged?.();
      await loadOverview(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleForceLogoutAll() {
    setForcingAllLogout(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/admin/force-logout-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not force logout students.');
        return;
      }
      setConfirmLogoutAll(false);
      setFeedback(`Signed out ${data.count ?? 0} active student session(s).`);
      await loadOverview(true);
    } finally {
      setForcingAllLogout(false);
    }
  }

  async function handleForceLogoutUser(student: AdminStudentSummary) {
    setBusyId(`logout:${student.id}`);
    setErrorMsg('');
    setFeedback('');
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/admin/user/force-logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ targetUserId: student.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not sign out user.');
        return;
      }
      setFeedback(`Forced session sign-out for ${student.email}.`);
      await loadOverview(true);
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmUserEmail(student: AdminStudentSummary) {
    setBusyId(`confirm:${student.id}`);
    setErrorMsg('');
    setFeedback('');
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/admin/user/confirm-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ targetUserId: student.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not confirm email.');
        return;
      }
      setFeedback(`Email manually verified for ${student.email}.`);
      await loadOverview(true);
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleSuspend(targetUserId: string, suspend: boolean, emailLabel?: string) {
    setBusyId(`suspend:${targetUserId}`);
    setErrorMsg('');
    setFeedback('');
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/admin/suspend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ targetUserId, suspend }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not update account status.');
        return;
      }
      setFeedback(
        suspend
          ? `Account suspended${emailLabel ? ` (${emailLabel})` : ''}.`
          : `Account reactivated${emailLabel ? ` (${emailLabel})` : ''}.`
      );
      await loadOverview(true);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteUser(student: AdminStudentSummary) {
    setBusyId(`delete:${student.id}`);
    setErrorMsg('');
    setFeedback('');
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/admin/user/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ targetUserId: student.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not delete user account.');
        return;
      }
      setConfirmDeleteUserId(null);
      setFeedback(`Deleted account and records for ${student.email}.`);
      await loadOverview(true);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRunMeetups() {
    setRunningGrouping(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/admin/run-meetups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ weekKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to run meetup grouping.');
        return;
      }
      setFeedback(data.message);
      await loadOverview(true);
    } finally {
      setRunningGrouping(false);
    }
  }

  async function handleReportStatus(reportId: string, status: 'resolved' | 'dismissed') {
    setBusyId(`report:${reportId}`);
    setErrorMsg('');
    setFeedback('');
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/admin/reports/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ reportId, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not update report.');
        return;
      }
      setFeedback(`Report marked ${status}.`);
      await loadOverview(true);
    } finally {
      setBusyId(null);
    }
  }

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (userFilter === 'verified' && !s.email_confirmed_at) return false;
      if (userFilter === 'pending' && Boolean(s.email_confirmed_at)) return false;
      if (userFilter === 'suspended' && !s.is_suspended) return false;
      if (userFilter === 'real' && s.is_seed) return false;
      if (userFilter === 'seed' && !s.is_seed) return false;

      if (!q) return true;
      return (
        s.email.toLowerCase().includes(q) ||
        (s.name || '').toLowerCase().includes(q) ||
        (s.branch || '').toLowerCase().includes(q)
      );
    });
  }, [searchQuery, students, userFilter]);

  function handleExportCsv() {
    const headers = [
      'Email',
      'Name',
      'Role',
      'Email Verified',
      'Onboarding Completed',
      'Year',
      'Branch',
      'Suspended',
      'Last Sign In',
    ];
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = filteredStudents.map((s) => [
      s.email,
      s.name || 'Incomplete',
      s.is_admin ? 'Admin' : s.is_seed ? 'Demo Seed' : 'Student',
      s.email_confirmed_at ? 'Yes' : 'Pending',
      s.onboarding_completed ? 'Yes' : `Step ${s.onboarding_step ?? 1}/10`,
      s.year ? String(s.year) : '',
      s.branch || '',
      s.is_suspended ? 'Suspended' : 'Active',
      s.last_sign_in_at || '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `student-connect-users-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const openReports = reports.filter((r) => r.status === 'open');
  const allVisibleEmails = filteredStudents.map((s) => s.email).join(', ');

  const websiteFeatures = [
    {
      id: 'auth',
      title: 'Campus Auth & Personal Admin Login',
      icon: KeyRound,
      status: siteSettings.loginsEnabled ? 'Logins Active' : 'Logins Paused',
      statusTone: siteSettings.loginsEnabled ? 'teal' : 'accent',
      metric: `${featureStats.verifiedUsers}/${featureStats.totalUsers} verified`,
      description:
        'Students verify via @jecrcu.edu.in while the single designated admin signs in directly with their personal email ID.',
      actionLabel: 'Manage logins',
      onAction: () => setSection('settings'),
    },
    {
      id: 'showcase',
      title: 'Public Admin Email Showcase',
      icon: Mail,
      status: siteSettings.showcaseAdminEmail ? 'Showcased Publicly' : 'Hidden',
      statusTone: siteSettings.showcaseAdminEmail ? 'teal' : 'muted',
      metric: siteSettings.adminEmail || 'Not set',
      description:
        'Displays the active campus admin email on the landing footer, sign-in card, and authenticated navigation footer.',
      actionLabel: 'Edit showcase',
      onAction: () => setSection('settings'),
    },
    {
      id: 'onboarding',
      title: '10-Step Guided Profile Onboarding',
      icon: Sparkles,
      status: 'Live',
      statusTone: 'teal',
      metric: `${featureStats.onboardedUsers}/${featureStats.totalUsers} completed`,
      description:
        'Collects academic year, branch, interests, hobbies, skill exchange pairs, free campus slots, and field-level privacy.',
      actionLabel: 'Preview flow',
      onAction: () => onPreviewOnboarding?.(),
    },
    {
      id: 'matching',
      title: 'Compatibility Peer Matching & Requests',
      icon: Users,
      status: 'Live',
      statusTone: 'teal',
      metric: `${featureStats.connectionsTotal} requests (${featureStats.connectionsAccepted} accepted)`,
      description:
        'Scores campus peers on skill swaps, shared interests, hobbies, and goals with mutual-acceptance contact reveal.',
      actionLabel: 'Open Matches',
      onAction: () => onNavigateTab?.('matches'),
    },
    {
      id: 'meetups',
      title: 'Weekly Meetup Roulette (3–4 Groups)',
      icon: CalendarDays,
      status: `${meetupStats.groupCount} groups`,
      statusTone: 'teal',
      metric: `${meetupStats.optedInCount} opted in · ${meetupStats.ungroupedCount} waiting`,
      description:
        'Pairs compatible opted-in students with overlapping free slots at safe public JECRC University spots.',
      actionLabel: 'Inspect Meetups',
      onAction: () => setSection('meetups'),
    },
    {
      id: 'insights',
      title: 'Anonymized Campus Insights',
      icon: BarChart3,
      status: 'Privacy-gated',
      statusTone: 'teal',
      metric: `${featureStats.insightsOptInCount} opted-in students`,
      description:
        'Aggregates year distribution, branch interests, and top offered vs. wanted skills when enough peers opt in.',
      actionLabel: 'Open Insights',
      onAction: () => onNavigateTab?.('insights'),
    },
    {
      id: 'privacy',
      title: 'Granular Visibility, Export & Self-Delete',
      icon: Database,
      status: 'Student-owned',
      statusTone: 'teal',
      metric: `${featureStats.blocksCount} active user blocks`,
      description:
        'Per-field visibility controls (Only me / Matches / Everyone), JSON data download, and full account deletion.',
      actionLabel: 'Open My Data',
      onAction: () => onNavigateTab?.('me'),
    },
    {
      id: 'moderation',
      title: 'User Directory, Reports & Session Control',
      icon: Shield,
      status: openReports.length > 0 ? `${openReports.length} open reports` : 'All clear',
      statusTone: openReports.length > 0 ? 'accent' : 'teal',
      metric: `${featureStats.suspendedUsers} suspended · ${featureStats.realUsers} real`,
      description:
        'Inspect every user email, confirm emails manually, force sign-outs immediately, suspend logins, or resolve reports.',
      actionLabel: 'Open Users & Mails',
      onAction: () => setSection('users'),
    },
  ] as const;

  const sectionTabs: { id: AdminSectionTab; label: string; badge?: string }[] = [
    { id: 'overview', label: 'Features & Overview' },
    {
      id: 'users',
      label: 'Users & Emails',
      badge: String(students.length),
    },
    { id: 'settings', label: 'Website, Logins & Admin' },
    {
      id: 'meetups',
      label: 'Meetups & Reports',
      badge: openReports.length > 0 ? `${openReports.length} open` : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent-ink">
            <ShieldCheck className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>Single-Admin Control Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Website, Logins & Feature Showcase
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-teal" strokeWidth={1.5} aria-hidden="true" />
              Active Admin:{' '}
              <strong className="font-semibold text-ink">
                {siteSettings.adminEmail || 'Not configured'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                siteSettings.showcaseAdminEmail ? 'text-teal-ink' : 'text-ink-muted'
              }`}
            >
              {siteSettings.showcaseAdminEmail ? (
                <>
                  <Eye className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Email showcased to anyone
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Email hidden from public
                </>
              )}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!confirmLogoutAll ? (
            <button
              type="button"
              onClick={() => setConfirmLogoutAll(true)}
              disabled={loading || forcingAllLogout}
              className="min-h-[42px] px-4 rounded-xl border border-accent/35 bg-accent-soft/60 text-xs font-semibold text-accent-ink hover:bg-accent-soft transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Force logout all students
            </button>
          ) : (
            <div className="flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-soft px-2.5 py-1.5">
              <span className="text-xs font-medium text-accent-ink px-1">
                Sign out all students?
              </span>
              <button
                type="button"
                onClick={handleForceLogoutAll}
                disabled={forcingAllLogout}
                className="min-h-[32px] px-3 rounded-lg bg-accent text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap"
              >
                {forcingAllLogout ? 'Signing out...' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmLogoutAll(false)}
                disabled={forcingAllLogout}
                className="min-h-[32px] px-2.5 rounded-lg text-xs font-medium text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => loadOverview(true)}
            disabled={loading || refreshing}
            className="min-h-[42px] px-4 rounded-xl border border-border-warm bg-surface text-xs font-medium text-ink hover:bg-surface-muted transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-teal ${refreshing ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Feedback & Errors */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-accent-soft border border-accent/25 px-4 py-3 text-sm text-accent-ink flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-accent" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {feedback && (
        <div className="rounded-2xl bg-teal-soft border border-teal/20 px-4 py-3 text-sm text-teal-ink flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-teal" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* KPI Strip */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-24 rounded-2xl border border-border-warm skeleton-shimmer"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-surface border border-border-warm rounded-2xl p-4">
            <p className="text-xs font-medium text-ink-muted">Total Users & Emails</p>
            <p className="mt-1.5 text-2xl font-bold text-ink tabular-nums">
              {featureStats.totalUsers}
            </p>
            <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
              {featureStats.realUsers} real · {featureStats.seedUsers} demo seed
            </p>
          </div>

          <div className="bg-surface border border-border-warm rounded-2xl p-4">
            <p className="text-xs font-medium text-ink-muted">Verified & Onboarded</p>
            <p className="mt-1.5 text-2xl font-bold text-teal-ink tabular-nums">
              {featureStats.verifiedUsers}
            </p>
            <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
              {featureStats.onboardedUsers} onboarded · {featureStats.unverifiedUsers} pending
            </p>
          </div>

          <div className="bg-surface border border-border-warm rounded-2xl p-4">
            <p className="text-xs font-medium text-ink-muted">Connections & Swaps</p>
            <p className="mt-1.5 text-2xl font-bold text-ink tabular-nums">
              {featureStats.connectionsTotal}
            </p>
            <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
              {featureStats.connectionsAccepted} accepted · {featureStats.connectionsPending} pending
            </p>
          </div>

          <div className="bg-surface border border-border-warm rounded-2xl p-4">
            <p className="text-xs font-medium text-ink-muted">Website & Safety Status</p>
            <p className="mt-1.5 text-2xl font-bold text-ink tabular-nums">
              {meetupStats.groupCount}{' '}
              <span className="text-sm font-medium text-ink-muted">meetups</span>
            </p>
            <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
              {openReports.length} open reports · {featureStats.suspendedUsers} suspended
            </p>
          </div>
        </div>
      )}

      {/* Segmented Sub-Navigation */}
      <div
        role="tablist"
        aria-label="Admin console sections"
        className="flex flex-wrap items-center gap-2 border-b border-border-warm pb-3"
      >
        {sectionTabs.map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(tab.id)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-teal text-white'
                  : 'bg-surface border border-border-warm text-ink-muted hover:text-ink hover:bg-surface-muted'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Loading Body Skeleton */}
      {loading ? (
        <div className="space-y-4">
          <div className="h-44 rounded-2xl border border-border-warm skeleton-shimmer" />
          <div className="h-64 rounded-2xl border border-border-warm skeleton-shimmer" />
        </div>
      ) : section === 'overview' ? (
        /* ================================================================
           TAB 1: FEATURES & WEBSITE OVERVIEW
           ================================================================ */
        <div className="space-y-6">
          {/* Quick Status Banner for Public Showcase & Auth Gate */}
          <section className="bg-surface border border-border-warm rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    siteSettings.loginsEnabled
                      ? 'bg-teal-soft text-teal-ink'
                      : 'bg-accent-soft text-accent-ink'
                  }`}
                >
                  <Globe className="w-3 h-3" aria-hidden="true" />
                  {siteSettings.loginsEnabled ? 'Student Logins Open' : 'Student Logins Paused'}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    siteSettings.signupsEnabled
                      ? 'bg-teal-soft text-teal-ink'
                      : 'bg-accent-soft text-accent-ink'
                  }`}
                >
                  <UserPlus className="w-3 h-3" aria-hidden="true" />
                  {siteSettings.signupsEnabled ? 'Sign-ups Open' : 'Sign-ups Paused'}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-surface-muted text-ink">
                  <Mail className="w-3 h-3 text-teal" aria-hidden="true" />
                  Public Showcase: {siteSettings.showcaseAdminEmail ? siteSettings.adminEmail : 'Off'}
                </span>
              </div>
              <p className="text-xs text-ink-muted pt-1">
                Every core feature of Student Connect is wired to live campus data below. Jump into
                any tool or inspect registered student emails directly.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSection('settings')}
              className="min-h-[40px] px-4 rounded-xl bg-teal text-white text-xs font-semibold hover:bg-teal-dark transition-colors whitespace-nowrap shrink-0"
            >
              Configure website & admin
            </button>
          </section>

          {/* 8-Feature Showcase Grid */}
          <section aria-label="Complete website feature showcase" className="grid sm:grid-cols-2 gap-4">
            {websiteFeatures.map((feat) => {
              const Icon = feat.icon;
              const badgeClass =
                feat.statusTone === 'accent'
                  ? 'bg-accent-soft text-accent-ink'
                  : feat.statusTone === 'muted'
                    ? 'bg-surface-muted text-ink-muted'
                    : 'bg-teal-soft text-teal-ink';
              return (
                <div
                  key={feat.id}
                  className="bg-surface border border-border-warm rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-teal-soft text-teal flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-sm font-bold text-ink leading-snug">
                            {feat.title}
                          </h2>
                          <p className="text-xs text-ink-muted truncate tabular-nums">
                            {feat.metric}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${badgeClass}`}
                      >
                        {feat.status}
                      </span>
                    </div>

                    <p className="text-xs text-ink-muted leading-relaxed">{feat.description}</p>
                  </div>

                  <div className="flex items-center justify-end pt-1 border-t border-border-warm/60">
                    <button
                      type="button"
                      onClick={feat.onAction}
                      className="min-h-[34px] px-3 rounded-lg text-xs font-semibold text-teal-ink hover:bg-teal-soft/70 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>{feat.actionLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </section>

          {/* User Emails Showcase Preview */}
          <section className="bg-surface border border-border-warm rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-border-warm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-ink flex items-center gap-2">
                  <MailCheck className="w-4 h-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
                  Registered User Emails ({students.length})
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Recent campus & personal emails across Supabase Auth and student profiles.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => flashCopy('all-emails-preview', students.map((s) => s.email).join(', '))}
                  disabled={students.length === 0}
                  className="min-h-[38px] px-3 rounded-xl border border-border-warm text-xs font-medium text-ink hover:bg-surface-muted transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {copiedKey === 'all-emails-preview' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-teal" aria-hidden="true" />
                      Copied all
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                      Copy all emails
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSection('users')}
                  className="min-h-[38px] px-3.5 rounded-xl bg-teal text-white text-xs font-semibold hover:bg-teal-dark transition-colors whitespace-nowrap"
                >
                  Open full directory
                </button>
              </div>
            </div>

            {students.length === 0 ? (
              <div className="p-6 text-sm text-ink-muted">No registered users found yet.</div>
            ) : (
              <div className="divide-y divide-border-warm">
                {students.slice(0, 6).map((s) => (
                  <div
                    key={s.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <span className="text-sm font-semibold text-ink truncate">
                        {s.email}
                      </span>
                      {s.is_admin && (
                        <span className="px-2 py-0.5 rounded-md bg-teal-soft text-teal-ink text-[11px] font-semibold">
                          Admin
                        </span>
                      )}
                      {s.email_confirmed_at ? (
                        <span className="px-2 py-0.5 rounded-md bg-teal-soft/70 text-teal-ink text-[11px] font-medium">
                          Verified
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-accent-soft text-accent-ink text-[11px] font-medium">
                          Unverified
                        </span>
                      )}
                      {s.is_suspended && (
                        <span className="px-2 py-0.5 rounded-md bg-accent-soft text-accent-ink text-[11px] font-semibold">
                          Suspended
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-ink-muted shrink-0">
                      <span className="truncate max-w-[200px]">
                        {[s.name || 'No name yet', formatYearLabel(s.year), s.branch]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      <button
                        type="button"
                        onClick={() => flashCopy(`preview:${s.id}`, s.email)}
                        className="p-1.5 rounded-lg hover:bg-surface-muted text-ink-muted hover:text-ink transition-colors"
                        aria-label={`Copy ${s.email}`}
                      >
                        {copiedKey === `preview:${s.id}` ? (
                          <Check className="w-3.5 h-3.5 text-teal" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : section === 'users' ? (
        /* ================================================================
           TAB 2: FULL USER & EMAIL DIRECTORY + SESSION / ACCOUNT ACTIONS
           ================================================================ */
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-surface border border-border-warm rounded-2xl p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by user email, name, or branch..."
                  className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border border-border-warm bg-canvas text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-teal"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => flashCopy('filtered-emails', allVisibleEmails)}
                  disabled={filteredStudents.length === 0}
                  className="min-h-[40px] px-3.5 rounded-xl border border-border-warm text-xs font-medium text-ink hover:bg-surface-muted transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  {copiedKey === 'filtered-emails' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-teal" aria-hidden="true" />
                      Copied ({filteredStudents.length})
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                      Copy visible emails ({filteredStudents.length})
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filteredStudents.length === 0}
                  className="min-h-[40px] px-3.5 rounded-xl bg-teal text-white text-xs font-semibold hover:bg-teal-dark transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export CSV
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${students.length})` },
                  { id: 'verified', label: `Verified (${featureStats.verifiedUsers})` },
                  { id: 'pending', label: `Unverified (${featureStats.unverifiedUsers})` },
                  { id: 'suspended', label: `Suspended (${featureStats.suspendedUsers})` },
                  { id: 'real', label: `Real Accounts (${featureStats.realUsers})` },
                  { id: 'seed', label: `Demo Seed (${featureStats.seedUsers})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUserFilter(f.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                    userFilter === f.id
                      ? 'bg-teal-soft text-teal-ink font-semibold'
                      : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Directory Rows */}
          <section className="bg-surface border border-border-warm rounded-2xl overflow-hidden">
            {filteredStudents.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-muted">
                No user accounts match the current search or filter.
              </div>
            ) : (
              <div className="divide-y divide-border-warm">
                {filteredStudents.map((student) => {
                  const isDeletingConfirm = confirmDeleteUserId === student.id;
                  return (
                    <div
                      key={student.id}
                      className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-ink break-all">
                            {student.email}
                          </span>
                          {student.is_admin && (
                            <span className="px-2 py-0.5 rounded-md bg-teal text-white text-[11px] font-semibold">
                              Single Admin
                            </span>
                          )}
                          {student.is_seed && (
                            <span className="px-2 py-0.5 rounded-md bg-surface-muted text-ink-muted text-[11px] font-medium">
                              Demo Seed
                            </span>
                          )}
                          {student.email_confirmed_at ? (
                            <span className="px-2 py-0.5 rounded-md bg-teal-soft text-teal-ink text-[11px] font-medium">
                              Email verified
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-accent-soft text-accent-ink text-[11px] font-medium">
                              Email pending
                            </span>
                          )}
                          {student.is_suspended && (
                            <span className="px-2 py-0.5 rounded-md bg-accent text-white text-[11px] font-semibold">
                              Suspended
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-ink">
                          <span className="font-medium">
                            {student.name || 'Incomplete profile'}
                          </span>
                          {(student.year || student.branch) && (
                            <span className="text-ink-muted">
                              {' '}
                              · {[formatYearLabel(student.year), student.branch].filter(Boolean).join(' · ')}
                            </span>
                          )}
                          <span className="text-ink-muted">
                            {' '}
                            ·{' '}
                            {student.onboarding_completed
                              ? 'Onboarding done'
                              : `Step ${student.onboarding_step ?? 1}/10`}
                          </span>
                        </p>

                        <p className="text-[11px] text-ink-muted tabular-nums">
                          Last sign in: {formatShortDate(student.last_sign_in_at)} · Joined:{' '}
                          {formatShortDate(student.created_at)}
                          {student.force_logout_at
                            ? ` · Forced logout: ${formatShortDate(student.force_logout_at)}`
                            : ''}
                        </p>
                      </div>

                      {/* Row Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => flashCopy(`row:${student.id}`, student.email)}
                          className="min-h-[36px] px-3 rounded-xl border border-border-warm text-xs font-medium text-ink hover:bg-surface-muted transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          {copiedKey === `row:${student.id}` ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-teal" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                              Copy mail
                            </>
                          )}
                        </button>

                        {!student.is_admin && (
                          <>
                            {!student.email_confirmed_at && (
                              <button
                                type="button"
                                onClick={() => handleConfirmUserEmail(student)}
                                disabled={busyId === `confirm:${student.id}`}
                                className="min-h-[36px] px-3 rounded-xl border border-teal/25 bg-teal-soft/60 text-xs font-medium text-teal-ink hover:bg-teal-soft transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                              >
                                <MailCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                {busyId === `confirm:${student.id}` ? 'Verifying...' : 'Verify email'}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleForceLogoutUser(student)}
                              disabled={busyId === `logout:${student.id}`}
                              className="min-h-[36px] px-3 rounded-xl border border-border-warm text-xs font-medium text-ink hover:bg-surface-muted transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                            >
                              <LogOut className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                              {busyId === `logout:${student.id}` ? 'Signing out...' : 'Force logout'}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleToggleSuspend(student.id, !student.is_suspended, student.email)
                              }
                              disabled={busyId === `suspend:${student.id}`}
                              className={`min-h-[36px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-50 ${
                                student.is_suspended
                                  ? 'border border-border-warm text-teal-ink hover:bg-teal-soft'
                                  : 'border border-border-warm text-accent-ink hover:bg-accent-soft'
                              }`}
                            >
                              {student.is_suspended ? (
                                <>
                                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                  Reactivate
                                </>
                              ) : (
                                <>
                                  <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                                  Suspend
                                </>
                              )}
                            </button>

                            {!isDeletingConfirm ? (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUserId(student.id)}
                                className="min-h-[36px] px-3 rounded-xl border border-border-warm text-xs font-medium text-ink-muted hover:text-accent-ink hover:border-accent/40 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Delete
                              </button>
                            ) : (
                              <div className="inline-flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-soft px-2 py-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(student)}
                                  disabled={busyId === `delete:${student.id}`}
                                  className="min-h-[28px] px-2.5 rounded-lg bg-accent text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                                >
                                  {busyId === `delete:${student.id}` ? 'Deleting...' : 'Confirm delete'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="min-h-[28px] px-2 rounded-lg text-xs font-medium text-ink-muted hover:text-ink"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : section === 'settings' ? (
        /* ================================================================
           TAB 3: WEBSITE ACCESS, LOGINS, PUBLIC EMAIL SHOWCASE & SINGLE ADMIN
           ================================================================ */
        <form onSubmit={handleSaveSettings} className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Website Logins & Public Showcase Toggles */}
          <div className="lg:col-span-7 space-y-5">
            <section className="bg-surface border border-border-warm rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="text-lg font-bold text-ink flex items-center gap-2">
                  <Lock className="w-4 h-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
                  Website Login & Registration Gate
                </h2>
                <p className="text-xs text-ink-muted mt-1">
                  Control whether students can log in or register on Student Connect. The designated
                  admin email can always sign in even when student logins are paused.
                </p>
              </div>

              <div className="space-y-3">
                <label className="flex items-start justify-between gap-4 p-4 rounded-xl border border-border-warm bg-canvas/50 cursor-pointer">
                  <div className="space-y-0.5">
                    <span className="block text-sm font-semibold text-ink">
                      Allow student logins
                    </span>
                    <span className="block text-xs text-ink-muted">
                      When turned off, active student sessions are signed out and student sign-in is
                      paused with a clear notice.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftLoginsEnabled}
                    onChange={(e) => setDraftLoginsEnabled(e.target.checked)}
                    className="mt-1 h-5 w-5 accent-teal rounded cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-start justify-between gap-4 p-4 rounded-xl border border-border-warm bg-canvas/50 cursor-pointer">
                  <div className="space-y-0.5">
                    <span className="block text-sm font-semibold text-ink">
                      Allow new student sign-ups
                    </span>
                    <span className="block text-xs text-ink-muted">
                      Pause new @jecrcu.edu.in registrations while keeping existing verified
                      students active.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftSignupsEnabled}
                    onChange={(e) => setDraftSignupsEnabled(e.target.checked)}
                    className="mt-1 h-5 w-5 accent-teal rounded cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-start justify-between gap-4 p-4 rounded-xl border border-border-warm bg-canvas/50 cursor-pointer">
                  <div className="space-y-0.5">
                    <span className="block text-sm font-semibold text-ink">
                      Showcase admin email publicly on website
                    </span>
                    <span className="block text-xs text-ink-muted">
                      Displays the admin&apos;s personal email ID on the landing page, login/signup
                      card, and app footer so anyone on campus can reach or recognize the admin.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftShowcaseEmail}
                    onChange={(e) => setDraftShowcaseEmail(e.target.checked)}
                    className="mt-1 h-5 w-5 accent-teal rounded cursor-pointer shrink-0"
                  />
                </label>
              </div>

              <div>
                <label
                  htmlFor="admin-site-notice"
                  className="block text-xs font-semibold text-ink mb-1.5"
                >
                  Campus-wide notice banner (optional)
                </label>
                <input
                  id="admin-site-notice"
                  type="text"
                  maxLength={240}
                  value={draftSiteNotice}
                  onChange={(e) => setDraftSiteNotice(e.target.value)}
                  placeholder="e.g. Weekly Meetup Roulette runs Friday at 5:00 PM IST."
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-border-warm bg-canvas text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-teal"
                />
                <p className="mt-1 text-[11px] text-ink-muted">
                  Shown across the landing page, login screen, and student app header when filled.
                </p>
              </div>
            </section>

            {/* Single Personal Admin Email Transfer */}
            <section className="bg-surface border border-border-warm rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-ink flex items-center gap-2">
                  <Shield className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  Single Admin Personal Email Access
                </h2>
                <p className="text-xs text-ink-muted mt-1">
                  Only <strong>one personal email ID</strong> can log in as administrator without an
                  @jecrcu.edu.in address. Updating this email transfers admin rights to the new
                  address.
                </p>
              </div>

              <div>
                <label
                  htmlFor="designated-admin-email"
                  className="block text-xs font-semibold text-ink mb-1.5"
                >
                  Designated Admin Personal Email ID
                </label>
                <input
                  id="designated-admin-email"
                  type="email"
                  required
                  value={draftAdminEmail}
                  onChange={(e) => setDraftAdminEmail(e.target.value)}
                  placeholder="admin-personal@gmail.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-border-warm bg-canvas text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-teal"
                />
              </div>

              {draftAdminEmail.trim().toLowerCase() !==
                (siteSettings.adminEmail || '').toLowerCase() && (
                <div className="rounded-xl bg-accent-soft border border-accent/25 px-3.5 py-2.5 text-xs text-accent-ink flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Changing the admin email to{' '}
                    <strong>{draftAdminEmail.trim().toLowerCase() || '...'}</strong> will revoke
                    admin access from <strong>{siteSettings.adminEmail}</strong> as soon as you
                    save.
                  </span>
                </div>
              )}

              <div className="pt-1 flex items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="min-h-[44px] px-5 rounded-xl bg-teal text-white text-sm font-semibold hover:bg-teal-dark transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {savingSettings ? 'Saving changes...' : 'Save website & admin settings'}
                </button>
              </div>
            </section>
          </div>

          {/* Right Column: Live Showcase Preview & Global Session History */}
          <div className="lg:col-span-5 space-y-5">
            <section className="bg-surface border border-border-warm rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <Eye className="w-4 h-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
                Live Public Showcase Preview
              </h2>
              <p className="text-xs text-ink-muted">
                This is how visitors and students see the admin contact on the landing page, login
                card, and app footer:
              </p>

              <div className="rounded-2xl border border-border-warm bg-canvas p-4 space-y-3">
                {draftSiteNotice.trim() && (
                  <div className="rounded-lg bg-teal text-white text-xs text-center px-3 py-2 font-medium">
                    {draftSiteNotice.trim()}
                  </div>
                )}

                {draftShowcaseEmail && draftAdminEmail.trim() ? (
                  <div className="rounded-xl bg-surface border border-border-warm p-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Mail className="w-4 h-4 text-teal shrink-0" aria-hidden="true" />
                      <span className="text-xs font-medium text-teal-ink truncate">
                        Campus Admin: {draftAdminEmail.trim().toLowerCase()}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-teal-soft text-teal-ink text-[11px] font-semibold shrink-0">
                      Visible
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl bg-surface-muted border border-border-warm p-3.5 text-xs text-ink-muted flex items-center gap-2">
                    <EyeOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      Admin email is hidden from the public UI (admin can still sign in directly).
                    </span>
                  </div>
                )}
              </div>
            </section>

            <section className="bg-surface border border-border-warm rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <Activity className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                Global Session Revocation
              </h2>
              <p className="text-xs text-ink-muted leading-relaxed">
                Need to reset active student sessions immediately? Use{' '}
                <strong>Force logout all students</strong> in the header to sign out every student
                without affecting your active admin session.
              </p>
              <div className="rounded-xl bg-canvas border border-border-warm px-3.5 py-2.5 text-xs text-ink-muted tabular-nums">
                Last global force logout:{' '}
                <strong className="text-ink">
                  {siteSettings.forceLogoutAllAt
                    ? formatShortDate(siteSettings.forceLogoutAllAt)
                    : 'Never run'}
                </strong>
              </div>
            </section>
          </div>
        </form>
      ) : (
        /* ================================================================
           TAB 4: MEETUP ROULETTE & SAFETY REPORTS
           ================================================================ */
        <div className="space-y-6">
          {/* Manual Meetup Roulette Trigger Card */}
          <section className="bg-surface border border-border-warm rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-teal font-semibold text-sm">
                <CalendarDays className="w-4 h-4" aria-hidden="true" />
                <span>Meetup Roulette · {weekKey}</span>
              </div>
              <h2 className="text-lg font-bold text-ink">
                <span className="tabular-nums">{meetupStats.optedInCount}</span> opted in ·{' '}
                <span className="tabular-nums">{meetupStats.ungroupedCount}</span> waiting ·{' '}
                <span className="tabular-nums">{meetupStats.groupCount}</span> groups created
              </h2>
              <p className="text-xs text-ink-muted">
                Forms groups of 3–4 compatible students with overlapping free slots and a public
                campus spot.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRunMeetups}
              disabled={runningGrouping || meetupStats.ungroupedCount < 3}
              className="min-h-[44px] px-5 rounded-xl bg-teal text-white text-sm font-semibold hover:bg-teal-dark transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              {runningGrouping ? 'Grouping...' : 'Run meetup grouping'}
            </button>
          </section>

          {/* Formed Meetup Groups Inspector */}
          <section className="bg-surface border border-border-warm rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-border-warm">
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <MapPin className="w-4 h-4 text-teal" aria-hidden="true" />
                Formed Meetup Groups ({meetupGroups.length})
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Inspect weekly group spots, time slots, and member email addresses.
              </p>
            </div>

            {meetupGroups.length === 0 ? (
              <div className="p-6 text-sm text-ink-muted">
                No meetup groups have been generated for {weekKey} yet.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4 p-5">
                {meetupGroups.map((grp) => (
                  <div
                    key={grp.id}
                    className="rounded-xl border border-border-warm bg-canvas/50 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">{grp.campus_spot}</p>
                        <p className="text-xs text-teal-ink font-medium">{grp.meeting_slot}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-teal-soft text-teal-ink text-[11px] font-semibold tabular-nums">
                        {grp.members.length} members
                      </span>
                    </div>
                    <div className="divide-y divide-border-warm/70">
                      {grp.members.map((m) => (
                        <div
                          key={m.user_id}
                          className="py-1.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-ink">{m.name}</span>{' '}
                            <span className="text-ink-muted truncate">({m.email})</span>
                          </div>
                          <span
                            className={`text-[11px] font-medium capitalize shrink-0 ${
                              m.status === 'left' ? 'text-accent-ink' : 'text-teal-ink'
                            }`}
                          >
                            {m.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Reports Queue */}
          <section className="bg-surface border border-border-warm rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-border-warm">
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <Flag className="w-4 h-4 text-accent" aria-hidden="true" />
                Student Reports ({openReports.length} open)
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Review student safety reports and suspend or reactivate accounts.
              </p>
            </div>

            {reports.length === 0 ? (
              <div className="p-6 text-sm text-ink-muted">No reports have been submitted yet.</div>
            ) : (
              <div className="divide-y divide-border-warm">
                {reports.map((report) => (
                  <div
                    key={report.id}
                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        {report.reported_name}{' '}
                        <span className="font-normal text-ink-muted">({report.reported_email})</span>
                        {report.reported_suspended && (
                          <span className="ml-2 text-xs font-semibold text-accent-ink">
                            · Suspended
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-ink-muted">{report.reason}</p>
                      <p className="text-xs text-ink-muted">
                        Reported by {report.reporter_name} ({report.reporter_email}) · Status:{' '}
                        <span className="font-medium text-ink capitalize">{report.status}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {report.status === 'open' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReportStatus(report.id, 'dismissed')}
                            disabled={busyId === `report:${report.id}`}
                            className="min-h-[38px] px-3 rounded-xl border border-border-warm text-xs font-medium text-ink-muted hover:text-ink"
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReportStatus(report.id, 'resolved')}
                            disabled={busyId === `report:${report.id}`}
                            className="min-h-[38px] px-3 rounded-xl bg-teal text-white text-xs font-semibold hover:bg-teal-dark"
                          >
                            Resolve
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleSuspend(
                            report.reported_id,
                            !report.reported_suspended,
                            report.reported_email
                          )
                        }
                        disabled={busyId === `suspend:${report.reported_id}`}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                          report.reported_suspended
                            ? 'border border-border-warm text-teal-ink hover:bg-teal-soft'
                            : 'bg-accent text-white hover:opacity-90'
                        }`}
                      >
                        {report.reported_suspended ? 'Unsuspend' : 'Suspend user'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
