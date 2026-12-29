import { useEffect, useState } from "react";

const MAX_COMMENT_LENGTH = 500;
const SCORE_LABELS = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

// M-01: Modal allowing a buyer to rate a delivered order from 1 to 5 stars with optional comment (US-24).
export default function RatingModal({
  open,
  orderNumber,
  farmName,
  loading = false,
  onConfirm,
  onCancel,
}) {
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  // Reset form state whenever the dialog is opened.
  useEffect(() => {
    if (open) {
      setScore(0);
      setComment("");
      setError("");
    }
  }, [open]);

  // Allow closing with the Escape key unless a request is currently in flight.
  useEffect(() => {
    if (!open) return undefined;

    function handleKeyDown(e) {
      if (e.key === "Escape" && !loading && onCancel) {
        onCancel();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const trimmedCommentLength = comment.trim().length;

  function handleSubmit(e) {
    e.preventDefault();
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      setError("Please select a star rating from 1 to 5.");
      return;
    }
    if (trimmedCommentLength > MAX_COMMENT_LENGTH) {
      setError(`Comment must be at most ${MAX_COMMENT_LENGTH} characters.`);
      return;
    }
    setError("");
    onConfirm({ score, comment: comment.trim() });
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading && onCancel) {
          onCancel();
        }
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rating-modal-title"
      >
        <h2 id="rating-modal-title">Rate Order {orderNumber}</h2>
        <p className="muted">
          Share your experience with <strong>{farmName}</strong>. Ratings are
          final once submitted.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group rating-form-group">
            <span className="form-label">Your Rating *</span>
            <div className="star-picker" role="group" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((value) => {
                const active = value <= score;
                return (
                  <button
                    key={value}
                    type="button"
                    className={`star-btn${active ? " active" : ""}`}
                    aria-label={`${value} ${value === 1 ? "star" : "stars"} - ${SCORE_LABELS[value]}`}
                    aria-pressed={score === value}
                    autoFocus={value === 1}
                    disabled={loading}
                    onClick={() => {
                      setScore(value);
                      if (error && trimmedCommentLength <= MAX_COMMENT_LENGTH) {
                        setError("");
                      }
                    }}
                  >
                    ★
                  </button>
                );
              })}
              <span className="star-picker-label">
                {score > 0
                  ? `${score} / 5 — ${SCORE_LABELS[score]}`
                  : "Select 1 to 5 stars"}
              </span>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="rating-comment" className="form-label">
              Review comment (optional)
            </label>
            <textarea
              id="rating-comment"
              className={`textarea${trimmedCommentLength > MAX_COMMENT_LENGTH ? " input-error" : ""}`}
              rows={3}
              placeholder="e.g. Very fresh tomatoes and arrived right on time!"
              value={comment}
              disabled={loading}
              onChange={(e) => {
                setComment(e.target.value);
                if (
                  error &&
                  score >= 1 &&
                  e.target.value.trim().length <= MAX_COMMENT_LENGTH
                ) {
                  setError("");
                }
              }}
            />
            <div className="modal-field-meta">
              <span className={error ? "field-error" : "field-hint"}>
                {error || "Shown publicly on the farmer's profile."}
              </span>
              <span
                className={
                  trimmedCommentLength > MAX_COMMENT_LENGTH
                    ? "field-error"
                    : "field-hint"
                }
              >
                {trimmedCommentLength} / {MAX_COMMENT_LENGTH}
              </span>
            </div>
          </div>

          <div className="modal-actions modal-actions-spaced">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onCancel}
              disabled={loading}
            >
              Cancel
            </button>
            <button type="submit" className="btn" disabled={loading}>
              {loading ? "Submitting..." : "Submit Rating"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
