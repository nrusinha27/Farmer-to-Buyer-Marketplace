import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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

// S-01: Public paginated produce catalog with keyword search (US-10, US-12).
// Filters and sorting are intentionally left to US-13 and US-14.
export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Keep q and page in the URL so searches can be bookmarked, refreshed, and shared.
  const activeQuery = (searchParams.get("q") || "").trim();
  const parsedPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const [searchInput, setSearchInput] = useState(activeQuery);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Sync the input field if the URL changes (e.g. browser back/forward).
  useEffect(() => {
    setSearchInput(activeQuery);
  }, [activeQuery]);

  const fetchCatalog = useCallback(async (targetQuery, targetPage) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: String(PAGE_LIMIT),
      });
      if (targetQuery) {
        params.set("q", targetQuery);
      }

      const res = await fetch(`${API_BASE_URL}/produce?${params.toString()}`);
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
    fetchCatalog(activeQuery, page);
  }, [activeQuery, page, fetchCatalog]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = searchInput.trim();
    const nextParams = new URLSearchParams();
    if (trimmed) {
      nextParams.set("q", trimmed);
    }
    // Always reset to page 1 on a new search.
    nextParams.set("page", "1");
    setSearchParams(nextParams);
  }

  function handleClearSearch() {
    setSearchInput("");
    setSearchParams({});
  }

  function handlePageChange(nextPage) {
    const nextParams = new URLSearchParams();
    if (activeQuery) {
      nextParams.set("q", activeQuery);
    }
    nextParams.set("page", String(nextPage));
    setSearchParams(nextParams);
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

      {/* Keyword search bar (US-12) */}
      <form
        className="search-bar"
        onSubmit={handleSearchSubmit}
        role="search"
        aria-label="Search produce"
      >
        <input
          type="search"
          className="input search-input"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by produce name, description, or category (e.g. tomato, herbs)..."
          aria-label="Search produce keyword"
        />
        <button type="submit" className="btn">
          Search
        </button>
        {(searchInput || activeQuery) && (
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleClearSearch}
          >
            Clear
          </button>
        )}
      </form>

      {activeQuery && !loading && !error && (
        <p className="search-summary muted">
          Showing {pagination.total} result{pagination.total === 1 ? "" : "s"}{" "}
          for <strong>&ldquo;{activeQuery}&rdquo;</strong>
        </p>
      )}

      {error && (
        <div className="card">
          <Alert type="error" message={error} />
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => fetchCatalog(activeQuery, page)}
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
          {activeQuery ? (
            <>
              <h2>No matching produce found</h2>
              <p className="muted">
                We couldn&apos;t find any active produce matching{" "}
                <strong>&ldquo;{activeQuery}&rdquo;</strong>. Try a different
                keyword or clear your search.
              </p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleClearSearch}
              >
                Clear Search
              </button>
            </>
          ) : (
            <>
              <h2>No produce available right now</h2>
              <p className="muted">
                Check back soon for fresh harvests from local farmers.
              </p>
            </>
          )}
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
