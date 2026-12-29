import { useState } from "react";
import { BrowserRouter, Route, Routes, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import Layout from "./components/Layout.jsx";
import PlaceholderPage from "./pages/PlaceholderPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import HealthCheckPage from "./pages/HealthCheckPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import UnauthorizedPage from "./pages/UnauthorizedPage.jsx";

// Inner router component so we can access both useAuth() and useNavigate().
// TODO (US-03): Remove temporary previewRole state, add session restore and protected routes.
function AppContent() {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const [previewRole, setPreviewRole] = useState("guest");
  const [alert, setAlert] = useState(null);

  // Real logged-in user role always takes priority over the temporary dev preview bar.
  const effectiveRole = isAuthenticated ? user.role : previewRole;
  const homePath = effectiveRole === "farmer" ? "/farmer/listings" : "/";

  function handleSelectPreviewRole(nextRole) {
    if (isAuthenticated) return;
    setPreviewRole(nextRole);
    setAlert({
      type: "info",
      message: `DEV preview switched navbar to "${nextRole}" view.`,
    });
  }

  function handleLogout() {
    if (isAuthenticated) {
      logout();
      setPreviewRole("guest");
      setAlert({
        type: "info",
        message: "You have been logged out.",
      });
      navigate("/");
      return;
    }

    setPreviewRole("guest");
    setAlert({
      type: "info",
      message: "Preview logout: returned to guest navbar.",
    });
  }

  function handleRegistered(newUser) {
    setPreviewRole("guest");
    setAlert({
      type: "success",
      message: `Welcome, ${newUser.name}! Your ${newUser.role} account is ready and you are now logged in.`,
    });
  }

  function handleLoggedIn(loggedInUser) {
    setPreviewRole("guest");
    setAlert({
      type: "success",
      message: `Welcome back, ${loggedInUser.name}! Logged in as ${loggedInUser.role}.`,
    });
  }

  return (
    <Layout
      role={effectiveRole}
      isAuthenticated={isAuthenticated}
      onSelectPreviewRole={handleSelectPreviewRole}
      onLogout={handleLogout}
      alert={alert}
      onDismissAlert={() => setAlert(null)}
    >
      <Routes>
        {/* Public screens */}
        <Route
          path="/"
          element={
            <PlaceholderPage
              screenId="S-01"
              title="Browse Produce"
              story="US-10 (Sprint 2)"
              description="Paginated produce catalog with keyword search, filters, and Cash on Delivery ordering."
            />
          }
        />
        <Route
          path="/produce/:id"
          element={
            <PlaceholderPage
              screenId="S-02"
              title="Produce Detail"
              story="US-11 (Sprint 2)"
              description="Full listing details, stock count, harvest date, farmer summary, and Add to Cart."
            />
          }
        />
        <Route
          path="/farmers/:id"
          element={
            <PlaceholderPage
              screenId="S-03"
              title="Farmer Public Profile"
              story="US-15 (Sprint 5)"
              description="Public farm profile with active listings and buyer reviews."
            />
          }
        />
        <Route
          path="/register"
          element={<RegisterPage onRegistered={handleRegistered} />}
        />
        <Route
          path="/login"
          element={<LoginPage onLoggedIn={handleLoggedIn} />}
        />

        {/* Authenticated shared screen */}
        <Route
          path="/profile"
          element={
            <PlaceholderPage
              screenId="S-06"
              title="My Profile"
              story="US-04 (Sprint 1)"
              description="View and update your profile, mobile number, locality, and role-specific details."
            />
          }
        />

        {/* Buyer screens */}
        <Route
          path="/cart"
          element={
            <PlaceholderPage
              screenId="S-07"
              title="Shopping Cart"
              story="US-16 / US-17 (Sprint 3)"
              description="Review items grouped by farmer, adjust quantities, and confirm price updates."
            />
          }
        />
        <Route
          path="/checkout"
          element={
            <PlaceholderPage
              screenId="S-08"
              title="Checkout (Cash on Delivery)"
              story="US-18b (Sprint 4)"
              description="Confirm delivery address, 6-digit PIN code, and place separate COD orders per farmer."
            />
          }
        />
        <Route
          path="/orders"
          element={
            <PlaceholderPage
              screenId="S-09"
              title="My Orders"
              story="US-21 (Sprint 4)"
              description="View past and active orders with status filters."
            />
          }
        />
        <Route
          path="/orders/:id"
          element={
            <PlaceholderPage
              screenId="S-10"
              title="Order Detail & Tracking"
              story="US-21 / US-22 / US-24 (Sprints 4-5)"
              description="Track order status timeline, cancel pending orders, or rate delivered orders."
            />
          }
        />

        {/* Farmer screens */}
        <Route
          path="/farmer/listings"
          element={
            <PlaceholderPage
              screenId="S-11"
              title="My Produce Listings"
              story="US-06 / US-08 (Sprint 2)"
              description="Manage your produce stock, availability toggles, edits, and deletions."
            />
          }
        />
        <Route
          path="/farmer/listings/new"
          element={
            <PlaceholderPage
              screenId="S-12"
              title="Add Produce Listing"
              story="US-05 (Sprint 2)"
              description="Create a new produce listing with price in ₹, unit, and whole-number stock."
            />
          }
        />
        <Route
          path="/farmer/listings/:id/edit"
          element={
            <PlaceholderPage
              screenId="S-12"
              title="Edit Produce Listing"
              story="US-07 (Sprint 2)"
              description="Update produce details, price, or available quantity."
            />
          }
        />
        <Route
          path="/farmer/orders"
          element={
            <PlaceholderPage
              screenId="S-13"
              title="Incoming Orders"
              story="US-19 (Sprint 4)"
              description="Review incoming Cash on Delivery orders filtered by status."
            />
          }
        />
        <Route
          path="/farmer/orders/:id"
          element={
            <PlaceholderPage
              screenId="S-14"
              title="Farmer Order Detail"
              story="US-20 / US-23 (Sprint 4)"
              description="Accept or reject pending orders and update delivery status."
            />
          }
        />

        {/* Development-only health check page */}
        {import.meta.env.DEV && (
          <Route path="/dev/health" element={<HealthCheckPage />} />
        )}

        {/* System / fallback screens */}
        <Route
          path="/unauthorized"
          element={<UnauthorizedPage homePath={homePath} />}
        />
        <Route path="*" element={<NotFoundPage homePath={homePath} />} />
      </Routes>
    </Layout>
  );
}

// Main app entry wrapping the router with AuthProvider.
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  );
}
