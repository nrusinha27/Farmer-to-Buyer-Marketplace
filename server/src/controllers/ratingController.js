import { Order } from "../models/Order.js";
import { Rating } from "../models/Rating.js";
import { AppError } from "../utils/AppError.js";
import { recalculateFarmerRating } from "../utils/farmerRating.js";
import { isValidObjectId } from "../utils/validate.js";

// POST /api/ratings — buyer rates a delivered order once (US-24).
// Takes buyerId and farmerId strictly from the Order document in MongoDB (never from req.body).
//
// Standalone MongoDB partial-failure handling:
// 1. Insert Rating doc (unique index on orderId prevents duplicates even on simultaneous calls).
// 2. Mark order.isRated = true. If step 2 throws, delete the new Rating doc to roll back cleanly.
// 3. Recompute farmer.averageRating & ratingCount via aggregation. If step 3 throws, keep the
//    committed Rating & isRated = true (avoiding lost feedback), log for sync, and return 201 + warning.
export async function createRating(req, res, next) {
  let createdRating = null;

  try {
    const { orderId, score } = req.body;
    const comment =
      typeof req.body.comment === "string" ? req.body.comment.trim() : "";

    if (!isValidObjectId(orderId)) {
      return next(
        new AppError(400, "INVALID_ID", `Invalid order ID: ${orderId}`)
      );
    }

    const order = await Order.findById(orderId).select(
      "buyerId farmerId status isRated orderNumber"
    );

    if (!order) {
      return next(new AppError(404, "NOT_FOUND", "Order not found"));
    }

    if (order.buyerId.toString() !== req.user._id.toString()) {
      return next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to rate this order"
        )
      );
    }

    if (order.status !== "delivered") {
      return next(
        new AppError(
          409,
          "CONFLICT",
          `Only delivered orders can be rated. Current status is "${order.status}".`
        )
      );
    }

    if (order.isRated) {
      return next(
        new AppError(409, "CONFLICT", "This order has already been rated.")
      );
    }

    // 1. Persist Rating using DB-owned buyerId and farmerId.
    try {
      createdRating = await Rating.create({
        orderId: order._id,
        buyerId: order.buyerId,
        farmerId: order.farmerId,
        score,
        comment,
      });
    } catch (createErr) {
      if (createErr?.code === 11000) {
        return next(
          new AppError(409, "CONFLICT", "This order has already been rated.")
        );
      }
      throw createErr;
    }

    // 2. Mark order as rated; if this fails, roll back the Rating document.
    try {
      await Order.updateOne({ _id: order._id }, { $set: { isRated: true } });
    } catch (orderErr) {
      try {
        await Rating.deleteOne({ _id: createdRating._id });
      } catch (rollbackErr) {
        console.error(
          `[rating-rollback] Failed to delete orphan rating ${createdRating._id} for order ${order._id}:`,
          rollbackErr.message
        );
      }
      createdRating = null;
      throw orderErr;
    }

    // 3. Recompute farmer's averageRating (1 decimal) and ratingCount from all ratings.
    let farmerRating = null;
    let warning = null;

    try {
      farmerRating = await recalculateFarmerRating(order.farmerId);
    } catch (aggErr) {
      console.error(
        `[rating-sync] Failed to recalculate rating for farmer ${order.farmerId} after rating ${createdRating._id} on order ${order.orderNumber} (${order._id}):`,
        aggErr.message
      );
      warning =
        "Your rating was saved, but the farmer's overall rating could not be refreshed right now. It will update automatically with the next rating refresh.";
    }

    const payload = {
      rating: createdRating.toObject(),
      farmerRating,
    };
    if (warning) {
      payload.warning = warning;
    }

    return res.status(201).json(payload);
  } catch (err) {
    return next(err);
  }
}
