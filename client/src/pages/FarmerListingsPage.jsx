import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { capitalize, formatDateIN, formatINR } from "../utils/format.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Simple category label colors for listings without an uploaded image.
function CategoryPlaceholder({ category }) {
  return (
    <div className="produce-placeholder" aria-hidden="true">
      <span>{capitalize(category)}</span>
    </div>
  );
}

function ListingImage({ imageUrl, name, category }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imageUrl || imgFailed) {
    return <CategoryPlaceholder category={category} />;
  }

  return (
    <img
      src={imageUrl}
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

// S-11: Farmer's own produce listings dashboard (US-06).
// Edit, delete, and availability toggle actions are intentionally left to US-07 and US-08.
export default function FarmerListingsPage() {
  const { token } = useAuth();

  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
          <button type="button" className="btn btn-outline" onClick={fetchListings}>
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
          {listings.map((item) => (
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
                    <strong>Harvested:</strong> {formatDateIN(item.harvestDate)}
                  </p>
                )}

                <div className="produce-card-actions">
                  <Link
                    to={`/farmer/listings/${item._id}/edit`}
                    className="btn btn-outline"
                  >
                    Edit
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
