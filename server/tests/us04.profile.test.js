import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-04: GET & PATCH /api/users/me", () => {
  const app = createApp();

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
      email: "ananya.profile@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
      defaultAddress: "Flat 402, Green Park",
      defaultPinCode: "411057",
    });
    buyer = buyerRes.body.user;
    buyerToken = buyerRes.body.token;

    const farmerRes = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.profile@example.com",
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

  it("returns 401 when no token is sent to GET or PATCH /api/users/me", async () => {
    const getRes = await request(app).get("/api/users/me");
    assert.equal(getRes.status, 401);
    assert.equal(getRes.body.error.code, "UNAUTHORIZED");

    const patchRes = await request(app)
      .patch("/api/users/me")
      .send({ name: "No Auth" });
    assert.equal(patchRes.status, 401);
    assert.equal(patchRes.body.error.code, "UNAUTHORIZED");
  });

  it("returns the authenticated user's profile on GET /api/users/me without passwordHash", async () => {
    const res = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${farmerToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.user._id, farmer._id);
    assert.equal(res.body.user.email, "ramesh.profile@example.com");
    assert.equal(res.body.user.farmName, "Patil Family Farm");
    assert.equal("passwordHash" in res.body.user, false);
  });

  it("updates allowed farmer fields and ignores buyer-only fields", async () => {
    const res = await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({
        name: "Ramesh B. Patil",
        phone: "9123456780",
        locality: "Pune - Baner",
        farmName: "Patil Fresh Organics",
        bio: "Growing seasonal tomatoes, okra, and leafy greens.",
        // Buyer-only fields should be ignored:
        defaultAddress: "Should not be saved",
        defaultPinCode: "411045",
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.user.name, "Ramesh B. Patil");
    assert.equal(res.body.user.phone, "9123456780");
    assert.equal(res.body.user.locality, "Pune - Baner");
    assert.equal(res.body.user.farmName, "Patil Fresh Organics");
    assert.equal(
      res.body.user.bio,
      "Growing seasonal tomatoes, okra, and leafy greens."
    );
    assert.equal(res.body.user.defaultAddress, "");
    assert.equal(res.body.user.defaultPinCode, "");
  });

  it("updates allowed buyer fields (including clearing PIN) and ignores farmer-only fields", async () => {
    const res = await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({
        name: "Ananya S. Sharma",
        phone: "7890123456",
        locality: "Pune - Aundh",
        defaultAddress: "B-12, Sunshine Towers",
        defaultPinCode: "411007",
        // Farmer-only fields should be ignored:
        farmName: "Fake Farm",
        bio: "Fake Bio",
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.user.name, "Ananya S. Sharma");
    assert.equal(res.body.user.phone, "7890123456");
    assert.equal(res.body.user.locality, "Pune - Aundh");
    assert.equal(res.body.user.defaultAddress, "B-12, Sunshine Towers");
    assert.equal(res.body.user.defaultPinCode, "411007");
    assert.equal(res.body.user.farmName, "");
    assert.equal(res.body.user.bio, "");

    // Clearing optional defaultPinCode to empty string is allowed.
    const clearPinRes = await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({ defaultPinCode: "" });

    assert.equal(clearPinRes.status, 200);
    assert.equal(clearPinRes.body.user.defaultPinCode, "");
  });

  it("rejects invalid inputs (bad India phone, bad PIN, short name)", async () => {
    const res = await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({
        name: "A",
        phone: "5123456789", // starts with 5 (invalid in India)
        locality: "X",
        defaultPinCode: "4110", // not 6 digits
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ["defaultPinCode", "locality", "name", "phone"]);
  });

  it("never changes protected fields (email, role, passwordHash, averageRating, ratingCount)", async () => {
    const res = await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({
        name: "Updated Farmer Name",
        email: "hacked@example.com",
        role: "buyer",
        password: "NewPassword123",
        passwordHash: "fakehash",
        averageRating: 5,
        ratingCount: 500,
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.user.name, "Updated Farmer Name");
    assert.equal(res.body.user.email, "ramesh.profile@example.com");
    assert.equal(res.body.user.role, "farmer");
    assert.equal(res.body.user.averageRating, 0);
    assert.equal(res.body.user.ratingCount, 0);
    assert.equal("passwordHash" in res.body.user, false);

    // Double-check directly in MongoDB that passwordHash still matches original password.
    const dbUser = await User.findById(farmer._id).select("+passwordHash");
    assert.equal(dbUser.email, "ramesh.profile@example.com");
    assert.equal(dbUser.role, "farmer");
    assert.equal(dbUser.averageRating, 0);
    assert.equal(dbUser.ratingCount, 0);
    assert.equal(
      await bcrypt.compare("SafePassword123", dbUser.passwordHash),
      true
    );
  });
});
