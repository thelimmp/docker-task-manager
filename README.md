# TaskFlow — Docker Full-Stack Task Manager

A modern, containerized **3-tier Task Manager** built with **React 18 + Vite**, **Nginx reverse proxy**, **Node.js + Express**, and **MongoDB 7**, orchestrated with **Docker Compose**.

Originally created for the *Parallel & Distributed Computing* course (7th Semester, Systems Engineering — UNA Puno) and upgraded with Nginx reverse proxying, input validation, repository abstraction (MongoDB + in-memory demo mode), priority/category filters, live KPI stats, dark/light mode, automated Node tests, and GitHub Actions CI.

---

## Architecture

```mermaid
flowchart LR
    B["Browser (localhost:3000)"] --> F["frontend (Nginx + React 18 SPA)"]
    F -->|"/api/* reverse proxy"| A["backend (Express REST API :5000)"]
    A -->|"Mongoose"| M["mongodb (MongoDB 7 + volume)"]
```

1. **Browser** opens `http://localhost:3000` (only the frontend talks to `/api/...` — no CORS issues or hardcoded container hostnames).
2. **`frontend` container (Nginx + Vite build)** serves the compiled React SPA and proxies `/api/*` internally over `taskflow-network` to `http://backend:5000/api/*`.
3. **`backend` container (Express)** validates payloads, enforces security headers (`helmet`), exposes healthchecks (`/api/health`), and persists tasks via Mongoose.
4. **`mongodb` container (Mongo 7)** stores data persistently in the `mongodb_data` Docker volume.

---

## Quick Start

### Option 1 — Full Stack with Docker Compose (recommended)

```bash
cp .env.example .env   # optional — adjust credentials/ports if needed
docker compose up --build
```

Open:
- **App:** `http://localhost:3000`
- **API Health:** `http://localhost:5000/api/health`

Stop containers:
```bash
docker compose down          # keeps MongoDB data
docker compose down -v       # removes MongoDB volume too
```

### Option 2 — Local Preview Without Docker (in-memory mode)

```bash
# Terminal 1: Backend (starts pre-seeded with 3 demo tasks)
cd backend
npm install
npm start

# Terminal 2: Frontend (Vite dev server with /api proxy to localhost:5000)
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

---

## REST API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health status, active storage mode, DB connection, uptime |
| `GET` | `/api/tasks` | List tasks (`?status=all\|pending\|completed&priority=all\|low\|medium\|high&category=...&q=...`) |
| `GET` | `/api/tasks/stats` | Aggregated counts (`total`, `completed`, `pending`, `completionRate`, `byPriority`) |
| `POST` | `/api/tasks` | Create a task (`title`, `description`, `priority`, `category`, `dueDate`) |
| `PUT` | `/api/tasks/:id` | Update a task (validates payload & ObjectId) |
| `PATCH` | `/api/tasks/:id/toggle` | Toggle `completed` status |
| `DELETE` | `/api/tasks/:id` | Delete a task |

---

## Tests & CI

```bash
cd backend
npm test
```

Uses Node.js built-in `node:test` + `node:assert/strict` (zero extra test dependencies). GitHub Actions (`.github/workflows/ci.yml`) runs backend API tests, builds the Vite frontend, and validates `docker compose config --quiet`.

---

## Key Improvements Over Original `JS_DOCKER`

- **Fixed container DNS bug:** replaced browser-side `REACT_APP_API_URL=http://backend:5000/api` (unreachable from host browsers) with an Nginx reverse proxy (`/api/` → `http://backend:5000/api/`).
- **Removed hardcoded credentials & unused volumes** from `docker-compose.yml` in favor of `.env.example` variables with defaults.
- **Migrated from deprecated `react-scripts 5` to Vite 6** with Nginx multi-stage production image and non-root `USER node` backend container.
- **Added repository abstraction (`MongoTaskRepository` + `MemoryTaskRepository`)** for fast CI testing and zero-Docker local preview.
- **Added input validation, `helmet`, ObjectId checking, `timestamps`, task priorities/categories/due dates, search & filters, KPI dashboard, edit modal, toast feedback, and Dark/Light mode.**

---

## License

MIT License — see [LICENSE](LICENSE).
