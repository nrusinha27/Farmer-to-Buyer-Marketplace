import { Router } from "express";
import { getMe, updateMe } from "../controllers/userController.js";
import { auth } from "../middleware/auth.js";
import { rules, validateBody } from "../utils/validate.js";

const router = Router();

// Helper so PATCH only validates optional fields when they are actually included in req.body.
function hasField(body, field) {
  return Object.prototype.hasOwnProperty.call(body, field);
}

const validateUpdateProfile = validateBody({
  name: (v, body) =>
    hasField(body, "name")
      ? rules.required(v, "name") ||
        rules.minLength(v, 2, "name") ||
        rules.maxLength(v, 80, "name")
      : null,
  phone: (v, body) =>
    hasField(body, "phone")
      ? rules.required(v, "phone") || rules.indianPhone(v)
      : null,
  locality: (v, body) =>
    hasField(body, "locality")
      ? rules.required(v, "locality") ||
        rules.minLength(v, 2, "locality") ||
        rules.maxLength(v, 100, "locality")
      : null,
  farmName: (v, body) =>
    hasField(body, "farmName") && v !== null && v !== undefined && String(v).trim() !== ""
      ? rules.maxLength(v, 100, "farmName")
      : null,
  bio: (v, body) =>
    hasField(body, "bio") && v !== null && v !== undefined && String(v).trim() !== ""
      ? rules.maxLength(v, 500, "bio")
      : null,
  defaultAddress: (v, body) =>
    hasField(body, "defaultAddress") && v !== null && v !== undefined && String(v).trim() !== ""
      ? rules.maxLength(v, 300, "defaultAddress")
      : null,
  defaultPinCode: (v, body) =>
    hasField(body, "defaultPinCode") && v !== null && v !== undefined && String(v).trim() !== ""
      ? rules.pinCode(v, "defaultPinCode")
      : null,
});

// Both endpoints require authentication (US-04).
router.get("/me", auth, getMe);
router.patch("/me", auth, validateUpdateProfile, updateMe);

export default router;
