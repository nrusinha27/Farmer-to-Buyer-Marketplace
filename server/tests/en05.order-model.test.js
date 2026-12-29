import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Produce } from "../src/models/Produce.js";
import { Cart } from "../src/models/Cart.js";
import { ORDER_STATUSES, Order } from "../src/models/Order.js";
import {
  ORDER_NUMBER_REGEX,
  generateUniqueOrderNumber,
  getKolkataDateStamp,
} from "../src/utils/orderNumber.js";
import {
  DEMO_BUYERS,
  DEMO_FARMERS,
  seedDatabase,
} from "../src/seed/seed.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

describe("EN-05: Order model, order numbers & safe sample order seeding", () => {
  const app = createApp();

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
  });

  after(async () => {
    await Order.deleteMany({});
    await Cart.deleteMany({});
    await Produce.deleteMany({});
    await User.deleteMany({});
    await disconnectTestDB();
  });

  it("formats order numbers as FD-YYYYMMDD-XXXX using Asia/Kolkata date and retries on collision", async () => {
    // 2026-12-28 20:00 UTC is 2026-12-29 01:30 IST (Asia/Kolkata).
    const boundaryDate = new Date("2026-12-28T20:00:00.000Z");
    assert.equal(getKolkataDateStamp(boundaryDate), "20261229");

    const seq = ["FD-20261229-AAAA", "FD-20261229-AAAA", "FD-20261229-B2C3"];
    let idx = 0;
    const taken = new Set(["FD-20261229-AAAA"]);

    const unique = await generateUniqueOrderNumber(
      async (candidate) => taken.has(candidate),
      {
        date: boundaryDate,
        candidateFn: () => seq[idx++],
      }
    );

    assert.equal(unique, "FD-20261229-B2C3");
    assert.equal(idx, 3);
    assert.match(unique, ORDER_NUMBER_REGEX);

    await assert.rejects(
      () =>
        generateUniqueOrderNumber(async () => true, {
          date: boundaryDate,
          maxAttempts: 3,
          candidateFn: () => "FD-20261229-ZZZZ",
        }),
      /after 3 attempts/
    );
  });

  it("validates Order model constraints (PIN, unit, whole qty, COD, items, statusHistory, orderNumber)", async () => {
    const fakeId = new mongoose.Types.ObjectId();

    const validOrder = new Order({
      orderNumber: "FD-20261229-A1B2",
      buyerId: fakeId,
      farmerId: fakeId,
      items: [
        {
          produceId: fakeId,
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
      statusHistory: [{ status: "pending", updatedBy: fakeId }],
    });

    await validOrder.validate();

    const invalidOrder = new Order({
      orderNumber: "ORD-2026-0001", // wrong format
      buyerId: fakeId,
      farmerId: fakeId,
      items: [], // empty
      totalAmount: 0, // must be > 0
      paymentMethod: "UPI", // COD only
      deliveryAddress: "Hi", // too short
      deliveryPinCode: "4110", // not 6 digits
      status: "shipped", // invalid enum
      statusHistory: [], // must have at least 1 entry
    });

    await assert.rejects(
      () => invalidOrder.validate(),
      (err) => {
        const fields = Object.keys(err.errors);
        assert.ok(fields.includes("orderNumber"));
        assert.ok(fields.includes("items"));
        assert.ok(fields.includes("totalAmount"));
        assert.ok(fields.includes("paymentMethod"));
        assert.ok(fields.includes("deliveryAddress"));
        assert.ok(fields.includes("deliveryPinCode"));
        assert.ok(fields.includes("status"));
        assert.ok(fields.includes("statusHistory"));
        return true;
      }
    );

    // Rejects removed unit "g" and decimal quantity on line item.
    const badItemOrder = new Order({
      orderNumber: "FD-20261229-C3D4",
      buyerId: fakeId,
      farmerId: fakeId,
      items: [
        {
          produceId: fakeId,
          produceName: "Spices",
          unit: "g",
          pricePerUnit: 20,
          quantity: 1.5,
          lineTotal: 30,
        },
      ],
      totalAmount: 30,
      deliveryAddress: "Flat 402, Green Park Residency",
      deliveryPinCode: "411057",
      status: "pending",
      statusHistory: [{ status: "pending", updatedBy: fakeId }],
    });

    await assert.rejects(
      () => badItemOrder.validate(),
      (err) => {
        assert.ok(err.errors["items.0.unit"]);
        assert.ok(err.errors["items.0.quantity"]);
        return true;
      }
    );
  });

  it("seeds consistent sample orders across all six statuses using demo accounts only", async () => {
    const result = await seedDatabase();
    assert.equal(result.ordersCount, 14);
    assert.equal(result.ratingsCount, 2);

    const demoEmails = new Set([
      ...DEMO_FARMERS.map((f) => f.email),
      ...DEMO_BUYERS.map((b) => b.email),
    ]);
    const demoUsers = await User.find({ email: { $in: [...demoEmails] } });
    const demoUserIds = new Set(demoUsers.map((u) => u._id.toString()));

    const orders = await Order.find({});
    assert.equal(orders.length, 14);

    const seededStatuses = [...new Set(orders.map((o) => o.status))].sort();
    assert.deepEqual(seededStatuses, [...ORDER_STATUSES].sort());

    // Every demo buyer must have out_for_delivery, rejected, and cancelled examples.
    const demoBuyers = demoUsers.filter((u) => u.role === "buyer");
    for (const buyer of demoBuyers) {
      const buyerStatuses = new Set(
        orders
          .filter((o) => o.buyerId.toString() === buyer._id.toString())
          .map((o) => o.status)
      );
      assert.ok(buyerStatuses.has("out_for_delivery"));
      assert.ok(buyerStatuses.has("rejected"));
      assert.ok(buyerStatuses.has("cancelled"));
    }

    for (const order of orders) {
      assert.match(order.orderNumber, ORDER_NUMBER_REGEX);
      assert.equal(order.paymentMethod, "COD");
      assert.match(order.deliveryPinCode, /^\d{6}$/);
      assert.ok(demoUserIds.has(order.buyerId.toString()));
      assert.ok(demoUserIds.has(order.farmerId.toString()));

      // Check item snapshots & exact total calculation.
      let computedTotal = 0;
      for (const item of order.items) {
        assert.equal(item.lineTotal, item.pricePerUnit * item.quantity);
        computedTotal += item.lineTotal;
      }
      assert.equal(order.totalAmount, computedTotal);

      // Final statusHistory entry must match order.status.
      const lastHistory = order.statusHistory[order.statusHistory.length - 1];
      assert.equal(lastHistory.status, order.status);

      // stockRestored must be true ONLY for rejected and cancelled orders.
      const shouldBeRestored =
        order.status === "rejected" || order.status === "cancelled";
      assert.equal(order.stockRestored, shouldBeRestored);

      if (order.status === "rejected") {
        assert.ok(order.rejectionReason.length > 0);
      }
    }
  });

  it("re-seeds safely without duplicates or orphans and preserves mixed manual-demo orders and manual carts", async () => {
    const first = await seedDatabase();

    // Create a manual buyer.
    const manualBuyerRes = await request(app).post("/api/auth/register").send({
      name: "Manual Buyer",
      email: "manual.buyer@example.com",
      password: "SafePassword123",
      role: "buyer",
      phone: "9988776655",
      locality: "Pune - Aundh",
      defaultAddress: "12, Manual Residency, Aundh",
      defaultPinCode: "411007",
    });
    const manualBuyer = manualBuyerRes.body.user;

    const demoFarmer = await User.findOne({
      email: "ramesh.demo@farmdirect.in",
    });
    const demoTomatoes = await Produce.findOne({
      farmerId: demoFarmer._id,
      name: "Fresh Red Tomatoes",
    });
    const demoBuyer = await User.findOne({
      email: "ananya.demo@farmdirect.in",
    });

    // 1. Add a mixed order (manual buyer -> demo farmer referencing demo tomatoes).
    const mixedOrder = await Order.create({
      orderNumber: "FD-20261229-MX01",
      buyerId: manualBuyer._id,
      farmerId: demoFarmer._id,
      items: [
        {
          produceId: demoTomatoes._id,
          produceName: demoTomatoes.name,
          unit: demoTomatoes.unit,
          pricePerUnit: demoTomatoes.pricePerUnit,
          quantity: 1,
          lineTotal: demoTomatoes.pricePerUnit,
        },
      ],
      totalAmount: demoTomatoes.pricePerUnit,
      paymentMethod: "COD",
      deliveryAddress: "12, Manual Residency, Aundh",
      deliveryPinCode: "411007",
      status: "pending",
      statusHistory: [{ status: "pending", updatedBy: manualBuyer._id }],
    });

    // 2. Add a manual buyer's cart containing demo tomatoes.
    await Cart.create({
      buyerId: manualBuyer._id,
      items: [
        {
          produceId: demoTomatoes._id,
          quantity: 2,
          priceAtAdd: demoTomatoes.pricePerUnit,
        },
      ],
    });

    // 3. Add a demo buyer's cart (should be cleared cleanly on re-seed).
    await Cart.create({
      buyerId: demoBuyer._id,
      items: [
        {
          produceId: demoTomatoes._id,
          quantity: 1,
          priceAtAdd: demoTomatoes.pricePerUnit,
        },
      ],
    });

    // Re-seed!
    const second = await seedDatabase();
    assert.deepEqual(second, first);

    // No duplicate demo users, produce, or demo orders.
    const totalDemoUsers = await User.countDocuments({
      email: {
        $in: [
          ...DEMO_FARMERS.map((f) => f.email),
          ...DEMO_BUYERS.map((b) => b.email),
        ],
      },
    });
    assert.equal(totalDemoUsers, 6);
    assert.equal(await Produce.countDocuments({}), first.listingsCount);
    // Total orders = 14 demo orders + 1 preserved mixed order.
    assert.equal(await Order.countDocuments({}), 15);

    // Demo farmer _id and referenced demo produce _id stayed identical (zero orphans).
    const keptDemoFarmer = await User.findById(demoFarmer._id);
    assert.ok(keptDemoFarmer);
    const keptDemoTomatoes = await Produce.findById(demoTomatoes._id);
    assert.ok(keptDemoTomatoes);

    // Mixed order preserved and references valid user & produce docs.
    const keptMixedOrder = await Order.findById(mixedOrder._id);
    assert.ok(keptMixedOrder);
    assert.equal(keptMixedOrder.orderNumber, "FD-20261229-MX01");

    // Manual buyer's cart preserved with intact produce reference; demo buyer's cart cleared.
    const manualCart = await Cart.findOne({ buyerId: manualBuyer._id });
    assert.ok(manualCart);
    assert.equal(manualCart.items.length, 1);
    assert.equal(
      manualCart.items[0].produceId.toString(),
      demoTomatoes._id.toString()
    );
    const demoCart = await Cart.findOne({ buyerId: demoBuyer._id });
    assert.equal(demoCart, null);
  });
});
