import { Cart } from "../models/Cart.js";
import { ORDER_STATUSES, Order } from "../models/Order.js";
import { Produce } from "../models/Produce.js";
import { Rating } from "../models/Rating.js";
import { AppError } from "../utils/AppError.js";
import { generateUniqueOrderNumber } from "../utils/orderNumber.js";
import { restoreOrderStock } from "../utils/orderStock.js";
import { isValidObjectId } from "../utils/validate.js";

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

// Formats an order returned in the buyer's list (public farmer summary only, no email/phone).
function formatBuyerOrderSummary(doc) {
  const obj = doc.toObject();
  const farmerDoc = obj.farmerId;

  return {
    ...obj,
    farmerId: farmerDoc ? farmerDoc._id : obj.farmerId,
    farmer: farmerDoc
      ? {
          _id: farmerDoc._id,
          name: farmerDoc.name,
          farmName: farmerDoc.farmName || "",
          locality: farmerDoc.locality,
        }
      : null,
  };
}

// Formats an order returned in the farmer's incoming orders list (US-19).
// Includes buyer's name and phone (needed for COD delivery coordination), never email or passwordHash.
function formatFarmerOrderSummary(doc) {
  const obj = doc.toObject();
  const buyerDoc = obj.buyerId;

  return {
    ...obj,
    buyerId: buyerDoc ? buyerDoc._id : obj.buyerId,
    buyer: buyerDoc
      ? {
          _id: buyerDoc._id,
          name: buyerDoc.name,
          phone: buyerDoc.phone,
          locality: buyerDoc.locality,
        }
      : null,
  };
}

// Formats a full order detail for the owning buyer or farmer.
// Phone is shared ONLY between the two parties of this specific order; email/passwordHash are never exposed.
export function formatOrderDetail(doc) {
  const obj = doc.toObject();
  const buyerDoc = obj.buyerId;
  const farmerDoc = obj.farmerId;

  return {
    ...obj,
    buyerId: buyerDoc ? buyerDoc._id : obj.buyerId,
    farmerId: farmerDoc ? farmerDoc._id : obj.farmerId,
    buyer: buyerDoc
      ? {
          _id: buyerDoc._id,
          name: buyerDoc.name,
          phone: buyerDoc.phone,
          locality: buyerDoc.locality,
        }
      : null,
    farmer: farmerDoc
      ? {
          _id: farmerDoc._id,
          name: farmerDoc.name,
          farmName: farmerDoc.farmName || "",
          phone: farmerDoc.phone,
          locality: farmerDoc.locality,
        }
      : null,
  };
}

// GET /api/orders/my — paginated order history for the logged-in buyer (US-21).
export async function getMyOrders(req, res, next) {
  try {
    const parsedPage = Number.parseInt(req.query.page, 10);
    const parsedLimit = Number.parseInt(req.query.limit, 10);

    const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    const rawLimit =
      Number.isInteger(parsedLimit) && parsedLimit >= 1 ? parsedLimit : 12;
    const limit = Math.min(rawLimit, 50);

    const filter = { buyerId: req.user._id };

    const rawStatus =
      typeof req.query.status === "string" ? req.query.status.trim() : "";
    if (rawStatus) {
      if (!ORDER_STATUSES.includes(rawStatus)) {
        return next(
          new AppError(400, "VALIDATION_ERROR", "Invalid order status filter", [
            {
              field: "status",
              message: `status must be one of: ${ORDER_STATUSES.join(", ")}`,
            },
          ])
        );
      }
      filter.status = rawStatus;
    }

    const [total, docs] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("farmerId", "name farmName locality"),
    ]);

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return res.status(200).json({
      data: docs.map(formatBuyerOrderSummary),
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    });
  } catch (err) {
    return next(err);
  }
}

// GET /api/orders/farmer — paginated incoming orders for the logged-in farmer (US-19).
export async function getFarmerOrders(req, res, next) {
  try {
    const parsedPage = Number.parseInt(req.query.page, 10);
    const parsedLimit = Number.parseInt(req.query.limit, 10);

    const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    const rawLimit =
      Number.isInteger(parsedLimit) && parsedLimit >= 1 ? parsedLimit : 12;
    const limit = Math.min(rawLimit, 50);

    const filter = { farmerId: req.user._id };

    const rawStatus =
      typeof req.query.status === "string" ? req.query.status.trim() : "";
    if (rawStatus) {
      if (!ORDER_STATUSES.includes(rawStatus)) {
        return next(
          new AppError(400, "VALIDATION_ERROR", "Invalid order status filter", [
            {
              field: "status",
              message: `status must be one of: ${ORDER_STATUSES.join(", ")}`,
            },
          ])
        );
      }
      filter.status = rawStatus;
    }

    const [total, pendingCount, docs] = await Promise.all([
      Order.countDocuments(filter),
      Order.countDocuments({ farmerId: req.user._id, status: "pending" }),
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("buyerId", "name phone locality"),
    ]);

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return res.status(200).json({
      data: docs.map(formatFarmerOrderSummary),
      pendingCount,
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    });
  } catch (err) {
    return next(err);
  }
}

// GET /api/orders/:id — full order detail for the order's buyer OR farmer only (US-21).
export async function getOrderById(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError(400, "INVALID_ID", `Invalid order ID: ${id}`));
    }

    const doc = await Order.findById(id)
      .populate("buyerId", "name phone locality")
      .populate("farmerId", "name farmName phone locality");

    if (!doc) {
      return next(new AppError(404, "NOT_FOUND", "Order not found"));
    }

    const callerId = req.user._id.toString();
    const orderBuyerId =
      doc.buyerId && doc.buyerId._id
        ? doc.buyerId._id.toString()
        : String(doc.buyerId);
    const orderFarmerId =
      doc.farmerId && doc.farmerId._id
        ? doc.farmerId._id.toString()
        : String(doc.farmerId);

    if (callerId !== orderBuyerId && callerId !== orderFarmerId) {
      return next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to view this order"
        )
      );
    }

    const orderPayload = formatOrderDetail(doc);

    if (doc.isRated) {
      const ratingDoc = await Rating.findOne({ orderId: doc._id }).select(
        "orderId score comment createdAt"
      );
      orderPayload.rating = ratingDoc ? ratingDoc.toObject() : null;
    } else {
      orderPayload.rating = null;
    }

    return res.status(200).json({ order: orderPayload });
  } catch (err) {
    return next(err);
  }
}

// Distinguishes 404 (missing), 403 (wrong farmer), and 409 (not pending / lost race)
// after an atomic farmer transition on a pending order returns null.
async function resolveFarmerPendingError(orderId, farmerId, actionLabel) {
  const existing = await Order.findById(orderId).select("farmerId status");

  if (!existing) {
    return new AppError(404, "NOT_FOUND", "Order not found");
  }

  if (existing.farmerId.toString() !== farmerId.toString()) {
    return new AppError(
      403,
      "FORBIDDEN",
      `You do not have permission to ${actionLabel} this order`
    );
  }

  return new AppError(
    409,
    "CONFLICT",
    `Cannot ${actionLabel} this order because it is already "${existing.status}". Only pending orders can be ${actionLabel}ed.`
  );
}

// PATCH /api/orders/:id/accept — farmer accepts a pending order (US-20).
// Uses an atomic conditional update so simultaneous requests cannot both succeed.
export async function acceptOrder(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError(400, "INVALID_ID", `Invalid order ID: ${id}`));
    }

    const updated = await Order.findOneAndUpdate(
      { _id: id, farmerId: req.user._id, status: "pending" },
      {
        $set: { status: "accepted" },
        $push: {
          statusHistory: {
            status: "accepted",
            updatedAt: new Date(),
            updatedBy: req.user._id,
          },
        },
      },
      { returnDocument: "after" }
    )
      .populate("buyerId", "name phone locality")
      .populate("farmerId", "name farmName phone locality");

    if (!updated) {
      return next(await resolveFarmerPendingError(id, req.user._id, "accept"));
    }

    return res.status(200).json({ order: formatOrderDetail(updated) });
  } catch (err) {
    return next(err);
  }
}

// PATCH /api/orders/:id/reject — farmer rejects a pending order with optional reason (US-20).
// Atomically transitions pending -> rejected and sets stockRestored: true BEFORE restoring stock
// so double-clicks or simultaneous requests can never restore inventory twice.
export async function rejectOrder(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError(400, "INVALID_ID", `Invalid order ID: ${id}`));
    }

    const rejectionReason =
      typeof req.body?.rejectionReason === "string"
        ? req.body.rejectionReason.trim()
        : "";

    const updated = await Order.findOneAndUpdate(
      {
        _id: id,
        farmerId: req.user._id,
        status: "pending",
        stockRestored: false,
      },
      {
        $set: {
          status: "rejected",
          rejectionReason,
          stockRestored: true,
        },
        $push: {
          statusHistory: {
            status: "rejected",
            updatedAt: new Date(),
            updatedBy: req.user._id,
          },
        },
      },
      { returnDocument: "after" }
    )
      .populate("buyerId", "name phone locality")
      .populate("farmerId", "name farmName phone locality");

    if (!updated) {
      return next(await resolveFarmerPendingError(id, req.user._id, "reject"));
    }

    const stockResult = await restoreOrderStock(updated);
    const payload = { order: formatOrderDetail(updated) };

    if (stockResult.failed.length > 0) {
      payload.warning =
        "Order was rejected, but stock for one or more items could not be restored automatically. Please verify your listing quantities.";
    }

    return res.status(200).json(payload);
  } catch (err) {
    return next(err);
  }
}

// Allowed delivery progression rules for PATCH /api/orders/:id/status (US-23).
// Maps each target status to the ONLY current status it may transition from.
const ALLOWED_PREVIOUS_STATUS = {
  out_for_delivery: "accepted",
  delivered: "out_for_delivery",
};

// PATCH /api/orders/:id/status — farmer progresses accepted -> out_for_delivery -> delivered (US-23).
// Uses an atomic conditional update so repeated or simultaneous requests cannot both succeed.
// Stock is never changed by delivery status updates.
export async function updateOrderStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError(400, "INVALID_ID", `Invalid order ID: ${id}`));
    }

    const nextStatus = req.body.status;
    const requiredCurrentStatus = ALLOWED_PREVIOUS_STATUS[nextStatus];

    const updated = await Order.findOneAndUpdate(
      {
        _id: id,
        farmerId: req.user._id,
        status: requiredCurrentStatus,
      },
      {
        $set: { status: nextStatus },
        $push: {
          statusHistory: {
            status: nextStatus,
            updatedAt: new Date(),
            updatedBy: req.user._id,
          },
        },
      },
      { returnDocument: "after" }
    )
      .populate("buyerId", "name phone locality")
      .populate("farmerId", "name farmName phone locality");

    if (!updated) {
      const existing = await Order.findById(id).select("farmerId status");

      if (!existing) {
        return next(new AppError(404, "NOT_FOUND", "Order not found"));
      }

      if (existing.farmerId.toString() !== req.user._id.toString()) {
        return next(
          new AppError(
            403,
            "FORBIDDEN",
            "You do not have permission to update this order's status"
          )
        );
      }

      return next(
        new AppError(
          409,
          "CONFLICT",
          `Cannot change order status from "${existing.status}" to "${nextStatus}". Expected current status "${requiredCurrentStatus}".`
        )
      );
    }

    return res.status(200).json({ order: formatOrderDetail(updated) });
  } catch (err) {
    return next(err);
  }
}

// PATCH /api/orders/:id/cancel — buyer cancels their own pending order (US-22).
// Atomically transitions pending -> cancelled and sets stockRestored: true BEFORE restoring stock
// so repeated clicks or races with accept/reject can never restore inventory twice.
export async function cancelOrder(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError(400, "INVALID_ID", `Invalid order ID: ${id}`));
    }

    const updated = await Order.findOneAndUpdate(
      {
        _id: id,
        buyerId: req.user._id,
        status: "pending",
        stockRestored: false,
      },
      {
        $set: {
          status: "cancelled",
          stockRestored: true,
        },
        $push: {
          statusHistory: {
            status: "cancelled",
            updatedAt: new Date(),
            updatedBy: req.user._id,
          },
        },
      },
      { returnDocument: "after" }
    )
      .populate("buyerId", "name phone locality")
      .populate("farmerId", "name farmName phone locality");

    if (!updated) {
      const existing = await Order.findById(id).select("buyerId status");

      if (!existing) {
        return next(new AppError(404, "NOT_FOUND", "Order not found"));
      }

      if (existing.buyerId.toString() !== req.user._id.toString()) {
        return next(
          new AppError(
            403,
            "FORBIDDEN",
            "You do not have permission to cancel this order"
          )
        );
      }

      return next(
        new AppError(
          409,
          "CONFLICT",
          `Cannot cancel this order because it is already "${existing.status}". Only pending orders can be cancelled.`
        )
      );
    }

    const stockResult = await restoreOrderStock(updated);
    const payload = { order: formatOrderDetail(updated) };

    if (stockResult.failed.length > 0) {
      payload.warning =
        "Order was cancelled, but stock for one or more items could not be restored automatically. Please verify listing quantities.";
    }

    return res.status(200).json(payload);
  } catch (err) {
    return next(err);
  }
}
