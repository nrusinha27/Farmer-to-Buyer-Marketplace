import { Router } from "express";
import { addCartItem, getCart } from "../controllers/cartController.js";
import { auth, requireRole } from "../middleware/auth.js";
import { rules, validateBody } from "../utils/validate.js";

const router = Router();

const validateAddItem = validateBody({
  produceId: (v) => rules.required(v, "produceId"),
  quantity: (v) =>
    rules.required(v, "quantity") || rules.wholeNumber(v, 1, "quantity"),
});

// All cart routes are strictly for authenticated buyers (US-16).
router.use(auth, requireRole("buyer"));

router.get("/", getCart);
router.post("/items", validateAddItem, addCartItem);

export default router;
