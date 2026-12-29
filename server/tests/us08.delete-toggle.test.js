import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-08: DELETE /api/produce/:id & availability toggle", () => {
  const app = createApp();

  let farmer1Token;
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
      email: "ramesh.del@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9876543210",
      locality: "Pune - Hinjewadi",
    });
    farmer1Token = f1Res.body.token;

    const f2Res = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "meera.del@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9123456789",
      locality: "Pune - Mulshi",
    });
    farmer2Token = f2Res.body.token;

    const buyerRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.del@example.com",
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
      });
    listing = createRes.body.listing;
  });

  after(async () => {
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("soft-deletes a listing for the owner without removing it from MongoDB", async () => {
    const res = await request(app)
      .delete(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { message: "Listing deleted" });

    // Confirm document still exists in DB with isDeleted: true and isAvailable: false.
    const dbDoc = await Produce.findById(listing._id);
    assert.ok(dbDoc);
    assert.equal(dbDoc.isDeleted, true);
    assert.equal(dbDoc.isAvailable, false);

    // Confirm it no longer appears in GET /api/produce/mine.
    const mineRes = await request(app)
      .get("/api/produce/mine")
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(mineRes.status, 200);
    assert.equal(mineRes.body.data.length, 0);
  });

  it("returns 401 when no token is sent", async () => {
    const res = await request(app).delete(`/api/produce/${listing._id}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHORIZED");
  });

  it("returns 403 when a buyer tries to delete a listing", async () => {
    const res = await request(app)
      .delete(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${buyerToken}`);
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "FORBIDDEN");
  });

  it("returns 403 when another farmer tries to delete a listing they do not own", async () => {
    const res = await request(app)
      .delete(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer2Token}`);
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "FORBIDDEN");

    const dbDoc = await Produce.findById(listing._id);
    assert.equal(dbDoc.isDeleted, false);
    assert.equal(dbDoc.isAvailable, true);
  });

  it("returns 400 INVALID_ID for a malformed ObjectId", async () => {
    const res = await request(app)
      .delete("/api/produce/not-a-valid-id")
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "INVALID_ID");
  });

  it("returns 404 when trying to delete an already deleted listing", async () => {
    const first = await request(app)
      .delete(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(first.status, 200);

    const second = await request(app)
      .delete(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`);
    assert.equal(second.status, 404);
    assert.equal(second.body.error.code, "NOT_FOUND");
  });

  it("pauses and reactivates a listing via PATCH /api/produce/:id", async () => {
    const pauseRes = await request(app)
      .patch(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ isAvailable: false });

    assert.equal(pauseRes.status, 200);
    assert.equal(pauseRes.body.listing.isAvailable, false);
    assert.equal(pauseRes.body.listing.isDeleted, false);

    const reactivateRes = await request(app)
      .patch(`/api/produce/${listing._id}`)
      .set("Authorization", `Bearer ${farmer1Token}`)
      .send({ isAvailable: true });

    assert.equal(reactivateRes.status, 200);
    assert.equal(reactivateRes.body.listing.isAvailable, true);
    assert.equal(reactivateRes.body.listing.isDeleted, false);
  });
});
