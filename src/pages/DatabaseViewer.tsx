import React, { useCallback, useEffect, useState } from 'react';
import { Code2, Database, RefreshCw, Table2 } from 'lucide-react';
import { api, extractApiError } from '../api';
import type { DatabaseInspectData } from '../api';

type TableKey = 'responses' | 'users' | 'forms' | 'sqlite_sequence';

const SQL_DDL_REFERENCE = `CREATE TABLE IF NOT EXISTS users (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  username   TEXT UNIQUE NOT NULL,
  name       TEXT NOT NULL,
  role       TEXT NOT NULL CHECK(role IN ('student', 'teacher', 'admin')),
  department TEXT NOT NULL DEFAULT 'CSE',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS forms (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  title          TEXT NOT NULL,
  category       TEXT NOT NULL CHECK(category IN ('Teacher', 'Course', 'Facility')),
  description    TEXT DEFAULT '',
  created_by     TEXT NOT NULL,
  questions_json TEXT NOT NULL,
  created_at     TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS responses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  form_id      INTEGER NOT NULL,
  student_usn  TEXT NOT NULL,
  department   TEXT NOT NULL DEFAULT 'CSE',
  answers_json TEXT NOT NULL,
  submitted_at TEXT DEFAULT (datetime('now')),
  UNIQUE(form_id, student_usn),
  FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE
);`;

const SQL_QUERIES_REFERENCE = `-- Sample Insert (Parameterized)
INSERT INTO responses (form_id, student_usn, department, answers_json)
VALUES (?, ?, ?, ?);

-- Total submissions
SELECT COUNT(*) AS total FROM responses;

-- Most active / popular feedback form
SELECT f.title, COUNT(r.id) AS total
FROM responses r
JOIN forms f ON r.form_id = f.id
GROUP BY r.form_id
ORDER BY total DESC
LIMIT 1;

-- Department-wise feedback summary
SELECT department, COUNT(*) AS total
FROM responses
GROUP BY department
ORDER BY total DESC;`;

export default function DatabaseViewer() {
  const [data, setData] = useState<DatabaseInspectData | null>(null);
  const [activeTable, setActiveTable] = useState<TableKey>('responses');
  const [viewMode, setViewMode] = useState<'tables' | 'sql'>('tables');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadInspect = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<DatabaseInspectData>('/database/inspect');
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to inspect SQLite tables.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInspect();
  }, [loadInspect]);

  const rows = data ? data.tables[activeTable] || [] : [];
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            SQLite Database Inspector · <span className="font-mono">{data?.database_file || 'feedback.db'}</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            SQLite Database Viewer
          </h1>
          <p className="text-sm text-slate-600">
            Live read-only view of persisted tables (<span className="font-mono">users</span>,{' '}
            <span className="font-mono">forms</span>, <span className="font-mono">responses</span>) and parameterized SQL reporting queries.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('tables')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'tables'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Table Explorer</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('sql')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'sql'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>SQL Schema &amp; Queries</span>
            </button>
          </div>

          <button
            type="button"
            onClick={loadInspect}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {viewMode === 'sql' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-slate-950 text-slate-100 rounded-xl border border-slate-800 overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
              <span>SQL — CREATE TABLE (feedback.db)</span>
              <span>SQLite 3</span>
            </div>
            <pre className="p-5 text-xs font-mono leading-relaxed overflow-x-auto text-slate-200">
              <code>{SQL_DDL_REFERENCE}</code>
            </pre>
          </section>

          <section className="bg-slate-950 text-slate-100 rounded-xl border border-slate-800 overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
              <span>SQL — Parameterized Insert &amp; Reporting Queries</span>
              <span>GROUP BY / COUNT(*)</span>
            </div>
            <pre className="p-5 text-xs font-mono leading-relaxed overflow-x-auto text-slate-200">
              <code>{SQL_QUERIES_REFERENCE}</code>
            </pre>
          </section>
        </div>
      ) : (
        <div className="bg-slate-950 text-slate-100 rounded-xl border border-slate-800 overflow-hidden">
          {/* SQLite Viewer Header Bar */}
          <div className="px-5 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
            <div className="flex items-center gap-2.5 text-slate-200">
              <Database className="w-4 h-4 text-blue-400" />
              <span className="font-semibold">{data?.database_file || 'feedback.db'}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">{data?.engine || 'SQLite 3'}</span>
            </div>
            <span className="text-slate-400 tabular-nums">
              Table: <span className="text-white">{activeTable}</span> · Rows: {rows.length}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px]">
            {/* Left Tables Sidebar */}
            <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/50 p-4 space-y-2">
              <p className="text-[11px] font-mono text-slate-400 px-2 pb-1">TABLES</p>
              {(['responses', 'forms', 'users', 'sqlite_sequence'] as TableKey[]).map((tbl) => {
                const count = data?.tables[tbl]?.length ?? 0;
                const active = activeTable === tbl;
                return (
                  <button
                    key={tbl}
                    type="button"
                    onClick={() => setActiveTable(tbl)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-600/20 text-blue-200 border border-blue-500/40'
                        : 'text-slate-300 hover:bg-slate-800/70 border border-transparent'
                    }`}
                  >
                    <span>{tbl}</span>
                    <span className="tabular-nums text-slate-400">{count}</span>
                  </button>
                );
              })}
            </aside>

            {/* Right Table Grid */}
            <div className="lg:col-span-9 overflow-x-auto">
              {loading ? (
                <div className="p-8 text-xs font-mono text-slate-400">
                  Querying SQLite feedback.db...
                </div>
              ) : rows.length === 0 ? (
                <div className="p-8 text-xs font-mono text-slate-400">
                  Table "{activeTable}" has 0 rows.
                </div>
              ) : (
                <table className="w-full text-left border-collapse font-mono text-xs">
                  <thead>
                    <tr className="bg-slate-900/90 border-b border-slate-800 text-slate-300">
                      {columns.map((col) => (
                        <th key={col} className="py-2.5 px-3.5 font-medium whitespace-nowrap border-r border-slate-800/70 last:border-r-0">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-900/70">
                        {columns.map((col) => {
                          const raw = (row as Record<string, unknown>)[col];
                          const text =
                            raw === null || raw === undefined
                              ? 'NULL'
                              : typeof raw === 'object'
                              ? JSON.stringify(raw)
                              : String(raw);
                          return (
                            <td
                              key={col}
                              title={text}
                              className="py-2.5 px-3.5 text-slate-200 border-r border-slate-800/60 last:border-r-0 max-w-xs truncate tabular-nums"
                            >
                              {text}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
