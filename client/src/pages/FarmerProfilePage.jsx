import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import FarmerReviews from "../components/FarmerReviews.jsx";
import { capitalize, formatINR, resolveImageUrl } from "../utils/format.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const PAGE_LIMIT = 12;

function ProduceImage({ imageUrl, name, category }) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolved = resolveImageUrl(imageUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [resolved]);

  if (!resolved || imgFailed) {
    return (
      <div className="produce-placeholder" aria-hidden="true">
        <span>{capitalize(category)}</span>
      </div>
    );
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

// S-03: Public farmer profile page showing farm details, active in-stock listings, and reviews (US-15).
// Never displays private fields such as email or phone.
export default function FarmerProfilePage() {
  const { id } = useParams();

  const [farmer, setFarmer] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [listings, setListings] = useState([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [listingsError, setListingsError] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 0,
  });

  // Reset pagination when navigating between different farmer profiles.
  useEffect(() => {
    setPage(1);
  }, [id]);

  const fetchFarmerProfile = useCallback(async () => {
    setProfileLoading(true);
    setNotFound(false);
    setProfileError("");

    try {
      const res = await fetch(`${API_BASE_URL}/farmers/${id}`);
      const data = await res.json();

      if (res.status === 404 || res.status === 400) {
        setFarmer(null);
        setNotFound(true);
        setProfileError(data?.error?.message || "Farmer not found.");
        return;
      }

      if (!res.ok) {
        setProfileError(
          data?.error?.message || "Could not load farmer profile."
        );
        return;
      }

      setFarmer(data.farmer);
    } catch {
      setProfileError("Could not reach the backend server. Please try again.");
    } finally {
      setProfileLoading(false);
    }
  }, [id]);

  const fetchFarmerListings = useCallback(async () => {
    setListingsLoading(true);
    setListingsError("");

    try {
      const params = new URLSearchParams({
        farmerId: id,
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      const res = await fetch(`${API_BASE_URL}/produce?${params.toString()}`);
      const data = await res.json();

      if (!res.ok) {
        setListingsError(
          data?.error?.message || "Could not load this farmer's listings."
        );
        return;
      }

      setListings(data.data || []);
      setPagination(
        data.pagination || {
          total: 0,
          page,
          limit: PAGE_LIMIT,
          totalPages: 0,
        }
      );
    } catch {
      setListingsError(
        "Could not load listings right now. Please try again."
      );
    } finally {
      setListingsLoading(false);
    }
  }, [id, page]);

  useEffect(() => {
    fetchFarmerProfile();
  }, [fetchFarmerProfile]);

  useEffect(() => {
    if (!farmer?._id) return;
    fetchFarmerListings();
  }, [farmer?._id, fetchFarmerListings]);

  if (profileLoading) {
    return (
      <section className="card">
        <p className="muted">Loading farmer profile...</p>
      </section>
    );
  }

  if (notFound) {
    return (
      <section className="card empty-state">
        <span className="pill">S-03 · Not Found</span>
        <h1>Farmer not found</h1>
        <p className="muted">
          {profileError || "We could not find a farmer with that profile link."}
        </p>
        <Link to="/" className="btn">
          Back to Browse Produce
        </Link>
      </section>
    );
  }

  if (profileError || !farmer) {
    return (
      <section className="card">
        <Alert
          type="error"
          message={profileError || "Could not load farmer profile."}
        />
        <div className="actions-row">
          <button
            type="button"
            className="btn btn-outline"
            onClick={fetchFarmerProfile}
          >
            Retry
          </button>
          <Link to="/" className="btn btn-outline">
            Back to Browse Produce
          </Link>
        </div>
      </section>
    );
  }

  const farmHeading = farmer.farmName || farmer.name;

  return (
    <section>
      <div className="detail-breadcrumb">
        <Link to="/">&larr; Back to Browse Produce</Link>
      </div>

      {/* Public farmer header (no email/phone) */}
      <div className="card farmer-profile-header">
        <div>
          <span className="pill">S-03 · Verified Local Farm</span>
          <h1 className="farmer-profile-title">{farmHeading}</h1>
          <div className="farmer-profile-meta">
            {farmer.farmName && (
              <span>
                <strong>Farmer:</strong> {farmer.name}
              </span>
            )}
            <span>
              <strong>Locality:</strong> {farmer.locality}
            </span>
          </div>
          {farmer.bio && <p className="farmer-bio">{farmer.bio}</p>}
        </div>

        <div className="farmer-summary-rating">
          {farmer.ratingCount > 0 ? (
            <span className="rating-label farmer-profile-rating">
              ★ {Number(farmer.averageRating).toFixed(1)} ({farmer.ratingCount}{" "}
              {farmer.ratingCount === 1 ? "review" : "reviews"})
            </span>
          ) : (
            <span className="rating-new">New farmer</span>
          )}
        </div>
      </div>

      {/* Active in-stock produce listings */}
      <div className="farmer-listings-section">
        <div className="reviews-header">
          <h2>Active Produce Listings</h2>
          {!listingsLoading && !listingsError && pagination.total > 0 && (
            <span className="muted field-hint">
              {pagination.total}{" "}
              {pagination.total === 1 ? "listing" : "listings"} available
            </span>
          )}
        </div>

        {listingsLoading && (
          <div className="card">
            <p className="muted">Loading produce listings...</p>
          </div>
        )}

        {!listingsLoading && listingsError && (
          <div className="card">
            <Alert type="error" message={listingsError} />
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={fetchFarmerListings}
            >
              Retry
            </button>
          </div>
        )}

        {!listingsLoading && !listingsError && listings.length === 0 && (
          <div className="card empty-state">
            <h2>No active listings right now</h2>
            <p className="muted">
              This farmer does not have any in-stock produce listed at the
              moment. Check back soon!
            </p>
            <Link to="/" className="btn btn-outline">
              Browse Other Produce
            </Link>
          </div>
        )}

        {!listingsLoading && !listingsError && listings.length > 0 && (
          <>
            <div className="grid">
              {listings.map((item) => (
                <Link
                  key={item._id}
                  to={`/produce/${item._id}`}
                  className="produce-card produce-card-link"
                >
                  <ProduceImage
                    imageUrl={item.imageUrl}
                    name={item.name}
                    category={item.category}
                  />
                  <div className="produce-card-body">
                    <div className="produce-card-top">
                      <span className="category-tag">
                        {capitalize(item.category)}
                      </span>
                      <span className="status-badge status-active">
                        In Stock
                      </span>
                    </div>
                    <h3 className="produce-title">{item.name}</h3>
                    <p className="produce-price">
                      {formatINR(item.pricePerUnit)}{" "}
                      <span className="muted">/ {item.unit}</span>
                    </p>
                    <p className="produce-meta">
                      <strong>Available:</strong> {item.quantityAvailable}{" "}
                      {item.unit}
                    </p>
                    <p className="produce-meta">
                      <strong>Locality:</strong> {item.locality}
                    </p>
                  </div>
                </Link>
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <nav
                className="pagination-bar"
                aria-label="Farmer listings pagination"
              >
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage((prev) => Math.max(1, prev - 1));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Previous
                </button>
                <span className="pagination-info">
                  Page {pagination.page} of {pagination.totalPages} (
                  {pagination.total} items)
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  disabled={page >= pagination.totalPages}
                  onClick={() => {
                    setPage((prev) =>
                      Math.min(pagination.totalPages, prev + 1)
                    );
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </div>

      {/* Reusable paginated reviews (US-25) */}
      <FarmerReviews farmerId={farmer._id} pageSize={5} title="Buyer Reviews" />
    </section>
  );
}
