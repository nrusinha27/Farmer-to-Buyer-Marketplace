import mongoose from "mongoose";

// Single cart line item matching docs/database-design.md.
const cartItemSchema = new mongoose.Schema(
  {
    produceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Produce",
      required: [true, "produceId is required"],
    },
    quantity: {
      type: Number,
      required: [true, "quantity is required"],
      min: [1, "quantity must be a whole number >= 1"],
      validate: {
        validator: Number.isInteger,
        message: "quantity must be a whole number",
      },
    },
    // Snapshot of produce.pricePerUnit (₹ INR) when added/confirmed.
    // Preserved across repeat POST adds so price changes stay flagged until PATCH confirms.
    priceAtAdd: {
      type: Number,
      required: [true, "priceAtAdd is required"],
      min: [0.01, "priceAtAdd must be greater than 0"],
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

// One persistent cart per buyer (US-16).
const cartSchema = new mongoose.Schema(
  {
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "buyerId is required"],
      unique: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
    // Lightweight lock used by US-18a checkout on standalone MongoDB
    // so two simultaneous requests from the same cart cannot create duplicate orders.
    checkingOut: {
      type: Boolean,
      default: false,
    },
    checkoutLockAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
  }
);

export const Cart = mongoose.model("Cart", cartSchema);
