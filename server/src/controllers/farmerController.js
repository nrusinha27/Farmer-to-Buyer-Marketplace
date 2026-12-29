import { Rating } from "../models/Rating.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { isValidObjectId } from "../utils/validate.js";

// Extracts only the buyer's first name so full names are never exposed on public reviews.
function getBuyerFirstName(fullName) {
  if (typeof fullName !== "string") return "Buyer";
  const first = fullName.trim().split(/\s+/)[0];
  return first || "Buyer";
}

// GET /api/farmers/:id — public farmer profile (US-15).
// Returns ONLY the allowlisted public fields from docs/api-design.md.
// Never exposes email, phone, address, or passwordHash.
export async function getFarmerProfile(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError(400, "INVALID_ID", `Invalid farmer ID: ${id}`));
    }

    const farmer = await User.findOne({ _id: id, role: "farmer" }).select(
      "name farmName locality bio averageRating ratingCount"
    );

    if (!farmer) {
      return next(new AppError(404, "NOT_FOUND", "Farmer not found"));
    }

    return res.status(200).json({
      farmer: {
        _id: farmer._id,
        name: farmer.name,
        farmName: farmer.farmName || "",
        locality: farmer.locality,
        bio: farmer.bio || "",
        averageRating: farmer.averageRating ?? 0,
        ratingCount: farmer.ratingCount ?? 0,
      },
    });
  } catch (err) {
    return next(err);
  }
}

// GET /api/farmers/:id/ratings — public paginated reviews for a farmer (US-25).
// Exposes ONLY buyer first name, score, comment, and createdAt.
// Never exposes email, phone, address, buyerId, orderId, or passwordHash.
export async function getFarmerRatings(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError(400, "INVALID_ID", `Invalid farmer ID: ${id}`));
    }

    const farmer = await User.findOne({ _id: id, role: "farmer" }).select(
      "averageRating ratingCount"
    );

    if (!farmer) {
      return next(new AppError(404, "NOT_FOUND", "Farmer not found"));
    }

    const parsedPage = Number.parseInt(req.query.page, 10);
    const parsedLimit = Number.parseInt(req.query.limit, 10);

    const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    const rawLimit =
      Number.isInteger(parsedLimit) && parsedLimit >= 1 ? parsedLimit : 10;
    const limit = Math.min(rawLimit, 50);

    const filter = { farmerId: farmer._id };

    const [total, docs] = await Promise.all([
      Rating.countDocuments(filter),
      Rating.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select("score comment createdAt buyerId")
        .populate("buyerId", "name"),
    ]);

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    // Build explicit allowlist response items so no private field can leak.
    const data = docs.map((doc) => ({
      _id: doc._id,
      buyerName: getBuyerFirstName(doc.buyerId?.name),
      score: doc.score,
      comment: doc.comment,
      createdAt: doc.createdAt,
    }));

    return res.status(200).json({
      summary: {
        averageRating: farmer.averageRating ?? 0,
        ratingCount: farmer.ratingCount ?? 0,
      },
      data,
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
