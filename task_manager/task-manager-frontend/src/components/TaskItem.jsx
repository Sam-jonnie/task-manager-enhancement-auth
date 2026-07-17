import "./TaskItem.css";

function TaskItem({ task, onToggleStatus, onDelete, ownerLabel, readOnly = false }) {
  const isDone = task.status === "Completed";

  return (
    <li className={`task-item ${isDone ? "task-item-done" : ""}`}>
      <button
        className="task-checkbox"
        onClick={() => onToggleStatus(task)}
        aria-label={isDone ? "Mark as pending" : "Mark as completed"}
        disabled={readOnly}
      >
        {isDone && <span className="task-checkbox-mark">✓</span>}
      </button>

      <div className="task-content">
        <p className="task-title">{task.title}</p>
        {task.description && (
          <p className="task-description">{task.description}</p>
        )}
        {ownerLabel && <p className="task-owner">{ownerLabel}</p>}
      </div>

      <span className={`task-chip ${isDone ? "task-chip-done" : "task-chip-pending"}`}>
        {task.status}
      </span>

      {!readOnly && (
        <button
          className="task-delete"
          onClick={() => onDelete(task.id)}
          aria-label="Delete task"
        >
          ✕
        </button>
      )}
    </li>
  );
}

export default TaskItem;
