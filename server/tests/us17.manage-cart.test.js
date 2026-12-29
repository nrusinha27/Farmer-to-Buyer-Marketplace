import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Cart } from "../src/models/Cart.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-17: PATCH/DELETE /api/cart/items/:produceId & DELETE /api/cart", () => {
  const app = createApp();

  let farmer1;
  let farmer1Token;
  let farmer2;
  let buyer1Token;
  let buyer2Token;
  let tomatoes;
  let grapes;

  before(async () => {
    await connectTestDB();
    assert.ok(
      mongoose.connection.name.endsWith("_test"),
      `Refusing to clear non-test database: ${mongoose.connection.name}`
    );
  });

  beforeEach(async () => {
    assert.ok(mongoose.connection.name.endsWith("_test"));
    await Cart.deleteMany({});
    await Produce.deleteMany({});
    await User.deleteMany({});

    const f1Res = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.cart2@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
      farmName: "Patil Family Farm",
    });
    farmer1 = f1Res.body.user;
    farmer1Token = f1Res.body.token;

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Suresh Jadhav",
      email: "suresh.cart2@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9890033445",
      locality: "Nashik - Pimpalgaon",
      farmName: "Godavari Orchards",
    });
    farmer2 = f2Res.body.user;

    const b1Res = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.cart2@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyer1Token = b1Res.body.token;

    const b2Res = await request(app).post("/api/auth/register").send({
      name: "Vikram Nair",
      email: "vikram.cart2@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "9845055667",
      locality: "Pune - Baner",
    });
    buyer2Token = b2Res.body.token;

    [tomatoes, grapes] = await Produce.insertMany([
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
        farmerId: farmer2._id,
        name: "Green Seedless Grapes",
        category: "fruits",
        pricePerUnit: 110,
        unit: "kg",
        quantityAvailable: 4,
        locality: "Nashik - Pimpalgaon",
        isAvailable: true,
        isDeleted: false,
      },
    ]);

    // Add both items to buyer1's cart (grouped across 2 farmers).
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: tomatoes._id.toString(), quantity: 2 });
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: grapes._id.toString(), quantity: 1 });
  });

  after(async () => {
    await Cart.deleteMany({});
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("updates quantity and refreshes priceAtAdd to confirm a price change", async () => {
    // Farmer raises tomato price from ₹40 to ₹55.
    await request(app)
      .patch(`/api/produce/${tomatoes._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ pricePerUnit: 55 });

    // Confirm warning is active before PATCH.
    const beforePatch = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(beforePatch.body.cart.hasWarnings, true);
    const tBefore = beforePatch.body.cart.items.find(
      (i) => i.produceId === tomatoes._id.toString()
    );
    assert.equal(tBefore.priceAtAdd, 40);
    assert.equal(tBefore.currentPrice, 55);
    assert.equal(tBefore.priceChanged, true);

    // Explicit PATCH refreshes priceAtAdd to 55 and clears PRICE_CHANGED warning.
    const patchRes = await request(app)
      .patch(`/api/cart/items/${tomatoes._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ quantity: 3 });

    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.cart.hasWarnings, false);
    assert.equal(patchRes.body.cart.totalItems, 4);
    assert.equal(patchRes.body.cart.grandTotal, 3 * 55 + 110);
    const tAfter = patchRes.body.cart.items.find(
      (i) => i.produceId === tomatoes._id.toString()
    );
    assert.equal(tAfter.quantity, 3);
    assert.equal(tAfter.priceAtAdd, 55);
    assert.equal(tAfter.priceChanged, false);
    assert.equal(tAfter.warning, null);
  });

  it("rejects PATCH exceeding stock or with invalid quantity/ID", async () => {
    const overStock = await request(app)
      .patch(`/api/cart/items/${tomatoes._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ quantity: 6 });
    assert.equal(overStock.status, 400);
    assert.equal(overStock.body.error.code, "INSUFFICIENT_STOCK");

    const decQty = await request(app)
      .patch(`/api/cart/items/${tomatoes._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ quantity: 1.5 });
    assert.equal(decQty.status, 400);
    assert.equal(decQty.body.error.code, "VALIDATION_ERROR");

    const zeroQty = await request(app)
      .patch(`/api/cart/items/${tomatoes._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ quantity: 0 });
    assert.equal(zeroQty.status, 400);
    assert.equal(zeroQty.body.error.code, "VALIDATION_ERROR");

    const badId = await request(app)
      .patch("/api/cart/items/bad-id")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ quantity: 1 });
    assert.equal(badId.status, 400);
    assert.equal(badId.body.error.code, "INVALID_ID");
  });

  it("handles paused, out-of-stock, and soft-deleted items and allows removing them", async () => {
    // Pause tomatoes -> PATCH rejected with UNAVAILABLE.
    await Produce.updateOne(
      { _id: tomatoes._id },
      { $set: { isAvailable: false } }
    );
    const pausedPatch = await request(app)
      .patch(`/api/cart/items/${tomatoes._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ quantity: 1 });
    assert.equal(pausedPatch.status, 400);
    assert.equal(pausedPatch.body.error.code, "UNAVAILABLE");

    // Out of stock -> PATCH rejected with OUT_OF_STOCK.
    await Produce.updateOne(
      { _id: tomatoes._id },
      { $set: { isAvailable: true, quantityAvailable: 0 } }
    );
    const oosPatch = await request(app)
      .patch(`/api/cart/items/${tomatoes._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ quantity: 1 });
    assert.equal(oosPatch.status, 400);
    assert.equal(oosPatch.body.error.code, "OUT_OF_STOCK");

    // Soft-deleted -> PATCH rejected with 404, still shown in groupsByFarmer, and DELETE succeeds!
    await Produce.updateOne(
      { _id: tomatoes._id },
      { $set: { isDeleted: true, isAvailable: false } }
    );
    const delPatch = await request(app)
      .patch(`/api/cart/items/${tomatoes._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ quantity: 1 });
    assert.equal(delPatch.status, 404);

    const getWithDeleted = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(getWithDeleted.body.cart.hasWarnings, true);
    assert.equal(getWithDeleted.body.cart.groupsByFarmer.length, 2);

    const removeDeleted = await request(app)
      .delete(`/api/cart/items/${tomatoes._id}`)
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(removeDeleted.status, 200);
    assert.equal(removeDeleted.body.cart.totalItems, 1);
    assert.equal(removeDeleted.body.cart.hasWarnings, false);
    assert.equal(removeDeleted.body.cart.groupsByFarmer.length, 1);
  });

  it("clears the cart cleanly via DELETE /api/cart without affecting other buyers", async () => {
    // Give buyer2 an item too.
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer2Token}`)
      .send({ produceId: grapes._id.toString(), quantity: 2 });

    const clearRes = await request(app)
      .delete("/api/cart")
      .set("Authorization", `Bearer ${buyer1Token}`);

    assert.equal(clearRes.status, 200);
    assert.equal(clearRes.body.message, "Cart cleared");
    assert.equal(clearRes.body.cart.totalItems, 0);
    assert.deepEqual(clearRes.body.cart.items, []);

    // Buyer2's cart must still be intact.
    const buyer2Cart = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${buyer2Token}`);
    assert.equal(buyer2Cart.body.cart.totalItems, 2);
  });

  it("returns 401 for no token and 403 for farmer access on PATCH/DELETE cart routes", async () => {
    assert.equal(
      (
        await request(app)
          .patch(`/api/cart/items/${tomatoes._id}`)
          .send({ quantity: 1 })
      ).status,
      401
    );
    assert.equal(
      (await request(app).delete(`/api/cart/items/${tomatoes._id}`)).status,
      401
    );
    assert.equal((await request(app).delete("/api/cart")).status, 401);

    assert.equal(
      (
        await request(app)
          .patch(`/api/cart/items/${tomatoes._id}`)
          .set("Authorization", `Bearer ${farmer1Token}`)
          .send({ quantity: 1 })
      ).status,
      403
    );
    assert.equal(
      (
        await request(app)
          .delete(`/api/cart/items/${tomatoes._id}`)
          .set("Authorization", `Bearer ${farmer1Token}`)
      ).status,
      403
    );
    assert.equal(
      (
        await request(app)
          .delete("/api/cart")
          .set("Authorization", `Bearer ${farmer1Token}`)
      ).status,
      403
    );
  });

  it("prevents buyer2 from modifying or deleting items in buyer1's cart", async () => {
    const patchOther = await request(app)
      .patch(`/api/cart/items/${tomatoes._id}`)
      .set("Authorization", `Bearer ${buyer2Token}`)
      .send({ quantity: 1 });
    assert.equal(patchOther.status, 404);

    const delOther = await request(app)
      .delete(`/api/cart/items/${tomatoes._id}`)
      .set("Authorization", `Bearer ${buyer2Token}`);
    assert.equal(delOther.status, 404);

    const buyer1Cart = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(buyer1Cart.body.cart.totalItems, 3);
  });
});
