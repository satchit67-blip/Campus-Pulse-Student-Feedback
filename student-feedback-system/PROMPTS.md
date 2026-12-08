# Prompt Engineering Log — CampusPulse (Problem Statement #32)

This document records the structured architecture, backend, frontend, and AI integration prompts used during the AI-Assisted Software Development Skill Lab for **CampusPulse — Student Feedback Management System**.

## 1. System Architecture & Repository Specification
> Design a modular full-stack web application titled "CampusPulse — Student Feedback Management System" separated into `backend/` (Python FastAPI + SQLite + `google-genai`) and `frontend/` (React + Vite + Tailwind CSS + `lucide-react` + `recharts` + `axios`). Enforce clean separation of concerns across `Login.jsx`, `StudentDashboard.jsx`, `TeacherDashboard.jsx`, and `FormReport.jsx`.

## 2. Database Schema & Seed Data Design
> Implement `backend/database.py` using Python's built-in `sqlite3` library with `users`, `forms`, and `responses` tables. Enforce a `UNIQUE(form_id, student_usn)` constraint on `responses` to prevent duplicate submissions at the database layer. Automatically seed realistic BMSIT students (`1TD25CS268` Satchit S, `1BY25CS059` Ashish Kumar Tambre), faculty (`dr_shanthi` Dr. Shanthi D L — DSA), and admin (`admin_bmsit` Dr. Narasimha Murthy M S), along with 3 sample forms (`DSA Faculty Evaluation - Dr. Shanthi D L`, `Data Structures & Applications - BCS304`, `BMSIT Main Food Court`) and sample responses so charts and AI summaries work on first launch.

## 3. REST API & Gemini 2.5 Flash Executive Summary
> Implement `backend/main.py` with FastAPI, Pydantic validation, CORS middleware, structured logging, and six endpoints: `/api/login`, `/api/forms`, `/api/forms/{form_id}/submit`, `/api/forms/{form_id}/report`, and `/api/forms/{form_id}/ai-summary`. Use the official `google-genai` SDK targeting `gemini-2.5-flash` to synthesize Key Strengths, Areas for Improvement, and Actionable Recommendation in structured JSON, with a deterministic analytical fallback when `GEMINI_API_KEY` is not configured.

## 4. Role-Based Frontend & Analytics UX
> Build a clean institutional dashboard interface using Plus Jakarta Sans, DM Sans, and JetBrains Mono typography with tabular numerals. Implement interactive 1–5 star ratings with hover previews in `StudentDashboard.jsx`, a dynamic rating/text question builder in `TeacherDashboard.jsx`, and a responsive Recharts `BarChart` plus AI Executive Summary workflow in `FormReport.jsx`.
