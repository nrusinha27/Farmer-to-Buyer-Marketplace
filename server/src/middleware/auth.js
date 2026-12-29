import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { verifyToken } from "../utils/jwt.js";
import { isValidObjectId } from "../utils/validate.js";

// Verifies Authorization: Bearer <token>, loads the user, and attaches req.user (US-03).
export async function auth(req, _res, next) {
  try {
    const header = req.headers.authorization || "";
    const parts = header.split(" ");

    if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1].trim()) {
      return next(
        new AppError(401, "UNAUTHORIZED", "Authentication token is required")
      );
    }

    const token = parts[1].trim();
    let payload;
    try {
      payload = verifyToken(token);
    } catch (err) {
      const message =
        err.name === "TokenExpiredError"
          ? "Session expired. Please log in again."
          : "Invalid authentication token";
      return next(new AppError(401, "UNAUTHORIZED", message));
    }

    if (!payload?.userId || !isValidObjectId(payload.userId)) {
      return next(
        new AppError(401, "UNAUTHORIZED", "Invalid authentication token")
      );
    }

    // Password hash is excluded by default on the User schema.
    const user = await User.findById(payload.userId);
    if (!user) {
      return next(
        new AppError(401, "UNAUTHORIZED", "Account no longer exists")
      );
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

// Reads Authorization: Bearer <token> if present, but never blocks unauthenticated requests (US-11).
// If the token is missing, invalid, expired, or points to a deleted user, req.user stays undefined.
export async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || "";
    const parts = header.split(" ");

    if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1].trim()) {
      return next();
    }

    let payload;
    try {
      payload = verifyToken(parts[1].trim());
    } catch {
      return next();
    }

    if (!payload?.userId || !isValidObjectId(payload.userId)) {
      return next();
    }

    const user = await User.findById(payload.userId);
    if (user) {
      req.user = user;
    }

    return next();
  } catch {
    return next();
  }
}

// Restricts an endpoint to one or more allowed roles (must run after auth middleware).
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new AppError(401, "UNAUTHORIZED", "Authentication required")
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to perform this action"
        )
      );
    }

    return next();
  };
}
