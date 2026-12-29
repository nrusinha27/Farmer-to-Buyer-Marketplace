import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { resolveImageUrl, toDateInputIN } from "../utils/format.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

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

const EMPTY_FORM = {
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
};

function listingToForm(listing) {
  return {
    name: listing.name || "",
    category: listing.category || "vegetables",
    pricePerUnit: String(listing.pricePerUnit ?? ""),
    unit: listing.unit || "kg",
    quantityAvailable: String(listing.quantityAvailable ?? ""),
    harvestDate: toDateInputIN(listing.harvestDate),
    locality: listing.locality || "",
    description: listing.description || "",
    imageUrl: listing.imageUrl || "",
    isAvailable: Boolean(listing.isAvailable),
  };
}

// S-12: Shared form for creating (US-05) and editing (US-07) a produce listing with image upload (US-09).
export default function CreateListingPage({ mode = "create", onListingSaved }) {
  const isEdit = mode === "edit";
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuth();

  const [form, setForm] = useState(EMPTY_FORM);
  const [loadingListing, setLoadingListing] = useState(isEdit);
  const [loadError, setLoadError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [previewFailed, setPreviewFailed] = useState(false);

  // In edit mode, load current values from GET /api/produce/mine (GET /api/produce/:id belongs to US-11).
  useEffect(() => {
    if (!isEdit) {
      setForm(EMPTY_FORM);
      setLoadingListing(false);
      setLoadError("");
      return;
    }

    let cancelled = false;

    async function loadListing() {
      setLoadingListing(true);
      setLoadError("");
      try {
        const res = await fetch(`${API_BASE_URL}/produce/mine`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();

        if (cancelled) return;

        if (!res.ok) {
          setLoadError(data?.error?.message || "Could not load your listings.");
          return;
        }

        const found = (data.data || []).find((item) => item._id === id);
        if (!found) {
          setLoadError(
            "Listing not found. It may have been deleted or belong to another farmer."
          );
          return;
        }

        setForm(listingToForm(found));
      } catch {
        if (!cancelled) {
          setLoadError("Could not reach the backend server. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoadingListing(false);
        }
      }
    }

    loadListing();
    return () => {
      cancelled = true;
    };
  }, [isEdit, id, token]);

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    if (name === "imageUrl") {
      setPreviewFailed(false);
    }

    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError("");
    setUploadMessage("");

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUploadError("Only JPG, PNG, and WebP images are allowed.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError("Image file must be 2 MB or smaller.");
      e.target.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("image", file);

    setUploading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/uploads/image`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setUploadError(
          data?.error?.message || "Could not upload image. Please try again."
        );
        return;
      }

      setForm((prev) => ({ ...prev, imageUrl: data.imageUrl }));
      setPreviewFailed(false);
      setUploadMessage("Image uploaded successfully. Click Save to keep it.");
    } catch {
      setUploadError("Could not reach the backend server to upload image.");
    } finally {
      setUploading(false);
      // Reset input so choosing the same file again re-triggers onChange.
      e.target.value = "";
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
    if (form.quantityAvailable === "" || !Number.isInteger(qty) || qty < 0) {
      errors.quantityAvailable = "Enter a whole number >= 0";
    }

    if (isEdit && !form.locality.trim()) {
      errors.locality = "Locality is required";
    } else if (
      form.locality.trim() !== "" &&
      form.locality.trim().length < 2
    ) {
      errors.locality = "Locality must be at least 2 characters";
    }

    if (form.description.trim().length > 1000) {
      errors.description = "Description must be at most 1000 characters";
    }

    const trimmedImg = form.imageUrl.trim();
    if (
      trimmedImg &&
      !trimmedImg.startsWith("/uploads/") &&
      !trimmedImg.startsWith("http://") &&
      !trimmedImg.startsWith("https://")
    ) {
      errors.imageUrl =
        "Image URL must be an uploaded /uploads/... path or start with http:// or https://";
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
      harvestDate: form.harvestDate === "" ? null : form.harvestDate,
    };

    if (isEdit || form.locality.trim() !== "") {
      payload.locality = form.locality.trim();
    }

    const url = isEdit
      ? `${API_BASE_URL}/produce/${id}`
      : `${API_BASE_URL}/produce`;
    const method = isEdit ? "PATCH" : "POST";

    try {
      const res = await fetch(url, {
        method,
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
        setFormError(
          data?.error?.message ||
            (isEdit ? "Could not update listing." : "Could not create listing.")
        );
        return;
      }

      if (onListingSaved) {
        onListingSaved(data.listing, isEdit);
      }
      navigate("/farmer/listings");
    } catch {
      setFormError("Could not reach the backend server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingListing) {
    return (
      <section className="card form-card">
        <p className="muted">Loading listing details...</p>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="card form-card">
        <span className="pill">S-12 · Edit Produce Listing</span>
        <h1>Cannot Edit Listing</h1>
        <Alert type="error" message={loadError} />
        <Link to="/farmer/listings" className="btn btn-outline">
          Back to My Listings
        </Link>
      </section>
    );
  }

  return (
    <section className="card form-card">
      <span className="pill">
        {isEdit ? "S-12 · Edit Produce Listing" : "S-12 · New Produce Listing"}
      </span>
      <h1>{isEdit ? "Edit Produce Listing" : "Add Produce Listing"}</h1>
      <p className="muted">
        {isEdit
          ? "Update your produce details, price in ₹, or remaining whole-number stock."
          : "List fresh produce for direct Cash on Delivery orders (prices in ₹ INR, whole-number quantities)."}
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
            aria-invalid={Boolean(fieldErrors.name)}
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
              aria-invalid={Boolean(fieldErrors.pricePerUnit)}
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
            aria-invalid={Boolean(fieldErrors.quantityAvailable)}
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
            Locality {isEdit ? "*" : "(optional)"}
          </label>
          <input
            id="locality"
            name="locality"
            type="text"
            className={`input${fieldErrors.locality ? " input-error" : ""}`}
            aria-invalid={Boolean(fieldErrors.locality)}
            value={form.locality}
            onChange={handleChange}
            placeholder={
              !isEdit && user?.locality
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

        {/* Produce image upload (US-09) + optional image URL */}
        <div className="form-group">
          <label className="form-label" htmlFor="imageFile">
            Upload Produce Image (optional)
          </label>
          <input
            id="imageFile"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="input"
            disabled={uploading || submitting}
            onChange={handleFileSelect}
          />
          <span className="field-hint">
            JPG, PNG, or WebP up to 2 MB. Files are verified on the server.
          </span>

          {uploading && (
            <p className="field-hint">Uploading image, please wait...</p>
          )}
          {uploadError && <Alert type="error" message={uploadError} onClose={() => setUploadError("")} />}
          {uploadMessage && <Alert type="success" message={uploadMessage} onClose={() => setUploadMessage("")} />}

          {form.imageUrl.trim() && !previewFailed && (
            <div className="upload-preview">
              <img
                src={resolveImageUrl(form.imageUrl)}
                alt="Produce preview"
                className="upload-preview-img"
                onError={() => setPreviewFailed(true)}
              />
              <button
                type="button"
                className="btn btn-sm btn-outline"
                disabled={uploading || submitting}
                onClick={() => {
                  setForm((prev) => ({ ...prev, imageUrl: "" }));
                  setUploadMessage("");
                  setPreviewFailed(false);
                }}
              >
                Remove Image
              </button>
            </div>
          )}

          {form.imageUrl.trim() && previewFailed && (
            <span className="field-hint">
              Could not preview image at this URL (placeholder will be shown).
            </span>
          )}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="imageUrl">
            Image URL (optional)
          </label>
          <input
            id="imageUrl"
            name="imageUrl"
            type="text"
            className={`input${fieldErrors.imageUrl ? " input-error" : ""}`}
            aria-invalid={Boolean(fieldErrors.imageUrl)}
            value={form.imageUrl}
            onChange={handleChange}
            disabled={uploading}
            placeholder="/uploads/... or https://example.com/tomatoes.jpg"
          />
          <span className="field-hint">
            Filled automatically after uploading a photo, or paste an image URL.
          </span>
          {fieldErrors.imageUrl && (
            <span className="field-error">{fieldErrors.imageUrl}</span>
          )}
        </div>

        {/* Availability checkbox */}
        <label className="checkbox-row" htmlFor="isAvailable">
          <input
            id="isAvailable"
            name="isAvailable"
            type="checkbox"
            checked={form.isAvailable}
            onChange={handleChange}
          />
          <span>Available for buyers</span>
        </label>

        <div className="actions-row">
          <button
            type="submit"
            className="btn"
            disabled={submitting || uploading}
          >
            {uploading
              ? "Uploading image..."
              : submitting
                ? isEdit
                  ? "Saving changes..."
                  : "Creating listing..."
                : isEdit
                  ? "Save Changes"
                  : "Create Listing"}
          </button>
          <Link to="/farmer/listings" className="btn btn-outline">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}
