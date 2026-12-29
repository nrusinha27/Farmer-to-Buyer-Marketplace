import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { AppError } from "../src/utils/AppError.js";
import { rules, validateBody, escapeRegex } from "../src/utils/validate.js";
import {
  assertTestDatabase,
  connectTestDB,
  disconnectTestDB,
} from "./setup.js";

describe("Test database safety guard", () => {
  it("refuses missing or non-_test database names", () => {
    assert.throws(() => assertTestDatabase(""), /MONGO_URI_TEST is missing/);
    assert.throws(
      () => assertTestDatabase("mongodb://127.0.0.1:27017/farmdirect"),
      /must end in "_test"/
    );
    assert.throws(
      () => assertTestDatabase("mongodb://127.0.0.1:27017/production"),
      /must end in "_test"/
    );
    assert.throws(
      () => assertTestDatabase("mongodb://127.0.0.1:27017/"),
      /must end in "_test"/
    );
  });

  it("allows database names ending in _test", () => {
    const dbName = assertTestDatabase(
      "mongodb://127.0.0.1:27017/farmdirect_test"
    );
    assert.equal(dbName, "farmdirect_test");
  });
});

describe("EN-02 smoke tests (health, error format & validation)", () => {
  // Mount temporary routes strictly for testing error middleware and validateBody.
  const app = createApp({
    registerRoutes(expressApp) {
      expressApp.get("/api/_test/app-error", (_req, _res, next) => {
        next(new AppError(409, "CONFLICT", "Stock unavailable", [{ field: "qty" }]));
      });

      expressApp.get("/api/_test/cast-error", (_req, _res, next) => {
        next(new mongoose.Error.CastError("ObjectId", "bad-id", "_id"));
      });

      expressApp.get("/api/_test/validation-error", (_req, _res, next) => {
        const err = new mongoose.Error.ValidationError();
        err.addError(
          "name",
          new mongoose.Error.ValidatorError({
            path: "name",
            message: "name is required",
          })
        );
        next(err);
      });

      expressApp.get("/api/_test/duplicate-error", (_req, _res, next) => {
        const err = new Error("duplicate key");
        err.code = 11000;
        err.keyPattern = { email: 1 };
        next(err);
      });

      expressApp.get("/api/_test/crash", (_req, _res, next) => {
        next(new Error("boom secret internal info"));
      });

      expressApp.post(
        "/api/_test/validate",
        validateBody({
          email: (v) => rules.required(v, "email") || rules.email(v),
          phone: (v) => rules.required(v, "phone") || rules.indianPhone(v),
          pinCode: (v) => rules.required(v, "pinCode") || rules.pinCode(v),
          quantity: (v) =>
            rules.required(v, "quantity") ||
            rules.wholeNumber(v, 1, "quantity"),
        }),
        (req, res) => {
          res.status(200).json({ ok: true, data: req.body });
        }
      );
    },
  });

  before(async () => {
    await connectTestDB();
    // Double-check we really connected to a _test database.
    assert.ok(
      mongoose.connection.name.endsWith("_test"),
      `Connected to unexpected DB: ${mongoose.connection.name}`
    );
  });

  after(async () => {
    await disconnectTestDB();
  });

  it("GET /api/health returns 200 ok when connected to farmdirect_test", async () => {
    const res = await request(app).get("/api/health");
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: "ok", db: "connected" });
  });

  it("unknown route returns 404 in api-design.md error format", async () => {
    const res = await request(app).get("/api/does-not-exist");
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, "NOT_FOUND");
    assert.match(res.body.error.message, /Route not found/);
    assert.ok(Array.isArray(res.body.error.details));
  });

  it("invalid JSON body returns 400 INVALID_JSON", async () => {
    const res = await request(app)
      .post("/api/_test/validate")
      .set("Content-Type", "application/json")
      .send('{"email": broken}');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "INVALID_JSON");
    assert.ok(Array.isArray(res.body.error.details));
  });

  it("AppError preserves status code, code, message, and details", async () => {
    const res = await request(app).get("/api/_test/app-error");
    assert.equal(res.status, 409);
    assert.deepEqual(res.body, {
      error: {
        code: "CONFLICT",
        message: "Stock unavailable",
        details: [{ field: "qty" }],
      },
    });
  });

  it("Mongoose CastError returns 400 INVALID_ID", async () => {
    const res = await request(app).get("/api/_test/cast-error");
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "INVALID_ID");
  });

  it("Mongoose ValidationError returns 400 VALIDATION_ERROR with details", async () => {
    const res = await request(app).get("/api/_test/validation-error");
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
    assert.equal(res.body.error.details[0].field, "name");
  });

  it("MongoDB duplicate key error returns 409 DUPLICATE_KEY", async () => {
    const res = await request(app).get("/api/_test/duplicate-error");
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "DUPLICATE_KEY");
    assert.equal(res.body.error.details[0].field, "email");
  });

  it("unexpected error returns 500 INTERNAL_ERROR without leaking details", async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const res = await request(app).get("/api/_test/crash");
      assert.equal(res.status, 500);
      assert.equal(res.body.error.code, "INTERNAL_ERROR");
      assert.doesNotMatch(res.body.error.message, /secret internal info/);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });

  it("validateBody rejects invalid India phone, PIN, email, and non-integer qty", async () => {
    const res = await request(app).post("/api/_test/validate").send({
      email: "not-an-email",
      phone: "1234567890",
      pinCode: "4110",
      quantity: 1.5,
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ["email", "phone", "pinCode", "quantity"]);
  });

  it("validateBody accepts valid inputs and escapeRegex escapes special chars", async () => {
    const res = await request(app).post("/api/_test/validate").send({
      email: "ananya@example.com",
      phone: "9876543210",
      pinCode: "411057",
      quantity: 3,
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(escapeRegex("tomato (red)+?"), "tomato \\(red\\)\\+\\?");
  });
});
