import { Router } from "express";
import {
  acceptOrder,
  checkout,
  getFarmerOrders,
  getMyOrders,
  getOrderById,
  rejectOrder,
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

// Buyer-only checkout endpoint (US-18a).
router.post("/checkout", auth, requireRole("buyer"), validateCheckout, checkout);

// Buyer-only order history (must be registered BEFORE /:id).
router.get("/my", auth, requireRole("buyer"), getMyOrders);

// Farmer-only incoming orders dashboard (must be registered BEFORE /:id).
router.get("/farmer", auth, requireRole("farmer"), getFarmerOrders);

// Farmer-only accept / reject actions for pending orders (US-20).
router.patch("/:id/accept", auth, requireRole("farmer"), acceptOrder);
router.patch(
  "/:id/reject",
  auth,
  requireRole("farmer"),
  validateRejectOrder,
  rejectOrder
);

// Full order detail for the order's buyer OR farmer only (US-21, US-19).
router.get("/:id", auth, getOrderById);

export default router;
