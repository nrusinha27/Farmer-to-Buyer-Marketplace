import { useState } from "react";
import { BrowserRouter, Route, Routes, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import GuestRoute from "./components/GuestRoute.jsx";
import PlaceholderPage from "./pages/PlaceholderPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import CreateListingPage from "./pages/CreateListingPage.jsx";
import HealthCheckPage from "./pages/HealthCheckPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import UnauthorizedPage from "./pages/UnauthorizedPage.jsx";

// Inner router component with access to AuthContext and navigation.
function AppContent() {
  const navigate = useNavigate();
  const { user, isAuthenticated, sessionError, clearSessionError, logout } =
    useAuth();
  const [alert, setAlert] = useState(null);

  const role = isAuthenticated ? user.role : "guest";
  const homePath = role === "farmer" ? "/farmer/listings" : "/";

  function handleLogout() {
    logout();
    setAlert({
      type: "info",
      message: "You have been logged out.",
    });
    navigate("/");
  }

  function handleRegistered(newUser) {
    setAlert({
      type: "success",
      message: `Welcome, ${newUser.name}! Your ${newUser.role} account is ready and you are now logged in.`,
    });
  }

  function handleLoggedIn(loggedInUser) {
    setAlert({
      type: "success",
      message: `Welcome back, ${loggedInUser.name}! Logged in as ${loggedInUser.role}.`,
    });
  }

  function handleListingCreated(listing) {
    setAlert({
      type: "success",
      message: `Produce listing "${listing.name}" created (₹${listing.pricePerUnit}/${listing.unit}, stock: ${listing.quantityAvailable}).`,
    });
  }

  // Show session restoration errors (expired token or temporary offline warning) if no newer alert is active.
  const activeAlert =
    alert || (sessionError ? { type: "warning", message: sessionError } : null);

  function handleDismissAlert() {
    if (alert) {
      setAlert(null);
    } else if (sessionError) {
      clearSessionError();
    }
  }

  return (
    <Layout
      role={role}
      onLogout={handleLogout}
      alert={activeAlert}
      onDismissAlert={handleDismissAlert}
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

        {/* Guest-only screens (redirect logged-in users away) */}
        <Route
          path="/register"
          element={
            <GuestRoute>
              <RegisterPage onRegistered={handleRegistered} />
            </GuestRoute>
          }
        />
        <Route
          path="/login"
          element={
            <GuestRoute>
              <LoginPage onLoggedIn={handleLoggedIn} />
            </GuestRoute>
          }
        />

        {/* Authenticated shared screen (buyer or farmer) */}
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

        {/* Buyer-only screens */}
        <Route
          path="/cart"
          element={
            <ProtectedRoute allowedRoles={["buyer"]}>
              <PlaceholderPage
                screenId="S-07"
                title="Shopping Cart"
                story="US-16 / US-17 (Sprint 3)"
                description="Review items grouped by farmer, adjust quantities, and confirm price updates."
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute allowedRoles={["buyer"]}>
              <PlaceholderPage
                screenId="S-08"
                title="Checkout (Cash on Delivery)"
                story="US-18b (Sprint 4)"
                description="Confirm delivery address, 6-digit PIN code, and place separate COD orders per farmer."
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute allowedRoles={["buyer"]}>
              <PlaceholderPage
                screenId="S-09"
                title="My Orders"
                story="US-21 (Sprint 4)"
                description="View past and active orders with status filters."
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/:id"
          element={
            <ProtectedRoute allowedRoles={["buyer"]}>
              <PlaceholderPage
                screenId="S-10"
                title="Order Detail & Tracking"
                story="US-21 / US-22 / US-24 (Sprints 4-5)"
                description="Track order status timeline, cancel pending orders, or rate delivered orders."
              />
            </ProtectedRoute>
          }
        />

        {/* Farmer-only screens */}
        <Route
          path="/farmer/listings"
          element={
            <ProtectedRoute allowedRoles={["farmer"]}>
              <PlaceholderPage
                screenId="S-11"
                title="My Produce Listings"
                story="US-06 / US-08 (Sprint 2)"
                description="Manage your produce stock, availability toggles, edits, and deletions."
                actionTo="/farmer/listings/new"
                actionLabel="Add Produce"
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/farmer/listings/new"
          element={
            <ProtectedRoute allowedRoles={["farmer"]}>
              <CreateListingPage onListingCreated={handleListingCreated} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/farmer/listings/:id/edit"
          element={
            <ProtectedRoute allowedRoles={["farmer"]}>
              <PlaceholderPage
                screenId="S-12"
                title="Edit Produce Listing"
                story="US-07 (Sprint 2)"
                description="Update produce details, price, or available quantity."
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/farmer/orders"
          element={
            <ProtectedRoute allowedRoles={["farmer"]}>
              <PlaceholderPage
                screenId="S-13"
                title="Incoming Orders"
                story="US-19 (Sprint 4)"
                description="Review incoming Cash on Delivery orders filtered by status."
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/farmer/orders/:id"
          element={
            <ProtectedRoute allowedRoles={["farmer"]}>
              <PlaceholderPage
                screenId="S-14"
                title="Farmer Order Detail"
                story="US-20 / US-23 (Sprint 4)"
                description="Accept or reject pending orders and update delivery status."
              />
            </ProtectedRoute>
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
