import { useEffect, useState } from "react";
import Alert from "../components/Alert.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;
const PIN_CODE_REGEX = /^\d{6}$/;

function userToForm(user) {
  return {
    name: user?.name || "",
    phone: user?.phone || "",
    locality: user?.locality || "",
    farmName: user?.farmName || "",
    bio: user?.bio || "",
    defaultAddress: user?.defaultAddress || "",
    defaultPinCode: user?.defaultPinCode || "",
  };
}

// S-06: Authenticated user profile view & edit page (US-04).
export default function ProfilePage() {
  const { token, user, updateUser } = useAuth();

  const [form, setForm] = useState(() => userToForm(user));
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);

  // Fetch fresh profile data from GET /api/users/me on mount.
  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      setLoadingProfile(true);
      try {
        const res = await fetch(`${API_BASE_URL}/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (!cancelled) {
            setFeedback({
              type: "error",
              message: "Could not refresh profile from the server.",
            });
          }
          return;
        }
        const data = await res.json();
        if (!cancelled) {
          updateUser(data.user);
          setForm(userToForm(data.user));
        }
      } catch {
        if (!cancelled) {
          setFeedback({
            type: "error",
            message: "Could not reach the server to load your profile.",
          });
        }
      } finally {
        if (!cancelled) {
          setLoadingProfile(false);
        }
      }
    }

    loadProfile();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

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

    if (!form.name.trim()) {
      errors.name = "Name is required";
    } else if (form.name.trim().length < 2) {
      errors.name = "Name must be at least 2 characters";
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
      user?.role === "buyer" &&
      form.defaultPinCode.trim() !== "" &&
      !PIN_CODE_REGEX.test(form.defaultPinCode.trim())
    ) {
      errors.defaultPinCode = "PIN code must be exactly 6 digits";
    }

    if (user?.role === "farmer" && form.bio.trim().length > 500) {
      errors.bio = "Bio must be at most 500 characters";
    }

    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback(null);

    const errors = validateClient();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSaving(true);

    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      locality: form.locality.trim(),
    };

    if (user.role === "farmer") {
      payload.farmName = form.farmName.trim();
      payload.bio = form.bio.trim();
    } else {
      payload.defaultAddress = form.defaultAddress.trim();
      payload.defaultPinCode = form.defaultPinCode.trim();
    }

    try {
      const res = await fetch(`${API_BASE_URL}/users/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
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
        setFeedback({
          type: "error",
          message: data?.error?.message || "Could not update profile.",
        });
        return;
      }

      // Immediately update AuthContext so changes reflect everywhere without re-login.
      updateUser(data.user);
      setForm(userToForm(data.user));
      setFeedback({
        type: "success",
        message: "Profile updated successfully.",
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card form-card">
      <span className="pill">S-06 · My Profile</span>
      <h1>My Profile</h1>
      <p className="muted">
        Update your contact details and {user?.role}-specific information.
      </p>

      {/* Read-only account info */}
      <div className="profile-meta">
        <div>
          <span className="field-hint">Email (cannot be changed)</span>
          <div className="profile-meta-value">{user?.email}</div>
        </div>
        <div>
          <span className="field-hint">Role</span>
          <div>
            <span className="role-pill">{user?.role}</span>
          </div>
        </div>
      </div>

      {feedback && (
        <Alert
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {loadingProfile && <p className="muted">Loading latest profile...</p>}

      <form className="form-grid" onSubmit={handleSubmit} noValidate>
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
          />
          {fieldErrors.name && (
            <span className="field-error">{fieldErrors.name}</span>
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
          />
          {fieldErrors.locality && (
            <span className="field-error">{fieldErrors.locality}</span>
          )}
        </div>

        {/* Farmer-specific fields */}
        {user?.role === "farmer" && (
          <>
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
              />
              {fieldErrors.farmName && (
                <span className="field-error">{fieldErrors.farmName}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="bio">
                About Your Farm (optional)
              </label>
              <textarea
                id="bio"
                name="bio"
                rows={3}
                maxLength={500}
                className={`textarea${fieldErrors.bio ? " input-error" : ""}`}
                aria-invalid={Boolean(fieldErrors.bio)}
                value={form.bio}
                onChange={handleChange}
                placeholder="Tell buyers about your farm and fresh produce."
              />
              <span className="field-hint">{form.bio.length}/500 characters</span>
              {fieldErrors.bio && (
                <span className="field-error">{fieldErrors.bio}</span>
              )}
            </div>
          </>
        )}

        {/* Buyer-specific fields */}
        {user?.role === "buyer" && (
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
              {fieldErrors.defaultPinCode && (
                <span className="field-error">
                  {fieldErrors.defaultPinCode}
                </span>
              )}
            </div>
          </>
        )}

        <button type="submit" className="btn" disabled={saving}>
          {saving ? "Saving changes..." : "Save Profile"}
        </button>
      </form>
    </section>
  );
}
