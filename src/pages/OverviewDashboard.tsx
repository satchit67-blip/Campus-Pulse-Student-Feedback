import React, { useEffect, useState } from 'react';
import { Award, BarChart3, Building2, FileSpreadsheet, Star, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, extractApiError } from '../api';
import type { OverviewStats, UserProfile } from '../api';

interface OverviewDashboardProps {
  user: UserProfile;
  onViewFormReport: (formId: number) => void;
  onNavigateTab: (tab: 'forms' | 'submissions' | 'database') => void;
}

const DEPT_COLORS = ['#1D4ED8', '#2563EB', '#0284C7', '#0D9488', '#4F46E5', '#64748B'];

export default function OverviewDashboard({
  user,
  onViewFormReport,
  onNavigateTab,
}: OverviewDashboardProps) {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get<OverviewStats>('/overview');
        if (active) setStats(res.data);
      } catch (err) {
        if (active) setError(extractApiError(err, 'Failed to load dashboard overview.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-10 w-64 bg-slate-200 rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {error || 'Overview data unavailable.'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            Institutional Analytics · {user.role === 'admin' ? 'Administrator' : 'Faculty'} ·{' '}
            <span className="font-mono">{user.username}</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Feedback Management Dashboard
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Consolidated SQLite summary across all student evaluations, highlighting total submissions, most active form, and department-wise participation.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('submissions')}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            View All Submissions
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('forms')}
            className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-sm font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Manage Forms
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Submissions</span>
            <FileSpreadsheet className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {stats.total_submissions}
          </p>
          <p className="text-xs text-slate-500">Persisted in SQLite feedback.db</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Most Active Form</span>
            <Award className="w-4 h-4 text-blue-600" />
          </div>
          {stats.most_popular_form ? (
            <>
              <button
                type="button"
                onClick={() => onViewFormReport(stats.most_popular_form!.id)}
                className="font-display text-base font-bold text-slate-900 hover:text-blue-700 text-left leading-snug line-clamp-2 transition-colors cursor-pointer"
              >
                {stats.most_popular_form.title}
              </button>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {stats.most_popular_form.total} submissions · {stats.most_popular_form.category}
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-base font-semibold text-slate-500">
                No submissions yet.
              </p>
              <p className="text-xs text-slate-400">Waiting for student responses</p>
            </>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Overall Mean Rating</span>
            <Star className="w-4 h-4 text-amber-500" />
          </div>
          <p className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {stats.total_submissions > 0 ? stats.overall_mean_rating.toFixed(2) : '—'}
            <span className="text-base font-normal text-slate-400"> / 5.00</span>
          </p>
          <p className="text-xs text-slate-500">Across {stats.total_forms} active evaluation forms</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Registered Accounts</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {stats.total_users}
          </p>
          <p className="text-xs text-slate-500">
            {stats.department_summary.length} participating departments
          </p>
        </div>
      </div>

      {/* Department-wise Feedback Summary (Table + Chart) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Department-wise Feedback Summary
              </h2>
              <p className="text-xs text-slate-500">
                Calculated via SQL <span className="font-mono">COUNT(*) / GROUP BY department</span> across all submitted evaluations.
              </p>
            </div>
            <Building2 className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
          </div>

          {stats.department_summary.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No department participation data yet. Submissions will appear here automatically.
            </div>
          ) : (
            <>
              <div className="w-full h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.department_summary}
                    margin={{ top: 10, right: 16, left: -16, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis
                      dataKey="department"
                      tick={{ fill: '#334155', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#64748B', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const row = payload[0].payload;
                        return (
                          <div className="bg-white border border-slate-200 rounded-lg shadow-md p-3 space-y-1">
                            <p className="text-xs font-mono font-semibold text-slate-900">
                              {row.department} Department
                            </p>
                            <p className="text-xs font-mono text-blue-700 tabular-nums">
                              Submissions: {row.total}
                            </p>
                            <p className="text-xs font-mono text-slate-600 tabular-nums">
                              Mean Score: {Number(row.avg_rating).toFixed(2)} / 5.00
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={56}>
                      {stats.department_summary.map((entry, idx) => (
                        <Cell
                          key={entry.department}
                          fill={DEPT_COLORS[idx % DEPT_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="pt-4 border-t border-slate-200 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-4">Department</th>
                      <th className="py-2 px-4 text-right">Total Submissions</th>
                      <th className="py-2 pl-4 text-right">Avg Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {stats.department_summary.map((row) => (
                      <tr key={row.department} className="hover:bg-slate-50/60">
                        <td className="py-2.5 pr-4 font-mono font-medium text-slate-900">
                          {row.department}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                          {row.total}
                        </td>
                        <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-700">
                          {row.avg_rating.toFixed(2)} / 5.00
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* Right Column: Category Summary + Quick Actions */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div className="space-y-0.5">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Category Breakdown
                </h2>
                <p className="text-xs text-slate-500">
                  Distribution across Teacher, Course, and Facility evaluations.
                </p>
              </div>
              <BarChart3 className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 px-3 text-right">Forms</th>
                    <th className="py-2 pl-3 text-right">Submissions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {stats.category_summary.map((cat) => (
                    <tr key={cat.category}>
                      <td className="py-3 pr-4 font-medium text-slate-900">{cat.category}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                        {cat.form_count}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono font-medium tabular-nums text-slate-900">
                        {cat.submission_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              SQLite Database Explorer
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Inspect live <span className="font-mono text-xs">users</span>,{' '}
              <span className="font-mono text-xs">forms</span>, and{' '}
              <span className="font-mono text-xs">responses</span> tables stored in{' '}
              <span className="font-mono text-xs">feedback.db</span>.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('database')}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:border-blue-600 hover:text-blue-700 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
              >
                Open SQLite Viewer
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
