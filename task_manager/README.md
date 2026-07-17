## Task Manager
```
Full-stack task manager: FastAPI backend + React (Vite) frontend, secured
with JWT authentication (access + refresh tokens, logout blacklist, and
role-based access control) so every user only sees and manages their own
tasks. Includes search, filtering, pagination, and Docker support.

Features:
Sign up / log in with JWT access + refresh tokens,
Refresh-token rotation + logout token blacklist,
Role-based access control (user / admin) with admin-only endpoints,
Bcrypt-hashed passwords,
Create a task,
View your own tasks,
Update an existing task,
Delete a task,
Search a task,
Filter a task,
User-scoped authorization (403 on other users' tasks),
SQLite database integration,
SQLAlchemy ORM with a users <-> tasks relationship,
Pydantic request validation,
Interactive Swagger API documentation (bearer-token Authorize button)
```

```
task_manager/
├── backend/                  # FastAPI + SQLite API — see backend/README.md
├── task-manager-frontend/    # React UI — see task-manager-frontend/README.md
└── docker-compose.yml
```

## Run everything with Docker (recommended)
```
docker-compose up --build
```
- Backend: http://localhost:8000 (docs at /docs)
- Frontend: http://localhost:5173

Set a real `SECRET_KEY` before running in anything beyond local dev:
```
SECRET_KEY=$(openssl rand -hex 32) docker-compose up --build
```

## Run locally without Docker
See `backend/README.md` and `task-manager-frontend/README.md` for individual
setup steps.

## Quick start
1. Start the backend, open http://localhost:8000/docs
2. `POST /auth/signup` to create an account
3. `POST /auth/login` to get an `access_token` + `refresh_token`
4. Click **Authorize** in Swagger, paste the access token, and try the
   `/tasks` endpoints
5. Try `POST /auth/refresh` with the refresh token to get a new pair, and
   `POST /auth/logout` to revoke both
6. Start the frontend (`npm install && npm run dev` in
   `task-manager-frontend/`) and sign up / log in through the UI at
   http://localhost:5173

## Authentication & Authorization
- `POST /auth/signup`, `POST /auth/login`, `POST /auth/refresh`,
  `POST /auth/logout`, `GET /auth/me`
- JWT (HS256) access tokens (short-lived) + refresh tokens (long-lived,
  rotated on every use), bcrypt password hashing
- Logout and refresh-rotation blacklist the used token's `jti` in a
  `revoked_tokens` table, so a revoked token is rejected immediately
- All `/tasks` routes require `Authorization: Bearer <token>` and are scoped
  to the logged-in user — reading, updating, or deleting another user's task
  returns `403 Forbidden`
- Role-based access control: every user has a `role` (`user` or `admin`).
  `/admin/*` routes require `role == "admin"` and return `403` otherwise.
  Bootstrap the first admin via `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars, or
  promote a user with `PUT /admin/users/{id}/role`
- Swagger's Authorize dialog uses a plain Bearer-token field (`HTTPBearer`),
  not the OAuth2 password form
- Full details: `backend/README.md`

## API testing collection
A Postman collection is included at `postman_collection.json` — import it
into Postman (or Bruno) to exercise signup, login, refresh, logout,
`/auth/me`, full task CRUD, and the admin-only routes. It uses collection
variables (`base_url`, `access_token`, `refresh_token`, ...) with test
scripts on Login/Refresh that save the tokens for you automatically.

## Features
- Full CRUD on tasks, scoped per user
- JWT auth: signup, login, refresh (rotated), logout (blacklist), "who am I"
- Role-based access control: admin-only user/task management
- Search by keyword, filter by status (Pending / Completed)
- Pagination (5 tasks per page)
- Custom Swagger docs at `/docs` (tags, summaries, examples, bearer auth)
- Dockerized backend + frontend, orchestrated with docker-compose

## Author & Licensing
Samuel Jonathan R,
Full Stack Developer,
Stackly
