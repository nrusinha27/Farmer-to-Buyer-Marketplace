import jwt from "jsonwebtoken";

// Reads the JWT secret from environment variables.
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is missing. Check server/.env");
  }
  return secret;
}

// Signs a JWT containing userId and role (expires in 7 days).
export function signToken(user) {
  return jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: "7d" }
  );
}

// Verifies a JWT signature and expiry; throws JsonWebTokenError or TokenExpiredError if invalid.
export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}
