import { useCallback, useEffect, useState } from "react";
import { fetchAllTasksAdmin, fetchAllUsersAdmin, updateUserRole } from "../api";
import "./AdminDashboard.css";

const PAGE_SIZE = 10;

function AdminDashboard() {
  const [tab, setTab] = useState("tasks"); // "tasks" | "users"

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);

  const [tasks, setTasks] = useState([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [tasksLoading, setTasksLoading] = useState(true);

  const [error, setError] = useState("");

  const usersById = Object.fromEntries(users.map((u) => [u.id, u]));

  const loadUsers = useCallback(async () => {
    try {
      setUsersLoading(true);
      const data = await fetchAllUsersAdmin();
      setUsers(data);
    } catch (err) {
      setError(err.message || "Couldn't load users.");
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const loadTasks = useCallback(async () => {
    try {
      setTasksLoading(true);
      const data = await fetchAllTasksAdmin({
        search,
        status: statusFilter,
        skip,
        limit: PAGE_SIZE,
      });
      setTasks(data.items);
      setTotal(data.total);
      setError("");
    } catch (err) {
      setError(err.message || "Couldn't load tasks.");
    } finally {
      setTasksLoading(false);
    }
  }, [search, statusFilter, skip]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  async function handleRoleToggle(targetUser) {
    const nextRole = targetUser.role === "admin" ? "user" : "admin";
    const verb = nextRole === "admin" ? "promote" : "demote";
    if (!window.confirm(`${verb === "promote" ? "Promote" : "Demote"} ${targetUser.full_name} to ${nextRole}?`)) {
      return;
    }
    try {
      await updateUserRole(targetUser.id, nextRole);
      loadUsers();
    } catch (err) {
      setError(err.message || "Couldn't update that user's role.");
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.floor(skip / PAGE_SIZE) + 1;

  return (
    <div className="admin-panel">
      <div className="admin-tabs">
        <button
          type="button"
          className={`admin-tab ${tab === "tasks" ? "admin-tab-active" : ""}`}
          onClick={() => setTab("tasks")}
        >
          All tasks
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === "users" ? "admin-tab-active" : ""}`}
          onClick={() => setTab("users")}
        >
          Users
        </button>
      </div>

      {error && <p className="app-error">{error}</p>}

      {tab === "tasks" ? (
        <>
          <div className="admin-filters">
            <input
              className="task-form-input"
              placeholder="Search title or description"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSkip(0);
              }}
            />
            <select
              className="task-form-input admin-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setSkip(0);
              }}
            >
              <option value="">All statuses</option>
              <option value="Pending">Pending</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          {tasksLoading ? (
            <p className="app-loading">Loading tasks…</p>
          ) : (
            <>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Description</th>
                      <th>Status</th>
                      <th>Owner</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((t) => {
                      const owner = usersById[t.user_id];
                      return (
                        <tr key={t.id}>
                          <td>{t.title}</td>
                          <td>{t.description || "—"}</td>
                          <td>
                            <span
                              className={`admin-badge admin-badge-${
                                t.status === "Completed" ? "completed" : "pending"
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>
                          <td>{owner ? `${owner.full_name} (${owner.email})` : `User #${t.user_id}`}</td>
                        </tr>
                      );
                    })}
                    {tasks.length === 0 && (
                      <tr>
                        <td colSpan={4} className="admin-empty">
                          No tasks found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="admin-pagination">
                <button
                  type="button"
                  disabled={skip === 0}
                  onClick={() => setSkip(Math.max(0, skip - PAGE_SIZE))}
                >
                  Previous
                </button>
                <span>
                  Page {currentPage} of {totalPages} · {total} total
                </span>
                <button
                  type="button"
                  disabled={skip + PAGE_SIZE >= total}
                  onClick={() => setSkip(skip + PAGE_SIZE)}
                >
                  Next
                </button>
              </div>
            </>
          )}
        </>
      ) : usersLoading ? (
        <p className="app-loading">Loading users…</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.full_name}</td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`admin-badge admin-badge-role-${u.role}`}>{u.role}</span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="admin-role-button"
                      onClick={() => handleRoleToggle(u)}
                    >
                      Make {u.role === "admin" ? "user" : "admin"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;
