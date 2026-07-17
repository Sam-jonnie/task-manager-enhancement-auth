import { useState } from "react";
import "./TaskForm.css";

function TaskForm({ onAdd }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (title.trim() === "") return;
    onAdd({ title, description, status: "Pending" });
    setTitle("");
    setDescription("");
  }

  return (
    <form className="task-form" onSubmit={handleSubmit}>
      <input
        className="task-form-input"
        type="text"
        placeholder="What needs doing?"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <input
        className="task-form-input task-form-input-desc"
        type="text"
        placeholder="Add a short note (optional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <button className="task-form-button" type="submit">
        Add task
      </button>
    </form>
  );
}

export default TaskForm;
