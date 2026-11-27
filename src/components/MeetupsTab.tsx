import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Check, Clock, MapPin, ShieldCheck, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { FREE_SLOT_CHIPS, formatYearLabel } from '../lib/campusData';
import { getCurrentWeekKey } from '../lib/weekKey';
import type { MeetupGroupMember, MeetupOptIn, Profile } from '../types/database';
import { StudentAvatar } from './Avatar';

interface MeetupsTabProps {
  profile: Profile;
}

export function MeetupsTab({ profile }: MeetupsTabProps) {
  const weekKey = getCurrentWeekKey();
  const [optIn, setOptIn] = useState<MeetupOptIn | null>(null);
  const [selectedSlots, setSelectedSlots] = useState<string[]>(profile.free_slots || []);
  const [groupMembers, setGroupMembers] = useState<MeetupGroupMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadMeetupState = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg('');

    try {
      const [optInRes, groupRes] = await Promise.all([
        supabase
          .from('meetup_opt_ins')
          .select('*')
          .eq('user_id', profile.id)
          .eq('week_key', weekKey)
          .maybeSingle(),
        supabase.rpc('get_my_meetup_group', { p_week_key: weekKey }),
      ]);

      if (!optInRes.error && optInRes.data) {
        const record = optInRes.data as MeetupOptIn;
        setOptIn(record);
        setSelectedSlots(record.free_slots || []);
      } else {
        setOptIn(null);
        setSelectedSlots(profile.free_slots || []);
      }

      if (!groupRes.error && Array.isArray(groupRes.data)) {
        setGroupMembers(groupRes.data as MeetupGroupMember[]);
      } else {
        setGroupMembers([]);
      }
    } finally {
      setLoading(false);
    }
  }, [profile.free_slots, profile.id, weekKey]);

  useEffect(() => {
    loadMeetupState();
  }, [loadMeetupState]);

  function toggleSlot(slot: string) {
    setErrorMsg('');
    setSelectedSlots((prev) =>
      prev.includes(slot) ? prev.filter((item) => item !== slot) : [...prev, slot]
    );
  }

  async function handleSaveOptIn(nextOptedIn: boolean) {
    if (!supabase) return;
    if (nextOptedIn && selectedSlots.length === 0) {
      setErrorMsg('Pick at least 1 free time slot so we can match your schedule.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    setStatusMessage('');

    try {
      const { data, error } = await supabase
        .from('meetup_opt_ins')
        .upsert(
          {
            user_id: profile.id,
            week_key: weekKey,
            free_slots: selectedSlots,
            opted_in: nextOptedIn,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,week_key' }
        )
        .select('*')
        .single();

      if (error) {
        setErrorMsg('Could not save your meetup preference. Please try again.');
        return;
      }

      setOptIn(data as MeetupOptIn);
      setStatusMessage(
        nextOptedIn
          ? 'You’re opted in for this week’s campus meetup!'
          : 'Opted out for this week.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCantMakeIt() {
    if (!supabase || groupMembers.length === 0) return;
    const groupId = groupMembers[0].group_id;
    setLeaving(true);
    setErrorMsg('');

    try {
      const { error } = await supabase
        .from('meetup_members')
        .update({ status: 'left' })
        .eq('group_id', groupId)
        .eq('user_id', profile.id);

      if (error) {
        setErrorMsg('Could not update your attendance. Please try again.');
        return;
      }

      setConfirmLeave(false);
      await loadMeetupState();
      setStatusMessage('Marked as unable to attend—your group has been updated.');
    } finally {
      setLeaving(false);
    }
  }

  const hasAssignedGroup = groupMembers.length > 0;
  const groupInfo = hasAssignedGroup ? groupMembers[0] : null;
  const activePeers = groupMembers.filter((m) => m.member_status === 'active');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">Weekly Meetup Roulette</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Opt in for <span className="font-medium text-ink tabular-nums">{weekKey}</span> to
            meet 2–3 compatible JECRC peers at a public campus spot.
          </p>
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

      {statusMessage && (
        <div className="rounded-2xl bg-teal-soft border border-teal/20 px-4 py-3 text-sm text-teal flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {loading ? (
        <div className="h-56 rounded-3xl bg-surface border border-border-warm animate-pulse" />
      ) : hasAssignedGroup && groupInfo ? (
        /* Assigned Group Card */
        <section className="bg-surface border border-border-warm rounded-3xl p-6 sm:p-8 space-y-6">
          {groupInfo.my_status === 'left' ? (
            <div className="text-center max-w-md mx-auto py-4 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-surface-muted text-ink-muted flex items-center justify-center mx-auto">
                <CalendarDays className="w-6 h-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold text-ink">You stepped out of this week’s meetup</h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                No worries—things come up! You can opt back in next week whenever your schedule is
                free.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-accent">
                    Your {weekKey} Meetup Group
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-ink">
                    {activePeers.length} JECRC students matched
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setConfirmLeave(true)}
                  className="min-h-[44px] px-4 rounded-xl border border-border-warm text-sm font-medium text-ink-muted hover:text-accent hover:border-accent/40 transition-colors whitespace-nowrap shrink-0"
                >
                  I can’t make it
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-teal-soft/60 border border-teal/15 p-4 flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-teal shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-teal">Suggested public spot</p>
                    <p className="text-sm font-bold text-ink mt-0.5">{groupInfo.campus_spot}</p>
                  </div>
                </div>
                <div className="rounded-2xl bg-accent-soft/60 border border-accent/15 p-4 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-accent">Overlapping free slot</p>
                    <p className="text-sm font-bold text-ink mt-0.5">{groupInfo.meeting_slot}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-ink">Group members</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activePeers.map((member) => (
                    <div
                      key={member.member_id}
                      className="rounded-2xl bg-canvas border border-border-warm p-3.5 flex items-center gap-3"
                    >
                      <StudentAvatar avatarId={member.member_avatar_id} size="md" />
                      <div className="min-w-0">
                        <p className="font-display font-semibold text-sm text-ink truncate">
                          {member.member_name}
                          {member.member_id === profile.id ? ' (You)' : ''}
                        </p>
                        <p className="text-xs text-ink-muted truncate">
                          {[formatYearLabel(member.member_year), member.member_branch]
                            .filter(Boolean)
                            .join(' · ') || 'JECRC University'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      ) : (
        /* Opt-In & Time Slot Picker */
        <section className="bg-surface border border-border-warm rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-accent">
                {optIn?.opted_in ? 'Opted in · Waiting for grouping' : 'Opt-in only'}
              </p>
              <h2 className="text-xl font-bold text-ink">
                {optIn?.opted_in
                  ? 'You’re in for this week’s meetup roulette'
                  : 'Want to meet 2–3 new people on campus this week?'}
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed max-w-2xl">
                {optIn?.opted_in
                  ? 'Your group of 3–4 compatible students and a public campus spot will appear here once the coordinator runs this week’s grouping.'
                  : 'Pick the campus slots when you are free this week. Groups are always 3–4 students, always in public campus places, and completely optional.'}
              </p>
            </div>
            <Users className="w-6 h-6 text-teal shrink-0 hidden sm:block" aria-hidden="true" />
          </div>

          <div className="space-y-2.5">
            <p className="text-sm font-semibold text-ink">
              Pick your free campus slots for {weekKey}
            </p>
            <div className="flex flex-wrap gap-2">
              {FREE_SLOT_CHIPS.map((slot) => {
                const active = selectedSlots.includes(slot);
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => toggleSlot(slot)}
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
          </div>

          <div className="pt-4 border-t border-border-warm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <ShieldCheck className="w-4 h-4 text-teal shrink-0" aria-hidden="true" />
              <span>Public campus spots only · Step out anytime</span>
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              {optIn?.opted_in && (
                <button
                  type="button"
                  onClick={() => handleSaveOptIn(false)}
                  disabled={saving}
                  className="min-h-[44px] px-4 rounded-xl border border-border-warm text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
                >
                  Opt out
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSaveOptIn(true)}
                disabled={saving}
                className="min-h-[44px] px-5 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-dark transition-colors disabled:opacity-60"
              >
                {saving
                  ? 'Saving...'
                  : optIn?.opted_in
                    ? 'Update free slots'
                    : 'Opt in for this week'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Safety Confirmation Modal for "I can't make it" */}
      {confirmLeave && (
        <div
          className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-sm bg-surface border border-border-warm rounded-t-3xl sm:rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-ink">Step out of this week’s meetup?</h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              We’ll let your group view show that you can’t make it so no one waits around for
              you.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmLeave(false)}
                disabled={leaving}
                className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-muted"
              >
                Keep my spot
              </button>
              <button
                type="button"
                onClick={handleCantMakeIt}
                disabled={leaving}
                className="min-h-[44px] px-5 rounded-xl bg-accent text-white text-sm font-medium hover:opacity-90 disabled:opacity-60"
              >
                {leaving ? 'Updating...' : 'I can’t make it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
