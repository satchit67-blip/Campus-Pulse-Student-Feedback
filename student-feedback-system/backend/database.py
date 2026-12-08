"""SQLite database initialization and automatic seeding for CampusPulse."""

from __future__ import annotations

import json
import logging
import sqlite3
from pathlib import Path

logger = logging.getLogger("campuspulse.database")

DB_PATH = Path(__file__).resolve().parent / "feedback.db"


def get_connection() -> sqlite3.Connection:
    """Return a SQLite connection configured with Row factory and foreign keys."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    """Create tables if they do not exist and seed initial realistic data."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('student', 'teacher', 'admin')),
                created_at TEXT DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS forms (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                category TEXT NOT NULL CHECK(category IN ('Teacher', 'Course', 'Facility')),
                description TEXT DEFAULT '',
                created_by TEXT NOT NULL,
                questions_json TEXT NOT NULL,
                created_at TEXT DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS responses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                form_id INTEGER NOT NULL,
                student_usn TEXT NOT NULL,
                answers_json TEXT NOT NULL,
                submitted_at TEXT DEFAULT (datetime('now')),
                UNIQUE(form_id, student_usn),
                FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE
            );
            """
        )
        _seed_data(conn)
        conn.commit()
    logger.info("SQLite database initialized at %s", DB_PATH)


def _seed_data(conn: sqlite3.Connection) -> None:
    """Populate initial users, sample feedback forms, and student responses."""
    user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    if user_count == 0:
        seed_users = [
            ("1TD25CS268", "Satchit S", "student"),
            ("1BY25CS059", "Ashish Kumar Tambre", "student"),
            ("1BY25CS102", "Rohan Kulkarni", "student"),
            ("1BY25CS115", "Meera Nair", "student"),
            ("dr_shanthi", "Dr. Shanthi D L", "teacher"),
            ("admin_bmsit", "Dr. Narasimha Murthy M S", "admin"),
        ]
        conn.executemany(
            "INSERT OR IGNORE INTO users (username, name, role) VALUES (?, ?, ?)",
            seed_users,
        )
        logger.info("Seeded %d initial users.", len(seed_users))

    form_count = conn.execute("SELECT COUNT(*) FROM forms").fetchone()[0]
    if form_count == 0:
        form_1_questions = [
            {"id": "q1", "text": "Clarity of lectures and conceptual explanations", "type": "rating"},
            {"id": "q2", "text": "Coverage of process scheduling, deadlocks, and memory management", "type": "rating"},
            {"id": "q3", "text": "Alignment between classroom theory and Unix/C lab sessions", "type": "rating"},
            {"id": "q4", "text": "Availability and responsiveness for doubt resolution", "type": "rating"},
            {"id": "q5", "text": "What worked well and what should be improved in this class?", "type": "text"},
        ]

        form_2_questions = [
            {"id": "q1", "text": "Relevance of syllabus topics to coding interviews and software design", "type": "rating"},
            {"id": "q2", "text": "Quality of lab exercises (trees, graphs, hashing, linked lists)", "type": "rating"},
            {"id": "q3", "text": "Pacing of assignments and internal assessment difficulty", "type": "rating"},
            {"id": "q4", "text": "Quality of reference slides and practice problem sets", "type": "rating"},
            {"id": "q5", "text": "Suggestions for course curriculum or lab enhancements", "type": "text"},
        ]

        form_3_questions = [
            {"id": "q1", "text": "Cleanliness, table sanitization, and kitchen hygiene standards", "type": "rating"},
            {"id": "q2", "text": "Food quality, freshness, and menu variety", "type": "rating"},
            {"id": "q3", "text": "Queue management and service speed during peak lunch hours", "type": "rating"},
            {"id": "q4", "text": "Value for money and UPI/digital payment convenience", "type": "rating"},
            {"id": "q5", "text": "Share specific suggestions for improving the food court experience", "type": "text"},
        ]

        cur = conn.cursor()
        cur.execute(
            "INSERT INTO forms (title, category, description, created_by, questions_json) VALUES (?, ?, ?, ?, ?)",
            (
                "DSA Faculty Evaluation - Dr. Shanthi D L",
                "Teacher",
                "End-of-module faculty teaching evaluation for Dr. Shanthi D L — Data Structures & Algorithms (BCS304, 3rd Semester CSE).",
                "dr_shanthi",
                json.dumps(form_1_questions),
            ),
        )
        form_1_id = cur.lastrowid

        cur.execute(
            "INSERT INTO forms (title, category, description, created_by, questions_json) VALUES (?, ?, ?, ?, ?)",
            (
                "Data Structures & Applications - BCS304",
                "Course",
                "Curriculum pacing, lab exercise effectiveness, and study material review for BCS304.",
                "admin_bmsit",
                json.dumps(form_2_questions),
            ),
        )
        form_2_id = cur.lastrowid

        cur.execute(
            "INSERT INTO forms (title, category, description, created_by, questions_json) VALUES (?, ?, ?, ?, ?)",
            (
                "BMSIT Main Food Court",
                "Facility",
                "Campus dining hygiene, peak-hour service turnaround, and menu satisfaction survey.",
                "admin_bmsit",
                json.dumps(form_3_questions),
            ),
        )
        form_3_id = cur.lastrowid

        seed_responses = [
            # Form 1: Operating Systems - BCS303
            (
                form_1_id,
                "1BY25CS059",
                {
                    "q1": 5,
                    "q2": 5,
                    "q3": 4,
                    "q4": 5,
                    "q5": "Dr. Shanthi D L explains trees, graphs, and recursion with crisp step-by-step traces. Sharing solved dry-run problems before IA-2 would help even more.",
                },
            ),
            (
                form_1_id,
                "1BY25CS102",
                {
                    "q1": 4,
                    "q2": 4,
                    "q3": 3,
                    "q4": 4,
                    "q5": "Theory classes are structured and clear, though the Linux pthreads lab felt rushed toward the end of the semester.",
                },
            ),
            (
                form_1_id,
                "1BY25CS115",
                {
                    "q1": 5,
                    "q2": 4,
                    "q3": 4,
                    "q4": 5,
                    "q5": "Very approachable during office hours. Adding one dedicated recap session on virtual memory page replacement would make exam prep smoother.",
                },
            ),
            # Form 2: Data Structures & Applications - BCS304
            (
                form_2_id,
                "1TD25CS268",
                {
                    "q1": 5,
                    "q2": 4,
                    "q3": 4,
                    "q4": 4,
                    "q5": "Graph traversal and BST lab exercises built solid intuition. More timed dry-run practice on recursion and dynamic allocation would strengthen fundamentals.",
                },
            ),
            (
                form_2_id,
                "1BY25CS059",
                {
                    "q1": 5,
                    "q2": 5,
                    "q3": 4,
                    "q4": 5,
                    "q5": "Well-organized syllabus directly aligned with placement preparation. The visual trace handouts for AVL rotations were super useful.",
                },
            ),
            (
                form_2_id,
                "1BY25CS102",
                {
                    "q1": 4,
                    "q2": 4,
                    "q3": 3,
                    "q4": 4,
                    "q5": "Strong problem sets overall, but assignment deadlines clustered right before internals. Spreading submissions weekly would improve code quality.",
                },
            ),
            # Form 3: BMSIT Main Food Court
            (
                form_3_id,
                "1BY25CS059",
                {
                    "q1": 4,
                    "q2": 4,
                    "q3": 2,
                    "q4": 4,
                    "q5": "South Indian breakfast counters are clean and affordable, but the lunch billing queue between 1:00 PM and 1:30 PM takes over 15 minutes.",
                },
            ),
            (
                form_3_id,
                "1BY25CS102",
                {
                    "q1": 4,
                    "q2": 3,
                    "q3": 2,
                    "q4": 4,
                    "q5": "Adding an extra UPI token counter and more shaded seating near the North Block entrance would significantly reduce lunch congestion.",
                },
            ),
            (
                form_3_id,
                "1BY25CS115",
                {
                    "q1": 5,
                    "q2": 4,
                    "q3": 3,
                    "q4": 5,
                    "q5": "Staff maintain clean counters and prices are very student-friendly. Including healthier evening snack options like sprouts or fruit bowls would be appreciated.",
                },
            ),
        ]

        conn.executemany(
            "INSERT OR IGNORE INTO responses (form_id, student_usn, answers_json) VALUES (?, ?, ?)",
            [(fid, usn, json.dumps(ans)) for fid, usn, ans in seed_responses],
        )
        logger.info("Seeded 3 initial forms and %d sample responses.", len(seed_responses))
