import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Ensures ?next= only redirects to safe internal relative paths.
function getSafeNextPath(rawNext, role) {
  if (rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")) {
    return rawNext;
  }
  return role === "farmer" ? "/farmer/listings" : "/";
}

// S-05: Login page for farmers and buyers (US-02).
export default function LoginPage({ onLoggedIn }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();

  const [form, setForm] = useState({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  function validateClient() {
    const errors = {};

    if (!form.email.trim()) {
      errors.email = "Email is required";
    } else if (!EMAIL_REGEX.test(form.email.trim().toLowerCase())) {
      errors.email = "Enter a valid email address";
    }

    if (!form.password) {
      errors.password = "Password is required";
    }

    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    const errors = validateClient();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email.trim().toLowerCase(),
          password: form.password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        const apiDetails = data?.error?.details || [];
        if (apiDetails.length > 0) {
          const mapped = {};
          for (const item of apiDetails) {
            if (item.field) mapped[item.field] = item.message;
          }
          setFieldErrors(mapped);
        }
        setFormError(data?.error?.message || "Invalid email or password");
        return;
      }

      login(data.token, data.user);
      if (onLoggedIn) {
        onLoggedIn(data.user);
      }

      // Redirect to safe ?next= path if provided, otherwise farmer -> /farmer/listings, buyer -> /.
      const target = getSafeNextPath(searchParams.get("next"), data.user.role);
      navigate(target, { replace: true });
    } catch {
      setFormError("Could not reach the backend server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card form-card">
      <span className="pill">S-05 · Sign In</span>
      <h1>Login to FarmDirect</h1>
      <p className="muted">
        Sign in with your farmer or buyer account to continue.
      </p>

      <Alert
        type="error"
        message={formError}
        onClose={() => setFormError("")}
      />

      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label className="form-label" htmlFor="email">
            Email *
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className={`input${fieldErrors.email ? " input-error" : ""}`}
            aria-invalid={Boolean(fieldErrors.email)}
            value={form.email}
            onChange={handleChange}
            placeholder="e.g. ananya@example.com"
          />
          {fieldErrors.email && (
            <span className="field-error">{fieldErrors.email}</span>
          )}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="password">
            Password *
          </label>
          <input
            id="password"
            name="password"
            type="password"
            className={`input${fieldErrors.password ? " input-error" : ""}`}
            aria-invalid={Boolean(fieldErrors.password)}
            value={form.password}
            onChange={handleChange}
            placeholder="Enter your password"
          />
          {fieldErrors.password && (
            <span className="field-error">{fieldErrors.password}</span>
          )}
        </div>

        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? "Logging in..." : "Login"}
        </button>
      </form>

      <p className="form-footer">
        Don&apos;t have an account? <Link to="/register">Register</Link>
      </p>
    </section>
  );
}
