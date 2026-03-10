# ⚡ UM Tech DevFlow

> AI-First Developer Workflow — Generate, refactor & validate code snippets using Claude & GPT-4

[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql)](https://postgresql.org)
[![Anthropic](https://img.shields.io/badge/Anthropic-Claude-orange?style=flat-square)](https://anthropic.com)

---

## 🎯 What It Does

DevFlow is a SaaS-style platform where developers can:

- **Store** code snippets with syntax highlighting across any language
- **Generate AI suggestions** — refactor, bug-fix, optimize, add docstrings, or get explanations
- **Accept or reject** AI suggestions (accepted suggestions update the live snippet)
- **Track history** of all AI generations with model and provider info
- **Dual AI support** — Anthropic Claude + OpenAI GPT-4o with automatic fallback

---

## 🏗 Architecture

```
Frontend (React + Tailwind)    Backend (FastAPI)      Data
      Vercel               →     Render (Docker)   →  Supabase (PostgreSQL)
                                      ↓
                               AI Services
                            Anthropic Claude API
                              OpenAI GPT-4o API
```

---

## 📁 Project Structure

```
devflow/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, lifespan
│   │   ├── config.py            # Pydantic settings from .env
│   │   ├── database/db.py       # Async SQLAlchemy engine
│   │   ├── models/              # SQLAlchemy ORM models
│   │   │   ├── user.py
│   │   │   ├── code_snippet.py
│   │   │   └── suggestion.py
│   │   ├── schemas/             # Pydantic request/response schemas
│   │   ├── routers/             # FastAPI route handlers
│   │   │   ├── auth_router.py
│   │   │   ├── snippet_router.py
│   │   │   └── suggestion_router.py
│   │   ├── services/
│   │   │   └── ai_service.py    # Claude + GPT-4o integration
│   │   └── utils/security.py   # JWT + bcrypt
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── services/api.js      # Axios + JWT interceptors
    │   ├── context/AuthContext  # Global auth state
    │   └── DevFlowApp.jsx       # Full UI (pages + components)
    ├── package.json
    └── tailwind.config.js
```

---

## 🚀 Quick Start

### 1. Clone & Setup Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your DATABASE_URL, JWT_SECRET, and AI keys

python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
# → http://localhost:8000/docs
```

### 2. Setup Frontend

```bash
cd frontend
npm install
echo "REACT_APP_API_URL=http://localhost:8000" > .env
npm start
# → http://localhost:3000
```

---

## 🗄 Database Setup (Supabase)

1. Create a project at [supabase.com](https://supabase.com)
2. Copy the **Transaction Pooler** connection string (IPv4-compatible)
3. Set `DATABASE_URL=postgresql+asyncpg://...` in your `.env`
4. Tables are created automatically on first run via `create_tables()`

---

## 🤖 AI Integration

### Supported Providers

| Provider | Model | Use Case |
|----------|-------|---------|
| Anthropic | `claude-sonnet-4-20250514` | Default — best code understanding |
| OpenAI | `gpt-4o` | Alternative / fallback |

### Suggestion Types

| Type | Description |
|------|-------------|
| `refactor` | Improve readability, structure, naming |
| `bugfix` | Identify and fix bugs, edge cases |
| `optimize` | Time/space complexity improvements |
| `docstring` | Generate comprehensive documentation |
| `explain` | Plain-English code explanation |

### How It Works

```python
# ai_service.py
result = await generate_suggestion(
    code=snippet.content,
    task_type="refactor",   # or bugfix, optimize, docstring, explain
    provider="anthropic"    # or openai
)
# Returns: { code, explanation, model, provider }
```

---

## 🌐 API Reference

### Authentication
```
POST /auth/register   { name, email, password }
POST /auth/login      { email, password }
GET  /auth/me         → current user (JWT required)
```

### Code Snippets
```
GET    /snippets               → list all user snippets
POST   /snippets               → create snippet
GET    /snippets/{id}          → get snippet
PUT    /snippets/{id}          → update snippet
DELETE /snippets/{id}          → delete snippet
```

### AI Suggestions
```
POST   /snippets/{id}/suggestions          → generate AI suggestion
GET    /snippets/{id}/suggestions          → list suggestions
PATCH  /snippets/{id}/suggestions/{sg_id} → accept/reject suggestion
```

Full interactive docs: `http://localhost:8000/docs`

---

## ☁️ Deployment

### Backend → Render

1. Push `backend/` to GitHub
2. New Web Service → Connect repo
3. Runtime: `Docker`
4. Set environment variables from `.env.example`
5. Deploy

### Frontend → Vercel

1. Push `frontend/` to GitHub
2. Import project in Vercel
3. Set `REACT_APP_API_URL=https://your-backend.onrender.com`
4. Deploy

### Database → Supabase

- Free tier includes 500MB PostgreSQL
- Use **Transaction Pooler** URL for serverless compatibility

---

## 🔒 Security

- Passwords hashed with **bcrypt** (passlib)
- Auth via **JWT** (python-jose), 24h expiry
- Per-user data isolation on all endpoints
- CORS restricted to configured origins
- Cascade deletes on user/snippet removal

---

## 📈 Future Improvements

- [ ] WebSocket streaming for real-time AI responses
- [ ] Snippet sharing & public gallery
- [ ] GitHub Gist import/export
- [ ] VS Code extension
- [ ] Team workspaces
- [ ] AI conversation threads per snippet

---

## 🧑‍💻 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Tailwind CSS, React Router |
| Backend | FastAPI, Python 3.12, Uvicorn |
| Database | PostgreSQL 16, SQLAlchemy 2 (async) |
| Auth | JWT (python-jose), bcrypt (passlib) |
| AI | Anthropic Claude, OpenAI GPT-4o |
| Hosting | Vercel, Render, Supabase |

---

*Built with ❤️ for the UM Tech DevFlow project*
