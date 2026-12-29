import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import { capitalize, formatINR, resolveImageUrl } from "../utils/format.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const PAGE_LIMIT = 12;

const CATEGORIES = [
  "vegetables",
  "fruits",
  "grains",
  "dairy",
  "herbs",
  "other",
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "price_asc", label: "Price: Low to High (₹)" },
  { value: "price_desc", label: "Price: High to Low (₹)" },
  { value: "rating_desc", label: "Farmer Rating: High to Low" },
];

function CatalogImage({ imageUrl, name, category }) {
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

// S-01: Public paginated produce catalog with search, filters, and sorting (US-10, US-12, US-13, US-14).
export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Keep search, filters, sort, and page in the URL for bookmarking and refresh persistence.
  const activeQuery = (searchParams.get("q") || "").trim();
  const activeCategory = (searchParams.get("category") || "").trim();
  const activeMinPrice = (searchParams.get("minPrice") || "").trim();
  const activeMaxPrice = (searchParams.get("maxPrice") || "").trim();
  const activeLocality = (searchParams.get("locality") || "").trim();
  const activeSort = (searchParams.get("sort") || "").trim() || "newest";
  const parsedPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const hasActiveFilters = Boolean(
    activeCategory || activeMinPrice || activeMaxPrice || activeLocality
  );

  const [searchInput, setSearchInput] = useState(activeQuery);
  const [categoryInput, setCategoryInput] = useState(activeCategory);
  const [minPriceInput, setMinPriceInput] = useState(activeMinPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(activeMaxPrice);
  const [localityInput, setLocalityInput] = useState(activeLocality);
  const [filterError, setFilterError] = useState("");

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Sync local inputs if the URL changes (e.g. browser back/forward or refresh).
  useEffect(() => {
    setSearchInput(activeQuery);
    setCategoryInput(activeCategory);
    setMinPriceInput(activeMinPrice);
    setMaxPriceInput(activeMaxPrice);
    setLocalityInput(activeLocality);
  }, [
    activeQuery,
    activeCategory,
    activeMinPrice,
    activeMaxPrice,
    activeLocality,
  ]);

  function buildUrlParams({
    q = activeQuery,
    category = activeCategory,
    minPrice = activeMinPrice,
    maxPrice = activeMaxPrice,
    locality = activeLocality,
    sort = activeSort,
    targetPage = 1,
  }) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (minPrice !== "") params.set("minPrice", minPrice);
    if (maxPrice !== "") params.set("maxPrice", maxPrice);
    if (locality) params.set("locality", locality);
    if (sort && sort !== "newest") params.set("sort", sort);
    params.set("page", String(targetPage));
    return params;
  }

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      if (activeQuery) params.set("q", activeQuery);
      if (activeCategory) params.set("category", activeCategory);
      if (activeMinPrice !== "") params.set("minPrice", activeMinPrice);
      if (activeMaxPrice !== "") params.set("maxPrice", activeMaxPrice);
      if (activeLocality) params.set("locality", activeLocality);
      if (activeSort) params.set("sort", activeSort);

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
  }, [
    page,
    activeQuery,
    activeCategory,
    activeMinPrice,
    activeMaxPrice,
    activeLocality,
    activeSort,
  ]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = searchInput.trim();
    // Preserve active filters and reset to page 1.
    setSearchParams(buildUrlParams({ q: trimmed, targetPage: 1 }));
  }

  function handleClearSearch() {
    setSearchInput("");
    setSearchParams(buildUrlParams({ q: "", targetPage: 1 }));
  }

  function validatePriceInputs(minStr, maxStr) {
    const hasMin = minStr !== "";
    const hasMax = maxStr !== "";

    if (hasMin) {
      const minVal = Number(minStr);
      if (!Number.isFinite(minVal) || minVal < 0) {
        return "Min price must be a number >= ₹0.";
      }
    }

    if (hasMax) {
      const maxVal = Number(maxStr);
      if (!Number.isFinite(maxVal) || maxVal < 0) {
        return "Max price must be a number >= ₹0.";
      }
    }

    if (hasMin && hasMax && Number(minStr) > Number(maxStr)) {
      return "Min price cannot be greater than max price.";
    }

    return "";
  }

  function handleCategoryChange(e) {
    const nextCategory = e.target.value;
    setCategoryInput(nextCategory);

    // Apply immediately while keeping valid price/locality inputs and resetting to page 1.
    const minStr = minPriceInput.trim();
    const maxStr = maxPriceInput.trim();
    const err = validatePriceInputs(minStr, maxStr);
    if (err) {
      setFilterError(err);
      return;
    }
    setFilterError("");
    setSearchParams(
      buildUrlParams({
        category: nextCategory,
        minPrice: minStr,
        maxPrice: maxStr,
        locality: localityInput.trim(),
        targetPage: 1,
      })
    );
  }

  function handleApplyFilters(e) {
    e.preventDefault();
    const minStr = minPriceInput.trim();
    const maxStr = maxPriceInput.trim();
    const locStr = localityInput.trim();

    const err = validatePriceInputs(minStr, maxStr);
    if (err) {
      setFilterError(err);
      return;
    }

    setFilterError("");
    setSearchParams(
      buildUrlParams({
        category: categoryInput,
        minPrice: minStr,
        maxPrice: maxStr,
        locality: locStr,
        targetPage: 1,
      })
    );
  }

  // Clear Filters keeps the current search text (q) and sort, and resets to page 1 (US-13, US-14).
  function handleClearFilters() {
    setCategoryInput("");
    setMinPriceInput("");
    setMaxPriceInput("");
    setLocalityInput("");
    setFilterError("");
    setSearchParams(
      buildUrlParams({
        q: activeQuery,
        category: "",
        minPrice: "",
        maxPrice: "",
        locality: "",
        sort: activeSort,
        targetPage: 1,
      })
    );
  }

  function handleSortChange(e) {
    const nextSort = e.target.value;
    setSearchParams(buildUrlParams({ sort: nextSort, targetPage: 1 }));
  }

  function handleClearAll() {
    setSearchInput("");
    setCategoryInput("");
    setMinPriceInput("");
    setMaxPriceInput("");
    setLocalityInput("");
    setFilterError("");
    setSearchParams({});
  }

  function handlePageChange(nextPage) {
    setSearchParams(buildUrlParams({ targetPage: nextPage }));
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

      {/* Responsive filter panel (US-13) */}
      <form
        className="filter-panel card"
        onSubmit={handleApplyFilters}
        aria-label="Filter produce"
        noValidate
      >
        <div className="filter-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="filter-category">
              Category
            </label>
            <select
              id="filter-category"
              className="select"
              value={categoryInput}
              onChange={handleCategoryChange}
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {capitalize(cat)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="filter-min-price">
              Min Price (₹)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="any"
              className="input"
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              placeholder="0"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="filter-max-price">
              Max Price (₹)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="any"
              className="input"
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              placeholder="500"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="filter-locality">
              Locality
            </label>
            <input
              id="filter-locality"
              type="text"
              className="input"
              value={localityInput}
              onChange={(e) => setLocalityInput(e.target.value)}
              placeholder="e.g. Pune, Nashik"
            />
          </div>
        </div>

        {filterError && (
          <p className="field-error filter-error" role="alert">
            {filterError}
          </p>
        )}

        <div className="filter-actions">
          <button type="submit" className="btn btn-sm">
            Apply Filters
          </button>
          {(hasActiveFilters ||
            categoryInput ||
            minPriceInput ||
            maxPriceInput ||
            localityInput) && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={handleClearFilters}
            >
              Clear Filters
            </button>
          )}
        </div>
      </form>

      {/* Sort toolbar (US-14) */}
      <div className="sort-toolbar">
        <div className="sort-control">
          <label className="form-label sort-label" htmlFor="catalog-sort">
            Sort by
          </label>
          <select
            id="catalog-sort"
            className="select sort-select"
            value={
              SORT_OPTIONS.some((opt) => opt.value === activeSort)
                ? activeSort
                : "newest"
            }
            onChange={handleSortChange}
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <span className="field-hint">
          Note: Price sorting compares the ₹ price number even when units differ
          (e.g. kg vs bundle vs dozen).
        </span>
      </div>

      {(activeQuery || hasActiveFilters) && !loading && !error && (
        <p className="search-summary muted">
          Showing {pagination.total} result{pagination.total === 1 ? "" : "s"}
          {activeQuery && (
            <>
              {" "}
              for <strong>&ldquo;{activeQuery}&rdquo;</strong>
            </>
          )}
          {hasActiveFilters && " with active filters"}
        </p>
      )}

      {error && (
        <div className="card">
          <Alert type="error" message={error} />
          <div className="actions-row">
            <button
              type="button"
              className="btn btn-outline"
              onClick={fetchCatalog}
            >
              Retry
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleClearFilters}
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>
      )}

      {loading && (
        <div className="card">
          <p className="muted">Loading fresh produce...</p>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="card empty-state">
          {activeQuery || hasActiveFilters ? (
            <>
              <h2>No matching produce found</h2>
              <p className="muted">
                No active produce matched your current search or filter
                selection.
              </p>
              <div className="actions-row empty-actions">
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleClearFilters}
                  >
                    Clear Filters
                  </button>
                )}
                {activeQuery && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleClearSearch}
                  >
                    Clear Search
                  </button>
                )}
                {activeQuery && hasActiveFilters && (
                  <button
                    type="button"
                    className="btn"
                    onClick={handleClearAll}
                  >
                    Clear All
                  </button>
                )}
              </div>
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
                <article
                  key={item._id}
                  className="produce-card produce-card-link"
                >
                  <Link
                    to={`/produce/${item._id}`}
                    className="produce-card-media-link"
                    aria-label={`View ${item.name}`}
                  >
                    <CatalogImage
                      imageUrl={item.imageUrl}
                      name={item.name}
                      category={item.category}
                    />
                  </Link>

                  <div className="produce-card-body">
                    <div className="produce-card-top">
                      <span className="category-tag">
                        {capitalize(item.category)}
                      </span>
                      <FarmerRatingLabel farmer={item.farmer} />
                    </div>

                    <h2 className="produce-title">
                      <Link
                        to={`/produce/${item._id}`}
                        className="produce-title-link"
                      >
                        {item.name}
                      </Link>
                    </h2>

                    <p className="produce-price">
                      {formatINR(item.pricePerUnit)}{" "}
                      <span className="muted">/ {item.unit}</span>
                    </p>

                    <p className="produce-meta">
                      <strong>Available:</strong> {item.quantityAvailable}{" "}
                      {item.unit}
                    </p>

                    <p className="produce-meta">
                      <strong>Farm:</strong>{" "}
                      {item.farmer?._id ? (
                        <Link
                          to={`/farmers/${item.farmer._id}`}
                          className="farmer-link"
                        >
                          {farmDisplay}
                        </Link>
                      ) : (
                        farmDisplay
                      )}
                    </p>

                    <p className="produce-meta">
                      <strong>Locality:</strong> {item.locality}
                    </p>
                  </div>
                </article>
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
