import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

// Redirects already logged-in users away from Login and Register pages (US-03).
export default function GuestRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <section className="card">
        <p className="muted">Checking your session...</p>
      </section>
    );
  }

  if (isAuthenticated) {
    const target = user.role === "farmer" ? "/farmer/listings" : "/";
    return <Navigate to={target} replace />;
  }

  return children;
}
