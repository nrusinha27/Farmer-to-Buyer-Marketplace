import { Produce } from "../models/Produce.js";

// POST /api/produce — creates a new produce listing for the logged-in farmer (US-05).
export async function createProduce(req, res, next) {
  try {
    // Always derive farmerId from the authenticated user, never from req.body.
    const farmerId = req.user._id;

    // Default locality to the farmer's profile locality when omitted or blank.
    const rawLocality =
      req.body.locality !== undefined && req.body.locality !== null
        ? String(req.body.locality).trim()
        : "";
    const locality = rawLocality || req.user.locality;

    const harvestDate =
      req.body.harvestDate !== undefined &&
      req.body.harvestDate !== null &&
      String(req.body.harvestDate).trim() !== ""
        ? new Date(req.body.harvestDate)
        : null;

    const listing = await Produce.create({
      farmerId,
      name: String(req.body.name).trim(),
      description: String(req.body.description || "").trim(),
      category: req.body.category,
      pricePerUnit: Number(req.body.pricePerUnit),
      unit: req.body.unit,
      quantityAvailable: Number(req.body.quantityAvailable),
      imageUrl: String(req.body.imageUrl || "").trim(),
      harvestDate,
      locality,
      isAvailable:
        typeof req.body.isAvailable === "boolean" ? req.body.isAvailable : true,
      isDeleted: false, // Always start non-deleted regardless of request body.
    });

    return res.status(201).json({ listing });
  } catch (err) {
    return next(err);
  }
}

// GET /api/produce/mine — returns all non-deleted listings belonging to the logged-in farmer (US-06).
// Includes paused (isAvailable: false) and out-of-stock (quantityAvailable: 0) items.
export async function getMyProduce(req, res, next) {
  try {
    const listings = await Produce.find({
      farmerId: req.user._id,
      isDeleted: false,
    }).sort({ createdAt: -1 });

    return res.status(200).json({ data: listings });
  } catch (err) {
    return next(err);
  }
}
