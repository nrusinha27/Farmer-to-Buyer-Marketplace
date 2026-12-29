import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { auth, requireRole } from "../src/middleware/auth.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-03: auth middleware, requireRole & GET /api/auth/me", () => {
  // Mount temporary role-guarded routes strictly for verifying requireRole in isolation.
  const app = createApp({
    registerRoutes(expressApp) {
      expressApp.get(
        "/api/_test/farmer-only",
        auth,
        requireRole("farmer"),
        (req, res) => res.status(200).json({ ok: true, role: req.user.role })
      );

      expressApp.get(
        "/api/_test/buyer-only",
        auth,
        requireRole("buyer"),
        (req, res) => res.status(200).json({ ok: true, role: req.user.role })
      );
    },
  });

  let buyer;
  let buyerToken;
  let farmer;
  let farmerToken;

  before(async () => {
    await connectTestDB();
    assert.ok(
      mongoose.connection.name.endsWith("_test"),
      `Refusing to clear non-test database: ${mongoose.connection.name}`
    );
  });

  beforeEach(async () => {
    assert.ok(mongoose.connection.name.endsWith("_test"));
    await User.deleteMany({});

    const buyerRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.auth@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyer = buyerRes.body.user;
    buyerToken = buyerRes.body.token;

    const farmerRes = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.auth@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
      farmName: "Patil Family Farm",
    });
    farmer = farmerRes.body.user;
    farmerToken = farmerRes.body.token;
  });

  after(async () => {
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("returns 401 when no token or malformed Authorization header is sent", async () => {
    const noTokenRes = await request(app).get("/api/auth/me");
    assert.equal(noTokenRes.status, 401);
    assert.equal(noTokenRes.body.error.code, "UNAUTHORIZED");

    const badHeaderRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", buyerToken); // missing "Bearer " prefix
    assert.equal(badHeaderRes.status, 401);
    assert.equal(badHeaderRes.body.error.code, "UNAUTHORIZED");
  });

  it("returns 401 for an invalid token", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer not-a-valid-jwt");
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHORIZED");
  });

  it("returns 401 for an expired token", async () => {
    const expiredToken = jwt.sign(
      { userId: buyer._id, role: buyer.role },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHORIZED");
    assert.match(res.body.error.message, /expired/i);
  });

  it("returns 200 and safe user object for a valid token on GET /api/auth/me", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${buyerToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.user._id, buyer._id);
    assert.equal(res.body.user.email, "ananya.auth@example.com");
    assert.equal(res.body.user.role, "buyer");
    assert.equal("passwordHash" in res.body.user, false);
  });

  it("returns 401 when token belongs to a deleted user", async () => {
    await User.deleteOne({ _id: buyer._id });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${buyerToken}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHORIZED");
  });

  it("returns 403 for the wrong role and 200 for the matching role", async () => {
    const buyerOnFarmer = await request(app)
      .get("/api/_test/farmer-only")
      .set("Authorization", `Bearer ${buyerToken}`);
    assert.equal(buyerOnFarmer.status, 403);
    assert.equal(buyerOnFarmer.body.error.code, "FORBIDDEN");

    const farmerOnBuyer = await request(app)
      .get("/api/_test/buyer-only")
      .set("Authorization", `Bearer ${farmerToken}`);
    assert.equal(farmerOnBuyer.status, 403);
    assert.equal(farmerOnBuyer.body.error.code, "FORBIDDEN");

    const farmerAllowed = await request(app)
      .get("/api/_test/farmer-only")
      .set("Authorization", `Bearer ${farmerToken}`);
    assert.equal(farmerAllowed.status, 200);
    assert.equal(farmerAllowed.body.role, "farmer");

    const buyerAllowed = await request(app)
      .get("/api/_test/buyer-only")
      .set("Authorization", `Bearer ${buyerToken}`);
    assert.equal(buyerAllowed.status, 200);
    assert.equal(buyerAllowed.body.role, "buyer");
  });
});
