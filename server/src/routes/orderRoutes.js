import { Router } from "express";
import {
  acceptOrder,
  cancelOrder,
  checkout,
  getFarmerOrders,
  getMyOrders,
  getOrderById,
  rejectOrder,
  updateOrderStatus,
} from "../controllers/orderController.js";
import { auth, requireRole } from "../middleware/auth.js";
import { rules, validateBody } from "../utils/validate.js";

const router = Router();

const validateCheckout = validateBody({
  deliveryAddress: (v) =>
    rules.required(v, "deliveryAddress") ||
    rules.minLength(v, 5, "deliveryAddress") ||
    rules.maxLength(v, 300, "deliveryAddress"),
  deliveryPinCode: (v) =>
    rules.required(v, "deliveryPinCode") ||
    rules.pinCode(v, "deliveryPinCode"),
  notes: (v) =>
    v !== undefined && v !== null && String(v).trim() !== ""
      ? rules.maxLength(v, 300, "notes")
      : null,
});

const validateRejectOrder = validateBody({
  rejectionReason: (v) => {
    if (v === undefined || v === null) return null;
    if (typeof v !== "string") {
      return "rejectionReason must be a string";
    }
    if (v.trim() === "") return null;
    return rules.maxLength(v, 300, "rejectionReason");
  },
});

const ALLOWED_DELIVERY_STATUSES = ["out_for_delivery", "delivered"];

const validateOrderStatus = validateBody({
  status: (v) =>
    rules.required(v, "status") ||
    rules.oneOf(v, ALLOWED_DELIVERY_STATUSES, "status"),
});

// Buyer-only checkout endpoint (US-18a).
router.post("/checkout", auth, requireRole("buyer"), validateCheckout, checkout);

// Buyer-only order history (must be registered BEFORE /:id).
router.get("/my", auth, requireRole("buyer"), getMyOrders);

// Farmer-only incoming orders dashboard (must be registered BEFORE /:id).
router.get("/farmer", auth, requireRole("farmer"), getFarmerOrders);

// Buyer-only cancel action for pending orders (US-22).
router.patch("/:id/cancel", auth, requireRole("buyer"), cancelOrder);

// Farmer-only accept / reject actions for pending orders (US-20).
router.patch("/:id/accept", auth, requireRole("farmer"), acceptOrder);
router.patch(
  "/:id/reject",
  auth,
  requireRole("farmer"),
  validateRejectOrder,
  rejectOrder
);

// Farmer-only delivery status transitions: accepted -> out_for_delivery -> delivered (US-23).
router.patch(
  "/:id/status",
  auth,
  requireRole("farmer"),
  validateOrderStatus,
  updateOrderStatus
);

// Full order detail for the order's buyer OR farmer only (US-21, US-19).
router.get("/:id", auth, getOrderById);

export default router;
