import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-01: POST /api/auth/register", () => {
  const app = createApp();

  before(async () => {
    await connectTestDB();
    assert.ok(
      mongoose.connection.name.endsWith("_test"),
      `Refusing to clear non-test database: ${mongoose.connection.name}`
    );
  });

  beforeEach(async () => {
    // Only ever clears users inside farmdirect_test.
    assert.ok(mongoose.connection.name.endsWith("_test"));
    await User.deleteMany({});
  });

  after(async () => {
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("registers a farmer successfully, hashes password, returns JWT, and hides passwordHash", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "Ramesh@Example.com",
      password: "StrongPassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
      farmName: "Patil Family Farm",
      // Attempt to spoof protected fields:
      averageRating: 5,
      ratingCount: 99,
      defaultPinCode: "411057",
    });

    assert.equal(res.status, 201);
    assert.ok(typeof res.body.token === "string" && res.body.token.length > 0);

    // Check JWT payload contains userId and role.
    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
    assert.equal(decoded.userId, res.body.user._id);
    assert.equal(decoded.role, "farmer");

    // Check safe user response never leaks password or passwordHash.
    assert.equal(res.body.user.email, "ramesh@example.com");
    assert.equal(res.body.user.role, "farmer");
    assert.equal(res.body.user.farmName, "Patil Family Farm");
    assert.equal(res.body.user.defaultPinCode, "");
    assert.equal(res.body.user.averageRating, 0);
    assert.equal(res.body.user.ratingCount, 0);
    assert.equal("password" in res.body.user, false);
    assert.equal("passwordHash" in res.body.user, false);

    // Verify stored passwordHash is a real bcrypt hash (not plaintext).
    const saved = await User.findById(res.body.user._id).select("+passwordHash");
    assert.ok(saved.passwordHash.startsWith("$2"));
    assert.notEqual(saved.passwordHash, "StrongPassword123");
    assert.equal(
      await bcrypt.compare("StrongPassword123", saved.passwordHash),
      true
    );
  });

  it("registers a buyer successfully with optional address and 6-digit PIN code", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
      defaultAddress: "Flat 402, Green Park Residency",
      defaultPinCode: "411057",
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, "buyer");
    assert.equal(res.body.user.defaultAddress, "Flat 402, Green Park Residency");
    assert.equal(res.body.user.defaultPinCode, "411057");
    assert.equal("passwordHash" in res.body.user, false);
  });

  it("rejects duplicate email case-insensitively with 409 CONFLICT", async () => {
    const payload = {
      name: "Ananya Sharma",
      email: "ananya@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    };

    const first = await request(app).post("/api/auth/register").send(payload);
    assert.equal(first.status, 201);

    const dup = await request(app)
      .post("/api/auth/register")
      .send({ ...payload, email: "ANANYA@EXAMPLE.COM" });

    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, "CONFLICT");
    assert.equal(dup.body.error.details[0].field, "email");
  });

  it("rejects invalid inputs (short password, bad email, bad India phone, bad PIN)", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "A",
      email: "bad-email",
      password: "short",
      role: "buyer",
      phone: "5123456789", // invalid: starts with 5
      locality: "P",
      defaultPinCode: "4110", // invalid: 4 digits
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, [
      "defaultPinCode",
      "email",
      "locality",
      "name",
      "password",
      "phone",
    ]);
  });

  it("rejects invalid role values such as admin or missing role", async () => {
    const adminRes = await request(app).post("/api/auth/register").send({
      name: "Sneaky User",
      email: "sneaky@example.com",
      password: "StrongPassword123",
      role: "admin",
      phone: "9876543210",
      locality: "Pune",
    });

    assert.equal(adminRes.status, 400);
    assert.equal(adminRes.body.error.code, "VALIDATION_ERROR");
    assert.ok(adminRes.body.error.details.some((d) => d.field === "role"));

    const missingRes = await request(app).post("/api/auth/register").send({
      name: "No Role User",
      email: "norole@example.com",
      password: "StrongPassword123",
      phone: "9876543210",
      locality: "Pune",
    });

    assert.equal(missingRes.status, 400);
    assert.ok(missingRes.body.error.details.some((d) => d.field === "role"));
  });
});
