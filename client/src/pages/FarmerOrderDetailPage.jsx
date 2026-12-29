import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import RejectOrderModal from "../components/RejectOrderModal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatDateIN, formatINR } from "../utils/format.js";
import {
  getOrderStatusClass,
  getOrderStatusLabel,
} from "../utils/orderStatus.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// S-14: Farmer order detail page using GET /api/orders/:id (US-19),
// Accept / Reject actions for pending orders (US-20),
// and delivery status transitions (US-23: accepted -> out_for_delivery -> delivered).
// Buyer cancel (US-22) and ratings (US-24) belong to Sprint 5.
export default function FarmerOrderDetailPage() {
  const { id } = useParams();
  const { token } = useAuth();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState(null);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(""); // "" | "accept" | "reject" | "out_for_delivery" | "delivered"
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [deliverConfirmOpen, setDeliverConfirmOpen] = useState(false);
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

  async function handleAccept() {
    setActionLoading("accept");
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${id}/accept`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        const message =
          data?.error?.message || "Could not accept this order. Please retry.";
        setFeedback({ type: "error", message });
        if (res.status === 409) {
          await fetchOrder({ silent: true });
        }
        return;
      }

      setOrder(data.order);
      setFeedback({
        type: "success",
        message: "Order accepted. The buyer can now see the updated status.",
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setActionLoading("");
    }
  }

  async function handleStatusUpdate(nextStatus) {
    setActionLoading(nextStatus);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();

      if (!res.ok) {
        setDeliverConfirmOpen(false);
        const message =
          data?.error?.message ||
          "Could not update order status. Please retry.";
        setFeedback({ type: "error", message });
        if (res.status === 409) {
          await fetchOrder({ silent: true });
        }
        return;
      }

      setDeliverConfirmOpen(false);
      setOrder(data.order);
      setFeedback({
        type: "success",
        message:
          nextStatus === "out_for_delivery"
            ? "Order marked as Out for Delivery."
            : "Order marked as Delivered (COD Collected).",
      });
    } catch {
      setDeliverConfirmOpen(false);
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setActionLoading("");
    }
  }

  async function handleRejectConfirm(rejectionReason) {
    setActionLoading("reject");
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${id}/reject`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rejectionReason }),
      });
      const data = await res.json();

      if (!res.ok) {
        setRejectModalOpen(false);
        const message =
          data?.error?.message || "Could not reject this order. Please retry.";
        setFeedback({ type: "error", message });
        if (res.status === 409) {
          await fetchOrder({ silent: true });
        }
        return;
      }

      setRejectModalOpen(false);
      setOrder(data.order);
      if (data.warning) {
        setFeedback({ type: "warning", message: data.warning });
      } else {
        setFeedback({
          type: "success",
          message:
            "Order rejected and ordered stock has been restored to your listings.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setActionLoading("");
    }
  }

  async function handleStatusUpdate(nextStatus) {
    setActionLoading(nextStatus);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();

      if (!res.ok) {
        setDeliverConfirmOpen(false);
        const message =
          data?.error?.message ||
          "Could not update order status. Please retry.";
        setFeedback({ type: "error", message });
        if (res.status === 409) {
          await fetchOrder({ silent: true });
        }
        return;
      }

      setDeliverConfirmOpen(false);
      setOrder(data.order);
      setFeedback({
        type: "success",
        message:
          nextStatus === "out_for_delivery"
            ? "Order marked as Out for Delivery."
            : "Order marked as Delivered (COD Collected).",
      });
    } catch {
      setDeliverConfirmOpen(false);
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setActionLoading("");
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
        <span className="pill">S-14 · Farmer Order Detail</span>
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
          <Link to="/farmer/orders" className="btn">
            Back to Incoming Orders
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="detail-breadcrumb">
        <Link to="/farmer/orders">&larr; Back to Incoming Orders</Link>
      </div>

      <div className="card">
        <div className="page-header order-detail-header">
          <div>
            <span className="pill">S-14 · Incoming Order Detail</span>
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
              This order is waiting for your decision. Rejecting restores the
              ordered stock automatically.
            </p>
            <div className="actions-row order-action-buttons">
              <button
                type="button"
                className="btn"
                onClick={handleAccept}
                disabled={Boolean(actionLoading)}
              >
                {actionLoading === "accept" ? "Accepting..." : "Accept Order"}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setRejectModalOpen(true)}
                disabled={Boolean(actionLoading)}
              >
                {actionLoading === "reject" ? "Rejecting..." : "Reject Order"}
              </button>
            </div>
          </div>
        )}

        {order.status === "accepted" && (
          <div className="order-action-bar">
            <p className="muted order-action-note">
              This order is accepted and ready for dispatch.
            </p>
            <div className="actions-row order-action-buttons">
              <button
                type="button"
                className="btn"
                onClick={() => handleStatusUpdate("out_for_delivery")}
                disabled={Boolean(actionLoading)}
              >
                {actionLoading === "out_for_delivery"
                  ? "Updating..."
                  : "Mark Out for Delivery"}
              </button>
            </div>
          </div>
        )}

        {order.status === "out_for_delivery" && (
          <div className="order-action-bar">
            <p className="muted order-action-note">
              Collect {formatINR(order.totalAmount)} in cash upon delivery
              before marking this order delivered.
            </p>
            <div className="actions-row order-action-buttons">
              <button
                type="button"
                className="btn"
                onClick={() => setDeliverConfirmOpen(true)}
                disabled={Boolean(actionLoading)}
              >
                {actionLoading === "delivered"
                  ? "Updating..."
                  : "Mark Delivered (COD Collected)"}
              </button>
            </div>
          </div>
        )}

        {order.status === "rejected" && (
          <Alert
            type="error"
            message={`This order was rejected.${order.rejectionReason ? ` Reason: ${order.rejectionReason}` : ""}`}
          />
        )}

        {order.status === "cancelled" && (
          <Alert
            type="warning"
            message="This order was cancelled by the buyer."
          />
        )}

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
                    Total to collect on delivery (COD)
                  </td>
                  <td className="table-total-value">
                    {formatINR(order.totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Buyer & delivery details */}
        <div className="order-info-grid">
          <div className="info-box">
            <h3>Buyer Contact</h3>
            <p className="info-line">
              <strong>{order.buyer?.name || "Buyer"}</strong>
            </p>
            {order.buyer?.locality && (
              <p className="info-line">{order.buyer.locality}</p>
            )}
            {order.buyer?.phone && (
              <p className="info-line">
                <strong>Mobile:</strong> {order.buyer.phone}
              </p>
            )}
          </div>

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
        </div>

        {/* Status history log */}
        <div className="detail-section timeline-section">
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
      </div>

      <RejectOrderModal
        open={rejectModalOpen}
        orderNumber={order.orderNumber}
        loading={actionLoading === "reject"}
        onConfirm={handleRejectConfirm}
        onCancel={() => {
          if (!actionLoading) setRejectModalOpen(false);
        }}
      />

      <ConfirmDialog
        open={deliverConfirmOpen}
        title="Confirm Delivery (COD Collected)"
        message={`Confirm that order ${order.orderNumber} has been handed over to the buyer and ${formatINR(order.totalAmount)} has been collected in cash.`}
        confirmLabel="Yes, Mark Delivered"
        cancelLabel="Cancel"
        variant="primary"
        loading={actionLoading === "delivered"}
        onConfirm={() => handleStatusUpdate("delivered")}
        onCancel={() => {
          if (!actionLoading) setDeliverConfirmOpen(false);
        }}
      />
    </section>
  );
}
