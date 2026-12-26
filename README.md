# SkillPilot — Career Command Center

**Plan your learning. Track your progress. Get career-ready.**

SkillPilot is a full-stack student career planning platform that brings personalized technical roadmaps, daily study planning with streaks, job-description skill-gap analysis, interview practice, job application tracking, and career analytics together in one place—powered by **React 19, React Router, Tailwind CSS v4, Node.js, Express, and MySQL**.

## Preview

<p align="center">
  <img src="screenshots/dashboard.png" alt="SkillPilot dashboard" width="100%" />
</p>

<details>
  <summary>Explore more screens</summary>
  <br />
  <p align="center">
    <img src="screenshots/career-goal-setup.png" alt="Career goal setup" width="100%" />
    <br /><em>Set a target career track and placement goal</em>
  </p>
  <p align="center">
    <img src="screenshots/career-roadmap.png" alt="Career roadmap with learning stages and skills" width="100%" />
    <br /><em>Follow milestones and track skills</em>
  </p>
  <p align="center">
    <img src="screenshots/application-tracker.png" alt="Job application tracker" width="100%" />
    <br /><em>Manage applications and interview stages</em>
  </p>
</details>

## Key Features

- **Multi-page SPA routing** — Clean URL navigation powered by React Router (`/`, `/roadmap`, `/planner`, `/job-analyzer`, `/applications`, `/interview-practice`, `/analytics`).
- **Authentication & MySQL sync** — Sign up, log in, or use the 1-Click Demo Student session with `bcryptjs` password hashing and JWT authentication so your data syncs across reloads.
- **Personalized career roadmap** — Choose a target track (Frontend, Backend, Full-Stack, DSA), set a goal date, and manage staged milestones with skill-level progress.
- **Daily planner and streaks** — Prioritize daily tasks, track study minutes, and maintain consecutive study streaks stored in MySQL.
- **Job description analyzer** — Compare job requirements with your skills, save analysis history to MySQL, and add missing skills to your roadmap or daily plan in one click.
- **Application tracker** — Organize job and internship applications in Table or Kanban views across pipeline stages.
- **Interview practice** — Practice curated JavaScript, React, Node.js, DBMS, OOP, and DSA questions with a 2-minute timer, model answers, and confidence ratings.
- **Progress analytics** — Monitor roadmap readiness, interview mastery, learning streaks, and application pipeline stats.
- **Productivity tools** — Dark/light themes, `Ctrl + K` / `⌘ + K` command search, live activity notifications, and JSON backup export/import.

## Tech Stack

| Area | Technology |
|---|---|
| Frontend UI | React 19.3.1, React Router DOM |
| Build Tool | Vite 8.3.4 (with `/api` dev proxy) |
| Styling & Icons | Tailwind CSS v4.3.5, Lucide React 1.61.0 |
| Typography | Plus Jakarta Sans, JetBrains Mono |
| Linting | Oxlint 1.88.0 |
| Backend API | Node.js, Express 5, CORS, dotenv |
| Authentication | `bcryptjs` password hashing + `jsonwebtoken` (JWT) |
| Database | MySQL 8.0 (`mysql2` connection pool) |
| Offline Fallback | Browser `localStorage` + custom event bus + JSON backup |

## Architecture & API Endpoints

- **Auth & Profile:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`
- **Career Roadmap:** `GET /api/roadmap`, `POST /api/roadmap/load-track`, `POST/PATCH/DELETE /api/roadmap/stages`, `POST/PATCH/DELETE /api/roadmap/skills`
- **Daily Tasks & Streak:** `GET/POST/PATCH/DELETE /api/tasks`
- **Applications:** `GET/POST/PATCH/DELETE /api/applications`
- **Interview Practice:** `GET/PUT/DELETE /api/interviews/progress`
- **Job Analyses & Analytics:** `GET/POST /api/job-analyses`, `GET /api/analytics`, `GET /api/health`

## Run Locally

### 1. Database & Backend Setup (`server/`)

Ensure **MySQL 8.0** is running, configure your credentials in `server/.env` (copy from `server/.env.example`), then initialize the schema and start the Express API:

```bash
cd server
npm install
npm run db:init
npm run dev
```

The API server runs on `http://localhost:5000` (health check: `http://localhost:5000/api/health`).

### 2. Frontend Setup (Repository Root)

In a second terminal from the repository root, install dependencies and start Vite:

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies all `/api/*` requests to `http://localhost:5000`.

## Data & Privacy

When signed in, SkillPilot stores your profile, roadmaps, daily tasks, streaks, job applications, interview ratings, and job analyses in **MySQL** (`skillpilot_db`). Guest sessions fall back to browser `localStorage`, and built-in **JSON export/import** controls let you back up or restore local data at any time.

---

<p align="center">Built to make technical learning more structured and career preparation more manageable.</p>
