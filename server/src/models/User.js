import mongoose from "mongoose";
import {
  EMAIL_REGEX,
  INDIAN_PHONE_REGEX,
  PIN_CODE_REGEX,
} from "../utils/validate.js";

// User schema matching docs/database-design.md (supports farmer and buyer roles).
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "name is required"],
      trim: true,
      minlength: [2, "name must be at least 2 characters"],
      maxlength: [80, "name must be at most 80 characters"],
    },
    email: {
      type: String,
      required: [true, "email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, "email must be a valid email address"],
    },
    // Excluded from query results by default so hashes are never accidentally leaked.
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      required: [true, "role is required"],
      enum: {
        values: ["farmer", "buyer"],
        message: "role must be one of: farmer, buyer",
      },
      immutable: true,
    },
    phone: {
      type: String,
      required: [true, "phone is required"],
      trim: true,
      match: [
        INDIAN_PHONE_REGEX,
        "phone must be a 10-digit Indian mobile number starting with 6-9",
      ],
    },
    locality: {
      type: String,
      required: [true, "locality is required"],
      trim: true,
      minlength: [2, "locality must be at least 2 characters"],
      maxlength: [100, "locality must be at most 100 characters"],
    },
    // Farmer-specific fields
    farmName: {
      type: String,
      default: "",
      trim: true,
      maxlength: [100, "farmName must be at most 100 characters"],
    },
    bio: {
      type: String,
      default: "",
      trim: true,
      maxlength: [500, "bio must be at most 500 characters"],
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Buyer-specific fields
    defaultAddress: {
      type: String,
      default: "",
      trim: true,
      maxlength: [300, "defaultAddress must be at most 300 characters"],
    },
    defaultPinCode: {
      type: String,
      default: "",
      trim: true,
      validate: {
        validator: (value) => value === "" || PIN_CODE_REGEX.test(value),
        message: "defaultPinCode must be a 6-digit PIN code",
      },
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to speed up local farmer queries (matches database-design.md).
userSchema.index({ role: 1, locality: 1 });

// Returns a safe user object with passwordHash and internal version key removed.
userSchema.methods.toSafeJSON = function toSafeJSON() {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.__v;
  return obj;
};

export const User = mongoose.model("User", userSchema);
