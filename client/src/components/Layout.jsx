import { Link } from "react-router-dom";
import Navbar from "./Navbar.jsx";
import Footer from "./Footer.jsx";
import Alert from "./Alert.jsx";

// Shared page shell wrapping Navbar, alert banner, main content, Footer, and a dev-only health link.
export default function Layout({
  role,
  cartCount = 0,
  onLogout,
  alert,
  onDismissAlert,
  children,
}) {
  return (
    <div className="app-shell">
      <Navbar role={role} cartCount={cartCount} onLogout={onLogout} />

      {/* Development-only link to /dev/health (excluded from production builds). */}
      {import.meta.env.DEV && (
        <div className="dev-bar">
          <div className="container dev-bar-inner">
            <span>
              <strong>DEV ONLY</strong> — Local tooling:
            </span>
            <Link to="/dev/health" className="dev-chip">
              Health Check
            </Link>
          </div>
        </div>
      )}

      <main className="main-content">
        <div className="container">
          {alert && (
            <Alert
              type={alert.type}
              message={alert.message}
              onClose={onDismissAlert}
            />
          )}
          {children}
        </div>
      </main>

      <Footer />
    </div>
  );
}
