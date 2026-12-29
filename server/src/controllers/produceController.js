import { Produce } from "../models/Produce.js";
import { AppError } from "../utils/AppError.js";
import { isValidObjectId } from "../utils/validate.js";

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

// PATCH /api/produce/:id — edits a listing owned by the logged-in farmer (US-07).
// farmerId and isDeleted can NEVER be modified through this endpoint.
export async function updateProduce(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError(400, "INVALID_ID", `Invalid produce ID: ${id}`));
    }

    const existing = await Produce.findOne({ _id: id, isDeleted: false });
    if (!existing) {
      return next(new AppError(404, "NOT_FOUND", "Produce listing not found"));
    }

    // Verify ownership — another farmer cannot edit this listing.
    if (existing.farmerId.toString() !== req.user._id.toString()) {
      return next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to edit this listing"
        )
      );
    }

    const updates = {};
    const has = (field) => Object.prototype.hasOwnProperty.call(req.body, field);

    if (has("name")) updates.name = String(req.body.name).trim();
    if (has("category")) updates.category = req.body.category;
    if (has("pricePerUnit")) updates.pricePerUnit = Number(req.body.pricePerUnit);
    if (has("unit")) updates.unit = req.body.unit;
    if (has("quantityAvailable")) {
      updates.quantityAvailable = Number(req.body.quantityAvailable);
    }
    if (has("locality")) updates.locality = String(req.body.locality).trim();
    if (has("description")) {
      updates.description =
        req.body.description === null || req.body.description === undefined
          ? ""
          : String(req.body.description).trim();
    }
    if (has("imageUrl")) {
      updates.imageUrl =
        req.body.imageUrl === null || req.body.imageUrl === undefined
          ? ""
          : String(req.body.imageUrl).trim();
    }
    if (has("harvestDate")) {
      updates.harvestDate =
        req.body.harvestDate === null ||
        req.body.harvestDate === undefined ||
        String(req.body.harvestDate).trim() === ""
          ? null
          : new Date(req.body.harvestDate);
    }
    if (has("isAvailable")) {
      updates.isAvailable = req.body.isAvailable;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(200).json({ listing: existing });
    }

    const listing = await Produce.findByIdAndUpdate(
      existing._id,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );

    return res.status(200).json({ listing });
  } catch (err) {
    return next(err);
  }
}

// DELETE /api/produce/:id — soft-deletes a listing owned by the logged-in farmer (US-08).
// Never removes the document from MongoDB so historical orders stay traceable.
export async function deleteProduce(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError(400, "INVALID_ID", `Invalid produce ID: ${id}`));
    }

    const existing = await Produce.findOne({ _id: id, isDeleted: false });
    if (!existing) {
      return next(new AppError(404, "NOT_FOUND", "Produce listing not found"));
    }

    if (existing.farmerId.toString() !== req.user._id.toString()) {
      return next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to delete this listing"
        )
      );
    }

    await Produce.updateOne(
      { _id: existing._id },
      { $set: { isDeleted: true, isAvailable: false } }
    );

    return res.status(200).json({ message: "Listing deleted" });
  } catch (err) {
    return next(err);
  }
}
