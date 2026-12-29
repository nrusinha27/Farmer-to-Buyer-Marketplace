import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Order } from "../src/models/Order.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-22: PATCH /api/orders/:id/cancel", () => {
  const app = createApp();

  let farmer;
  let farmerToken;
  let buyer1;
  let buyer1Token;
  let buyer2Token;
  let activeProduce;
  let pausedProduce;
  let deletedProduce;

  async function createOrderForBuyer1({
    orderNumber = "FD-20261229-C001",
    status = "pending",
    items,
    stockRestored = false,
  } = {}) {
    const orderItems = items || [
      {
        produceId: activeProduce._id,
        produceName: activeProduce.name,
        unit: activeProduce.unit,
        pricePerUnit: activeProduce.pricePerUnit,
        quantity: 3,
        lineTotal: 120,
      },
    ];
    const totalAmount = orderItems.reduce((sum, i) => sum + i.lineTotal, 0);

    return Order.create({
      orderNumber,
      buyerId: buyer1._id,
      farmerId: farmer._id,
      items: orderItems,
      totalAmount,
      paymentMethod: "COD",
      deliveryAddress: "Flat 402, Green Park Residency",
      deliveryPinCode: "411057",
      status,
      stockRestored,
      statusHistory: [{ status: "pending", updatedBy: buyer1._id }],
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
    await Order.deleteMany({});
    await Produce.deleteMany({});
    await User.deleteMany({});

    const fRes = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.us22@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
    });
    farmer = fRes.body.user;
    farmerToken = fRes.body.token;

    const b1Res = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.us22@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyer1 = b1Res.body.user;
    buyer1Token = b1Res.body.token;

    const b2Res = await request(app).post("/api/auth/register").send({
      name: "Vikram Joshi",
      email: "vikram.us22@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "9823011223",
      locality: "Pune - Baner",
    });
    buyer2Token = b2Res.body.token;

    activeProduce = await Produce.create({
      farmerId: farmer._id,
      name: "Fresh Red Tomatoes",
      category: "vegetables",
      pricePerUnit: 40,
      unit: "kg",
      quantityAvailable: 10,
      locality: "Pune - Hinjewadi",
      isAvailable: true,
      isDeleted: false,
    });

    pausedProduce = await Produce.create({
      farmerId: farmer._id,
      name: "Paused Spinach",
      category: "vegetables",
      pricePerUnit: 25,
      unit: "bundle",
      quantityAvailable: 2,
      locality: "Pune - Hinjewadi",
      isAvailable: false,
      isDeleted: false,
    });

    deletedProduce = await Produce.create({
      farmerId: farmer._id,
      name: "Deleted Onions",
      category: "vegetables",
      pricePerUnit: 30,
      unit: "kg",
      quantityAvailable: 4,
      locality: "Pune - Hinjewadi",
      isAvailable: false,
      isDeleted: true,
    });
  });

  after(async () => {
    await disconnectTestDB();
  });

  it("cancels a pending order, appends statusHistory, hides private fields, and restores stock", async () => {
    const order = await createOrderForBuyer1();

    const res = await request(app)
      .patch(`/api/orders/${order._id}/cancel`)
      .set("Authorization", `Bearer ${buyer1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.order.status, "cancelled");
    assert.equal(res.body.order.stockRestored, true);
    assert.equal(res.body.order.statusHistory.length, 2);
    assert.equal(res.body.order.statusHistory[1].status, "cancelled");
    assert.equal(
      String(res.body.order.statusHistory[1].updatedBy),
      String(buyer1._id)
    );
    assert.equal(res.body.order.farmer.email, undefined);
    assert.equal(res.body.order.farmer.passwordHash, undefined);
    assert.equal(res.body.warning, undefined);

    const freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, 13);
  });

  it("restores stock for paused and soft-deleted listings without changing flags", async () => {
    const order = await createOrderForBuyer1({
      orderNumber: "FD-20261229-C002",
      items: [
        {
          produceId: pausedProduce._id,
          produceName: pausedProduce.name,
          unit: pausedProduce.unit,
          pricePerUnit: pausedProduce.pricePerUnit,
          quantity: 5,
          lineTotal: 125,
        },
        {
          produceId: deletedProduce._id,
          produceName: deletedProduce.name,
          unit: deletedProduce.unit,
          pricePerUnit: deletedProduce.pricePerUnit,
          quantity: 6,
          lineTotal: 180,
        },
      ],
    });

    const res = await request(app)
      .patch(`/api/orders/${order._id}/cancel`)
      .set("Authorization", `Bearer ${buyer1Token}`);

    assert.equal(res.status, 200);

    const freshPaused = await Produce.findById(pausedProduce._id);
    assert.equal(freshPaused.quantityAvailable, 7);
    assert.equal(freshPaused.isAvailable, false);
    assert.equal(freshPaused.isDeleted, false);

    const freshDeleted = await Produce.findById(deletedProduce._id);
    assert.equal(freshDeleted.quantityAvailable, 10);
    assert.equal(freshDeleted.isAvailable, false);
    assert.equal(freshDeleted.isDeleted, true);
  });

  it("returns warning when a produce item is missing during cancel, while restoring remaining items", async () => {
    const missingId = new mongoose.Types.ObjectId();
    const order = await createOrderForBuyer1({
      orderNumber: "FD-20261229-C003",
      items: [
        {
          produceId: missingId,
          produceName: "Missing Produce",
          unit: "kg",
          pricePerUnit: 50,
          quantity: 2,
          lineTotal: 100,
        },
        {
          produceId: activeProduce._id,
          produceName: activeProduce.name,
          unit: activeProduce.unit,
          pricePerUnit: activeProduce.pricePerUnit,
          quantity: 4,
          lineTotal: 160,
        },
      ],
    });

    const res = await request(app)
      .patch(`/api/orders/${order._id}/cancel`)
      .set("Authorization", `Bearer ${buyer1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.order.status, "cancelled");
    assert.equal(res.body.order.stockRestored, true);
    assert.equal(typeof res.body.warning, "string");
    assert.ok(res.body.warning.length > 0);

    const freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, 14);
  });

  it("rejects repeated cancel requests with 409 and restores stock only once", async () => {
    const order = await createOrderForBuyer1({
      orderNumber: "FD-20261229-C004",
    });

    const first = await request(app)
      .patch(`/api/orders/${order._id}/cancel`)
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(first.status, 200);

    const second = await request(app)
      .patch(`/api/orders/${order._id}/cancel`)
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(second.status, 409);
    assert.equal(second.body.error.code, "CONFLICT");

    const freshOrder = await Order.findById(order._id);
    assert.equal(freshOrder.status, "cancelled");
    assert.equal(freshOrder.statusHistory.length, 2);

    const freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, 13);
  });

  it("handles simultaneous cancel/cancel, cancel/accept, and cancel/reject races atomically", async () => {
    // 1. cancel vs cancel
    const orderA = await createOrderForBuyer1({
      orderNumber: "FD-20261229-R001",
    });
    const [cc1, cc2] = await Promise.all([
      request(app)
        .patch(`/api/orders/${orderA._id}/cancel`)
        .set("Authorization", `Bearer ${buyer1Token}`),
      request(app)
        .patch(`/api/orders/${orderA._id}/cancel`)
        .set("Authorization", `Bearer ${buyer1Token}`),
    ]);
    assert.deepEqual([cc1.status, cc2.status].sort((x, y) => x - y), [200, 409]);

    let freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, 13); // restored once (+3)

    // 2. cancel vs accept
    const orderB = await createOrderForBuyer1({
      orderNumber: "FD-20261229-R002",
    });
    const [ca1, ca2] = await Promise.all([
      request(app)
        .patch(`/api/orders/${orderB._id}/cancel`)
        .set("Authorization", `Bearer ${buyer1Token}`),
      request(app)
        .patch(`/api/orders/${orderB._id}/accept`)
        .set("Authorization", `Bearer ${farmerToken}`),
    ]);
    assert.deepEqual([ca1.status, ca2.status].sort((x, y) => x - y), [200, 409]);

    const winnerB = await Order.findById(orderB._id);
    const expectedAfterB = winnerB.status === "cancelled" ? 16 : 13;
    freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, expectedAfterB);

    // 3. cancel vs reject (exactly one restores stock)
    const orderC = await createOrderForBuyer1({
      orderNumber: "FD-20261229-R003",
    });
    const [cr1, cr2] = await Promise.all([
      request(app)
        .patch(`/api/orders/${orderC._id}/cancel`)
        .set("Authorization", `Bearer ${buyer1Token}`),
      request(app)
        .patch(`/api/orders/${orderC._id}/reject`)
        .set("Authorization", `Bearer ${farmerToken}`),
    ]);
    assert.deepEqual([cr1.status, cr2.status].sort((x, y) => x - y), [200, 409]);

    freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, expectedAfterB + 3);
  });

  it("returns 409 for all non-pending order statuses without touching stock", async () => {
    const statuses = [
      "accepted",
      "out_for_delivery",
      "delivered",
      "rejected",
      "cancelled",
    ];

    for (let i = 0; i < statuses.length; i += 1) {
      const status = statuses[i];
      const order = await createOrderForBuyer1({
        orderNumber: `FD-20261229-N00${i}`,
        status,
        stockRestored: status === "rejected" || status === "cancelled",
      });

      const res = await request(app)
        .patch(`/api/orders/${order._id}/cancel`)
        .set("Authorization", `Bearer ${buyer1Token}`);

      assert.equal(res.status, 409, `cancel should fail for ${status}`);
      assert.equal(res.body.error.code, "CONFLICT");
    }

    const freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, 10);
  });

  it("enforces auth, buyer role, ownership, invalid ID, and not found", async () => {
    const order = await createOrderForBuyer1();

    // No token -> 401
    assert.equal(
      (await request(app).patch(`/api/orders/${order._id}/cancel`)).status,
      401
    );

    // Farmer -> 403
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${order._id}/cancel`)
          .set("Authorization", `Bearer ${farmerToken}`)
      ).status,
      403
    );

    // Another buyer -> 403
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${order._id}/cancel`)
          .set("Authorization", `Bearer ${buyer2Token}`)
      ).status,
      403
    );

    // Invalid ID -> 400
    const badIdRes = await request(app)
      .patch("/api/orders/not-a-valid-id/cancel")
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(badIdRes.status, 400);
    assert.equal(badIdRes.body.error.code, "INVALID_ID");

    // Missing order -> 404
    const missingId = new mongoose.Types.ObjectId();
    const missingRes = await request(app)
      .patch(`/api/orders/${missingId}/cancel`)
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(missingRes.status, 404);
    assert.equal(missingRes.body.error.code, "NOT_FOUND");
  });
});
