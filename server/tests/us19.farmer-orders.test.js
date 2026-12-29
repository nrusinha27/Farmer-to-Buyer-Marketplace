import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Order } from "../src/models/Order.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-19: GET /api/orders/farmer", () => {
  const app = createApp();

  let farmer1;
  let farmer1Token;
  let farmer2;
  let buyer;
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
    await Order.deleteMany({});
    await Produce.deleteMany({});
    await User.deleteMany({});

    const f1Res = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.forders@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
    });
    farmer1 = f1Res.body.user;
    farmer1Token = f1Res.body.token;

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "meera.forders@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9765022334",
      locality: "Pune - Mulshi",
    });
    farmer2 = f2Res.body.user;

    const bRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "private.buyer@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyer = bRes.body.user;
    buyerToken = bRes.body.token;

    const produce = await Produce.create({
      farmerId: farmer1._id,
      name: "Fresh Red Tomatoes",
      category: "vegetables",
      pricePerUnit: 40,
      unit: "kg",
      quantityAvailable: 30,
      locality: "Pune - Hinjewadi",
    });

    const now = Date.now();
    await Order.insertMany([
      {
        orderNumber: "FD-20261229-F001",
        buyerId: buyer._id,
        farmerId: farmer1._id,
        items: [
          {
            produceId: produce._id,
            produceName: "Fresh Red Tomatoes",
            unit: "kg",
            pricePerUnit: 40,
            quantity: 2,
            lineTotal: 80,
          },
        ],
        totalAmount: 80,
        paymentMethod: "COD",
        deliveryAddress: "Flat 402, Green Park Residency",
        deliveryPinCode: "411057",
        status: "pending",
        statusHistory: [{ status: "pending", updatedBy: buyer._id }],
        createdAt: new Date(now - 10000),
      },
      {
        orderNumber: "FD-20261229-F002",
        buyerId: buyer._id,
        farmerId: farmer1._id,
        items: [
          {
            produceId: produce._id,
            produceName: "Fresh Red Tomatoes",
            unit: "kg",
            pricePerUnit: 40,
            quantity: 1,
            lineTotal: 40,
          },
        ],
        totalAmount: 40,
        paymentMethod: "COD",
        deliveryAddress: "Flat 402, Green Park Residency",
        deliveryPinCode: "411057",
        status: "pending",
        statusHistory: [{ status: "pending", updatedBy: buyer._id }],
        createdAt: new Date(now - 20000),
      },
      {
        orderNumber: "FD-20261229-F003",
        buyerId: buyer._id,
        farmerId: farmer1._id,
        items: [
          {
            produceId: produce._id,
            produceName: "Fresh Red Tomatoes",
            unit: "kg",
            pricePerUnit: 40,
            quantity: 3,
            lineTotal: 120,
          },
        ],
        totalAmount: 120,
        paymentMethod: "COD",
        deliveryAddress: "Flat 402, Green Park Residency",
        deliveryPinCode: "411057",
        status: "accepted",
        statusHistory: [
          { status: "pending", updatedBy: buyer._id },
          { status: "accepted", updatedBy: farmer1._id },
        ],
        createdAt: new Date(now - 30000),
      },
      // Order belonging to farmer2 — must NOT appear for farmer1.
      {
        orderNumber: "FD-20261229-F999",
        buyerId: buyer._id,
        farmerId: farmer2._id,
        items: [
          {
            produceId: produce._id,
            produceName: "Fresh Red Tomatoes",
            unit: "kg",
            pricePerUnit: 40,
            quantity: 4,
            lineTotal: 160,
          },
        ],
        totalAmount: 160,
        paymentMethod: "COD",
        deliveryAddress: "Flat 402, Green Park Residency",
        deliveryPinCode: "411057",
        status: "pending",
        statusHistory: [{ status: "pending", updatedBy: buyer._id }],
        createdAt: new Date(now - 5000),
      },
    ]);
  });

  after(async () => {
    await Order.deleteMany({});
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("returns only the logged-in farmer's orders newest first with buyer contact, delivery PIN, pendingCount, and no private fields", async () => {
    const res = await request(app)
      .get("/api/orders/farmer")
      .set("Authorization", `Bearer ${farmer1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.total, 3);
    assert.equal(res.body.pendingCount, 2);
    assert.deepEqual(
      res.body.data.map((o) => o.orderNumber),
      ["FD-20261229-F001", "FD-20261229-F002", "FD-20261229-F003"]
    );

    const first = res.body.data[0];
    assert.equal(first.buyer.name, "Ananya Sharma");
    assert.equal(first.buyer.phone, "8765432109");
    assert.equal(first.deliveryAddress, "Flat 402, Green Park Residency");
    assert.equal(first.deliveryPinCode, "411057");

    // Never expose email or passwordHash.
    const raw = JSON.stringify(res.body);
    assert.equal(raw.includes("private.buyer@example.com"), false);
    assert.equal(raw.includes("passwordHash"), false);
    assert.equal("email" in first.buyer, false);
    assert.equal("passwordHash" in first.buyer, false);
  });

  it("filters by status while keeping total pendingCount accurate and rejects invalid status", async () => {
    const acceptedRes = await request(app)
      .get("/api/orders/farmer?status=accepted")
      .set("Authorization", `Bearer ${farmer1Token}`);

    assert.equal(acceptedRes.status, 200);
    assert.equal(acceptedRes.body.pagination.total, 1);
    assert.equal(acceptedRes.body.pendingCount, 2);
    assert.equal(acceptedRes.body.data[0].orderNumber, "FD-20261229-F003");

    const badStatus = await request(app)
      .get("/api/orders/farmer?status=unknown_status")
      .set("Authorization", `Bearer ${farmer1Token}`);

    assert.equal(badStatus.status, 400);
    assert.equal(badStatus.body.error.code, "VALIDATION_ERROR");
  });

  it("paginates GET /api/orders/farmer and clamps limit to 50", async () => {
    const page1 = await request(app)
      .get("/api/orders/farmer?page=1&limit=2")
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.length, 2);
    assert.equal(page1.body.pagination.total, 3);
    assert.equal(page1.body.pagination.totalPages, 2);

    const page2 = await request(app)
      .get("/api/orders/farmer?page=2&limit=2")
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(page2.status, 200);
    assert.equal(page2.body.data.length, 1);
    assert.equal(page2.body.data[0].orderNumber, "FD-20261229-F003");

    const capRes = await request(app)
      .get("/api/orders/farmer?limit=200")
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(capRes.status, 200);
    assert.equal(capRes.body.pagination.limit, 50);
  });

  it("returns 401 when no token is sent and 403 when a buyer accesses /api/orders/farmer", async () => {
    const noTokenRes = await request(app).get("/api/orders/farmer");
    assert.equal(noTokenRes.status, 401);
    assert.equal(noTokenRes.body.error.code, "UNAUTHORIZED");

    const buyerRes = await request(app)
      .get("/api/orders/farmer")
      .set("Authorization", `Bearer ${buyerToken}`);
    assert.equal(buyerRes.status, 403);
    assert.equal(buyerRes.body.error.code, "FORBIDDEN");
  });
});
