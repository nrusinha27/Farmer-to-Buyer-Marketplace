import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Order } from "../src/models/Order.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-23: PATCH /api/orders/:id/status", () => {
  const app = createApp();

  let farmer1;
  let farmer1Token;
  let farmer2Token;
  let buyer;
  let buyerToken;
  let produce;

  async function createOrderWithStatus(orderNumber, status) {
    return Order.create({
      orderNumber,
      buyerId: buyer._id,
      farmerId: farmer1._id,
      items: [
        {
          produceId: produce._id,
          produceName: produce.name,
          unit: produce.unit,
          pricePerUnit: produce.pricePerUnit,
          quantity: 3,
          lineTotal: 120,
        },
      ],
      totalAmount: 120,
      paymentMethod: "COD",
      deliveryAddress: "Flat 402, Green Park Residency",
      deliveryPinCode: "411057",
      status,
      stockRestored: status === "rejected" || status === "cancelled",
      statusHistory: [{ status, updatedBy: farmer1._id }],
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
      email: "ramesh.us23@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
    });
    farmer1 = f1Res.body.user;
    farmer1Token = f1Res.body.token;

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "meera.us23@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9765022334",
      locality: "Pune - Mulshi",
    });
    farmer2Token = f2Res.body.token;

    const bRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.us23@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyer = bRes.body.user;
    buyerToken = bRes.body.token;

    produce = await Produce.create({
      farmerId: farmer1._id,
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

  it("progresses accepted -> out_for_delivery -> delivered, appends statusHistory, and leaves stock unchanged", async () => {
    const order = await createOrderWithStatus("FD-20261229-D001", "accepted");

    const outRes = await request(app)
      .patch(`/api/orders/${order._id}/status`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ status: "out_for_delivery" });

    assert.equal(outRes.status, 200);
    assert.equal(outRes.body.order.status, "out_for_delivery");
    assert.equal(outRes.body.order.statusHistory.length, 2);
    assert.equal(outRes.body.order.statusHistory[1].status, "out_for_delivery");
    assert.equal(
      String(outRes.body.order.statusHistory[1].updatedBy),
      String(farmer1._id)
    );
    assert.equal(outRes.body.order.buyer.email, undefined);
    assert.equal(outRes.body.order.buyer.passwordHash, undefined);

    const delRes = await request(app)
      .patch(`/api/orders/${order._id}/status`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ status: "delivered" });

    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.order.status, "delivered");
    assert.equal(delRes.body.order.statusHistory.length, 3);
    assert.equal(delRes.body.order.statusHistory[2].status, "delivered");
    assert.equal(
      String(delRes.body.order.statusHistory[2].updatedBy),
      String(farmer1._id)
    );

    const freshProduce = await Produce.findById(produce._id);
    assert.equal(freshProduce.quantityAvailable, 20);
  });

  it("returns 400 VALIDATION_ERROR for missing or invalid status values", async () => {
    const order = await createOrderWithStatus("FD-20261229-D002", "accepted");
    const invalidValues = [
      undefined,
      "",
      "pending",
      "accepted",
      "rejected",
      "cancelled",
      "shipped",
      123,
    ];

    for (const status of invalidValues) {
      const res = await request(app)
        .patch(`/api/orders/${order._id}/status`)
        .set("Authorization", `Bearer ${farmer1Token}`)
        .send(status === undefined ? {} : { status });

      assert.equal(
        res.status,
        400,
        `expected 400 for status=${JSON.stringify(status)}`
      );
      assert.equal(res.body.error.code, "VALIDATION_ERROR");
    }

    const unchanged = await Order.findById(order._id);
    assert.equal(unchanged.status, "accepted");
    assert.equal(unchanged.statusHistory.length, 1);
  });

  it("blocks skipped, backward, repeated, and terminal transitions with 409", async () => {
    const cases = [
      { from: "pending", to: "out_for_delivery" }, // skipped
      { from: "pending", to: "delivered" }, // skipped
      { from: "accepted", to: "delivered" }, // skipped
      { from: "out_for_delivery", to: "out_for_delivery" }, // repeated
      { from: "delivered", to: "out_for_delivery" }, // backward
      { from: "delivered", to: "delivered" }, // repeated
      { from: "rejected", to: "out_for_delivery" }, // terminal
      { from: "rejected", to: "delivered" }, // terminal
      { from: "cancelled", to: "out_for_delivery" }, // terminal
      { from: "cancelled", to: "delivered" }, // terminal
    ];

    for (let i = 0; i < cases.length; i += 1) {
      const { from, to } = cases[i];
      const order = await createOrderWithStatus(
        `FD-20261229-T0${String(i).padStart(2, "0")}`,
        from
      );

      const res = await request(app)
        .patch(`/api/orders/${order._id}/status`)
        .set("Authorization", `Bearer ${farmer1Token}`)
        .send({ status: to });

      assert.equal(res.status, 409, `expected 409 for ${from} -> ${to}`);
      assert.equal(res.body.error.code, "CONFLICT");

      const unchanged = await Order.findById(order._id);
      assert.equal(unchanged.status, from);
      assert.equal(unchanged.statusHistory.length, 1);
    }

    const freshProduce = await Produce.findById(produce._id);
    assert.equal(freshProduce.quantityAvailable, 20);
  });

  it("handles repeated sequential calls cleanly without duplicating statusHistory", async () => {
    const order = await createOrderWithStatus("FD-20261229-D003", "accepted");

    const first = await request(app)
      .patch(`/api/orders/${order._id}/status`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ status: "out_for_delivery" });
    assert.equal(first.status, 200);

    const repeat = await request(app)
      .patch(`/api/orders/${order._id}/status`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ status: "out_for_delivery" });
    assert.equal(repeat.status, 409);

    const fresh = await Order.findById(order._id);
    assert.equal(fresh.status, "out_for_delivery");
    assert.equal(fresh.statusHistory.length, 2);
  });

  it("handles simultaneous requests atomically so only one succeeds", async () => {
    const orderA = await createOrderWithStatus("FD-20261229-S001", "accepted");
    const [a1, a2] = await Promise.all([
      request(app)
        .patch(`/api/orders/${orderA._id}/status`)
        .set("Authorization", `Bearer ${farmer1Token}`)
        .send({ status: "out_for_delivery" }),
      request(app)
        .patch(`/api/orders/${orderA._id}/status`)
        .set("Authorization", `Bearer ${farmer1Token}`)
        .send({ status: "out_for_delivery" }),
    ]);
    assert.deepEqual([a1.status, a2.status].sort((x, y) => x - y), [200, 409]);

    const freshA = await Order.findById(orderA._id);
    assert.equal(freshA.status, "out_for_delivery");
    assert.equal(freshA.statusHistory.length, 2);

    const orderB = await createOrderWithStatus(
      "FD-20261229-S002",
      "out_for_delivery"
    );
    const [b1, b2] = await Promise.all([
      request(app)
        .patch(`/api/orders/${orderB._id}/status`)
        .set("Authorization", `Bearer ${farmer1Token}`)
        .send({ status: "delivered" }),
      request(app)
        .patch(`/api/orders/${orderB._id}/status`)
        .set("Authorization", `Bearer ${farmer1Token}`)
        .send({ status: "delivered" }),
    ]);
    assert.deepEqual([b1.status, b2.status].sort((x, y) => x - y), [200, 409]);

    const freshB = await Order.findById(orderB._id);
    assert.equal(freshB.status, "delivered");
    assert.equal(freshB.statusHistory.length, 2);

    const freshProduce = await Produce.findById(produce._id);
    assert.equal(freshProduce.quantityAvailable, 20);
  });

  it("enforces auth, farmer role, ownership, invalid ID, and not found", async () => {
    const order = await createOrderWithStatus("FD-20261229-D004", "accepted");

    // No token -> 401
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${order._id}/status`)
          .send({ status: "out_for_delivery" })
      ).status,
      401
    );

    // Buyer -> 403
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${order._id}/status`)
          .set("Authorization", `Bearer ${buyerToken}`)
          .send({ status: "out_for_delivery" })
      ).status,
      403
    );

    // Another farmer -> 403
    assert.equal(
      (
        await request(app)
          .patch(`/api/orders/${order._id}/status`)
          .set("Authorization", `Bearer ${farmer2Token}`)
          .send({ status: "out_for_delivery" })
      ).status,
      403
    );

    // Invalid ID -> 400
    const badIdRes = await request(app)
      .patch("/api/orders/not-a-valid-id/status")
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ status: "out_for_delivery" });
    assert.equal(badIdRes.status, 400);
    assert.equal(badIdRes.body.error.code, "INVALID_ID");

    // Missing order -> 404
    const missingId = new mongoose.Types.ObjectId();
    const missingRes = await request(app)
      .patch(`/api/orders/${missingId}/status`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ status: "out_for_delivery" });
    assert.equal(missingRes.status, 404);
    assert.equal(missingRes.body.error.code, "NOT_FOUND");
  });
});
