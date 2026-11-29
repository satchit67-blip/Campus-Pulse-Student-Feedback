"""FastAPI backend server for CampusPulse — Student Feedback Management System."""

from __future__ import annotations

import json
import logging
import os
import sqlite3
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Literal, Optional, Union

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel, Field, field_validator

from database import get_connection, init_db

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("campuspulse.api")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="CampusPulse — Student Feedback Management System API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=40)
    name: Optional[str] = Field(default=None, max_length=80)
    role: Literal["student", "teacher", "admin"] = "student"

    @field_validator("username")
    @classmethod
    def clean_username(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Username or USN must be at least 3 characters.")
        return cleaned


class QuestionSchema(BaseModel):
    id: str = Field(..., min_length=1, max_length=32)
    text: str = Field(..., min_length=2, max_length=280)
    type: Literal["rating", "text"]


class CreateFormRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=140)
    category: Literal["Teacher", "Course", "Facility"]
    description: str = Field(default="", max_length=400)
    created_by: str = Field(default="admin_bmsit", min_length=2, max_length=40)
    questions: List[QuestionSchema] = Field(..., min_length=1, max_length=25)


class SubmitFeedbackRequest(BaseModel):
    student_usn: str = Field(..., min_length=3, max_length=40)
    answers: Dict[str, Union[int, str]]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _serialize_form(row: sqlite3.Row) -> Dict[str, Any]:
    questions = json.loads(row["questions_json"])
    keys = row.keys()
    return {
        "id": row["id"],
        "title": row["title"],
        "category": row["category"],
        "description": row["description"] or "",
        "created_by": row["created_by"],
        "questions": questions,
        "created_at": row["created_at"],
        "response_count": row["response_count"] if "response_count" in keys else 0,
        "has_submitted": bool(row["has_submitted"]) if "has_submitted" in keys else False,
    }


def _compute_report(form_id: int) -> Dict[str, Any]:
    with get_connection() as conn:
        form_row = conn.execute(
            "SELECT id, title, category, description, created_by, questions_json, created_at FROM forms WHERE id = ?",
            (form_id,),
        ).fetchone()
        if not form_row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Feedback form #{form_id} was not found.",
            )

        questions = json.loads(form_row["questions_json"])
        response_rows = conn.execute(
            "SELECT id, student_usn, answers_json, submitted_at FROM responses WHERE form_id = ? ORDER BY submitted_at DESC",
            (form_id,),
        ).fetchall()

    parsed_responses = [
        {
            "id": row["id"],
            "submitted_at": row["submitted_at"],
            "answers": json.loads(row["answers_json"]),
        }
        for row in response_rows
    ]

    rating_stats: List[Dict[str, Any]] = []
    rating_index = 1
    for q in questions:
        if q["type"] != "rating":
            continue
        scores: List[int] = []
        distribution = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
        for resp in parsed_responses:
            raw_val = resp["answers"].get(q["id"])
            if isinstance(raw_val, (int, float)) and 1 <= int(raw_val) <= 5:
                score = int(raw_val)
                scores.append(score)
                distribution[score] += 1

        avg = round(sum(scores) / len(scores), 2) if scores else 0.0
        rating_stats.append(
            {
                "question_id": q["id"],
                "short_label": f"Q{rating_index}",
                "question_text": q["text"],
                "average_score": avg,
                "response_count": len(scores),
                "distribution": distribution,
            }
        )
        rating_index += 1

    overall_average = (
        round(sum(s["average_score"] for s in rating_stats) / len(rating_stats), 2)
        if rating_stats and parsed_responses
        else 0.0
    )

    comments: List[Dict[str, Any]] = []
    for q in questions:
        if q["type"] != "text":
            continue
        for resp in parsed_responses:
            text_val = resp["answers"].get(q["id"], "")
            if isinstance(text_val, str) and text_val.strip():
                comments.append(
                    {
                        "id": f"{resp['id']}-{q['id']}",
                        "question_text": q["text"],
                        "comment": text_val.strip(),
                        "submitted_at": resp["submitted_at"],
                    }
                )

    return {
        "form": {
            "id": form_row["id"],
            "title": form_row["title"],
            "category": form_row["category"],
            "description": form_row["description"] or "",
            "created_by": form_row["created_by"],
            "created_at": form_row["created_at"],
        },
        "total_responses": len(parsed_responses),
        "overall_average": overall_average,
        "rating_stats": rating_stats,
        "comments": comments,
    }


def _build_fallback_summary(report: Dict[str, Any]) -> Dict[str, str]:
    """Generate a deterministic, data-backed fallback summary when GEMINI_API_KEY is missing."""
    stats = report["rating_stats"]
    sorted_stats = sorted(stats, key=lambda s: s["average_score"], reverse=True)
    top_q = sorted_stats[0] if sorted_stats else None
    low_q = sorted_stats[-1] if sorted_stats else None

    if top_q:
        strengths = (
            f"Students rated '{top_q['question_text']}' highest at {top_q['average_score']:.2f}/5.0 "
            f"across {report['total_responses']} submissions (overall mean {report['overall_average']:.2f}/5.0)."
        )
    else:
        strengths = f"Collected {report['total_responses']} qualitative student submissions with active engagement."

    if low_q and len(sorted_stats) > 1:
        improvements = (
            f"Lowest quantitative score appeared on '{low_q['question_text']}' "
            f"({low_q['average_score']:.2f}/5.0), signaling the clearest opportunity for targeted refinement."
        )
    else:
        improvements = "Qualitative comments highlight operational pacing and clarity refinements to address next cycle."

    sample_comment = report["comments"][0]["comment"] if report["comments"] else None
    if sample_comment:
        recommendation = (
            f"Prioritize an action plan around the lowest-scoring metric and recurring student remarks "
            f"(e.g., \"{sample_comment[:120]}{'...' if len(sample_comment) > 120 else ''}\") before the next assessment."
        )
    else:
        recommendation = (
            "Hold a brief mid-semester check-in with student representatives to validate improvements on the lowest-rated dimension."
        )

    return {
        "key_strengths": strengths,
        "areas_for_improvement": improvements,
        "actionable_recommendation": recommendation,
    }


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.get("/api/health")
def health_check() -> Dict[str, str]:
    return {"status": "ok", "service": "CampusPulse API"}


@app.post("/api/login")
def login(payload: LoginRequest) -> Dict[str, Any]:
    """Authenticate an existing user or auto-register a new USN/username."""
    try:
        with get_connection() as conn:
            existing = conn.execute(
                "SELECT id, username, name, role, created_at FROM users WHERE LOWER(username) = LOWER(?)",
                (payload.username,),
            ).fetchone()

            if existing:
                logger.info("User signed in: %s (%s)", existing["username"], existing["role"])
                return {
                    "user": {
                        "id": existing["id"],
                        "username": existing["username"],
                        "name": existing["name"],
                        "role": existing["role"],
                    },
                    "auto_registered": False,
                }

            normalized_username = (
                payload.username.upper() if payload.role == "student" else payload.username
            )
            display_name = (payload.name or "").strip() or normalized_username

            cur = conn.execute(
                "INSERT INTO users (username, name, role) VALUES (?, ?, ?)",
                (normalized_username, display_name, payload.role),
            )
            conn.commit()
            created = conn.execute(
                "SELECT id, username, name, role, created_at FROM users WHERE id = ?",
                (cur.lastrowid,),
            ).fetchone()

            logger.info("Auto-registered new %s account: %s", payload.role, normalized_username)
            return {
                "user": {
                    "id": created["id"],
                    "username": created["username"],
                    "name": created["name"],
                    "role": created["role"],
                },
                "auto_registered": True,
            }
    except sqlite3.Error as exc:
        logger.exception("Database error during login")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database error while signing in.",
        ) from exc


@app.get("/api/forms")
def list_forms(student_usn: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    """Return all active feedback forms with response counts and optional student submission status."""
    clean_usn = (student_usn or "").strip()
    try:
        with get_connection() as conn:
            rows = conn.execute(
                """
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
                """,
                (clean_usn, clean_usn),
            ).fetchall()
        return {"forms": [_serialize_form(row) for row in rows]}
    except sqlite3.Error as exc:
        logger.exception("Database error fetching forms")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve feedback forms.",
        ) from exc


@app.post("/api/forms", status_code=status.HTTP_201_CREATED)
def create_form(payload: CreateFormRequest) -> Dict[str, Any]:
    """Publish a new feedback form."""
    questions_data = [q.model_dump() for q in payload.questions]
    try:
        with get_connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO forms (title, category, description, created_by, questions_json)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    payload.title.strip(),
                    payload.category,
                    payload.description.strip(),
                    payload.created_by.strip(),
                    json.dumps(questions_data),
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT id, title, category, description, created_by, questions_json, created_at FROM forms WHERE id = ?",
                (cur.lastrowid,),
            ).fetchone()
        logger.info("Created feedback form #%s: %s", row["id"], row["title"])
        return {
            "message": "Feedback form created successfully.",
            "form": _serialize_form(row),
        }
    except sqlite3.Error as exc:
        logger.exception("Database error creating form")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save new feedback form.",
        ) from exc


@app.post("/api/forms/{form_id}/submit", status_code=status.HTTP_201_CREATED)
def submit_feedback(form_id: int, payload: SubmitFeedbackRequest) -> Dict[str, Any]:
    """Record a student's feedback while blocking duplicate submissions from the same USN."""
    student_usn = payload.student_usn.strip().upper()
    try:
        with get_connection() as conn:
            form_row = conn.execute(
                "SELECT id, title, questions_json FROM forms WHERE id = ?",
                (form_id,),
            ).fetchone()
            if not form_row:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Feedback form #{form_id} not found.",
                )

            duplicate = conn.execute(
                "SELECT id FROM responses WHERE form_id = ? AND LOWER(student_usn) = LOWER(?)",
                (form_id, student_usn),
            ).fetchone()
            if duplicate:
                logger.warning(
                    "Blocked duplicate submission for form #%d by %s", form_id, student_usn
                )
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Duplicate submission blocked: {student_usn} has already submitted feedback for '{form_row['title']}'.",
                )

            questions = json.loads(form_row["questions_json"])
            sanitized_answers: Dict[str, Union[int, str]] = {}
            for q in questions:
                val = payload.answers.get(q["id"])
                if q["type"] == "rating":
                    if not isinstance(val, int) or val < 1 or val > 5:
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail=f"Please select a 1–5 star rating for: '{q['text']}'",
                        )
                    sanitized_answers[q["id"]] = val
                else:
                    sanitized_answers[q["id"]] = str(val).strip()[:1500] if val is not None else ""

            conn.execute(
                "INSERT INTO responses (form_id, student_usn, answers_json) VALUES (?, ?, ?)",
                (form_id, student_usn, json.dumps(sanitized_answers)),
            )
            conn.commit()
            logger.info("Recorded feedback submission for form #%d from %s", form_id, student_usn)
            return {
                "message": "Your feedback has been recorded anonymously.",
                "form_id": form_id,
                "student_usn": student_usn,
            }
    except sqlite3.IntegrityError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already submitted feedback for this form.",
        ) from exc


@app.get("/api/forms/{form_id}/report")
def get_form_report(form_id: int) -> Dict[str, Any]:
    """Return response count, per-question average ratings, and student text comments."""
    return _compute_report(form_id)


@app.post("/api/forms/{form_id}/ai-summary")
def generate_ai_summary(form_id: int) -> Dict[str, Any]:
    """Generate a 3-bullet executive summary using Gemini 2.5 Flash with clean fallback."""
    report = _compute_report(form_id)
    if report["total_responses"] == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one student submission is required before generating a summary.",
        )

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        logger.info("GEMINI_API_KEY missing; returning analytical fallback summary for form #%d", form_id)
        return {
            "source": "analytical-fallback (set GEMINI_API_KEY for Gemini 2.5 Flash)",
            "summary": _build_fallback_summary(report),
        }

    stats_lines = "\n".join(
        f"- {s['question_text']}: {s['average_score']}/5.0 ({s['response_count']} ratings)"
        for s in report["rating_stats"]
    )
    comments_lines = (
        "\n".join(f"{idx + 1}. \"{c['comment']}\"" for idx, c in enumerate(report["comments"]))
        if report["comments"]
        else "No written comments submitted."
    )

    prompt = (
        f"You are an academic quality analyst for an engineering university.\n"
        f"Analyze the student feedback report for '{report['form']['title']}' (Category: {report['form']['category']}).\n"
        f"Total Responses: {report['total_responses']}\n"
        f"Overall Average: {report['overall_average']}/5.0\n\n"
        f"Rating Breakdown:\n{stats_lines}\n\n"
        f"Student Comments:\n{comments_lines}\n\n"
        "Return strictly valid JSON with exactly these three string keys (1-2 concise sentences each):\n"
        '{"key_strengths": "...", "areas_for_improvement": "...", "actionable_recommendation": "..."}'
    )

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
        raw_text = (response.text or "").strip()
        if raw_text.startswith("```"):
            raw_text = raw_text.replace("```json", "").replace("```", "").strip()
        parsed = json.loads(raw_text)
        fallback = _build_fallback_summary(report)
        return {
            "source": "gemini-2.5-flash",
            "summary": {
                "key_strengths": parsed.get("key_strengths") or fallback["key_strengths"],
                "areas_for_improvement": parsed.get("areas_for_improvement") or fallback["areas_for_improvement"],
                "actionable_recommendation": parsed.get("actionable_recommendation") or fallback["actionable_recommendation"],
            },
        }
    except Exception as exc:
        logger.exception("Gemini 2.5 Flash request failed for form #%d; returning fallback", form_id)
        return {
            "source": "analytical-fallback (Gemini request unavailable)",
            "summary": _build_fallback_summary(report),
        }
