import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import FarmerReviews from "../components/FarmerReviews.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import {
  capitalize,
  formatDateIN,
  formatINR,
  resolveImageUrl,
} from "../utils/format.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function DetailImage({ imageUrl, name, category }) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolved = resolveImageUrl(imageUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [resolved]);

  if (!resolved || imgFailed) {
    return (
      <div className="detail-placeholder" aria-hidden="true">
        <span>{capitalize(category)}</span>
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={name}
      className="detail-image"
      onError={() => setImgFailed(true)}
    />
  );
}

// S-02: Public produce detail page (US-11, US-16 Add to Cart, US-25 Recent Reviews).
// Full cart management belongs to US-17; farmer profile page belongs to US-15.
export default function ProduceDetailPage() {
  const { id } = useParams();
  const { token, user, isAuthenticated } = useAuth();
  const { applyCart } = useCart();

  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartFeedback, setCartFeedback] = useState(null);

  const fetchListing = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    setError("");
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE_URL}/produce/${id}`, { headers });
      const data = await res.json();

      if (res.status === 404 || res.status === 400) {
        setListing(null);
        setNotFound(true);
        setError(data?.error?.message || "Produce listing not found.");
        return;
      }

      if (!res.ok) {
        setError(data?.error?.message || "Could not load produce details.");
        return;
      }

      setListing(data.listing);
      setQuantity(data.listing.quantityAvailable > 0 ? 1 : 0);
    } catch {
      setError("Could not reach the backend server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    fetchListing();
  }, [fetchListing]);

  if (loading) {
    return (
      <section className="card">
        <p className="muted">Loading produce details...</p>
      </section>
    );
  }

  if (notFound) {
    return (
      <section className="card empty-state">
        <span className="pill">S-02 · Not Found</span>
        <h1>Produce listing not found</h1>
        <p className="muted">
          {error || "This listing may have been removed or paused by the farmer."}
        </p>
        <Link to="/" className="btn">
          Back to Browse Produce
        </Link>
      </section>
    );
  }

  if (error || !listing) {
    return (
      <section className="card">
        <Alert type="error" message={error || "Could not load listing."} />
        <div className="actions-row">
          <button type="button" className="btn btn-outline" onClick={fetchListing}>
            Retry
          </button>
          <Link to="/" className="btn btn-outline">
            Back to Browse Produce
          </Link>
        </div>
      </section>
    );
  }

  const maxStock = listing.quantityAvailable;
  const isOutOfStock = maxStock === 0;
  const isOwner = Boolean(
    isAuthenticated &&
      user.role === "farmer" &&
      String(listing.farmerId) === String(user._id)
  );
  const farmer = listing.farmer;
  const farmDisplay = farmer?.farmName || farmer?.name || "Local Farm";
  const loginNext = encodeURIComponent(`/produce/${listing._id}`);

  function handleQtyChange(e) {
    const raw = Number.parseInt(e.target.value, 10);
    if (!Number.isInteger(raw)) {
      setQuantity(1);
      return;
    }
    setQuantity(Math.max(1, Math.min(raw, maxStock)));
  }

  function stepQty(delta) {
    setQuantity((prev) => Math.max(1, Math.min(prev + delta, maxStock)));
  }

  async function handleAddToCart() {
    setCartFeedback(null);
    setAddingToCart(true);

    try {
      const res = await fetch(`${API_BASE_URL}/cart/items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          produceId: listing._id,
          quantity,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setCartFeedback({
          type: "error",
          message:
            data?.error?.message || "Could not add item to your cart.",
        });
        return;
      }

      // Immediately update the navbar cart badge count.
      applyCart(data.cart);
      setCartFeedback({
        type: "success",
        message: `Added ${quantity} ${listing.unit} of "${listing.name}" to your cart (total items in cart: ${data.cart.totalItems}).`,
      });
    } catch {
      setCartFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setAddingToCart(false);
    }
  }

  return (
    <section>
      <div className="detail-breadcrumb">
        <Link to="/">&larr; Back to Browse Produce</Link>
      </div>

      {!listing.isAvailable && isOwner && (
        <Alert
          type="warning"
          message="This listing is currently paused and only visible to you. Buyers cannot see or order it."
        />
      )}

      <div className="card detail-layout">
        <div className="detail-media">
          <DetailImage
            imageUrl={listing.imageUrl}
            name={listing.name}
            category={listing.category}
          />
        </div>

        <div className="detail-info">
          <div className="produce-card-top">
            <span className="pill">{capitalize(listing.category)}</span>
            {!listing.isAvailable ? (
              <span className="status-badge status-paused">Paused</span>
            ) : isOutOfStock ? (
              <span className="status-badge status-out">Out of Stock</span>
            ) : (
              <span className="status-badge status-active">In Stock</span>
            )}
          </div>

          <h1 className="detail-title">{listing.name}</h1>

          <p className="detail-price">
            {formatINR(listing.pricePerUnit)}{" "}
            <span className="muted">/ {listing.unit}</span>
          </p>

          <dl className="detail-meta-list">
            <div>
              <dt>Available Stock</dt>
              <dd>
                {maxStock} {listing.unit}
              </dd>
            </div>
            <div>
              <dt>Locality</dt>
              <dd>{listing.locality}</dd>
            </div>
            {listing.harvestDate && (
              <div>
                <dt>Harvest Date</dt>
                <dd>{formatDateIN(listing.harvestDate)}</dd>
              </div>
            )}
            <div>
              <dt>Payment</dt>
              <dd>Cash on Delivery (₹ INR)</dd>
            </div>
          </dl>

          {listing.description && (
            <div className="detail-section">
              <h2>Description</h2>
              <p className="detail-description">{listing.description}</p>
            </div>
          )}

          {/* Farmer public summary card */}
          {farmer && (
            <div className="farmer-summary-card">
              <div>
                <span className="field-hint">Sold directly by</span>
                <div className="farmer-summary-name">
                  <Link to={`/farmers/${farmer._id}`}>{farmDisplay}</Link>
                </div>
                <div className="muted detail-small">{farmer.locality}</div>
              </div>
              <div className="farmer-summary-rating">
                {farmer.ratingCount > 0 ? (
                  <span className="rating-label">
                    ★ {Number(farmer.averageRating).toFixed(1)} (
                    {farmer.ratingCount})
                  </span>
                ) : (
                  <span className="rating-new">New farmer</span>
                )}
              </div>
            </div>
          )}

          {/* Ordering / role-specific actions */}
          <div className="detail-actions">
            {isOutOfStock ? (
              <>
                <Alert
                  type="warning"
                  message="This produce is currently out of stock and cannot be ordered."
                />
                <button type="button" className="btn" disabled>
                  Out of Stock
                </button>
                {isOwner && (
                  <Link
                    to={`/farmer/listings/${listing._id}/edit`}
                    className="btn btn-outline"
                  >
                    Edit Listing
                  </Link>
                )}
              </>
            ) : !isAuthenticated ? (
              <>
                <div className="qty-picker">
                  <label htmlFor="detail-qty" className="form-label">
                    Quantity ({listing.unit})
                  </label>
                  <div className="qty-controls">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => stepQty(-1)}
                      disabled={quantity <= 1}
                    >
                      -
                    </button>
                    <input
                      id="detail-qty"
                      type="number"
                      min="1"
                      max={maxStock}
                      step="1"
                      className="input qty-input"
                      value={quantity}
                      onChange={handleQtyChange}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => stepQty(1)}
                      disabled={quantity >= maxStock}
                    >
                      +
                    </button>
                  </div>
                </div>
                <Link to={`/login?next=${loginNext}`} className="btn">
                  Login to Order
                </Link>
              </>
            ) : user.role === "farmer" ? (
              <div className="detail-farmer-note">
                <p className="muted">
                  You are viewing this listing in read-only farmer mode.
                </p>
                {isOwner && (
                  <Link
                    to={`/farmer/listings/${listing._id}/edit`}
                    className="btn"
                  >
                    Edit Listing
                  </Link>
                )}
              </div>
            ) : (
              <>
                <div className="qty-picker">
                  <label htmlFor="detail-qty" className="form-label">
                    Quantity ({listing.unit})
                  </label>
                  <div className="qty-controls">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => stepQty(-1)}
                      disabled={quantity <= 1}
                    >
                      -
                    </button>
                    <input
                      id="detail-qty"
                      type="number"
                      min="1"
                      max={maxStock}
                      step="1"
                      className="input qty-input"
                      value={quantity}
                      onChange={handleQtyChange}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => stepQty(1)}
                      disabled={quantity >= maxStock}
                    >
                      +
                    </button>
                  </div>
                  <span className="field-hint">
                    Max {maxStock} {listing.unit} available (whole numbers only).
                  </span>
                </div>
                {cartFeedback && (
                  <Alert
                    type={cartFeedback.type}
                    message={cartFeedback.message}
                    onClose={() => setCartFeedback(null)}
                  />
                )}
                <button
                  type="button"
                  className="btn"
                  disabled={addingToCart}
                  onClick={handleAddToCart}
                >
                  {addingToCart ? "Adding..." : "Add to Cart"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Reusable recent farmer reviews (US-25; also reused by US-15 farmer profile) */}
      {farmer?._id && (
        <FarmerReviews
          farmerId={farmer._id}
          pageSize={5}
          title="Recent Farmer Reviews"
        />
      )}
    </section>
  );
}
