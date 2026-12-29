import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Cart } from "../src/models/Cart.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-16: GET /api/cart & POST /api/cart/items", () => {
  const app = createApp();

  let farmer;
  let farmerToken;
  let buyer1Token;
  let buyer2Token;
  let activeListing;
  let pausedListing;
  let outOfStockListing;
  let deletedListing;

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

    const farmerRes = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.cart@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
      farmName: "Patil Family Farm",
    });
    farmer = farmerRes.body.user;
    farmerToken = farmerRes.body.token;

    const b1Res = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.cart@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyer1Token = b1Res.body.token;

    const b2Res = await request(app).post("/api/auth/register").send({
      name: "Vikram Nair",
      email: "vikram.cart@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "9845055667",
      locality: "Pune - Baner",
    });
    buyer2Token = b2Res.body.token;

    [activeListing, pausedListing, outOfStockListing, deletedListing] =
      await Produce.insertMany([
        {
          farmerId: farmer._id,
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
          farmerId: farmer._id,
          name: "Paused Okra",
          category: "vegetables",
          pricePerUnit: 50,
          unit: "kg",
          quantityAvailable: 10,
          locality: "Pune - Hinjewadi",
          isAvailable: false,
          isDeleted: false,
        },
        {
          farmerId: farmer._id,
          name: "Out of Stock Spinach",
          category: "vegetables",
          pricePerUnit: 25,
          unit: "bundle",
          quantityAvailable: 0,
          locality: "Pune - Hinjewadi",
          isAvailable: true,
          isDeleted: false,
        },
        {
          farmerId: farmer._id,
          name: "Deleted Potatoes",
          category: "vegetables",
          pricePerUnit: 30,
          unit: "kg",
          quantityAvailable: 10,
          locality: "Pune - Hinjewadi",
          isAvailable: false,
          isDeleted: true,
        },
      ]);
  });

  after(async () => {
    await Cart.deleteMany({});
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("adds an item reading priceAtAdd from DB (ignoring client price) and does not reduce stock", async () => {
    const res = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({
        produceId: activeListing._id.toString(),
        quantity: 2,
        // Attempt to spoof price:
        priceAtAdd: 1,
        pricePerUnit: 1,
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.cart.totalItems, 2);
    assert.equal(res.body.cart.grandTotal, 80);
    assert.equal(res.body.cart.hasWarnings, false);
    assert.equal(res.body.cart.items[0].priceAtAdd, 40);
    assert.equal(res.body.cart.items[0].currentPrice, 40);
    assert.equal(res.body.cart.items[0].priceChanged, false);

    // Ensure no private farmer fields are exposed.
    const raw = JSON.stringify(res.body);
    assert.equal(raw.includes("ramesh.cart@example.com"), false);
    assert.equal(raw.includes("9876543210"), false);

    // Confirm produce stock was NOT reduced by adding to cart.
    const dbProduce = await Produce.findById(activeListing._id);
    assert.equal(dbProduce.quantityAvailable, 5);
  });

  it("increments quantity on repeat add and preserves original priceAtAdd so price change warning stays visible", async () => {
    const first = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: activeListing._id.toString(), quantity: 2 });
    assert.equal(first.status, 200);
    assert.equal(first.body.cart.items[0].priceAtAdd, 40);

    // Farmer raises price from ₹40 to ₹55.
    await request(app)
      .patch(`/api/produce/${activeListing._id}`)
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({ pricePerUnit: 55 });

    // GET /api/cart should flag PRICE_CHANGED.
    const getRes = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${buyer1Token}`);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.cart.hasWarnings, true);
    assert.equal(getRes.body.cart.items[0].priceAtAdd, 40);
    assert.equal(getRes.body.cart.items[0].currentPrice, 55);
    assert.equal(getRes.body.cart.items[0].priceChanged, true);
    assert.equal(getRes.body.cart.items[0].warning, "PRICE_CHANGED");

    // Repeat POST add must increase quantity but NOT overwrite priceAtAdd!
    const repeat = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: activeListing._id.toString(), quantity: 1 });
    assert.equal(repeat.status, 200);
    assert.equal(repeat.body.cart.totalItems, 3);
    assert.equal(repeat.body.cart.items[0].quantity, 3);
    assert.equal(repeat.body.cart.items[0].priceAtAdd, 40);
    assert.equal(repeat.body.cart.items[0].currentPrice, 55);
    assert.equal(repeat.body.cart.items[0].priceChanged, true);
    assert.equal(repeat.body.cart.items[0].warning, "PRICE_CHANGED");
    assert.equal(repeat.body.cart.grandTotal, 165);
  });

  it("rejects adding when existing cart quantity plus new quantity exceeds stock", async () => {
    const first = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: activeListing._id.toString(), quantity: 3 });
    assert.equal(first.status, 200);

    const tooMuch = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: activeListing._id.toString(), quantity: 3 });
    assert.equal(tooMuch.status, 400);
    assert.equal(tooMuch.body.error.code, "INSUFFICIENT_STOCK");
  });

  it("rejects invalid inputs (decimal qty, zero/negative qty, invalid produceId)", async () => {
    const decRes = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: activeListing._id.toString(), quantity: 1.5 });
    assert.equal(decRes.status, 400);
    assert.equal(decRes.body.error.code, "VALIDATION_ERROR");

    const zeroRes = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: activeListing._id.toString(), quantity: 0 });
    assert.equal(zeroRes.status, 400);
    assert.equal(zeroRes.body.error.code, "VALIDATION_ERROR");

    const badIdRes = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: "not-an-id", quantity: 1 });
    assert.equal(badIdRes.status, 400);
    assert.equal(badIdRes.body.error.code, "INVALID_ID");
  });

  it("rejects paused, out-of-stock, and soft-deleted listings", async () => {
    const pausedRes = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: pausedListing._id.toString(), quantity: 1 });
    assert.equal(pausedRes.status, 400);
    assert.equal(pausedRes.body.error.code, "UNAVAILABLE");

    const oosRes = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: outOfStockListing._id.toString(), quantity: 1 });
    assert.equal(oosRes.status, 400);
    assert.equal(oosRes.body.error.code, "OUT_OF_STOCK");

    const delRes = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: deletedListing._id.toString(), quantity: 1 });
    assert.equal(delRes.status, 404);
    assert.equal(delRes.body.error.code, "NOT_FOUND");
  });

  it("returns 401 when no token is sent and 403 for farmer access", async () => {
    const noTokenGet = await request(app).get("/api/cart");
    assert.equal(noTokenGet.status, 401);

    const noTokenPost = await request(app)
      .post("/api/cart/items")
      .send({ produceId: activeListing._id.toString(), quantity: 1 });
    assert.equal(noTokenPost.status, 401);

    const farmerGet = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${farmerToken}`);
    assert.equal(farmerGet.status, 403);
    assert.equal(farmerGet.body.error.code, "FORBIDDEN");

    const farmerPost = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({ produceId: activeListing._id.toString(), quantity: 1 });
    assert.equal(farmerPost.status, 403);
    assert.equal(farmerPost.body.error.code, "FORBIDDEN");
  });

  it("keeps carts strictly separated between different buyers", async () => {
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${buyer1Token}`)
      .send({ produceId: activeListing._id.toString(), quantity: 2 });

    const buyer2Cart = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${buyer2Token}`);

    assert.equal(buyer2Cart.status, 200);
    assert.equal(buyer2Cart.body.cart.totalItems, 0);
    assert.deepEqual(buyer2Cart.body.cart.items, []);
  });
});
