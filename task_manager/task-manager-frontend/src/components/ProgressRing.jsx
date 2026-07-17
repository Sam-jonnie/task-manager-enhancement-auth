import "./ProgressRing.css";

function ProgressRing({ total, completed }) {
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const angle = (percent / 100) * 360;

  return (
    <div className="ring-wrap">
      <div
        className="ring"
        style={{
          background: `conic-gradient(var(--ring-fill) ${angle}deg, var(--ring-track) ${angle}deg)`,
        }}
      >
        <div className="ring-inner">
          <span className="ring-percent">{percent}%</span>
          <span className="ring-label">done</span>
        </div>
      </div>
      <p className="ring-caption">
        {completed} of {total} task{total === 1 ? "" : "s"} completed
      </p>
    </div>
  );
}

export default ProgressRing;
