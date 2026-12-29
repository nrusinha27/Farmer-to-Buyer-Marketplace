import { useCallback, useEffect, useState } from "react";
import Alert from "./Alert.jsx";
import { formatDateIN } from "../utils/format.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Reusable paginated farmer review list used on S-02 Produce Detail (US-25)
// and ready for reuse on S-03 Farmer Public Profile (US-15).
export default function FarmerReviews({
  farmerId,
  pageSize = 5,
  title = "Recent Reviews",
}) {
  const [summary, setSummary] = useState({ averageRating: 0, ratingCount: 0 });
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: pageSize,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");

  const fetchReviews = useCallback(
    async (targetPage = 1, append = false) => {
      if (append) {
        setLoadingMore(true);
        setLoadMoreError("");
      } else {
        setLoading(true);
        setError("");
        setLoadMoreError("");
      }

      try {
        const res = await fetch(
          `${API_BASE_URL}/farmers/${farmerId}/ratings?page=${targetPage}&limit=${pageSize}`
        );
        const data = await res.json();

        if (!res.ok) {
          const msg = data?.error?.message || "Could not load reviews.";
          if (append) {
            setLoadMoreError(msg);
          } else {
            setError(msg);
          }
          return;
        }

        setSummary(data.summary || { averageRating: 0, ratingCount: 0 });
        setPagination(
          data.pagination || {
            total: 0,
            page: targetPage,
            limit: pageSize,
            totalPages: 0,
          }
        );
        setReviews((prev) =>
          append ? [...prev, ...(data.data || [])] : data.data || []
        );
      } catch {
        const msg = "Could not load reviews right now. Please try again.";
        if (append) {
          setLoadMoreError(msg);
        } else {
          setError(msg);
        }
      } finally {
        if (append) {
          setLoadingMore(false);
        } else {
          setLoading(false);
        }
      }
    },
    [farmerId, pageSize]
  );

  useEffect(() => {
    if (!farmerId) return;
    fetchReviews(1, false);
  }, [farmerId, fetchReviews]);

  const hasMore = pagination.page < pagination.totalPages;

  return (
    <div className="card reviews-section">
      <div className="reviews-header">
        <h2>{title}</h2>
        {!loading && !error && (
          <div>
            {summary.ratingCount > 0 ? (
              <span className="rating-label">
                ★ {Number(summary.averageRating).toFixed(1)} (
                {summary.ratingCount}{" "}
                {summary.ratingCount === 1 ? "review" : "reviews"})
              </span>
            ) : (
              <span className="rating-new">New farmer</span>
            )}
          </div>
        )}
      </div>

      {loading && <p className="muted">Loading reviews...</p>}

      {!loading && error && (
        <div>
          <Alert type="error" message={error} />
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => fetchReviews(1, false)}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && reviews.length === 0 && (
        <p className="muted reviews-empty">
          No reviews yet. Be the first buyer to rate this farmer after delivery.
        </p>
      )}

      {!loading && !error && reviews.length > 0 && (
        <>
          <ul className="reviews-list">
            {reviews.map((review) => (
              <li key={review._id} className="review-card">
                <div className="review-card-top">
                  <div className="review-buyer-meta">
                    <strong>{review.buyerName}</strong>
                    <span
                      className="rating-stars review-stars"
                      aria-label={`${review.score} out of 5 stars`}
                    >
                      {"★".repeat(review.score)}
                      {"☆".repeat(5 - review.score)}
                    </span>
                    <span className="muted review-score-num">
                      {review.score} / 5
                    </span>
                  </div>
                  <span className="muted field-hint">
                    {formatDateIN(review.createdAt)}
                  </span>
                </div>
                {review.comment ? (
                  <p className="review-comment">{review.comment}</p>
                ) : (
                  <p className="muted review-comment">No written comment.</p>
                )}
              </li>
            ))}
          </ul>

          {loadMoreError && (
            <Alert
              type="error"
              message={loadMoreError}
              onClose={() => setLoadMoreError("")}
            />
          )}

          {hasMore && (
            <div className="reviews-load-more">
              <button
                type="button"
                className="btn btn-outline"
                disabled={loadingMore}
                onClick={() => fetchReviews(pagination.page + 1, true)}
              >
                {loadingMore
                  ? "Loading more..."
                  : `Load More Reviews (${pagination.total - reviews.length} remaining)`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
