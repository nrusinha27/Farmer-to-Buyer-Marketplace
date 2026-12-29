import { Router } from "express";
import {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from "../controllers/cartController.js";
import { auth, requireRole } from "../middleware/auth.js";
import { rules, validateBody } from "../utils/validate.js";

const router = Router();

const validateAddItem = validateBody({
  produceId: (v) => rules.required(v, "produceId"),
  quantity: (v) =>
    rules.required(v, "quantity") || rules.wholeNumber(v, 1, "quantity"),
});

const validateUpdateItem = validateBody({
  quantity: (v) =>
    rules.required(v, "quantity") || rules.wholeNumber(v, 1, "quantity"),
});

// All cart routes are strictly for authenticated buyers (US-16, US-17).
router.use(auth, requireRole("buyer"));

router.get("/", getCart);
router.post("/items", validateAddItem, addCartItem);
router.patch("/items/:produceId", validateUpdateItem, updateCartItem);
router.delete("/items/:produceId", removeCartItem);
router.delete("/", clearCart);

export default router;
