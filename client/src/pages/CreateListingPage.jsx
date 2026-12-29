import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Enum constants matching docs/database-design.md ("g" is intentionally excluded).
const CATEGORIES = [
  "vegetables",
  "fruits",
  "grains",
  "dairy",
  "herbs",
  "other",
];

const UNITS = ["kg", "dozen", "piece", "bundle", "litre"];

// S-12 (Create mode): Form for farmers to create a new produce listing (US-05).
// Image file upload is planned for US-09; only optional imageUrl is supported here.
export default function CreateListingPage({ onListingCreated }) {
  const navigate = useNavigate();
  const { token, user } = useAuth();

  const [form, setForm] = useState({
    name: "",
    category: "vegetables",
    pricePerUnit: "",
    unit: "kg",
    quantityAvailable: "",
    harvestDate: "",
    locality: "",
    description: "",
    imageUrl: "",
    isAvailable: true,
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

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
      errors.name = "Produce name is required";
    } else if (form.name.trim().length < 2) {
      errors.name = "Name must be at least 2 characters";
    }

    if (!CATEGORIES.includes(form.category)) {
      errors.category = "Select a valid category";
    }

    const price = Number(form.pricePerUnit);
    if (form.pricePerUnit === "" || !Number.isFinite(price) || price <= 0) {
      errors.pricePerUnit = "Enter a price greater than ₹0";
    }

    if (!UNITS.includes(form.unit)) {
      errors.unit = "Select a valid unit";
    }

    const qty = Number(form.quantityAvailable);
    if (
      form.quantityAvailable === "" ||
      !Number.isInteger(qty) ||
      qty < 0
    ) {
      errors.quantityAvailable = "Enter a whole number >= 0";
    }

    if (form.locality.trim() !== "" && form.locality.trim().length < 2) {
      errors.locality = "Locality must be at least 2 characters";
    }

    if (form.description.trim().length > 1000) {
      errors.description = "Description must be at most 1000 characters";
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
      category: form.category,
      pricePerUnit: Number(form.pricePerUnit),
      unit: form.unit,
      quantityAvailable: Number(form.quantityAvailable),
      description: form.description.trim(),
      imageUrl: form.imageUrl.trim(),
      isAvailable: form.isAvailable,
    };

    if (form.locality.trim() !== "") {
      payload.locality = form.locality.trim();
    }
    if (form.harvestDate !== "") {
      payload.harvestDate = form.harvestDate;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/produce`, {
        method: "POST",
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
        setFormError(data?.error?.message || "Could not create listing.");
        return;
      }

      if (onListingCreated) {
        onListingCreated(data.listing);
      }
      navigate("/farmer/listings");
    } catch {
      setFormError("Could not reach the backend server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card form-card">
      <span className="pill">S-12 · New Produce Listing</span>
      <h1>Add Produce Listing</h1>
      <p className="muted">
        List fresh produce for direct Cash on Delivery orders (prices in ₹ INR,
        whole-number quantities).
      </p>

      <Alert
        type="error"
        message={formError}
        onClose={() => setFormError("")}
      />

      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        {/* Produce name */}
        <div className="form-group">
          <label className="form-label" htmlFor="name">
            Produce Name *
          </label>
          <input
            id="name"
            name="name"
            type="text"
            className={`input${fieldErrors.name ? " input-error" : ""}`}
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. Fresh Red Tomatoes"
          />
          {fieldErrors.name && (
            <span className="field-error">{fieldErrors.name}</span>
          )}
        </div>

        {/* Category */}
        <div className="form-group">
          <label className="form-label" htmlFor="category">
            Category *
          </label>
          <select
            id="category"
            name="category"
            className={`select${fieldErrors.category ? " input-error" : ""}`}
            value={form.category}
            onChange={handleChange}
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>
          {fieldErrors.category && (
            <span className="field-error">{fieldErrors.category}</span>
          )}
        </div>

        {/* Price per unit & unit */}
        <div className="form-row-two">
          <div className="form-group">
            <label className="form-label" htmlFor="pricePerUnit">
              Price per Unit (₹) *
            </label>
            <input
              id="pricePerUnit"
              name="pricePerUnit"
              type="number"
              min="1"
              step="any"
              className={`input${fieldErrors.pricePerUnit ? " input-error" : ""}`}
              value={form.pricePerUnit}
              onChange={handleChange}
              placeholder="e.g. 40"
            />
            {fieldErrors.pricePerUnit && (
              <span className="field-error">{fieldErrors.pricePerUnit}</span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="unit">
              Unit *
            </label>
            <select
              id="unit"
              name="unit"
              className={`select${fieldErrors.unit ? " input-error" : ""}`}
              value={form.unit}
              onChange={handleChange}
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
            {fieldErrors.unit && (
              <span className="field-error">{fieldErrors.unit}</span>
            )}
          </div>
        </div>

        {/* Quantity available */}
        <div className="form-group">
          <label className="form-label" htmlFor="quantityAvailable">
            Quantity Available (whole numbers only) *
          </label>
          <input
            id="quantityAvailable"
            name="quantityAvailable"
            type="number"
            min="0"
            step="1"
            className={`input${fieldErrors.quantityAvailable ? " input-error" : ""}`}
            value={form.quantityAvailable}
            onChange={handleChange}
            placeholder="e.g. 25"
          />
          {fieldErrors.quantityAvailable && (
            <span className="field-error">{fieldErrors.quantityAvailable}</span>
          )}
        </div>

        {/* Harvest date */}
        <div className="form-group">
          <label className="form-label" htmlFor="harvestDate">
            Harvest Date (optional)
          </label>
          <input
            id="harvestDate"
            name="harvestDate"
            type="date"
            className={`input${fieldErrors.harvestDate ? " input-error" : ""}`}
            value={form.harvestDate}
            onChange={handleChange}
          />
          <span className="field-hint">
            Displayed as DD/MM/YYYY in the catalog.
          </span>
          {fieldErrors.harvestDate && (
            <span className="field-error">{fieldErrors.harvestDate}</span>
          )}
        </div>

        {/* Locality */}
        <div className="form-group">
          <label className="form-label" htmlFor="locality">
            Locality (optional)
          </label>
          <input
            id="locality"
            name="locality"
            type="text"
            className={`input${fieldErrors.locality ? " input-error" : ""}`}
            value={form.locality}
            onChange={handleChange}
            placeholder={
              user?.locality
                ? `Defaults to your profile locality (${user.locality})`
                : "e.g. Pune - Hinjewadi"
            }
          />
          {fieldErrors.locality && (
            <span className="field-error">{fieldErrors.locality}</span>
          )}
        </div>

        {/* Description */}
        <div className="form-group">
          <label className="form-label" htmlFor="description">
            Description (optional)
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            maxLength={1000}
            className={`textarea${fieldErrors.description ? " input-error" : ""}`}
            value={form.description}
            onChange={handleChange}
            placeholder="Describe freshness, growing method, or packaging."
          />
          <span className="field-hint">
            {form.description.length}/1000 characters
          </span>
          {fieldErrors.description && (
            <span className="field-error">{fieldErrors.description}</span>
          )}
        </div>

        {/* Optional image URL (file upload comes in US-09) */}
        <div className="form-group">
          <label className="form-label" htmlFor="imageUrl">
            Image URL (optional)
          </label>
          <input
            id="imageUrl"
            name="imageUrl"
            type="url"
            className={`input${fieldErrors.imageUrl ? " input-error" : ""}`}
            value={form.imageUrl}
            onChange={handleChange}
            placeholder="https://example.com/tomatoes.jpg"
          />
          <span className="field-hint">
            Image file upload from your device will be added in US-09.
          </span>
          {fieldErrors.imageUrl && (
            <span className="field-error">{fieldErrors.imageUrl}</span>
          )}
        </div>

        {/* Availability toggle */}
        <label className="checkbox-row" htmlFor="isAvailable">
          <input
            id="isAvailable"
            name="isAvailable"
            type="checkbox"
            checked={form.isAvailable}
            onChange={handleChange}
          />
          <span>Available for buyers right away</span>
        </label>

        <div className="actions-row">
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? "Creating listing..." : "Create Listing"}
          </button>
          <Link to="/farmer/listings" className="btn btn-outline">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}
