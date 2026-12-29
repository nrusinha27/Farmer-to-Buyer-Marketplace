import mongoose from "mongoose";
import { Rating } from "../models/Rating.js";
import { User } from "../models/User.js";

// Recomputes a farmer's averageRating (rounded to 1 decimal) and ratingCount
// from ALL persisted Rating documents for that farmer.
// Because it always aggregates from the database rather than incrementing old values,
// simultaneous rating submissions cannot corrupt the farmer's summary rating.
export async function recalculateFarmerRating(farmerId) {
  const farmerObjectId =
    farmerId instanceof mongoose.Types.ObjectId
      ? farmerId
      : new mongoose.Types.ObjectId(farmerId);

  const stats = await Rating.aggregate([
    { $match: { farmerId: farmerObjectId } },
    {
      $group: {
        _id: "$farmerId",
        avgScore: { $avg: "$score" },
        count: { $sum: 1 },
      },
    },
  ]);

  const ratingCount = stats.length > 0 ? stats[0].count : 0;
  const averageRating =
    ratingCount > 0 ? Number(stats[0].avgScore.toFixed(1)) : 0;

  await User.findByIdAndUpdate(
    farmerObjectId,
    { $set: { averageRating, ratingCount } },
    { returnDocument: "after" }
  );

  return { averageRating, ratingCount };
}
