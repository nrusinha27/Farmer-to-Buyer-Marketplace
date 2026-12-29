import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("US-14: GET /api/produce sorting", () => {
  const app = createApp();

  let farmerTop; // avg 4.8, count 10
  let farmerTieLowCount; // avg 4.8, count 2
  let farmerMid; // avg 3.9, count 20
  let farmerUnrated; // avg 0, count 0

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

    async function makeFarmer({
      name,
      email,
      phone,
      locality,
      averageRating,
      ratingCount,
    }) {
      const res = await request(app).post("/api/auth/register").send({
        name,
        email,
        password: "SafePassword123",
        role: "farmer",
        phone,
        locality,
        farmName: `${name} Farm`,
      });
      await User.findByIdAndUpdate(res.body.user._id, {
        $set: { averageRating, ratingCount },
      });
      return res.body.user;
    }

    farmerTop = await makeFarmer({
      name: "Top Farmer",
      email: "private.top@example.com",
      phone: "9876543211",
      locality: "Pune - Hinjewadi",
      averageRating: 4.8,
      ratingCount: 10,
    });
    farmerTieLowCount = await makeFarmer({
      name: "Tie Low Count",
      email: "private.tie@example.com",
      phone: "9876543212",
      locality: "Pune - Mulshi",
      averageRating: 4.8,
      ratingCount: 2,
    });
    farmerMid = await makeFarmer({
      name: "Mid Farmer",
      email: "private.mid@example.com",
      phone: "9876543213",
      locality: "Nashik - Pimpalgaon",
      averageRating: 3.9,
      ratingCount: 20,
    });
    farmerUnrated = await makeFarmer({
      name: "New Farmer",
      email: "private.new@example.com",
      phone: "9876543214",
      locality: "Pune - Wakad",
      averageRating: 0,
      ratingCount: 0,
    });

    const base = Date.now();
    await Produce.insertMany([
      {
        farmerId: farmerUnrated._id,
        name: "Veg Alpha",
        category: "vegetables",
        pricePerUnit: 50,
        unit: "kg",
        quantityAvailable: 10,
        locality: "Pune - Wakad",
        createdAt: new Date(base - 1000),
      },
      {
        farmerId: farmerMid._id,
        name: "Veg Beta",
        category: "vegetables",
        pricePerUnit: 20,
        unit: "bundle",
        quantityAvailable: 10,
        locality: "Nashik - Pimpalgaon",
        createdAt: new Date(base - 2000),
      },
      {
        farmerId: farmerTop._id,
        name: "Veg Gamma",
        category: "vegetables",
        pricePerUnit: 120,
        unit: "kg",
        quantityAvailable: 10,
        locality: "Pune - Hinjewadi",
        createdAt: new Date(base - 3000),
      },
      {
        farmerId: farmerTieLowCount._id,
        name: "Veg Delta",
        category: "vegetables",
        pricePerUnit: 50,
        unit: "dozen",
        quantityAvailable: 10,
        locality: "Pune - Mulshi",
        createdAt: new Date(base - 4000),
      },
      {
        farmerId: farmerTop._id,
        name: "Fruit Mango",
        category: "fruits",
        pricePerUnit: 400,
        unit: "dozen",
        quantityAvailable: 10,
        locality: "Pune - Hinjewadi",
        createdAt: new Date(base - 5000),
      },
      {
        // Paused — must stay hidden on all sorts
        farmerId: farmerTop._id,
        name: "Hidden Paused",
        category: "vegetables",
        pricePerUnit: 1,
        unit: "kg",
        quantityAvailable: 10,
        locality: "Pune - Hinjewadi",
        isAvailable: false,
        createdAt: new Date(base),
      },
    ]);
  });

  after(async () => {
    await disconnectTestDB();
  });

  it("supports newest (default), price_asc, price_desc, and rating_desc (averageRating -> ratingCount)", async () => {
    const newestRes = await request(app).get("/api/produce");
    assert.equal(newestRes.status, 200);
    assert.deepEqual(
      newestRes.body.data.map((d) => d.name),
      ["Veg Alpha", "Veg Beta", "Veg Gamma", "Veg Delta", "Fruit Mango"]
    );

    const priceAscRes = await request(app).get("/api/produce?sort=price_asc");
    assert.equal(priceAscRes.status, 200);
    assert.deepEqual(
      priceAscRes.body.data.map((d) => d.name),
      ["Veg Beta", "Veg Alpha", "Veg Delta", "Veg Gamma", "Fruit Mango"]
    );

    const priceDescRes = await request(app).get("/api/produce?sort=price_desc");
    assert.equal(priceDescRes.status, 200);
    assert.deepEqual(
      priceDescRes.body.data.map((d) => d.name),
      ["Fruit Mango", "Veg Gamma", "Veg Alpha", "Veg Delta", "Veg Beta"]
    );

    // rating_desc sorts by averageRating desc, then ratingCount desc, then createdAt desc.
    // farmerTop (4.8, 10): Veg Gamma (-3s), Fruit Mango (-5s)
    // farmerTieLowCount (4.8, 2): Veg Delta (-4s)
    // farmerMid (3.9, 20): Veg Beta (-2s)
    // farmerUnrated (0, 0): Veg Alpha (-1s)
    const ratingRes = await request(app).get("/api/produce?sort=rating_desc");
    assert.equal(ratingRes.status, 200);
    assert.deepEqual(
      ratingRes.body.data.map((d) => d.name),
      ["Veg Gamma", "Fruit Mango", "Veg Delta", "Veg Beta", "Veg Alpha"]
    );

    // Strict privacy check on aggregation output (rating_desc)
    const rawJson = JSON.stringify(ratingRes.body);
    assert.ok(!rawJson.includes("private.top@example.com"));
    assert.ok(!rawJson.includes("9876543211"));
    assert.ok(!rawJson.includes("passwordHash"));
    for (const item of ratingRes.body.data) {
      assert.equal(item.farmer.email, undefined);
      assert.equal(item.farmer.phone, undefined);
      assert.equal(item.farmer.passwordHash, undefined);
      assert.equal(typeof item.farmer.averageRating, "number");
      assert.equal(typeof item.farmer.ratingCount, "number");
    }
  });

  it("sorts in DB BEFORE pagination and keeps tie-breakers stable across pages", async () => {
    await Produce.deleteMany({});
    const sameDate = new Date("2026-12-29T10:00:00.000Z");

    // 6 items with IDENTICAL pricePerUnit and createdAt — _id tie-breaker must keep pages disjoint.
    const docs = [];
    for (let i = 0; i < 6; i += 1) {
      docs.push({
        farmerId: farmerTop._id,
        name: `Tie Item ${i}`,
        category: "vegetables",
        pricePerUnit: 50,
        unit: "kg",
        quantityAvailable: 5,
        locality: "Pune - Hinjewadi",
        createdAt: sameDate,
      });
    }
    await Produce.insertMany(docs);

    for (const sort of ["newest", "price_asc", "price_desc", "rating_desc"]) {
      const seenIds = new Set();
      for (let page = 1; page <= 3; page += 1) {
        const res = await request(app).get(
          `/api/produce?sort=${sort}&page=${page}&limit=2`
        );
        assert.equal(res.status, 200);
        assert.equal(res.body.data.length, 2);
        assert.equal(res.body.pagination.total, 6);
        for (const item of res.body.data) {
          assert.ok(
            !seenIds.has(item._id),
            `duplicate item ${item._id} across pages for sort=${sort}`
          );
          seenIds.add(item._id);
        }
      }
      assert.equal(seenIds.size, 6, `missing item across pages for sort=${sort}`);
    }
  });

  it("combines sorting cleanly with search (q), filters, and farmerId", async () => {
    // q + category + locality + sort=rating_desc (only Pune vegetables matching "Veg")
    const res = await request(app).get(
      "/api/produce?q=veg&category=vegetables&locality=pune&sort=rating_desc&page=1&limit=10"
    );
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.map((d) => d.name),
      ["Veg Gamma", "Veg Delta", "Veg Alpha"]
    );

    // farmerId + sort=rating_desc (verifies ObjectId cast in aggregation $match)
    const byFarmer = await request(app).get(
      `/api/produce?farmerId=${farmerTop._id}&sort=rating_desc`
    );
    assert.equal(byFarmer.status, 200);
    assert.deepEqual(
      byFarmer.body.data.map((d) => d.name),
      ["Veg Gamma", "Fruit Mango"]
    );

    // price_asc with minPrice/maxPrice
    const byPriceRange = await request(app).get(
      "/api/produce?minPrice=30&maxPrice=150&sort=price_asc"
    );
    assert.equal(byPriceRange.status, 200);
    assert.deepEqual(
      byPriceRange.body.data.map((d) => d.name),
      ["Veg Alpha", "Veg Delta", "Veg Gamma"]
    );
  });

  it("returns 400 VALIDATION_ERROR for invalid sort values", async () => {
    for (const bad of ["oldest", "price", "rating_asc", "DROP"]) {
      const res = await request(app).get(`/api/produce?sort=${bad}`);
      assert.equal(res.status, 400, `expected 400 for sort=${bad}`);
      assert.equal(res.body.error.code, "VALIDATION_ERROR");
    }
  });
});
