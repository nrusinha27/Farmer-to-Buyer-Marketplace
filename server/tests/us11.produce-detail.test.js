import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-11: GET /api/produce/:id", () => {
  const app = createApp();

  let farmer;
  let farmerToken;
  let otherFarmerToken;
  let buyerToken;
  let activeListing;
  let pausedListing;
  let outOfStockListing;
  let deletedListing;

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
      email: "private.detail@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
      farmName: "Patil Family Farm",
    });
    farmer = f1Res.body.user;
    farmerToken = f1Res.body.token;

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "meera.detail@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9123456789",
      locality: "Pune - Mulshi",
    });
    otherFarmerToken = f2Res.body.token;

    const buyerRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.detail@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyerToken = buyerRes.body.token;

    [activeListing, pausedListing, outOfStockListing, deletedListing] =
      await Produce.insertMany([
        {
          farmerId: farmer._id,
          name: "Fresh Red Tomatoes",
          description: "Vine-ripened morning harvest.",
          category: "vegetables",
          pricePerUnit: 40,
          unit: "kg",
          quantityAvailable: 12,
          locality: "Pune - Hinjewadi",
          isAvailable: true,
          isDeleted: false,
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
          name: "Sold Out Spinach",
          category: "vegetables",
          pricePerUnit: 25,
          unit: "bundle",
          quantityAvailable: 0,
          locality: "Pune - Hinjewadi",
          isAvailable: true,
          isDeleted: false,
        },
        {
          farmerId: farmer._id,
          name: "Deleted Potatoes",
          category: "vegetables",
          pricePerUnit: 30,
          unit: "kg",
          quantityAvailable: 15,
          locality: "Pune - Hinjewadi",
          isAvailable: false,
          isDeleted: true,
        },
      ]);
  });

  after(async () => {
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("allows guest access to an active listing and never exposes private farmer fields", async () => {
    const res = await request(app).get(`/api/produce/${activeListing._id}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.listing.name, "Fresh Red Tomatoes");
    assert.equal(res.body.listing.farmer.name, "Ramesh Patil");
    assert.equal(res.body.listing.farmer.farmName, "Patil Family Farm");
    assert.equal(res.body.listing.farmer.locality, "Pune - Hinjewadi");

    const raw = JSON.stringify(res.body);
    assert.equal(raw.includes("private.detail@example.com"), false);
    assert.equal(raw.includes("9876543210"), false);
    assert.equal(raw.includes("passwordHash"), false);
    assert.equal("email" in res.body.listing.farmer, false);
    assert.equal("phone" in res.body.listing.farmer, false);
    assert.equal("passwordHash" in res.body.listing.farmer, false);
  });

  it("still serves an active listing when an invalid token is passed (optional auth)", async () => {
    const res = await request(app)
      .get(`/api/produce/${activeListing._id}`)
      .set("Authorization", "Bearer invalid-token");

    assert.equal(res.status, 200);
    assert.equal(res.body.listing.name, "Fresh Red Tomatoes");
  });

  it("returns 200 for an available but out-of-stock listing", async () => {
    const res = await request(app).get(`/api/produce/${outOfStockListing._id}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.listing.name, "Sold Out Spinach");
    assert.equal(res.body.listing.isAvailable, true);
    assert.equal(res.body.listing.quantityAvailable, 0);
  });

  it("returns 200 for a paused listing to its owner, and 404 to guest, buyer, and other farmers", async () => {
    const ownerRes = await request(app)
      .get(`/api/produce/${pausedListing._id}`)
      .set("Authorization", `Bearer ${farmerToken}`);
    assert.equal(ownerRes.status, 200);
    assert.equal(ownerRes.body.listing.name, "Paused Okra");
    assert.equal(ownerRes.body.listing.isAvailable, false);

    const guestRes = await request(app).get(`/api/produce/${pausedListing._id}`);
    assert.equal(guestRes.status, 404);
    assert.equal(guestRes.body.error.code, "NOT_FOUND");

    const buyerRes = await request(app)
      .get(`/api/produce/${pausedListing._id}`)
      .set("Authorization", `Bearer ${buyerToken}`);
    assert.equal(buyerRes.status, 404);
    assert.equal(buyerRes.body.error.code, "NOT_FOUND");

    const otherFarmerRes = await request(app)
      .get(`/api/produce/${pausedListing._id}`)
      .set("Authorization", `Bearer ${otherFarmerToken}`);
    assert.equal(otherFarmerRes.status, 404);
    assert.equal(otherFarmerRes.body.error.code, "NOT_FOUND");
  });

  it("returns 404 for a soft-deleted listing even to its owner", async () => {
    const res = await request(app)
      .get(`/api/produce/${deletedListing._id}`)
      .set("Authorization", `Bearer ${farmerToken}`);

    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, "NOT_FOUND");
  });

  it("returns 400 INVALID_ID for a malformed ObjectId", async () => {
    const res = await request(app).get("/api/produce/not-a-valid-id");

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "INVALID_ID");
  });

  it("keeps GET /api/produce/mine working and not captured by /:id", async () => {
    const res = await request(app)
      .get("/api/produce/mine")
      .set("Authorization", `Bearer ${farmerToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 3);
  });
});
