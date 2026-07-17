const BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const ACCESS_KEY = "access_token";
const REFRESH_KEY = "refresh_token";

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY);
}

export function storeTokens({ access_token, refresh_token }) {
  if (access_token) localStorage.setItem(ACCESS_KEY, access_token);
  if (refresh_token) localStorage.setItem(REFRESH_KEY, refresh_token);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

function authHeaders() {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function readErrorDetail(res) {
  let detail = "Something went wrong. Please try again.";
  try {
    const data = await res.json();
    if (data.detail) {
      detail = Array.isArray(data.detail)
        ? data.detail.map((d) => d.msg).join(", ")
        : data.detail;
    }
  } catch (_) {
  }
  return detail;
}

async function tryRefreshAccessToken() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    storeTokens(data);
    return true;
  } catch (_) {
    return false;
  }
}

async function authFetch(path, options = {}) {
  const doFetch = () =>
    fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: { ...(options.headers || {}), ...authHeaders() },
    });

  let res = await doFetch();

  if (res.status === 401) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      res = await doFetch();
    }
  }

  if (res.status === 401) {
    clearTokens();
    window.dispatchEvent(new Event("auth-expired"));
  }

  if (!res.ok) {
    throw new Error(await readErrorDetail(res));
  }
  return res;
}

// Auth
export async function signup({ fullName, email, password }) {
  const res = await fetch(`${BASE_URL}/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ full_name: fullName, email, password }),
  });
  if (!res.ok) throw new Error(await readErrorDetail(res));
  return res.json();
}

export async function login({ email, password }) {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(await readErrorDetail(res));
  return res.json(); // { access_token, refresh_token, token_type }
}

export async function logoutRequest() {
  const refreshToken = getRefreshToken();
  try {
    await fetch(`${BASE_URL}/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ refresh_token: refreshToken || "" }),
    });
  } catch (_) {
  }
}

export async function getCurrentUser() {
  const res = await authFetch("/auth/me");
  return res.json();
}

// Tasks (all require a logged-in user)
export async function fetchTasks(params = {}) {
  const query = new URLSearchParams();

  if (params.search) query.set("search", params.search);
  if (params.status) query.set("status", params.status);
  query.set("skip", params.skip ?? 0);
  query.set("limit", params.limit ?? 5);

  const res = await authFetch(`/tasks?${query.toString()}`);
  return res.json();
}

export async function createTask(task) {
  const res = await authFetch("/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task),
  });
  return res.json();
}

export async function updateTask(id, updates) {
  const res = await authFetch(`/tasks/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  return res.json();
}

export async function deleteTask(id) {
  await authFetch(`/tasks/${id}`, { method: "DELETE" });
}

export async function fetchAllTasksAdmin(params = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.status) query.set("status", params.status);
  query.set("skip", params.skip ?? 0);
  query.set("limit", params.limit ?? 10);

  const res = await authFetch(`/admin/tasks?${query.toString()}`);
  return res.json();
}

export async function fetchAllUsersAdmin() {
  const res = await authFetch("/admin/users");
  return res.json();
}

export async function updateUserRole(userId, role) {
  const res = await authFetch(`/admin/users/${userId}/role`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role }),
  });
  return res.json();
}
