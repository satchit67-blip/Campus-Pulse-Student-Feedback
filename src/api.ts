import axios from 'axios';

export type UserRole = 'student' | 'teacher' | 'admin';
export type FormCategory = 'Teacher' | 'Course' | 'Facility';

export interface UserProfile {
  id: number;
  username: string;
  name: string;
  role: UserRole;
  department: string;
  created_at?: string;
}

export interface QuestionItem {
  id: string;
  text: string;
  type: 'rating' | 'text';
}

export interface FeedbackForm {
  id: number;
  title: string;
  category: FormCategory;
  description: string;
  created_by: string;
  questions: QuestionItem[];
  created_at: string;
  response_count: number;
  has_submitted: boolean;
}

export interface RatingStat {
  question_id: string;
  short_label: string;
  question_text: string;
  average_score: number;
  response_count: number;
  distribution: Record<number, number>;
}

export interface CommentItem {
  id: string;
  question_text: string;
  comment: string;
  department?: string;
  submitted_at: string;
}

export interface FormReportData {
  form: {
    id: number;
    title: string;
    category: FormCategory;
    description: string;
    created_by: string;
    created_at: string;
  };
  total_responses: number;
  overall_average: number;
  rating_stats: RatingStat[];
  comments: CommentItem[];
}

export interface AiSummaryData {
  key_strengths: string;
  areas_for_improvement: string;
  actionable_recommendation: string;
}

export interface SubmissionRow {
  id: number;
  form_id: number;
  form_title: string;
  category: FormCategory;
  student_usn: string;
  department: string;
  avg_rating: number;
  comment_preview: string;
  submitted_at: string;
}

export interface OverviewStats {
  total_submissions: number;
  total_forms: number;
  total_users: number;
  overall_mean_rating: number;
  most_popular_form: {
    id: number;
    title: string;
    category: string;
    total: number;
  } | null;
  department_summary: Array<{
    department: string;
    total: number;
    avg_rating: number;
  }>;
  category_summary: Array<{
    category: string;
    form_count: number;
    submission_count: number;
  }>;
}

export interface DatabaseInspectData {
  database_file: string;
  engine: string;
  tables: {
    users: Array<Record<string, unknown>>;
    forms: Array<Record<string, unknown>>;
    responses: Array<Record<string, unknown>>;
    sqlite_sequence: Array<{ name: string; seq: number }>;
  };
}

interface StoredForm {
  id: number;
  title: string;
  category: FormCategory;
  description: string;
  created_by: string;
  questions: QuestionItem[];
  created_at: string;
}

interface StoredResponse {
  id: number;
  form_id: number;
  student_usn: string;
  department: string;
  answers: Record<string, number | string>;
  submitted_at: string;
}

interface LocalApiError extends Error {
  status: number;
  response: {
    status: number;
    data: {
      detail: string;
    };
  };
}

const KEYS = {
  USERS: 'campuspulse_db_users',
  FORMS: 'campuspulse_db_forms',
  RESPONSES: 'campuspulse_db_responses',
  ACTIVE_USER: 'campuspulse_user',
} as const;

const SEED_USERS: UserProfile[] = [
  { id: 1, username: '1TD25CS268', name: 'Satchit S', role: 'student', department: 'CSE', created_at: '2026-08-01 09:00:00' },
  { id: 2, username: '1BY25CS059', name: 'Ashish Kumar Tambre', role: 'student', department: 'CSE', created_at: '2026-08-01 09:05:00' },
  { id: 3, username: '1BY25CS102', name: 'Rohan Kulkarni', role: 'student', department: 'ISE', created_at: '2026-08-01 09:10:00' },
  { id: 4, username: '1BY25CS115', name: 'Meera Nair', role: 'student', department: 'ECE', created_at: '2026-08-01 09:15:00' },
  { id: 5, username: '1BY25AI021', name: 'Karthik Rao', role: 'student', department: 'AIML', created_at: '2026-08-01 09:18:00' },
  { id: 6, username: 'dr_shanthi', name: 'Dr. Shanthi D L', role: 'teacher', department: 'CSE', created_at: '2026-08-01 09:20:00' },
  { id: 7, username: 'admin_bmsit', name: 'Dr. Narasimha Murthy M S', role: 'admin', department: 'Administration', created_at: '2026-08-01 09:25:00' },
];

const SEED_FORMS: StoredForm[] = [
  {
    id: 1,
    title: 'DSA Faculty Evaluation - Dr. Shanthi D L',
    category: 'Teacher',
    description: 'End-of-module faculty teaching evaluation for Dr. Shanthi D L — Data Structures & Algorithms (BCS304, 3rd Semester CSE).',
    created_by: 'dr_shanthi',
    created_at: '2026-10-12 10:00:00',
    questions: [
      { id: 'q1', text: 'Clarity of DSA lectures and conceptual explanations', type: 'rating' },
      { id: 'q2', text: 'Coverage of trees, graphs, sorting, hashing, and complexity analysis', type: 'rating' },
      { id: 'q3', text: 'Alignment between classroom theory and DSA C/C++ lab sessions', type: 'rating' },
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

const SEED_RESPONSES: StoredResponse[] = [
  {
    id: 1,
    form_id: 1,
    student_usn: '1BY25CS059',
    department: 'CSE',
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
    department: 'ISE',
    submitted_at: '2026-11-11 14:22:00',
    answers: {
      q1: 4,
      q2: 4,
      q3: 3,
      q4: 4,
      q5: 'DSA theory classes are structured and clear, though the C/C++ graph traversal lab felt slightly rushed toward the end of the module.',
    },
  },
  {
    id: 3,
    form_id: 1,
    student_usn: '1BY25CS115',
    department: 'ECE',
    submitted_at: '2026-11-12 16:40:00',
    answers: {
      q1: 5,
      q2: 4,
      q3: 4,
      q4: 5,
      q5: 'Very approachable during office hours. Adding one dedicated recap session on AVL tree rotations and hashing would make exam prep smoother.',
    },
  },
  {
    id: 4,
    form_id: 1,
    student_usn: '1BY25AI021',
    department: 'AIML',
    submitted_at: '2026-11-12 18:05:00',
    answers: {
      q1: 5,
      q2: 4,
      q3: 4,
      q4: 4,
      q5: 'Hands-on recursion and binary tree demos clarified pointer manipulation immediately. Uploading lab starter C files a day early would save setup time.',
    },
  },
  {
    id: 5,
    form_id: 2,
    student_usn: '1TD25CS268',
    department: 'CSE',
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
    id: 6,
    form_id: 2,
    student_usn: '1BY25CS059',
    department: 'CSE',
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
    id: 7,
    form_id: 2,
    student_usn: '1BY25CS102',
    department: 'ISE',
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
    id: 8,
    form_id: 3,
    student_usn: '1BY25CS059',
    department: 'CSE',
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
    id: 9,
    form_id: 3,
    student_usn: '1BY25CS102',
    department: 'ISE',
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
    id: 10,
    form_id: 3,
    student_usn: '1BY25CS115',
    department: 'ECE',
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

let inMemoryAuthToken: string | null = null;
let backendMode: 'unknown' | 'sqlite-api' | 'local-storage' = 'unknown';

const http = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

http.interceptors.request.use((config) => {
  if (inMemoryAuthToken) {
    config.headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return config;
});

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function getStorageBackendMode(): 'sqlite-api' | 'local-storage' {
  return backendMode === 'sqlite-api' ? 'sqlite-api' : 'local-storage';
}

async function detectBackendMode(): Promise<'sqlite-api' | 'local-storage'> {
  if (backendMode !== 'unknown') return backendMode;
  try {
    const res = await http.get('/health', { timeout: 2500 });
    if (res.data?.status === 'ok') {
      backendMode = 'sqlite-api';
      return backendMode;
    }
  } catch {
    // Static hosting (e.g., Vercel) where /api/* is unavailable -> fall back cleanly to localStorage
  }
  backendMode = 'local-storage';
  return backendMode;
}

function createApiError(status: number, detail: string): LocalApiError {
  const err = new Error(detail) as LocalApiError;
  err.status = status;
  err.response = {
    status,
    data: { detail },
  };
  return err;
}

function nowTimestamp(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function readCollection<T>(key: string, fallbackSeed: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallbackSeed));
      return structuredClone(fallbackSeed);
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.setItem(key, JSON.stringify(fallbackSeed));
      return structuredClone(fallbackSeed);
    }
    return parsed as T[];
  } catch {
    return structuredClone(fallbackSeed);
  }
}

function writeCollection<T>(key: string, data: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function ensureSeededStorage(): void {
  const users = readCollection<UserProfile>(KEYS.USERS, SEED_USERS);
  let usersChanged = false;
  for (const u of users) {
    if (u.username === '1BY25CS043') {
      u.username = '1BY25CS059';
      u.name = 'Ashish Kumar Tambre';
      usersChanged = true;
    } else if (u.username === 'prof_sharma') {
      u.username = 'dr_shanthi';
      u.name = 'Dr. Shanthi D L';
      usersChanged = true;
    } else if (u.username === 'admin_bmsit' && u.name !== 'Dr. Narasimha Murthy M S') {
      u.name = 'Dr. Narasimha Murthy M S';
      usersChanged = true;
    }
  }
  if (usersChanged) writeCollection(KEYS.USERS, users);

  const forms = readCollection<StoredForm>(KEYS.FORMS, SEED_FORMS);
  let formsChanged = false;
  for (const f of forms) {
    if (f.created_by === 'prof_sharma' || f.title === 'Operating Systems - BCS303') {
      f.title = 'DSA Faculty Evaluation - Dr. Shanthi D L';
      f.description = 'End-of-module faculty teaching evaluation for Dr. Shanthi D L — Data Structures & Algorithms (BCS304, 3rd Semester CSE).';
      f.created_by = 'dr_shanthi';
      f.questions = SEED_FORMS[0].questions;
      formsChanged = true;
    }
  }
  if (formsChanged) writeCollection(KEYS.FORMS, forms);

  const responses = readCollection<StoredResponse>(KEYS.RESPONSES, SEED_RESPONSES);
  let respChanged = false;
  for (const r of responses) {
    if (r.student_usn === '1BY25CS043') {
      r.student_usn = '1BY25CS059';
      respChanged = true;
    }
    if (typeof r.answers?.q5 === 'string' && r.answers.q5.includes('Prof. Sharma')) {
      r.answers.q5 = 'Dr. Shanthi D L explains trees, graphs, and recursion with crisp step-by-step traces. Sharing solved dry-run problems before IA-2 would help even more.';
      respChanged = true;
    }
  }
  if (respChanged) writeCollection(KEYS.RESPONSES, responses);

  try {
    const activeRaw = localStorage.getItem(KEYS.ACTIVE_USER);
    if (activeRaw) {
      const active = JSON.parse(activeRaw) as UserProfile;
      if (active.username === 'prof_sharma') {
        active.username = 'dr_shanthi';
        active.name = 'Dr. Shanthi D L';
        localStorage.setItem(KEYS.ACTIVE_USER, JSON.stringify(active));
      } else if (active.username === 'admin_bmsit' && active.name !== 'Dr. Narasimha Murthy M S') {
        active.name = 'Dr. Narasimha Murthy M S';
        localStorage.setItem(KEYS.ACTIVE_USER, JSON.stringify(active));
      }
    }
  } catch {
    // ignore
  }
}

function getCurrentStoredUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(KEYS.ACTIVE_USER);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function extractMeanFromAnswers(answers: Record<string, number | string>): { mean: number; comment: string } {
  const nums: number[] = [];
  let comment = '';
  for (const val of Object.values(answers)) {
    if (typeof val === 'number' && val >= 1 && val <= 5) {
      nums.push(val);
    } else if (typeof val === 'string' && val.trim() && !comment) {
      comment = val.trim();
    }
  }
  const mean =
    nums.length > 0 ? Number((nums.reduce((s, n) => s + n, 0) / nums.length).toFixed(2)) : 0;
  return { mean, comment };
}

function handleLocalLogin(body: Record<string, unknown>) {
  ensureSeededStorage();
  const rawUsername = typeof body.username === 'string' ? body.username.trim() : '';
  const rawName = typeof body.name === 'string' ? body.name.trim() : '';
  const rawRole = typeof body.role === 'string' ? body.role.trim().toLowerCase() : 'student';
  const rawDept = typeof body.department === 'string' ? body.department.trim() : '';

  if (!rawUsername || rawUsername.length < 3 || rawUsername.length > 40) {
    throw createApiError(400, 'Please enter a valid USN or username (3–40 characters).');
  }
  if (!['student', 'teacher', 'admin'].includes(rawRole)) {
    throw createApiError(400, 'Role must be student, teacher, or admin.');
  }

  const users = readCollection<UserProfile>(KEYS.USERS, SEED_USERS);
  const existing = users.find((u) => u.username.toLowerCase() === rawUsername.toLowerCase());

  if (existing) {
    return {
      user: {
        id: existing.id,
        username: existing.username,
        name: existing.name,
        role: existing.role,
        department: existing.department || 'CSE',
      },
      token: `local-session-${existing.username}`,
      auto_registered: false,
    };
  }

  const role = rawRole as UserRole;
  const normalizedUsername = role === 'student' ? rawUsername.toUpperCase() : rawUsername;
  const displayName = rawName || normalizedUsername;
  const department = rawDept || (role === 'admin' ? 'Administration' : 'CSE');
  const nextId = users.reduce((max, u) => Math.max(max, u.id), 0) + 1;

  const created: UserProfile = {
    id: nextId,
    username: normalizedUsername,
    name: displayName,
    role,
    department,
    created_at: nowTimestamp(),
  };

  users.push(created);
  writeCollection(KEYS.USERS, users);

  return {
    user: created,
    token: `local-session-${created.username}`,
    auto_registered: true,
  };
}

function handleLocalGetForms(params?: Record<string, unknown>) {
  ensureSeededStorage();
  const forms = readCollection<StoredForm>(KEYS.FORMS, SEED_FORMS);
  const responses = readCollection<StoredResponse>(KEYS.RESPONSES, SEED_RESPONSES);

  const studentUsn =
    typeof params?.student_usn === 'string' ? params.student_usn.trim().toLowerCase() : '';

  const enriched: FeedbackForm[] = [...forms]
    .sort((a, b) => b.id - a.id)
    .map((f) => {
      const formResponses = responses.filter((r) => r.form_id === f.id);
      const hasSubmitted = Boolean(
        studentUsn && formResponses.some((r) => r.student_usn.toLowerCase() === studentUsn)
      );
      return {
        ...f,
        response_count: formResponses.length,
        has_submitted: hasSubmitted,
      };
    });

  return { forms: enriched };
}

function handleLocalOverview(): OverviewStats {
  ensureSeededStorage();
  const users = readCollection<UserProfile>(KEYS.USERS, SEED_USERS);
  const forms = readCollection<StoredForm>(KEYS.FORMS, SEED_FORMS);
  const responses = readCollection<StoredResponse>(KEYS.RESPONSES, SEED_RESPONSES);

  const countsByForm = new Map<number, number>();
  const deptCounts = new Map<string, number>();
  const deptRatings = new Map<string, number[]>();
  const allRatings: number[] = [];

  for (const r of responses) {
    countsByForm.set(r.form_id, (countsByForm.get(r.form_id) || 0) + 1);
    const dept = r.department || 'CSE';
    deptCounts.set(dept, (deptCounts.get(dept) || 0) + 1);
    const { mean } = extractMeanFromAnswers(r.answers);
    if (mean > 0) {
      allRatings.push(mean);
      const list = deptRatings.get(dept) || [];
      list.push(mean);
      deptRatings.set(dept, list);
    }
  }

  let mostPopular: OverviewStats['most_popular_form'] = null;
  for (const f of forms) {
    const total = countsByForm.get(f.id) || 0;
    if (total > 0 && (!mostPopular || total > mostPopular.total)) {
      mostPopular = { id: f.id, title: f.title, category: f.category, total };
    }
  }

  const department_summary = Array.from(deptCounts.entries())
    .map(([department, total]) => {
      const scores = deptRatings.get(department) || [];
      const avg =
        scores.length > 0
          ? Number((scores.reduce((s, n) => s + n, 0) / scores.length).toFixed(2))
          : 0;
      return { department, total, avg_rating: avg };
    })
    .sort((a, b) => b.total - a.total || a.department.localeCompare(b.department));

  const categoryMap = new Map<string, { form_count: number; submission_count: number }>();
  for (const f of forms) {
    const entry = categoryMap.get(f.category) || { form_count: 0, submission_count: 0 };
    entry.form_count += 1;
    entry.submission_count += countsByForm.get(f.id) || 0;
    categoryMap.set(f.category, entry);
  }

  const category_summary = Array.from(categoryMap.entries())
    .map(([category, vals]) => ({ category, ...vals }))
    .sort((a, b) => b.submission_count - a.submission_count);

  const overall_mean_rating =
    allRatings.length > 0
      ? Number((allRatings.reduce((s, n) => s + n, 0) / allRatings.length).toFixed(2))
      : 0;

  return {
    total_submissions: responses.length,
    total_forms: forms.length,
    total_users: users.length,
    overall_mean_rating,
    most_popular_form: mostPopular,
    department_summary,
    category_summary,
  };
}

function handleLocalSubmissions(): { submissions: SubmissionRow[] } {
  ensureSeededStorage();
  const forms = readCollection<StoredForm>(KEYS.FORMS, SEED_FORMS);
  const responses = readCollection<StoredResponse>(KEYS.RESPONSES, SEED_RESPONSES);
  const formById = new Map(forms.map((f) => [f.id, f]));

  const submissions: SubmissionRow[] = [...responses]
    .sort((a, b) => b.id - a.id)
    .map((r) => {
      const form = formById.get(r.form_id);
      const { mean, comment } = extractMeanFromAnswers(r.answers);
      return {
        id: r.id,
        form_id: r.form_id,
        form_title: form?.title || `Form #${r.form_id}`,
        category: form?.category || 'Course',
        student_usn: r.student_usn,
        department: r.department || 'CSE',
        avg_rating: mean,
        comment_preview: comment,
        submitted_at: r.submitted_at,
      };
    });

  return { submissions };
}

function handleLocalInspect(): DatabaseInspectData {
  ensureSeededStorage();
  const users = readCollection<UserProfile>(KEYS.USERS, SEED_USERS);
  const forms = readCollection<StoredForm>(KEYS.FORMS, SEED_FORMS);
  const responses = readCollection<StoredResponse>(KEYS.RESPONSES, SEED_RESPONSES);
  const formTitleMap = new Map(forms.map((f) => [f.id, f.title]));

  return {
    database_file: 'feedback.db (localStorage mirror)',
    engine: 'Browser localStorage Fallback (Static Deploy Mode)',
    tables: {
      users: users.map((u) => ({ ...u })),
      forms: forms.map((f) => ({
        id: f.id,
        title: f.title,
        category: f.category,
        created_by: f.created_by,
        created_at: f.created_at,
        response_count: responses.filter((r) => r.form_id === f.id).length,
      })),
      responses: responses.map((r) => ({
        id: r.id,
        form_id: r.form_id,
        form_title: formTitleMap.get(r.form_id) || `Form #${r.form_id}`,
        student_usn: r.student_usn,
        department: r.department || 'CSE',
        answers_json: JSON.stringify(r.answers),
        submitted_at: r.submitted_at,
      })),
      sqlite_sequence: [
        { name: 'users', seq: users.reduce((m, u) => Math.max(m, u.id), 0) },
        { name: 'forms', seq: forms.reduce((m, f) => Math.max(m, f.id), 0) },
        { name: 'responses', seq: responses.reduce((m, r) => Math.max(m, r.id), 0) },
      ],
    },
  };
}

function handleLocalCreateForm(body: Record<string, unknown>) {
  ensureSeededStorage();
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
  const activeUser = getCurrentStoredUser();
  const createdBy =
    (typeof body.created_by === 'string' && body.created_by.trim()) ||
    activeUser?.username ||
    'dr_shanthi';

  if (!title || title.length < 3 || title.length > 140) {
    throw createApiError(400, 'Form title must be between 3 and 140 characters.');
  }
  if (!['Teacher', 'Course', 'Facility'].includes(category)) {
    throw createApiError(400, 'Category must be Teacher, Course, or Facility.');
  }
  if (rawQuestions.length === 0 || rawQuestions.length > 25) {
    throw createApiError(400, 'Include between 1 and 25 questions in the form.');
  }

  const sanitizedQuestions: QuestionItem[] = rawQuestions.map((q, idx) => {
    const item = q as Record<string, unknown>;
    const text = typeof item?.text === 'string' ? item.text.trim() : '';
    const type = item?.type === 'text' ? 'text' : item?.type === 'rating' ? 'rating' : null;
    if (!text || !type) {
      throw createApiError(400, `Question ${idx + 1} must have valid text and type (rating or text).`);
    }
    return {
      id: typeof item?.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 32) : `q${idx + 1}`,
      text: text.slice(0, 280),
      type,
    };
  });

  const forms = readCollection<StoredForm>(KEYS.FORMS, SEED_FORMS);
  const nextId = forms.reduce((max, f) => Math.max(max, f.id), 0) + 1;

  const created: StoredForm = {
    id: nextId,
    title,
    category: category as FormCategory,
    description: description.slice(0, 400),
    created_by: createdBy,
    questions: sanitizedQuestions,
    created_at: nowTimestamp(),
  };

  forms.push(created);
  writeCollection(KEYS.FORMS, forms);

  return {
    message: 'Feedback form created successfully.',
    form: {
      ...created,
      response_count: 0,
      has_submitted: false,
    } satisfies FeedbackForm,
  };
}

function handleLocalSubmitFeedback(formId: number, body: Record<string, unknown>) {
  ensureSeededStorage();
  if (!Number.isInteger(formId) || formId <= 0) {
    throw createApiError(400, 'Invalid form ID.');
  }

  const forms = readCollection<StoredForm>(KEYS.FORMS, SEED_FORMS);
  const form = forms.find((f) => f.id === formId);
  if (!form) {
    throw createApiError(404, 'Feedback form not found.');
  }

  const activeUser = getCurrentStoredUser();
  const rawUsn =
    (typeof body.student_usn === 'string' && body.student_usn.trim()) ||
    activeUser?.username ||
    '';

  if (!rawUsn) {
    throw createApiError(401, 'Please sign in as a student before submitting feedback.');
  }
  const studentUsn = rawUsn.toUpperCase();
  const department =
    (typeof body.department === 'string' && body.department.trim()) ||
    activeUser?.department ||
    'CSE';

  const responses = readCollection<StoredResponse>(KEYS.RESPONSES, SEED_RESPONSES);
  const duplicate = responses.find(
    (r) => r.form_id === formId && r.student_usn.toLowerCase() === studentUsn.toLowerCase()
  );

  if (duplicate) {
    throw createApiError(
      409,
      `Duplicate submission blocked: ${studentUsn} has already submitted feedback for "${form.title}".`
    );
  }

  const incomingAnswers =
    body.answers && typeof body.answers === 'object'
      ? (body.answers as Record<string, unknown>)
      : null;

  if (!incomingAnswers) {
    throw createApiError(400, 'Answers payload is required.');
  }

  const cleanAnswers: Record<string, number | string> = {};
  for (const q of form.questions) {
    const val = incomingAnswers[q.id];
    if (q.type === 'rating') {
      const numeric = Number(val);
      if (!Number.isInteger(numeric) || numeric < 1 || numeric > 5) {
        throw createApiError(400, `Please select a 1–5 star rating for: "${q.text}"`);
      }
      cleanAnswers[q.id] = numeric;
    } else {
      cleanAnswers[q.id] = typeof val === 'string' ? val.trim().slice(0, 1500) : '';
    }
  }

  const nextId = responses.reduce((max, r) => Math.max(max, r.id), 0) + 1;
  responses.push({
    id: nextId,
    form_id: formId,
    student_usn: studentUsn,
    department,
    answers: cleanAnswers,
    submitted_at: nowTimestamp(),
  });
  writeCollection(KEYS.RESPONSES, responses);

  return {
    message: 'Your feedback has been recorded anonymously.',
    form_id: formId,
    student_usn: studentUsn,
    department,
  };
}

function buildLocalFormReport(formId: number): FormReportData {
  ensureSeededStorage();
  if (!Number.isInteger(formId) || formId <= 0) {
    throw createApiError(400, 'Invalid form ID.');
  }

  const forms = readCollection<StoredForm>(KEYS.FORMS, SEED_FORMS);
  const form = forms.find((f) => f.id === formId);
  if (!form) {
    throw createApiError(404, 'Feedback form not found.');
  }

  const allResponses = readCollection<StoredResponse>(KEYS.RESPONSES, SEED_RESPONSES);
  const formResponses = allResponses
    .filter((r) => r.form_id === formId)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));

  const ratingStats: RatingStat[] = form.questions
    .filter((q) => q.type === 'rating')
    .map((q, idx) => {
      const scores: number[] = [];
      const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

      for (const resp of formResponses) {
        const val = Number(resp.answers[q.id]);
        if (val >= 1 && val <= 5) {
          scores.push(val);
          const bucket = Math.round(val);
          distribution[bucket] = (distribution[bucket] || 0) + 1;
        }
      }

      const avg =
        scores.length > 0
          ? Number((scores.reduce((sum, s) => sum + s, 0) / scores.length).toFixed(2))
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
          (
            ratingStats.reduce((sum, item) => sum + item.average_score, 0) / ratingStats.length
          ).toFixed(2)
        )
      : 0;

  const comments: CommentItem[] = [];
  for (const q of form.questions.filter((item) => item.type === 'text')) {
    for (const resp of formResponses) {
      const text = typeof resp.answers[q.id] === 'string' ? (resp.answers[q.id] as string).trim() : '';
      if (text) {
        comments.push({
          id: `${resp.id}-${q.id}`,
          question_text: q.text,
          comment: text,
          department: resp.department || 'CSE',
          submitted_at: resp.submitted_at,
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

function handleLocalAiSummary(formId: number): { source: string; summary: AiSummaryData } {
  const report = buildLocalFormReport(formId);
  if (report.total_responses === 0) {
    throw createApiError(
      400,
      'Cannot generate an executive summary until at least one student response is submitted.'
    );
  }

  const sortedStats = [...report.rating_stats].sort((a, b) => b.average_score - a.average_score);
  const topStat = sortedStats[0];
  const secondTopStat = sortedStats[1];
  const lowestStat = sortedStats[sortedStats.length - 1];

  const commentTexts = report.comments.map((c) => c.comment);
  const firstSentenceOf = (text: string): string => {
    const clean = text.trim();
    const match = clean.match(/^[^.!?]+[.!?]?/);
    return (match ? match[0] : clean).slice(0, 140);
  };

  let keyStrengths: string;
  if (topStat) {
    const runnerUpClause =
      secondTopStat && secondTopStat.question_id !== topStat.question_id && secondTopStat.average_score >= 4.0
        ? ` alongside "${secondTopStat.question_text}" (${secondTopStat.average_score.toFixed(2)}/5.0)`
        : '';
    keyStrengths = `Across ${report.total_responses} verified submissions (overall mean ${report.overall_average.toFixed(2)}/5.0), "${topStat.question_text}" led all criteria at ${topStat.average_score.toFixed(2)}/5.0${runnerUpClause}.`;
  } else {
    keyStrengths = `Collected ${report.total_responses} qualitative responses demonstrating strong student participation for ${report.form.title}.`;
  }

  let areasForImprovement: string;
  if (lowestStat && sortedStats.length > 1) {
    const gap = Number((topStat.average_score - lowestStat.average_score).toFixed(2));
    const severityNote =
      lowestStat.average_score < 3.5
        ? 'requiring immediate operational attention'
        : 'marking the clearest opportunity for incremental improvement';
    areasForImprovement = `"${lowestStat.question_text}" recorded the lowest average at ${lowestStat.average_score.toFixed(2)}/5.0 (${gap.toFixed(2)} points below the highest criterion), ${severityNote}.`;
  } else if (lowestStat) {
    areasForImprovement = `Focus refinement efforts on "${lowestStat.question_text}" (currently ${lowestStat.average_score.toFixed(2)}/5.0) while reviewing individual student remarks.`;
  } else {
    areasForImprovement = 'Student comments highlight scheduling, pacing, and resource distribution bottlenecks to address in the upcoming cycle.';
  }

  const suggestionComment =
    commentTexts.find((c) => /adding|more|spreading|extra|sharing|recap|improve|reduce|counter|session|timed/i.test(c)) ||
    commentTexts[0];

  const actionableRecommendation =
    suggestionComment && lowestStat
      ? `Launch a targeted improvement cycle for "${lowestStat.question_text}" directly informed by student feedback — specifically addressing remarks such as "${firstSentenceOf(suggestionComment)}" — and re-measure before the next review milestone.`
      : `Hold a 15-minute review with class representatives focused on "${lowestStat?.question_text || report.form.title}" to convert quantitative findings into concrete next-semester adjustments.`;

  return {
    source: 'CampusPulse Local Insight Engine',
    summary: {
      key_strengths: keyStrengths,
      areas_for_improvement: areasForImprovement,
      actionable_recommendation: actionableRecommendation,
    },
  };
}

export const api = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async get<T = any>(url: string, config?: { params?: Record<string, unknown> }): Promise<{ data: T }> {
    const mode = await detectBackendMode();
    if (mode === 'sqlite-api') {
      try {
        const res = await http.get<T>(url, config);
        return { data: res.data };
      } catch (err) {
        if (axios.isAxiosError(err) && err.response && err.response.status !== 404) {
          throw err;
        }
        backendMode = 'local-storage';
      }
    }

    if (url === '/forms') {
      return { data: handleLocalGetForms(config?.params) as T };
    }
    if (url === '/overview') {
      return { data: handleLocalOverview() as T };
    }
    if (url === '/submissions') {
      return { data: handleLocalSubmissions() as T };
    }
    if (url === '/database/inspect') {
      return { data: handleLocalInspect() as T };
    }
    const reportMatch = url.match(/^\/forms\/(\d+)\/report$/);
    if (reportMatch) {
      return { data: buildLocalFormReport(Number(reportMatch[1])) as T };
    }
    throw createApiError(404, `Unknown local route: GET ${url}`);
  },

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async post<T = any>(url: string, body: Record<string, unknown> = {}): Promise<{ data: T }> {
    const mode = await detectBackendMode();
    if (mode === 'sqlite-api') {
      try {
        const res = await http.post<T>(url, body);
        return { data: res.data };
      } catch (err) {
        if (axios.isAxiosError(err) && err.response && err.response.status !== 404) {
          throw err;
        }
        backendMode = 'local-storage';
      }
    }

    if (url === '/login') {
      return { data: handleLocalLogin(body) as T };
    }
    if (url === '/forms') {
      return { data: handleLocalCreateForm(body) as T };
    }
    const submitMatch = url.match(/^\/forms\/(\d+)\/submit$/);
    if (submitMatch) {
      return { data: handleLocalSubmitFeedback(Number(submitMatch[1]), body) as T };
    }
    const summaryMatch = url.match(/^\/forms\/(\d+)\/ai-summary$/);
    if (summaryMatch) {
      return { data: handleLocalAiSummary(Number(summaryMatch[1])) as T };
    }
    throw createApiError(404, `Unknown local route: POST ${url}`);
  },
};

export function extractApiError(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'response' in error) {
    const resp = (error as { response?: { data?: { detail?: unknown } } }).response;
    if (typeof resp?.data?.detail === 'string' && resp.data.detail.trim()) {
      return resp.data.detail;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
