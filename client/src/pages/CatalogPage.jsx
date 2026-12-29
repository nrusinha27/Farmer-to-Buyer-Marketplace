import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import { capitalize, formatINR } from "../utils/format.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const PAGE_LIMIT = 12;

function CatalogImage({ imageUrl, name, category }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imageUrl || imgFailed) {
    return (
      <div className="produce-placeholder" aria-hidden="true">
        <span>{capitalize(category)}</span>
      </div>
    );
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

function FarmerRatingLabel({ farmer }) {
  if (!farmer || !farmer.ratingCount) {
    return <span className="rating-new">New farmer</span>;
  }
  return (
    <span className="rating-label">
      ★ {Number(farmer.averageRating).toFixed(1)} ({farmer.ratingCount})
    </span>
  );
}

// S-01: Public paginated produce catalog (US-10).
// Search, filters, and sorting are intentionally left to US-12, US-13, and US-14.
export default function CatalogPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchCatalog = useCallback(async (targetPage) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `${API_BASE_URL}/produce?page=${targetPage}&limit=${PAGE_LIMIT}`
      );
      const data = await res.json();

      if (!res.ok) {
        setError(data?.error?.message || "Could not load produce catalog.");
        return;
      }

      setItems(Array.isArray(data.data) ? data.data : []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch {
      setError("Could not reach the backend server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog(page);
  }, [page, fetchCatalog]);

  function handlePageChange(nextPage) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="pill">S-01 · Fresh Local Produce</span>
          <h1>Browse Produce</h1>
          <p className="muted catalog-subtitle">
            Order directly from local farmers. Cash on Delivery (₹ INR) only.
          </p>
        </div>
      </div>

      {error && (
        <div className="card">
          <Alert type="error" message={error} />
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => fetchCatalog(page)}
          >
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="card">
          <p className="muted">Loading fresh produce...</p>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="card empty-state">
          <h2>No produce available right now</h2>
          <p className="muted">
            Check back soon for fresh harvests from local farmers.
          </p>
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <>
          <div className="grid">
            {items.map((item) => {
              const farmDisplay =
                item.farmer?.farmName || item.farmer?.name || "Local Farm";
              return (
                <Link
                  key={item._id}
                  to={`/produce/${item._id}`}
                  className="produce-card produce-card-link"
                >
                  <CatalogImage
                    imageUrl={item.imageUrl}
                    name={item.name}
                    category={item.category}
                  />

                  <div className="produce-card-body">
                    <div className="produce-card-top">
                      <span className="category-tag">
                        {capitalize(item.category)}
                      </span>
                      <FarmerRatingLabel farmer={item.farmer} />
                    </div>

                    <h2 className="produce-title">{item.name}</h2>

                    <p className="produce-price">
                      {formatINR(item.pricePerUnit)}{" "}
                      <span className="muted">/ {item.unit}</span>
                    </p>

                    <p className="produce-meta">
                      <strong>Available:</strong> {item.quantityAvailable}{" "}
                      {item.unit}
                    </p>

                    <p className="produce-meta">
                      <strong>Farm:</strong> {farmDisplay}
                    </p>

                    <p className="produce-meta">
                      <strong>Locality:</strong> {item.locality}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Pagination controls */}
          {pagination.totalPages > 1 && (
            <nav className="pagination-bar" aria-label="Catalog pagination">
              <button
                type="button"
                className="btn btn-sm btn-outline"
                disabled={page <= 1}
                onClick={() => handlePageChange(page - 1)}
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
                onClick={() => handlePageChange(page + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
