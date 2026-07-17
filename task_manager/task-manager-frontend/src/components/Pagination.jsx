import "./Pagination.css";

function Pagination({ skip, limit, total, onPageChange }) {
  if (total === 0) return null;

  const currentPage = Math.floor(skip / limit) + 1;
  const totalPages = Math.ceil(total / limit);

  function goPrev() {
    onPageChange(Math.max(0, skip - limit));
  }

  function goNext() {
    if (skip + limit < total) onPageChange(skip + limit);
  }

  return (
    <div className="pagination">
      <button
        className="pagination-button"
        onClick={goPrev}
        disabled={skip === 0}
      >
        ← Previous
      </button>
      <span className="pagination-status">
        Page {currentPage} of {totalPages}
      </span>
      <button
        className="pagination-button"
        onClick={goNext}
        disabled={skip + limit >= total}
      >
        Next →
      </button>
    </div>
  );
}

export default Pagination;
