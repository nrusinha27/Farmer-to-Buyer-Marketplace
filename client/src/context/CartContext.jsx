import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useAuth } from "./AuthContext.jsx";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const CartContext = createContext(null);

// Tracks the buyer's persistent cart count so the navbar badge stays accurate
// across page refreshes, logins, logouts, and Add to Cart actions (US-16).
export function CartProvider({ children }) {
  const { token, user, isAuthenticated } = useAuth();
  const [cart, setCart] = useState(null);
  const [cartCount, setCartCount] = useState(0);

  const isBuyer = isAuthenticated && user?.role === "buyer";

  const refreshCart = useCallback(async () => {
    if (!isBuyer || !token) {
      setCart(null);
      setCartCount(0);
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;

      const data = await res.json();
      setCart(data.cart || null);
      setCartCount(data.cart?.totalItems ?? 0);
    } catch {
      // Leave current badge count unchanged on temporary network errors.
    }
  }, [isBuyer, token]);

  useEffect(() => {
    if (isBuyer) {
      refreshCart();
    } else {
      // Immediately clear cart state on logout or when logged in as a farmer.
      setCart(null);
      setCartCount(0);
    }
  }, [isBuyer, refreshCart]);

  function applyCart(nextCart) {
    setCart(nextCart || null);
    setCartCount(nextCart?.totalItems ?? 0);
  }

  function clearCartState() {
    setCart(null);
    setCartCount(0);
  }

  return (
    <CartContext.Provider
      value={{ cart, cartCount, refreshCart, applyCart, clearCartState }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used inside a CartProvider");
  }
  return ctx;
}
