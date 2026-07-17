# Task Manager — Backend

FastAPI + SQLite REST API for managing tasks, now with JWT-based user
authentication so every task belongs to — and is only visible to — the user
who created it.

## Stack
```
Backend:    Python, FastAPI
Database:   SQLite
ORM:        SQLAlchemy
Validation: Pydantic
Auth:       JWT (PyJWT) + bcrypt password hashing
Server:     Uvicorn
```

## Setup (local)
```
1. Clone Repository
git clone <repository-url>

2. Create Virtual Environment
python -m venv venv

Activate:
venv\Scripts\activate        (Windows)
source venv/bin/activate     (macOS/Linux)

3. Install Dependencies
pip install -r requirements.txt

4. (optional) Configure secrets
# edit SECRET_KEY in .env — see "Environment variables" below

5. Run Application
uvicorn main:app --reload
```
Runs at:
API: http://127.0.0.1:8000
Swagger UI: http://127.0.0.1:8000/docs
ReDoc: http://127.0.0.1:8000/redoc

`tasks.db` is created automatically on first run, with a `users` table and a
`tasks` table linked by `tasks.user_id -> users.id`.

## Environment variables
| Variable                      | Default (dev only)                | Description                                   |
|-------------------------------|------------------------------------|------------------------------------------------|
| `SECRET_KEY`                  | `dev-secret-key-change-this-in-production` | Signs/verifies JWTs. **Always override in production.** |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30`                                | How long an access token stays valid.           |
| `REFRESH_TOKEN_EXPIRE_DAYS`   | `7`                                 | How long a refresh token stays valid.           |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_FULL_NAME` | unset | If both email + password are set, an admin user is created (or an existing matching user promoted) on startup. See "Role-based access control" below. |

The app reads these from the environment (a `.env` file works if you load it
with your process manager / `python-dotenv`, or just `export` them before
running). See `.env.example`.

## Authentication flow
1. `POST /auth/signup` — create an account (full name, email, password). The
   password is hashed with **bcrypt** before it's stored; it's never saved
   or returned in plaintext. Public signup always creates a regular `user`
   — it can never create an `admin`.
2. `POST /auth/login` — send email + password, get back a **token pair**:
   a short-lived `access_token` (default 30 min) and a longer-lived
   `refresh_token` (default 7 days).
3. Send the access token on every task request as
   `Authorization: Bearer <access_token>`.
4. `GET /auth/me` — look up the currently authenticated user (includes
   their `role`).
5. `POST /auth/refresh` — once the access token expires, send the refresh
   token here to get a brand-new pair. Refresh tokens are **rotated**: the
   one you sent is blacklisted immediately, so it can't be replayed.
6. `POST /auth/logout` — blacklists the access token used to call it, and
   (if provided) the refresh token in the body, so neither works again even
   though they haven't technically expired yet.

### Using Swagger's "Authorize" button
This API secures routes with `HTTPBearer` rather than the OAuth2 password
flow, so the **Authorize** dialog in `/docs` only asks for a single **Value**
field — no username/password/client_id form. Log in via `POST /auth/login`
in Swagger, copy the `access_token` from the response, click **Authorize**,
paste the raw token (Swagger adds the `Bearer ` prefix for you), and every
`/tasks` call in the UI will now be authenticated.

## Role-based access control (RBAC)
Every user has a `role` — `"user"` (default) or `"admin"`. Public signup can
never set `role`, so the only ways to get an admin are:
- **Bootstrap on startup**: set `ADMIN_EMAIL` + `ADMIN_PASSWORD` (and
  optionally `ADMIN_FULL_NAME`) in the environment before starting the app.
  On startup, that user is created (or promoted, if it already exists) as
  an admin.
- **Promotion**: an existing admin calls
  `PUT /admin/users/{user_id}/role` with `{"role": "admin"}`.

Admin-only endpoints (`require_admin` dependency, returns `403` for regular
users):
| Method | Endpoint                     | Description                       |
|--------|-------------------------------|------------------------------------|
| GET    | /admin/users                  | List every registered user         |
| PUT    | /admin/users/{user_id}/role   | Change a user's role               |
| GET    | /admin/tasks                  | List every user's tasks (not scoped to one user) |

## Token blacklist / logout
Refresh tokens are stateless JWTs, but each one carries a unique `jti`
(JWT ID). Logging out — or refreshing (which rotates the refresh token) —
inserts that `jti` into the `revoked_tokens` table. `get_current_user` and
`POST /auth/refresh` both check this table before trusting an otherwise
valid, unexpired token, so a blacklisted token is rejected with `401`
immediately, without waiting for it to expire naturally.

## Database
SQLite via SQLAlchemy ORM. Three tables:

**users**
| Field             | Type      |
|-------------------|-----------|
| id                | integer, PK |
| full_name         | string    |
| email             | string, unique |
| hashed_password   | string    |
| role              | string ("user" / "admin") |
| created_at        | datetime  |

**tasks**
| Field       | Type      |
|-------------|-----------|
| id          | integer, PK |
| title       | string    |
| description | string, nullable |
| status      | string ("Pending" / "Completed") |
| user_id     | integer, FK -> users.id |

**revoked_tokens** (the logout/refresh-rotation blacklist)
| Field       | Type      |
|-------------|-----------|
| jti         | string, PK |
| expires_at  | datetime  |

### Example: Sign up
Request body (POST /auth/signup):
```json
{
  "full_name": "Jane Doe",
  "email": "jane@example.com",
  "password": "StrongPassword123"
}
```
Response (201):
```json
{
  "id": 1,
  "full_name": "Jane Doe",
  "email": "jane@example.com",
  "role": "user",
  "created_at": "2026-07-16T10:00:00Z"
}
```

### Example: Log in
Request body (POST /auth/login):
```json
{ "email": "jane@example.com", "password": "StrongPassword123" }
```
Response (200):
```json
{
  "access_token": "eyJhbGciOi...",
  "refresh_token": "eyJhbGciOi...",
  "token_type": "bearer"
}
```

### Example: Refresh
Request body (POST /auth/refresh):
```json
{ "refresh_token": "eyJhbGciOi..." }
```
Response (200): a brand-new `TokenPair`, same shape as login. The refresh
token you sent is now blacklisted.

### Example: Log out
Headers: `Authorization: Bearer <access_token>`
Request body (POST /auth/logout):
```json
{ "refresh_token": "eyJhbGciOi..." }
```
Response: `204 No Content`. Both tokens are now blacklisted.

### Example: Create a task (authenticated)
Headers: `Authorization: Bearer <access_token>`
Request body (POST /tasks):
```json
{
  "title": "Showering",
  "description": "Exfoliate with bodywise",
  "status": "Pending"
}
```
Response (201):
```json
{
  "id": 1,
  "title": "Showering",
  "description": "Exfoliate with bodywise",
  "status": "Pending",
  "user_id": 1
}
```

## Setup (Docker)
```
docker build -t task-manager-backend .
docker run -p 8000:8000 -e SECRET_KEY=your-long-random-secret task-manager-backend
```
Or use `docker-compose up` from the project root to run backend + frontend
together (set `SECRET_KEY` in your shell or a `.env` file next to
`docker-compose.yml` first).

## Endpoints

**Auth**
| Method | Endpoint       | Auth required | Description                          |
|--------|----------------|:---:|---------------------------------------|
| POST   | /auth/signup   | – | Register a new user                     |
| POST   | /auth/login    | – | Log in, get an access + refresh token pair |
| POST   | /auth/refresh  | – (refresh token in body) | Rotate to a new access + refresh token pair |
| POST   | /auth/logout   | ✅ | Blacklist the current access + refresh tokens |
| GET    | /auth/me       | ✅ | Get the logged-in user's profile        |

**Tasks** (all require `Authorization: Bearer <token>`, and only ever
touch the caller's own tasks)
| Method | Endpoint       | Description                                   |
|--------|----------------|------------------------------------------------|
| POST   | /tasks         | Create a task                                   |
| GET    | /tasks         | List your tasks — supports `search`, `status`, `skip`, `limit` |
| GET    | /tasks/{id}    | Get one of your tasks (404 if missing, 403 if it's someone else's) |
| PUT    | /tasks/{id}    | Update one of your tasks                        |
| DELETE | /tasks/{id}    | Delete one of your tasks                        |

**Admin** (require role `admin`)
| Method | Endpoint                    | Description                    |
|--------|------------------------------|---------------------------------|
| GET    | /admin/users                 | List every user                 |
| PUT    | /admin/users/{user_id}/role  | Change a user's role            |
| GET    | /admin/tasks                 | List every user's tasks         |

### Search, filter, pagination
```
GET /tasks?search=report&status=Pending&skip=0&limit=5
```
Response shape:
```json
{ "items": [...], "total": 12, "skip": 0, "limit": 5 }
```

## Security notes
- Passwords are hashed with **bcrypt** (via the `bcrypt` package) — never
  stored or logged in plaintext.
- Access tokens are signed **JWTs** (HS256), expiring after
  `ACCESS_TOKEN_EXPIRE_MINUTES` (default 30). Refresh tokens expire after
  `REFRESH_TOKEN_EXPIRE_DAYS` (default 7) and are rotated on every use.
- Logout and refresh-rotation both write to a DB-backed blacklist
  (`revoked_tokens`), so a compromised or logged-out token is rejected
  immediately rather than trusted until it naturally expires.
- Every task query is filtered by the token's `user_id` — there is no
  endpoint that returns another user's tasks. Attempting to read/update/
  delete someone else's task returns `403 Forbidden`.
- Admin-only routes check `role == "admin"` server-side on every request;
  regular users get `403 Forbidden`.
- CORS is enabled for `http://localhost:5173` (the frontend) in `main.py`.
  Update `allow_origins` there if the frontend runs on a different origin.

## Author & Licensing
Samuel Jonathan R,
Full Stack Developer,
Stackly
