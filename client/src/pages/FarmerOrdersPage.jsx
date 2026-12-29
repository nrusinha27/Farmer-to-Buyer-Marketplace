import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatDateIN, formatINR } from "../utils/format.js";
import {
  ORDER_STATUS_OPTIONS,
  getOrderStatusClass,
  getOrderStatusLabel,
} from "../utils/orderStatus.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const PAGE_LIMIT = 12;

// S-13: Farmer incoming orders dashboard with status tabs, pending count highlight, and pagination (US-19).
// Accept, Reject, and delivery status actions belong to US-20 and US-23.
export default function FarmerOrdersPage() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeStatus = (searchParams.get("status") || "").trim();
  const parsedPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const [orders, setOrders] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      if (activeStatus) {
        params.set("status", activeStatus);
      }

      const res = await fetch(
        `${API_BASE_URL}/orders/farmer?${params.toString()}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await res.json();

      if (!res.ok) {
        setError(data?.error?.message || "Could not load incoming orders.");
        return;
      }

      setOrders(Array.isArray(data.data) ? data.data : []);
      setPendingCount(Number(data.pendingCount || 0));
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch {
      setError("Could not reach the backend server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [token, page, activeStatus]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  function handleStatusChange(nextStatus) {
    const params = new URLSearchParams();
    if (nextStatus) {
      params.set("status", nextStatus);
    }
    params.set("page", "1");
    setSearchParams(params);
  }

  function handlePageChange(nextPage) {
    const params = new URLSearchParams();
    if (activeStatus) {
      params.set("status", activeStatus);
    }
    params.set("page", String(nextPage));
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="pill">S-13 · Incoming Orders</span>
          <h1>Incoming Orders</h1>
          <p className="muted catalog-subtitle">
            Review Cash on Delivery (₹ INR) orders placed for your farm.
          </p>
        </div>
        <Link to="/farmer/listings" className="btn btn-outline">
          My Listings
        </Link>
      </div>

      {/* Status filter tabs with highlighted pending count */}
      <div
        className="status-tabs"
        role="tablist"
        aria-label="Filter incoming orders by status"
      >
        {ORDER_STATUS_OPTIONS.map((opt) => {
          const isPendingTab = opt.value === "pending";
          const isActive = activeStatus === opt.value;
          return (
            <button
              key={opt.value || "all"}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`status-tab${isActive ? " active" : ""}${isPendingTab && pendingCount > 0 ? " status-tab-highlight" : ""}`}
              onClick={() => handleStatusChange(opt.value)}
            >
              {opt.label}
              {isPendingTab && (
                <span
                  className={`tab-count${pendingCount > 0 ? " tab-count-pending" : ""}`}
                  aria-label={`${pendingCount} pending orders`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="card">
          <Alert type="error" message={error} />
          <button
            type="button"
            className="btn btn-outline"
            onClick={fetchOrders}
          >
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="card">
          <p className="muted">Loading incoming orders...</p>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="card empty-state">
          {activeStatus ? (
            <>
              <h2>No {getOrderStatusLabel(activeStatus).toLowerCase()} orders</h2>
              <p className="muted">
                You don&apos;t have any incoming orders with status &ldquo;
                {getOrderStatusLabel(activeStatus)}&rdquo;.
              </p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => handleStatusChange("")}
              >
                Show All Orders
              </button>
            </>
          ) : (
            <>
              <h2>No incoming orders yet</h2>
              <p className="muted">
                When buyers order your produce via Cash on Delivery, their
                orders will appear here.
              </p>
              <Link to="/farmer/listings" className="btn">
                Manage My Listings
              </Link>
            </>
          )}
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <>
          <div className="orders-list">
            {orders.map((order) => {
              const buyerName = order.buyer?.name || "Buyer";
              const buyerPhone = order.buyer?.phone || "";
              const itemCount = (order.items || []).reduce(
                (sum, item) => sum + item.quantity,
                0
              );

              return (
                <Link
                  key={order._id}
                  to={`/farmer/orders/${order._id}`}
                  className="card order-card"
                >
                  <div className="order-card-top">
                    <div>
                      <div className="order-number">{order.orderNumber}</div>
                      <div className="field-hint">
                        Placed on {formatDateIN(order.createdAt)}
                      </div>
                    </div>
                    <span
                      className={`status-badge ${getOrderStatusClass(order.status)}`}
                    >
                      {getOrderStatusLabel(order.status)}
                    </span>
                  </div>

                  <div className="order-card-body">
                    <div>
                      <strong>Buyer:</strong> {buyerName}
                      {buyerPhone && (
                        <span className="muted"> · {buyerPhone}</span>
                      )}
                    </div>
                    <div>
                      <strong>Delivery:</strong>{" "}
                      {order.buyer?.locality || order.deliveryAddress} (PIN:{" "}
                      {order.deliveryPinCode})
                    </div>
                    <div>
                      <strong>Items:</strong> {itemCount} ({order.items.length}{" "}
                      line{order.items.length === 1 ? "" : "s"})
                    </div>
                    <div>
                      <strong>COD Total:</strong>{" "}
                      <span className="order-total">
                        {formatINR(order.totalAmount)}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {pagination.totalPages > 1 && (
            <nav
              className="pagination-bar"
              aria-label="Incoming orders pagination"
            >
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
                {pagination.total} orders)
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
