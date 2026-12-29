import { Router } from "express";
import { createProduce, getMyProduce } from "../controllers/produceController.js";
import { auth, requireRole } from "../middleware/auth.js";
import { PRODUCE_CATEGORIES, PRODUCE_UNITS } from "../models/Produce.js";
import { rules, validateBody } from "../utils/validate.js";

const router = Router();

// Helper to check whether an optional field has a non-empty value.
function isPresent(value) {
  return value !== undefined && value !== null && String(value).trim() !== "";
}

const validateCreateProduce = validateBody({
  name: (v) =>
    rules.required(v, "name") ||
    rules.minLength(v, 2, "name") ||
    rules.maxLength(v, 100, "name"),
  category: (v) =>
    rules.required(v, "category") ||
    rules.oneOf(v, PRODUCE_CATEGORIES, "category"),
  pricePerUnit: (v) =>
    rules.required(v, "pricePerUnit") ||
    rules.positiveNumber(v, "pricePerUnit"),
  unit: (v) =>
    rules.required(v, "unit") || rules.oneOf(v, PRODUCE_UNITS, "unit"),
  quantityAvailable: (v) =>
    rules.required(v, "quantityAvailable") ||
    rules.wholeNumber(v, 0, "quantityAvailable"),
  description: (v) =>
    isPresent(v) ? rules.maxLength(v, 1000, "description") : null,
  imageUrl: (v) =>
    isPresent(v) ? rules.maxLength(v, 500, "imageUrl") : null,
  locality: (v) =>
    isPresent(v)
      ? rules.minLength(v, 2, "locality") || rules.maxLength(v, 100, "locality")
      : null,
  harvestDate: (v) => {
    if (!isPresent(v)) return null;
    const parsed = new Date(v);
    if (Number.isNaN(parsed.getTime())) {
      return "harvestDate must be a valid date";
    }
    return null;
  },
});

// Farmer-only endpoint to list own non-deleted produce (must stay before any /:id route).
router.get("/mine", auth, requireRole("farmer"), getMyProduce);

// Farmer-only endpoint to create a produce listing (US-05).
router.post("/", auth, requireRole("farmer"), validateCreateProduce, createProduce);

export default router;
