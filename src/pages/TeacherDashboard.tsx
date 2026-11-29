import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { api, extractApiError } from '../api';
import type { FeedbackForm, FormCategory, UserProfile } from '../api';

interface TeacherDashboardProps {
  user: UserProfile;
  onViewReport: (formId: number) => void;
}

interface DraftQuestion {
  id: string;
  text: string;
  type: 'rating' | 'text';
}

const DEFAULT_DRAFT_QUESTIONS: DraftQuestion[] = [
  { id: 'q1', text: 'Overall clarity and structured delivery', type: 'rating' },
  { id: 'q2', text: 'Quality of learning materials and lab alignment', type: 'rating' },
  { id: 'q3', text: 'Suggestions or comments for improvement', type: 'text' },
];

export default function TeacherDashboard({ user, onViewReport }: TeacherDashboardProps) {
  const [forms, setForms] = useState<FeedbackForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<FormCategory>('Course');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState<DraftQuestion[]>(DEFAULT_DRAFT_QUESTIONS);

  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const fetchForms = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await api.get('/forms');
      setForms(response.data.forms || []);
    } catch (err) {
      setLoadError(extractApiError(err, 'Failed to load published feedback forms.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchForms();
  }, [fetchForms]);

  const handleAddQuestion = (type: 'rating' | 'text') => {
    const nextId = `q_${Date.now()}_${questions.length + 1}`;
    setQuestions((prev) => [...prev, { id: nextId, text: '', type }]);
  };

  const handleRemoveQuestion = (id: string) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const handleUpdateQuestion = (id: string, field: 'text' | 'type', value: string) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === id
          ? { ...q, [field]: field === 'type' ? (value as 'rating' | 'text') : value }
          : q
      )
    );
  };

  const handleCreateForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateSuccess(null);

    if (title.trim().length < 3) {
      setCreateError('Please enter a form title (at least 3 characters).');
      return;
    }

    const cleanedQuestions = questions
      .map((q, idx) => ({
        id: `q${idx + 1}`,
        text: q.text.trim(),
        type: q.type,
      }))
      .filter((q) => q.text.length > 0);

    if (cleanedQuestions.length === 0) {
      setCreateError('Add at least one non-empty question before publishing.');
      return;
    }

    setCreating(true);
    try {
      const response = await api.post('/forms', {
        title: title.trim(),
        category,
        description: description.trim(),
        created_by: user.username,
        questions: cleanedQuestions,
      });
      const createdForm: FeedbackForm = response.data.form;
      setForms((prev) => [createdForm, ...prev]);
      setTitle('');
      setDescription('');
      setQuestions(DEFAULT_DRAFT_QUESTIONS);
      setCreateSuccess(`Published "${createdForm.title}". Students can submit responses immediately.`);
    } catch (err) {
      setCreateError(extractApiError(err, 'Unable to create form. Please check your inputs.'));
    } finally {
      setCreating(false);
    }
  };

  const totalResponsesAcrossAll = forms.reduce((sum, f) => sum + (f.response_count || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Aggregate Metrics */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            {user.role === 'admin' ? 'Administrator Console' : 'Faculty Workspace'} ·{' '}
            <span className="font-mono">{user.username}</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Feedback Forms &amp; Builder
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Publish structured evaluations with custom 1–5 star criteria and open reflection prompts, or inspect live analytics and AI executive summaries.
          </p>
        </div>

        <div className="flex items-center gap-8 shrink-0">
          <div>
            <p className="text-xs text-slate-500">Published Forms</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {forms.length}
            </p>
          </div>
          <div className="h-9 w-px bg-slate-200" />
          <div>
            <p className="text-xs text-slate-500">Total Submissions</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-blue-700">
              {totalResponsesAcrossAll}
            </p>
          </div>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Published Forms Directory */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Published Feedback Forms
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {forms.length} active
            </span>
          </div>

          {loadError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {loadError}
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : forms.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No feedback forms created yet. Use the builder on the right to publish your first evaluation.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {forms.map((form) => {
                const ratingCount = form.questions.filter((q) => q.type === 'rating').length;
                const textCount = form.questions.filter((q) => q.type === 'text').length;
                return (
                  <div
                    key={form.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">{form.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {form.response_count} {form.response_count === 1 ? 'response' : 'responses'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {ratingCount} rating, {textCount} text
                        </span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        {form.title}
                      </h3>
                      {form.description && (
                        <p className="text-sm text-slate-600 line-clamp-2">{form.description}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onViewReport(form.id)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:border-blue-600 hover:text-blue-700 text-sm font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <BarChart3 className="w-4 h-4" />
                      <span>View Report</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Dynamic Form Builder */}
        <section className="lg:col-span-5">
          <form
            onSubmit={handleCreateForm}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="space-y-1 pb-4 border-b border-slate-200">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Create New Form
              </h2>
              <p className="text-xs text-slate-500">
                Configure target category and custom rating or comment questions.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="form-title" className="block text-sm font-medium text-slate-700">
                Form Title
              </label>
              <input
                id="form-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Computer Networks - BCS502"
                required
                className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Category</label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {(['Teacher', 'Course', 'Facility'] as FormCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`py-1.5 px-3 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                      category === cat
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="form-desc" className="block text-sm font-medium text-slate-700">
                Description <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                id="form-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief context shown to students before rating..."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
              />
            </div>

            {/* Dynamic Questions Editor */}
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">
                  Questions ({questions.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddQuestion('rating')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Rating</span>
                  </button>
                  <span className="text-slate-300">/</span>
                  <button
                    type="button"
                    onClick={() => handleAddQuestion('text')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Text</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {questions.map((q, index) => (
                  <div key={q.id} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 pt-2.5 w-5 shrink-0 tabular-nums">
                      {index + 1}.
                    </span>
                    <div className="flex-1 space-y-1.5">
                      <input
                        type="text"
                        value={q.text}
                        onChange={(e) => handleUpdateQuestion(q.id, 'text', e.target.value)}
                        placeholder={
                          q.type === 'rating'
                            ? 'Enter 1–5 star evaluation question...'
                            : 'Enter open-ended comment prompt...'
                        }
                        required
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                      <div className="flex items-center justify-between">
                        <select
                          aria-label={`Question ${index + 1} type`}
                          value={q.type}
                          onChange={(e) => handleUpdateQuestion(q.id, 'type', e.target.value)}
                          className="text-xs text-slate-600 bg-transparent border-none p-0 focus:outline-none cursor-pointer"
                        >
                          <option value="rating">Type: 1–5 Star Rating</option>
                          <option value="text">Type: Written Comment</option>
                        </select>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveQuestion(q.id)}
                            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                            aria-label={`Remove question ${index + 1}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {createError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {createError}
              </div>
            )}

            {createSuccess && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{createSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={creating}
              className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{creating ? 'Publishing Form...' : 'Publish Feedback Form'}</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
