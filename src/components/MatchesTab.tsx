import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  Flag,
  RotateCcw,
  Send,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatYearLabel } from '../lib/campusData';
import type { ConnectionItem, ContactHandles, MatchCandidate, Profile } from '../types/database';
import { StudentAvatar } from './Avatar';
import { ReportModal } from './ReportModal';

interface MatchesTabProps {
  profile: Profile;
  onEditProfile: () => void;
}

type MatchSubTab = 'discover' | 'requests' | 'connected';

interface ToastState {
  message: string;
  undoConnectionId?: string;
  undoCandidate?: MatchCandidate;
}

export function MatchesTab({ profile, onEditProfile }: MatchesTabProps) {
  const [subTab, setSubTab] = useState<MatchSubTab>('discover');
  const [candidates, setCandidates] = useState<MatchCandidate[]>([]);
  const [connections, setConnections] = useState<ConnectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ id: string; name: string } | null>(null);
  const [confirmBlockTarget, setConfirmBlockTarget] = useState<{ id: string; name: string } | null>(
    null
  );

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((next: ToastState) => {
    setToast(next);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 6000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg('');

    try {
      const [matchRes, connRes] = await Promise.all([
        supabase.rpc('get_match_candidates', { p_limit: 10 }),
        supabase.rpc('get_my_connections'),
      ]);

      if (matchRes.error) {
        setErrorMsg(
          'Could not load matches. Make sure you ran the latest supabase/schema.sql in your SQL Editor.'
        );
      } else {
        setCandidates((matchRes.data as MatchCandidate[]) || []);
      }

      if (!connRes.error && Array.isArray(connRes.data)) {
        setConnections(connRes.data as ConnectionItem[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const incomingRequests = connections.filter(
    (c) => c.status === 'pending' && c.direction === 'incoming'
  );
  const outgoingRequests = connections.filter(
    (c) => c.status === 'pending' && c.direction === 'outgoing'
  );
  const acceptedConnections = connections.filter((c) => c.status === 'accepted');

  const hasOwnHandles = Boolean(
    profile.contact_handles?.whatsapp ||
      profile.contact_handles?.instagram ||
      profile.contact_handles?.linkedin ||
      profile.contact_handles?.discord
  );

  async function handleSendRequest(candidate: MatchCandidate) {
    if (!supabase) return;
    setBusyId(candidate.id);
    setErrorMsg('');

    try {
      const { data, error } = await supabase
        .from('connections')
        .insert({
          requester_id: profile.id,
          recipient_id: candidate.id,
          status: 'pending',
        })
        .select('id')
        .single();

      if (error) {
        setErrorMsg('Could not send request. Please try again.');
        return;
      }

      setCandidates((prev) => prev.filter((item) => item.id !== candidate.id));
      showToast({
        message: `Request sent to ${candidate.name}`,
        undoConnectionId: data.id,
        undoCandidate: candidate,
      });

      // Refresh connections list in background so Outgoing tab stays accurate
      const { data: connData } = await supabase.rpc('get_my_connections');
      if (Array.isArray(connData)) {
        setConnections(connData as ConnectionItem[]);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleUndoRequest() {
    if (!supabase || !toast?.undoConnectionId) return;
    const { undoConnectionId, undoCandidate } = toast;
    setToast(null);

    const { error } = await supabase
      .from('connections')
      .delete()
      .eq('id', undoConnectionId)
      .eq('requester_id', profile.id);

    if (!error) {
      if (undoCandidate) {
        setCandidates((prev) => [undoCandidate, ...prev]);
      }
      setConnections((prev) => prev.filter((c) => c.connection_id !== undoConnectionId));
      showToast({ message: 'Request undone' });
    }
  }

  async function handleRespondRequest(connectionId: string, nextStatus: 'accepted' | 'declined') {
    if (!supabase) return;
    setBusyId(connectionId);
    try {
      const { error } = await supabase
        .from('connections')
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', connectionId)
        .eq('recipient_id', profile.id);

      if (!error) {
        await loadData();
        showToast({
          message:
            nextStatus === 'accepted'
              ? 'Connection accepted! Contact handles unlocked in Connected.'
              : 'Request declined.',
        });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelOutgoing(connectionId: string) {
    if (!supabase) return;
    setBusyId(connectionId);
    try {
      const { error } = await supabase
        .from('connections')
        .delete()
        .eq('id', connectionId)
        .eq('requester_id', profile.id);

      if (!error) {
        await loadData();
        showToast({ message: 'Request cancelled.' });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleBlockConfirmed() {
    if (!supabase || !confirmBlockTarget) return;
    const target = confirmBlockTarget;
    setConfirmBlockTarget(null);
    setBusyId(target.id);

    try {
      const { error } = await supabase.rpc('block_student', {
        p_blocked_id: target.id,
      });
      if (!error) {
        setCandidates((prev) => prev.filter((c) => c.id !== target.id));
        setConnections((prev) => prev.filter((c) => c.peer_id !== target.id));
        showToast({ message: `${target.name} has been blocked.` });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitReport(reason: string, alsoBlock: boolean) {
    if (!supabase || !reportTarget) return;
    const target = reportTarget;

    const { error } = await supabase.from('reports').insert({
      reporter_id: profile.id,
      reported_id: target.id,
      reason,
    });

    if (error) {
      throw new Error('Could not submit report. Please try again.');
    }

    if (alsoBlock) {
      await supabase.rpc('block_student', { p_blocked_id: target.id });
      setCandidates((prev) => prev.filter((c) => c.id !== target.id));
      setConnections((prev) => prev.filter((c) => c.peer_id !== target.id));
    }

    setReportTarget(null);
    showToast({
      message: alsoBlock
        ? `Reported and blocked ${target.name}.`
        : `Report submitted for review.`,
    });
  }

  function handleCopyHandle(key: string, value: string) {
    navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  }

  function renderHandleList(peerId: string, handles: ContactHandles) {
    const entries: { label: string; value: string }[] = [];
    if (handles.whatsapp) entries.push({ label: 'WhatsApp', value: handles.whatsapp });
    if (handles.instagram) entries.push({ label: 'Instagram', value: handles.instagram });
    if (handles.linkedin) entries.push({ label: 'LinkedIn', value: handles.linkedin });
    if (handles.discord) entries.push({ label: 'Discord', value: handles.discord });

    if (entries.length === 0) {
      return (
        <p className="text-xs text-ink-muted mt-3 bg-surface-muted rounded-xl px-3.5 py-2.5">
          This student hasn’t added a WhatsApp, Instagram, LinkedIn, or Discord handle yet.
        </p>
      );
    }

    return (
      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
        {entries.map((item) => {
          const copyId = `${peerId}-${item.label}`;
          const isCopied = copiedKey === copyId;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => handleCopyHandle(copyId, item.value)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-soft/60 border border-teal/15 text-left flex items-center justify-between gap-2 hover:bg-teal-soft transition-colors"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-teal">{item.label}</p>
                <p className="text-sm font-medium text-ink truncate">{item.value}</p>
              </div>
              {isCopied ? (
                <Check className="w-4 h-4 text-teal shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 text-teal/70 shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Segmented Sub-Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">Your campus matches</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Ranked by skill swaps, shared interests, hobbies, and goals.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 bg-surface border border-border-warm rounded-xl self-start sm:self-auto"
          role="tablist"
          aria-label="Matches sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'discover'}
            onClick={() => setSubTab('discover')}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'discover'
                ? 'bg-teal text-white'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Discover ({candidates.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'requests'}
            onClick={() => setSubTab('requests')}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              subTab === 'requests'
                ? 'bg-teal text-white'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Requests {incomingRequests.length > 0 ? `(${incomingRequests.length})` : ''}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'connected'}
            onClick={() => setSubTab('connected')}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              subTab === 'connected'
                ? 'bg-teal text-white'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Connected ({acceptedConnections.length})
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-accent-soft border border-accent/25 px-4 py-3 text-sm text-accent"
        >
          {errorMsg}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-52 rounded-3xl bg-surface border border-border-warm animate-pulse"
            />
          ))}
        </div>
      )}

      {/* TAB 1: DISCOVER TOP 10 */}
      {!loading && subTab === 'discover' && (
        <>
          {candidates.length === 0 ? (
            <div className="bg-surface border border-border-warm rounded-3xl p-8 text-center max-w-xl mx-auto space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-teal-soft text-teal flex items-center justify-center mx-auto">
                <Users className="w-6 h-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold text-ink">No new matches right now</h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Add 2 more interests or skills you want to learn to discover more classmates, or
                check back as more students join.
              </p>
              <button
                type="button"
                onClick={onEditProfile}
                className="min-h-[44px] px-5 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-dark transition-colors"
              >
                Update my interests & skills
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {candidates.map((candidate) => (
                <article
                  key={candidate.id}
                  className="bg-surface border border-border-warm rounded-3xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Header: Avatar + Name + Match % */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <StudentAvatar avatarId={candidate.avatar_id} size="md" />
                        <div className="min-w-0">
                          <h2 className="font-display font-bold text-lg text-ink truncate">
                            {candidate.name}
                          </h2>
                          <p className="text-xs text-ink-muted truncate">
                            {[formatYearLabel(candidate.year), candidate.branch]
                              .filter(Boolean)
                              .join(' · ') || 'JECRC University'}
                          </p>
                        </div>
                      </div>

                      <span className="text-sm font-bold text-accent tabular-nums whitespace-nowrap shrink-0">
                        {candidate.match_percent}% match
                      </span>
                    </div>

                    {/* One-line match reason */}
                    <p className="text-sm font-medium text-teal">{candidate.match_reason}</p>

                    {/* 3 Highlighted shared tags (clean unboxed typographic row) */}
                    {candidate.shared_tags.length > 0 && (
                      <p className="text-xs text-ink-muted">
                        <span className="font-medium text-ink">Shared: </span>
                        {candidate.shared_tags.slice(0, 3).join(' · ')}
                      </p>
                    )}

                    {candidate.looking_for.length > 0 && (
                      <p className="text-xs text-ink-muted">
                        <span className="font-medium text-ink">Looking for: </span>
                        {candidate.looking_for.join(' · ')}
                      </p>
                    )}
                  </div>

                  {/* Card Footer: ONE primary CTA + subtle Block / Report */}
                  <div className="pt-3 border-t border-border-warm flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmBlockTarget({ id: candidate.id, name: candidate.name })
                        }
                        aria-label={`Block ${candidate.name}`}
                        title="Block student"
                        className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl text-xs text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center gap-1 transition-colors"
                      >
                        <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Block</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportTarget({ id: candidate.id, name: candidate.name })}
                        aria-label={`Report ${candidate.name}`}
                        title="Report profile"
                        className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl text-xs text-ink-muted hover:text-accent hover:bg-accent-soft/60 flex items-center gap-1 transition-colors"
                      >
                        <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Report</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSendRequest(candidate)}
                      disabled={busyId === candidate.id}
                      className="min-h-[44px] px-4 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-dark transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{busyId === candidate.id ? 'Sending...' : 'Send request'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 2: INCOMING & OUTGOING REQUESTS */}
      {!loading && subTab === 'requests' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-base font-bold text-ink">
              Incoming requests ({incomingRequests.length})
            </h2>
            {incomingRequests.length === 0 ? (
              <div className="bg-surface border border-border-warm rounded-3xl p-6 text-center space-y-2">
                <UserPlus className="w-6 h-6 text-teal mx-auto" aria-hidden="true" />
                <p className="text-sm font-medium text-ink">No incoming requests right now</p>
                <p className="text-xs text-ink-muted">
                  Send requests in Discover to meet classmates—requests sent to you appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {incomingRequests.map((req) => (
                  <article
                    key={req.connection_id}
                    className="bg-surface border border-border-warm rounded-3xl p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <StudentAvatar avatarId={req.avatar_id} size="md" />
                        <div className="min-w-0">
                          <h3 className="font-display font-bold text-base text-ink truncate">
                            {req.name}
                          </h3>
                          <p className="text-xs text-ink-muted truncate">
                            {[formatYearLabel(req.year), req.branch].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmBlockTarget({ id: req.peer_id, name: req.name })
                          }
                          aria-label={`Block ${req.name}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center"
                        >
                          <Ban className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setReportTarget({ id: req.peer_id, name: req.name })}
                          aria-label={`Report ${req.name}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg text-ink-muted hover:text-accent hover:bg-accent-soft flex items-center justify-center"
                        >
                          <Flag className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {req.shared_tags.length > 0 && (
                      <p className="text-xs text-ink-muted">
                        <span className="font-medium text-ink">Shared: </span>
                        {req.shared_tags.join(' · ')}
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-2 border-t border-border-warm">
                      <button
                        type="button"
                        onClick={() => handleRespondRequest(req.connection_id, 'declined')}
                        disabled={busyId === req.connection_id}
                        className="flex-1 min-h-[44px] rounded-xl border border-border-warm text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondRequest(req.connection_id, 'accepted')}
                        disabled={busyId === req.connection_id}
                        className="flex-1 min-h-[44px] rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-dark transition-colors"
                      >
                        Accept & reveal handle
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {outgoingRequests.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-bold text-ink">
                Sent requests ({outgoingRequests.length})
              </h2>
              <div className="bg-surface border border-border-warm rounded-3xl divide-y divide-border-warm">
                {outgoingRequests.map((req) => (
                  <div
                    key={req.connection_id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <StudentAvatar avatarId={req.avatar_id} size="sm" />
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-ink truncate">{req.name}</p>
                        <p className="text-xs text-ink-muted truncate">
                          {[formatYearLabel(req.year), req.branch].filter(Boolean).join(' · ')} ·
                          Waiting for reply
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCancelOutgoing(req.connection_id)}
                      disabled={busyId === req.connection_id}
                      className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors whitespace-nowrap shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: ACCEPTED CONNECTIONS (Contact Handles Revealed) */}
      {!loading && subTab === 'connected' && (
        <div className="space-y-4">
          {!hasOwnHandles && (
            <div className="rounded-2xl bg-accent-soft border border-accent/20 p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink">
                You haven’t added a WhatsApp, Instagram, LinkedIn, or Discord handle yet, so your
                accepted matches can’t reach you offline.
              </p>
              <button
                type="button"
                onClick={onEditProfile}
                className="min-h-[40px] px-4 rounded-xl bg-accent text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
              >
                Add contact handle
              </button>
            </div>
          )}

          {acceptedConnections.length === 0 ? (
            <div className="bg-surface border border-border-warm rounded-3xl p-8 text-center max-w-xl mx-auto space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-soft text-teal flex items-center justify-center mx-auto">
                <UserCheck className="w-6 h-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold text-ink">No accepted connections yet</h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Contact handles stay private until both sides agree. Send a request in Discover or
                accept one in Requests to coordinate an offline campus meetup.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {acceptedConnections.map((conn) => (
                <article
                  key={conn.connection_id}
                  className="bg-surface border border-border-warm rounded-3xl p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <StudentAvatar avatarId={conn.avatar_id} size="md" />
                      <div className="min-w-0">
                        <h2 className="font-display font-bold text-lg text-ink truncate">
                          {conn.name}
                        </h2>
                        <p className="text-xs text-ink-muted truncate">
                          {[formatYearLabel(conn.year), conn.branch].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmBlockTarget({ id: conn.peer_id, name: conn.name })
                        }
                        aria-label={`Block ${conn.name}`}
                        className="min-w-[36px] min-h-[36px] rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center"
                      >
                        <Ban className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportTarget({ id: conn.peer_id, name: conn.name })}
                        aria-label={`Report ${conn.name}`}
                        className="min-w-[36px] min-h-[36px] rounded-lg text-ink-muted hover:text-accent hover:bg-accent-soft flex items-center justify-center"
                      >
                        <Flag className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {conn.free_slots.length > 0 && (
                    <p className="mt-3 text-xs text-ink-muted">
                      <span className="font-medium text-ink">Free on campus: </span>
                      {conn.free_slots.join(' · ')}
                    </p>
                  )}

                  {renderHandleList(conn.peer_id, conn.contact_handles || {})}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Confirmation Toast with Undo */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-ink text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-3 max-w-[92vw]"
        >
          <span className="text-sm font-medium">{toast.message}</span>
          {toast.undoConnectionId && (
            <button
              type="button"
              onClick={handleUndoRequest}
              className="text-xs font-semibold text-accent hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 min-h-[32px] px-1"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-white/70 hover:text-white min-w-[28px] min-h-[28px] flex items-center justify-center"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Block Confirmation Dialog */}
      {confirmBlockTarget && (
        <div
          className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-sm bg-surface border border-border-warm rounded-t-3xl sm:rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-ink">Block {confirmBlockTarget.name}?</h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              They will be removed from your matches and connections immediately, and neither of you
              will see each other again.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmBlockTarget(null)}
                className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBlockConfirmed}
                className="min-h-[44px] px-5 rounded-xl bg-accent text-white text-sm font-medium hover:opacity-90"
              >
                Block student
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <ReportModal
          studentName={reportTarget.name}
          onClose={() => setReportTarget(null)}
          onSubmit={handleSubmitReport}
        />
      )}
    </div>
  );
}
