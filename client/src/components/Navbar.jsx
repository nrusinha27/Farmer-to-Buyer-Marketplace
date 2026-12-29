import { useState } from "react";
import { Link, NavLink } from "react-router-dom";

// Responsive navigation bar matching docs/screens.md for guest, buyer, and farmer roles.
export default function Navbar({ role = "guest", cartCount = 0, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const brandTarget = role === "farmer" ? "/farmer/listings" : "/";
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to={brandTarget} className="brand" onClick={closeMenu}>
          FarmDirect
        </Link>

        <button
          type="button"
          className="nav-toggle"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label="Toggle navigation menu"
        >
          {menuOpen ? "Close" : "Menu"}
        </button>

        <nav className={`nav-links${menuOpen ? " open" : ""}`} aria-label="Main">
          {/* Primary role-specific links */}
          <div className="nav-group">
            {role === "guest" && (
              <NavLink to="/" end className="nav-link" onClick={closeMenu}>
                Browse Produce
              </NavLink>
            )}

            {role === "buyer" && (
              <>
                <NavLink to="/" end className="nav-link" onClick={closeMenu}>
                  Browse Produce
                </NavLink>
                <NavLink to="/orders" className="nav-link" onClick={closeMenu}>
                  My Orders
                </NavLink>
              </>
            )}

            {role === "farmer" && (
              <>
                <NavLink
                  to="/farmer/listings"
                  className="nav-link"
                  onClick={closeMenu}
                >
                  My Listings
                </NavLink>
                <NavLink
                  to="/farmer/orders"
                  className="nav-link"
                  onClick={closeMenu}
                >
                  Incoming Orders
                </NavLink>
                <NavLink to="/" end className="nav-link" onClick={closeMenu}>
                  Browse Market
                </NavLink>
              </>
            )}
          </div>

          {/* Right-side account actions */}
          <div className="nav-group">
            {role === "guest" && (
              <>
                <NavLink to="/login" className="nav-link" onClick={closeMenu}>
                  Login
                </NavLink>
                <NavLink to="/register" className="btn" onClick={closeMenu}>
                  Register
                </NavLink>
              </>
            )}

            {role === "buyer" && (
              <>
                <NavLink to="/cart" className="nav-link" onClick={closeMenu}>
                  Cart
                  <span className="badge" aria-label={`${cartCount} items in cart`}>
                    {cartCount}
                  </span>
                </NavLink>
                <NavLink to="/profile" className="nav-link" onClick={closeMenu}>
                  Profile
                </NavLink>
                <button
                  type="button"
                  className="nav-link-btn"
                  onClick={() => {
                    closeMenu();
                    if (onLogout) onLogout();
                  }}
                >
                  Logout
                </button>
              </>
            )}

            {role === "farmer" && (
              <>
                <NavLink to="/profile" className="nav-link" onClick={closeMenu}>
                  Profile
                </NavLink>
                <button
                  type="button"
                  className="nav-link-btn"
                  onClick={() => {
                    closeMenu();
                    if (onLogout) onLogout();
                  }}
                >
                  Logout
                </button>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
