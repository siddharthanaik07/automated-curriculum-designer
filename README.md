# CurricuForge AI — Automated Curriculum Design System

A full-stack generative AI application that creates structured, industry-aligned course curricula using the Groq API, persists them in SQLite3 (`backend/curriculum.db`), and presents them in a modern React + Tailwind CSS interface.

## Project Structure

- `backend/` — Python, FastAPI, SQLite3, Groq SDK, `python-dotenv`
- `frontend/` — React, Vite, Tailwind CSS

## Setup & Running Locally

### 1. Backend (`backend/`)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create `backend/.env` from `backend/.env.example` and add your Groq API key:

```env
GROQ_API_KEY=gsk_your_actual_key_here
GROQ_MODEL=llama-3.3-70b-versatile
```

Start the FastAPI server:

```bash
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## API Endpoints

- `GET /api/health` — Backend status and `GROQ_API_KEY` configuration check
- `POST /api/generate` — Generate structured curriculum JSON (`overview`, `learning_outcomes`, `units`, `weekly_schedule`, `assignments`, `mini_projects`, `industry_skills`) and save to `curriculum.db`
- `GET /api/curricula` — List saved curricula
- `GET /api/curricula/{id}` — Retrieve a saved curriculum by ID
- `DELETE /api/curricula/{id}` — Delete a saved curriculum
