const KEYS = {
  USERS: 'campuspulse_db_users',
  FORMS: 'campuspulse_db_forms',
  RESPONSES: 'campuspulse_db_responses',
  ACTIVE_USER: 'campuspulse_user',
};

const SEED_USERS = [
  { id: 1, username: '1TD25CS268', name: 'Satchit S', role: 'student', created_at: '2026-08-01 09:00:00' },
  { id: 2, username: '1BY25CS059', name: 'Ashish Kumar Tambre', role: 'student', created_at: '2026-08-01 09:05:00' },
  { id: 3, username: '1BY25CS102', name: 'Rohan Kulkarni', role: 'student', created_at: '2026-08-01 09:10:00' },
  { id: 4, username: '1BY25CS115', name: 'Meera Nair', role: 'student', created_at: '2026-08-01 09:15:00' },
  { id: 5, username: 'dr_shanthi', name: 'Dr. Shanthi D L', role: 'teacher', created_at: '2026-08-01 09:20:00' },
  { id: 6, username: 'admin_bmsit', name: 'Dr. Narasimha Murthy M S', role: 'admin', created_at: '2026-08-01 09:25:00' },
];

const SEED_FORMS = [
  {
    id: 1,
    title: 'DSA Faculty Evaluation - Dr. Shanthi D L',
    category: 'Teacher',
    description: 'End-of-module faculty teaching evaluation for Dr. Shanthi D L — Data Structures & Algorithms (BCS304, 3rd Semester CSE).',
    created_by: 'dr_shanthi',
    created_at: '2026-10-12 10:00:00',
    questions: [
      { id: 'q1', text: 'Clarity of lectures and conceptual explanations', type: 'rating' },
      { id: 'q2', text: 'Coverage of process scheduling, deadlocks, and memory management', type: 'rating' },
      { id: 'q3', text: 'Alignment between classroom theory and Unix/C lab sessions', type: 'rating' },
      { id: 'q4', text: 'Availability and responsiveness for doubt resolution', type: 'rating' },
      { id: 'q5', text: 'What worked well and what should be improved in this class?', type: 'text' },
    ],
  },
  {
    id: 2,
    title: 'Data Structures & Applications - BCS304',
    category: 'Course',
    description: 'Curriculum pacing, lab exercise effectiveness, and study material review for BCS304.',
    created_by: 'admin_bmsit',
    created_at: '2026-10-14 11:30:00',
    questions: [
      { id: 'q1', text: 'Relevance of syllabus topics to coding interviews and software design', type: 'rating' },
      { id: 'q2', text: 'Quality of lab exercises (trees, graphs, hashing, linked lists)', type: 'rating' },
      { id: 'q3', text: 'Pacing of assignments and internal assessment difficulty', type: 'rating' },
      { id: 'q4', text: 'Quality of reference slides and practice problem sets', type: 'rating' },
      { id: 'q5', text: 'Suggestions for course curriculum or lab enhancements', type: 'text' },
    ],
  },
  {
    id: 3,
    title: 'BMSIT Main Food Court',
    category: 'Facility',
    description: 'Campus dining hygiene, peak-hour service turnaround, and menu satisfaction survey.',
    created_by: 'admin_bmsit',
    created_at: '2026-10-18 14:15:00',
    questions: [
      { id: 'q1', text: 'Cleanliness, table sanitization, and kitchen hygiene standards', type: 'rating' },
      { id: 'q2', text: 'Food quality, freshness, and menu variety', type: 'rating' },
      { id: 'q3', text: 'Queue management and service speed during peak lunch hours', type: 'rating' },
      { id: 'q4', text: 'Value for money and UPI/digital payment convenience', type: 'rating' },
      { id: 'q5', text: 'Share specific suggestions for improving the food court experience', type: 'text' },
    ],
  },
];

const SEED_RESPONSES = [
  {
    id: 1,
    form_id: 1,
    student_usn: '1BY25CS059',
    submitted_at: '2026-11-10 10:12:00',
    answers: {
      q1: 5,
      q2: 5,
      q3: 4,
      q4: 5,
      q5: 'Dr. Shanthi D L explains trees, graphs, and recursion with crisp step-by-step traces. Sharing solved dry-run problems before IA-2 would help even more.',
    },
  },
  {
    id: 2,
    form_id: 1,
    student_usn: '1BY25CS102',
    submitted_at: '2026-11-11 14:22:00',
    answers: {
      q1: 4,
      q2: 4,
      q3: 3,
      q4: 4,
      q5: 'Theory classes are structured and clear, though the Linux pthreads lab felt rushed toward the end of the semester.',
    },
  },
  {
    id: 3,
    form_id: 1,
    student_usn: '1BY25CS115',
    submitted_at: '2026-11-12 16:40:00',
    answers: {
      q1: 5,
      q2: 4,
      q3: 4,
      q4: 5,
      q5: 'Very approachable during office hours. Adding one dedicated recap session on virtual memory page replacement would make exam prep smoother.',
    },
  },
  {
    id: 4,
    form_id: 2,
    student_usn: '1TD25CS268',
    submitted_at: '2026-11-13 09:45:00',
    answers: {
      q1: 5,
      q2: 4,
      q3: 4,
      q4: 4,
      q5: 'Graph traversal and BST lab exercises built solid intuition. More timed dry-run practice on recursion and dynamic allocation would strengthen fundamentals.',
    },
  },
  {
    id: 5,
    form_id: 2,
    student_usn: '1BY25CS059',
    submitted_at: '2026-11-14 11:20:00',
    answers: {
      q1: 5,
      q2: 5,
      q3: 4,
      q4: 5,
      q5: 'Well-organized syllabus directly aligned with placement preparation. The visual trace handouts for AVL rotations were super useful.',
    },
  },
  {
    id: 6,
    form_id: 2,
    student_usn: '1BY25CS102',
    submitted_at: '2026-11-15 15:05:00',
    answers: {
      q1: 4,
      q2: 4,
      q3: 3,
      q4: 4,
      q5: 'Strong problem sets overall, but assignment deadlines clustered right before internals. Spreading submissions weekly would improve code quality.',
    },
  },
  {
    id: 7,
    form_id: 3,
    student_usn: '1BY25CS059',
    submitted_at: '2026-11-16 13:15:00',
    answers: {
      q1: 4,
      q2: 4,
      q3: 2,
      q4: 4,
      q5: 'South Indian breakfast counters are clean and affordable, but the lunch billing queue between 1:00 PM and 1:30 PM takes over 15 minutes.',
    },
  },
  {
    id: 8,
    form_id: 3,
    student_usn: '1BY25CS102',
    submitted_at: '2026-11-17 13:45:00',
    answers: {
      q1: 4,
      q2: 3,
      q3: 2,
      q4: 4,
      q5: 'Adding an extra UPI token counter and more shaded seating near the North Block entrance would significantly reduce lunch congestion.',
    },
  },
  {
    id: 9,
    form_id: 3,
    student_usn: '1BY25CS115',
    submitted_at: '2026-11-18 17:10:00',
    answers: {
      q1: 5,
      q2: 4,
      q3: 3,
      q4: 5,
      q5: 'Staff maintain clean counters and prices are very student-friendly. Including healthier evening snack options like sprouts or fruit bowls would be appreciated.',
    },
  },
];

function createError(status, detail) {
  const err = new Error(detail);
  err.status = status;
  err.response = { status, data: { detail } };
  return err;
}

function nowTimestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function readCollection(key, seed) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(seed));
      return JSON.parse(JSON.stringify(seed));
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.setItem(key, JSON.stringify(seed));
      return JSON.parse(JSON.stringify(seed));
    }
    return parsed;
  } catch {
    return JSON.parse(JSON.stringify(seed));
  }
}

function writeCollection(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

export function ensureSeededStorage() {
  readCollection(KEYS.USERS, SEED_USERS);
  readCollection(KEYS.FORMS, SEED_FORMS);
  readCollection(KEYS.RESPONSES, SEED_RESPONSES);
}

function buildReport(formId) {
  ensureSeededStorage();
  const forms = readCollection(KEYS.FORMS, SEED_FORMS);
  const form = forms.find((f) => f.id === formId);
  if (!form) throw createError(404, 'Feedback form not found.');

  const allResponses = readCollection(KEYS.RESPONSES, SEED_RESPONSES);
  const formResponses = allResponses
    .filter((r) => r.form_id === formId)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));

  const ratingStats = form.questions
    .filter((q) => q.type === 'rating')
    .map((q, idx) => {
      const scores = [];
      const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const r of formResponses) {
        const val = Number(r.answers[q.id]);
        if (val >= 1 && val <= 5) {
          scores.push(val);
          distribution[Math.round(val)] = (distribution[Math.round(val)] || 0) + 1;
        }
      }
      const avg =
        scores.length > 0
          ? Number((scores.reduce((s, x) => s + x, 0) / scores.length).toFixed(2))
          : 0;
      return {
        question_id: q.id,
        short_label: `Q${idx + 1}`,
        question_text: q.text,
        average_score: avg,
        response_count: scores.length,
        distribution,
      };
    });

  const overallAverage =
    ratingStats.length > 0 && formResponses.length > 0
      ? Number(
          (ratingStats.reduce((s, item) => s + item.average_score, 0) / ratingStats.length).toFixed(2)
        )
      : 0;

  const comments = [];
  for (const q of form.questions.filter((item) => item.type === 'text')) {
    for (const r of formResponses) {
      const text = typeof r.answers[q.id] === 'string' ? r.answers[q.id].trim() : '';
      if (text) {
        comments.push({
          id: `${r.id}-${q.id}`,
          question_text: q.text,
          comment: text,
          submitted_at: r.submitted_at,
        });
      }
    }
  }

  return {
    form: {
      id: form.id,
      title: form.title,
      category: form.category,
      description: form.description,
      created_by: form.created_by,
      created_at: form.created_at,
    },
    total_responses: formResponses.length,
    overall_average: overallAverage,
    rating_stats: ratingStats,
    comments,
  };
}

export const localApi = {
  async get(url, config = {}) {
    ensureSeededStorage();
    if (url === '/forms' || url === '/api/forms') {
      const forms = readCollection(KEYS.FORMS, SEED_FORMS);
      const responses = readCollection(KEYS.RESPONSES, SEED_RESPONSES);
      const studentUsn = String(config.params?.student_usn || '').trim().toLowerCase();
      const enriched = [...forms]
        .sort((a, b) => b.id - a.id)
        .map((f) => {
          const formResponses = responses.filter((r) => r.form_id === f.id);
          return {
            ...f,
            response_count: formResponses.length,
            has_submitted: Boolean(
              studentUsn && formResponses.some((r) => r.student_usn.toLowerCase() === studentUsn)
            ),
          };
        });
      return { data: { forms: enriched } };
    }

    const reportMatch = url.match(/\/forms\/(\d+)\/report$/);
    if (reportMatch) {
      return { data: buildReport(Number(reportMatch[1])) };
    }

    throw createError(404, `Unknown local route: GET ${url}`);
  },

  async post(url, body = {}) {
    ensureSeededStorage();

    if (url === '/login' || url === '/api/login') {
      const rawUsername = String(body.username || '').trim();
      const rawName = String(body.name || '').trim();
      const rawRole = String(body.role || 'student').trim().toLowerCase();

      if (rawUsername.length < 3 || rawUsername.length > 40) {
        throw createError(400, 'Please enter a valid USN or username (3–40 characters).');
      }
      if (!['student', 'teacher', 'admin'].includes(rawRole)) {
        throw createError(400, 'Role must be student, teacher, or admin.');
      }

      const users = readCollection(KEYS.USERS, SEED_USERS);
      const existing = users.find((u) => u.username.toLowerCase() === rawUsername.toLowerCase());
      if (existing) {
        return { data: { user: existing, auto_registered: false } };
      }

      const normalized = rawRole === 'student' ? rawUsername.toUpperCase() : rawUsername;
      const created = {
        id: users.reduce((m, u) => Math.max(m, u.id), 0) + 1,
        username: normalized,
        name: rawName || normalized,
        role: rawRole,
        created_at: nowTimestamp(),
      };
      users.push(created);
      writeCollection(KEYS.USERS, users);
      return { data: { user: created, auto_registered: true } };
    }

    if (url === '/forms' || url === '/api/forms') {
      const title = String(body.title || '').trim();
      const category = String(body.category || '').trim();
      const description = String(body.description || '').trim();
      const questions = Array.isArray(body.questions) ? body.questions : [];
      if (title.length < 3) throw createError(400, 'Form title must be at least 3 characters.');
      if (!['Teacher', 'Course', 'Facility'].includes(category)) {
        throw createError(400, 'Category must be Teacher, Course, or Facility.');
      }
      if (questions.length === 0) throw createError(400, 'Add at least one question.');

      const forms = readCollection(KEYS.FORMS, SEED_FORMS);
      const created = {
        id: forms.reduce((m, f) => Math.max(m, f.id), 0) + 1,
        title,
        category,
        description,
        created_by: String(body.created_by || 'dr_shanthi'),
        questions,
        created_at: nowTimestamp(),
      };
      forms.push(created);
      writeCollection(KEYS.FORMS, forms);
      return {
        data: {
          message: 'Feedback form created successfully.',
          form: { ...created, response_count: 0, has_submitted: false },
        },
      };
    }

    const submitMatch = url.match(/\/forms\/(\d+)\/submit$/);
    if (submitMatch) {
      const formId = Number(submitMatch[1]);
      const forms = readCollection(KEYS.FORMS, SEED_FORMS);
      const form = forms.find((f) => f.id === formId);
      if (!form) throw createError(404, 'Feedback form not found.');

      const studentUsn = String(body.student_usn || '').trim().toUpperCase();
      if (!studentUsn) throw createError(400, 'Student USN is required.');

      const responses = readCollection(KEYS.RESPONSES, SEED_RESPONSES);
      const duplicate = responses.find(
        (r) => r.form_id === formId && r.student_usn.toLowerCase() === studentUsn.toLowerCase()
      );
      if (duplicate) {
        throw createError(
          409,
          `Duplicate submission blocked: ${studentUsn} has already submitted feedback for "${form.title}".`
        );
      }

      const incoming = body.answers || {};
      const cleanAnswers = {};
      for (const q of form.questions) {
        const val = incoming[q.id];
        if (q.type === 'rating') {
          const num = Number(val);
          if (!Number.isInteger(num) || num < 1 || num > 5) {
            throw createError(400, `Please select a 1–5 star rating for: "${q.text}"`);
          }
          cleanAnswers[q.id] = num;
        } else {
          cleanAnswers[q.id] = typeof val === 'string' ? val.trim().slice(0, 1500) : '';
        }
      }

      responses.push({
        id: responses.reduce((m, r) => Math.max(m, r.id), 0) + 1,
        form_id: formId,
        student_usn: studentUsn,
        answers: cleanAnswers,
        submitted_at: nowTimestamp(),
      });
      writeCollection(KEYS.RESPONSES, responses);
      return {
        data: {
          message: 'Your feedback has been recorded anonymously.',
          form_id: formId,
          student_usn: studentUsn,
        },
      };
    }

    const summaryMatch = url.match(/\/forms\/(\d+)\/ai-summary$/);
    if (summaryMatch) {
      const report = buildReport(Number(summaryMatch[1]));
      if (report.total_responses === 0) {
        throw createError(400, 'At least one student response is required to generate a summary.');
      }

      const sorted = [...report.rating_stats].sort((a, b) => b.average_score - a.average_score);
      const top = sorted[0];
      const low = sorted[sorted.length - 1];
      const comments = report.comments.map((c) => c.comment);
      const suggestion =
        comments.find((c) => /adding|more|spreading|extra|sharing|recap|improve|reduce|counter|session|timed/i.test(c)) ||
        comments[0];

      return {
        data: {
          source: 'CampusPulse Local Insight Engine',
          summary: {
            key_strengths: top
              ? `Across ${report.total_responses} submissions (mean ${report.overall_average.toFixed(2)}/5.0), "${top.question_text}" scored highest at ${top.average_score.toFixed(2)}/5.0.`
              : `Collected ${report.total_responses} student responses with active participation.`,
            areas_for_improvement:
              low && sorted.length > 1
                ? `"${low.question_text}" recorded the lowest average at ${low.average_score.toFixed(2)}/5.0, representing the highest-impact area to refine.`
                : 'Review qualitative comments for pacing and resource improvements.',
            actionable_recommendation: suggestion
              ? `Address "${low?.question_text || report.form.title}" using direct student suggestions — such as "${suggestion.slice(0, 130)}" — before the next review cycle.`
              : `Schedule a brief student representative check-in focused on "${low?.question_text || report.form.title}".`,
          },
        },
      };
    }

    throw createError(404, `Unknown local route: POST ${url}`);
  },
};
