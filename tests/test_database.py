"""Automated SQLite database test suite for CampusPulse (tests/test_database.py).

Verifies database creation, table constraints, parameterized inserts, duplicate
submission prevention, total counts, most active form (COUNT/GROUP BY),
department-wise summary (COUNT/GROUP BY), empty-database behavior, and multi-
department / multi-form aggregation.
"""

from __future__ import annotations

import json
import os
import sqlite3
import tempfile
import unittest
from pathlib import Path


def create_schema(db_path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('student', 'teacher', 'admin')),
            department TEXT NOT NULL DEFAULT 'CSE',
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
            department TEXT NOT NULL DEFAULT 'CSE',
            answers_json TEXT NOT NULL,
            submitted_at TEXT DEFAULT (datetime('now')),
            UNIQUE(form_id, student_usn),
            FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE
        );
        """
    )
    conn.commit()
    return conn


def get_total_submissions(conn: sqlite3.Connection) -> int:
    return int(conn.execute("SELECT COUNT(*) FROM responses").fetchone()[0])


def get_most_popular_form(conn: sqlite3.Connection):
    row = conn.execute(
        """
        SELECT f.title, COUNT(r.id) AS total
        FROM responses r
        JOIN forms f ON r.form_id = f.id
        GROUP BY r.form_id
        ORDER BY total DESC, f.id ASC
        LIMIT 1
        """
    ).fetchone()
    return dict(row) if row else None


def get_department_summary(conn: sqlite3.Connection):
    rows = conn.execute(
        """
        SELECT department, COUNT(*) AS total
        FROM responses
        GROUP BY department
        ORDER BY total DESC, department ASC
        """
    ).fetchall()
    return [dict(r) for r in rows]


def get_all_submissions(conn: sqlite3.Connection):
    rows = conn.execute(
        """
        SELECT r.id, f.title AS form_title, f.category, r.student_usn, r.department, r.submitted_at
        FROM responses r
        JOIN forms f ON r.form_id = f.id
        ORDER BY r.id ASC
        """
    ).fetchall()
    return [dict(r) for r in rows]


class TestCampusPulseDatabase(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "test_feedback.db"
        self.conn = create_schema(self.db_path)

    def tearDown(self) -> None:
        self.conn.close()
        self.tmpdir.cleanup()

    def _insert_sample_form(self, title: str, category: str = "Teacher") -> int:
        questions = [
            {"id": "q1", "text": "Lecture clarity", "type": "rating"},
            {"id": "q2", "text": "Comments", "type": "text"},
        ]
        cur = self.conn.execute(
            "INSERT INTO forms (title, category, description, created_by, questions_json) VALUES (?, ?, ?, ?, ?)",
            (title, category, "Sample evaluation", "dr_shanthi", json.dumps(questions)),
        )
        self.conn.commit()
        return int(cur.lastrowid)

    def _insert_submission(self, form_id: int, usn: str, dept: str, rating: int = 5) -> None:
        self.conn.execute(
            "INSERT INTO responses (form_id, student_usn, department, answers_json) VALUES (?, ?, ?, ?)",
            (form_id, usn, dept, json.dumps({"q1": rating, "q2": "Great session"})),
        )
        self.conn.commit()

    def test_01_database_and_tables_created(self) -> None:
        self.assertTrue(os.path.exists(self.db_path))
        tables = {
            row[0]
            for row in self.conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()
        }
        self.assertTrue({"users", "forms", "responses"}.issubset(tables))

    def test_02_empty_database_behavior(self) -> None:
        self.assertEqual(get_total_submissions(self.conn), 0)
        self.assertIsNone(get_most_popular_form(self.conn))
        self.assertEqual(get_department_summary(self.conn), [])
        self.assertEqual(get_all_submissions(self.conn), [])

    def test_03_valid_user_and_submission_inserted(self) -> None:
        self.conn.execute(
            "INSERT INTO users (username, name, role, department) VALUES (?, ?, ?, ?)",
            ("1TD25CS268", "Satchit S", "student", "CSE"),
        )
        form_id = self._insert_sample_form("Operating Systems - BCS303")
        self._insert_submission(form_id, "1TD25CS268", "CSE", 5)
        self.assertEqual(get_total_submissions(self.conn), 1)

    def test_04_retrieve_all_submissions(self) -> None:
        form_id = self._insert_sample_form("Data Structures - BCS304", "Course")
        self._insert_submission(form_id, "1BY25CS059", "CSE", 4)
        rows = get_all_submissions(self.conn)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["student_usn"], "1BY25CS059")
        self.assertEqual(rows[0]["form_title"], "Data Structures - BCS304")
        self.assertEqual(rows[0]["department"], "CSE")

    def test_05_duplicate_submission_blocked_by_unique_constraint(self) -> None:
        form_id = self._insert_sample_form("Operating Systems - BCS303")
        self._insert_submission(form_id, "1TD25CS268", "CSE", 5)
        with self.assertRaises(sqlite3.IntegrityError):
            self._insert_submission(form_id, "1TD25CS268", "CSE", 3)

    def test_06_total_submissions_count(self) -> None:
        f1 = self._insert_sample_form("Operating Systems - BCS303")
        f2 = self._insert_sample_form("BMSIT Main Food Court", "Facility")
        self._insert_submission(f1, "1BY25CS059", "CSE")
        self._insert_submission(f1, "1BY25CS102", "ISE")
        self._insert_submission(f2, "1BY25CS115", "ECE")
        self.assertEqual(get_total_submissions(self.conn), 3)

    def test_07_most_popular_form_group_by(self) -> None:
        f1 = self._insert_sample_form("Operating Systems - BCS303")
        f2 = self._insert_sample_form("Data Structures - BCS304", "Course")
        self._insert_submission(f1, "1BY25CS059", "CSE")
        self._insert_submission(f1, "1BY25CS102", "ISE")
        self._insert_submission(f1, "1BY25CS115", "ECE")
        self._insert_submission(f2, "1TD25CS268", "CSE")
        popular = get_most_popular_form(self.conn)
        self.assertIsNotNone(popular)
        self.assertEqual(popular["title"], "Operating Systems - BCS303")
        self.assertEqual(popular["total"], 3)

    def test_08_department_wise_summary_group_by(self) -> None:
        f1 = self._insert_sample_form("Operating Systems - BCS303")
        f2 = self._insert_sample_form("BMSIT Main Food Court", "Facility")
        self._insert_submission(f1, "1TD25CS268", "CSE")
        self._insert_submission(f1, "1BY25CS059", "CSE")
        self._insert_submission(f2, "1BY25CS059", "CSE")
        self._insert_submission(f1, "1BY25CS102", "ISE")
        self._insert_submission(f1, "1BY25CS115", "ECE")
        summary = {row["department"]: row["total"] for row in get_department_summary(self.conn)}
        self.assertEqual(summary, {"CSE": 3, "ISE": 1, "ECE": 1})

    def test_09_multiple_submissions_same_form(self) -> None:
        f1 = self._insert_sample_form("Operating Systems - BCS303")
        for idx, dept in enumerate(["CSE", "ISE", "ECE", "AIML"], start=1):
            self._insert_submission(f1, f"1BY25CS00{idx}", dept, 4)
        self.assertEqual(get_total_submissions(self.conn), 4)

    def test_10_foreign_key_rejects_orphan_response(self) -> None:
        with self.assertRaises(sqlite3.IntegrityError):
            self._insert_submission(9999, "1TD25CS268", "CSE", 5)


if __name__ == "__main__":
    unittest.main(verbosity=2)
