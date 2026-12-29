import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Order } from "../src/models/Order.js";
import { Rating } from "../src/models/Rating.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-25: GET /api/farmers/:id/ratings", () => {
  const app = createApp();

  let farmer;
  let buyer1;
  let buyer2;
  let produce;

  async function seedDeliveredRating({
    orderNumber,
    buyer,
    score,
    comment = "",
    createdAt,
  }) {
    const order = await Order.create({
      orderNumber,
      buyerId: buyer._id,
      farmerId: farmer._id,
      items: [
        {
          produceId: produce._id,
          produceName: produce.name,
          unit: produce.unit,
          pricePerUnit: produce.pricePerUnit,
          quantity: 1,
          lineTotal: 40,
        },
      ],
      totalAmount: 40,
      paymentMethod: "COD",
      deliveryAddress: "Secret House 99, Private Lane",
      deliveryPinCode: "411057",
      status: "delivered",
      isRated: true,
      statusHistory: [{ status: "delivered", updatedBy: farmer._id }],
    });

    const rating = await Rating.create({
      orderId: order._id,
      buyerId: buyer._id,
      farmerId: farmer._id,
      score,
      comment,
      createdAt,
    });

    return { order, rating };
  }

  before(async () => {
    await connectTestDB();
    assert.ok(
      mongoose.connection.name.endsWith("_test"),
      `Refusing to clear non-test database: ${mongoose.connection.name}`
    );
  });

  beforeEach(async () => {
    assert.ok(mongoose.connection.name.endsWith("_test"));
    await Rating.deleteMany({});
    await Order.deleteMany({});
    await Produce.deleteMany({});
    await User.deleteMany({});

    const fRes = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.us25@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
      farmName: "Patil Family Farm",
    });
    farmer = fRes.body.user;

    const b1Res = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "secret.ananya@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
      defaultAddress: "Flat 402, Secret Residency",
      defaultPinCode: "411057",
    });
    buyer1 = b1Res.body.user;

    const b2Res = await request(app).post("/api/auth/register").send({
      name: "Vikram Nair",
      email: "secret.vikram@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "9823011223",
      locality: "Pune - Baner",
      defaultAddress: "Shop 3, Secret Street",
      defaultPinCode: "411045",
    });
    buyer2 = b2Res.body.user;

    produce = await Produce.create({
      farmerId: farmer._id,
      name: "Fresh Red Tomatoes",
      category: "vegetables",
      pricePerUnit: 40,
      unit: "kg",
      quantityAvailable: 20,
      locality: "Pune - Hinjewadi",
    });
  });

  after(async () => {
    await disconnectTestDB();
  });

  it("allows guest access, orders newest first, returns summary, and exposes ONLY allowed fields", async () => {
    const baseTime = Date.now();
    await seedDeliveredRating({
      orderNumber: "FD-20261229-RV01",
      buyer: buyer1,
      score: 4,
      comment: "Older review",
      createdAt: new Date(baseTime - 60_000),
    });
    await seedDeliveredRating({
      orderNumber: "FD-20261229-RV02",
      buyer: buyer2,
      score: 5,
      comment: "Newest review",
      createdAt: new Date(baseTime - 10_000),
    });
    await User.findByIdAndUpdate(farmer._id, {
      $set: { averageRating: 4.5, ratingCount: 2 },
    });

    const res = await request(app).get(`/api/farmers/${farmer._id}/ratings`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.summary, {
      averageRating: 4.5,
      ratingCount: 2,
    });
    assert.deepEqual(res.body.pagination, {
      total: 2,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
    assert.equal(res.body.data.length, 2);

    // Newest first
    assert.equal(res.body.data[0].comment, "Newest review");
    assert.equal(res.body.data[0].buyerName, "Vikram");
    assert.equal(res.body.data[0].score, 5);
    assert.equal(res.body.data[1].comment, "Older review");
    assert.equal(res.body.data[1].buyerName, "Ananya");
    assert.equal(res.body.data[1].score, 4);

    // Strict privacy check: ONLY allowlisted keys present.
    const allowedKeys = ["_id", "buyerName", "comment", "createdAt", "score"];
    for (const review of res.body.data) {
      assert.deepEqual(Object.keys(review).sort(), allowedKeys.sort());
      assert.equal(review.email, undefined);
      assert.equal(review.phone, undefined);
      assert.equal(review.address, undefined);
      assert.equal(review.defaultAddress, undefined);
      assert.equal(review.defaultPinCode, undefined);
      assert.equal(review.buyerId, undefined);
      assert.equal(review.orderId, undefined);
      assert.equal(review.farmerId, undefined);
      assert.equal(review.passwordHash, undefined);
    }

    const rawJson = JSON.stringify(res.body);
    assert.ok(!rawJson.includes("secret.ananya@example.com"));
    assert.ok(!rawJson.includes("8765432109"));
    assert.ok(!rawJson.includes("Secret Residency"));
    assert.ok(!rawJson.includes("Secret House 99"));
    assert.ok(!rawJson.includes("Ananya Sharma"));
  });

  it("paginates reviews cleanly, defaults limit to 10, and caps limit at 50", async () => {
    const baseTime = Date.now();
    for (let i = 0; i < 12; i += 1) {
      await seedDeliveredRating({
        orderNumber: `FD-20261229-PG${String(i).padStart(2, "0")}`,
        buyer: i % 2 === 0 ? buyer1 : buyer2,
        score: 5,
        comment: `Review #${i}`,
        createdAt: new Date(baseTime - (12 - i) * 1000),
      });
    }
    await User.findByIdAndUpdate(farmer._id, {
      $set: { averageRating: 5, ratingCount: 12 },
    });

    // Default limit = 10
    const p1 = await request(app).get(`/api/farmers/${farmer._id}/ratings`);
    assert.equal(p1.status, 200);
    assert.equal(p1.body.data.length, 10);
    assert.equal(p1.body.data[0].comment, "Review #11");
    assert.deepEqual(p1.body.pagination, {
      total: 12,
      page: 1,
      limit: 10,
      totalPages: 2,
    });

    // Custom page & limit
    const p2 = await request(app).get(
      `/api/farmers/${farmer._id}/ratings?page=2&limit=5`
    );
    assert.equal(p2.status, 200);
    assert.equal(p2.body.data.length, 5);
    assert.equal(p2.body.data[0].comment, "Review #6");
    assert.deepEqual(p2.body.pagination, {
      total: 12,
      page: 2,
      limit: 5,
      totalPages: 3,
    });

    // Cap limit at 50
    const capped = await request(app).get(
      `/api/farmers/${farmer._id}/ratings?limit=200`
    );
    assert.equal(capped.status, 200);
    assert.equal(capped.body.pagination.limit, 50);

    // Invalid query params fall back safely
    const fallback = await request(app).get(
      `/api/farmers/${farmer._id}/ratings?page=0&limit=abc`
    );
    assert.equal(fallback.status, 200);
    assert.equal(fallback.body.pagination.page, 1);
    assert.equal(fallback.body.pagination.limit, 10);
  });

  it("returns empty list and zeroed summary when farmer has no reviews", async () => {
    const res = await request(app).get(`/api/farmers/${farmer._id}/ratings`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.summary, {
      averageRating: 0,
      ratingCount: 0,
    });
    assert.deepEqual(res.body.data, []);
    assert.deepEqual(res.body.pagination, {
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 0,
    });
  });

  it("returns 400 for invalid ID and 404 for missing user or non-farmer", async () => {
    const badRes = await request(app).get("/api/farmers/not-a-valid-id/ratings");
    assert.equal(badRes.status, 400);
    assert.equal(badRes.body.error.code, "INVALID_ID");

    const missingId = new mongoose.Types.ObjectId();
    const missingRes = await request(app).get(
      `/api/farmers/${missingId}/ratings`
    );
    assert.equal(missingRes.status, 404);
    assert.equal(missingRes.body.error.code, "NOT_FOUND");

    // Existing buyer ID -> 404 (not a farmer)
    const buyerRes = await request(app).get(
      `/api/farmers/${buyer1._id}/ratings`
    );
    assert.equal(buyerRes.status, 404);
    assert.equal(buyerRes.body.error.code, "NOT_FOUND");
  });
});
