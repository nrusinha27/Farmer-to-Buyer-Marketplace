import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../components/Alert.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { capitalize, formatINR, resolveImageUrl } from "../utils/format.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function CartThumb({ imageUrl, name, category }) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolved = resolveImageUrl(imageUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [resolved]);

  if (!resolved || imgFailed) {
    return (
      <div className="cart-thumb-placeholder" aria-hidden="true">
        <span>{category ? capitalize(category).slice(0, 3) : "N/A"}</span>
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={name}
      className="cart-thumb"
      onError={() => setImgFailed(true)}
    />
  );
}

// S-07: Buyer shopping cart grouped by farmer with warning resolution (US-17).
export default function CartPage() {
  const { token } = useAuth();
  const { cart, applyCart } = useCart();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const loadCart = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data?.error?.message || "Could not load your cart.");
        return;
      }

      applyCart(data.cart);
    } catch {
      setError("Could not reach the backend server. Please try again.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  async function updateItem(produceId, quantity, successMessage) {
    setFeedback(null);
    setBusyId(produceId);
    try {
      const res = await fetch(`${API_BASE_URL}/cart/items/${produceId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ quantity }),
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data?.error?.message || "Could not update cart item.",
        });
        // Refresh cart in case live stock/price changed further on the server.
        loadCart();
        return;
      }

      applyCart(data.cart);
      setFeedback({ type: "success", message: successMessage });
    } catch {
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function removeItem(item) {
    setFeedback(null);
    setBusyId(item.produceId);
    try {
      const res = await fetch(`${API_BASE_URL}/cart/items/${item.produceId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data?.error?.message || "Could not remove cart item.",
        });
        return;
      }

      applyCart(data.cart);
      setFeedback({
        type: "success",
        message: `"${item.name}" was removed from your cart.`,
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmClear() {
    setFeedback(null);
    setClearing(true);
    try {
      const res = await fetch(`${API_BASE_URL}/cart`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data?.error?.message || "Could not clear your cart.",
        });
        return;
      }

      applyCart(data.cart);
      setFeedback({
        type: "success",
        message: "Your cart has been cleared.",
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Could not reach the backend server. Please try again.",
      });
    } finally {
      setClearing(false);
      setConfirmClearOpen(false);
    }
  }

  const groups = cart?.groupsByFarmer || [];
  const totalItems = cart?.totalItems ?? 0;
  const grandTotal = cart?.grandTotal ?? 0;
  const hasWarnings = Boolean(cart?.hasWarnings);
  const isEmpty = !cart || (cart.items || []).length === 0;
  const checkoutDisabled = isEmpty || hasWarnings || busyId !== null || clearing;

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="pill">S-07 · Shopping Cart</span>
          <h1>Your Cart</h1>
          <p className="muted catalog-subtitle">
            Items are grouped by farmer. Checkout creates one Cash on Delivery
            (₹ INR) order per farmer.
          </p>
        </div>
        {!loading && !isEmpty && (
          <button
            type="button"
            className="btn btn-outline"
            disabled={clearing || busyId !== null}
            onClick={() => setConfirmClearOpen(true)}
          >
            Clear Cart
          </button>
        )}
      </div>

      {feedback && (
        <Alert
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {error && (
        <div className="card">
          <Alert type="error" message={error} />
          <button type="button" className="btn btn-outline" onClick={loadCart}>
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="card">
          <p className="muted">Loading your cart...</p>
        </div>
      )}

      {!loading && !error && isEmpty && (
        <div className="card empty-state">
          <h2>Your cart is empty</h2>
          <p className="muted">
            Browse fresh produce from local farmers and add items to place a
            Cash on Delivery order.
          </p>
          <Link to="/" className="btn">
            Browse Produce
          </Link>
        </div>
      )}

      {!loading && !error && !isEmpty && (
        <>
          {hasWarnings && (
            <Alert
              type="warning"
              message="One or more items in your cart need attention (price change, reduced stock, or unavailable). Please review and resolve them before proceeding to checkout."
            />
          )}

          <div className="cart-layout">
            {/* Grouped farmer cards */}
            <div className="cart-groups">
              {groups.map((group) => {
                const isUnavailableGroup = !group.farmer;
                const groupKey = group.farmer
                  ? group.farmer._id
                  : "unavailable-group";
                const farmLabel = group.farmer
                  ? group.farmer.farmName || group.farmer.name
                  : "Unavailable Items";

                return (
                  <div key={groupKey} className="card cart-group">
                    <div className="cart-group-header">
                      <div>
                        <h2 className="cart-farm-title">{farmLabel}</h2>
                        {group.farmer ? (
                          <span className="field-hint">
                            {group.farmer.locality}
                          </span>
                        ) : (
                          <span className="field-hint">
                            These listings were removed and must be deleted from
                            your cart.
                          </span>
                        )}
                      </div>
                      {!isUnavailableGroup && (
                        <div className="cart-group-subtotal">
                          <span className="field-hint">Farmer subtotal</span>
                          <strong>{formatINR(group.subtotal)}</strong>
                        </div>
                      )}
                    </div>

                    <div className="cart-items-list">
                      {group.items.map((item) => {
                        const isBusy = busyId === item.produceId;
                        const warnings = item.warnings || [];
                        const isUnavailable =
                          item.isDeleted || !item.isAvailable;
                        const isOutOfStock =
                          !isUnavailable && item.quantityAvailable <= 0;
                        const isLowStock =
                          !isUnavailable &&
                          !isOutOfStock &&
                          warnings.includes("INSUFFICIENT_STOCK");
                        const isPriceChanged =
                          !isUnavailable &&
                          !isOutOfStock &&
                          Boolean(item.priceChanged);

                        // Disable quantity controls on unavailable/OOS items AND on price-changed items
                        // so a quantity edit never silently confirms a new price!
                        const qtyDisabled =
                          isBusy ||
                          clearing ||
                          isUnavailable ||
                          isOutOfStock ||
                          isPriceChanged;

                        const confirmQty = isLowStock
                          ? item.quantityAvailable
                          : item.quantity;

                        return (
                          <div key={item.produceId} className="cart-item">
                            <div className="cart-item-main">
                              <CartThumb
                                imageUrl={item.imageUrl}
                                name={item.name}
                                category={item.category}
                              />

                              <div className="cart-item-info">
                                {item.isDeleted ? (
                                  <span className="cart-item-name">
                                    {item.name}
                                  </span>
                                ) : (
                                  <Link
                                    to={`/produce/${item.produceId}`}
                                    className="cart-item-name"
                                  >
                                    {item.name}
                                  </Link>
                                )}

                                {!item.isDeleted && (
                                  <div className="cart-item-price">
                                    {isPriceChanged ? (
                                      <>
                                        <span className="price-old">
                                          {formatINR(item.priceAtAdd)} /{" "}
                                          {item.unit}
                                        </span>{" "}
                                        <strong className="price-new">
                                          {formatINR(item.currentPrice)} /{" "}
                                          {item.unit}
                                        </strong>
                                      </>
                                    ) : (
                                      <span className="muted">
                                        {formatINR(item.currentPrice)} /{" "}
                                        {item.unit}
                                      </span>
                                    )}
                                  </div>
                                )}

                                {!isUnavailable && !isOutOfStock && (
                                  <div className="field-hint">
                                    {item.quantityAvailable} {item.unit} in
                                    stock
                                  </div>
                                )}

                                {/* Warning banners */}
                                {item.isDeleted && (
                                  <p className="cart-warning">
                                    This listing was deleted by the farmer.
                                    Remove it to continue.
                                  </p>
                                )}
                                {!item.isDeleted && !item.isAvailable && (
                                  <p className="cart-warning">
                                    This listing is currently paused by the
                                    farmer. Remove it to continue.
                                  </p>
                                )}
                                {isOutOfStock && (
                                  <p className="cart-warning">
                                    Out of stock. Remove it to continue.
                                  </p>
                                )}
                                {isLowStock && (
                                  <p className="cart-warning">
                                    Only {item.quantityAvailable} {item.unit}{" "}
                                    available (you have {item.quantity} in
                                    cart). Please lower the quantity or remove
                                    it.
                                  </p>
                                )}
                                {isPriceChanged && (
                                  <p className="cart-warning">
                                    Price changed from{" "}
                                    <strong>
                                      {formatINR(item.priceAtAdd)}
                                    </strong>{" "}
                                    to{" "}
                                    <strong>
                                      {formatINR(item.currentPrice)}
                                    </strong>{" "}
                                    per {item.unit}. Please confirm the new
                                    price to continue.
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="cart-item-controls">
                              {/* Quantity controls (disabled when price changed, unavailable, or OOS) */}
                              {!isUnavailable && !isOutOfStock && (
                                <div className="qty-controls">
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline"
                                    disabled={qtyDisabled || item.quantity <= 1}
                                    onClick={() =>
                                      updateItem(
                                        item.produceId,
                                        item.quantity - 1,
                                        `Updated "${item.name}" quantity to ${item.quantity - 1}.`
                                      )
                                    }
                                    aria-label={`Decrease quantity of ${item.name}`}
                                  >
                                    -
                                  </button>
                                  <span
                                    className="cart-qty-value"
                                    aria-label={`Quantity: ${item.quantity}`}
                                  >
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline"
                                    disabled={
                                      qtyDisabled ||
                                      item.quantity >= item.quantityAvailable
                                    }
                                    onClick={() =>
                                      updateItem(
                                        item.produceId,
                                        item.quantity + 1,
                                        `Updated "${item.name}" quantity to ${item.quantity + 1}.`
                                      )
                                    }
                                    aria-label={`Increase quantity of ${item.name}`}
                                  >
                                    +
                                  </button>
                                </div>
                              )}

                              {/* Line total */}
                              {!item.isDeleted && (
                                <div className="cart-line-total">
                                  <strong>{formatINR(item.lineTotal)}</strong>
                                </div>
                              )}

                              {/* Action buttons */}
                              <div className="cart-item-buttons">
                                {isPriceChanged && (
                                  <button
                                    type="button"
                                    className="btn btn-sm"
                                    disabled={isBusy || clearing}
                                    onClick={() =>
                                      updateItem(
                                        item.produceId,
                                        confirmQty,
                                        isLowStock
                                          ? `Confirmed new price (${formatINR(item.currentPrice)}/${item.unit}) and lowered quantity to ${confirmQty}.`
                                          : `Confirmed new price (${formatINR(item.currentPrice)}/${item.unit}) for "${item.name}".`
                                      )
                                    }
                                  >
                                    {isLowStock
                                      ? `Confirm New Price (qty ${confirmQty})`
                                      : "Confirm New Price"}
                                  </button>
                                )}

                                {!isPriceChanged && isLowStock && (
                                  <button
                                    type="button"
                                    className="btn btn-sm"
                                    disabled={isBusy || clearing}
                                    onClick={() =>
                                      updateItem(
                                        item.produceId,
                                        item.quantityAvailable,
                                        `Lowered "${item.name}" quantity to ${item.quantityAvailable}.`
                                      )
                                    }
                                  >
                                    Set to {item.quantityAvailable}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger"
                                  disabled={isBusy || clearing}
                                  onClick={() => removeItem(item)}
                                >
                                  {isBusy ? "Removing..." : "Remove"}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Summary panel */}
            <aside className="card cart-summary">
              <h2>Order Summary</h2>
              <div className="summary-row">
                <span className="muted">Total Items</span>
                <strong>{totalItems}</strong>
              </div>
              <div className="summary-row">
                <span className="muted">Farmers</span>
                <strong>
                  {groups.filter((g) => Boolean(g.farmer)).length}
                </strong>
              </div>
              <div className="summary-row summary-total">
                <span>Grand Total (COD)</span>
                <strong>{formatINR(grandTotal)}</strong>
              </div>
              <p className="field-hint">
                Cash on Delivery (₹ INR) only — pay each farmer in cash upon
                delivery.
              </p>

              {checkoutDisabled ? (
                <button type="button" className="btn btn-full" disabled>
                  Proceed to Checkout
                </button>
              ) : (
                <Link to="/checkout" className="btn btn-full">
                  Proceed to Checkout
                </Link>
              )}

              {hasWarnings && (
                <p className="field-error cart-checkout-hint">
                  Resolve all warnings above to enable checkout.
                </p>
              )}

              <Link to="/" className="btn btn-outline btn-full cart-continue">
                Continue Browsing
              </Link>
            </aside>
          </div>
        </>
      )}

      {/* M-03: Reusable confirm dialog for clearing the cart */}
      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear Your Cart?"
        message="Are you sure you want to remove all items from your cart?"
        confirmLabel="Clear Cart"
        cancelLabel="Keep Items"
        variant="danger"
        loading={clearing}
        onConfirm={handleConfirmClear}
        onCancel={() => {
          if (!clearing) setConfirmClearOpen(false);
        }}
      />
    </section>
  );
}
