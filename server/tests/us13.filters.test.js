import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-13: GET /api/produce filters", () => {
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
      email: "ramesh.filter@example.com",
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
        name: "Organic Tomatoes",
        category: "vegetables",
        pricePerUnit: 75,
        unit: "kg",
        quantityAvailable: 10,
        locality: "Nashik - (West)+Area",
        isAvailable: true,
        isDeleted: false,
      },
      {
        farmerId: farmer._id,
        name: "Green Seedless Grapes",
        category: "fruits",
        pricePerUnit: 110,
        unit: "kg",
        quantityAvailable: 15,
        locality: "Nashik - Pimpalgaon",
        isAvailable: true,
        isDeleted: false,
      },
      {
        farmerId: farmer._id,
        name: "Fresh Coriander",
        category: "herbs",
        pricePerUnit: 15,
        unit: "bundle",
        quantityAvailable: 30,
        locality: "Pune - Mulshi",
        isAvailable: true,
        isDeleted: false,
      },
      // Hidden items matching all typical filters:
      {
        farmerId: farmer._id,
        name: "Paused Pune Tomatoes",
        category: "vegetables",
        pricePerUnit: 45,
        unit: "kg",
        quantityAvailable: 10,
        locality: "Pune - Hinjewadi",
        isAvailable: false,
        isDeleted: false,
      },
      {
        farmerId: farmer._id,
        name: "Out of Stock Pune Tomatoes",
        category: "vegetables",
        pricePerUnit: 45,
        unit: "kg",
        quantityAvailable: 0,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
      },
      {
        farmerId: farmer._id,
        name: "Deleted Pune Tomatoes",
        category: "vegetables",
        pricePerUnit: 45,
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

  it("filters by category", async () => {
    const res = await request(app).get("/api/produce?category=fruits");
    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.total, 1);
    assert.equal(res.body.data[0].name, "Green Seedless Grapes");
  });

  it("filters by minPrice, maxPrice, and combined range", async () => {
    const minRes = await request(app).get("/api/produce?minPrice=75");
    assert.equal(minRes.status, 200);
    assert.deepEqual(
      minRes.body.data.map((i) => i.name).sort(),
      ["Green Seedless Grapes", "Organic Tomatoes"]
    );

    const maxRes = await request(app).get("/api/produce?maxPrice=40");
    assert.equal(maxRes.status, 200);
    assert.deepEqual(
      maxRes.body.data.map((i) => i.name).sort(),
      ["Fresh Coriander", "Fresh Red Tomatoes"]
    );

    const exactRes = await request(app).get(
      "/api/produce?minPrice=40&maxPrice=40"
    );
    assert.equal(exactRes.status, 200);
    assert.equal(exactRes.body.pagination.total, 1);
    assert.equal(exactRes.body.data[0].name, "Fresh Red Tomatoes");
  });

  it("filters by locality (case-insensitive partial match) and escapes special regex chars", async () => {
    const puneRes = await request(app).get("/api/produce?locality=pUnE");
    assert.equal(puneRes.status, 200);
    assert.deepEqual(
      puneRes.body.data.map((i) => i.name).sort(),
      ["Fresh Coriander", "Fresh Red Tomatoes"]
    );

    const specialRes = await request(app).get(
      `/api/produce?locality=${encodeURIComponent("(west)+")}`
    );
    assert.equal(specialRes.status, 200);
    assert.equal(specialRes.body.pagination.total, 1);
    assert.equal(specialRes.body.data[0].name, "Organic Tomatoes");

    const wildcardRes = await request(app).get(
      `/api/produce?locality=${encodeURIComponent(".*")}`
    );
    assert.equal(wildcardRes.status, 200);
    assert.equal(wildcardRes.body.pagination.total, 0);
  });

  it("combines q, category, minPrice, maxPrice, locality, and excludes hidden listings", async () => {
    const res = await request(app).get(
      "/api/produce?q=tomato&category=vegetables&minPrice=30&maxPrice=50&locality=hinjewadi&page=1&limit=10"
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.total, 1);
    assert.equal(res.body.data[0].name, "Fresh Red Tomatoes");
  });

  it("returns 400 VALIDATION_ERROR for invalid category, non-numeric/negative price, or minPrice > maxPrice", async () => {
    const badCat = await request(app).get("/api/produce?category=snacks");
    assert.equal(badCat.status, 400);
    assert.equal(badCat.body.error.code, "VALIDATION_ERROR");
    assert.equal(badCat.body.error.details[0].field, "category");

    const badPrice = await request(app).get(
      "/api/produce?minPrice=10abc&maxPrice=-5"
    );
    assert.equal(badPrice.status, 400);
    assert.equal(badPrice.body.error.code, "VALIDATION_ERROR");
    assert.deepEqual(
      badPrice.body.error.details.map((d) => d.field).sort(),
      ["maxPrice", "minPrice"]
    );

    const negMin = await request(app).get("/api/produce?minPrice=-1");
    assert.equal(negMin.status, 400);
    assert.equal(negMin.body.error.details[0].field, "minPrice");

    const inverted = await request(app).get(
      "/api/produce?minPrice=100&maxPrice=50"
    );
    assert.equal(inverted.status, 400);
    assert.equal(inverted.body.error.code, "VALIDATION_ERROR");
    assert.equal(inverted.body.error.details[0].field, "minPrice");
  });
});
