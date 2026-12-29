import bcrypt from "bcrypt";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { signToken } from "../utils/jwt.js";

const SALT_ROUNDS = 10;

// POST /api/auth/register — creates a new farmer or buyer account (US-01).
export async function register(req, res, next) {
  try {
    const email = String(req.body.email).trim().toLowerCase();

    // Explicit duplicate email check for a clear 409 response.
    const existing = await User.findOne({ email }).select("_id");
    if (existing) {
      return next(
        new AppError(
          409,
          "CONFLICT",
          "An account with this email already exists",
          [{ field: "email", message: "Email is already registered" }]
        )
      );
    }

    // Never store or log the raw password.
    const passwordHash = await bcrypt.hash(String(req.body.password), SALT_ROUNDS);
    const role = req.body.role;

    const userData = {
      name: String(req.body.name).trim(),
      email,
      passwordHash,
      role,
      phone: String(req.body.phone).trim(),
      locality: String(req.body.locality).trim(),
      // Only allow role-appropriate optional fields; rating fields always start at 0.
      farmName: role === "farmer" ? String(req.body.farmName || "").trim() : "",
      defaultAddress:
        role === "buyer" ? String(req.body.defaultAddress || "").trim() : "",
      defaultPinCode:
        role === "buyer" ? String(req.body.defaultPinCode || "").trim() : "",
    };

    const user = await User.create(userData);
    const token = signToken(user);

    return res.status(201).json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

// Generic error used for both unknown email and wrong password so we do not leak account existence.
const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";

// POST /api/auth/login — verifies email and password, returns JWT and safe user object (US-02).
export async function login(req, res, next) {
  try {
    const email = String(req.body.email).trim().toLowerCase();
    const password = String(req.body.password);

    // Explicitly select passwordHash because User schema excludes it by default.
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      return next(
        new AppError(401, "UNAUTHORIZED", INVALID_CREDENTIALS_MESSAGE)
      );
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return next(
        new AppError(401, "UNAUTHORIZED", INVALID_CREDENTIALS_MESSAGE)
      );
    }

    const token = signToken(user);

    return res.status(200).json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

// GET /api/auth/me — returns the currently authenticated user (US-03).
export async function me(req, res) {
  return res.status(200).json({
    user: req.user.toSafeJSON(),
  });
}
