# TalentFlow

AI-powered HR chatbot for automated first-round candidate screening.

## Screenshots

![Screenshot 1](screenshots/1.webp)
![Screenshot 2](screenshots/2.webp)
![Screenshot 3](screenshots/3.webp)
![Screenshot 4](screenshots/4.webp)
![Screenshot 5](screenshots/5.webp)

## Quick Start

### Backend

```bash
cd backend

# Install dependencies
python3 -m pip install -r requirements.txt --break-system-packages

# Start server (auto-creates DB and seeds default roles)
python3 run.py
# → http://localhost:8000
# → API docs: http://localhost:8000/docs
```

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start dev server
npm run dev
# → http://localhost:5173
```

## Configuration

Copy `backend/.env.example` to `backend/.env` and set:

| Variable | Description |
|----------|-------------|
| `AI_BACKEND` | `mock` (default) or `openai` |
| `OPENAI_API_KEY` | Required if `AI_BACKEND=openai` |
| `SMTP_*` | For email confirmation/reminders |
| `CALENDLY_URL` | Your Calendly event URL |
| `SHORTLIST_TOP_N` | How many candidates to shortlist (default: 10) |

## Architecture

- **Backend**: FastAPI + SQLite + SQLAlchemy
- **Frontend**: React + Vite + TypeScript + Tailwind CSS
- **AI**: MockAIService (swap to OpenAI via `AI_BACKEND=openai`)

## Interview Flow

1. Candidate opens `http://localhost:5173`, selects a role
2. Bot collects: Personal → Education → Experience → Compensation → Career → Role Q&A → Typing Test → Resume Upload
3. HR Dashboard (`/dashboard`): View candidates, click "Calculate Scores"
4. Rankings (`/rankings`): Top 10 shortlisted automatically
5. Scheduling (`/scheduling`): Schedule Calendly interviews for shortlisted candidates

## Scoring (100 pts)

| Dimension | Max |
|-----------|-----|
| Experience | 25 |
| Skills | 25 |
| Stability | 20 |
| Communication | 15 |
| Role Fit | 15 |

## Enabling OpenAI

```bash
# In backend/.env:
AI_BACKEND=openai
OPENAI_API_KEY=your-key-here
```
