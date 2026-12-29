import { Router } from "express";
import { createRating } from "../controllers/ratingController.js";
import { auth, requireRole } from "../middleware/auth.js";
import { rules, validateBody } from "../utils/validate.js";

const router = Router();

const validateCreateRating = validateBody({
  orderId: (v) =>
    rules.required(v, "orderId") ||
    (typeof v !== "string" ? "orderId must be a string" : null),
  score: (v) => {
    if (v === undefined || v === null || v === "") {
      return "score is required";
    }
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 5) {
      return "score must be a whole number from 1 to 5";
    }
    return null;
  },
  comment: (v) => {
    if (v === undefined || v === null) return null;
    if (typeof v !== "string") return "comment must be a string";
    if (v.trim() === "") return null;
    return rules.maxLength(v, 500, "comment");
  },
});

// Buyer-only endpoint to rate a delivered order (US-24).
router.post("/", auth, requireRole("buyer"), validateCreateRating, createRating);

export default router;
