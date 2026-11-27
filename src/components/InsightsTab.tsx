import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Lock, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { APP_CONFIG } from '../lib/config';
import type { CampusInsightsData, Profile } from '../types/database';

interface InsightsTabProps {
  profile: Profile;
  onProfileUpdated: (updated: Profile) => void;
}

export function InsightsTab({ profile, onProfileUpdated }: InsightsTabProps) {
  const [insights, setInsights] = useState<CampusInsightsData | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadInsights = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase.rpc('get_campus_insights');
      if (error) {
        setErrorMsg(
          'Could not load campus insights. Make sure you ran the latest supabase/schema.sql in your SQL Editor.'
        );
        return;
      }
      setInsights(data as CampusInsightsData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  async function handleToggleOptIn() {
    if (!supabase) return;
    setToggling(true);
    setErrorMsg('');
    try {
      const nextValue = !profile.insights_opt_in;
      const { data, error } = await supabase
        .from('profiles')
        .update({ insights_opt_in: nextValue })
        .eq('id', profile.id)
        .select('*')
        .single();

      if (error) {
        setErrorMsg('Could not update your dashboard participation.');
        return;
      }

      onProfileUpdated(data as Profile);
      await loadInsights();
    } finally {
      setToggling(false);
    }
  }

  const maxYearCount = Math.max(
    1,
    ...(insights?.students_by_year.map((item) => item.count) || [1])
  );
  const maxSkillCount = Math.max(
    1,
    ...(insights?.skills_comparison.flatMap((s) => [s.known_count, s.wanted_count]) || [1])
  );
  const maxLookingCount = Math.max(
    1,
    ...(insights?.looking_for.map((item) => item.count) || [1])
  );

  const branchesAvailable = insights?.top_interests_by_branch || [];
  const filteredBranches =
    selectedBranch === 'all'
      ? branchesAvailable
      : branchesAvailable.filter((b) => b.branch === selectedBranch);

  return (
    <div className="space-y-6">
      {/* Header + Participation Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">
            {APP_CONFIG.collegeName} Insights
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Anonymized trends across opted-in students. Groups under 5 are hidden or merged.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={profile.insights_opt_in}
          onClick={handleToggleOptIn}
          disabled={toggling}
          className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 self-start md:self-auto ${
            profile.insights_opt_in
              ? 'bg-teal text-white border-teal'
              : 'bg-surface text-ink-muted border-border-warm hover:text-ink'
          }`}
        >
          {toggling
            ? 'Updating...'
            : profile.insights_opt_in
              ? 'My data: Included'
              : 'My data: Excluded'}
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-accent-soft border border-accent/25 px-4 py-3 text-sm text-accent"
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-64 rounded-3xl bg-surface border border-border-warm animate-pulse"
            />
          ))}
        </div>
      ) : !insights || !insights.has_enough_data ? (
        <div className="bg-surface border border-border-warm rounded-3xl p-8 text-center max-w-xl mx-auto space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-soft text-teal flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-ink">Waiting for 5+ opted-in students</h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            To guarantee nobody can be identified individually, Campus Insights only unlocks once
            at least 5 opted-in students have completed onboarding (currently{' '}
            <span className="font-semibold text-ink tabular-nums">
              {insights?.total_participants ?? 0}
            </span>
            ).
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-surface-muted border border-border-warm px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal shrink-0" aria-hidden="true" />
              Aggregated from{' '}
              <strong className="text-ink tabular-nums">{insights.total_participants}</strong>{' '}
              opted-in students · Small cohorts (&lt; 5) suppressed
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* CHART 1: Students by Year */}
            <section className="bg-surface border border-border-warm rounded-3xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-ink">Students by year</h2>
                <p className="text-xs text-ink-muted">
                  Year groups with fewer than 5 students are merged or hidden
                </p>
              </div>

              {insights.students_by_year.length === 0 ? (
                <p className="text-sm text-ink-muted py-4">
                  No year cohort has 5+ opted-in students yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {insights.students_by_year.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink">{item.label}</span>
                        <span className="font-semibold text-teal tabular-nums">{item.count}</span>
                      </div>
                      <div className="h-3 rounded-full bg-surface-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-teal transition-all duration-300"
                          style={{ width: `${Math.round((item.count / maxYearCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* CHART 2: What Students Are Looking For */}
            <section className="bg-surface border border-border-warm rounded-3xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-ink">What students are looking for</h2>
                <p className="text-xs text-ink-muted">
                  Students can select more than one goal
                </p>
              </div>

              {insights.looking_for.length === 0 ? (
                <p className="text-sm text-ink-muted py-4">
                  Categories will appear once each reaches 5+ students.
                </p>
              ) : (
                <div className="space-y-3">
                  {insights.looking_for.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink">{item.label}</span>
                        <span className="font-semibold text-accent tabular-nums">
                          {item.count}
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-surface-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-accent transition-all duration-300"
                          style={{ width: `${Math.round((item.count / maxLookingCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* CHART 3: Most Wanted Skills vs Most Known Skills */}
            <section className="bg-surface border border-border-warm rounded-3xl p-6 space-y-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-ink">
                    Most wanted skills vs. most known skills
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Counts under 5 are hidden to protect individual privacy
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5 text-ink">
                    <span className="w-3 h-3 rounded-xs bg-teal inline-block" />
                    Students who know it
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-ink">
                    <span className="w-3 h-3 rounded-xs bg-accent inline-block" />
                    Want to learn it
                  </span>
                </div>
              </div>

              {insights.skills_comparison.length === 0 ? (
                <p className="text-sm text-ink-muted py-4">
                  Not enough skill entries (5+ per skill) yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  {insights.skills_comparison.map((row) => (
                    <div key={row.skill} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink">{row.skill}</span>
                        <span className="text-ink-muted tabular-nums">
                          Know:{' '}
                          <strong className="text-teal">
                            {row.known_count >= 5 ? row.known_count : '<5'}
                          </strong>{' '}
                          · Want:{' '}
                          <strong className="text-accent">
                            {row.wanted_count >= 5 ? row.wanted_count : '<5'}
                          </strong>
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2.5 rounded-full bg-surface-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-teal"
                            style={{
                              width: `${
                                row.known_count >= 5
                                  ? Math.round((row.known_count / maxSkillCount) * 100)
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                        <div className="h-2.5 rounded-full bg-surface-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{
                              width: `${
                                row.wanted_count >= 5
                                  ? Math.round((row.wanted_count / maxSkillCount) * 100)
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* CHART 4: Top Interests by Branch */}
            <section className="bg-surface border border-border-warm rounded-3xl p-6 space-y-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-ink">Top interests by branch</h2>
                  <p className="text-xs text-ink-muted">
                    Branches or interests with fewer than 5 students are merged or hidden
                  </p>
                </div>

                {branchesAvailable.length > 1 && (
                  <select
                    aria-label="Filter by branch"
                    value={selectedBranch}
                    onChange={(e) => setSelectedBranch(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-canvas border border-border-warm text-xs font-medium text-ink focus:border-teal focus:outline-none"
                  >
                    <option value="all">All branches ({branchesAvailable.length})</option>
                    {branchesAvailable.map((b) => (
                      <option key={b.branch} value={b.branch}>
                        {b.branch} ({b.student_count})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {filteredBranches.length === 0 ? (
                <div className="py-6 text-center space-y-2">
                  <BarChart3 className="w-6 h-6 text-teal mx-auto" aria-hidden="true" />
                  <p className="text-sm text-ink-muted">
                    No branch has at least 5 students sharing an interest yet.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredBranches.map((branchBlock) => {
                    const maxInt = Math.max(1, ...branchBlock.interests.map((i) => i.count));
                    return (
                      <div
                        key={branchBlock.branch}
                        className="rounded-2xl bg-canvas border border-border-warm p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display font-bold text-sm text-ink">
                            {branchBlock.branch}
                          </h3>
                          <span className="text-xs text-ink-muted tabular-nums">
                            {branchBlock.student_count} students
                          </span>
                        </div>
                        <div className="space-y-2">
                          {branchBlock.interests.slice(0, 5).map((item) => (
                            <div key={item.interest} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-ink">{item.interest}</span>
                                <span className="font-semibold text-teal tabular-nums">
                                  {item.count}
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-teal"
                                  style={{
                                    width: `${Math.round((item.count / maxInt) * 100)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
