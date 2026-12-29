import mongoose from "mongoose";
import { PRODUCE_UNITS } from "./Produce.js";
import { PIN_CODE_REGEX } from "../utils/validate.js";
import { ORDER_NUMBER_REGEX } from "../utils/orderNumber.js";

// Allowed order statuses matching docs/database-design.md.
export const ORDER_STATUSES = [
  "pending",
  "accepted",
  "out_for_delivery",
  "delivered",
  "rejected",
  "cancelled",
];

// Embedded item snapshot — preserves name, unit, and price even if listing changes later.
const orderItemSchema = new mongoose.Schema(
  {
    produceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Produce",
      required: [true, "produceId is required"],
    },
    produceName: {
      type: String,
      required: [true, "produceName is required"],
      trim: true,
    },
    unit: {
      type: String,
      required: [true, "unit is required"],
      enum: {
        values: PRODUCE_UNITS,
        message: `unit must be one of: ${PRODUCE_UNITS.join(", ")}`,
      },
    },
    pricePerUnit: {
      type: Number,
      required: [true, "pricePerUnit is required"],
      min: [0.01, "pricePerUnit must be greater than 0"],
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
    lineTotal: {
      type: Number,
      required: [true, "lineTotal is required"],
      min: [0.01, "lineTotal must be greater than 0"],
    },
  },
  { _id: false }
);

// Audit trail entry for every order status transition.
const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: [true, "status is required"],
      enum: {
        values: ORDER_STATUSES,
        message: `status must be one of: ${ORDER_STATUSES.join(", ")}`,
      },
    },
    updatedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "updatedBy is required"],
    },
  },
  { _id: false }
);

// Cash on Delivery order between one buyer and one farmer (EN-05).
const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: [true, "orderNumber is required"],
      unique: true,
      match: [
        ORDER_NUMBER_REGEX,
        "orderNumber must match format FD-YYYYMMDD-XXXX",
      ],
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
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (value) => Array.isArray(value) && value.length >= 1,
        message: "Order must contain at least one item",
      },
    },
    totalAmount: {
      type: Number,
      required: [true, "totalAmount is required"],
      min: [0.01, "totalAmount must be greater than 0"],
    },
    paymentMethod: {
      type: String,
      required: true,
      enum: {
        values: ["COD"],
        message: "Only Cash on Delivery (COD) is supported",
      },
      default: "COD",
    },
    deliveryAddress: {
      type: String,
      required: [true, "deliveryAddress is required"],
      trim: true,
      minlength: [5, "deliveryAddress must be at least 5 characters"],
      maxlength: [300, "deliveryAddress must be at most 300 characters"],
    },
    deliveryPinCode: {
      type: String,
      required: [true, "deliveryPinCode is required"],
      trim: true,
      match: [PIN_CODE_REGEX, "deliveryPinCode must be a 6-digit PIN code"],
    },
    notes: {
      type: String,
      default: "",
      trim: true,
      maxlength: [300, "notes must be at most 300 characters"],
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ORDER_STATUSES,
        message: `status must be one of: ${ORDER_STATUSES.join(", ")}`,
      },
      default: "pending",
    },
    rejectionReason: {
      type: String,
      default: "",
      trim: true,
      maxlength: [300, "rejectionReason must be at most 300 characters"],
    },
    // Guards stock restoration so rejected/cancelled orders can only restore stock once.
    stockRestored: {
      type: Boolean,
      default: false,
    },
    isRated: {
      type: Boolean,
      default: false,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length >= 1,
        message: "statusHistory must contain at least one entry",
      },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes matching docs/database-design.md.
orderSchema.index({ buyerId: 1, createdAt: -1 });
orderSchema.index({ farmerId: 1, status: 1, createdAt: -1 });

export const Order = mongoose.model("Order", orderSchema);
