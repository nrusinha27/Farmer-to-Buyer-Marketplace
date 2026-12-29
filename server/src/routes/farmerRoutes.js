import { Router } from "express";
import {
  getFarmerProfile,
  getFarmerRatings,
} from "../controllers/farmerController.js";

const router = Router();

// Public paginated reviews for a farmer (US-25).
router.get("/:id/ratings", getFarmerRatings);

// Public farmer profile (US-15).
router.get("/:id", getFarmerProfile);

export default router;
