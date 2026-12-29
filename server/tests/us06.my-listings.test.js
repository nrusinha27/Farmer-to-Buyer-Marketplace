import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-06: GET /api/produce/mine", () => {
  const app = createApp();

  let farmer1;
  let farmer1Token;
  let farmer2;
  let buyerToken;

  before(async () => {
    await connectTestDB();
    assert.ok(
      mongoose.connection.name.endsWith("_test"),
      `Refusing to clear non-test database: ${mongoose.connection.name}`
    );
  });

  beforeEach(async () => {
    assert.ok(mongoose.connection.name.endsWith("_test"));
    await Produce.deleteMany({});
    await User.deleteMany({});

    const f1Res = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.mine@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
    });
    farmer1 = f1Res.body.user;
    farmer1Token = f1Res.body.token;

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "meera.mine@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9123456789",
      locality: "Pune - Mulshi",
    });
    farmer2 = f2Res.body.user;

    const buyerRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.mine@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyerToken = buyerRes.body.token;

    await Produce.insertMany([
      {
        farmerId: farmer1._id,
        name: "Active Tomatoes",
        category: "vegetables",
        pricePerUnit: 40,
        unit: "kg",
        quantityAvailable: 20,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
      },
      {
        farmerId: farmer1._id,
        name: "Paused Okra",
        category: "vegetables",
        pricePerUnit: 50,
        unit: "kg",
        quantityAvailable: 10,
        locality: "Pune - Hinjewadi",
        isAvailable: false,
        isDeleted: false,
      },
      {
        farmerId: farmer1._id,
        name: "Out of Stock Spinach",
        category: "vegetables",
        pricePerUnit: 25,
        unit: "bundle",
        quantityAvailable: 0,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
      },
      {
        farmerId: farmer1._id,
        name: "Deleted Potatoes",
        category: "vegetables",
        pricePerUnit: 30,
        unit: "kg",
        quantityAvailable: 15,
        locality: "Pune - Hinjewadi",
        isAvailable: false,
        isDeleted: true,
      },
      {
        farmerId: farmer2._id,
        name: "Meera Mangoes",
        category: "fruits",
        pricePerUnit: 120,
        unit: "dozen",
        quantityAvailable: 8,
        locality: "Pune - Mulshi",
        isAvailable: true,
        isDeleted: false,
      },
    ]);
  });

  after(async () => {
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("returns only the logged-in farmer's non-deleted listings (including paused and out-of-stock)", async () => {
    const res = await request(app)
      .get("/api/produce/mine")
      .set("Authorization", `Bearer ${farmer1Token}`);

    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(res.body.data.length, 3);

    const names = res.body.data.map((item) => item.name).sort();
    assert.deepEqual(names, [
      "Active Tomatoes",
      "Out of Stock Spinach",
      "Paused Okra",
    ]);

    for (const item of res.body.data) {
      assert.equal(item.farmerId, farmer1._id);
      assert.equal(item.isDeleted, false);
    }
  });

  it("excludes soft-deleted listings and other farmers' listings", async () => {
    const res = await request(app)
      .get("/api/produce/mine")
      .set("Authorization", `Bearer ${farmer1Token}`);

    assert.equal(res.status, 200);
    const names = res.body.data.map((item) => item.name);
    assert.equal(names.includes("Deleted Potatoes"), false);
    assert.equal(names.includes("Meera Mangoes"), false);
  });

  it("returns 401 when no token is sent", async () => {
    const res = await request(app).get("/api/produce/mine");
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHORIZED");
  });

  it("returns 403 when a buyer tries to access GET /api/produce/mine", async () => {
    const res = await request(app)
      .get("/api/produce/mine")
      .set("Authorization", `Bearer ${buyerToken}`);
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "FORBIDDEN");
  });
});
