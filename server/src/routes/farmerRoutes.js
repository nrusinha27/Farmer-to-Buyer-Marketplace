import { Router } from "express";
import { getFarmerRatings } from "../controllers/farmerController.js";

const router = Router();

// Public paginated reviews for a farmer (US-25).
// Note: GET /api/farmers/:id (public farmer profile) belongs to US-15.
router.get("/:id/ratings", getFarmerRatings);

export default router;
