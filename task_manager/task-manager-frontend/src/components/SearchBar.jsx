import { useState, useEffect } from "react";
import "./SearchBar.css";

function SearchBar({ onChange }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      onChange({ search, status });
    }, 350);
    return () => clearTimeout(timer);
  }, [search, status]);

  return (
    <div className="search-bar">
      <input
        className="search-bar-input"
        type="text"
        placeholder="Search tasks…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select
        className="search-bar-select"
        value={status}
        onChange={(e) => setStatus(e.target.value)}
      >
        <option value="">All statuses</option>
        <option value="Pending">Pending</option>
        <option value="Completed">Completed</option>
      </select>
    </div>
  );
}

export default SearchBar;
