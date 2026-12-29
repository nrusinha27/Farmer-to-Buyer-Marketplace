import { Link } from "react-router-dom";

// S-15: Fallback screen for unknown routes.
export default function NotFoundPage({ homePath = "/" }) {
  return (
    <section className="card">
      <span className="pill">S-15 · 404 Not Found</span>
      <h1>Page not found</h1>
      <p className="muted">
        The page you are looking for does not exist or may have moved.
      </p>
      <div className="actions-row">
        <Link to={homePath} className="btn">
          Return Home
        </Link>
      </div>
    </section>
  );
}
