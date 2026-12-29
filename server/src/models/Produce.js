import mongoose from "mongoose";

// Shared enums matching docs/database-design.md (note: "g" is intentionally excluded).
export const PRODUCE_CATEGORIES = [
  "vegetables",
  "fruits",
  "grains",
  "dairy",
  "herbs",
  "other",
];

export const PRODUCE_UNITS = ["kg", "dozen", "piece", "bundle", "litre"];

// Produce listing schema matching docs/database-design.md.
const produceSchema = new mongoose.Schema(
  {
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "farmerId is required"],
    },
    name: {
      type: String,
      required: [true, "name is required"],
      trim: true,
      minlength: [2, "name must be at least 2 characters"],
      maxlength: [100, "name must be at most 100 characters"],
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: [1000, "description must be at most 1000 characters"],
    },
    category: {
      type: String,
      required: [true, "category is required"],
      enum: {
        values: PRODUCE_CATEGORIES,
        message: `category must be one of: ${PRODUCE_CATEGORIES.join(", ")}`,
      },
    },
    pricePerUnit: {
      type: Number,
      required: [true, "pricePerUnit is required"],
      min: [0.01, "pricePerUnit must be greater than 0"],
    },
    unit: {
      type: String,
      required: [true, "unit is required"],
      enum: {
        values: PRODUCE_UNITS,
        message: `unit must be one of: ${PRODUCE_UNITS.join(", ")}`,
      },
    },
    quantityAvailable: {
      type: Number,
      required: [true, "quantityAvailable is required"],
      min: [0, "quantityAvailable must be a whole number >= 0"],
      validate: {
        validator: Number.isInteger,
        message: "quantityAvailable must be a whole number",
      },
    },
    imageUrl: {
      type: String,
      default: "",
      trim: true,
      maxlength: [500, "imageUrl must be at most 500 characters"],
    },
    harvestDate: {
      type: Date,
      default: null,
    },
    locality: {
      type: String,
      required: [true, "locality is required"],
      trim: true,
      minlength: [2, "locality must be at least 2 characters"],
      maxlength: [100, "locality must be at most 100 characters"],
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes matching docs/database-design.md (keyword search uses escaped regex — no text index).
produceSchema.index({ isDeleted: 1, isAvailable: 1, category: 1, pricePerUnit: 1 });
produceSchema.index({ farmerId: 1, isDeleted: 1 });
produceSchema.index({ locality: 1, isDeleted: 1, isAvailable: 1 });

export const Produce = mongoose.model("Produce", produceSchema);
