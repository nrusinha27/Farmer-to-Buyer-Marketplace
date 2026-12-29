import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-02: POST /api/auth/login", () => {
  const app = createApp();

  const buyerPayload = {
    name: "Ananya Sharma",
    email: "ananya.login@example.com",
    password: "SafePassword123",
    role: "buyer",
    phone: "8765432109",
    locality: "Pune - Wakad",
  };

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
    const res = await request(app).post("/api/auth/register").send(buyerPayload);
    assert.equal(res.status, 201);
  });

  after(async () => {
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("logs in successfully (case-insensitive email), returns JWT and safe user object", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "ANANYA.LOGIN@EXAMPLE.COM",
      password: "SafePassword123",
    });

    assert.equal(res.status, 200);
    assert.ok(typeof res.body.token === "string" && res.body.token.length > 0);

    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
    assert.equal(decoded.userId, res.body.user._id);
    assert.equal(decoded.role, "buyer");

    assert.equal(res.body.user.email, "ananya.login@example.com");
    assert.equal(res.body.user.role, "buyer");
    assert.equal("password" in res.body.user, false);
    assert.equal("passwordHash" in res.body.user, false);
  });

  it("returns the exact same generic 401 message for wrong password and unknown email", async () => {
    const wrongPasswordRes = await request(app).post("/api/auth/login").send({
      email: "ananya.login@example.com",
      password: "WrongPassword999",
    });

    const unknownEmailRes = await request(app).post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "SafePassword123",
    });

    assert.equal(wrongPasswordRes.status, 401);
    assert.equal(unknownEmailRes.status, 401);
    assert.deepEqual(wrongPasswordRes.body, unknownEmailRes.body);
    assert.equal(wrongPasswordRes.body.error.code, "UNAUTHORIZED");
    assert.equal(
      wrongPasswordRes.body.error.message,
      "Invalid email or password"
    );
  });

  it("rejects missing or invalid fields with 400 VALIDATION_ERROR", async () => {
    const missingRes = await request(app).post("/api/auth/login").send({});
    assert.equal(missingRes.status, 400);
    assert.equal(missingRes.body.error.code, "VALIDATION_ERROR");
    const missingFields = missingRes.body.error.details
      .map((d) => d.field)
      .sort();
    assert.deepEqual(missingFields, ["email", "password"]);

    const badEmailRes = await request(app).post("/api/auth/login").send({
      email: "not-an-email",
      password: "SafePassword123",
    });
    assert.equal(badEmailRes.status, 400);
    assert.equal(badEmailRes.body.error.code, "VALIDATION_ERROR");
    assert.equal(badEmailRes.body.error.details[0].field, "email");
  });
});
