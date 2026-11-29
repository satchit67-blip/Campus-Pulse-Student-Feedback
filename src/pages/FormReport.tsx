import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Loader2,
  MessageSquareText,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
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
import type { AiSummaryData, FormReportData } from '../api';

interface FormReportProps {
  formId: number;
  onBack: () => void;
}

export default function FormReport({ formId, onBack }: FormReportProps) {
  const [report, setReport] = useState<FormReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [aiSummary, setAiSummary] = useState<AiSummaryData | null>(null);
  const [aiSource, setAiSource] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadReport() {
      setLoading(true);
      setError(null);
      setAiSummary(null);
      setAiError(null);
      try {
        const response = await api.get(`/forms/${formId}/report`);
        if (active) {
          setReport(response.data);
        }
      } catch (err) {
        if (active) {
          setError(extractApiError(err, 'Unable to load analytics report for this form.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadReport();
    return () => {
      active = false;
    };
  }, [formId]);

  const handleGenerateAiSummary = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const response = await api.post(`/forms/${formId}/ai-summary`);
      setAiSummary(response.data.summary);
      setAiSource(response.data.source || 'gemini-2.5-flash');
    } catch (err) {
      setAiError(extractApiError(err, 'Failed to generate AI executive summary.'));
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-10 w-48 bg-slate-200 rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Forms</span>
        </button>
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {error || 'Report data is unavailable.'}
        </div>
      </div>
    );
  }

  const getBarColor = (score: number) => {
    if (score >= 4.2) return '#1D4ED8';
    if (score >= 3.2) return '#2563EB';
    return '#D97706';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb + Header Action */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">{report.form.category}</span>
            <span aria-hidden="true">·</span>
            <span>Created by {report.form.created_by}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {report.form.title}
          </h1>
          {report.form.description && (
            <p className="text-sm text-slate-600 max-w-2xl">{report.form.description}</p>
          )}
        </div>

        <button
          type="button"
          onClick={handleGenerateAiSummary}
          disabled={aiLoading || report.total_responses === 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {aiLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>{aiLoading ? 'Synthesizing Brief...' : 'Generate AI Executive Summary'}</span>
        </button>
      </div>

      {/* KPI Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Responses</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {report.total_responses}
          </p>
          <p className="text-xs text-slate-500">Verified unique student submissions</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Overall Mean Score</span>
            <Star className="w-4 h-4 text-amber-500" />
          </div>
          <p className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {report.total_responses > 0 ? report.overall_average.toFixed(2) : '—'}
            <span className="text-base font-normal text-slate-400"> / 5.00</span>
          </p>
          <p className="text-xs text-slate-500">
            Across {report.rating_stats.length} quantitative rating criteria
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Written Comments</span>
            <MessageSquareText className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {report.comments.length}
          </p>
          <p className="text-xs text-slate-500">Anonymized qualitative reflections</p>
        </div>
      </div>

      {/* AI Executive Summary Section */}
      {(aiError || aiSummary) && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-200">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              AI Executive Summary
            </h2>
            {aiSource && (
              <span className="text-xs font-mono text-slate-500">
                Generated with {aiSource}
              </span>
            )}
          </div>

          {aiError ? (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {aiError}
            </div>
          ) : (
            aiSummary && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-emerald-700">01. Key Strengths</p>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {aiSummary.key_strengths}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-amber-700">02. Areas for Improvement</p>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {aiSummary.areas_for_improvement}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-blue-700">03. Actionable Recommendation</p>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {aiSummary.actionable_recommendation}
                  </p>
                </div>
              </div>
            )
          )}
        </section>
      )}

      {/* Analytics Bar Chart + Per-Question Breakdown */}
      {report.total_responses === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Awaiting Student Submissions
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Once students submit feedback for this form, rating bar charts, score breakdowns, and AI executive summaries will populate here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Bar Chart Panel */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Average Score by Question
              </h2>
              <p className="text-xs text-slate-500">
                Scale from 1.0 (Poor) to 5.0 (Excellent). Hover any bar to inspect full question details.
              </p>
            </div>

            {report.rating_stats.length > 0 ? (
              <div className="w-full h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.rating_stats}
                    margin={{ top: 12, right: 16, left: -12, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis
                      dataKey="short_label"
                      tick={{ fill: '#475569', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 5]}
                      ticks={[0, 1, 2, 3, 4, 5]}
                      tick={{ fill: '#64748B', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const item = payload[0].payload;
                        return (
                          <div className="bg-white border border-slate-200 rounded-lg shadow-md p-3 max-w-xs space-y-1">
                            <p className="text-xs font-mono font-semibold text-slate-500">
                              {item.short_label}
                            </p>
                            <p className="text-sm font-medium text-slate-900 leading-snug">
                              {item.question_text}
                            </p>
                            <p className="text-xs font-mono text-blue-700 tabular-nums pt-1">
                              Average: {Number(item.average_score).toFixed(2)} / 5.00 ({item.response_count} ratings)
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="average_score" radius={[6, 6, 0, 0]} maxBarSize={56}>
                      {report.rating_stats.map((entry) => (
                        <Cell key={entry.question_id} fill={getBarColor(entry.average_score)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-10 text-center">
                This form contains only open-ended text questions.
              </p>
            )}

            {/* Tabular Breakdown */}
            {report.rating_stats.length > 0 && (
              <div className="pt-4 border-t border-slate-200 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-3 w-12">Code</th>
                      <th className="py-2 pr-4">Criterion</th>
                      <th className="py-2 text-right w-24">Avg Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {report.rating_stats.map((stat) => (
                      <tr key={stat.question_id}>
                        <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">
                          {stat.short_label}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-800">{stat.question_text}</td>
                        <td className="py-2.5 text-right font-mono font-medium tabular-nums text-slate-900">
                          {stat.average_score.toFixed(2)} / 5
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Written Comments Column */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-baseline justify-between pb-3 border-b border-slate-200">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Student Comments
              </h2>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {report.comments.length} entries
              </span>
            </div>

            {report.comments.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No written comments submitted for this evaluation yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {report.comments.map((item, idx) => (
                  <article key={item.id} className="py-4 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="font-mono">Anonymous #{idx + 1}</span>
                      <span className="font-mono tabular-nums">
                        {item.submitted_at ? item.submitted_at.slice(0, 10) : ''}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed">{item.comment}</p>
                    <p className="text-xs text-slate-500">Prompt: {item.question_text}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
