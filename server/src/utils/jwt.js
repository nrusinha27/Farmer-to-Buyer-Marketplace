import jwt from "jsonwebtoken";

// Signs a JWT for a registered user containing userId and role (expires in 7 days).
// Token verification and auth middleware are intentionally left to US-02 / US-03.
export function signToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is missing. Check server/.env");
  }

  return jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
    },
    secret,
    { expiresIn: "7d" }
  );
}
