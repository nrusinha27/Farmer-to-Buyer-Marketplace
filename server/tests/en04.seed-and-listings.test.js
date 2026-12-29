import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import {
  DEMO_BUYERS,
  DEMO_FARMERS,
  seedDatabase,
} from "../src/seed/seed.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("EN-04: Seed script & remaining listing API checks", () => {
  const app = createApp();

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
  });

  after(async () => {
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("refuses to run seedDatabase when NODE_ENV is production", async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      await assert.rejects(() => seedDatabase(), /production/i);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });

  it("seeds at least 3 farmers, 3 buyers, 15 listings including paused and out-of-stock", async () => {
    const result = await seedDatabase();

    assert.ok(result.farmersCount >= 3);
    assert.ok(result.buyersCount >= 3);
    assert.ok(result.listingsCount >= 15);

    const pausedCount = await Produce.countDocuments({
      isAvailable: false,
      isDeleted: false,
    });
    const outOfStockCount = await Produce.countDocuments({
      isAvailable: true,
      isDeleted: false,
      quantityAvailable: 0,
    });

    assert.ok(pausedCount >= 1, "Expected at least one paused demo listing");
    assert.ok(
      outOfStockCount >= 1,
      "Expected at least one out-of-stock demo listing"
    );
  });

  it("is safe to run twice without duplicates and keeps non-demo data untouched", async () => {
    // Create a manually added non-demo farmer and listing.
    const manualFarmerRes = await request(app).post("/api/auth/register").send({
      name: "Manual Farmer",
      email: "keep.me@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9988776655",
      locality: "Nagpur",
    });
    assert.equal(manualFarmerRes.status, 201);

    const manualListingRes = await request(app)
      .post("/api/produce")
      .set("Authorization", `Bearer ${manualFarmerRes.body.token}`)
      .send({
        name: "Manual Nagpur Oranges",
        category: "fruits",
        pricePerUnit: 80,
        unit: "kg",
        quantityAvailable: 12,
      });
    assert.equal(manualListingRes.status, 201);

    // Run seed twice.
    const first = await seedDatabase();
    const second = await seedDatabase();

    assert.deepEqual(first, second);

    const demoEmails = [
      ...DEMO_FARMERS.map((f) => f.email),
      ...DEMO_BUYERS.map((b) => b.email),
    ];
    const totalDemoUsers = await User.countDocuments({
      email: { $in: demoEmails },
    });
    assert.equal(totalDemoUsers, DEMO_FARMERS.length + DEMO_BUYERS.length);

    // Total counts equal demo counts + the 1 manual farmer & 1 manual listing.
    const totalUsers = await User.countDocuments({});
    const totalProduce = await Produce.countDocuments({});
    assert.equal(totalUsers, demoEmails.length + 1);
    assert.equal(totalProduce, first.listingsCount + 1);

    // Verify manual records still exist untouched.
    const keptUser = await User.findOne({ email: "keep.me@example.com" });
    assert.ok(keptUser);
    const keptListing = await Produce.findById(manualListingRes.body.listing._id);
    assert.ok(keptListing);
    assert.equal(keptListing.name, "Manual Nagpur Oranges");
  });

  it("returns 404 NOT_FOUND for non-existent valid ObjectIds on GET/PATCH/DELETE", async () => {
    const farmerRes = await request(app).post("/api/auth/register").send({
      name: "Test Farmer",
      email: "missing.id@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune",
    });
    const token = farmerRes.body.token;
    const missingId = new mongoose.Types.ObjectId().toString();

    const getRes = await request(app).get(`/api/produce/${missingId}`);
    assert.equal(getRes.status, 404);
    assert.equal(getRes.body.error.code, "NOT_FOUND");

    const patchRes = await request(app)
      .patch(`/api/produce/${missingId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ pricePerUnit: 50 });
    assert.equal(patchRes.status, 404);
    assert.equal(patchRes.body.error.code, "NOT_FOUND");

    const delRes = await request(app)
      .delete(`/api/produce/${missingId}`)
      .set("Authorization", `Bearer ${token}`);
    assert.equal(delRes.status, 404);
    assert.equal(delRes.body.error.code, "NOT_FOUND");
  });

  it("falls back safely to page=1 and limit=12 for invalid pagination query params", async () => {
    const res = await request(app).get("/api/produce?page=-3&limit=abc");
    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.page, 1);
    assert.equal(res.body.pagination.limit, 12);
  });

  it("rejects invalid JWT on POST /api/produce with 401", async () => {
    const res = await request(app)
      .post("/api/produce")
      .set("Authorization", "Bearer bad-token")
      .send({
        name: "Tomatoes",
        category: "vegetables",
        pricePerUnit: 40,
        unit: "kg",
        quantityAvailable: 5,
      });
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHORIZED");
  });

  it("covers full listing lifecycle: create -> read -> update -> pause -> reactivate -> delete", async () => {
    const farmerRes = await request(app).post("/api/auth/register").send({
      name: "Lifecycle Farmer",
      email: "lifecycle@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Kothrud",
    });
    const token = farmerRes.body.token;

    // Create
    const createRes = await request(app)
      .post("/api/produce")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Fresh Methi",
        category: "herbs",
        pricePerUnit: 20,
        unit: "bundle",
        quantityAvailable: 10,
      });
    assert.equal(createRes.status, 201);
    const id = createRes.body.listing._id;

    // Read in public catalog and detail
    const catalog1 = await request(app).get("/api/produce");
    assert.ok(catalog1.body.data.some((i) => i._id === id));
    const detail1 = await request(app).get(`/api/produce/${id}`);
    assert.equal(detail1.status, 200);
    assert.equal(detail1.body.listing.pricePerUnit, 20);

    // Update price and verify visible in catalog
    const patchRes = await request(app)
      .patch(`/api/produce/${id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ pricePerUnit: 25 });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.listing.pricePerUnit, 25);

    const detail2 = await request(app).get(`/api/produce/${id}`);
    assert.equal(detail2.body.listing.pricePerUnit, 25);

    // Pause -> hidden from public catalog & detail, visible to owner
    await request(app)
      .patch(`/api/produce/${id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ isAvailable: false });
    const catalogPaused = await request(app).get("/api/produce");
    assert.equal(catalogPaused.body.data.some((i) => i._id === id), false);
    const guestPaused = await request(app).get(`/api/produce/${id}`);
    assert.equal(guestPaused.status, 404);
    const ownerPaused = await request(app)
      .get(`/api/produce/${id}`)
      .set("Authorization", `Bearer ${token}`);
    assert.equal(ownerPaused.status, 200);

    // Reactivate -> visible again
    await request(app)
      .patch(`/api/produce/${id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ isAvailable: true });
    const catalogBack = await request(app).get("/api/produce");
    assert.ok(catalogBack.body.data.some((i) => i._id === id));

    // Soft-delete -> hidden everywhere
    const delRes = await request(app)
      .delete(`/api/produce/${id}`)
      .set("Authorization", `Bearer ${token}`);
    assert.equal(delRes.status, 200);
    const catalogAfter = await request(app).get("/api/produce");
    assert.equal(catalogAfter.body.data.some((i) => i._id === id), false);
    const ownerAfter = await request(app)
      .get(`/api/produce/${id}`)
      .set("Authorization", `Bearer ${token}`);
    assert.equal(ownerAfter.status, 404);
  });
});
