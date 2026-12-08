import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Eye, EyeOff, Search } from 'lucide-react';
import { api, extractApiError } from '../api';
import type { FormCategory, SubmissionRow } from '../api';

interface SubmissionsViewProps {
  onViewFormReport: (formId: number) => void;
}

function maskUsn(usn: string): string {
  if (usn.length <= 4) return '****';
  return `${usn.slice(0, 3)}****${usn.slice(-3)}`;
}

export default function SubmissionsView({ onViewFormReport }: SubmissionsViewProps) {
  const [rows, setRows] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | FormCategory>('All');
  const [showFullUsn, setShowFullUsn] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get<{ submissions: SubmissionRow[] }>('/submissions');
        if (active) setRows(res.data.submissions || []);
      } catch (err) {
        if (active) setError(extractApiError(err, 'Failed to load feedback submissions.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const departments = useMemo(() => {
    const unique = Array.from(new Set(rows.map((r) => r.department))).sort();
    return ['All', ...unique];
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (deptFilter !== 'All' && row.department !== deptFilter) return false;
      if (categoryFilter !== 'All' && row.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        row.form_title.toLowerCase().includes(q) ||
        row.student_usn.toLowerCase().includes(q) ||
        row.department.toLowerCase().includes(q) ||
        row.comment_preview.toLowerCase().includes(q)
      );
    });
  }, [rows, search, deptFilter, categoryFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            SQLite Record Ledger · <span className="font-mono">responses JOIN forms</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            View Submissions
          </h1>
          <p className="text-sm text-slate-600">
            Complete audit table of all submitted student evaluations showing submission ID, form title, department, average score, and date.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowFullUsn((prev) => !prev)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showFullUsn ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span>{showFullUsn ? 'Mask Student USNs' : 'Show Full USNs'}</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by USN, form title, department, or comment..."
            className="w-full h-10 pl-9 pr-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 focus:outline-none focus:border-blue-600"
          >
            {departments.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All Departments' : `Dept: ${d}`}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | FormCategory)}
            className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 focus:outline-none focus:border-blue-600"
          >
            <option value="All">All Categories</option>
            <option value="Teacher">Teacher</option>
            <option value="Course">Course</option>
            <option value="Facility">Facility</option>
          </select>

          <span className="text-xs font-mono text-slate-500 tabular-nums pl-1">
            {filtered.length} of {rows.length} rows
          </span>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
          No submissions match the current filter criteria.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 w-16">ID</th>
                  <th className="py-3 px-4">Student USN</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Feedback Form</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Avg Rating</th>
                  <th className="py-3 px-4">Submitted Date</th>
                  <th className="py-3 px-4 text-right">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      #{row.id}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900">
                      {showFullUsn ? row.student_usn : maskUsn(row.student_usn)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">
                      {row.department}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{row.form_title}</p>
                      {row.comment_preview && (
                        <p className="text-xs text-slate-500 line-clamp-1 max-w-md mt-0.5">
                          “{row.comment_preview}”
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{row.category}</td>
                    <td className="py-3 px-4 text-right font-mono font-medium tabular-nums text-slate-900">
                      {row.avg_rating > 0 ? `${row.avg_rating.toFixed(2)} / 5` : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {row.submitted_at ? row.submitted_at.slice(0, 10) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onViewFormReport(row.form_id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
