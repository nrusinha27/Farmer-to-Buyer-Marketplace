import mongoose from "mongoose";
import { PRODUCE_CATEGORIES, Produce } from "../models/Produce.js";
import { AppError } from "../utils/AppError.js";
import { escapeRegex, isValidObjectId } from "../utils/validate.js";

const ALLOWED_SORTS = ["newest", "price_asc", "price_desc", "rating_desc"];

const SIMPLE_SORT_SPECS = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { pricePerUnit: 1, createdAt: -1, _id: -1 },
  price_desc: { pricePerUnit: -1, createdAt: -1, _id: -1 },
};

// Helper to attach only safe public farmer fields to catalog listings.
function formatPublicListing(doc) {
  const obj = doc.toObject();
  const farmerDoc = obj.farmerId;

  const farmer = farmerDoc
    ? {
        _id: farmerDoc._id,
        name: farmerDoc.name,
        farmName: farmerDoc.farmName || "",
        locality: farmerDoc.locality,
        averageRating: farmerDoc.averageRating ?? 0,
        ratingCount: farmerDoc.ratingCount ?? 0,
      }
    : null;

  return {
    ...obj,
    farmerId: farmerDoc ? farmerDoc._id : obj.farmerId,
    farmer,
  };
}

// GET /api/produce — public paginated catalog with search, filters, farmerId, and sorting (US-10, US-12, US-13, US-14, US-15).
export async function listPublicProduce(req, res, next) {
  try {
    const parsedPage = Number.parseInt(req.query.page, 10);
    const parsedLimit = Number.parseInt(req.query.limit, 10);

    const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    // Default 12, clamped strictly to 1..50 per docs/api-design.md.
    const rawLimit =
      Number.isInteger(parsedLimit) && parsedLimit >= 1 ? parsedLimit : 12;
    const limit = Math.min(rawLimit, 50);

    const filter = {
      isDeleted: false,
      isAvailable: true,
      quantityAvailable: { $gt: 0 },
    };

    // US-12: Case-insensitive, escaped regex search on name, description, and category (no text index).
    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (rawQuery) {
      const searchRegex = new RegExp(escapeRegex(rawQuery), "i");
      filter.$or = [
        { name: searchRegex },
        { description: searchRegex },
        { category: searchRegex },
      ];
    }

    // US-13: Validate category, minPrice, maxPrice, and locality filters.
    // US-15: Also supports optional farmerId filter for the farmer public profile.
    const details = [];

    const rawFarmerId =
      typeof req.query.farmerId === "string" ? req.query.farmerId.trim() : "";
    if (rawFarmerId) {
      if (!isValidObjectId(rawFarmerId)) {
        details.push({
          field: "farmerId",
          message: "farmerId must be a valid ID",
        });
      } else {
        filter.farmerId = rawFarmerId;
      }
    }

    const rawCategory =
      typeof req.query.category === "string" ? req.query.category.trim() : "";
    if (rawCategory) {
      if (!PRODUCE_CATEGORIES.includes(rawCategory)) {
        details.push({
          field: "category",
          message: `category must be one of: ${PRODUCE_CATEGORIES.join(", ")}`,
        });
      } else {
        filter.category = rawCategory;
      }
    }

    const rawMinPrice =
      typeof req.query.minPrice === "string" ? req.query.minPrice.trim() : "";
    const rawMaxPrice =
      typeof req.query.maxPrice === "string" ? req.query.maxPrice.trim() : "";

    let minPrice;
    let maxPrice;

    if (rawMinPrice !== "") {
      const num = Number(rawMinPrice);
      if (!Number.isFinite(num) || num < 0) {
        details.push({
          field: "minPrice",
          message: "minPrice must be a number >= 0",
        });
      } else {
        minPrice = num;
      }
    }

    if (rawMaxPrice !== "") {
      const num = Number(rawMaxPrice);
      if (!Number.isFinite(num) || num < 0) {
        details.push({
          field: "maxPrice",
          message: "maxPrice must be a number >= 0",
        });
      } else {
        maxPrice = num;
      }
    }

    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      details.push({
        field: "minPrice",
        message: "minPrice cannot be greater than maxPrice",
      });
    }

    // US-14: Validate sort parameter (default newest).
    const rawSort =
      typeof req.query.sort === "string" ? req.query.sort.trim() : "";
    const sort = rawSort || "newest";
    if (!ALLOWED_SORTS.includes(sort)) {
      details.push({
        field: "sort",
        message: `sort must be one of: ${ALLOWED_SORTS.join(", ")}`,
      });
    }

    if (details.length > 0) {
      return next(
        new AppError(400, "VALIDATION_ERROR", "Invalid filter parameters", details)
      );
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.pricePerUnit = {};
      if (minPrice !== undefined) filter.pricePerUnit.$gte = minPrice;
      if (maxPrice !== undefined) filter.pricePerUnit.$lte = maxPrice;
    }

    // US-13: Locality uses a case-insensitive, escaped partial regex match.
    const rawLocality =
      typeof req.query.locality === "string" ? req.query.locality.trim() : "";
    if (rawLocality) {
      filter.locality = new RegExp(escapeRegex(rawLocality), "i");
    }

    let total = 0;
    let items = [];

    if (sort === "rating_desc") {
      // Aggregation sorts by farmer averageRating -> ratingCount -> createdAt -> _id
      // strictly in MongoDB BEFORE pagination.
      const matchFilter = { ...filter };
      if (filter.farmerId) {
        matchFilter.farmerId = new mongoose.Types.ObjectId(filter.farmerId);
      }

      const [result] = await Produce.aggregate([
        { $match: matchFilter },
        {
          $lookup: {
            from: "users",
            localField: "farmerId",
            foreignField: "_id",
            as: "farmerDoc",
          },
        },
        { $unwind: { path: "$farmerDoc", preserveNullAndEmptyArrays: true } },
        {
          $addFields: {
            farmerAverageRating: { $ifNull: ["$farmerDoc.averageRating", 0] },
            farmerRatingCount: { $ifNull: ["$farmerDoc.ratingCount", 0] },
          },
        },
        {
          $sort: {
            farmerAverageRating: -1,
            farmerRatingCount: -1,
            createdAt: -1,
            _id: -1,
          },
        },
        {
          $facet: {
            metadata: [{ $count: "total" }],
            data: [
              { $skip: (page - 1) * limit },
              { $limit: limit },
              {
                // Explicit allowlist projection so private farmer fields are never exposed.
                $project: {
                  _id: 1,
                  farmerId: 1,
                  name: 1,
                  description: 1,
                  category: 1,
                  pricePerUnit: 1,
                  unit: 1,
                  quantityAvailable: 1,
                  harvestDate: 1,
                  locality: 1,
                  imageUrl: 1,
                  isAvailable: 1,
                  isDeleted: 1,
                  createdAt: 1,
                  updatedAt: 1,
                  farmer: {
                    $cond: {
                      if: { $ifNull: ["$farmerDoc._id", false] },
                      then: {
                        _id: "$farmerDoc._id",
                        name: "$farmerDoc.name",
                        farmName: { $ifNull: ["$farmerDoc.farmName", ""] },
                        locality: "$farmerDoc.locality",
                        averageRating: {
                          $ifNull: ["$farmerDoc.averageRating", 0],
                        },
                        ratingCount: { $ifNull: ["$farmerDoc.ratingCount", 0] },
                      },
                      else: null,
                    },
                  },
                },
              },
            ],
          },
        },
      ]);

      total = result?.metadata?.[0]?.total || 0;
      items = result?.data || [];
    } else {
      const [count, docs] = await Promise.all([
        Produce.countDocuments(filter),
        Produce.find(filter)
          .sort(SIMPLE_SORT_SPECS[sort])
          .skip((page - 1) * limit)
          .limit(limit)
          .populate(
            "farmerId",
            "name farmName locality averageRating ratingCount"
          ),
      ]);

      total = count;
      items = docs.map(formatPublicListing);
    }

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return res.status(200).json({
      data: items,
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    });
  } catch (err) {
    return next(err);
  }
}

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

// GET /api/produce/:id — public produce detail with farmer summary (US-11).
// Soft-deleted listings return 404. Paused listings return 404 to everyone except their owner.
// Available but out-of-stock listings return 200 so the UI can show ordering disabled.
export async function getProduceById(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError(400, "INVALID_ID", `Invalid produce ID: ${id}`));
    }

    const doc = await Produce.findOne({ _id: id, isDeleted: false }).populate(
      "farmerId",
      "name farmName locality averageRating ratingCount"
    );

    if (!doc) {
      return next(new AppError(404, "NOT_FOUND", "Produce listing not found"));
    }

    const ownerId =
      doc.farmerId && doc.farmerId._id
        ? doc.farmerId._id.toString()
        : String(doc.farmerId);
    const isOwner = Boolean(req.user && req.user._id.toString() === ownerId);

    // Hide paused listings from everyone except the owning farmer.
    if (!doc.isAvailable && !isOwner) {
      return next(new AppError(404, "NOT_FOUND", "Produce listing not found"));
    }

    return res.status(200).json({ listing: formatPublicListing(doc) });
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
