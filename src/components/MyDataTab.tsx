import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Lock,
  Pencil,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { DEFAULT_VISIBILITY_SETTINGS, formatYearLabel } from '../lib/campusData';
import type {
  ContactHandles,
  Profile,
  VisibilityLevel,
  VisibilitySettings,
} from '../types/database';
import { StudentAvatar } from './Avatar';
import { VisibilityControl } from './VisibilityControl';

interface MyDataTabProps {
  profile: Profile;
  onProfileUpdated: (updated: Profile) => void;
  onEditProfile: () => void;
}

interface BlockedUserRow {
  block_id: string;
  blocked_id: string;
  name: string;
  avatar_id: string;
  created_at: string;
}

export function MyDataTab({ profile, onProfileUpdated, onEditProfile }: MyDataTabProps) {
  const [visibility, setVisibility] = useState<VisibilitySettings>({
    ...DEFAULT_VISIBILITY_SETTINGS,
    ...(profile.visibility_settings || {}),
  });
  const [insightsOptIn, setInsightsOptIn] = useState(profile.insights_opt_in);
  const [handles, setHandles] = useState<ContactHandles>(profile.contact_handles || {});
  const [editingHandles, setEditingHandles] = useState(false);

  const [blockedUsers, setBlockedUsers] = useState<BlockedUserRow[]>([]);
  const [loadingBlocked, setLoadingBlocked] = useState(true);

  const [saveStatus, setSaveStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Account deletion dialog state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setVisibility({
      ...DEFAULT_VISIBILITY_SETTINGS,
      ...(profile.visibility_settings || {}),
    });
    setInsightsOptIn(profile.insights_opt_in);
    setHandles(profile.contact_handles || {});
  }, [profile]);

  const loadBlockedUsers = useCallback(async () => {
    if (!supabase) return;
    setLoadingBlocked(true);
    try {
      const { data, error } = await supabase.rpc('get_my_blocked_users');
      if (!error && Array.isArray(data)) {
        setBlockedUsers(data as BlockedUserRow[]);
      }
    } finally {
      setLoadingBlocked(false);
    }
  }, []);

  useEffect(() => {
    loadBlockedUsers();
  }, [loadBlockedUsers]);

  function flashSaved(msg = 'Saved') {
    setSaveStatus(msg);
    window.setTimeout(() => {
      setSaveStatus((prev) => (prev === msg ? '' : prev));
    }, 2200);
  }

  async function handleVisibilityChange(
    field: keyof VisibilitySettings,
    nextLevel: VisibilityLevel
  ) {
    if (!supabase) return;
    setErrorMsg('');
    const nextVisibility = { ...visibility, [field]: nextLevel };
    setVisibility(nextVisibility);

    const { data, error } = await supabase
      .from('profiles')
      .update({ visibility_settings: nextVisibility })
      .eq('id', profile.id)
      .select('*')
      .single();

    if (error) {
      setErrorMsg('Could not update visibility. Please try again.');
      setVisibility(visibility);
      return;
    }

    onProfileUpdated(data as Profile);
    flashSaved('Visibility updated');
  }

  async function handleInsightsToggle() {
    if (!supabase) return;
    setErrorMsg('');
    const nextValue = !insightsOptIn;
    setInsightsOptIn(nextValue);

    const { data, error } = await supabase
      .from('profiles')
      .update({ insights_opt_in: nextValue })
      .eq('id', profile.id)
      .select('*')
      .single();

    if (error) {
      setErrorMsg('Could not update dashboard participation.');
      setInsightsOptIn(!nextValue);
      return;
    }

    onProfileUpdated(data as Profile);
    flashSaved(nextValue ? 'Included in Insights' : 'Excluded from Insights');
  }

  async function handleSaveHandles() {
    if (!supabase) return;
    setErrorMsg('');
    const clean: ContactHandles = {};
    if (handles.whatsapp?.trim()) clean.whatsapp = handles.whatsapp.trim().slice(0, 40);
    if (handles.instagram?.trim()) clean.instagram = handles.instagram.trim().slice(0, 40);
    if (handles.linkedin?.trim()) clean.linkedin = handles.linkedin.trim().slice(0, 80);
    if (handles.discord?.trim()) clean.discord = handles.discord.trim().slice(0, 40);

    const { data, error } = await supabase
      .from('profiles')
      .update({ contact_handles: clean })
      .eq('id', profile.id)
      .select('*')
      .single();

    if (error) {
      setErrorMsg('Could not save contact handles.');
      return;
    }

    onProfileUpdated(data as Profile);
    setEditingHandles(false);
    flashSaved('Contact handles saved');
  }

  async function handleUnblock(blockId: string) {
    if (!supabase) return;
    const { error } = await supabase
      .from('blocks')
      .delete()
      .eq('id', blockId)
      .eq('blocker_id', profile.id);

    if (!error) {
      setBlockedUsers((prev) => prev.filter((item) => item.block_id !== blockId));
      flashSaved('Student unblocked');
    }
  }

  async function handleDeleteAccount() {
    if (!supabase || deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeletingAccount(true);
    setDeleteError('');

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setDeleteError('Your session expired. Please sign in again and retry.');
        return;
      }

      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const body = await res.json();
      if (!res.ok || !body.deleted) {
        setDeleteError(body.error || 'Could not delete account.');
        return;
      }

      // Sign out cleanly on the client after server deletion succeeds
      await supabase.auth.signOut();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Network error deleting account.');
    } finally {
      setDeletingAccount(false);
    }
  }

  const handleSummary = [
    handles.whatsapp ? `WhatsApp: ${handles.whatsapp}` : '',
    handles.instagram ? `Instagram: ${handles.instagram}` : '',
    handles.linkedin ? `LinkedIn: ${handles.linkedin}` : '',
    handles.discord ? `Discord: ${handles.discord}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const dataRows: {
    key: keyof VisibilitySettings | 'email' | 'consent';
    label: string;
    value: string;
    usedFor: string;
    lockedLabel?: string;
    disabledOptions?: VisibilityLevel[];
  }[] = [
    {
      key: 'email',
      label: 'College email',
      value: profile.email,
      usedFor: 'Login & campus verification only',
      lockedLabel: 'Only me (locked)',
    },
    {
      key: 'name',
      label: 'Name & avatar',
      value: profile.name || 'Not set',
      usedFor: 'Matching, Meetups',
      disabledOptions: ['only_me'],
    },
    {
      key: 'year',
      label: 'Year',
      value: formatYearLabel(profile.year) || 'Not set',
      usedFor: 'Matching, Insights dashboard',
    },
    {
      key: 'branch',
      label: 'Branch / Department',
      value: profile.branch || 'Not set',
      usedFor: 'Matching, Insights dashboard',
    },
    {
      key: 'interests',
      label: 'Interests',
      value: profile.interests.length > 0 ? profile.interests.join(', ') : 'None selected',
      usedFor: 'Matching, Insights dashboard',
    },
    {
      key: 'hobbies',
      label: 'Hobbies',
      value: profile.hobbies.length > 0 ? profile.hobbies.join(', ') : 'Skipped',
      usedFor: 'Matching, Meetups',
    },
    {
      key: 'skills_known',
      label: 'Skills I know',
      value: profile.skills_known.length > 0 ? profile.skills_known.join(', ') : 'Skipped',
      usedFor: 'Matching, Insights dashboard',
    },
    {
      key: 'skills_wanted',
      label: 'Skills I want to learn',
      value: profile.skills_wanted.length > 0 ? profile.skills_wanted.join(', ') : 'Skipped',
      usedFor: 'Matching, Insights dashboard',
    },
    {
      key: 'looking_for',
      label: 'Looking for',
      value: profile.looking_for.length > 0 ? profile.looking_for.join(', ') : 'Not set',
      usedFor: 'Matching, Insights dashboard',
    },
    {
      key: 'free_slots',
      label: 'Free time slots',
      value: profile.free_slots.length > 0 ? profile.free_slots.join(', ') : 'Skipped',
      usedFor: 'Meetups, Accepted matches',
    },
    {
      key: 'gender',
      label: 'Gender',
      value: profile.gender || 'Not provided',
      usedFor: 'Stored privately (not used for matching)',
      disabledOptions: ['everyone'],
    },
    {
      key: 'contact_handles',
      label: 'Contact handles',
      value: handleSummary || 'None added yet',
      usedFor: 'Offline meetups after acceptance only',
      disabledOptions: ['everyone'],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Profile Summary Header */}
      <section className="bg-surface border border-border-warm rounded-3xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <StudentAvatar avatarId={profile.avatar_id} size="lg" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-accent">My Data & Privacy Ledger</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-ink truncate">
              {profile.name || 'Your Profile'}
            </h1>
            <p className="text-sm text-ink-muted">
              {[formatYearLabel(profile.year), profile.branch].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {saveStatus && (
            <span className="text-xs font-medium text-teal inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {saveStatus}
            </span>
          )}
          <button
            type="button"
            onClick={onEditProfile}
            className="min-h-[44px] px-4 rounded-xl border border-border-warm bg-canvas hover:bg-surface-muted text-sm font-medium text-ink flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Pencil className="w-4 h-4 text-teal" aria-hidden="true" />
            Edit answers
          </button>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-accent-soft border border-accent/25 px-4 py-3 text-sm text-accent"
        >
          {errorMsg}
        </div>
      )}

      {/* Insights Participation Toggle */}
      <section className="bg-surface border border-border-warm rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-soft text-teal flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">
              Include my data in Campus Insights charts
            </h2>
            <p className="mt-1 text-sm text-ink-muted leading-relaxed">
              Your answers are anonymized and never shown individually—groups smaller than 5
              students are automatically hidden or merged.
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={insightsOptIn}
          onClick={handleInsightsToggle}
          className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
            insightsOptIn
              ? 'bg-teal text-white border-teal'
              : 'bg-surface-muted text-ink-muted border-border-warm hover:text-ink'
          }`}
        >
          {insightsOptIn ? 'Included in Insights' : 'Excluded from Insights'}
        </button>
      </section>

      {/* Complete Data Transparency Table */}
      <section className="bg-surface border border-border-warm rounded-3xl overflow-hidden">
        <div className="p-6 border-b border-border-warm flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-ink">Every field stored about you</h2>
            <p className="mt-1 text-sm text-ink-muted">
              See exactly what we hold, why we use it, and change who can see it anytime.
            </p>
          </div>
          <ShieldCheck className="w-5 h-5 text-teal shrink-0 mt-1" aria-hidden="true" />
        </div>

        <div className="divide-y divide-border-warm">
          {dataRows.map((row) => (
            <div
              key={row.key}
              className="p-5 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className="text-sm font-semibold text-ink">{row.label}</h3>
                  <span className="text-xs text-ink-muted">· Used for: {row.usedFor}</span>
                </div>
                <p className="text-sm text-ink-muted break-words">{row.value}</p>

                {row.key === 'contact_handles' && (
                  <div className="pt-2">
                    {!editingHandles ? (
                      <button
                        type="button"
                        onClick={() => setEditingHandles(true)}
                        className="text-xs font-semibold text-teal hover:underline min-h-[32px]"
                      >
                        Update WhatsApp / Instagram / LinkedIn / Discord
                      </button>
                    ) : (
                      <div className="mt-2 p-4 rounded-2xl bg-canvas border border-border-warm space-y-3 max-w-xl">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            placeholder="WhatsApp"
                            value={handles.whatsapp || ''}
                            onChange={(e) =>
                              setHandles((prev) => ({ ...prev, whatsapp: e.target.value }))
                            }
                            className="min-h-[40px] px-3 rounded-xl bg-surface border border-border-warm text-sm text-ink"
                          />
                          <input
                            type="text"
                            placeholder="Instagram"
                            value={handles.instagram || ''}
                            onChange={(e) =>
                              setHandles((prev) => ({ ...prev, instagram: e.target.value }))
                            }
                            className="min-h-[40px] px-3 rounded-xl bg-surface border border-border-warm text-sm text-ink"
                          />
                          <input
                            type="text"
                            placeholder="LinkedIn"
                            value={handles.linkedin || ''}
                            onChange={(e) =>
                              setHandles((prev) => ({ ...prev, linkedin: e.target.value }))
                            }
                            className="min-h-[40px] px-3 rounded-xl bg-surface border border-border-warm text-sm text-ink"
                          />
                          <input
                            type="text"
                            placeholder="Discord"
                            value={handles.discord || ''}
                            onChange={(e) =>
                              setHandles((prev) => ({ ...prev, discord: e.target.value }))
                            }
                            className="min-h-[40px] px-3 rounded-xl bg-surface border border-border-warm text-sm text-ink"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleSaveHandles}
                            className="min-h-[36px] px-4 rounded-xl bg-teal text-white text-xs font-medium hover:bg-teal-dark"
                          >
                            Save handles
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setHandles(profile.contact_handles || {});
                              setEditingHandles(false);
                            }}
                            className="min-h-[36px] px-3 rounded-xl text-xs font-medium text-ink-muted hover:text-ink"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="shrink-0">
                {row.lockedLabel ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl bg-surface-muted border border-border-warm text-xs font-medium text-ink-muted">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    {row.lockedLabel}
                  </span>
                ) : (
                  <VisibilityControl
                    value={visibility[row.key as keyof VisibilitySettings]}
                    disabledOptions={row.disabledOptions}
                    onChange={(nextLevel) =>
                      handleVisibilityChange(row.key as keyof VisibilitySettings, nextLevel)
                    }
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Blocked Users Management */}
      <section className="bg-surface border border-border-warm rounded-3xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-ink">Blocked students</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Students you block cannot see your profile or send requests.
          </p>
        </div>

        {loadingBlocked ? (
          <div className="h-12 rounded-xl bg-surface-muted animate-pulse" />
        ) : blockedUsers.length === 0 ? (
          <p className="text-sm text-ink-muted">You haven’t blocked anyone.</p>
        ) : (
          <div className="divide-y divide-border-warm border border-border-warm rounded-2xl">
            {blockedUsers.map((item) => (
              <div
                key={item.block_id}
                className="p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <StudentAvatar avatarId={item.avatar_id} size="sm" />
                  <span className="text-sm font-medium text-ink truncate">{item.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnblock(item.block_id)}
                  className="min-h-[36px] px-3 rounded-xl border border-border-warm text-xs font-medium text-ink hover:bg-surface-muted transition-colors"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Danger Zone: Permanent Account Deletion */}
      <section className="bg-surface border border-accent/30 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-accent flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            Delete my account
          </h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            Permanently erases your profile, matches, connections, meetup records, and login
            credentials. This cannot be undone.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setDeleteConfirmText('');
            setDeleteError('');
            setShowDeleteModal(true);
          }}
          className="min-h-[44px] px-5 rounded-xl bg-accent text-white text-sm font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          Delete my account
        </button>
      </section>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <div className="w-full sm:max-w-md bg-surface border border-border-warm rounded-t-3xl sm:rounded-3xl p-6 space-y-4">
            <h2 id="delete-account-title" className="text-xl font-bold text-accent">
              Permanently delete your account?
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              This removes all of your personal data, connections, and login access from Student
              Connect immediately. Type <strong className="text-ink">DELETE</strong> below to
              confirm.
            </p>

            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE to confirm"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-canvas border border-border-warm text-sm text-ink focus:border-accent focus:outline-none"
            />

            {deleteError && (
              <p className="text-sm text-accent bg-accent-soft rounded-xl px-3.5 py-2.5">
                {deleteError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deletingAccount}
                className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={
                  deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'
                }
                className="min-h-[44px] px-5 rounded-xl bg-accent text-white text-sm font-medium hover:opacity-90 disabled:opacity-50"
              >
                {deletingAccount ? 'Deleting...' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
