import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import RatingModal from "../components/RatingModal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatDateIN, formatINR } from "../utils/format.js";
import {
  getOrderStatusClass,
  getOrderStatusLabel,
} from "../utils/orderStatus.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const PROGRESS_STEPS = [
  { key: "pending", label: "Placed / Pending" },
  { key: "accepted", label: "Accepted" },
  { key: "out_for_delivery", label: "Out for Delivery" },
  { key: "delivered", label: "Delivered" },
];

// S-10: Buyer order detail & status tracking page (US-21), Cancel Order (US-22), and Rate Order (US-24).
export default function OrderDetailPage() {
  const { id } = useParams();
  const { token } = useAuth();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState(null);
  const [error, setError] = useState("");
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type, message }

  const fetchOrder = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
      }
      setError("");
      setErrorStatus(null);
      try {
        const res = await fetch(`${API_BASE_URL}/orders/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();

        if (!res.ok) {
          setErrorStatus(res.status);
          setError(data?.error?.message || "Could not load order details.");
          return;
        }

        setOrder(data.order);
      } catch {
        setError("Could not reach the backend server. Please try again.");
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [id, token]
  );

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  async function handleCancelConfirm() {
    setCancelling(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${id}/cancel`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        setCancelConfirmOpen(false);
        const message =
          data?.error?.message || "Could not cancel this order. Please retry.";
        setFeedback({ type: "error", message });
        if (res.status === 409) {
          await fetchOrder({ silent: true });
        }
        return;
      }

      setCancelConfirmOpen(false);
      setOrder(data.order);
      if (data.warning) {
        setFeedback({ type: "warning", message: data.warning });
      } else {
        setFeedback({
          type: "success",
          message: "Order cancelled successfully.",
        });
      }
    } catch {
      setCancelConfirmOpen(false);
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setCancelling(false);
    }
  }

  async function handleRatingConfirm({ score, comment }) {
    setSubmittingRating(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/ratings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderId: id, score, comment }),
      });
      const data = await res.json();

      if (!res.ok) {
        setRatingModalOpen(false);
        const message =
          data?.error?.message || "Could not submit rating. Please try again.";
        setFeedback({ type: "error", message });
        if (res.status === 409) {
          await fetchOrder({ silent: true });
        }
        return;
      }

      setRatingModalOpen(false);
      setOrder((prev) =>
        prev ? { ...prev, isRated: true, rating: data.rating } : prev
      );
      if (data.warning) {
        setFeedback({ type: "warning", message: data.warning });
      } else {
        setFeedback({
          type: "success",
          message: "Thank you! Your rating has been submitted.",
        });
      }
    } catch {
      setRatingModalOpen(false);
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setSubmittingRating(false);
    }
  }

  if (loading) {
    return (
      <section className="card">
        <p className="muted">Loading order details...</p>
      </section>
    );
  }

  if (error || !order) {
    const title =
      errorStatus === 403
        ? "Access denied"
        : errorStatus === 404 || errorStatus === 400
          ? "Order not found"
          : "Could not load order";

    return (
      <section className="card empty-state">
        <span className="pill">S-10 · Order Detail</span>
        <h1>{title}</h1>
        <Alert type="error" message={error || "Order unavailable."} />
        <div className="actions-row empty-actions">
          {!errorStatus && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={fetchOrder}
            >
              Retry
            </button>
          )}
          <Link to="/orders" className="btn">
            Back to My Orders
          </Link>
        </div>
      </section>
    );
  }

  const isBranched =
    order.status === "rejected" || order.status === "cancelled";
  const currentStepIndex = PROGRESS_STEPS.findIndex(
    (step) => step.key === order.status
  );

  // Build lookup of the date each status occurred from statusHistory.
  const statusDateMap = {};
  for (const entry of order.statusHistory || []) {
    statusDateMap[entry.status] = formatDateIN(entry.updatedAt);
  }

  const farmLabel =
    order.farmer?.farmName || order.farmer?.name || "Local Farmer";

  return (
    <section>
      <div className="detail-breadcrumb">
        <Link to="/orders">&larr; Back to My Orders</Link>
      </div>

      <div className="card">
        <div className="page-header order-detail-header">
          <div>
            <span className="pill">S-10 · Order Tracking</span>
            <h1 className="order-number-heading">{order.orderNumber}</h1>
            <p className="muted catalog-subtitle">
              Placed on {formatDateIN(order.createdAt)} · Cash on Delivery (₹
              INR)
            </p>
          </div>
          <span
            className={`status-badge status-badge-lg ${getOrderStatusClass(order.status)}`}
          >
            {getOrderStatusLabel(order.status)}
          </span>
        </div>

        {feedback && (
          <Alert
            type={feedback.type}
            message={feedback.message}
            onClose={() => setFeedback(null)}
          />
        )}

        {order.status === "pending" && (
          <div className="order-action-bar">
            <p className="muted order-action-note">
              You can cancel this order while it is still pending farmer
              approval. No online payment was charged (Cash on Delivery).
            </p>
            <div className="actions-row order-action-buttons">
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setCancelConfirmOpen(true)}
                disabled={cancelling}
              >
                {cancelling ? "Cancelling..." : "Cancel Order"}
              </button>
            </div>
          </div>
        )}

        {order.status === "delivered" && !order.isRated && (
          <div className="order-action-bar">
            <p className="muted order-action-note">
              Your order has been delivered! Rate your experience with{" "}
              <strong>{farmLabel}</strong>.
            </p>
            <div className="actions-row order-action-buttons">
              <button
                type="button"
                className="btn"
                onClick={() => setRatingModalOpen(true)}
                disabled={submittingRating}
              >
                {submittingRating ? "Submitting..." : "Rate Order"}
              </button>
            </div>
          </div>
        )}

        {order.isRated && order.rating && (
          <div className="submitted-rating-card">
            <div className="submitted-rating-header">
              <span className="submitted-rating-title">Your Rating</span>
              <span className="muted">
                {formatDateIN(order.rating.createdAt)}
              </span>
            </div>
            <div className="submitted-rating-score">
              <span
                className="rating-stars"
                aria-label={`${order.rating.score} out of 5 stars`}
              >
                {"★".repeat(order.rating.score)}
                {"☆".repeat(5 - order.rating.score)}
              </span>
              <strong>{order.rating.score} / 5</strong>
            </div>
            {order.rating.comment ? (
              <p className="submitted-rating-comment">{order.rating.comment}</p>
            ) : (
              <p className="muted submitted-rating-comment">
                No written comment provided.
              </p>
            )}
          </div>
        )}

        {/* Status timeline */}
        <div className="timeline-section">
          <h2>Order Status Timeline</h2>

          {isBranched ? (
            <Alert
              type={order.status === "rejected" ? "error" : "warning"}
              message={
                order.status === "rejected"
                  ? `This order was rejected by the farmer on ${statusDateMap.rejected || formatDateIN(order.updatedAt)}.${order.rejectionReason ? ` Reason: ${order.rejectionReason}` : ""}`
                  : `This order was cancelled on ${statusDateMap.cancelled || formatDateIN(order.updatedAt)}.`
              }
            />
          ) : (
            <ol className="order-timeline">
              {PROGRESS_STEPS.map((step, idx) => {
                const isDone = idx <= currentStepIndex;
                const isCurrent = idx === currentStepIndex;
                return (
                  <li
                    key={step.key}
                    className={`timeline-step${isDone ? " done" : ""}${isCurrent ? " current" : ""}`}
                  >
                    <span className="timeline-dot" aria-hidden="true">
                      {isDone ? "✓" : idx + 1}
                    </span>
                    <div className="timeline-text">
                      <span className="timeline-label">{step.label}</span>
                      {statusDateMap[step.key] && (
                        <span className="field-hint">
                          {statusDateMap[step.key]}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Status history log */}
        <div className="detail-section">
          <h2>Status History</h2>
          <ul className="history-list">
            {(order.statusHistory || []).map((entry, index) => (
              <li key={`${entry.status}-${index}`} className="history-row">
                <span
                  className={`status-badge ${getOrderStatusClass(entry.status)}`}
                >
                  {getOrderStatusLabel(entry.status)}
                </span>
                <span className="muted">{formatDateIN(entry.updatedAt)}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Ordered items snapshot table */}
        <div className="detail-section">
          <h2>Items Ordered</h2>
          <div className="table-wrap">
            <table className="order-table">
              <thead>
                <tr>
                  <th>Produce</th>
                  <th>Qty</th>
                  <th>Unit Price</th>
                  <th>Line Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item, idx) => (
                  <tr key={`${item.produceId}-${idx}`}>
                    <td>{item.produceName}</td>
                    <td>
                      {item.quantity} {item.unit}
                    </td>
                    <td>
                      {formatINR(item.pricePerUnit)} / {item.unit}
                    </td>
                    <td>
                      <strong>{formatINR(item.lineTotal)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="table-total-label">
                    Total to pay on delivery (COD)
                  </td>
                  <td className="table-total-value">
                    {formatINR(order.totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Delivery & farmer contact */}
        <div className="order-info-grid">
          <div className="info-box">
            <h3>Delivery Details</h3>
            <p className="info-line">{order.deliveryAddress}</p>
            <p className="info-line">
              <strong>PIN Code:</strong> {order.deliveryPinCode}
            </p>
            {order.notes && (
              <p className="info-line muted">
                <strong>Notes:</strong> {order.notes}
              </p>
            )}
            <p className="info-line field-hint">
              Payment Method: Cash on Delivery (COD) only.
            </p>
          </div>

          <div className="info-box">
            <h3>Farmer Contact</h3>
            <p className="info-line">
              <strong>{farmLabel}</strong>
            </p>
            {order.farmer?.name && order.farmer.farmName && (
              <p className="info-line muted">{order.farmer.name}</p>
            )}
            {order.farmer?.locality && (
              <p className="info-line">{order.farmer.locality}</p>
            )}
            {order.farmer?.phone && (
              <p className="info-line">
                <strong>Mobile:</strong> {order.farmer.phone}
              </p>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={cancelConfirmOpen}
        title={`Cancel Order ${order.orderNumber}?`}
        message="This will cancel your pending order immediately and return the items to the farmer's stock. This action cannot be undone."
        confirmLabel="Yes, Cancel Order"
        cancelLabel="Keep Order"
        variant="danger"
        loading={cancelling}
        onConfirm={handleCancelConfirm}
        onCancel={() => {
          if (!cancelling) setCancelConfirmOpen(false);
        }}
      />

      <RatingModal
        open={ratingModalOpen}
        orderNumber={order.orderNumber}
        farmName={farmLabel}
        loading={submittingRating}
        onConfirm={handleRatingConfirm}
        onCancel={() => {
          if (!submittingRating) setRatingModalOpen(false);
        }}
      />
    </section>
  );
}
