import { Cart } from "../models/Cart.js";
import { Order } from "../models/Order.js";
import { Produce } from "../models/Produce.js";
import { AppError } from "../utils/AppError.js";
import { generateUniqueOrderNumber } from "../utils/orderNumber.js";

// A checkout lock older than 30 seconds is treated as stale (e.g. server crashed midway).
const CHECKOUT_LOCK_TIMEOUT_MS = 30_000;

// Restores reserved produce stock and deletes orders created during a failed checkout attempt.
async function rollbackCheckout(reservedItems, createdOrderIds) {
  if (createdOrderIds.length > 0) {
    try {
      await Order.deleteMany({ _id: { $in: createdOrderIds } });
    } catch (cleanupErr) {
      console.error("Checkout rollback failed to delete orders:", cleanupErr.message);
    }
  }

  for (const item of reservedItems) {
    try {
      await Produce.updateOne(
        { _id: item.produceId },
        { $inc: { quantityAvailable: item.quantity } }
      );
    } catch (cleanupErr) {
      console.error(
        `Checkout rollback failed to restore stock for ${item.produceId}:`,
        cleanupErr.message
      );
    }
  }
}

// POST /api/orders/checkout — splits buyer's cart into one COD order per farmer (US-18a).
// Designed for standalone MongoDB (no multi-document transactions):
// 1. Acquires an atomic lock on the cart so double submissions cannot create duplicate orders.
// 2. Validates every item's availability, priceAtAdd, and stock before changing anything.
// 3. Reserves stock with atomic conditional updates ($gte quantity, matching price/availability).
// 4. Creates one Order per farmer, recalculating all totals on the server.
// 5. On ANY failure, rolls back created orders and restores reserved stock.
// 6. Clears the cart ONLY after every order succeeds.
export async function checkout(req, res, next) {
  const buyerId = req.user._id;
  const deliveryAddress = String(req.body.deliveryAddress).trim();
  const deliveryPinCode = String(req.body.deliveryPinCode).trim();
  const notes = String(req.body.notes || "").trim();

  let lockedCart = null;
  const reservedItems = [];
  const createdOrderIds = [];

  try {
    const staleBefore = new Date(Date.now() - CHECKOUT_LOCK_TIMEOUT_MS);

    // 1. Atomically lock the buyer's non-empty cart to prevent double submission.
    lockedCart = await Cart.findOneAndUpdate(
      {
        buyerId,
        "items.0": { $exists: true },
        $or: [
          { checkingOut: { $ne: true } },
          { checkoutLockAt: null },
          { checkoutLockAt: { $lt: staleBefore } },
        ],
      },
      {
        $set: { checkingOut: true, checkoutLockAt: new Date() },
      },
      { returnDocument: "after" }
    );

    if (!lockedCart) {
      const existingCart = await Cart.findOne({ buyerId });
      if (existingCart && existingCart.items.length > 0 && existingCart.checkingOut) {
        return next(
          new AppError(
            409,
            "CHECKOUT_IN_PROGRESS",
            "Checkout is already in progress for this cart. Please wait."
          )
        );
      }

      return next(
        new AppError(
          400,
          "EMPTY_CART",
          "Your cart is empty. Add produce before checking out."
        )
      );
    }

    // 2. Load current produce records and validate ALL items before reserving any stock.
    const produceIds = lockedCart.items.map((entry) => entry.produceId);
    const liveProduces = await Produce.find({ _id: { $in: produceIds } });
    const produceMap = new Map(
      liveProduces.map((doc) => [doc._id.toString(), doc])
    );

    const unavailableDetails = [];
    const priceChangedDetails = [];
    const stockDetails = [];

    for (const entry of lockedCart.items) {
      const produce = produceMap.get(entry.produceId.toString());
      if (!produce || produce.isDeleted) {
        unavailableDetails.push({
          field: entry.produceId.toString(),
          message: `"${produce?.name || "Produce item"}" is no longer available`,
        });
        continue;
      }

      if (!produce.isAvailable) {
        unavailableDetails.push({
          field: produce._id.toString(),
          message: `"${produce.name}" is currently paused by the farmer`,
        });
        continue;
      }

      if (produce.pricePerUnit !== entry.priceAtAdd) {
        priceChangedDetails.push({
          field: produce._id.toString(),
          message: `"${produce.name}" price changed from ₹${entry.priceAtAdd} to ₹${produce.pricePerUnit} per ${produce.unit}`,
        });
      }

      if (produce.quantityAvailable < entry.quantity) {
        stockDetails.push({
          field: produce._id.toString(),
          message: `"${produce.name}" only has ${produce.quantityAvailable} ${produce.unit} left (cart has ${entry.quantity})`,
        });
      }
    }

    if (unavailableDetails.length > 0) {
      throw new AppError(
        409,
        "UNAVAILABLE",
        "One or more items in your cart are paused or deleted. Please update your cart before checking out.",
        unavailableDetails
      );
    }

    if (priceChangedDetails.length > 0) {
      throw new AppError(
        409,
        "PRICE_CHANGED",
        "One or more item prices changed since you added them. Please confirm the new prices in your cart.",
        priceChangedDetails
      );
    }

    if (stockDetails.length > 0) {
      throw new AppError(
        409,
        "INSUFFICIENT_STOCK",
        "One or more items do not have enough stock left. Please lower the quantity in your cart.",
        stockDetails
      );
    }

    // 3. Reserve stock atomically for every item (conditional update prevents overselling).
    const groupedByFarmer = new Map();

    for (const entry of lockedCart.items) {
      const updated = await Produce.findOneAndUpdate(
        {
          _id: entry.produceId,
          isDeleted: false,
          isAvailable: true,
          pricePerUnit: entry.priceAtAdd,
          quantityAvailable: { $gte: entry.quantity },
        },
        {
          $inc: { quantityAvailable: -entry.quantity },
        },
        { returnDocument: "after" }
      );

      if (!updated) {
        // Another buyer or farmer update raced between step 2 and step 3.
        const latest = await Produce.findById(entry.produceId);
        if (!latest || latest.isDeleted || !latest.isAvailable) {
          throw new AppError(
            409,
            "UNAVAILABLE",
            `"${latest?.name || "Produce item"}" is no longer available`
          );
        }
        if (latest.pricePerUnit !== entry.priceAtAdd) {
          throw new AppError(
            409,
            "PRICE_CHANGED",
            `"${latest.name}" price changed from ₹${entry.priceAtAdd} to ₹${latest.pricePerUnit}. Please confirm in your cart.`
          );
        }
        throw new AppError(
          409,
          "INSUFFICIENT_STOCK",
          `"${latest.name}" no longer has enough stock left (${latest.quantityAvailable} ${latest.unit} remaining).`
        );
      }

      reservedItems.push({
        produceId: updated._id,
        quantity: entry.quantity,
      });

      // Compute exact line totals strictly from the database price.
      const lineTotal = Number((updated.pricePerUnit * entry.quantity).toFixed(2));
      const farmerKey = updated.farmerId.toString();

      if (!groupedByFarmer.has(farmerKey)) {
        groupedByFarmer.set(farmerKey, {
          farmerId: updated.farmerId,
          items: [],
          totalAmount: 0,
        });
      }

      const group = groupedByFarmer.get(farmerKey);
      group.items.push({
        produceId: updated._id,
        produceName: updated.name,
        unit: updated.unit,
        pricePerUnit: updated.pricePerUnit,
        quantity: entry.quantity,
        lineTotal,
      });
      group.totalAmount = Number((group.totalAmount + lineTotal).toFixed(2));
    }

    // 4. Create one COD pending order per farmer.
    const createdOrders = [];
    const now = new Date();
    const usedNumbers = new Set();

    for (const group of groupedByFarmer.values()) {
      const orderNumber = await generateUniqueOrderNumber(
        async (candidate) =>
          usedNumbers.has(candidate) ||
          Boolean(await Order.exists({ orderNumber: candidate }))
      );
      usedNumbers.add(orderNumber);

      const order = await Order.create({
        orderNumber,
        buyerId,
        farmerId: group.farmerId,
        items: group.items,
        totalAmount: group.totalAmount,
        paymentMethod: "COD",
        deliveryAddress,
        deliveryPinCode,
        notes,
        status: "pending",
        rejectionReason: "",
        stockRestored: false,
        isRated: false,
        statusHistory: [
          {
            status: "pending",
            updatedAt: now,
            updatedBy: buyerId,
          },
        ],
      });

      createdOrderIds.push(order._id);
      createdOrders.push(order);
    }

    // 5. Clear the cart ONLY after every order has been created successfully.
    await Cart.updateOne(
      { _id: lockedCart._id },
      { $set: { items: [], checkingOut: false, checkoutLockAt: null } }
    );
    lockedCart = null;

    return res.status(201).json({ orders: createdOrders });
  } catch (err) {
    // 6. Roll back created orders and reserved stock on any failure.
    await rollbackCheckout(reservedItems, createdOrderIds);
    return next(err);
  } finally {
    // Always release the checkout lock if it wasn't already cleared on success.
    if (lockedCart) {
      try {
        await Cart.updateOne(
          { _id: lockedCart._id },
          { $set: { checkingOut: false, checkoutLockAt: null } }
        );
      } catch (unlockErr) {
        console.error("Failed to release checkout lock:", unlockErr.message);
      }
    }
  }
}
