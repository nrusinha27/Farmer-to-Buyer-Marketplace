import mongoose from "mongoose";

// Rating schema matching docs/database-design.md (immutable after creation in MVP).
const ratingSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: [true, "orderId is required"],
      unique: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "buyerId is required"],
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "farmerId is required"],
    },
    score: {
      type: Number,
      required: [true, "score is required"],
      min: [1, "score must be between 1 and 5"],
      max: [5, "score must be between 1 and 5"],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: "score must be a whole number from 1 to 5",
      },
    },
    comment: {
      type: String,
      default: "",
      trim: true,
      maxlength: [500, "comment must be at most 500 characters"],
    },
  },
  {
    // Ratings are immutable once submitted; only createdAt is needed.
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Supports fast farmer review queries newest first (US-25).
// Note: unique index on orderId is already created by `unique: true` above.
ratingSchema.index({ farmerId: 1, createdAt: -1 });

export const Rating = mongoose.model("Rating", ratingSchema);
