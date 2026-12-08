# CampusPulse — Student Feedback Management System

Problem Statement #32 — AI-Assisted Software Development Skill Lab.

CampusPulse is a role-based academic feedback management system enabling students to evaluate faculty, courses, and campus facilities while empowering teachers and administrators with dynamic form creation, Recharts analytics, and Gemini 2.5 Flash executive summaries.

## Architecture & Repository Layout

```text
student-feedback-system/
├── .gitignore
├── README.md
├── PROMPTS.md
├── backend/
│   ├── main.py              # FastAPI REST API + Gemini 2.5 Flash AI summaries
│   ├── database.py          # SQLite schema & automatic seed data
│   ├── requirements.txt     # Python dependencies
│   └── .env.example         # Environment variable template
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── eslint.config.js
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── main.jsx
        ├── App.jsx          # Role state (localStorage), navigation & view routing
        ├── index.css
        └── pages/
            ├── Login.jsx
            ├── StudentDashboard.jsx
            ├── TeacherDashboard.jsx
            └── FormReport.jsx
```

## Tech Stack

- **Backend**: Python FastAPI, SQLite (`sqlite3`), `google-genai` SDK (`gemini-2.5-flash`), `python-dotenv`, `uvicorn`
- **Frontend**: React 19 (Vite), Tailwind CSS, `lucide-react`, `recharts`, `axios`

## Quick Start

### 1. Run the FastAPI Backend

```bash
cd student-feedback-system/backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # Add your GEMINI_API_KEY (optional; fallback summary included)
uvicorn main:app --reload --port 8000
```

The SQLite database (`feedback.db`) initializes and seeds automatically on startup.

### 2. Run the React Frontend

```bash
cd student-feedback-system/frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests to `http://127.0.0.1:8000`.

## Seeded Accounts

| Username / USN | Display Name        | Role    |
| -------------- | ------------------- | ------- |
| `1TD25CS268`   | Satchit S           | student |
| `1BY25CS059`   | Ashish Kumar Tambre | student |
| `dr_shanthi`   | Dr. Shanthi D L          | teacher |
| `admin_bmsit`  | Dr. Narasimha Murthy M S | admin   |

New student USNs or staff usernames entered at login are auto-registered in SQLite.

## API Endpoints

- `POST /api/login` — Authenticate or auto-register user by USN/username and role
- `GET /api/forms` — List active feedback forms (optional `?student_usn=` returns submission status)
- `POST /api/forms` — Publish a new custom feedback form (rating + text questions)
- `POST /api/forms/{form_id}/submit` — Submit responses with duplicate USN prevention (`409 Conflict`)
- `GET /api/forms/{form_id}/report` — Aggregated response counts, average scores, and comments
- `POST /api/forms/{form_id}/ai-summary` — Generate 3-part executive brief via `gemini-2.5-flash` (with automatic data-driven fallback if `GEMINI_API_KEY` is unset)
