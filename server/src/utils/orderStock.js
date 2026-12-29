import { Produce } from "../models/Produce.js";

// Restores ordered quantities back to Produce inventory after a reject (US-20) or buyer cancel (US-22).
// Deliberately does NOT filter by isAvailable or isDeleted, and only increments quantityAvailable
// so paused and soft-deleted listings keep their existing flags unchanged.
//
// NOTE (standalone MongoDB limitation):
// Callers must atomically flip order.stockRestored from false -> true BEFORE calling this helper.
// If the process crashes or a DB write fails midway, stockRestored stays true to prevent
// double-restoration on retry; any failed item is logged and returned for manual reconciliation.
export async function restoreOrderStock(order) {
  const restored = [];
  const failed = [];

  for (const item of order.items || []) {
    try {
      const result = await Produce.updateOne(
        { _id: item.produceId },
        { $inc: { quantityAvailable: item.quantity } }
      );

      if (result.matchedCount === 0) {
        const reason = "Produce document not found";
        console.error(
          `[stock-restore] Order ${order.orderNumber} (${order._id}) failed for produce ${item.produceId} (+${item.quantity}): ${reason}`
        );
        failed.push({
          produceId: String(item.produceId),
          produceName: item.produceName,
          quantity: item.quantity,
          reason,
        });
      } else {
        restored.push({
          produceId: String(item.produceId),
          quantity: item.quantity,
        });
      }
    } catch (err) {
      const reason = err?.message || "Unknown database error";
      console.error(
        `[stock-restore] Order ${order.orderNumber} (${order._id}) error for produce ${item.produceId} (+${item.quantity}): ${reason}`
      );
      failed.push({
        produceId: String(item.produceId),
        produceName: item.produceName,
        quantity: item.quantity,
        reason,
      });
    }
  }

  return { restored, failed };
}
