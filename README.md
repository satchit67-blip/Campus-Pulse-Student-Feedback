# CampusPulse AI — Student Feedback Management System

A full-stack Student Feedback Management System built for the **AI-Assisted Software Development Skill Lab** (Problem Statement #32). It enables students to submit structured ratings and qualitative reviews for faculty, courses, and campus facilities, while providing teachers and administrators with real-time visual analytics and Gemini-powered AI executive summaries.

---

## Features

* **Role-Based Access:** Separate portals and navigation flows for **Students**, **Teachers**, and **Administrators**.
* **Dynamic Form Builder:** Faculty and admins can create custom feedback forms categorized under **Teacher**, **Course**, or **Facility**, combining 1–5 star rating scales and open-ended text questions.
* **Duplicate Submission Prevention:** Enforces one submission per student USN per form and tracks completed forms.
* **Interactive Analytics Dashboard:** Aggregates response counts and average question scores with responsive bar charts.
* **AI Executive Summaries:** Uses the **Google Gemini API** (`gemini-2.5-flash`) to synthesize open-ended student comments into concise 3-bullet insights covering key strengths, areas for improvement, and actionable recommendations.

---

## Tech Stack

* **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts
* **Backend:** Node.js, Express, TypeScript
* **Database:** SQLite (persistent local storage with pre-seeded academic data)
* **AI Integration:** Google GenAI SDK (`@google/genai`)

---

## Project Structure

```text
campuspulse-ai/
├── public/
│   └── favicon.svg
├── src/
│   ├── pages/
│   │   ├── Login.tsx
│   │   ├── StudentDashboard.tsx
│   │   ├── TeacherDashboard.tsx
│   │   └── FormReport.tsx
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   └── types.ts
├── server.ts            # Express REST API & Gemini AI summary route
├── server-db.ts         # SQLite schema initialization & seed data
├── index.html
├── package.json
└── README.md
