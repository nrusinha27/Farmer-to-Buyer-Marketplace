import { Link } from "react-router-dom";

// Simple placeholder screen for routes that will be implemented in later stories.
export default function PlaceholderPage({
  screenId,
  title,
  story,
  description,
  actionTo,
  actionLabel,
}) {
  return (
    <section className="card">
      <span className="pill">
        {screenId} · Planned in {story}
      </span>
      <h1>{title}</h1>
      <p className="muted">{description}</p>
      <div className="actions-row">
        {actionTo && actionLabel && (
          <Link to={actionTo} className="btn">
            {actionLabel}
          </Link>
        )}
        <Link to="/" className="btn btn-outline">
          Back to Browse Produce
        </Link>
      </div>
    </section>
  );
}
