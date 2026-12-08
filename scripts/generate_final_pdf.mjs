import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_BIN =
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const ROOT = process.cwd();
const SCREENSHOTS_DIR = path.resolve(ROOT, 'public/screenshots');
const OUT_PDF = path.resolve(ROOT, 'public/CampusPulse_Final_Project_Report.pdf');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function imgDataUri(filename) {
  const fullPath = path.join(SCREENSHOTS_DIR, filename);
  const buf = fs.readFileSync(fullPath);
  return `data:image/png;base64,${buf.toString('base64')}`;
}

async function waitForCdp(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      const pageTarget = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) return pageTarget.webSocketDebuggerUrl;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error('Timed out waiting for Chrome DevTools Protocol.');
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.ws?.close();
  }
}

function buildReportHtml() {
  const s1 = imgDataUri('01_dev_test_commands_part1.png');
  const s2 = imgDataUri('02_dev_test_commands_part2.png');
  const s3 = imgDataUri('03_sqlite_database_viewer.png');
  const s4 = imgDataUri('04_dashboard_overview.png');
  const s5 = imgDataUri('05_view_submissions.png');
  const s6 = imgDataUri('06_form_analytics_report.png');
  const s7 = imgDataUri('07_git_repository.png');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Project Report — CampusPulse Student Feedback Management System</title>
<style>
  @page {
    size: letter;
    margin: 0.72in 0.78in 0.72in 0.78in;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  body {
    font-family: "Calibri", "Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
    color: #1f2937;
    font-size: 10.6pt;
    line-height: 1.52;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .page-break {
    page-break-before: always;
    break-before: page;
  }

  /* Cover Page */
  .cover {
    min-height: 9.2in;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    padding-top: 1.9in;
    text-align: center;
  }
  .cover-eyebrow {
    font-size: 11.5pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #2b6cb0;
    text-transform: uppercase;
    margin-bottom: 14px;
  }
  .cover-title {
    font-size: 22.5pt;
    font-weight: 800;
    color: #1b365d;
    letter-spacing: 0.01em;
    line-height: 1.24;
    margin-bottom: 12px;
  }
  .cover-subtitle {
    font-size: 12.5pt;
    font-style: italic;
    color: #5b6472;
    margin-bottom: 42px;
  }
  .cover-meta {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 10.6pt;
    color: #1f2937;
    line-height: 1.45;
  }
  .cover-meta .repo-line {
    color: #2b6cb0;
  }
  .cover-meta strong {
    color: #1b365d;
    font-weight: 600;
  }

  /* Section Headings */
  h1.sec {
    font-size: 15.5pt;
    font-weight: 700;
    color: #1b365d;
    padding-bottom: 6px;
    border-bottom: 1.5px solid #1b365d;
    margin-bottom: 14px;
  }
  h2.sub {
    font-size: 11.4pt;
    font-weight: 700;
    color: #2b6cb0;
    margin-top: 16px;
    margin-bottom: 7px;
    page-break-after: avoid;
    break-after: avoid;
  }
  h3.feat {
    font-size: 10.8pt;
    font-weight: 700;
    color: #1b365d;
    margin-top: 12px;
    margin-bottom: 4px;
    page-break-after: avoid;
    break-after: avoid;
  }
  h3.prompt-title {
    font-size: 11pt;
    font-weight: 700;
    color: #1b365d;
    margin-top: 14px;
    margin-bottom: 2px;
    page-break-after: avoid;
    break-after: avoid;
  }
  p.prompt-sub {
    font-size: 9.8pt;
    font-style: italic;
    color: #5b6472;
    margin-bottom: 5px;
    page-break-after: avoid;
    break-after: avoid;
  }

  p {
    margin-bottom: 9px;
    text-align: left;
  }

  ul, ol {
    margin-left: 20px;
    margin-bottom: 10px;
  }
  li {
    margin-bottom: 5px;
  }

  /* Tables */
  table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 6px;
    margin-bottom: 12px;
    font-size: 9.6pt;
  }
  th {
    background-color: #1b365d;
    color: #ffffff;
    text-align: left;
    font-weight: 600;
    padding: 6px 10px;
    border: 1px solid #1b365d;
  }
  td {
    padding: 5.5px 10px;
    border: 1px solid #cbd5e1;
    color: #1f2937;
    vertical-align: top;
  }
  tbody tr:nth-child(even) td {
    background-color: #f8fafc;
  }
  code.inline {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 9.2pt;
    background: #f1f5f9;
    padding: 1px 4px;
    border-radius: 3px;
    color: #0f172a;
  }

  /* Dark SQL Code Blocks (matching sample report) */
  pre.code-block {
    background-color: #1e1e1e;
    color: #e5e7eb;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 8.6pt;
    line-height: 1.48;
    padding: 11px 14px;
    border-radius: 3px;
    margin-top: 4px;
    margin-bottom: 12px;
    white-space: pre-wrap;
    word-break: break-word;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  /* Screenshots */
  figure.shot {
    margin-top: 8px;
    margin-bottom: 16px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  figure.shot h2.sub {
    margin-top: 4px;
    margin-bottom: 7px;
  }
  figure.shot img {
    width: 100%;
    height: auto;
    display: block;
    border: 1px solid #cbd5e1;
    border-radius: 3px;
  }
  figure.shot.terminal img {
    max-height: 3.12in;
    object-fit: contain;
    background: #0f172a;
  }
  figure.shot.medium img {
    max-height: 3.7in;
    object-fit: contain;
    background: #ffffff;
  }
  .sec-testing h2.sub {
    margin-top: 10px;
    margin-bottom: 4px;
  }
  .sec-testing ol, .sec-testing ul {
    margin-bottom: 6px;
  }
  .sec-testing li {
    margin-bottom: 2.5px;
    font-size: 9.7pt;
    line-height: 1.38;
  }
  .sec-testing p {
    margin-bottom: 5px;
    font-size: 9.7pt;
    line-height: 1.4;
  }
  .sec-testing table {
    margin-top: 4px;
    margin-bottom: 8px;
    font-size: 9.1pt;
  }
  .sec-testing th, .sec-testing td {
    padding: 3.8px 9px;
  }
  figure.shot figcaption {
    margin-top: 6px;
    font-size: 9.2pt;
    font-style: italic;
    color: #4b5563;
    text-align: center;
    line-height: 1.38;
    padding: 0 12px;
  }

  /* Learning Outcomes */
  .outcome {
    margin-bottom: 11px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .outcome-title {
    font-weight: 700;
    color: #1b365d;
    margin-bottom: 2px;
  }
  .outcome-title::before {
    content: "• ";
    color: #2b6cb0;
  }

  .pass-cell {
    font-weight: 600;
    color: #15803d;
    width: 90px;
  }

  .prompt-block {
    break-inside: avoid;
    page-break-inside: avoid;
    margin-bottom: 10px;
  }
</style>
</head>
<body>

  <!-- PAGE 1: COVER PAGE -->
  <section class="cover">
    <div class="cover-eyebrow">Project Report</div>
    <div class="cover-title">CAMPUSPULSE<br/>STUDENT FEEDBACK MANAGEMENT SYSTEM</div>
    <div class="cover-subtitle">AI-Assisted Software Development Skill Lab — Problem Statement #32</div>
    <div class="cover-meta">
      <div><strong>Submitted By:</strong> Satchit S (USN: 1TD25CS268)</div>
      <div><strong>Technology Stack:</strong> React · TypeScript · Tailwind CSS · Node.js / Express · Python FastAPI · SQLite · Gemini AI · Git</div>
      <div><strong>Database Engine:</strong> SQLite 3 (<code class="inline">feedback.db</code>) with Automated Unit Tests</div>
      <div class="repo-line"><strong>Repository:</strong> satchit-s/campuspulse-student-feedback-system (Branch: main)</div>
      <div><strong>Date:</strong> December 8, 2026</div>
    </div>
  </section>

  <!-- PAGE 2: 1. PROBLEM STATEMENT -->
  <section class="page-break">
    <h1 class="sec">1. Problem Statement</h1>
    <p>
      Colleges frequently collect student evaluations for faculty members, academic courses, and campus facilities through manual paper forms or ad-hoc spreadsheets. This manual workflow creates significant inefficiencies in consolidating student responses, verifying one-submission-per-student integrity, tracking department-wise participation, and extracting actionable insights before the next academic semester.
    </p>
    <p>
      <strong>CampusPulse — Student Feedback Management System</strong> is a full-stack web application designed to digitize institutional feedback collection, prevent duplicate submissions at the database layer, and provide real-time administrative insights — including Total Submissions, Most Active Form, Overall Mean Score, Department-wise Feedback Summary, per-question Recharts bar charts, and Gemini AI executive summaries — to support faster, evidence-based academic decisions.
    </p>

    <h2 class="sub">Target Users</h2>
    <ul>
      <li>Students submitting anonymous evaluations across faculty, courses, and campus facilities</li>
      <li>Faculty members and teachers authoring custom evaluation forms and reviewing class analytics</li>
      <li>College administrators monitoring institutional satisfaction and department-wise engagement</li>
      <li>Department coordinators auditing submission records and acting on AI recommendations</li>
    </ul>

    <h2 class="sub">Business Goals</h2>
    <ul>
      <li>Digitize student feedback collection across Teacher, Course, and Facility categories</li>
      <li>Improve data accuracy and block duplicate student submissions via SQLite constraints</li>
      <li>Provide instant visibility into Total Submissions, Most Active Form, and Department-wise Summary</li>
      <li>Synthesize open-ended student comments into structured 3-bullet AI executive briefs</li>
      <li>Reduce administrative workload while maintaining version-controlled, test-verified code</li>
    </ul>
  </section>

  <!-- PAGE 3: 2. FEATURES IMPLEMENTED -->
  <section class="page-break">
    <h1 class="sec">2. Features Implemented</h1>

    <h3 class="feat">Feature 1: Role-Based Login &amp; USN Auto-Registration</h3>
    <p>
      A clean role-based login portal supporting <code class="inline">student</code>, <code class="inline">teacher</code>, and <code class="inline">admin</code> accounts. Seeded institutional accounts (<code class="inline">1TD25CS268</code> / Satchit S, <code class="inline">1BY25CS059</code> / Ashish Kumar Tambre, <code class="inline">dr_shanthi</code> / Dr. Shanthi D L, and <code class="inline">admin_bmsit</code> / Dr. Narasimha Murthy M S) sign in immediately, while new student USNs auto-register with their academic department (<code class="inline">CSE</code>, <code class="inline">ISE</code>, <code class="inline">ECE</code>, <code class="inline">AIML</code>, <code class="inline">ME</code>, <code class="inline">Civil</code>).
    </p>

    <h3 class="feat">Feature 2: Student Evaluation Portal &amp; Duplicate Prevention</h3>
    <p>
      Students filter active feedback forms by category (<code class="inline">Teacher</code>, <code class="inline">Course</code>, <code class="inline">Facility</code>), complete interactive 1–5 star ratings and qualitative comment prompts, and submit directly to SQLite. Missing required ratings are rejected with clear validation messages, and duplicate submissions by the same USN for the same form are blocked at both the UI and database levels (<code class="inline">409 Conflict</code>).
    </p>

    <h3 class="feat">Feature 3: Dashboard Overview (Total Submissions &amp; Most Active Form)</h3>
    <p>
      The executive Overview Dashboard displays running KPI cards for <strong>Total Submissions</strong>, <strong>Most Active Form</strong> (computed via SQL <code class="inline">COUNT(*) / GROUP BY</code>, displaying a graceful “No submissions yet.” empty state when empty), <strong>Overall Mean Rating</strong>, and <strong>Registered Accounts</strong>.
    </p>

    <h3 class="feat">Feature 4: Department-wise Feedback Summary</h3>
    <p>
      Per-department submission counts and share percentages are aggregated via <code class="inline">GROUP BY department</code> and presented both in a structured summary table and an interactive Recharts bar chart alongside a Category Breakdown table.
    </p>

    <h3 class="feat">Feature 5: View All Submissions Ledger</h3>
    <p>
      All persisted feedback submissions are listed in a searchable, filterable audit table displaying Submission ID, Student USN (with a privacy mask/reveal toggle), Department, Feedback Form title, Category, Mean Rating, and Submission Date.
    </p>

    <h3 class="feat">Feature 6: Form Builder, Analytics Report, AI Executive Summary &amp; SQLite Viewer</h3>
    <p>
      Teachers and admins dynamically build custom forms with rating and text questions, inspect per-question Recharts analytics reports, generate 3-bullet Gemini 2.5 Flash executive summaries (Key Strengths, Areas for Improvement, Actionable Recommendation), inspect live <code class="inline">feedback.db</code> tables in the built-in SQLite Database Viewer, and export the ordered Project Report.
    </p>

    <h2 class="sub">Navigation</h2>
    <p>
      A clean single-row top navigation bar provides direct access across five sections for faculty and administrators: <strong>Overview</strong>, <strong>Forms</strong>, <strong>Submissions</strong>, <strong>Database</strong>, and <strong>Report</strong>, alongside user identity and Logout controls. Students receive a focused Evaluation Portal tailored to submitting pending surveys.
    </p>
  </section>

  <!-- PAGE 4: 3. DATABASE DESIGN (PART 1) -->
  <section class="page-break">
    <h1 class="sec">3. Database Design</h1>
    <p>
      Database: <code class="inline">feedback.db</code>, created and seeded automatically on application startup via <code class="inline">initDatabase()</code> with <code class="inline">PRAGMA foreign_keys = ON</code>. Tables: <code class="inline">users</code>, <code class="inline">forms</code>, and <code class="inline">responses</code>.
    </p>

    <h2 class="sub">Table Structures</h2>
    <table>
      <thead>
        <tr>
          <th style="width:16%">Table</th>
          <th style="width:22%">Column</th>
          <th style="width:16%">Type</th>
          <th style="width:46%">Constraints</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>users</td><td>id</td><td>INTEGER</td><td>PRIMARY KEY, AUTOINCREMENT</td></tr>
        <tr><td>users</td><td>username</td><td>TEXT</td><td>UNIQUE, NOT NULL</td></tr>
        <tr><td>users</td><td>name</td><td>TEXT</td><td>NOT NULL</td></tr>
        <tr><td>users</td><td>role</td><td>TEXT</td><td>NOT NULL, CHECK(role IN ('student','teacher','admin'))</td></tr>
        <tr><td>users</td><td>department</td><td>TEXT</td><td>NOT NULL, DEFAULT 'CSE'</td></tr>
        <tr><td>forms</td><td>id</td><td>INTEGER</td><td>PRIMARY KEY, AUTOINCREMENT</td></tr>
        <tr><td>forms</td><td>title</td><td>TEXT</td><td>NOT NULL</td></tr>
        <tr><td>forms</td><td>category</td><td>TEXT</td><td>NOT NULL, CHECK(category IN ('Teacher','Course','Facility'))</td></tr>
        <tr><td>forms</td><td>created_by</td><td>TEXT</td><td>NOT NULL</td></tr>
        <tr><td>forms</td><td>questions_json</td><td>TEXT</td><td>NOT NULL</td></tr>
        <tr><td>responses</td><td>id</td><td>INTEGER</td><td>PRIMARY KEY, AUTOINCREMENT</td></tr>
        <tr><td>responses</td><td>form_id</td><td>INTEGER</td><td>NOT NULL, FOREIGN KEY REFERENCES forms(id) ON DELETE CASCADE</td></tr>
        <tr><td>responses</td><td>student_usn</td><td>TEXT</td><td>NOT NULL</td></tr>
        <tr><td>responses</td><td>department</td><td>TEXT</td><td>NOT NULL, DEFAULT 'CSE'</td></tr>
        <tr><td>responses</td><td>answers_json</td><td>TEXT</td><td>NOT NULL</td></tr>
        <tr><td>responses</td><td>(form_id, student_usn)</td><td>Composite</td><td>UNIQUE(form_id, student_usn) — prevents duplicate votes</td></tr>
      </tbody>
    </table>

    <h2 class="sub">SQL — CREATE TABLE</h2>
    <pre class="code-block">CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    username    TEXT UNIQUE NOT NULL,
    name        TEXT NOT NULL,
    role        TEXT NOT NULL CHECK(role IN ('student', 'teacher', 'admin')),
    department  TEXT NOT NULL DEFAULT 'CSE',
    created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS forms (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    title           TEXT NOT NULL,
    category        TEXT NOT NULL CHECK(category IN ('Teacher', 'Course', 'Facility')),
    description     TEXT DEFAULT '',
    created_by      TEXT NOT NULL,
    questions_json  TEXT NOT NULL,
    created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS responses (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    form_id       INTEGER NOT NULL,
    student_usn   TEXT NOT NULL,
    department    TEXT NOT NULL DEFAULT 'CSE',
    answers_json  TEXT NOT NULL,
    submitted_at  TEXT DEFAULT (datetime('now')),
    UNIQUE(form_id, student_usn),
    FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE
);</pre>
  </section>

  <!-- PAGE 5: 3. DATABASE DESIGN (PART 2) -->
  <section class="page-break">
    <h2 class="sub" style="margin-top:0">SQL — Sample Insert (Parameterized)</h2>
    <pre class="code-block">INSERT INTO responses
    (form_id, student_usn, department, answers_json)
VALUES (?, ?, ?, ?);</pre>

    <h2 class="sub">SQL — Reporting Queries</h2>
    <pre class="code-block">-- Total submissions
SELECT COUNT(*) AS total FROM responses;

-- Most active / popular form
SELECT f.title, COUNT(r.id) AS total
FROM responses r
JOIN forms f ON r.form_id = f.id
GROUP BY r.form_id
ORDER BY total DESC, f.id ASC
LIMIT 1;

-- Department-wise summary
SELECT department, COUNT(*) AS total
FROM responses
GROUP BY department
ORDER BY total DESC;

-- All submissions (joined with form metadata)
SELECT r.id, f.title AS form_title, f.category,
       r.student_usn, r.department, r.submitted_at
FROM responses r
JOIN forms f ON r.form_id = f.id
ORDER BY r.id DESC;</pre>

    <h2 class="sub">Design Notes</h2>
    <ul>
      <li>Every table uses an <code class="inline">INTEGER PRIMARY KEY AUTOINCREMENT</code> identifier, avoiding manual ID management.</li>
      <li>A composite <code class="inline">UNIQUE(form_id, student_usn)</code> constraint enforces one-submission-per-student integrity directly inside SQLite, even under concurrent requests.</li>
      <li><code class="inline">FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE</code> guarantees referential integrity and prevents orphaned feedback responses.</li>
      <li>All reads and writes use parameterized queries (<code class="inline">?</code> placeholders); zero SQL statements are built via string concatenation.</li>
      <li><code class="inline">feedback.db</code> is created and seeded automatically on first run via <code class="inline">initDatabase()</code>, with safe <code class="inline">ALTER TABLE</code> schema migrations and automatic browser fallback if deployed on a static host.</li>
    </ul>
  </section>

  <!-- PAGE 6: 4. SCREENSHOTS (PART 1 — TERMINAL & TESTS) -->
  <section class="page-break">
    <h1 class="sec">4. Screenshots</h1>
    <p>
      The screenshots below capture the automated test execution, live SQLite database, working application dashboards, analytics reports, and Git repository, in the exact order required by the assessment format.
    </p>

    <figure class="shot terminal" style="margin-bottom:10px">
      <h2 class="sub">Development &amp; Test Commands (Part 1)</h2>
      <img src="${s1}" alt="Development and Test Commands Part 1" />
      <figcaption>
        Terminal session running the 10-case automated SQLite unit test suite (tests/test_database.py — all 10 passed in 0.025s) and verifying live feedback.db tables, total submissions (10), most active form (DSA Faculty Evaluation - Dr. Shanthi D L), and department-wise summary.
      </figcaption>
    </figure>

    <figure class="shot terminal" style="margin-bottom:4px">
      <h2 class="sub">Development &amp; Test Commands (Part 2)</h2>
      <img src="${s2}" alt="Development and Test Commands Part 2" />
      <figcaption>
        Continued terminal session showing Git branch verification (main), working tree status, commit log (git log --oneline), live SQLite API health check (/api/health), and clean Vite production build.
      </figcaption>
    </figure>
  </section>

  <!-- PAGE 7: 4. SCREENSHOTS (PART 2 — SQLITE VIEWER & DASHBOARD OVERVIEW) -->
  <section class="page-break">
    <figure class="shot medium">
      <h2 class="sub">SQLite Database Viewer</h2>
      <img src="${s3}" alt="SQLite Database Viewer" />
      <figcaption>
        feedback.db opened in the SQLite Database Viewer, confirming the responses, forms, users, and sqlite_sequence tables with persisted records across all expected columns.
      </figcaption>
    </figure>

    <figure class="shot medium">
      <h2 class="sub">Dashboard — Overview</h2>
      <img src="${s4}" alt="CampusPulse Dashboard Overview" />
      <figcaption>
        CampusPulse Overview Dashboard (signed in as Dr. Narasimha Murthy M S) showing Total Submissions (10), Most Active Form (DSA Faculty Evaluation - Dr. Shanthi D L), Overall Mean Rating (4.10 / 5.00), Registered Accounts, and the Department-wise Feedback Summary bar chart and table (CSE: 4, ISE: 3, ECE: 2, AIML: 1).
      </figcaption>
    </figure>
  </section>

  <!-- PAGE 8: 4. SCREENSHOTS (PART 3 — VIEW SUBMISSIONS & FORM ANALYTICS) -->
  <section class="page-break">
    <figure class="shot medium">
      <h2 class="sub">View Submissions Page</h2>
      <img src="${s5}" alt="View Submissions Page" />
      <figcaption>
        View Submissions ledger listing all 10 persisted student feedback records with submission ID, student USN (with mask/show privacy toggle), department, form title, category, mean rating, and submission date.
      </figcaption>
    </figure>

    <figure class="shot medium">
      <h2 class="sub">Form Analytics Report &amp; AI Executive Summary</h2>
      <img src="${s6}" alt="Form Analytics Report" />
      <figcaption>
        Form Analytics Report for BMSIT Main Food Court showing verified response count, overall mean score, per-question Recharts bar chart with visual low-score highlight, anonymized student comments, and Gemini AI Executive Summary trigger.
      </figcaption>
    </figure>
  </section>

  <!-- PAGE 9: 4. SCREENSHOTS (PART 4 — GIT REPOSITORY) -->
  <section class="page-break">
    <figure class="shot">
      <h2 class="sub">Git Repository — Committed Project Code</h2>
      <img src="${s7}" alt="Git Repository Snapshot" />
      <figcaption>
        Git repository campuspulse-student-feedback-system on the main branch showing server.ts, server-db.ts, src/, tests/test_database.py, student-feedback-system/, PROJECT_REPORT.md, README.md, and verified commit history.
      </figcaption>
    </figure>
  </section>

  <!-- PAGE 10: 5. PROMPTS USED (PROMPTS 1–4) -->
  <section class="page-break">
    <h1 class="sec">5. Prompts Used</h1>
    <p>
      The application was built through iterative AI-assisted prompting. Each prompt below was executed in sequence, with every stage extending and hardening the verified output of the previous stage.
    </p>

    <div class="prompt-block">
      <h3 class="prompt-title">Prompt 1 — Architecture &amp; Full-Stack Specification</h3>
      <p class="prompt-sub">Convert Problem Statement #32 into a structured full-stack Student Feedback Management System.</p>
      <p>
        Act as a senior full-stack software architect and build “CampusPulse — Student Feedback Management System” with modular frontend pages (Login, StudentDashboard, TeacherDashboard, FormReport) using React, Vite, Tailwind CSS, lucide-react, and Recharts, backed by SQLite persistence and Gemini 2.5 Flash AI summaries. Seed initial accounts (1TD25CS268 / Satchit S, 1BY25CS059 / Ashish Kumar Tambre, dr_shanthi / Dr. Shanthi D L for DSA, admin_bmsit / Dr. Narasimha Murthy M S) and three sample forms across Teacher (DSA Faculty Evaluation - Dr. Shanthi D L), Course (Data Structures &amp; Applications - BCS304), and Facility (BMSIT Main Food Court).
      </p>
    </div>

    <div class="prompt-block">
      <h3 class="prompt-title">Prompt 2 — Database Schema &amp; Integrity Constraints</h3>
      <p class="prompt-sub">Design SQLite feedback.db with normalized tables and parameterized queries.</p>
      <p>
        Implement the SQLite database layer targeting feedback.db with three tables: users, forms, and responses. Enforce INTEGER PRIMARY KEY AUTOINCREMENT on every table, CHECK constraints on user roles and form categories, FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE, and a composite UNIQUE(form_id, student_usn) constraint to prevent duplicate feedback submissions from the same student USN. Use parameterized queries exclusively and initialize/seed automatically on startup.
      </p>
    </div>

    <div class="prompt-block">
      <h3 class="prompt-title">Prompt 3 — REST API &amp; Gemini AI Executive Summary</h3>
      <p class="prompt-sub">Implement backend endpoints and 3-bullet AI synthesis with graceful fallback.</p>
      <p>
        Create backend routes for POST /api/login (with USN auto-registration), GET /api/forms, POST /api/forms, POST /api/forms/:formId/submit (returning 409 Conflict on duplicate USN), GET /api/forms/:formId/report (calculating per-question averages and collecting comments), and POST /api/forms/:formId/ai-summary using @google/genai (gemini-2.5-flash) to return Key Strengths, Areas for Improvement, and Actionable Recommendation, with an automatic deterministic fallback if GEMINI_API_KEY is absent.
      </p>
    </div>

    <div class="prompt-block">
      <h3 class="prompt-title">Prompt 4 — Static Hosting Resilience (Dual-Mode Data Layer)</h3>
      <p class="prompt-sub">Prevent 404 errors when deployed as a static bundle on Vercel while retaining live SQLite.</p>
      <p>
        Refactor the frontend API layer so it checks /api/health on startup: when the live Express + SQLite server is active, all reads and writes hit real feedback.db endpoints; when deployed to a static host without a backend server, operations seamlessly fall back to seeded browser localStorage with zero 404 errors.
      </p>
    </div>
  </section>

  <!-- PAGE 11: 5. PROMPTS USED (PROMPTS 5–7) -->
  <section class="page-break">
    <div class="prompt-block">
      <h3 class="prompt-title" style="margin-top:0">Prompt 5 — Assessment Report Features &amp; Department Analytics</h3>
      <p class="prompt-sub">Add all additional analytics, database inspection, and submission audit views required by the report format.</p>
      <p>
        Add a department column to users and responses with safe ALTER TABLE migration for existing databases, and expand seeded submissions across CSE, ISE, ECE, and AIML. Build an Overview Dashboard displaying Total Submissions, Most Active Form via SQL COUNT(*) / GROUP BY (with a graceful “No submissions yet.” empty state), Overall Mean Rating, and a Department-wise Feedback Summary table and bar chart. Add a searchable View Submissions page and a built-in SQLite Database Viewer showing live feedback.db tables and SQL queries.
      </p>
    </div>

    <div class="prompt-block">
      <h3 class="prompt-title">Prompt 6 — Security Hardening &amp; Input Validation</h3>
      <p class="prompt-sub">Audit SQL safety, validation rules, error handling, and TypeScript strictness.</p>
      <p>
        Review all API endpoints and database helpers to enforce strict input validation, trim stray whitespace, reject empty form titles or missing required star ratings, restrict the SQLite Database Viewer to an explicit table allowlist (users, forms, responses, sqlite_sequence), keep API credentials server-side, and verify zero TypeScript compilation or lint errors.
      </p>
    </div>

    <div class="prompt-block">
      <h3 class="prompt-title">Prompt 7 — Automated Testing, Git Workflow &amp; Final Report Pack</h3>
      <p class="prompt-sub">Verify database behavior via unit tests, commit cleanly to Git, and generate ordered screenshots and PDF.</p>
      <p>
        Create tests/test_database.py using Python’s built-in unittest framework covering 10 isolated test cases (table creation, empty-database behavior, valid inserts, JOIN retrieval, duplicate USN blocking, total count, most active form GROUP BY, department-wise summary GROUP BY, multiple submissions per form, and foreign-key rejection). Initialize Git on the main branch with clean .gitignore rules, capture all 7 real application/database/Git screenshots in the exact report order, and compile the final submission PDF.
      </p>
    </div>
  </section>

  <!-- PAGE 12: 6. TESTING PERFORMED -->
  <section class="page-break sec-testing">
    <h1 class="sec">6. Testing Performed</h1>

    <h2 class="sub">Automated Tests (<code class="inline">tests/test_database.py</code>)</h2>
    <p>All 10 automated unit tests executed via <code class="inline">python3 -m unittest tests/test_database.py -v</code> passed in 0.025s:</p>
    <ol>
      <li>Database file and <code class="inline">users</code>, <code class="inline">forms</code>, <code class="inline">responses</code> tables are created correctly</li>
      <li>Empty-database behavior returns <code class="inline">0</code>, <code class="inline">None</code>, and <code class="inline">[]</code> gracefully without crashing</li>
      <li>Valid user registration and student feedback submission persist correctly</li>
      <li>All submissions are retrieved accurately with form metadata via SQL <code class="inline">JOIN</code></li>
      <li>Duplicate submission by the same student USN for the same form is blocked (<code class="inline">sqlite3.IntegrityError</code>)</li>
      <li>Total submissions count matches persisted records accurately</li>
      <li>Most active form is identified correctly via <code class="inline">COUNT(*) / GROUP BY</code></li>
      <li>Department-wise summary aggregates per-department submission counts accurately</li>
      <li>Multiple unique student submissions for the same form are stored and counted correctly</li>
      <li>Foreign key constraint rejects orphaned submissions referencing a non-existent form ID</li>
    </ol>

    <h2 class="sub">Manual Test Checklist</h2>
    <table>
      <thead>
        <tr>
          <th>Check</th>
          <th style="width:90px">Result</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>Application starts successfully on port 3000 with SQLite initialized</td><td class="pass-cell">Pass</td></tr>
        <tr><td>Role-based login &amp; USN auto-registration with department succeeds</td><td class="pass-cell">Pass</td></tr>
        <tr><td>Student feedback form loads with interactive 1–5 star ratings</td><td class="pass-cell">Pass</td></tr>
        <tr><td>Valid feedback submission persists to SQLite <code class="inline">feedback.db</code></td><td class="pass-cell">Pass</td></tr>
        <tr><td>Duplicate submission from same USN for same form is blocked (409)</td><td class="pass-cell">Pass</td></tr>
        <tr><td>Empty form title or missing required star ratings are rejected</td><td class="pass-cell">Pass</td></tr>
        <tr><td>Newly submitted record appears in View Submissions ledger</td><td class="pass-cell">Pass</td></tr>
        <tr><td>Total Submissions &amp; Most Active Form update accurately</td><td class="pass-cell">Pass</td></tr>
        <tr><td>Department-wise Feedback Summary updates correctly</td><td class="pass-cell">Pass</td></tr>
        <tr><td>Recharts bar chart &amp; Gemini AI Executive Summary render cleanly</td><td class="pass-cell">Pass</td></tr>
      </tbody>
    </table>

    <h2 class="sub">Evidence &amp; Git Verification</h2>
    <p>
      The SQLite Database Viewer and Dashboard screenshots (Section 4) confirm 10 persisted student submissions across 3 forms, matching the Overview figures exactly (<strong>CSE: 4</strong>, <strong>ISE: 3</strong>, <strong>ECE: 2</strong>, <strong>AIML: 1</strong>; Most Active Form: <strong>DSA Faculty Evaluation - Dr. Shanthi D L</strong> with 4 responses; Overall Mean Rating: <strong>4.10 / 5.00</strong>).
    </p>
    <ul>
      <li>Local Git repository initialized on branch <code class="inline">main</code> with <code class="inline">git init -b main</code></li>
      <li>Source code, SQLite schema, automated test suite, documentation, and ordered screenshots committed cleanly</li>
      <li>Build caches (<code class="inline">node_modules/</code>, <code class="inline">dist/</code>, <code class="inline">__pycache__/</code>, <code class="inline">*.pyc</code>) excluded via <code class="inline">.gitignore</code></li>
    </ul>
  </section>

  <!-- PAGE 13: 7. LEARNING OUTCOMES -->
  <section class="page-break">
    <h1 class="sec">7. Learning Outcomes</h1>

    <div class="outcome">
      <div class="outcome-title">Structured, prompt-driven development</div>
      <p>
        Breaking the build into sequential prompts — architecture, database design, API routes, frontend portals, static deployment resilience, report analytics, hardening, and automated testing — kept every AI-assisted step focused, auditable, and easy to verify.
      </p>
    </div>

    <div class="outcome">
      <div class="outcome-title">Separation of concerns</div>
      <p>
        Isolating SQLite data access in <code class="inline">server-db.ts</code> / <code class="inline">database.py</code> from Express / FastAPI HTTP handlers and modular React page components made the codebase clean to maintain and straightforward to unit-test independently of the UI.
      </p>
    </div>

    <div class="outcome">
      <div class="outcome-title">Defense-in-depth validation</div>
      <p>
        Enforcing validation both in the React forms and at the SQLite layer (<code class="inline">NOT NULL</code>, <code class="inline">CHECK</code>, <code class="inline">FOREIGN KEY</code>, and composite <code class="inline">UNIQUE(form_id, student_usn)</code>) reinforced why relying solely on client-side checks is insufficient for data integrity.
      </p>
    </div>

    <div class="outcome">
      <div class="outcome-title">SQL safety habits</div>
      <p>
        Using parameterized queries (<code class="inline">?</code> placeholders) across every read and write operation, alongside explicit table allowlisting in the Database Viewer, established secure-by-default database access patterns that eliminate SQL injection risk.
      </p>
    </div>

    <div class="outcome">
      <div class="outcome-title">Designing for empty states &amp; deployment resilience</div>
      <p>
        Explicitly handling zero-submission states (“No submissions yet.”) and implementing dual-mode SQLite + <code class="inline">localStorage</code> fallback ensured the system behaves reliably both on a live Node/SQLite server and on static cloud deployments.
      </p>
    </div>

    <div class="outcome">
      <div class="outcome-title">Git as part of the workflow, not an afterthought</div>
      <p>
        Initializing Git early, keeping clean commit milestones on <code class="inline">main</code>, and filtering out cache artifacts via <code class="inline">.gitignore</code> reinforced version control as an integral engineering habit.
      </p>
    </div>

    <div class="outcome">
      <div class="outcome-title">Value of a manual checklist alongside automated tests</div>
      <p>
        Pairing the 10-case <code class="inline">tests/test_database.py</code> suite with a full manual UI checklist and live screenshot verification caught end-to-end visual and UX nuances that backend unit tests alone would not surface.
      </p>
    </div>
  </section>

</body>
</html>`;
}

async function main() {
  const html = buildReportHtml();
  const tmpHtml = path.resolve(ROOT, '.tmp_report.html');
  fs.writeFileSync(tmpHtml, html, 'utf8');

  const chrome = spawn(
    CHROME_BIN,
    [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=9223',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  try {
    const wsUrl = await waitForCdp(9223);
    const cdp = new CdpClient(wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `file://${tmpHtml}` });
    await sleep(1600);

    const { data } = await cdp.send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
    });

    fs.writeFileSync(OUT_PDF, Buffer.from(data, 'base64'));
    console.log(`Generated PDF: ${OUT_PDF} (${(fs.statSync(OUT_PDF).size / 1024).toFixed(1)} KB)`);
    cdp.close();
  } finally {
    chrome.kill('SIGTERM');
    if (fs.existsSync(tmpHtml)) fs.unlinkSync(tmpHtml);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
