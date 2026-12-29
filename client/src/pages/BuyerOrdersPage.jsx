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

// S-09: Buyer order history page with status filter and pagination (US-21).
export default function BuyerOrdersPage() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeStatus = (searchParams.get("status") || "").trim();
  const parsedPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const [orders, setOrders] = useState([]);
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

      const res = await fetch(`${API_BASE_URL}/orders/my?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data?.error?.message || "Could not load your orders.");
        return;
      }

      setOrders(Array.isArray(data.data) ? data.data : []);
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
          <span className="pill">S-09 · Order History</span>
          <h1>My Orders</h1>
          <p className="muted catalog-subtitle">
            Track your Cash on Delivery (₹ INR) orders from placement to
            delivery.
          </p>
        </div>
        <Link to="/" className="btn btn-outline">
          Browse Produce
        </Link>
      </div>

      {/* Status filter tabs */}
      <div className="status-tabs" role="tablist" aria-label="Filter orders by status">
        {ORDER_STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.value || "all"}
            type="button"
            role="tab"
            aria-selected={activeStatus === opt.value}
            className={`status-tab${activeStatus === opt.value ? " active" : ""}`}
            onClick={() => handleStatusChange(opt.value)}
          >
            {opt.label}
          </button>
        ))}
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
          <p className="muted">Loading your orders...</p>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="card empty-state">
          {activeStatus ? (
            <>
              <h2>No {getOrderStatusLabel(activeStatus).toLowerCase()} orders</h2>
              <p className="muted">
                You don&apos;t have any orders with status &ldquo;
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
              <h2>No orders yet</h2>
              <p className="muted">
                Once you place a Cash on Delivery order, it will appear here so
                you can track its status.
              </p>
              <Link to="/" className="btn">
                Browse Produce
              </Link>
            </>
          )}
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <>
          <div className="orders-list">
            {orders.map((order) => {
              const farmLabel =
                order.farmer?.farmName || order.farmer?.name || "Local Farmer";
              const itemCount = (order.items || []).reduce(
                (sum, item) => sum + item.quantity,
                0
              );

              return (
                <Link
                  key={order._id}
                  to={`/orders/${order._id}`}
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
                      <strong>Farm:</strong> {farmLabel}
                      {order.farmer?.locality && (
                        <span className="muted">
                          {" "}
                          ({order.farmer.locality})
                        </span>
                      )}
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
            <nav className="pagination-bar" aria-label="Orders pagination">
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
