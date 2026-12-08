import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Send, Star } from 'lucide-react';
import { api, extractApiError } from '../api';
import type { FeedbackForm, FormCategory, UserProfile } from '../api';

interface StudentDashboardProps {
  user: UserProfile;
}

const CATEGORIES: Array<'All' | FormCategory> = ['All', 'Teacher', 'Course', 'Facility'];
const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Needs work',
  3: 'Satisfactory',
  4: 'Good',
  5: 'Excellent',
};

export default function StudentDashboard({ user }: StudentDashboardProps) {
  const [forms, setForms] = useState<FeedbackForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'All' | FormCategory>('All');
  const [selectedFormId, setSelectedFormId] = useState<number | null>(null);

  const [answers, setAnswers] = useState<Record<string, number | string>>({});
  const [hoveredRatings, setHoveredRatings] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const fetchForms = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await api.get('/forms', {
        params: { student_usn: user.username },
      });
      const fetched: FeedbackForm[] = response.data.forms || [];
      setForms(fetched);
      setSelectedFormId((prev) => {
        if (prev && fetched.some((f) => f.id === prev)) return prev;
        const firstPending = fetched.find((f) => !f.has_submitted);
        return firstPending ? firstPending.id : fetched[0]?.id ?? null;
      });
    } catch (err) {
      setLoadError(extractApiError(err, 'Could not load active feedback forms.'));
    } finally {
      setLoading(false);
    }
  }, [user.username]);

  useEffect(() => {
    fetchForms();
  }, [fetchForms]);

  const filteredForms = useMemo(() => {
    if (activeCategory === 'All') return forms;
    return forms.filter((f) => f.category === activeCategory);
  }, [forms, activeCategory]);

  const selectedForm = useMemo(() => {
    const match = filteredForms.find((f) => f.id === selectedFormId);
    return match ?? filteredForms[0] ?? null;
  }, [filteredForms, selectedFormId]);

  useEffect(() => {
    setAnswers({});
    setHoveredRatings({});
    setSubmitError(null);
    setSubmitSuccess(null);
  }, [selectedForm?.id]);

  const completedCount = forms.filter((f) => f.has_submitted).length;
  const pendingCount = forms.length - completedCount;

  const handleSelectRating = (questionId: string, value: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    setSubmitError(null);
  };

  const handleTextChange = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForm) return;

    setSubmitError(null);
    setSubmitSuccess(null);

    // Ensure all rating questions have a selected value
    for (const q of selectedForm.questions) {
      if (q.type === 'rating') {
        const val = Number(answers[q.id]);
        if (!val || val < 1 || val > 5) {
          setSubmitError(`Please select a 1–5 star rating for "${q.text}".`);
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const response = await api.post(`/forms/${selectedForm.id}/submit`, {
        student_usn: user.username,
        department: user.department || 'CSE',
        answers,
      });
      setSubmitSuccess(response.data.message || 'Feedback submitted successfully.');
      setForms((prev) =>
        prev.map((f) =>
          f.id === selectedForm.id
            ? { ...f, has_submitted: true, response_count: f.response_count + 1 }
            : f
        )
      );
    } catch (err) {
      setSubmitError(extractApiError(err, 'Failed to submit feedback. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Page Header & Summary Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            Student Evaluation Workspace · <span className="font-mono">{user.username}</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Active Feedback Forms
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Share honest evaluations for your courses, faculty, and campus facilities. Responses are aggregated anonymously; each student may submit once per form.
          </p>
        </div>

        <div className="flex items-center gap-8 shrink-0">
          <div>
            <p className="text-xs text-slate-500">Pending</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {pendingCount}
            </p>
          </div>
          <div className="h-9 w-px bg-slate-200" />
          <div>
            <p className="text-xs text-slate-500">Completed</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-emerald-700">
              {completedCount}
            </p>
          </div>
          <div className="h-9 w-px bg-slate-200" />
          <div>
            <p className="text-xs text-slate-500">Total Active</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {forms.length}
            </p>
          </div>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            const count =
              cat === 'All' ? forms.length : forms.filter((f) => f.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}{' '}
                <span className="font-mono text-xs text-slate-400 tabular-nums ml-1">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loadError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
          <div className="lg:col-span-8 h-96 rounded-xl bg-white border border-slate-200 animate-pulse" />
        </div>
      ) : filteredForms.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <ClipboardList className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No forms in {activeCategory}
          </h2>
          <p className="text-sm text-slate-500">
            Switch to another category or check back when faculty publish new evaluations.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Form Selector List */}
          <div className="lg:col-span-4 space-y-2.5">
            {filteredForms.map((form) => {
              const isSelected = selectedForm?.id === form.id;
              return (
                <button
                  key={form.id}
                  type="button"
                  onClick={() => setSelectedFormId(form.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white border-blue-600 ring-1 ring-blue-600/20'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-sm font-semibold text-slate-900 leading-snug">
                      {form.title}
                    </h3>
                    {form.has_submitted && (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-label="Submitted"
                      />
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                    <span>{form.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {form.questions.length} questions
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={form.has_submitted ? 'text-emerald-700 font-medium' : 'text-blue-700 font-medium'}>
                      {form.has_submitted ? 'Submitted' : 'Open'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Evaluation Detail Form */}
          <div className="lg:col-span-8">
            {selectedForm && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
                <div className="pb-6 border-b border-slate-200 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{selectedForm.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Published by {selectedForm.created_by}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {selectedForm.response_count}{' '}
                      {selectedForm.response_count === 1 ? 'response' : 'responses'} so far
                    </span>
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    {selectedForm.title}
                  </h2>
                  {selectedForm.description && (
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {selectedForm.description}
                    </p>
                  )}
                </div>

                {selectedForm.has_submitted ? (
                  <div className="py-10 px-4 text-center space-y-3">
                    <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      Feedback Already Submitted
                    </h3>
                    <p className="text-sm text-slate-600 max-w-md mx-auto">
                      {submitSuccess ||
                        `Your submission under USN ${user.username} is recorded. Duplicate entries for the same form are disabled to keep institutional scores accurate.`}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-7">
                    {selectedForm.questions.map((question, idx) => {
                      const currentRating = Number(answers[question.id] || 0);
                      const previewRating = hoveredRatings[question.id] || currentRating;

                      return (
                        <div
                          key={question.id}
                          className="pb-6 border-b border-slate-100 last:border-b-0 last:pb-0 space-y-3"
                        >
                          <div className="flex items-baseline gap-2.5">
                            <span className="font-mono text-xs font-medium text-slate-400 tabular-nums shrink-0">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <label className="text-sm sm:text-base font-medium text-slate-900 leading-snug">
                              {question.text}
                              {question.type === 'rating' && (
                                <span className="text-red-600 ml-1" aria-hidden="true">
                                  *
                                </span>
                              )}
                            </label>
                          </div>

                          {question.type === 'rating' ? (
                            <div className="pl-7 flex flex-wrap items-center gap-4">
                              <div
                                className="inline-flex items-center gap-1"
                                onMouseLeave={() =>
                                  setHoveredRatings((prev) => ({ ...prev, [question.id]: 0 }))
                                }
                                role="radiogroup"
                                aria-label={question.text}
                              >
                                {[1, 2, 3, 4, 5].map((starValue) => {
                                  const filled = starValue <= previewRating;
                                  return (
                                    <button
                                      key={starValue}
                                      type="button"
                                      onClick={() => handleSelectRating(question.id, starValue)}
                                      onMouseEnter={() =>
                                        setHoveredRatings((prev) => ({
                                          ...prev,
                                          [question.id]: starValue,
                                        }))
                                      }
                                      aria-label={`Rate ${starValue} out of 5`}
                                      aria-checked={currentRating === starValue}
                                      role="radio"
                                      className="p-1.5 rounded-md hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-blue-600 transition-colors cursor-pointer"
                                    >
                                      <Star
                                        className={`w-6 h-6 transition-colors ${
                                          filled
                                            ? 'fill-amber-500 text-amber-500'
                                            : 'text-slate-300'
                                        }`}
                                      />
                                    </button>
                                  );
                                })}
                              </div>
                              <span className="text-xs font-medium text-slate-600 min-w-[100px]">
                                {previewRating > 0 ? (
                                  <>
                                    <span className="font-mono tabular-nums text-slate-900">
                                      {previewRating}/5
                                    </span>{' '}
                                    · {RATING_LABELS[previewRating]}
                                  </>
                                ) : (
                                  <span className="text-slate-400">Select rating</span>
                                )}
                              </span>
                            </div>
                          ) : (
                            <div className="pl-7">
                              <textarea
                                rows={3}
                                value={typeof answers[question.id] === 'string' ? (answers[question.id] as string) : ''}
                                onChange={(e) => handleTextChange(question.id, e.target.value)}
                                placeholder="Write specific, constructive feedback (optional)..."
                                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors resize-y"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {submitError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                      >
                        {submitError}
                      </div>
                    )}

                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <p className="text-xs text-slate-500">
                        Submitting as <span className="font-mono text-slate-700">{user.username}</span>. Identity is hidden in faculty reports.
                      </p>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>{submitting ? 'Submitting...' : 'Submit Feedback'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
