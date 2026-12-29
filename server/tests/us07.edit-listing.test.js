import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-07: PATCH /api/produce/:id", () => {
  const app = createApp();

  let farmer1;
  let farmer1Token;
  let farmer2;
  let farmer2Token;
  let buyerToken;
  let listing;

  before(async () => {
    await connectTestDB();
    assert.ok(
      mongoose.connection.name.endsWith("_test"),
      `Refusing to clear non-test database: ${mongoose.connection.name}`
    );
  });

  beforeEach(async () => {
    assert.ok(mongoose.connection.name.endsWith("_test"));
    await Produce.deleteMany({});
    await User.deleteMany({});

    const f1Res = await request(app).post("/api/auth/register").send({
      name: "Ramesh Patil",
      email: "ramesh.edit@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
    });
    farmer1 = f1Res.body.user;
    farmer1Token = f1Res.body.token;

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "meera.edit@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9123456789",
      locality: "Pune - Mulshi",
    });
    farmer2 = f2Res.body.user;
    farmer2Token = f2Res.body.token;

    const buyerRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.edit@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyerToken = buyerRes.body.token;

    const createRes = await request(app)
      .post("/api/produce")
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({
        name: "Fresh Red Tomatoes",
        category: "vegetables",
        pricePerUnit: 40,
        unit: "kg",
        quantityAvailable: 25,
        harvestDate: "2026-12-29",
        description: "Picked this morning.",
      });
    listing = createRes.body.listing;
  });

  after(async () => {
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("updates allowed fields for the owning farmer (including clearing harvestDate)", async () => {
    const res = await request(app)
      .patch(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({
        name: "Organic Red Tomatoes",
        pricePerUnit: 55,
        quantityAvailable: 18,
        unit: "kg",
        locality: "Pune - Baner",
        description: "Farm-fresh organic tomatoes.",
        harvestDate: null,
        isAvailable: false,
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.listing.name, "Organic Red Tomatoes");
    assert.equal(res.body.listing.pricePerUnit, 55);
    assert.equal(res.body.listing.quantityAvailable, 18);
    assert.equal(res.body.listing.locality, "Pune - Baner");
    assert.equal(res.body.listing.description, "Farm-fresh organic tomatoes.");
    assert.equal(res.body.listing.harvestDate, null);
    assert.equal(res.body.listing.isAvailable, false);
  });

  it("rejects invalid values with 400 VALIDATION_ERROR", async () => {
    const res = await request(app)
      .patch(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({
        pricePerUnit: 0,
        unit: "g",
        quantityAvailable: 1.5,
        category: "invalid_cat",
        isAvailable: "yes",
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, [
      "category",
      "isAvailable",
      "pricePerUnit",
      "quantityAvailable",
      "unit",
    ]);
  });

  it("returns 400 INVALID_ID for a malformed ObjectId", async () => {
    const res = await request(app)
      .patch("/api/produce/not-an-object-id")
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ pricePerUnit: 50 });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "INVALID_ID");
  });

  it("returns 401 when no token is sent", async () => {
    const res = await request(app)
      .patch(`/api/produce/${listing._id}`)
      .send({ pricePerUnit: 50 });

    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHORIZED");
  });

  it("returns 403 when a buyer tries to edit a listing", async () => {
    const res = await request(app)
      .patch(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({ pricePerUnit: 50 });

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "FORBIDDEN");
  });

  it("returns 403 when another farmer tries to edit a listing they do not own", async () => {
    const res = await request(app)
      .patch(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer2Token}`)
      .send({ pricePerUnit: 99 });

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "FORBIDDEN");
  });

  it("returns 404 for a soft-deleted listing", async () => {
    await Produce.updateOne({ _id: listing._id }, { $set: { isDeleted: true } });

    const res = await request(app)
      .patch(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ pricePerUnit: 50 });

    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, "NOT_FOUND");
  });

  it("never changes protected fields (farmerId, isDeleted)", async () => {
    const res = await request(app)
      .patch(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({
        name: "Updated Name",
        farmerId: farmer2._id,
        isDeleted: true,
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.listing.name, "Updated Name");
    assert.equal(res.body.listing.farmerId, farmer1._id);
    assert.equal(res.body.listing.isDeleted, false);

    const dbDoc = await Produce.findById(listing._id);
    assert.equal(dbDoc.farmerId.toString(), farmer1._id);
    assert.equal(dbDoc.isDeleted, false);
  });
});
