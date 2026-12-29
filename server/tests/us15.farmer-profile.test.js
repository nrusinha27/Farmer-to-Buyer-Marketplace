import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-15: GET /api/farmers/:id & farmerId filter on GET /api/produce", () => {
  const app = createApp();

  let farmer1;
  let farmer2;
  let buyer;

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
      email: "private.ramesh@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
      farmName: "Patil Family Farm",
      bio: "Fresh seasonal vegetables harvested daily.",
    });
    farmer1 = f1Res.body.user;

    await User.findByIdAndUpdate(farmer1._id, {
      $set: {
        bio: "Fresh seasonal vegetables harvested daily.",
        averageRating: 4.6,
        ratingCount: 12,
      },
    });

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "private.meera@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9765022334",
      locality: "Pune - Mulshi",
      farmName: "Mulshi Green Acres",
    });
    farmer2 = f2Res.body.user;

    const bRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "private.buyer@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
      defaultAddress: "Flat 402, Private Residency",
      defaultPinCode: "411057",
    });
    buyer = bRes.body.user;
  });

  after(async () => {
    await disconnectTestDB();
  });

  it("allows guest access to GET /api/farmers/:id and returns ONLY public fields", async () => {
    const res = await request(app).get(`/api/farmers/${farmer1._id}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      farmer: {
        _id: String(farmer1._id),
        name: "Ramesh Patil",
        farmName: "Patil Family Farm",
        locality: "Pune - Hinjewadi",
        bio: "Fresh seasonal vegetables harvested daily.",
        averageRating: 4.6,
        ratingCount: 12,
      },
    });

    const rawJson = JSON.stringify(res.body);
    assert.ok(!rawJson.includes("private.ramesh@example.com"));
    assert.ok(!rawJson.includes("9876543210"));
    assert.ok(!rawJson.includes("passwordHash"));
    assert.ok(!rawJson.includes("defaultAddress"));
    assert.ok(!rawJson.includes("defaultPinCode"));
  });

  it("returns 400 for invalid ID and 404 for missing user or buyer ID", async () => {
    const badRes = await request(app).get("/api/farmers/not-a-valid-id");
    assert.equal(badRes.status, 400);
    assert.equal(badRes.body.error.code, "INVALID_ID");

    const missingId = new mongoose.Types.ObjectId();
    const missingRes = await request(app).get(`/api/farmers/${missingId}`);
    assert.equal(missingRes.status, 404);
    assert.equal(missingRes.body.error.code, "NOT_FOUND");

    // Existing buyer ID -> 404 (must be a farmer)
    const buyerRes = await request(app).get(`/api/farmers/${buyer._id}`);
    assert.equal(buyerRes.status, 404);
    assert.equal(buyerRes.body.error.code, "NOT_FOUND");
  });

  it("filters GET /api/produce by farmerId and excludes hidden listings and other farmers", async () => {
    const now = Date.now();
    await Produce.insertMany([
      {
        farmerId: farmer1._id,
        name: "Fresh Tomatoes",
        category: "vegetables",
        pricePerUnit: 40,
        unit: "kg",
        quantityAvailable: 10,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
        createdAt: new Date(now - 3000),
      },
      {
        farmerId: farmer1._id,
        name: "Fresh Spinach",
        category: "vegetables",
        pricePerUnit: 25,
        unit: "bundle",
        quantityAvailable: 8,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
        createdAt: new Date(now - 1000),
      },
      {
        farmerId: farmer1._id,
        name: "Fresh Potatoes",
        category: "vegetables",
        pricePerUnit: 30,
        unit: "kg",
        quantityAvailable: 15,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
        createdAt: new Date(now - 2000),
      },
      {
        // Paused — must be hidden
        farmerId: farmer1._id,
        name: "Paused Okra",
        category: "vegetables",
        pricePerUnit: 50,
        unit: "kg",
        quantityAvailable: 5,
        locality: "Pune - Hinjewadi",
        isAvailable: false,
        isDeleted: false,
      },
      {
        // Out of stock — must be hidden
        farmerId: farmer1._id,
        name: "Sold Out Corn",
        category: "vegetables",
        pricePerUnit: 20,
        unit: "piece",
        quantityAvailable: 0,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
      },
      {
        // Soft deleted — must be hidden
        farmerId: farmer1._id,
        name: "Deleted Onions",
        category: "vegetables",
        pricePerUnit: 35,
        unit: "kg",
        quantityAvailable: 12,
        locality: "Pune - Hinjewadi",
        isAvailable: false,
        isDeleted: true,
      },
      {
        // Another farmer's active listing — must be excluded
        farmerId: farmer2._id,
        name: "Mulshi Mint",
        category: "herbs",
        pricePerUnit: 15,
        unit: "bundle",
        quantityAvailable: 20,
        locality: "Pune - Mulshi",
        isAvailable: true,
        isDeleted: false,
      },
    ]);

    const res = await request(app).get(
      `/api/produce?farmerId=${farmer1._id}&page=1&limit=2`
    );

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.pagination, {
      total: 3,
      page: 1,
      limit: 2,
      totalPages: 2,
    });
    assert.deepEqual(
      res.body.data.map((d) => d.name),
      ["Fresh Spinach", "Fresh Potatoes"]
    );

    // Ensure private farmer fields are never leaked in produce response
    const rawJson = JSON.stringify(res.body);
    assert.ok(!rawJson.includes("private.ramesh@example.com"));
    assert.ok(!rawJson.includes("9876543210"));

    const page2 = await request(app).get(
      `/api/produce?farmerId=${farmer1._id}&page=2&limit=2`
    );
    assert.equal(page2.status, 200);
    assert.deepEqual(
      page2.body.data.map((d) => d.name),
      ["Fresh Tomatoes"]
    );

    // Farmer with no active listings -> empty result
    await Produce.deleteMany({ farmerId: farmer2._id });
    const emptyRes = await request(app).get(
      `/api/produce?farmerId=${farmer2._id}`
    );
    assert.equal(emptyRes.status, 200);
    assert.deepEqual(emptyRes.body.data, []);
    assert.equal(emptyRes.body.pagination.total, 0);
  });

  it("returns 400 VALIDATION_ERROR for an invalid farmerId on GET /api/produce", async () => {
    const res = await request(app).get("/api/produce?farmerId=not-a-valid-id");
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
  });
});
