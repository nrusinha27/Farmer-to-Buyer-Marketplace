import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-12: GET /api/produce?q= (keyword search)", () => {
  const app = createApp();

  let farmer;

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

    const farmerRes = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.search@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
    });
    farmer = farmerRes.body.user;

    await Produce.insertMany([
      {
        farmerId: farmer._id,
        name: "Fresh Red Tomatoes",
        description: "Firm vine-ripened morning harvest.",
        category: "vegetables",
        pricePerUnit: 40,
        unit: "kg",
        quantityAvailable: 20,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
      },
      {
        farmerId: farmer._id,
        name: "Organic Okra (Bhindi)",
        description: "Tender green pods (fresh+clean).",
        category: "vegetables",
        pricePerUnit: 55,
        unit: "kg",
        quantityAvailable: 12,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
      },
      {
        farmerId: farmer._id,
        name: "Sweet Coriander",
        description: "Aromatic green chutney leaves.",
        category: "herbs",
        pricePerUnit: 15,
        unit: "bundle",
        quantityAvailable: 30,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
      },
      // Hidden items matching "tomato" that must NEVER appear:
      {
        farmerId: farmer._id,
        name: "Paused Tomatoes",
        category: "vegetables",
        pricePerUnit: 35,
        unit: "kg",
        quantityAvailable: 10,
        locality: "Pune - Hinjewadi",
        isAvailable: false,
        isDeleted: false,
      },
      {
        farmerId: farmer._id,
        name: "Sold Out Tomatoes",
        category: "vegetables",
        pricePerUnit: 35,
        unit: "kg",
        quantityAvailable: 0,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
      },
      {
        farmerId: farmer._id,
        name: "Deleted Tomatoes",
        category: "vegetables",
        pricePerUnit: 35,
        unit: "kg",
        quantityAvailable: 10,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: true,
      },
    ]);
  });

  after(async () => {
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("matches partial and mixed-case keywords on name and hides paused/out-of-stock/deleted items", async () => {
    const res = await request(app).get("/api/produce?q=ToMaT");

    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.total, 1);
    assert.equal(res.body.data[0].name, "Fresh Red Tomatoes");
  });

  it("matches keywords inside description", async () => {
    const res = await request(app).get("/api/produce?q=chutney");

    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.total, 1);
    assert.equal(res.body.data[0].name, "Sweet Coriander");
  });

  it("matches keywords inside category", async () => {
    const res = await request(app).get("/api/produce?q=herb");

    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.total, 1);
    assert.equal(res.body.data[0].name, "Sweet Coriander");
  });

  it("safely escapes special regex characters so they match literally", async () => {
    // Should match the literal "(fresh+clean)" string without throwing a RegExp error.
    const literalMatch = await request(app).get(
      `/api/produce?q=${encodeURIComponent("(fresh+clean)")}`
    );
    assert.equal(literalMatch.status, 200);
    assert.equal(literalMatch.body.pagination.total, 1);
    assert.equal(literalMatch.body.data[0].name, "Organic Okra (Bhindi)");

    // ".*" must NOT act as a wildcard matching all listings.
    const wildcardRes = await request(app).get(
      `/api/produce?q=${encodeURIComponent(".*")}`
    );
    assert.equal(wildcardRes.status, 200);
    assert.equal(wildcardRes.body.pagination.total, 0);
    assert.deepEqual(wildcardRes.body.data, []);

    // Unbalanced bracket must NOT crash with 500.
    const bracketRes = await request(app).get(
      `/api/produce?q=${encodeURIComponent("[unclosed(")}`
    );
    assert.equal(bracketRes.status, 200);
    assert.equal(bracketRes.body.pagination.total, 0);
  });

  it("returns the full active catalog for blank or whitespace-only queries", async () => {
    const res = await request(app).get("/api/produce?q=%20%20%20");

    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.total, 3);
  });

  it("returns empty array and totalPages 0 when nothing matches", async () => {
    const res = await request(app).get("/api/produce?q=blueberry");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, []);
    assert.equal(res.body.pagination.total, 0);
    assert.equal(res.body.pagination.totalPages, 0);
  });

  it("keeps pagination working with q and confirms no text index exists on Produce", async () => {
    const page1 = await request(app).get("/api/produce?q=vegetables&page=1&limit=1");
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.length, 1);
    assert.equal(page1.body.pagination.total, 2);
    assert.equal(page1.body.pagination.totalPages, 2);

    const indexes = await Produce.collection.indexes();
    const hasTextIndex = indexes.some((idx) =>
      Object.values(idx.key || {}).includes("text")
    );
    assert.equal(hasTextIndex, false);
  });
});
