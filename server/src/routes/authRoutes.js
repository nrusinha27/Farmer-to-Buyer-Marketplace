import { Router } from "express";
import { login, me, register } from "../controllers/authController.js";
import { auth } from "../middleware/auth.js";
import { rules, validateBody } from "../utils/validate.js";

const router = Router();

// Reusable validation schema for POST /api/auth/register (US-01).
const validateRegister = validateBody({
  name: (v) =>
    rules.required(v, "name") ||
    rules.minLength(v, 2, "name") ||
    rules.maxLength(v, 80, "name"),
  email: (v) => rules.required(v, "email") || rules.email(v),
  password: (v) =>
    rules.required(v, "password") || rules.minLength(v, 8, "password"),
  role: (v) =>
    rules.required(v, "role") || rules.oneOf(v, ["farmer", "buyer"], "role"),
  phone: (v) => rules.required(v, "phone") || rules.indianPhone(v),
  locality: (v) =>
    rules.required(v, "locality") ||
    rules.minLength(v, 2, "locality") ||
    rules.maxLength(v, 100, "locality"),
  farmName: (v) =>
    v !== undefined && v !== null && String(v).trim() !== ""
      ? rules.maxLength(v, 100, "farmName")
      : null,
  defaultAddress: (v) =>
    v !== undefined && v !== null && String(v).trim() !== ""
      ? rules.maxLength(v, 300, "defaultAddress")
      : null,
  defaultPinCode: (v) =>
    v !== undefined && v !== null && String(v).trim() !== ""
      ? rules.pinCode(v, "defaultPinCode")
      : null,
});

// Reusable validation schema for POST /api/auth/login (US-02).
const validateLogin = validateBody({
  email: (v) => rules.required(v, "email") || rules.email(v),
  password: (v) => rules.required(v, "password"),
});

router.post("/register", validateRegister, register);
router.post("/login", validateLogin, login);
router.get("/me", auth, me);

export default router;
