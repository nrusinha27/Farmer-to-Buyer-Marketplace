import { Link } from "react-router-dom";
import Navbar from "./Navbar.jsx";
import Footer from "./Footer.jsx";
import Alert from "./Alert.jsx";

// Shared page shell wrapping Navbar, optional dev role preview bar, alert banner, content, and Footer.
export default function Layout({
  role,
  onSelectPreviewRole,
  onLogout,
  alert,
  onDismissAlert,
  children,
}) {
  return (
    <div className="app-shell">
      <Navbar role={role} cartCount={0} onLogout={onLogout} />

      {/* TODO (US-03): Remove this temporary development-only role preview bar once AuthContext exists. */}
      {import.meta.env.DEV && (
        <div className="dev-bar">
          <div className="container dev-bar-inner">
            <span>
              <strong>DEV ONLY</strong> — Preview navbar role (removed in US-03):
            </span>
            <div className="dev-role-buttons">
              {["guest", "buyer", "farmer"].map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`dev-chip${role === option ? " active" : ""}`}
                  onClick={() => onSelectPreviewRole(option)}
                >
                  {option}
                </button>
              ))}
              <Link to="/dev/health" className="dev-chip">
                Health Check
              </Link>
            </div>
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
