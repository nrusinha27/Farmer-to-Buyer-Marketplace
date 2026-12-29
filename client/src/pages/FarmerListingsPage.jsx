import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import {
  capitalize,
  formatDateIN,
  formatINR,
  resolveImageUrl,
} from "../utils/format.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Simple category label box for listings without an image.
function CategoryPlaceholder({ category }) {
  return (
    <div className="produce-placeholder" aria-hidden="true">
      <span>{capitalize(category)}</span>
    </div>
  );
}

function ListingImage({ imageUrl, name, category }) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolved = resolveImageUrl(imageUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [resolved]);

  if (!resolved || imgFailed) {
    return <CategoryPlaceholder category={category} />;
  }

  return (
    <img
      src={resolved}
      alt={name}
      className="produce-thumb"
      onError={() => setImgFailed(true)}
    />
  );
}

function StatusBadge({ isAvailable, quantityAvailable }) {
  if (!isAvailable) {
    return <span className="status-badge status-paused">Paused</span>;
  }
  if (quantityAvailable === 0) {
    return <span className="status-badge status-out">Out of Stock</span>;
  }
  return <span className="status-badge status-active">Active</span>;
}

// S-11: Farmer's own produce listings dashboard (US-06, US-07 edit, US-08 toggle & soft-delete).
export default function FarmerListingsPage() {
  const { token } = useAuth();

  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/produce/mine`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data?.error?.message || "Could not load your listings.");
        return;
      }

      setListings(Array.isArray(data.data) ? data.data : []);
    } catch {
      setError("Could not reach the backend server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  // Quick availability toggle using existing PATCH /api/produce/:id (US-08).
  async function handleToggleAvailability(item) {
    setFeedback(null);
    setBusyId(item._id);
    const nextAvailable = !item.isAvailable;

    try {
      const res = await fetch(`${API_BASE_URL}/produce/${item._id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isAvailable: nextAvailable }),
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data?.error?.message || "Could not update availability.",
        });
        return;
      }

      // Update card and summary counts immediately without a page reload.
      setListings((prev) =>
        prev.map((row) => (row._id === item._id ? data.listing : row))
      );
      setFeedback({
        type: "success",
        message: nextAvailable
          ? `"${item.name}" is now active for buyers.`
          : `"${item.name}" has been paused.`,
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  }

  // Confirmed soft-delete via DELETE /api/produce/:id (US-08).
  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const item = deleteTarget;
    setFeedback(null);
    setBusyId(item._id);

    try {
      const res = await fetch(`${API_BASE_URL}/produce/${item._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data?.error?.message || "Could not delete listing.",
        });
        return;
      }

      // Remove deleted listing from UI state so cards and summary counts update immediately.
      setListings((prev) => prev.filter((row) => row._id !== item._id));
      setFeedback({
        type: "success",
        message: `"${item.name}" was deleted.`,
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setBusyId(null);
      setDeleteTarget(null);
    }
  }

  const totalCount = listings.length;
  const activeCount = listings.filter(
    (item) => item.isAvailable && item.quantityAvailable > 0
  ).length;
  const outOfStockCount = listings.filter(
    (item) => item.quantityAvailable === 0
  ).length;

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="pill">S-11 · Farmer Dashboard</span>
          <h1>My Produce Listings</h1>
        </div>
        <Link to="/farmer/listings/new" className="btn">
          + Add Produce
        </Link>
      </div>

      {feedback && (
        <Alert
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Summary counts */}
      {!loading && !error && listings.length > 0 && (
        <div className="summary-strip">
          <div className="summary-card">
            <span className="field-hint">Total Listings</span>
            <strong className="summary-value">{totalCount}</strong>
          </div>
          <div className="summary-card">
            <span className="field-hint">Active &amp; In Stock</span>
            <strong className="summary-value">{activeCount}</strong>
          </div>
          <div className="summary-card">
            <span className="field-hint">Out of Stock</span>
            <strong className="summary-value">{outOfStockCount}</strong>
          </div>
        </div>
      )}

      {error && (
        <div className="card">
          <Alert type="error" message={error} />
          <button
            type="button"
            className="btn btn-outline"
            onClick={fetchListings}
          >
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="card">
          <p className="muted">Loading your produce listings...</p>
        </div>
      )}

      {!loading && !error && listings.length === 0 && (
        <div className="card empty-state">
          <h2>No produce listings yet</h2>
          <p className="muted">
            Add your first harvest so local buyers can discover and order it
            via Cash on Delivery.
          </p>
          <Link to="/farmer/listings/new" className="btn">
            Add Produce
          </Link>
        </div>
      )}

      {!loading && !error && listings.length > 0 && (
        <div className="grid">
          {listings.map((item) => {
            const isBusy = busyId === item._id;
            return (
              <article key={item._id} className="produce-card">
                <ListingImage
                  imageUrl={item.imageUrl}
                  name={item.name}
                  category={item.category}
                />

                <div className="produce-card-body">
                  <div className="produce-card-top">
                    <span className="category-tag">
                      {capitalize(item.category)}
                    </span>
                    <StatusBadge
                      isAvailable={item.isAvailable}
                      quantityAvailable={item.quantityAvailable}
                    />
                  </div>

                  <h2 className="produce-title">{item.name}</h2>

                  <p className="produce-price">
                    {formatINR(item.pricePerUnit)}{" "}
                    <span className="muted">/ {item.unit}</span>
                  </p>

                  <p className="produce-meta">
                    <strong>Stock:</strong> {item.quantityAvailable} {item.unit}
                  </p>

                  <p className="produce-meta">
                    <strong>Locality:</strong> {item.locality}
                  </p>

                  {item.harvestDate && (
                    <p className="produce-meta">
                      <strong>Harvested:</strong>{" "}
                      {formatDateIN(item.harvestDate)}
                    </p>
                  )}

                  <div className="produce-card-actions">
                    <Link
                      to={`/farmer/listings/${item._id}/edit`}
                      className={`btn btn-sm btn-outline${isBusy ? " disabled-link" : ""}`}
                      aria-disabled={isBusy}
                      tabIndex={isBusy ? -1 : undefined}
                      onClick={(e) => {
                        if (isBusy) e.preventDefault();
                      }}
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      disabled={isBusy}
                      onClick={() => handleToggleAvailability(item)}
                    >
                      {isBusy
                        ? "Saving..."
                        : item.isAvailable
                          ? "Pause"
                          : "Activate"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(item)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* M-03: Reusable confirmation dialog for soft-deleting a listing */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Produce Listing?"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"? Buyers will no longer see it, while past orders remain intact.`
            : ""
        }
        confirmLabel="Delete Listing"
        cancelLabel="Keep Listing"
        variant="danger"
        loading={Boolean(deleteTarget && busyId === deleteTarget._id)}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!busyId) setDeleteTarget(null);
        }}
      />
    </section>
  );
}
