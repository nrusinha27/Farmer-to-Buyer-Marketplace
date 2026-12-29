import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Order } from "../src/models/Order.js";
import { Rating } from "../src/models/Rating.js";
import { seedDatabase } from "../src/seed/seed.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-24: Rating model & POST /api/ratings", () => {
  const app = createApp();

  let farmer;
  let farmerToken;
  let buyer1;
  let buyer1Token;
  let buyer2;
  let buyer2Token;
  let produce;

  async function createOrder({
    orderNumber,
    buyer = buyer1,
    targetFarmer = farmer,
    status = "delivered",
    isRated = false,
  }) {
    return Order.create({
      orderNumber,
      buyerId: buyer._id,
      farmerId: targetFarmer._id,
      items: [
        {
          produceId: produce._id,
          produceName: produce.name,
          unit: produce.unit,
          pricePerUnit: produce.pricePerUnit,
          quantity: 2,
          lineTotal: 80,
        },
      ],
      totalAmount: 80,
      paymentMethod: "COD",
      deliveryAddress: "Flat 402, Green Park Residency",
      deliveryPinCode: "411057",
      status,
      isRated,
      statusHistory: [{ status, updatedBy: targetFarmer._id }],
    });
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
      email: "ramesh.us24@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
    });
    farmer = fRes.body.user;
    farmerToken = fRes.body.token;

    const b1Res = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.us24@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyer1 = b1Res.body.user;
    buyer1Token = b1Res.body.token;

    const b2Res = await request(app).post("/api/auth/register").send({
      name: "Vikram Joshi",
      email: "vikram.us24@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "9823011223",
      locality: "Pune - Baner",
    });
    buyer2 = b2Res.body.user;
    buyer2Token = b2Res.body.token;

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

  it("creates a rating for a delivered order, ignores spoofed IDs, sets isRated, and attaches rating to GET /api/orders/:id", async () => {
    const order = await createOrder({ orderNumber: "FD-20261229-RT01" });

    const res = await request(app)
      .post("/api/ratings")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({
        orderId: String(order._id),
        score: 5,
        comment: "Very fresh tomatoes!",
        // Attempt to spoof buyerId and farmerId — must be ignored.
        buyerId: String(buyer2._id),
        farmerId: String(buyer2._id),
      });

    assert.equal(res.status, 201);
    assert.equal(String(res.body.rating.buyerId), String(buyer1._id));
    assert.equal(String(res.body.rating.farmerId), String(farmer._id));
    assert.equal(res.body.rating.score, 5);
    assert.equal(res.body.rating.comment, "Very fresh tomatoes!");
    assert.equal(res.body.farmerRating.averageRating, 5);
    assert.equal(res.body.farmerRating.ratingCount, 1);
    assert.equal(res.body.warning, undefined);

    const freshOrder = await Order.findById(order._id);
    assert.equal(freshOrder.isRated, true);

    const freshFarmer = await User.findById(farmer._id);
    assert.equal(freshFarmer.averageRating, 5);
    assert.equal(freshFarmer.ratingCount, 1);

    const detailRes = await request(app)
      .get(`/api/orders/${order._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.order.isRated, true);
    assert.equal(detailRes.body.order.rating.score, 5);
    assert.equal(detailRes.body.order.rating.comment, "Very fresh tomatoes!");
  });

  it("rounds farmer averageRating to 1 decimal place across multiple ratings", async () => {
    const scores = [5, 4, 4]; // avg = 13 / 3 = 4.333... -> 4.3
    for (let i = 0; i < scores.length; i += 1) {
      const order = await createOrder({
        orderNumber: `FD-20261229-AVG${i}`,
      });
      const res = await request(app)
        .post("/api/ratings")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send({ orderId: String(order._id), score: scores[i] });
      assert.equal(res.status, 201);
    }

    const freshFarmer = await User.findById(farmer._id);
    assert.equal(freshFarmer.ratingCount, 3);
    assert.equal(freshFarmer.averageRating, 4.3);
  });

  it("blocks duplicate rating on the same order with 409", async () => {
    const order = await createOrder({ orderNumber: "FD-20261229-DUP1" });

    const first = await request(app)
      .post("/api/ratings")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ orderId: String(order._id), score: 4 });
    assert.equal(first.status, 201);

    const second = await request(app)
      .post("/api/ratings")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ orderId: String(order._id), score: 2 });
    assert.equal(second.status, 409);
    assert.equal(second.body.error.code, "CONFLICT");

    const ratingsCount = await Rating.countDocuments({ orderId: order._id });
    assert.equal(ratingsCount, 1);

    const freshFarmer = await User.findById(farmer._id);
    assert.equal(freshFarmer.ratingCount, 1);
    assert.equal(freshFarmer.averageRating, 4);
  });

  it("handles simultaneous ratings on the same order and across multiple orders accurately", async () => {
    // 1. Two simultaneous ratings for the SAME order -> [201, 409]
    const sameOrder = await createOrder({ orderNumber: "FD-20261229-SIM0" });
    const [r1, r2] = await Promise.all([
      request(app)
        .post("/api/ratings")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send({ orderId: String(sameOrder._id), score: 5 }),
      request(app)
        .post("/api/ratings")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send({ orderId: String(sameOrder._id), score: 1 }),
    ]);
    assert.deepEqual([r1.status, r2.status].sort((x, y) => x - y), [201, 409]);
    assert.equal(await Rating.countDocuments({ orderId: sameOrder._id }), 1);

    const winnerScore = (await Rating.findOne({ orderId: sameOrder._id })).score;

    // 2. Five simultaneous ratings for FIVE different delivered orders of the SAME farmer
    const extraScores = [5, 4, 4, 3, 5];
    const orders = await Promise.all(
      extraScores.map((_, idx) =>
        createOrder({ orderNumber: `FD-20261229-SIM${idx + 1}` })
      )
    );

    const responses = await Promise.all(
      orders.map((ord, idx) =>
        request(app)
          .post("/api/ratings")
          .set("Authorization", `Bearer ${buyer1Token}`)
          .send({ orderId: String(ord._id), score: extraScores[idx] })
      )
    );
    assert.ok(responses.every((res) => res.status === 201));

    const allScores = [winnerScore, ...extraScores];
    const expectedAvg = Number(
      (allScores.reduce((a, b) => a + b, 0) / allScores.length).toFixed(1)
    );

    const freshFarmer = await User.findById(farmer._id);
    assert.equal(freshFarmer.ratingCount, allScores.length);
    assert.equal(freshFarmer.averageRating, expectedAvg);
  });

  it("rejects invalid inputs with 400", async () => {
    const order = await createOrder({ orderNumber: "FD-20261229-VAL1" });

    const invalidPayloads = [
      { score: 5 }, // missing orderId
      { orderId: "not-a-valid-id", score: 5 }, // invalid ObjectId
      { orderId: String(order._id) }, // missing score
      { orderId: String(order._id), score: 0 }, // below 1
      { orderId: String(order._id), score: 6 }, // above 5
      { orderId: String(order._id), score: 4.5 }, // decimal
      { orderId: String(order._id), score: "5" }, // string instead of integer
      { orderId: String(order._id), score: 5, comment: "x".repeat(501) }, // > 500 chars
    ];

    for (const body of invalidPayloads) {
      const res = await request(app)
        .post("/api/ratings")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send(body);
      assert.equal(
        res.status,
        400,
        `expected 400 for payload=${JSON.stringify(body).slice(0, 80)}`
      );
    }

    assert.equal(await Rating.countDocuments({}), 0);
  });

  it("rejects non-delivered orders with 409", async () => {
    const statuses = [
      "pending",
      "accepted",
      "out_for_delivery",
      "rejected",
      "cancelled",
    ];

    for (let i = 0; i < statuses.length; i += 1) {
      const order = await createOrder({
        orderNumber: `FD-20261229-ND0${i}`,
        status: statuses[i],
      });

      const res = await request(app)
        .post("/api/ratings")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send({ orderId: String(order._id), score: 5 });

      assert.equal(res.status, 409, `expected 409 for status=${statuses[i]}`);
      assert.equal(res.body.error.code, "CONFLICT");
    }

    assert.equal(await Rating.countDocuments({}), 0);
  });

  it("enforces auth, buyer role, ownership, and missing order", async () => {
    const order = await createOrder({ orderNumber: "FD-20261229-SEC1" });

    // No token -> 401
    assert.equal(
      (
        await request(app)
          .post("/api/ratings")
          .send({ orderId: String(order._id), score: 5 })
      ).status,
      401
    );

    // Farmer -> 403
    assert.equal(
      (
        await request(app)
          .post("/api/ratings")
          .set("Authorization", `Bearer ${farmerToken}`)
          .send({ orderId: String(order._id), score: 5 })
      ).status,
      403
    );

    // Another buyer -> 403
    assert.equal(
      (
        await request(app)
          .post("/api/ratings")
          .set("Authorization", `Bearer ${buyer2Token}`)
          .send({ orderId: String(order._id), score: 5 })
      ).status,
      403
    );

    // Missing order -> 404
    const missingId = new mongoose.Types.ObjectId();
    assert.equal(
      (
        await request(app)
          .post("/api/ratings")
          .set("Authorization", `Bearer ${buyer1Token}`)
          .send({ orderId: String(missingId), score: 5 })
      ).status,
      404
    );
  });

  it("rolls back Rating when updating order.isRated fails, and returns warning when farmer sync fails", async () => {
    const order1 = await createOrder({ orderNumber: "FD-20261229-PF01" });
    const origOrderUpdateOne = Order.updateOne;
    Order.updateOne = async () => {
      throw new Error("Simulated order update failure");
    };

    try {
      const failRes = await request(app)
        .post("/api/ratings")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send({ orderId: String(order1._id), score: 4 });
      assert.equal(failRes.status, 500);
    } finally {
      Order.updateOne = origOrderUpdateOne;
    }

    // Rolled back cleanly — no orphan rating left behind.
    assert.equal(await Rating.countDocuments({ orderId: order1._id }), 0);
    assert.equal((await Order.findById(order1._id)).isRated, false);

    // Farmer aggregation update failure: Rating and isRated stay committed, 201 + warning returned.
    const order2 = await createOrder({ orderNumber: "FD-20261229-PF02" });
    const origUserUpdate = User.findByIdAndUpdate;
    User.findByIdAndUpdate = async () => {
      throw new Error("Simulated user update failure");
    };

    try {
      const warnRes = await request(app)
        .post("/api/ratings")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send({ orderId: String(order2._id), score: 5 });
      assert.equal(warnRes.status, 201);
      assert.equal(warnRes.body.farmerRating, null);
      assert.equal(typeof warnRes.body.warning, "string");
      assert.ok(warnRes.body.warning.length > 0);
    } finally {
      User.findByIdAndUpdate = origUserUpdate;
    }

    assert.equal(await Rating.countDocuments({ orderId: order2._id }), 1);
    assert.equal((await Order.findById(order2._id)).isRated, true);
  });

  it("re-seeds safely without deleting ratings on mixed manual+demo orders and keeps farmer average accurate", async () => {
    await seedDatabase();

    const demoFarmer = await User.findOne({
      email: "ramesh.demo@farmdirect.in",
    });
    const demoProduce = await Produce.findOne({ farmerId: demoFarmer._id });

    // Create a mixed order: manual buyer1 -> demo farmer, delivered & rated 4.
    const mixedOrder = await Order.create({
      orderNumber: "FD-20261229-MIX1",
      buyerId: buyer1._id,
      farmerId: demoFarmer._id,
      items: [
        {
          produceId: demoProduce._id,
          produceName: demoProduce.name,
          unit: demoProduce.unit,
          pricePerUnit: demoProduce.pricePerUnit,
          quantity: 1,
          lineTotal: demoProduce.pricePerUnit,
        },
      ],
      totalAmount: demoProduce.pricePerUnit,
      paymentMethod: "COD",
      deliveryAddress: "Flat 402, Green Park Residency",
      deliveryPinCode: "411057",
      status: "delivered",
      isRated: false,
      statusHistory: [{ status: "delivered", updatedBy: demoFarmer._id }],
    });

    const rateRes = await request(app)
      .post("/api/ratings")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({
        orderId: String(mixedOrder._id),
        score: 4,
        comment: "Great produce from demo farmer!",
      });
    assert.equal(rateRes.status, 201);

    // Also add a rating to an UNRATED DEMO-only delivered order — this one SHOULD be cleaned up on re-seed (no orphan).
    const demoOnlyDelivered = await Order.findOne({
      buyerId: { $ne: buyer1._id },
      farmerId: { $in: (await User.find({ role: "farmer", email: /@farmdirect\.in$/ })).map((u) => u._id) },
      status: "delivered",
      isRated: false,
    });
    assert.ok(demoOnlyDelivered);
    await Rating.create({
      orderId: demoOnlyDelivered._id,
      buyerId: demoOnlyDelivered.buyerId,
      farmerId: demoOnlyDelivered.farmerId,
      score: 2,
      comment: "Demo-only rating should be cleaned on re-seed.",
    });

    // Re-seed TWICE.
    await seedDatabase();
    await seedDatabase();

    // Mixed order AND its rating must survive.
    assert.ok(await Order.findById(mixedOrder._id));
    const survivingRating = await Rating.findOne({ orderId: mixedOrder._id });
    assert.ok(survivingRating);
    assert.equal(survivingRating.score, 4);

    // Demo-only rating must be cleaned up (no orphan).
    assert.equal(
      await Rating.findOne({ orderId: demoOnlyDelivered._id }),
      null
    );

    // Demo farmer's summary must reflect BOTH its 1 seeded demo review (5★) and the surviving mixed-order rating (4★).
    const refreshedDemoFarmer = await User.findById(demoFarmer._id);
    assert.equal(refreshedDemoFarmer.ratingCount, 2);
    assert.equal(refreshedDemoFarmer.averageRating, 4.5);
  });
});
