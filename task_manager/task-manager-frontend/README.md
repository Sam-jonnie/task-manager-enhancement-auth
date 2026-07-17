# Task Manager — Frontend

React UI (Vite) for the FastAPI Task Manager backend. Includes login/signup,
per-user tasks, search, status filtering, and pagination.

## Setup (local)
```
npm install
npm run dev
```

Runs at `http://localhost:5173` and talks to the backend at
`http://127.0.0.1:8000` by default.

If the backend runs elsewhere, copy `.env.example` to `.env` and set
`VITE_API_URL`:
```
cp .env.example .env
```

## Auth flow (what the UI does)
- On first load, if there's no saveod token you land on the **Log in** screen
  (with a link to **Sign up**).
- Signing up calls `POST /auth/signup`, then automatically logs you in via
  `POST /auth/login` and stores the returned `access_token` +
  `refresh_token` pair in `localStorage`.
- Every task request (`/tasks...`) sends `Authorization: Bearer <access_token>`.
- If a request comes back `401` (expired access token), the app
  automatically calls `POST /auth/refresh` once and retries the original
  request. If the refresh also fails (expired/invalid/revoked refresh
  token), it clears both stored tokens and drops you back to the login
  screen.
- The **Log out** button calls `POST /auth/logout` (revoking both tokens
  server-side, via the blacklist) and then clears them client-side.

## Setup (Docker)
```
docker build -t task-manager-frontend .
docker run -p 5173:80 task-manager-frontend
```
Or use `docker-compose up` from the project root to run backend + frontend
together.

## Structure
```
src/
├── components/
│   ├── ProgressRing.jsx / .css   # completion ring
│   ├── TaskForm.jsx / .css       # add-task form
│   ├── SearchBar.jsx / .css      # search + status filter
│   ├── TaskItem.jsx / .css       # single task row
│   ├── TaskList.jsx / .css       # list / empty state
│   └── Pagination.jsx / .css     # previous/next page controls
├── pages/
│   ├── Login.jsx / Auth.css      # log in form
│   └── Signup.jsx                # sign up form
├── context/
│   └── AuthContext.jsx           # token/user state, login/signup/logout
├── api.js          # fetch calls to the backend (auth + tasks)
├── App.jsx / .css   # auth gate + task manager UI
└── main.jsx / index.css
```

## Requires
The backend must be running with CORS enabled for `http://localhost:5173`
(already configured in `backend/main.py`).

## Author & Licensing
Samuel Jonathan R,
Full Stack Developer,
Stackly
