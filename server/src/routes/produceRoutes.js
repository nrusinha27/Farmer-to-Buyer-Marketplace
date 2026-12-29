import { Router } from "express";
import {
  createProduce,
  deleteProduce,
  getMyProduce,
  getProduceById,
  listPublicProduce,
  updateProduce,
} from "../controllers/produceController.js";
import { auth, optionalAuth, requireRole } from "../middleware/auth.js";
import { PRODUCE_CATEGORIES, PRODUCE_UNITS } from "../models/Produce.js";
import { rules, validateBody } from "../utils/validate.js";

const router = Router();

// Helper to check whether an optional field has a non-empty value.
function isPresent(value) {
  return value !== undefined && value !== null && String(value).trim() !== "";
}

function hasField(body, field) {
  return Object.prototype.hasOwnProperty.call(body, field);
}

const validateHarvestDate = (v) => {
  if (!isPresent(v)) return null;
  const parsed = new Date(v);
  if (Number.isNaN(parsed.getTime())) {
    return "harvestDate must be a valid date";
  }
  return null;
};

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
  harvestDate: validateHarvestDate,
});

const validateUpdateProduce = validateBody({
  name: (v, body) =>
    hasField(body, "name")
      ? rules.required(v, "name") ||
        rules.minLength(v, 2, "name") ||
        rules.maxLength(v, 100, "name")
      : null,
  category: (v, body) =>
    hasField(body, "category")
      ? rules.required(v, "category") ||
        rules.oneOf(v, PRODUCE_CATEGORIES, "category")
      : null,
  pricePerUnit: (v, body) =>
    hasField(body, "pricePerUnit")
      ? rules.required(v, "pricePerUnit") ||
        rules.positiveNumber(v, "pricePerUnit")
      : null,
  unit: (v, body) =>
    hasField(body, "unit")
      ? rules.required(v, "unit") || rules.oneOf(v, PRODUCE_UNITS, "unit")
      : null,
  quantityAvailable: (v, body) =>
    hasField(body, "quantityAvailable")
      ? rules.required(v, "quantityAvailable") ||
        rules.wholeNumber(v, 0, "quantityAvailable")
      : null,
  description: (v, body) =>
    hasField(body, "description") && isPresent(v)
      ? rules.maxLength(v, 1000, "description")
      : null,
  imageUrl: (v, body) =>
    hasField(body, "imageUrl") && isPresent(v)
      ? rules.maxLength(v, 500, "imageUrl")
      : null,
  locality: (v, body) =>
    hasField(body, "locality")
      ? rules.required(v, "locality") ||
        rules.minLength(v, 2, "locality") ||
        rules.maxLength(v, 100, "locality")
      : null,
  harvestDate: (v, body) =>
    hasField(body, "harvestDate") ? validateHarvestDate(v) : null,
  isAvailable: (v, body) =>
    hasField(body, "isAvailable") && typeof v !== "boolean"
      ? "isAvailable must be true or false"
      : null,
});

// Public paginated catalog endpoint (US-10).
router.get("/", listPublicProduce);

// Farmer-only endpoint to list own non-deleted produce (must stay before /:id routes).
router.get("/mine", auth, requireRole("farmer"), getMyProduce);

// Public produce detail endpoint with optional token check for paused owner preview (US-11).
router.get("/:id", optionalAuth, getProduceById);

// Farmer-only endpoint to create a produce listing (US-05).
router.post("/", auth, requireRole("farmer"), validateCreateProduce, createProduce);

// Farmer-only endpoint to update own produce listing (US-07).
router.patch("/:id", auth, requireRole("farmer"), validateUpdateProduce, updateProduce);

// Farmer-only endpoint to soft-delete own produce listing (US-08).
router.delete("/:id", auth, requireRole("farmer"), deleteProduce);

export default router;
