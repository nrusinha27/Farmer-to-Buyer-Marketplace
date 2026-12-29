import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { formatINR } from "../utils/format.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const PIN_CODE_REGEX = /^\d{6}$/;

// S-08: Cash on Delivery checkout page (US-18b).
// Order history & detail pages belong to US-21.
export default function CheckoutPage() {
  const { token, user } = useAuth();
  const { cart, applyCart, refreshCart } = useCart();

  const [loadingCart, setLoadingCart] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Pre-fill delivery address and PIN code from buyer profile.
  const [deliveryAddress, setDeliveryAddress] = useState(
    user?.defaultAddress || ""
  );
  const [deliveryPinCode, setDeliveryPinCode] = useState(
    user?.defaultPinCode || ""
  );
  const [notes, setNotes] = useState("");

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [isConflictError, setIsConflictError] = useState(false);
  const [isNetworkWarning, setIsNetworkWarning] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Kept in local state so confirmation stays visible even after the cart is cleared!
  const [confirmedOrders, setConfirmedOrders] = useState(null);
  const [farmerLabelById, setFarmerLabelById] = useState({});

  const fetchFreshCart = useCallback(async () => {
    setLoadingCart(true);
    setLoadError("");
    try {
      const res = await fetch(`${API_BASE_URL}/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        setLoadError(data?.error?.message || "Could not load your cart.");
        return;
      }

      applyCart(data.cart);
    } catch {
      setLoadError("Could not reach the backend server. Please try again.");
    } finally {
      setLoadingCart(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!confirmedOrders) {
      fetchFreshCart();
    }
  }, [confirmedOrders, fetchFreshCart]);

  // Confirmation view persists even though the cart is now empty.
  if (confirmedOrders) {
    const confirmedTotal = confirmedOrders.reduce(
      (sum, order) => sum + Number(order.totalAmount || 0),
      0
    );

    return (
      <section className="card form-card checkout-confirmation">
        <span className="pill">S-08 · Order Confirmed</span>
        <h1>Thank you! Your order has been placed.</h1>
        <p className="muted">
          We created <strong>{confirmedOrders.length}</strong> Cash on Delivery
          order{confirmedOrders.length === 1 ? "" : "s"} (one per farmer).
          Please keep cash ready upon delivery.
        </p>

        <Alert
          type="success"
          message="Payment Method: Cash on Delivery (COD) — pay each farmer in cash upon delivery."
        />

        <div className="confirmed-orders-list">
          {confirmedOrders.map((order) => (
            <div key={order._id || order.orderNumber} className="confirmed-order-row">
              <div>
                <div className="confirmed-order-number">
                  {order.orderNumber}
                </div>
                <div className="field-hint">
                  {farmerLabelById[order.farmerId] || "Local Farmer"} ·{" "}
                  {order.items?.length || 0} item
                  {(order.items?.length || 0) === 1 ? "" : "s"} · Status:{" "}
                  <strong>{order.status}</strong>
                </div>
              </div>
              <strong className="confirmed-order-total">
                {formatINR(order.totalAmount)}
              </strong>
            </div>
          ))}
        </div>

        <div className="summary-row summary-total">
          <span>Grand Total (COD)</span>
          <strong>{formatINR(confirmedTotal)}</strong>
        </div>

        <div className="actions-row">
          <Link to="/orders" className="btn">
            View My Orders
          </Link>
          <Link to="/" className="btn btn-outline">
            Continue Browsing
          </Link>
        </div>
      </section>
    );
  }

  if (loadingCart) {
    return (
      <section className="card">
        <p className="muted">Loading checkout summary...</p>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="card">
        <Alert type="error" message={loadError} />
        <div className="actions-row">
          <button
            type="button"
            className="btn btn-outline"
            onClick={fetchFreshCart}
          >
            Retry
          </button>
          <Link to="/cart" className="btn btn-outline">
            Back to Cart
          </Link>
        </div>
      </section>
    );
  }

  const isEmpty = !cart || (cart.items || []).length === 0;
  const hasWarnings = Boolean(cart?.hasWarnings);

  // Redirect back to /cart when the cart is empty or has unresolved warnings.
  // Keep user on page if a conflict/network warning is currently being shown so they can read it.
  if (!isConflictError && !isNetworkWarning && (isEmpty || hasWarnings)) {
    return <Navigate to="/cart" replace />;
  }

  const groups = (cart?.groupsByFarmer || []).filter((g) => Boolean(g.farmer));
  const totalOrders = groups.length;
  const grandTotal = cart?.grandTotal ?? 0;

  function validateClient() {
    const errors = {};
    const addr = deliveryAddress.trim();
    const pin = deliveryPinCode.trim();
    const noteText = notes.trim();

    if (!addr) {
      errors.deliveryAddress = "Delivery address is required";
    } else if (addr.length < 5) {
      errors.deliveryAddress = "Delivery address must be at least 5 characters";
    } else if (addr.length > 300) {
      errors.deliveryAddress = "Delivery address must be at most 300 characters";
    }

    if (!pin) {
      errors.deliveryPinCode = "6-digit PIN code is required";
    } else if (!PIN_CODE_REGEX.test(pin)) {
      errors.deliveryPinCode = "PIN code must be exactly 6 digits";
    }

    if (noteText.length > 300) {
      errors.notes = "Notes must be at most 300 characters";
    }

    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError("");
    setIsConflictError(false);
    setIsNetworkWarning(false);

    const errors = validateClient();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    // Save farmer display labels before clearing the cart on success.
    const labelMap = {};
    for (const group of groups) {
      if (group.farmer) {
        labelMap[group.farmer._id] =
          group.farmer.farmName || group.farmer.name;
      }
    }

    try {
      const res = await fetch(`${API_BASE_URL}/orders/checkout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          deliveryAddress: deliveryAddress.trim(),
          deliveryPinCode: deliveryPinCode.trim(),
          notes: notes.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 409) {
          setIsConflictError(true);
          const details = data?.error?.details || [];
          const detailMsg =
            details.length > 0
              ? ` (${details.map((d) => d.message).join("; ")})`
              : "";
          setSubmitError(
            `${data?.error?.message || "Your cart needs attention before checkout."}${detailMsg}`
          );
          // Refresh cart so /cart has the latest warnings when the buyer returns.
          await refreshCart();
          return;
        }

        const apiDetails = data?.error?.details || [];
        if (apiDetails.length > 0) {
          const mapped = {};
          for (const item of apiDetails) {
            if (item.field) mapped[item.field] = item.message;
          }
          setFieldErrors(mapped);
        }
        setSubmitError(data?.error?.message || "Could not place your order.");
        return;
      }

      // Store confirmation FIRST, then clear global cart state & navbar badge.
      setFarmerLabelById(labelMap);
      setConfirmedOrders(Array.isArray(data.orders) ? data.orders : []);
      applyCart({
        items: [],
        groupsByFarmer: [],
        totalItems: 0,
        grandTotal: 0,
        hasWarnings: false,
      });
    } catch {
      // Network error: the server may or may not have created the orders.
      setIsNetworkWarning(true);
      setSubmitError(
        "A network error occurred while placing your order. Your cart has been reloaded — please check My Orders before retrying so you do not place duplicate orders."
      );
      await refreshCart();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="pill">S-08 · Cash on Delivery</span>
          <h1>Checkout</h1>
          <p className="muted catalog-subtitle">
            This checkout will create <strong>{totalOrders}</strong> separate
            order{totalOrders === 1 ? "" : "s"} (one per farmer).
          </p>
        </div>
        <Link to="/cart" className="btn btn-outline">
          Back to Cart
        </Link>
      </div>

      {submitError && (
        <div className="card checkout-alert-card">
          <Alert
            type={isNetworkWarning ? "warning" : "error"}
            message={submitError}
          />
          <div className="actions-row">
            {isConflictError && (
              <Link to="/cart" className="btn">
                Return to Cart to Resolve
              </Link>
            )}
            {isNetworkWarning && (
              <>
                <Link to="/orders" className="btn">
                  Check My Orders
                </Link>
                <Link to="/cart" className="btn btn-outline">
                  Return to Cart
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      <div className="checkout-layout">
        {/* Delivery form */}
        <form className="card form-grid" onSubmit={handleSubmit} noValidate>
          <h2>Delivery Details</h2>

          <div className="cod-notice">
            <strong>Payment Method: Cash on Delivery (COD)</strong>
            <p className="muted">
              No online payment is required — pay each farmer in cash (₹ INR)
              upon delivery.
            </p>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="deliveryAddress">
              Delivery Address *
            </label>
            <textarea
              id="deliveryAddress"
              name="deliveryAddress"
              rows={3}
              maxLength={300}
              className={`textarea${fieldErrors.deliveryAddress ? " input-error" : ""}`}
              aria-invalid={Boolean(fieldErrors.deliveryAddress)}
              value={deliveryAddress}
              onChange={(e) => {
                setDeliveryAddress(e.target.value);
                if (fieldErrors.deliveryAddress) {
                  setFieldErrors((prev) => ({ ...prev, deliveryAddress: "" }));
                }
              }}
              placeholder="Flat, building, street, landmark, area"
              disabled={submitting}
            />
            {fieldErrors.deliveryAddress && (
              <span className="field-error">{fieldErrors.deliveryAddress}</span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="deliveryPinCode">
              6-Digit Indian PIN Code *
            </label>
            <input
              id="deliveryPinCode"
              name="deliveryPinCode"
              type="text"
              inputMode="numeric"
              maxLength={6}
              className={`input${fieldErrors.deliveryPinCode ? " input-error" : ""}`}
              aria-invalid={Boolean(fieldErrors.deliveryPinCode)}
              value={deliveryPinCode}
              onChange={(e) => {
                setDeliveryPinCode(e.target.value);
                if (fieldErrors.deliveryPinCode) {
                  setFieldErrors((prev) => ({ ...prev, deliveryPinCode: "" }));
                }
              }}
              placeholder="e.g. 411057"
              disabled={submitting}
            />
            {fieldErrors.deliveryPinCode && (
              <span className="field-error">{fieldErrors.deliveryPinCode}</span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="notes">
              Delivery Notes (optional)
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={2}
              maxLength={300}
              className={`textarea${fieldErrors.notes ? " input-error" : ""}`}
              aria-invalid={Boolean(fieldErrors.notes)}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (fieldErrors.notes) {
                  setFieldErrors((prev) => ({ ...prev, notes: "" }));
                }
              }}
              placeholder="e.g. Please call 10 mins before delivery."
              disabled={submitting}
            />
            <span className="field-hint">{notes.length}/300 characters</span>
            {fieldErrors.notes && (
              <span className="field-error">{fieldErrors.notes}</span>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-full"
            disabled={submitting || isEmpty || hasWarnings}
          >
            {submitting
              ? "Placing COD Order(s)..."
              : `Place ${totalOrders} COD Order${totalOrders === 1 ? "" : "s"} (${formatINR(grandTotal)})`}
          </button>
        </form>

        {/* Grouped order preview */}
        <aside className="card checkout-summary">
          <h2>Order Preview</h2>
          <p className="field-hint">
            {totalOrders} separate order{totalOrders === 1 ? "" : "s"} will be
            sent to the farmers below.
          </p>

          <div className="checkout-groups">
            {groups.map((group) => {
              const farmLabel = group.farmer.farmName || group.farmer.name;
              return (
                <div key={group.farmer._id} className="checkout-group">
                  <div className="checkout-group-header">
                    <strong>{farmLabel}</strong>
                    <span className="field-hint">{group.farmer.locality}</span>
                  </div>

                  <ul className="checkout-item-list">
                    {group.items.map((item) => (
                      <li key={item.produceId} className="checkout-item-row">
                        <span>
                          {item.name} × {item.quantity} {item.unit}
                        </span>
                        <span>{formatINR(item.lineTotal)}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="checkout-group-subtotal">
                    <span>Order subtotal</span>
                    <strong>{formatINR(group.subtotal)}</strong>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="summary-row summary-total">
            <span>Grand Total (COD)</span>
            <strong>{formatINR(grandTotal)}</strong>
          </div>
        </aside>
      </div>
    </section>
  );
}
