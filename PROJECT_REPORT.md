# PROJECT REPORT

# CAMPUSPULSE — STUDENT FEEDBACK MANAGEMENT SYSTEM

*AI-Assisted Software Development Skill Lab (Problem Statement #32)*

- **Technology Stack:** React · TypeScript · Tailwind CSS · Node.js / Express · Python FastAPI · SQLite · Git
- **Database:** `feedback.db` (SQLite 3 — `users`, `forms`, `responses`)
- **Repository:** `campuspulse-student-feedback-system` (Branch: `main`)

---

## 1. Problem Statement

Colleges often collect course, faculty, and campus facility feedback through paper forms or ad-hoc spreadsheets, making it difficult to enforce one-submission-per-student integrity, track department-wise participation, and distill open-ended comments into actionable decisions before the next academic cycle.

**CampusPulse — Student Feedback Management System** digitizes institutional feedback collection with role-based portals, SQLite persistence, automated duplicate-submission prevention, interactive Recharts visualizations, and Gemini AI executive summaries.

### Target Users
- **Students** submitting anonymous evaluations across faculty, courses, and facilities
- **Faculty / Teachers** authoring custom evaluation forms and reviewing class analytics
- **College Administrators** monitoring department-wise participation and institutional ratings
- **Department Coordinators** auditing submission logs and acting on AI recommendations

### Business Goals
- Digitize student feedback across Teacher, Course, and Facility domains
- Enforce data integrity and eliminate duplicate student submissions via SQLite constraints
- Provide real-time metrics: Total Submissions, Most Active Form, Overall Mean Score, and Department-wise Summary
- Synthesize open-ended student feedback into 3-bullet executive briefs using Gemini 2.5 Flash
- Maintain clean version control and automated database test verification

---

## 2. Features Implemented

- **Feature 1: Role-Based Login & Auto-Registration** — Authenticates seeded accounts (`1TD25CS268` / Satchit S, `1BY25CS059` / Ashish Kumar Tambre, `dr_shanthi` / Dr. Shanthi D L, `admin_bmsit` / Dr. Narasimha Murthy M S) and auto-registers new student USNs with department selection (`CSE`, `ISE`, `ECE`, `AIML`, `ME`, `Civil`).
- **Feature 2: Student Evaluation Portal** — Category filters (`Teacher`, `Course`, `Facility`), interactive 1–5 star ratings with hover labels, qualitative comments, and database-enforced duplicate USN prevention (`409 Conflict`).
- **Feature 3: Dashboard Overview** — Consolidates **Total Submissions**, **Most Active Form** (`COUNT(*) / GROUP BY`, with graceful `"No submissions yet."` empty state), **Overall Mean Rating**, and **Department-wise Feedback Summary** (table + Recharts bar chart).
- **Feature 4: View All Submissions Ledger** — Filterable audit table displaying Submission ID, Student USN (with privacy mask toggle), Department, Form Title, Category, Mean Rating, and Submitted Date.
- **Feature 5: Dynamic Form Builder & Analytics Report** — Teachers and admins create custom rating/text forms and view Recharts per-question bar charts, tabular breakdowns, anonymized comments, and Gemini AI Executive Summaries.
- **Feature 6: Built-in SQLite Database Viewer** — Inspects live `feedback.db` tables (`users`, `forms`, `responses`, `sqlite_sequence`) and DDL/SQL queries.

---

## 3. Database Design

**Database:** `feedback.db`, initialized automatically on startup via `initDatabase()` with `PRAGMA foreign_keys = ON`.

### Table Structures

| Table | Column | Type | Constraints |
| --- | --- | --- | --- |
| `users` | `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` |
| `users` | `username` | `TEXT` | `UNIQUE NOT NULL` |
| `users` | `name` | `TEXT` | `NOT NULL` |
| `users` | `role` | `TEXT` | `NOT NULL CHECK(role IN ('student','teacher','admin'))` |
| `users` | `department` | `TEXT` | `NOT NULL DEFAULT 'CSE'` |
| `forms` | `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` |
| `forms` | `title` | `TEXT` | `NOT NULL` |
| `forms` | `category` | `TEXT` | `NOT NULL CHECK(category IN ('Teacher','Course','Facility'))` |
| `forms` | `created_by` | `TEXT` | `NOT NULL` |
| `forms` | `questions_json` | `TEXT` | `NOT NULL` |
| `responses` | `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` |
| `responses` | `form_id` | `INTEGER` | `NOT NULL FOREIGN KEY REFERENCES forms(id) ON DELETE CASCADE` |
| `responses` | `student_usn` | `TEXT` | `NOT NULL` |
| `responses` | `department` | `TEXT` | `NOT NULL DEFAULT 'CSE'` |
| `responses` | `answers_json` | `TEXT` | `NOT NULL` |
| `responses` | `(form_id, student_usn)` | Composite | `UNIQUE(form_id, student_usn)` |

### SQL — CREATE TABLE
```sql
CREATE TABLE IF NOT EXISTS users (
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
);
```

### SQL — Sample Insert (Parameterized)
```sql
INSERT INTO responses (form_id, student_usn, department, answers_json)
VALUES (?, ?, ?, ?);
```

### SQL — Reporting Queries
```sql
-- Total submissions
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

-- All submissions
SELECT r.id, f.title AS form_title, f.category, r.student_usn, r.department, r.submitted_at
FROM responses r
JOIN forms f ON r.form_id = f.id
ORDER BY r.id DESC;
```

### Design Notes
- All primary keys use `INTEGER PRIMARY KEY AUTOINCREMENT` to avoid manual ID management.
- `UNIQUE(form_id, student_usn)` enforces duplicate-submission prevention directly at the database layer.
- `FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE` prevents orphaned feedback records.
- Every read and write uses parameterized queries (`?` placeholders) — no SQL string concatenation.
- `feedback.db` is created and seeded automatically on first launch, with safe `ALTER TABLE` migration if upgrading from an earlier schema.

---

## 4. Screenshots (In Project Report Order)

1. **Development & Test Commands (Part 1):** `public/screenshots/01_dev_test_commands_part1.png`
2. **Development & Test Commands (Part 2):** `public/screenshots/02_dev_test_commands_part2.png`
3. **SQLite Database Viewer (`feedback.db`):** `public/screenshots/03_sqlite_database_viewer.png`
4. **Dashboard — Overview (Total Submissions, Most Active Form, Department Summary):** `public/screenshots/04_dashboard_overview.png`
5. **View Submissions Page:** `public/screenshots/05_view_submissions.png`
6. **Form Analytics Report & AI Summary:** `public/screenshots/06_form_analytics_report.png`
7. **Git Repository — Committed Code (`main`):** `public/screenshots/07_git_repository.png`

---

## 5. Prompts Used

1. **Prompt 1 — Requirements & Architecture:** Defined CampusPulse role-based flows, repository structure, and tech stack.
2. **Prompt 2 — Database Design:** Designed SQLite `feedback.db` tables (`users`, `forms`, `responses`), `UNIQUE(form_id, student_usn)` constraint, and parameterized SQL queries.
3. **Prompt 3 — Backend & Gemini AI Integration:** Implemented REST endpoints, signed role-based sessions, and Gemini 2.5 Flash 3-bullet executive summaries.
4. **Prompt 4 — Frontend Portals & Visualizations:** Built `Login`, `StudentDashboard`, `TeacherDashboard`, and `FormReport` with Recharts bar charts.
5. **Prompt 5 — Static Resilience & Dual-Mode Storage:** Added SQLite-first API with seamless `localStorage` fallback for static Vercel deployments.
6. **Prompt 6 — Report Features & Department Analytics:** Added `department` column, `OverviewDashboard` (Total Submissions, Most Active Form, Department-wise Summary), `SubmissionsView`, and `DatabaseViewer`.
7. **Prompt 7 — Automated Testing & Git Verification:** Created `tests/test_database.py` (10 automated test cases), initialized Git on `main`, and captured ordered screenshots.

---

## 6. Testing Performed

### Automated Tests (`tests/test_database.py`)
1. Database file and `users`, `forms`, `responses` tables are created correctly
2. Empty-database behavior returns `0` / `None` / `[]` gracefully
3. Valid user registration and feedback submission persist correctly
4. All submissions are retrieved accurately via `JOIN`
5. Duplicate submission by same USN for same form is blocked (`sqlite3.IntegrityError`)
6. Total submissions count matches persisted records
7. Most active form is calculated accurately via `COUNT(*) / GROUP BY`
8. Department-wise summary aggregates per-department counts accurately
9. Multiple submissions for the same form are handled correctly
10. Foreign key constraint rejects orphaned submissions

### Manual Test Checklist
| Check | Result |
| --- | --- |
| Application starts successfully with SQLite initialized | Pass |
| Role-based login & USN auto-registration with department succeeds | Pass |
| Student feedback form loads with 1–5 star ratings | Pass |
| Valid submission persists to `feedback.db` | Pass |
| Duplicate student USN submission is blocked | Pass |
| Empty title / missing required rating is rejected | Pass |
| Newly added submission appears in View Submissions | Pass |
| Total Submissions & Most Active Form update correctly | Pass |
| Department-wise Summary updates correctly | Pass |
| Recharts bar chart & AI Executive Summary render cleanly | Pass |

### Git Verification
- Local repository initialized with `git init -b main`
- Source code, SQLite schema, automated tests, and documentation committed to `main`
- Branch status and commit log verified via `git status` and `git log --oneline`

---

## 7. Learning Outcomes

- **Structured, prompt-driven development:** Iterating from schema design to API routes, UI views, hardening, and automated testing kept every component modular and verifiable.
- **Separation of concerns:** Isolating SQLite queries in `server-db.ts` / `database.py` from Express / FastAPI routes and React UI views simplified testing and maintenance.
- **Defense-in-depth validation:** Enforcing constraints in both the React UI and SQLite (`NOT NULL`, `CHECK`, `UNIQUE`, `FOREIGN KEY`) protects data integrity against invalid or duplicate writes.
- **SQL safety habits:** Parameterized queries (`?`) across every database call prevent SQL injection by construction.
- **Designing for empty states & deployment resilience:** Handling zero-submission dashboards gracefully and supporting both live SQLite and static fallback ensures reliable demos across environments.
- **Git & automated testing discipline:** Pairing `tests/test_database.py` with Git commits and live screenshot verification provides auditable proof of functionality.
