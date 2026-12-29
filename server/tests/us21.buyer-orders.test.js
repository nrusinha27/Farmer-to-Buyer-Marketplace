import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Order } from "../src/models/Order.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-21: GET /api/orders/my & GET /api/orders/:id", () => {
  const app = createApp();

  let farmer1;
  let farmer1Token;
  let farmer2Token;
  let buyer1;
  let buyer1Token;
  let buyer2;
  let buyer2Token;
  let buyer1OrderPending;
  let buyer1OrderDelivered;
  let buyer1OrderRejected;
  let buyer2Order;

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
      email: "ramesh.orders@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
      farmName: "Patil Family Farm",
    });
    farmer1 = f1Res.body.user;
    farmer1Token = f1Res.body.token;

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "meera.orders@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9765022334",
      locality: "Pune - Mulshi",
    });
    farmer2Token = f2Res.body.token;

    const b1Res = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.orders@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyer1 = b1Res.body.user;
    buyer1Token = b1Res.body.token;

    const b2Res = await request(app).post("/api/auth/register").send({
      name: "Vikram Nair",
      email: "vikram.orders@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "9845055667",
      locality: "Pune - Baner",
    });
    buyer2 = b2Res.body.user;
    buyer2Token = b2Res.body.token;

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
    [buyer1OrderPending, buyer1OrderDelivered, buyer1OrderRejected, buyer2Order] =
      await Order.insertMany([
        {
          orderNumber: "FD-20261229-A001",
          buyerId: buyer1._id,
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
          deliveryAddress: "Flat 402, Green Park",
          deliveryPinCode: "411057",
          status: "pending",
          statusHistory: [{ status: "pending", updatedBy: buyer1._id }],
          createdAt: new Date(now - 10000),
        },
        {
          orderNumber: "FD-20261229-A002",
          buyerId: buyer1._id,
          farmerId: farmer1._id,
          items: [
            {
              produceId: produce._id,
              produceName: "Fresh Red Tomatoes",
              unit: "kg",
              pricePerUnit: 35,
              quantity: 3,
              lineTotal: 105,
            },
          ],
          totalAmount: 105,
          paymentMethod: "COD",
          deliveryAddress: "Flat 402, Green Park",
          deliveryPinCode: "411057",
          status: "delivered",
          statusHistory: [
            { status: "pending", updatedBy: buyer1._id },
            { status: "delivered", updatedBy: farmer1._id },
          ],
          createdAt: new Date(now - 20000),
        },
        {
          orderNumber: "FD-20261229-A003",
          buyerId: buyer1._id,
          farmerId: farmer1._id,
          items: [
            {
              produceId: produce._id,
              produceName: "Fresh Red Tomatoes",
              unit: "kg",
              pricePerUnit: 40,
              quantity: 5,
              lineTotal: 200,
            },
          ],
          totalAmount: 200,
          paymentMethod: "COD",
          deliveryAddress: "Flat 402, Green Park",
          deliveryPinCode: "411057",
          status: "rejected",
          rejectionReason: "Out of morning harvest",
          stockRestored: true,
          statusHistory: [
            { status: "pending", updatedBy: buyer1._id },
            { status: "rejected", updatedBy: farmer1._id },
          ],
          createdAt: new Date(now - 30000),
        },
        {
          orderNumber: "FD-20261229-B001",
          buyerId: buyer2._id,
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
          deliveryAddress: "Shop 3, Baner",
          deliveryPinCode: "411045",
          status: "pending",
          statusHistory: [{ status: "pending", updatedBy: buyer2._id }],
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

  it("returns only the logged-in buyer's own orders newest first and hides private emails/hashes", async () => {
    const res = await request(app)
      .get("/api/orders/my")
      .set("Authorization", `Bearer ${buyer1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.total, 3);
    assert.deepEqual(
      res.body.data.map((o) => o.orderNumber),
      ["FD-20261229-A001", "FD-20261229-A002", "FD-20261229-A003"]
    );
    assert.equal(res.body.data[0].farmer.farmName, "Patil Family Farm");

    const raw = JSON.stringify(res.body);
    assert.equal(raw.includes("ramesh.orders@example.com"), false);
    assert.equal(raw.includes("passwordHash"), false);
  });

  it("filters GET /api/orders/my by status and rejects invalid status", async () => {
    const deliveredRes = await request(app)
      .get("/api/orders/my?status=delivered")
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(deliveredRes.status, 200);
    assert.equal(deliveredRes.body.pagination.total, 1);
    assert.equal(deliveredRes.body.data[0].orderNumber, "FD-20261229-A002");

    const badStatusRes = await request(app)
      .get("/api/orders/my?status=shipped")
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(badStatusRes.status, 400);
    assert.equal(badStatusRes.body.error.code, "VALIDATION_ERROR");
  });

  it("paginates GET /api/orders/my cleanly", async () => {
    const page1 = await request(app)
      .get("/api/orders/my?page=1&limit=2")
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.length, 2);
    assert.equal(page1.body.pagination.total, 3);
    assert.equal(page1.body.pagination.totalPages, 2);

    const page2 = await request(app)
      .get("/api/orders/my?page=2&limit=2")
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(page2.status, 200);
    assert.equal(page2.body.data.length, 1);
    assert.equal(page2.body.data[0].orderNumber, "FD-20261229-A003");
  });

  it("allows the order's buyer AND the order's farmer to view GET /api/orders/:id", async () => {
    const buyerRes = await request(app)
      .get(`/api/orders/${buyer1OrderRejected._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(buyerRes.status, 200);
    assert.equal(buyerRes.body.order.orderNumber, "FD-20261229-A003");
    assert.equal(buyerRes.body.order.rejectionReason, "Out of morning harvest");
    assert.equal(buyerRes.body.order.farmer.phone, "9876543210");
    assert.equal("email" in buyerRes.body.order.farmer, false);

    const farmerRes = await request(app)
      .get(`/api/orders/${buyer1OrderPending._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(farmerRes.status, 200);
    assert.equal(farmerRes.body.order.orderNumber, "FD-20261229-A001");
    assert.equal(farmerRes.body.order.buyer.phone, "8765432109");
    assert.equal("email" in farmerRes.body.order.buyer, false);
  });

  it("blocks another buyer or another farmer from viewing someone else's order (403)", async () => {
    const otherBuyerRes = await request(app)
      .get(`/api/orders/${buyer1OrderDelivered._id}`)
      .set("Authorization", `Bearer ${buyer2Token}`);
    assert.equal(otherBuyerRes.status, 403);
    assert.equal(otherBuyerRes.body.error.code, "FORBIDDEN");

    const buyer1OnBuyer2 = await request(app)
      .get(`/api/orders/${buyer2Order._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(buyer1OnBuyer2.status, 403);

    const otherFarmerRes = await request(app)
      .get(`/api/orders/${buyer1OrderPending._id}`)
      .set("Authorization", `Bearer ${farmer2Token}`);
    assert.equal(otherFarmerRes.status, 403);
    assert.equal(otherFarmerRes.body.error.code, "FORBIDDEN");
  });

  it("returns 400 INVALID_ID and 404 NOT_FOUND cleanly", async () => {
    const badId = await request(app)
      .get("/api/orders/not-an-object-id")
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(badId.status, 400);
    assert.equal(badId.body.error.code, "INVALID_ID");

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFound = await request(app)
      .get(`/api/orders/${missingId}`)
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(notFound.status, 404);
    assert.equal(notFound.body.error.code, "NOT_FOUND");
  });

  it("returns 401 for no token and 403 for farmer accessing /api/orders/my", async () => {
    assert.equal((await request(app).get("/api/orders/my")).status, 401);
    assert.equal(
      (await request(app).get(`/api/orders/${buyer1OrderPending._id}`)).status,
      401
    );

    const farmerOnMy = await request(app)
      .get("/api/orders/my")
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(farmerOnMy.status, 403);
    assert.equal(farmerOnMy.body.error.code, "FORBIDDEN");
  });
});
