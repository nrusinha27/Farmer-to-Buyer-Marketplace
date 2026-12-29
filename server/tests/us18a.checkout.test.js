import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Cart } from "../src/models/Cart.js";
import { Order } from "../src/models/Order.js";
import { ORDER_NUMBER_REGEX } from "../src/utils/orderNumber.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-18a: POST /api/orders/checkout", () => {
  const app = createApp();

  let farmer1;
  let farmer1Token;
  let farmer2;
  let buyer1;
  let buyer1Token;
  let buyer2Token;
  let tomatoes;
  let spinach;
  let grapes;

  const validBody = {
    deliveryAddress: "Flat 402, Green Park Residency, Wakad, Pune",
    deliveryPinCode: "411057",
    notes: "Call 10 mins before delivery.",
  };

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
    await Cart.deleteMany({});
    await Produce.deleteMany({});
    await User.deleteMany({});

    const f1Res = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.co@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
    });
    farmer1 = f1Res.body.user;
    farmer1Token = f1Res.body.token;

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Suresh Jadhav",
      email: "suresh.co@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9890033445",
      locality: "Nashik - Pimpalgaon",
    });
    farmer2 = f2Res.body.user;

    const b1Res = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.co@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyer1 = b1Res.body.user;
    buyer1Token = b1Res.body.token;

    const b2Res = await request(app).post("/api/auth/register").send({
      name: "Vikram Nair",
      email: "vikram.co@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "9845055667",
      locality: "Pune - Baner",
    });
    buyer2Token = b2Res.body.token;

    [tomatoes, spinach, grapes] = await Produce.insertMany([
      {
        farmerId: farmer1._id,
        name: "Fresh Red Tomatoes",
        category: "vegetables",
        pricePerUnit: 40,
        unit: "kg",
        quantityAvailable: 5,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
      },
      {
        farmerId: farmer1._id,
        name: "Fresh Palak",
        category: "vegetables",
        pricePerUnit: 25,
        unit: "bundle",
        quantityAvailable: 4,
        locality: "Pune - Hinjewadi",
        isAvailable: true,
        isDeleted: false,
      },
      {
        farmerId: farmer2._id,
        name: "Green Seedless Grapes",
        category: "fruits",
        pricePerUnit: 110,
        unit: "kg",
        quantityAvailable: 3,
        locality: "Nashik - Pimpalgaon",
        isAvailable: true,
        isDeleted: false,
      },
    ]);
  });

  after(async () => {
    await Order.deleteMany({});
    await Cart.deleteMany({});
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  async function addToCart(token, produceId, quantity) {
    const res = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ produceId: produceId.toString(), quantity });
    assert.equal(res.status, 200);
  }

  it("splits a multi-farmer cart into one COD order per farmer, calculates totals on server, reduces stock, and clears cart", async () => {
    await addToCart(buyer1Token, tomatoes._id, 2); // ₹80 (farmer1)
    await addToCart(buyer1Token, spinach._id, 3); // ₹75 (farmer1) -> ₹155
    await addToCart(buyer1Token, grapes._id, 1); // ₹110 (farmer2)

    const res = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({
        ...validBody,
        // Attempt to spoof server-controlled fields:
        totalAmount: 1,
        paymentMethod: "UPI",
        status: "delivered",
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.orders.length, 2);

    const byFarmer = new Map(res.body.orders.map((o) => [o.farmerId, o]));
    const f1Order = byFarmer.get(farmer1._id);
    const f2Order = byFarmer.get(farmer2._id);

    assert.ok(f1Order);
    assert.ok(f2Order);
    assert.notEqual(f1Order.orderNumber, f2Order.orderNumber);
    assert.match(f1Order.orderNumber, ORDER_NUMBER_REGEX);
    assert.match(f2Order.orderNumber, ORDER_NUMBER_REGEX);

    assert.equal(f1Order.totalAmount, 155);
    assert.equal(f1Order.items.length, 2);
    assert.equal(f1Order.paymentMethod, "COD");
    assert.equal(f1Order.status, "pending");
    assert.equal(f1Order.deliveryPinCode, "411057");
    assert.equal(f1Order.statusHistory[0].status, "pending");
    assert.equal(f1Order.statusHistory[0].updatedBy, buyer1._id);

    assert.equal(f2Order.totalAmount, 110);
    assert.equal(f2Order.items.length, 1);
    assert.equal(f2Order.paymentMethod, "COD");
    assert.equal(f2Order.status, "pending");

    // Verify stock decremented accurately.
    assert.equal((await Produce.findById(tomatoes._id)).quantityAvailable, 3);
    assert.equal((await Produce.findById(spinach._id)).quantityAvailable, 1);
    assert.equal((await Produce.findById(grapes._id)).quantityAvailable, 2);

    // Verify buyer cart is now empty and unlocked.
    const cart = await Cart.findOne({ buyerId: buyer1._id });
    assert.equal(cart.items.length, 0);
    assert.equal(cart.checkingOut, false);
  });

  it("rejects empty cart with 400 EMPTY_CART", async () => {
    const res = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send(validBody);

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "EMPTY_CART");
  });

  it("rejects invalid delivery address or PIN code with 400 VALIDATION_ERROR", async () => {
    await addToCart(buyer1Token, tomatoes._id, 1);

    const res = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({
        deliveryAddress: "No",
        deliveryPinCode: "4110",
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
    assert.deepEqual(
      res.body.error.details.map((d) => d.field).sort(),
      ["deliveryAddress", "deliveryPinCode"]
    );
  });

  it("blocks entire checkout with 409 PRICE_CHANGED without touching stock or cart", async () => {
    await addToCart(buyer1Token, tomatoes._id, 2);
    await addToCart(buyer1Token, grapes._id, 1);

    await request(app)
      .patch(`/api/produce/${tomatoes._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ pricePerUnit: 55 });

    const res = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send(validBody);

    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "PRICE_CHANGED");
    assert.equal(await Order.countDocuments({}), 0);
    assert.equal((await Produce.findById(tomatoes._id)).quantityAvailable, 5);
    assert.equal((await Produce.findById(grapes._id)).quantityAvailable, 3);
    assert.equal((await Cart.findOne({ buyerId: buyer1._id })).items.length, 2);
  });

  it("blocks entire checkout with 409 UNAVAILABLE for paused or deleted items", async () => {
    await addToCart(buyer1Token, tomatoes._id, 1);
    await addToCart(buyer1Token, grapes._id, 1);

    await Produce.updateOne(
      { _id: tomatoes._id },
      { $set: { isAvailable: false } }
    );

    const pausedRes = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send(validBody);
    assert.equal(pausedRes.status, 409);
    assert.equal(pausedRes.body.error.code, "UNAVAILABLE");
    assert.equal(await Order.countDocuments({}), 0);
    assert.equal((await Produce.findById(grapes._id)).quantityAvailable, 3);

    await Produce.updateOne(
      { _id: tomatoes._id },
      { $set: { isDeleted: true } }
    );

    const delRes = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send(validBody);
    assert.equal(delRes.status, 409);
    assert.equal(delRes.body.error.code, "UNAVAILABLE");
    assert.equal(await Order.countDocuments({}), 0);
  });

  it("blocks entire checkout with 409 INSUFFICIENT_STOCK without reserving other items", async () => {
    await addToCart(buyer1Token, tomatoes._id, 2);
    await addToCart(buyer1Token, grapes._id, 2);

    // Stock drops below cart quantity after add.
    await Produce.updateOne(
      { _id: grapes._id },
      { $set: { quantityAvailable: 1 } }
    );

    const res = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send(validBody);

    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "INSUFFICIENT_STOCK");
    assert.equal(await Order.countDocuments({}), 0);
    // Tomatoes stock must remain untouched.
    assert.equal((await Produce.findById(tomatoes._id)).quantityAvailable, 5);
    assert.equal((await Produce.findById(grapes._id)).quantityAvailable, 1);
  });

  it("rolls back reserved stock AND deletes created orders if second order creation fails", async () => {
    await addToCart(buyer1Token, tomatoes._id, 2);
    await addToCart(buyer1Token, grapes._id, 1);

    // Simulate a failure on the 2nd Order.create() call.
    const originalCreate = Order.create.bind(Order);
    let callCount = 0;
    Order.create = async (...args) => {
      callCount += 1;
      if (callCount === 2) {
        throw new Error("Simulated order write failure");
      }
      return originalCreate(...args);
    };

    try {
      const res = await request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send(validBody);

      assert.equal(res.status, 500);
      assert.equal(callCount, 2);
    } finally {
      Order.create = originalCreate;
    }

    // Confirm 1st order was deleted and ALL reserved stock was restored.
    assert.equal(await Order.countDocuments({}), 0);
    assert.equal((await Produce.findById(tomatoes._id)).quantityAvailable, 5);
    assert.equal((await Produce.findById(grapes._id)).quantityAvailable, 3);

    // Confirm cart items remain intact and lock is released.
    const cart = await Cart.findOne({ buyerId: buyer1._id });
    assert.equal(cart.items.length, 2);
    assert.equal(cart.checkingOut, false);
  });

  it("allows only one buyer to win when two buyers compete for the last stock simultaneously", async () => {
    await Produce.updateOne(
      { _id: grapes._id },
      { $set: { quantityAvailable: 1 } }
    );

    await addToCart(buyer1Token, grapes._id, 1);
    await addToCart(buyer2Token, grapes._id, 1);

    const [res1, res2] = await Promise.all([
      request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send(validBody),
      request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${buyer2Token}`)
        .send(validBody),
    ]);

    const statuses = [res1.status, res2.status].sort();
    assert.deepEqual(statuses, [201, 409]);

    const loser = res1.status === 409 ? res1 : res2;
    assert.equal(loser.body.error.code, "INSUFFICIENT_STOCK");

    assert.equal(await Order.countDocuments({}), 1);
    assert.equal((await Produce.findById(grapes._id)).quantityAvailable, 0);
  });

  it("prevents duplicate orders when the same cart submits checkout twice simultaneously", async () => {
    await addToCart(buyer1Token, tomatoes._id, 2);

    const [res1, res2] = await Promise.all([
      request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send(validBody),
      request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${buyer1Token}`)
        .send(validBody),
    ]);

    const winners = [res1, res2].filter((r) => r.status === 201);
    const rejected = [res1, res2].filter((r) => r.status !== 201);

    // Exactly one request must succeed with 201.
    assert.equal(winners.length, 1);
    assert.equal(rejected.length, 1);

    // The losing request may hit the active checkout lock (409 CHECKOUT_IN_PROGRESS)
    // or arrive right after the first request cleared the cart (400 EMPTY_CART).
    const loser = rejected[0];
    const isLocked =
      loser.status === 409 &&
      loser.body?.error?.code === "CHECKOUT_IN_PROGRESS";
    const isEmptyAfterSuccess =
      loser.status === 400 && loser.body?.error?.code === "EMPTY_CART";
    assert.ok(
      isLocked || isEmptyAfterSuccess,
      `Expected 409 CHECKOUT_IN_PROGRESS or 400 EMPTY_CART, got ${loser.status} ${loser.body?.error?.code}`
    );

    assert.equal(await Order.countDocuments({}), 1);
    assert.equal((await Produce.findById(tomatoes._id)).quantityAvailable, 3);
    const cart = await Cart.findOne({ buyerId: buyer1._id });
    assert.equal(cart.items.length, 0);
    assert.equal(cart.checkingOut, false);
  });

  it("returns 401 for no token and 403 for farmer access", async () => {
    const noTokenRes = await request(app)
      .post("/api/orders/checkout")
      .send(validBody);
    assert.equal(noTokenRes.status, 401);

    const farmerRes = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send(validBody);
    assert.equal(farmerRes.status, 403);
    assert.equal(farmerRes.body.error.code, "FORBIDDEN");
  });
});
