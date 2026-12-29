import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-05: POST /api/produce", () => {
  const app = createApp();

  let farmer;
  let farmerToken;
  let otherFarmer;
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

    const farmerRes = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.produce@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
      farmName: "Patil Family Farm",
    });
    farmer = farmerRes.body.user;
    farmerToken = farmerRes.body.token;

    const otherFarmerRes = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "meera.produce@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9123456789",
      locality: "Pune - Mulshi",
      farmName: "Meera Greens",
    });
    otherFarmer = otherFarmerRes.body.user;

    const buyerRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.produce@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyerToken = buyerRes.body.token;
  });

  after(async () => {
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("creates a produce listing for the logged-in farmer with 201", async () => {
    const res = await request(app)
      .post("/api/produce")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({
        name: "Fresh Red Tomatoes",
        category: "vegetables",
        pricePerUnit: 40,
        unit: "kg",
        quantityAvailable: 25,
        harvestDate: "2026-12-29",
        description: "Picked this morning.",
        imageUrl: "https://example.com/tomatoes.jpg",
        locality: "Pune - Wakad",
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.listing.farmerId, farmer._id);
    assert.equal(res.body.listing.name, "Fresh Red Tomatoes");
    assert.equal(res.body.listing.category, "vegetables");
    assert.equal(res.body.listing.pricePerUnit, 40);
    assert.equal(res.body.listing.unit, "kg");
    assert.equal(res.body.listing.quantityAvailable, 25);
    assert.equal(res.body.listing.locality, "Pune - Wakad");
    assert.equal(res.body.listing.isAvailable, true);
    assert.equal(res.body.listing.isDeleted, false);
  });

  it("uses the farmer's profile locality when locality is omitted or blank", async () => {
    const res = await request(app)
      .post("/api/produce")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({
        name: "Fresh Okra",
        category: "vegetables",
        pricePerUnit: 50,
        unit: "kg",
        quantityAvailable: 10,
        locality: "   ",
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.listing.locality, "Pune - Hinjewadi");
  });

  it("ignores spoofed farmerId and isDeleted in the request body", async () => {
    const res = await request(app)
      .post("/api/produce")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({
        farmerId: otherFarmer._id,
        isDeleted: true,
        name: "Fresh Spinach",
        category: "vegetables",
        pricePerUnit: 25,
        unit: "bundle",
        quantityAvailable: 15,
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.listing.farmerId, farmer._id);
    assert.notEqual(res.body.listing.farmerId, otherFarmer._id);
    assert.equal(res.body.listing.isDeleted, false);
  });

  it("returns 401 when no token is sent", async () => {
    const res = await request(app).post("/api/produce").send({
      name: "Tomatoes",
      category: "vegetables",
      pricePerUnit: 40,
      unit: "kg",
      quantityAvailable: 5,
    });

    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHORIZED");
  });

  it("returns 403 when a buyer tries to create a produce listing", async () => {
    const res = await request(app)
      .post("/api/produce")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({
        name: "Tomatoes",
        category: "vegetables",
        pricePerUnit: 40,
        unit: "kg",
        quantityAvailable: 5,
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "FORBIDDEN");
  });

  it("rejects invalid inputs (zero price, removed unit 'g', decimal qty, bad category/date)", async () => {
    const res = await request(app)
      .post("/api/produce")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({
        name: "A",
        category: "snacks",
        pricePerUnit: 0,
        unit: "g",
        quantityAvailable: 2.5,
        harvestDate: "not-a-date",
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, [
      "category",
      "harvestDate",
      "name",
      "pricePerUnit",
      "quantityAvailable",
      "unit",
    ]);
  });
});
