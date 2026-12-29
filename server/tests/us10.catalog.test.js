import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-10: GET /api/produce (public catalog)", () => {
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
      email: "private.farmer@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
      farmName: "Patil Family Farm",
    });
    farmer = farmerRes.body.user;

    // Seed 3 active/in-stock listings (with distinct timestamps) + 3 hidden listings.
    const now = Date.now();
    await Produce.insertMany([
      {
        farmerId: farmer._id,
        name: "Oldest Active Onions",
        category: "vegetables",
        pricePerUnit: 30,
        unit: "kg",
        quantityAvailable: 20,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
        createdAt: new Date(now - 30000),
      },
      {
        farmerId: farmer._id,
        name: "Middle Active Spinach",
        category: "vegetables",
        pricePerUnit: 25,
        unit: "bundle",
        quantityAvailable: 12,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
        createdAt: new Date(now - 20000),
      },
      {
        farmerId: farmer._id,
        name: "Newest Active Tomatoes",
        category: "vegetables",
        pricePerUnit: 40,
        unit: "kg",
        quantityAvailable: 15,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
        createdAt: new Date(now - 10000),
      },
      {
        farmerId: farmer._id,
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
        farmerId: farmer._id,
        name: "Out of Stock Carrots",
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
        name: "Deleted Potatoes",
        category: "vegetables",
        pricePerUnit: 28,
        unit: "kg",
        quantityAvailable: 18,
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

  it("allows guest access (no token) and hides paused, out-of-stock, and deleted listings", async () => {
    const res = await request(app).get("/api/produce");

    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.total, 3);
    assert.equal(res.body.pagination.page, 1);
    assert.equal(res.body.pagination.limit, 12);
    assert.equal(res.body.pagination.totalPages, 1);

    // Must be newest first.
    const names = res.body.data.map((item) => item.name);
    assert.deepEqual(names, [
      "Newest Active Tomatoes",
      "Middle Active Spinach",
      "Oldest Active Onions",
    ]);
  });

  it("never exposes private farmer fields (email, phone, passwordHash)", async () => {
    const res = await request(app).get("/api/produce");

    assert.equal(res.status, 200);
    const first = res.body.data[0];
    assert.ok(first.farmer);
    assert.equal(first.farmer.name, "Ramesh Patil");
    assert.equal(first.farmer.farmName, "Patil Family Farm");
    assert.equal(first.farmer.locality, "Pune - Hinjewadi");
    assert.equal(first.farmer.averageRating, 0);
    assert.equal(first.farmer.ratingCount, 0);

    // Ensure private fields are completely absent from the serialized response.
    const raw = JSON.stringify(res.body);
    assert.equal(raw.includes("private.farmer@example.com"), false);
    assert.equal(raw.includes("9876543210"), false);
    assert.equal(raw.includes("passwordHash"), false);
    assert.equal("email" in first.farmer, false);
    assert.equal("phone" in first.farmer, false);
    assert.equal("passwordHash" in first.farmer, false);
  });

  it("paginates results correctly across pages", async () => {
    const page1 = await request(app).get("/api/produce?page=1&limit=2");
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.length, 2);
    assert.equal(page1.body.pagination.total, 3);
    assert.equal(page1.body.pagination.page, 1);
    assert.equal(page1.body.pagination.limit, 2);
    assert.equal(page1.body.pagination.totalPages, 2);
    assert.equal(page1.body.data[0].name, "Newest Active Tomatoes");
    assert.equal(page1.body.data[1].name, "Middle Active Spinach");

    const page2 = await request(app).get("/api/produce?page=2&limit=2");
    assert.equal(page2.status, 200);
    assert.equal(page2.body.data.length, 1);
    assert.equal(page2.body.pagination.page, 2);
    assert.equal(page2.body.data[0].name, "Oldest Active Onions");
  });

  it("clamps limit to a maximum of 50", async () => {
    const res = await request(app).get("/api/produce?limit=100");
    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.limit, 50);
  });
});
