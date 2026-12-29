import { Cart } from "../models/Cart.js";
import { Produce } from "../models/Produce.js";
import { AppError } from "../utils/AppError.js";
import { isValidObjectId } from "../utils/validate.js";

// Populates live produce and safe public farmer fields and computes warnings/totals.
export async function buildCartPayload(buyerId) {
  const cart = await Cart.findOne({ buyerId }).populate({
    path: "items.produceId",
    populate: {
      path: "farmerId",
      select: "name farmName locality averageRating ratingCount",
    },
  });

  if (!cart || cart.items.length === 0) {
    return {
      items: [],
      groupsByFarmer: [],
      totalItems: 0,
      grandTotal: 0,
      hasWarnings: false,
    };
  }

  const items = [];
  const groupMap = new Map();
  let totalItems = 0;
  let grandTotal = 0;
  let hasWarnings = false;

  for (const entry of cart.items) {
    const produce = entry.produceId;
    const quantity = entry.quantity;
    const priceAtAdd = entry.priceAtAdd;
    totalItems += quantity;

    // Handle missing or soft-deleted produce cleanly.
    if (!produce || produce.isDeleted) {
      hasWarnings = true;
      items.push({
        produceId: produce ? produce._id : entry.produceId,
        name: produce?.name || "Unavailable Produce",
        category: produce?.category || "",
        unit: produce?.unit || "",
        imageUrl: "",
        quantity,
        priceAtAdd,
        currentPrice: null,
        priceChanged: false,
        quantityAvailable: 0,
        isAvailable: false,
        isDeleted: true,
        lineTotal: 0,
        warning: "UNAVAILABLE",
        warnings: ["UNAVAILABLE"],
        farmer: null,
      });
      continue;
    }

    const farmerDoc = produce.farmerId;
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

    const currentPrice = produce.pricePerUnit;
    const priceChanged = currentPrice !== priceAtAdd;
    const lineTotal = Number((currentPrice * quantity).toFixed(2));
    grandTotal = Number((grandTotal + lineTotal).toFixed(2));

    const warnings = [];
    if (!produce.isAvailable) {
      warnings.push("UNAVAILABLE");
    } else if (produce.quantityAvailable <= 0) {
      warnings.push("OUT_OF_STOCK");
    } else if (quantity > produce.quantityAvailable) {
      warnings.push("INSUFFICIENT_STOCK");
    }
    if (priceChanged) {
      warnings.push("PRICE_CHANGED");
    }

    if (warnings.length > 0) {
      hasWarnings = true;
    }

    const formattedItem = {
      produceId: produce._id,
      name: produce.name,
      category: produce.category,
      unit: produce.unit,
      imageUrl: produce.imageUrl || "",
      locality: produce.locality,
      quantity,
      priceAtAdd,
      currentPrice,
      priceChanged,
      quantityAvailable: produce.quantityAvailable,
      isAvailable: produce.isAvailable,
      isDeleted: produce.isDeleted,
      lineTotal,
      // Primary warning string for quick checks; full list available in warnings.
      warning: warnings[0] || null,
      warnings,
      farmer,
    };

    items.push(formattedItem);

    // Group by farmerId so the cart UI (US-17) and checkout (US-18) align cleanly.
    const farmerKey = farmer ? farmer._id.toString() : "unknown";
    if (!groupMap.has(farmerKey)) {
      groupMap.set(farmerKey, {
        farmer,
        items: [],
        subtotal: 0,
      });
    }
    const group = groupMap.get(farmerKey);
    group.items.push(formattedItem);
    group.subtotal = Number((group.subtotal + lineTotal).toFixed(2));
  }

  return {
    items,
    groupsByFarmer: Array.from(groupMap.values()),
    totalItems,
    grandTotal,
    hasWarnings,
  };
}

// GET /api/cart — returns the logged-in buyer's persistent cart (US-16).
export async function getCart(req, res, next) {
  try {
    const cart = await buildCartPayload(req.user._id);
    return res.status(200).json({ cart });
  } catch (err) {
    return next(err);
  }
}

// POST /api/cart/items — adds a produce item to the buyer's cart without reducing stock (US-16).
// Always reads priceAtAdd from MongoDB (never trusts request body prices).
// Repeat adds increment quantity and preserve the existing priceAtAdd so price changes stay flagged.
export async function addCartItem(req, res, next) {
  try {
    const { produceId } = req.body;
    const quantity = Number(req.body.quantity);

    if (!isValidObjectId(produceId)) {
      return next(
        new AppError(400, "INVALID_ID", `Invalid produce ID: ${produceId}`)
      );
    }

    const produce = await Produce.findOne({ _id: produceId, isDeleted: false });
    if (!produce) {
      return next(new AppError(404, "NOT_FOUND", "Produce listing not found"));
    }

    if (!produce.isAvailable) {
      return next(
        new AppError(
          400,
          "UNAVAILABLE",
          "This produce listing is currently paused and cannot be added to the cart"
        )
      );
    }

    if (produce.quantityAvailable <= 0) {
      return next(
        new AppError(
          400,
          "OUT_OF_STOCK",
          "This produce listing is currently out of stock"
        )
      );
    }

    let cart = await Cart.findOne({ buyerId: req.user._id });
    if (!cart) {
      cart = new Cart({ buyerId: req.user._id, items: [] });
    }

    const existingItem = cart.items.find(
      (item) => item.produceId.toString() === produce._id.toString()
    );
    const currentCartQty = existingItem ? existingItem.quantity : 0;
    const newTotalQty = currentCartQty + quantity;

    if (newTotalQty > produce.quantityAvailable) {
      return next(
        new AppError(
          400,
          "INSUFFICIENT_STOCK",
          `Only ${produce.quantityAvailable} ${produce.unit} available in stock (you already have ${currentCartQty} in your cart).`,
          [
            {
              field: "quantity",
              message: `Maximum available to add: ${Math.max(
                0,
                produce.quantityAvailable - currentCartQty
              )}`,
            },
          ]
        )
      );
    }

    if (existingItem) {
      // Increment quantity ONLY — never silently overwrite priceAtAdd!
      existingItem.quantity = newTotalQty;
    } else {
      // Always snapshot the database price on first add.
      cart.items.push({
        produceId: produce._id,
        quantity,
        priceAtAdd: produce.pricePerUnit,
        addedAt: new Date(),
      });
    }

    await cart.save();
    const cartPayload = await buildCartPayload(req.user._id);

    return res.status(200).json({ cart: cartPayload });
  } catch (err) {
    return next(err);
  }
}
