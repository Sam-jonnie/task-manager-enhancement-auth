import { useEffect, useState, useCallback } from "react";
import { fetchTasks, createTask, updateTask, deleteTask } from "./api";
import { useAuth } from "./context/AuthContext";
import ProgressRing from "./components/ProgressRing";
import TaskForm from "./components/TaskForm";
import SearchBar from "./components/SearchBar";
import TaskList from "./components/TaskList";
import Pagination from "./components/Pagination";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import AdminDashboard from "./pages/AdminDashboard";
import "./App.css";

const PAGE_SIZE = 5;

function MyTasks() {
  const [tasks, setTasks] = useState([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [filters, setFilters] = useState({ search: "", status: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTasks = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchTasks({
        search: filters.search,
        status: filters.status,
        skip,
        limit: PAGE_SIZE,
      });
      setTasks(data.items);
      setTotal(data.total);
      setError("");
    } catch (err) {
      setError(err.message || "Couldn't reach the server. Is the FastAPI backend running?");
    } finally {
      setLoading(false);
    }
  }, [filters, skip]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  function handleFilterChange(newFilters) {
    setFilters(newFilters);
    setSkip(0);
  }

  async function handleAdd(newTask) {
    try {
      await createTask(newTask);
      loadTasks();
    } catch (err) {
      setError(err.message || "Couldn't add the task. Please try again.");
    }
  }

  async function handleToggleStatus(task) {
    const nextStatus = task.status === "Completed" ? "Pending" : "Completed";
    try {
      await updateTask(task.id, { status: nextStatus });
      loadTasks();
    } catch (err) {
      setError(err.message || "Couldn't update the task. Please try again.");
    }
  }

  async function handleDelete(id) {
    try {
      await deleteTask(id);
      loadTasks();
    } catch (err) {
      setError(err.message || "Couldn't delete the task. Please try again.");
    }
  }

  const completedCount = tasks.filter((t) => t.status === "Completed").length;

  return (
    <>
      <div className="my-tasks-summary">
        <ProgressRing total={total} completed={completedCount} />
      </div>

      <TaskForm onAdd={handleAdd} />
      <SearchBar onChange={handleFilterChange} />

      {error && <p className="app-error">{error}</p>}

      {loading ? (
        <p className="app-loading">Loading tasks…</p>
      ) : (
        <>
          <TaskList
            tasks={tasks}
            onToggleStatus={handleToggleStatus}
            onDelete={handleDelete}
          />
          <Pagination
            skip={skip}
            limit={PAGE_SIZE}
            total={total}
            onPageChange={setSkip}
          />
        </>
      )}
    </>
  );
}

function Dashboard() {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === "admin";
  const [view, setView] = useState("mine"); // "mine" | "admin"

  const firstName = user?.full_name?.split(" ")[0] || "there";

  return (
    <div className="app">
      <div className="app-glow" aria-hidden="true" />

      <div className="app-shell">
        <header className="app-header">
          <div>
            <p className="app-eyebrow">Task Manager</p>
            <h1 className="app-title">{firstName}</h1>
            <p className="app-subtitle">
              {view === "admin"
                ? "Every user's tasks, in one place."
                : "Keep track of your tasks, one task at a time."}
            </p>
          </div>
          <div className="app-header-right">
            {isAdmin && (
              <div className="view-tabs">
                <button
                  type="button"
                  className={`view-tab ${view === "mine" ? "view-tab-active" : ""}`}
                  onClick={() => setView("mine")}
                >
                  My tasks
                </button>
                <button
                  type="button"
                  className={`view-tab ${view === "admin" ? "view-tab-active" : ""}`}
                  onClick={() => setView("admin")}
                >
                  Admin
                </button>
              </div>
            )}
            <button className="logout-button" onClick={logout} type="button">
              Log out
            </button>
          </div>
        </header>

        <main>{view === "admin" && isAdmin ? <AdminDashboard /> : <MyTasks />}</main>
      </div>
    </div>
  );
}

function AuthGate() {
  const [view, setView] = useState("login");

  return (
    <div className="app auth-app">
      <div className="app-glow" aria-hidden="true" />
      {view === "login" ? (
        <Login onSwitchToSignup={() => setView("signup")} />
      ) : (
        <Signup onSwitchToLogin={() => setView("login")} />
      )}
    </div>
  );
}

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="app">
        <p className="app-loading" style={{ padding: "48px 20px" }}>
          Loading…
        </p>
      </div>
    );
  }

  return user ? <Dashboard /> : <AuthGate />;
}

export default App;
