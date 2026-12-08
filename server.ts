import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  getAllSubmissions,
  getDb,
  getOverviewStats,
  initDatabase,
  inspectDatabaseTables,
} from './server-db.ts';
import type { QuestionItem, UserRecord } from './server-db.ts';

dotenv.config();
initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

app.use(express.json({ limit: '1mb' }));

interface SessionPayload {
  username: string;
  name: string;
  role: 'student' | 'teacher' | 'admin';
  department: string;
  iat: number;
}

interface AuthenticatedRequest extends Request {
  user?: SessionPayload;
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.username || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

function attachOptionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const verified = verifySessionToken(token);
    if (verified) {
      req.user = verified;
    }
  }
  next();
}

function requireRole(allowed: Array<'student' | 'teacher' | 'admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ detail: 'Authentication required. Please sign in to continue.' });
      return;
    }
    if (!allowed.includes(req.user.role)) {
      res.status(403).json({ detail: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

app.use('/api', attachOptionalAuth);

function parseFormRow(row: {
  id: number;
  title: string;
  category: string;
  description: string;
  created_by: string;
  questions_json: string;
  created_at: string;
  response_count?: number;
  has_submitted?: number;
}) {
  let questions: QuestionItem[] = [];
  try {
    questions = JSON.parse(row.questions_json) as QuestionItem[];
  } catch {
    questions = [];
  }
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description || '',
    created_by: row.created_by,
    questions,
    created_at: row.created_at,
    response_count: row.response_count ?? 0,
    has_submitted: Boolean(row.has_submitted),
  };
}

// GET /api/health — confirms live SQLite backend availability
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', database: 'sqlite', file: 'feedback.db' });
});

// GET /api/download-report — direct browser download for the compiled final Project Report PDF
app.get('/api/download-report', (_req: Request, res: Response) => {
  const candidates = [
    path.resolve(process.cwd(), 'public/CampusPulse_Final_Project_Report.pdf'),
    path.resolve(process.cwd(), 'dist/CampusPulse_Final_Project_Report.pdf'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).json({ detail: 'Final project report PDF is not available yet.' });
    return;
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="CampusPulse_Final_Project_Report.pdf"'
  );
  res.sendFile(filePath);
});

// POST /api/login — authenticates seeded users or auto-registers new USNs/usernames with department
app.post('/api/login', (req: Request, res: Response) => {
  try {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawRole = typeof req.body?.role === 'string' ? req.body.role.trim().toLowerCase() : 'student';
    const rawDept = typeof req.body?.department === 'string' ? req.body.department.trim() : '';

    if (!rawUsername || rawUsername.length < 3 || rawUsername.length > 40) {
      res.status(400).json({ detail: 'Please enter a valid USN or username (3–40 characters).' });
      return;
    }

    if (!['student', 'teacher', 'admin'].includes(rawRole)) {
      res.status(400).json({ detail: 'Role must be student, teacher, or admin.' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT id, username, name, role, department, created_at FROM users WHERE LOWER(username) = LOWER(?)')
      .get(rawUsername) as UserRecord | undefined;

    let userRecord: UserRecord;
    let isNewUser = false;

    if (existing) {
      userRecord = existing;
    } else {
      const normalizedUsername = rawRole === 'student' ? rawUsername.toUpperCase() : rawUsername;
      const displayName = rawName || normalizedUsername;
      const department = rawDept || (rawRole === 'admin' ? 'Administration' : 'CSE');
      const info = db
        .prepare('INSERT INTO users (username, name, role, department) VALUES (?, ?, ?, ?)')
        .run(normalizedUsername, displayName, rawRole, department.slice(0, 40));
      userRecord = db
        .prepare('SELECT id, username, name, role, department, created_at FROM users WHERE id = ?')
        .get(info.lastInsertRowid) as UserRecord;
      isNewUser = true;
    }

    const token = signSessionToken({
      username: userRecord.username,
      name: userRecord.name,
      role: userRecord.role,
      department: userRecord.department || 'CSE',
      iat: Date.now(),
    });

    res.json({
      user: {
        id: userRecord.id,
        username: userRecord.username,
        name: userRecord.name,
        role: userRecord.role,
        department: userRecord.department || 'CSE',
      },
      token,
      auto_registered: isNewUser,
    });
  } catch (err) {
    console.error('[POST /api/login] Error:', err);
    res.status(500).json({ detail: 'Unable to sign in right now. Please try again.' });
  }
});

// GET /api/overview — institutional summary (Total Submissions, Most Active Form, Department & Category summaries)
app.get('/api/overview', requireRole(['teacher', 'admin']), (_req: AuthenticatedRequest, res: Response) => {
  try {
    res.json(getOverviewStats());
  } catch (err) {
    console.error('[GET /api/overview] Error:', err);
    res.status(500).json({ detail: 'Failed to load overview metrics.' });
  }
});

// GET /api/submissions — all persisted feedback submissions across forms and departments
app.get('/api/submissions', requireRole(['teacher', 'admin']), (_req: AuthenticatedRequest, res: Response) => {
  try {
    res.json({ submissions: getAllSubmissions() });
  } catch (err) {
    console.error('[GET /api/submissions] Error:', err);
    res.status(500).json({ detail: 'Failed to load submissions.' });
  }
});

// GET /api/database/inspect — live SQLite table browser data for teachers & admins
app.get('/api/database/inspect', requireRole(['teacher', 'admin']), (_req: AuthenticatedRequest, res: Response) => {
  try {
    res.json(inspectDatabaseTables());
  } catch (err) {
    console.error('[GET /api/database/inspect] Error:', err);
    res.status(500).json({ detail: 'Failed to inspect SQLite database.' });
  }
});

// GET /api/forms — list all feedback forms with response counts and optional student submission status
app.get('/api/forms', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const studentUsn =
      req.user?.role === 'student'
        ? req.user.username
        : typeof req.query.student_usn === 'string'
        ? req.query.student_usn.trim()
        : '';

    const rows = db
      .prepare(
        `
        SELECT
          f.id,
          f.title,
          f.category,
          f.description,
          f.created_by,
          f.questions_json,
          f.created_at,
          (SELECT COUNT(*) FROM responses r WHERE r.form_id = f.id) AS response_count,
          CASE
            WHEN ? != '' AND EXISTS (
              SELECT 1 FROM responses r2
              WHERE r2.form_id = f.id AND LOWER(r2.student_usn) = LOWER(?)
            ) THEN 1
            ELSE 0
          END AS has_submitted
        FROM forms f
        ORDER BY f.id DESC
      `
      )
      .all(studentUsn, studentUsn) as Array<{
      id: number;
      title: string;
      category: string;
      description: string;
      created_by: string;
      questions_json: string;
      created_at: string;
      response_count: number;
      has_submitted: number;
    }>;

    res.json({ forms: rows.map(parseFormRow) });
  } catch (err) {
    console.error('[GET /api/forms] Error:', err);
    res.status(500).json({ detail: 'Failed to load feedback forms.' });
  }
});

// POST /api/forms — create a new feedback form (teacher / admin only)
app.post('/api/forms', requireRole(['teacher', 'admin']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const rawQuestions = Array.isArray(req.body?.questions) ? req.body.questions : [];

    if (!title || title.length < 3 || title.length > 140) {
      res.status(400).json({ detail: 'Form title must be between 3 and 140 characters.' });
      return;
    }

    if (!['Teacher', 'Course', 'Facility'].includes(category)) {
      res.status(400).json({ detail: 'Category must be Teacher, Course, or Facility.' });
      return;
    }

    if (rawQuestions.length === 0 || rawQuestions.length > 25) {
      res.status(400).json({ detail: 'Include between 1 and 25 questions in the form.' });
      return;
    }

    const sanitizedQuestions: QuestionItem[] = [];
    for (let i = 0; i < rawQuestions.length; i++) {
      const q = rawQuestions[i];
      const text = typeof q?.text === 'string' ? q.text.trim() : '';
      const type = q?.type === 'text' ? 'text' : q?.type === 'rating' ? 'rating' : null;
      if (!text || !type) {
        res.status(400).json({ detail: `Question ${i + 1} must have valid text and type (rating or text).` });
        return;
      }
      sanitizedQuestions.push({
        id: typeof q?.id === 'string' && q.id.trim() ? q.id.trim().slice(0, 32) : `q${i + 1}`,
        text: text.slice(0, 280),
        type,
      });
    }

    const createdBy = req.user!.username;
    const db = getDb();
    const info = db
      .prepare(
        'INSERT INTO forms (title, category, description, created_by, questions_json) VALUES (?, ?, ?, ?, ?)'
      )
      .run(title, category, description.slice(0, 400), createdBy, JSON.stringify(sanitizedQuestions));

    const created = db
      .prepare('SELECT id, title, category, description, created_by, questions_json, created_at FROM forms WHERE id = ?')
      .get(info.lastInsertRowid) as {
      id: number;
      title: string;
      category: string;
      description: string;
      created_by: string;
      questions_json: string;
      created_at: string;
    };

    res.status(201).json({
      message: 'Feedback form created successfully.',
      form: parseFormRow({ ...created, response_count: 0, has_submitted: 0 }),
    });
  } catch (err) {
    console.error('[POST /api/forms] Error:', err);
    res.status(500).json({ detail: 'Failed to create feedback form.' });
  }
});

// POST /api/forms/:formId/submit — submit student feedback (blocks duplicate USN per form)
app.post('/api/forms/:formId/submit', requireRole(['student']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const formId = Number(req.params.formId);
    if (!Number.isInteger(formId) || formId <= 0) {
      res.status(400).json({ detail: 'Invalid form ID.' });
      return;
    }

    const db = getDb();
    const formRow = db
      .prepare('SELECT id, title, questions_json FROM forms WHERE id = ?')
      .get(formId) as { id: number; title: string; questions_json: string } | undefined;

    if (!formRow) {
      res.status(404).json({ detail: 'Feedback form not found.' });
      return;
    }

    const studentUsn = req.user!.username;
    const department =
      (typeof req.body?.department === 'string' && req.body.department.trim()) ||
      req.user!.department ||
      'CSE';

    const existing = db
      .prepare('SELECT id FROM responses WHERE form_id = ? AND LOWER(student_usn) = LOWER(?)')
      .get(formId, studentUsn);

    if (existing) {
      res.status(409).json({
        detail: `Duplicate submission blocked: ${studentUsn} has already submitted feedback for "${formRow.title}".`,
      });
      return;
    }

    const questions = JSON.parse(formRow.questions_json) as QuestionItem[];
    const incomingAnswers =
      req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : null;

    if (!incomingAnswers) {
      res.status(400).json({ detail: 'Answers payload is required.' });
      return;
    }

    const cleanAnswers: Record<string, number | string> = {};
    for (const q of questions) {
      const val = incomingAnswers[q.id];
      if (q.type === 'rating') {
        const numeric = Number(val);
        if (!Number.isInteger(numeric) || numeric < 1 || numeric > 5) {
          res.status(400).json({
            detail: `Please select a 1–5 star rating for: "${q.text}"`,
          });
          return;
        }
        cleanAnswers[q.id] = numeric;
      } else {
        cleanAnswers[q.id] = typeof val === 'string' ? val.trim().slice(0, 1500) : '';
      }
    }

    db.prepare(
      'INSERT INTO responses (form_id, student_usn, department, answers_json) VALUES (?, ?, ?, ?)'
    ).run(formId, studentUsn, department.slice(0, 40), JSON.stringify(cleanAnswers));

    res.status(201).json({
      message: 'Your feedback has been recorded anonymously in SQLite.',
      form_id: formId,
      student_usn: studentUsn,
      department,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
      res.status(409).json({
        detail: 'You have already submitted feedback for this form.',
      });
      return;
    }
    console.error('[POST /api/forms/:formId/submit] Error:', err);
    res.status(500).json({ detail: 'Unable to submit feedback right now.' });
  }
});

// Helper to compute analytics report for a form
function buildFormReport(formId: number) {
  const db = getDb();
  const formRow = db
    .prepare('SELECT id, title, category, description, created_by, questions_json, created_at FROM forms WHERE id = ?')
    .get(formId) as
    | {
        id: number;
        title: string;
        category: string;
        description: string;
        created_by: string;
        questions_json: string;
        created_at: string;
      }
    | undefined;

  if (!formRow) return null;

  const questions = JSON.parse(formRow.questions_json) as QuestionItem[];
  const responseRows = db
    .prepare('SELECT id, student_usn, department, answers_json, submitted_at FROM responses WHERE form_id = ? ORDER BY submitted_at DESC')
    .all(formId) as Array<{
    id: number;
    student_usn: string;
    department: string;
    answers_json: string;
    submitted_at: string;
  }>;

  const parsedResponses = responseRows.map((r) => ({
    id: r.id,
    department: r.department,
    submitted_at: r.submitted_at,
    answers: JSON.parse(r.answers_json) as Record<string, number | string>,
  }));

  const ratingStats = questions
    .filter((q) => q.type === 'rating')
    .map((q, idx) => {
      const scores: number[] = [];
      const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

      for (const r of parsedResponses) {
        const val = Number(r.answers[q.id]);
        if (val >= 1 && val <= 5) {
          scores.push(val);
          distribution[Math.round(val)] = (distribution[Math.round(val)] || 0) + 1;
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
    ratingStats.length > 0 && parsedResponses.length > 0
      ? Number(
          (
            ratingStats.reduce((sum, item) => sum + item.average_score, 0) / ratingStats.length
          ).toFixed(2)
        )
      : 0;

  const comments: Array<{
    id: string;
    question_text: string;
    comment: string;
    department: string;
    submitted_at: string;
  }> = [];

  for (const q of questions.filter((item) => item.type === 'text')) {
    for (const r of parsedResponses) {
      const text = typeof r.answers[q.id] === 'string' ? (r.answers[q.id] as string).trim() : '';
      if (text) {
        comments.push({
          id: `${r.id}-${q.id}`,
          question_text: q.text,
          comment: text,
          department: r.department || 'CSE',
          submitted_at: r.submitted_at,
        });
      }
    }
  }

  return {
    form: {
      id: formRow.id,
      title: formRow.title,
      category: formRow.category,
      description: formRow.description,
      created_by: formRow.created_by,
      created_at: formRow.created_at,
    },
    total_responses: parsedResponses.length,
    overall_average: overallAverage,
    rating_stats: ratingStats,
    comments,
  };
}

// GET /api/forms/:formId/report — returns analytics breakdown for teachers & admins
app.get('/api/forms/:formId/report', requireRole(['teacher', 'admin']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const formId = Number(req.params.formId);
    if (!Number.isInteger(formId) || formId <= 0) {
      res.status(400).json({ detail: 'Invalid form ID.' });
      return;
    }

    const report = buildFormReport(formId);
    if (!report) {
      res.status(404).json({ detail: 'Feedback form not found.' });
      return;
    }

    res.json(report);
  } catch (err) {
    console.error('[GET /api/forms/:formId/report] Error:', err);
    res.status(500).json({ detail: 'Failed to generate feedback report.' });
  }
});

// POST /api/forms/:formId/ai-summary — Gemini 2.5 Flash executive summary
app.post('/api/forms/:formId/ai-summary', requireRole(['teacher', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const formId = Number(req.params.formId);
    if (!Number.isInteger(formId) || formId <= 0) {
      res.status(400).json({ detail: 'Invalid form ID.' });
      return;
    }

    const report = buildFormReport(formId);
    if (!report) {
      res.status(404).json({ detail: 'Feedback form not found.' });
      return;
    }

    if (report.total_responses === 0) {
      res.status(400).json({
        detail: 'Cannot generate an executive summary until at least one student response is submitted.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        detail: 'Gemini API key is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const statsBlock = report.rating_stats
      .map((s) => `- ${s.question_text}: ${s.average_score}/5.0 (${s.response_count} ratings)`)
      .join('\n');

    const commentsBlock =
      report.comments.length > 0
        ? report.comments.map((c, i) => `${i + 1}. "${c.comment}"`).join('\n')
        : 'No written comments provided.';

    const prompt = `You are an academic quality assurance analyst for an engineering university.
Analyze the following student feedback report for "${report.form.title}" (Category: ${report.form.category}).
Total Responses: ${report.total_responses}
Overall Average Score: ${report.overall_average}/5.0

Rating Breakdown:
${statsBlock}

Student Written Comments:
${commentsBlock}

Return ONLY valid JSON with these exact three string fields (each concise, specific, grounded strictly in the metrics and comments above, 1–2 sentences each):
{
  "key_strengths": "...",
  "areas_for_improvement": "...",
  "actionable_recommendation": "..."
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const rawText = (response.text ?? '').trim();
    let parsed: {
      key_strengths?: string;
      areas_for_improvement?: string;
      actionable_recommendation?: string;
    };

    try {
      parsed = JSON.parse(rawText);
    } catch {
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      parsed = JSON.parse(cleaned);
    }

    res.json({
      source: 'gemini-2.5-flash',
      summary: {
        key_strengths: parsed.key_strengths || 'Strong overall student engagement reflected in top-rated metrics.',
        areas_for_improvement:
          parsed.areas_for_improvement || 'Focus on the lowest-scoring rating criterion and recurring student remarks.',
        actionable_recommendation:
          parsed.actionable_recommendation || 'Review specific student comments with the department coordinator before the next cycle.',
      },
    });
  } catch (err: unknown) {
    console.error('[POST /api/forms/:formId/ai-summary] Error:', err);
    const message = err instanceof Error ? err.message : 'Unexpected error calling Gemini API.';
    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
      res.status(403).json({
        detail: 'Gemini API authentication failed. Please check your GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      res.status(429).json({
        detail: 'Gemini API rate limit reached. Please retry in a moment.',
      });
      return;
    }
    res.status(502).json({
      detail: 'Unable to generate the AI summary right now. Please try again shortly.',
    });
  }
});

async function startServer(): Promise<void> {
  const publicDir = path.resolve(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusPulse server running on http://localhost:${PORT}`);
  });
}

startServer();
