import { createContext, useContext, useEffect, useState } from "react";

export const TOKEN_STORAGE_KEY = "farmdirect_token";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const AuthContext = createContext(null);

// Manages JWT token, user state, and session restore across page refreshes (US-03).
export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState(null);
  // Start in loading state only when there is a stored token to verify.
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
  );
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!storedToken) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function restoreSession() {
      setLoading(true);
      setSessionError("");
      try {
        const res = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${storedToken}` },
        });

        if (cancelled) return;

        if (res.status === 401) {
          // Token is invalid, expired, or account was deleted -> clean logout.
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
          setUser(null);
          setSessionError("Your session has expired. Please log in again.");
          return;
        }

        if (!res.ok) {
          // Temporary server error (e.g. 500/503) -> KEEP stored token!
          setSessionError(
            "Unable to verify your session right now due to a server error. Please refresh later."
          );
          return;
        }

        const data = await res.json();
        setToken(storedToken);
        setUser(data.user);
      } catch {
        if (cancelled) return;
        // Temporary network error -> KEEP stored token so the user isn't logged out offline.
        setSessionError(
          "Could not reach the server to verify your session. Your login token was kept; please retry."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  function login(nextToken, nextUser) {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setSessionError("");
    setLoading(false);
  }

  function updateUser(nextUser) {
    setUser(nextUser);
  }

  function logout() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setSessionError("");
    setLoading(false);
  }

  const value = {
    token,
    user,
    loading,
    sessionError,
    clearSessionError: () => setSessionError(""),
    isAuthenticated: Boolean(token && user),
    login,
    updateUser,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
