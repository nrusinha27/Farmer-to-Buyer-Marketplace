import { Link } from "react-router-dom";

// S-15: Shown when a logged-in user tries to access a page restricted to another role (wired in US-03).
export default function UnauthorizedPage({ homePath = "/" }) {
  return (
    <section className="card">
      <span className="pill">S-15 · Unauthorized</span>
      <h1>Access denied</h1>
      <p className="muted">
        Your current account role does not have permission to view this page.
      </p>
      <div className="actions-row">
        <Link to={homePath} className="btn">
          Return Home
        </Link>
      </div>
    </section>
  );
}
