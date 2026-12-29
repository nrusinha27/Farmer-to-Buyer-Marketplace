import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;
const PIN_CODE_REGEX = /^\d{6}$/;

// S-04: Registration page for both farmer and buyer roles (US-01, updated in US-02 to log in immediately).
// Session restore on refresh is intentionally left to US-03.
export default function RegisterPage({ onRegistered }) {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm] = useState({
    role: "buyer",
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
    locality: "",
    farmName: "",
    defaultAddress: "",
    defaultPinCode: "",
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    // Clear the specific field error as the user fixes it.
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  function handleRoleChange(role) {
    setForm((prev) => ({ ...prev, role }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.role;
      delete next.farmName;
      delete next.defaultPinCode;
      return next;
    });
  }

  function validateClient() {
    const errors = {};

    if (!form.name.trim()) {
      errors.name = "Name is required";
    } else if (form.name.trim().length < 2) {
      errors.name = "Name must be at least 2 characters";
    }

    if (!form.email.trim()) {
      errors.email = "Email is required";
    } else if (!EMAIL_REGEX.test(form.email.trim().toLowerCase())) {
      errors.email = "Enter a valid email address";
    }

    if (!form.password) {
      errors.password = "Password is required";
    } else if (form.password.length < 8) {
      errors.password = "Password must be at least 8 characters";
    }

    if (form.confirmPassword !== form.password) {
      errors.confirmPassword = "Passwords do not match";
    }

    if (!form.phone.trim()) {
      errors.phone = "Mobile number is required";
    } else if (!INDIAN_PHONE_REGEX.test(form.phone.trim())) {
      errors.phone = "Enter a 10-digit Indian mobile number starting with 6-9";
    }

    if (!form.locality.trim()) {
      errors.locality = "Locality is required";
    } else if (form.locality.trim().length < 2) {
      errors.locality = "Locality must be at least 2 characters";
    }

    if (
      form.role === "buyer" &&
      form.defaultPinCode.trim() !== "" &&
      !PIN_CODE_REGEX.test(form.defaultPinCode.trim())
    ) {
      errors.defaultPinCode = "PIN code must be exactly 6 digits";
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

    const payload = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password,
      role: form.role,
      phone: form.phone.trim(),
      locality: form.locality.trim(),
    };

    if (form.role === "farmer") {
      payload.farmName = form.farmName.trim();
    } else {
      payload.defaultAddress = form.defaultAddress.trim();
      if (form.defaultPinCode.trim() !== "") {
        payload.defaultPinCode = form.defaultPinCode.trim();
      }
    }

    try {
      const res = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
        setFormError(data?.error?.message || "Registration failed");
        return;
      }

      // Store token & user immediately so newly registered users are logged in.
      login(data.token, data.user);
      if (onRegistered) {
        onRegistered(data.user);
      }

      // Redirect farmers to /farmer/listings and buyers to / (matches US-01 AC).
      const target =
        data.user.role === "farmer" ? "/farmer/listings" : "/";
      navigate(target);
    } catch {
      setFormError("Could not reach the backend server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card form-card">
      <span className="pill">S-04 · Create Account</span>
      <h1>Register for FarmDirect</h1>
      <p className="muted">
        Join as a farmer or buyer. Payments are Cash on Delivery (₹ INR) only.
      </p>

      <Alert
        type="error"
        message={formError}
        onClose={() => setFormError("")}
      />

      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        {/* Role selector */}
        <div className="form-group">
          <span className="form-label">I am registering as a</span>
          <div className="role-toggle" role="group" aria-label="Account role">
            <button
              type="button"
              className={`role-option${form.role === "buyer" ? " active" : ""}`}
              aria-pressed={form.role === "buyer"}
              onClick={() => handleRoleChange("buyer")}
            >
              Buyer
            </button>
            <button
              type="button"
              className={`role-option${form.role === "farmer" ? " active" : ""}`}
              aria-pressed={form.role === "farmer"}
              onClick={() => handleRoleChange("farmer")}
            >
              Farmer
            </button>
          </div>
          {fieldErrors.role && (
            <span className="field-error">{fieldErrors.role}</span>
          )}
        </div>

        {/* Name */}
        <div className="form-group">
          <label className="form-label" htmlFor="name">
            Full Name *
          </label>
          <input
            id="name"
            name="name"
            type="text"
            className={`input${fieldErrors.name ? " input-error" : ""}`}
            aria-invalid={Boolean(fieldErrors.name)}
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. Ananya Sharma"
          />
          {fieldErrors.name && (
            <span className="field-error">{fieldErrors.name}</span>
          )}
        </div>

        {/* Email */}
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

        {/* Password */}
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
            placeholder="Minimum 8 characters"
          />
          {fieldErrors.password && (
            <span className="field-error">{fieldErrors.password}</span>
          )}
        </div>

        {/* Confirm password */}
        <div className="form-group">
          <label className="form-label" htmlFor="confirmPassword">
            Confirm Password *
          </label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            className={`input${fieldErrors.confirmPassword ? " input-error" : ""}`}
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            value={form.confirmPassword}
            onChange={handleChange}
            placeholder="Re-enter your password"
          />
          {fieldErrors.confirmPassword && (
            <span className="field-error">{fieldErrors.confirmPassword}</span>
          )}
        </div>

        {/* Mobile number */}
        <div className="form-group">
          <label className="form-label" htmlFor="phone">
            Indian Mobile Number *
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            className={`input${fieldErrors.phone ? " input-error" : ""}`}
            aria-invalid={Boolean(fieldErrors.phone)}
            value={form.phone}
            onChange={handleChange}
            placeholder="10 digits starting with 6-9"
          />
          {fieldErrors.phone && (
            <span className="field-error">{fieldErrors.phone}</span>
          )}
        </div>

        {/* Locality */}
        <div className="form-group">
          <label className="form-label" htmlFor="locality">
            Locality / Area *
          </label>
          <input
            id="locality"
            name="locality"
            type="text"
            className={`input${fieldErrors.locality ? " input-error" : ""}`}
            aria-invalid={Boolean(fieldErrors.locality)}
            value={form.locality}
            onChange={handleChange}
            placeholder="e.g. Pune - Wakad"
          />
          {fieldErrors.locality && (
            <span className="field-error">{fieldErrors.locality}</span>
          )}
        </div>

        {/* Conditional Farmer field */}
        {form.role === "farmer" && (
          <div className="form-group">
            <label className="form-label" htmlFor="farmName">
              Farm Name (optional)
            </label>
            <input
              id="farmName"
              name="farmName"
              type="text"
              className={`input${fieldErrors.farmName ? " input-error" : ""}`}
              value={form.farmName}
              onChange={handleChange}
              placeholder="e.g. Patil Family Farm"
            />
            {fieldErrors.farmName && (
              <span className="field-error">{fieldErrors.farmName}</span>
            )}
          </div>
        )}

        {/* Conditional Buyer fields */}
        {form.role === "buyer" && (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="defaultAddress">
                Default Delivery Address (optional)
              </label>
              <textarea
                id="defaultAddress"
                name="defaultAddress"
                rows={2}
                className={`textarea${fieldErrors.defaultAddress ? " input-error" : ""}`}
                value={form.defaultAddress}
                onChange={handleChange}
                placeholder="Flat, building, street, area"
              />
              {fieldErrors.defaultAddress && (
                <span className="field-error">
                  {fieldErrors.defaultAddress}
                </span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="defaultPinCode">
                Default PIN Code (optional)
              </label>
              <input
                id="defaultPinCode"
                name="defaultPinCode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                className={`input${fieldErrors.defaultPinCode ? " input-error" : ""}`}
                aria-invalid={Boolean(fieldErrors.defaultPinCode)}
                value={form.defaultPinCode}
                onChange={handleChange}
                placeholder="6-digit Indian PIN code (e.g. 411057)"
              />
              <span className="field-hint">
                You will be required to confirm a 6-digit PIN code at checkout.
              </span>
              {fieldErrors.defaultPinCode && (
                <span className="field-error">
                  {fieldErrors.defaultPinCode}
                </span>
              )}
            </div>
          </>
        )}

        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? "Creating account..." : "Create Account"}
        </button>
      </form>

      <p className="form-footer">
        Already have an account? <Link to="/login">Login</Link>
      </p>
    </section>
  );
}
