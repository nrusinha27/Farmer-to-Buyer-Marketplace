import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Order } from "../src/models/Order.js";
import { restoreOrderStock } from "../src/utils/orderStock.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-20: PATCH /api/orders/:id/accept & /reject", () => {
  const app = createApp();

  let farmer1;
  let farmer1Token;
  let farmer2Token;
  let buyer;
  let buyerToken;
  let activeProduce;
  let pausedProduce;
  let deletedProduce;

  async function createOrderForFarmer1({
    orderNumber = "FD-20261229-A001",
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
      buyerId: buyer._id,
      farmerId: farmer1._id,
      items: orderItems,
      totalAmount,
      paymentMethod: "COD",
      deliveryAddress: "Flat 402, Green Park Residency",
      deliveryPinCode: "411057",
      status,
      stockRestored,
      statusHistory: [{ status: "pending", updatedBy: buyer._id }],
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

    const f1Res = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.us20@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
    });
    farmer1 = f1Res.body.user;
    farmer1Token = f1Res.body.token;

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "meera.us20@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9765022334",
      locality: "Pune - Mulshi",
    });
    farmer2Token = f2Res.body.token;

    const bRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.us20@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyer = bRes.body.user;
    buyerToken = bRes.body.token;

    activeProduce = await Produce.create({
      farmerId: farmer1._id,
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
      farmerId: farmer1._id,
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
      farmerId: farmer1._id,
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

  it("accepts a pending order, updates statusHistory, and leaves stock unchanged", async () => {
    const order = await createOrderForFarmer1();

    const res = await request(app)
      .patch(`/api/orders/${order._id}/accept`)
      .set("Authorization", `Bearer ${farmer1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.order.status, "accepted");
    assert.equal(res.body.order.stockRestored, false);
    assert.equal(res.body.order.statusHistory.length, 2);
    assert.equal(res.body.order.statusHistory[1].status, "accepted");
    assert.equal(
      String(res.body.order.statusHistory[1].updatedBy),
      String(farmer1._id)
    );
    assert.equal(res.body.order.buyer.email, undefined);
    assert.equal(res.body.order.buyer.passwordHash, undefined);

    const freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, 10);
  });

  it("rejects a pending order with optional reason and restores stock once", async () => {
    const order = await createOrderForFarmer1();

    const res = await request(app)
      .patch(`/api/orders/${order._id}/reject`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ rejectionReason: "Morning harvest ran short." });

    assert.equal(res.status, 200);
    assert.equal(res.body.order.status, "rejected");
    assert.equal(res.body.order.rejectionReason, "Morning harvest ran short.");
    assert.equal(res.body.order.stockRestored, true);
    assert.equal(res.body.order.statusHistory.length, 2);
    assert.equal(res.body.order.statusHistory[1].status, "rejected");
    assert.equal(res.body.warning, undefined);

    const freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, 13);
  });

  it("rejects a pending order with no request body (reason is optional)", async () => {
    const order = await createOrderForFarmer1();

    const res = await request(app)
      .patch(`/api/orders/${order._id}/reject`)
      .set("Authorization", `Bearer ${farmer1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.order.status, "rejected");
    assert.equal(res.body.order.rejectionReason, "");
    assert.equal(res.body.order.stockRestored, true);
  });

  it("restores stock for paused and soft-deleted listings without changing flags", async () => {
    const order = await createOrderForFarmer1({
      orderNumber: "FD-20261229-A002",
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
      .patch(`/api/orders/${order._id}/reject`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ rejectionReason: "No longer harvesting this week." });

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

  it("rejects rejectionReason longer than 300 characters with 400", async () => {
    const order = await createOrderForFarmer1();

    const res = await request(app)
      .patch(`/api/orders/${order._id}/reject`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ rejectionReason: "a".repeat(301) });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");

    const unchanged = await Order.findById(order._id);
    assert.equal(unchanged.status, "pending");
    assert.equal(unchanged.stockRestored, false);
  });

  it("blocks double accept, double reject, accept after reject, and reject after accept", async () => {
    const order1 = await createOrderForFarmer1({
      orderNumber: "FD-20261229-A003",
    });

    const firstAccept = await request(app)
      .patch(`/api/orders/${order1._id}/accept`)
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(firstAccept.status, 200);

    const secondAccept = await request(app)
      .patch(`/api/orders/${order1._id}/accept`)
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(secondAccept.status, 409);

    const rejectAfterAccept = await request(app)
      .patch(`/api/orders/${order1._id}/reject`)
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(rejectAfterAccept.status, 409);

    const order2 = await createOrderForFarmer1({
      orderNumber: "FD-20261229-A004",
    });

    const firstReject = await request(app)
      .patch(`/api/orders/${order2._id}/reject`)
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(firstReject.status, 200);

    const secondReject = await request(app)
      .patch(`/api/orders/${order2._id}/reject`)
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(secondReject.status, 409);

    const acceptAfterReject = await request(app)
      .patch(`/api/orders/${order2._id}/accept`)
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(acceptAfterReject.status, 409);

    // Stock should have been restored exactly once (+3, not +6).
    const freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, 13);
  });

  it("handles simultaneous accept/reject requests atomically", async () => {
    const orderA = await createOrderForFarmer1({
      orderNumber: "FD-20261229-S001",
    });
    const [a1, a2] = await Promise.all([
      request(app)
        .patch(`/api/orders/${orderA._id}/accept`)
        .set("Authorization", `Bearer ${farmer1Token}`),
      request(app)
        .patch(`/api/orders/${orderA._id}/accept`)
        .set("Authorization", `Bearer ${farmer1Token}`),
    ]);
    assert.deepEqual([a1.status, a2.status].sort((x, y) => x - y), [200, 409]);

    const orderB = await createOrderForFarmer1({
      orderNumber: "FD-20261229-S002",
    });
    const [r1, r2] = await Promise.all([
      request(app)
        .patch(`/api/orders/${orderB._id}/reject`)
        .set("Authorization", `Bearer ${farmer1Token}`),
      request(app)
        .patch(`/api/orders/${orderB._id}/reject`)
        .set("Authorization", `Bearer ${farmer1Token}`),
    ]);
    assert.deepEqual([r1.status, r2.status].sort((x, y) => x - y), [200, 409]);

    const orderC = await createOrderForFarmer1({
      orderNumber: "FD-20261229-S003",
    });
    const [c1, c2] = await Promise.all([
      request(app)
        .patch(`/api/orders/${orderC._id}/accept`)
        .set("Authorization", `Bearer ${farmer1Token}`),
      request(app)
        .patch(`/api/orders/${orderC._id}/reject`)
        .set("Authorization", `Bearer ${farmer1Token}`),
    ]);
    assert.deepEqual([c1.status, c2.status].sort((x, y) => x - y), [200, 409]);

    const winnerOrder = await Order.findById(orderC._id);
    const expectedAfterB = 13; // only one reject from orderB (+3)
    const expectedFinal =
      winnerOrder.status === "rejected" ? expectedAfterB + 3 : expectedAfterB;

    const freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, expectedFinal);
  });

  it("returns 409 for all non-pending order statuses", async () => {
    const statuses = [
      "accepted",
      "out_for_delivery",
      "delivered",
      "rejected",
      "cancelled",
    ];

    for (let i = 0; i < statuses.length; i += 1) {
      const status = statuses[i];
      const order = await createOrderForFarmer1({
        orderNumber: `FD-20261229-N00${i}`,
        status,
        stockRestored: status === "rejected" || status === "cancelled",
      });

      const acceptRes = await request(app)
        .patch(`/api/orders/${order._id}/accept`)
        .set("Authorization", `Bearer ${farmer1Token}`);
      assert.equal(acceptRes.status, 409, `accept should fail for ${status}`);

      const rejectRes = await request(app)
        .patch(`/api/orders/${order._id}/reject`)
        .set("Authorization", `Bearer ${farmer1Token}`);
      assert.equal(rejectRes.status, 409, `reject should fail for ${status}`);
    }

    const freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, 10);
  });

  it("enforces auth, farmer role, ownership, invalid ID, and not found", async () => {
    const order = await createOrderForFarmer1();

    // No token -> 401
    assert.equal(
      (await request(app).patch(`/api/orders/${order._id}/accept`)).status,
      401
    );
    assert.equal(
      (await request(app).patch(`/api/orders/${order._id}/reject`)).status,
      401
    );

    // Buyer role -> 403
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${order._id}/accept`)
          .set("Authorization", `Bearer ${buyerToken}`)
      ).status,
      403
    );
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${order._id}/reject`)
          .set("Authorization", `Bearer ${buyerToken}`)
      ).status,
      403
    );

    // Another farmer -> 403
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${order._id}/accept`)
          .set("Authorization", `Bearer ${farmer2Token}`)
      ).status,
      403
    );
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${order._id}/reject`)
          .set("Authorization", `Bearer ${farmer2Token}`)
      ).status,
      403
    );

    // Invalid ID -> 400
    assert.equal(
      (
        await request(app)
          .patch("/api/orders/not-a-valid-id/accept")
          .set("Authorization", `Bearer ${farmer1Token}`)
      ).status,
      400
    );
    assert.equal(
      (
        await request(app)
          .patch("/api/orders/not-a-valid-id/reject")
          .set("Authorization", `Bearer ${farmer1Token}`)
      ).status,
      400
    );

    // Missing order -> 404
    const missingId = new mongoose.Types.ObjectId();
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${missingId}/accept`)
          .set("Authorization", `Bearer ${farmer1Token}`)
      ).status,
      404
    );
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${missingId}/reject`)
          .set("Authorization", `Bearer ${farmer1Token}`)
      ).status,
      404
    );
  });

  it("restoreOrderStock reports missing produce items without blocking other items", async () => {
    const missingProduceId = new mongoose.Types.ObjectId();
    const fakeOrder = {
      _id: new mongoose.Types.ObjectId(),
      orderNumber: "FD-20261229-MISS",
      items: [
        {
          produceId: missingProduceId,
          produceName: "Ghost Pumpkin",
          quantity: 2,
        },
        {
          produceId: activeProduce._id,
          produceName: activeProduce.name,
          quantity: 4,
        },
      ],
    };

    const result = await restoreOrderStock(fakeOrder);
    assert.equal(result.failed.length, 1);
    assert.equal(result.failed[0].produceId, String(missingProduceId));
    assert.equal(result.restored.length, 1);
    assert.equal(result.restored[0].produceId, String(activeProduce._id));

    const freshProduce = await Produce.findById(activeProduce._id);
    assert.equal(freshProduce.quantityAvailable, 14);
  });
});
