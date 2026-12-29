import { useEffect, useState } from "react";

const MAX_REASON_LENGTH = 300;

// M-02: Dialog allowing a farmer to reject a pending order with an optional reason (US-20).
export default function RejectOrderModal({
  open,
  orderNumber,
  loading = false,
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  // Reset form state whenever the dialog is opened.
  useEffect(() => {
    if (open) {
      setReason("");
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

  const trimmedLength = reason.trim().length;

  function handleSubmit(e) {
    e.preventDefault();
    if (trimmedLength > MAX_REASON_LENGTH) {
      setError(`Reason must be at most ${MAX_REASON_LENGTH} characters.`);
      return;
    }
    setError("");
    onConfirm(reason.trim());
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
        aria-labelledby="reject-order-title"
      >
        <h2 id="reject-order-title">Reject Order {orderNumber}</h2>
        <p className="muted">
          This will reject the order and restore the ordered stock back to your
          listings. You can optionally tell the buyer why.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="rejection-reason" className="form-label">
              Reason for rejection (optional)
            </label>
            <textarea
              id="rejection-reason"
              className={`textarea${error ? " input-error" : ""}`}
              rows={3}
              placeholder="e.g. Today's morning harvest ran short."
              value={reason}
              disabled={loading}
              aria-invalid={Boolean(error)}
              autoFocus
              onChange={(e) => {
                setReason(e.target.value);
                if (error && e.target.value.trim().length <= MAX_REASON_LENGTH) {
                  setError("");
                }
              }}
            />
            <div className="modal-field-meta">
              <span className={error ? "field-error" : "field-hint"}>
                {error || "Visible to the buyer on their order page."}
              </span>
              <span
                className={
                  trimmedLength > MAX_REASON_LENGTH
                    ? "field-error"
                    : "field-hint"
                }
              >
                {trimmedLength} / {MAX_REASON_LENGTH}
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
            <button
              type="submit"
              className="btn btn-danger"
              disabled={loading}
            >
              {loading ? "Rejecting..." : "Confirm Reject"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
