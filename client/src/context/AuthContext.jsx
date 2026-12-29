import { createContext, useContext, useState } from "react";

export const TOKEN_STORAGE_KEY = "farmdirect_token";

const AuthContext = createContext(null);

// Minimal AuthContext for US-02: stores the JWT and user in memory (plus token in localStorage)
// and clears both on logout.
// TODO (US-03): Restore the session on page refresh by calling GET /api/auth/me with the stored token.
export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  function login(nextToken, nextUser) {
    setToken(nextToken);
    setUser(nextUser);
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
  }

  function logout() {
    setToken(null);
    setUser(null);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }

  const value = {
    token,
    user,
    isAuthenticated: Boolean(token && user),
    login,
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
