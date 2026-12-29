import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

// Minimal valid magic-byte buffers for JPG, PNG, and WebP.
const VALID_JPG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0xff, 0xd9,
]);

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52,
]);

const VALID_WEBP = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  0x56, 0x50, 0x38, 0x20,
]);

describe("US-09: POST /api/uploads/image", () => {
  let tempUploadDir;
  let prevUploadDir;
  let app;
  let farmerToken;
  let buyerToken;

  before(async () => {
    prevUploadDir = process.env.UPLOAD_DIR;
    tempUploadDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "farmdirect-upload-test-")
    );
    process.env.UPLOAD_DIR = tempUploadDir;

    app = createApp();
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

    // Empty temp upload directory before each test.
    for (const file of fs.readdirSync(tempUploadDir)) {
      fs.unlinkSync(path.join(tempUploadDir, file));
    }

    const farmerRes = await request(app).post("/api/auth/register").send({
      name: "Meera Devi",
      email: "meera.upload@example.com",
      password: "SafePassword123",
      role: "farmer",
      phone: "9765022334",
      locality: "Pune - Mulshi",
    });
    farmerToken = farmerRes.body.token;

    const buyerRes = await request(app).post("/api/auth/register").send({
      name: "Ananya Sharma",
      email: "ananya.upload@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "8765432109",
      locality: "Pune - Wakad",
    });
    buyerToken = buyerRes.body.token;
  });

  after(async () => {
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();

    if (prevUploadDir === undefined) {
      delete process.env.UPLOAD_DIR;
    } else {
      process.env.UPLOAD_DIR = prevUploadDir;
    }
    fs.rmSync(tempUploadDir, { recursive: true, force: true });
  });

  it("uploads valid JPG, PNG, and WebP images with server-generated filenames and serves them via /uploads", async () => {
    const cases = [
      { buf: VALID_JPG, filename: "my photo!.jpg", mime: "image/jpeg", ext: ".jpg" },
      { buf: VALID_PNG, filename: "../evil.png", mime: "image/png", ext: ".png" },
      { buf: VALID_WEBP, filename: "greens.webp", mime: "image/webp", ext: ".webp" },
    ];

    for (const tc of cases) {
      const res = await request(app)
        .post("/api/uploads/image")
        .set("Authorization", `Bearer ${farmerToken}`)
        .attach("image", tc.buf, {
          filename: tc.filename,
          contentType: tc.mime,
        });

      assert.equal(res.status, 201);
      assert.ok(res.body.imageUrl.startsWith("/uploads/"));
      assert.ok(res.body.imageUrl.endsWith(tc.ext));
      assert.equal(res.body.imageUrl.includes("evil"), false);
      assert.equal(res.body.imageUrl.includes("my photo"), false);

      // Confirm file exists on disk and is served with cross-origin policy for React on port 5173.
      const serveRes = await request(app).get(res.body.imageUrl);
      assert.equal(serveRes.status, 200);
      assert.equal(
        serveRes.headers["cross-origin-resource-policy"],
        "cross-origin"
      );
      assert.equal(serveRes.headers["x-content-type-options"], "nosniff");
    }

    // Confirm create and edit listing both accept the returned /uploads/... path.
    const uploadedPath = (
      await request(app)
        .post("/api/uploads/image")
        .set("Authorization", `Bearer ${farmerToken}`)
        .attach("image", VALID_JPG, {
          filename: "tomatoes.jpg",
          contentType: "image/jpeg",
        })
    ).body.imageUrl;

    const createRes = await request(app)
      .post("/api/produce")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({
        name: "Fresh Tomatoes",
        category: "vegetables",
        pricePerUnit: 40,
        unit: "kg",
        quantityAvailable: 10,
        imageUrl: uploadedPath,
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.listing.imageUrl, uploadedPath);

    const editRes = await request(app)
      .patch(`/api/produce/${createRes.body.listing._id}`)
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({ imageUrl: uploadedPath });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.body.listing.imageUrl, uploadedPath);
  });

  it("rejects unsupported file type (e.g. text/plain or image/gif)", async () => {
    const txtRes = await request(app)
      .post("/api/uploads/image")
      .set("Authorization", `Bearer ${farmerToken}`)
      .attach("image", Buffer.from("hello world"), {
        filename: "notes.txt",
        contentType: "text/plain",
      });

    assert.equal(txtRes.status, 400);
    assert.equal(txtRes.body.error.code, "INVALID_FILE_TYPE");
    assert.equal(fs.readdirSync(tempUploadDir).length, 0);
  });

  it("rejects a fake image whose content is not really JPG/PNG/WebP", async () => {
    const fakeRes = await request(app)
      .post("/api/uploads/image")
      .set("Authorization", `Bearer ${farmerToken}`)
      .attach("image", Buffer.from("this is definitely not a real jpeg file"), {
        filename: "fake.jpg",
        contentType: "image/jpeg",
      });

    assert.equal(fakeRes.status, 400);
    assert.equal(fakeRes.body.error.code, "INVALID_FILE_TYPE");
    // Must not save rejected file to disk.
    assert.equal(fs.readdirSync(tempUploadDir).length, 0);
  });

  it("rejects an oversized image larger than 2 MB", async () => {
    const bigBuf = Buffer.concat([
      VALID_PNG,
      Buffer.alloc(2 * 1024 * 1024 + 100),
    ]);

    const res = await request(app)
      .post("/api/uploads/image")
      .set("Authorization", `Bearer ${farmerToken}`)
      .attach("image", bigBuf, {
        filename: "huge.png",
        contentType: "image/png",
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "UPLOAD_ERROR");
    assert.match(res.body.error.message, /2 MB/i);
    assert.equal(fs.readdirSync(tempUploadDir).length, 0);
  });

  it("rejects request with no file attached", async () => {
    const res = await request(app)
      .post("/api/uploads/image")
      .set("Authorization", `Bearer ${farmerToken}`);

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
  });

  it("returns 401 when no token is sent", async () => {
    const res = await request(app)
      .post("/api/uploads/image")
      .attach("image", VALID_JPG, {
        filename: "photo.jpg",
        contentType: "image/jpeg",
      });

    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHORIZED");
  });

  it("returns 403 when a buyer tries to upload an image", async () => {
    const res = await request(app)
      .post("/api/uploads/image")
      .set("Authorization", `Bearer ${buyerToken}`)
      .attach("image", VALID_JPG, {
        filename: "photo.jpg",
        contentType: "image/jpeg",
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "FORBIDDEN");
  });
});
