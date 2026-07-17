import TaskItem from "./TaskItem";
import "./TaskList.css";

function TaskList({ tasks, onToggleStatus, onDelete, ownerLabels, readOnly = false }) {
  if (tasks.length === 0) {
    return (
      <div className="task-list-empty">
        <p>No tasks found.</p>
        <p className="task-list-empty-sub">Try a different search or add a new task above.</p>
      </div>
    );
  }

  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <TaskItem
          key={task.id}
          task={task}
          onToggleStatus={onToggleStatus}
          onDelete={onDelete}
          ownerLabel={ownerLabels ? ownerLabels[task.user_id] : undefined}
          readOnly={readOnly}
        />
      ))}
    </ul>
  );
}

export default TaskList;
