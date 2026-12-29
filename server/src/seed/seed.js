import "dotenv/config";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Produce } from "../models/Produce.js";
import { Cart } from "../models/Cart.js";
import { Order } from "../models/Order.js";
import { Rating } from "../models/Rating.js";
import { recalculateFarmerRating } from "../utils/farmerRating.js";
import { generateUniqueOrderNumber } from "../utils/orderNumber.js";

const SALT_ROUNDS = 10;

// Shared sample password for ALL demo accounts (documented as sample data in README.md).
export const DEMO_PASSWORD = "DemoUser@123";

// Sample demo farmers (all use @farmdirect.in so they never collide with manual accounts).
export const DEMO_FARMERS = [
  {
    name: "Ramesh Patil",
    email: "ramesh.demo@farmdirect.in",
    role: "farmer",
    phone: "9822011223",
    locality: "Pune - Hinjewadi",
    farmName: "Patil Family Farm",
    bio: "Seasonal vegetables and leafy greens harvested every morning.",
  },
  {
    name: "Meera Devi",
    email: "meera.demo@farmdirect.in",
    role: "farmer",
    phone: "9765022334",
    locality: "Pune - Mulshi",
    farmName: "Mulshi Green Acres",
    bio: "Fresh herbs, organic greens, and pure A2 farm dairy.",
  },
  {
    name: "Suresh Jadhav",
    email: "suresh.demo@farmdirect.in",
    role: "farmer",
    phone: "9890033445",
    locality: "Nashik - Pimpalgaon",
    farmName: "Godavari Orchards",
    bio: "Farm-fresh grapes, bananas, onions, and native grains.",
  },
];

// Sample demo buyers.
export const DEMO_BUYERS = [
  {
    name: "Ananya Sharma",
    email: "ananya.demo@farmdirect.in",
    role: "buyer",
    phone: "9811044556",
    locality: "Pune - Wakad",
    defaultAddress: "Flat 402, Green Park Residency, Wakad",
    defaultPinCode: "411057",
  },
  {
    name: "Vikram Nair",
    email: "vikram.demo@farmdirect.in",
    role: "buyer",
    phone: "9845055667",
    locality: "Pune - Baner",
    defaultAddress: "Shop 3, Brew & Leaf Cafe, High Street, Baner",
    defaultPinCode: "411045",
  },
  {
    name: "Priya Kulkarni",
    email: "priya.demo@farmdirect.in",
    role: "buyer",
    phone: "9730066778",
    locality: "Nashik - College Road",
    defaultAddress: "14, Sahyadri Apartments, College Road",
    defaultPinCode: "422005",
  },
];

// 18 varied produce listings (16 active in-stock, 1 paused, 1 out-of-stock)
// Uses Indian localities, ₹ INR prices, whole-number quantities, and valid units (no "g").
function buildDemoListings(farmerByEmail) {
  const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

  return [
    // --- Ramesh Patil (Pune - Hinjewadi) ---
    {
      farmerId: farmerByEmail["ramesh.demo@farmdirect.in"]._id,
      name: "Fresh Red Tomatoes",
      description: "Firm, vine-ripened tomatoes picked early this morning.",
      category: "vegetables",
      pricePerUnit: 40,
      unit: "kg",
      quantityAvailable: 30,
      harvestDate: daysAgo(0),
      locality: "Pune - Hinjewadi",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["ramesh.demo@farmdirect.in"]._id,
      name: "Farm Potatoes",
      description: "Clean, medium-sized potatoes ideal for daily cooking.",
      category: "vegetables",
      pricePerUnit: 32,
      unit: "kg",
      quantityAvailable: 45,
      harvestDate: daysAgo(2),
      locality: "Pune - Hinjewadi",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["ramesh.demo@farmdirect.in"]._id,
      name: "Green Capsicum",
      description: "Crisp green bell peppers grown without synthetic sprays.",
      category: "vegetables",
      pricePerUnit: 65,
      unit: "kg",
      quantityAvailable: 14,
      harvestDate: daysAgo(1),
      locality: "Pune - Hinjewadi",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["ramesh.demo@farmdirect.in"]._id,
      name: "Fresh Palak (Spinach)",
      description: "Tender, washed spinach bundles tied fresh after harvest.",
      category: "vegetables",
      pricePerUnit: 25,
      unit: "bundle",
      quantityAvailable: 20,
      harvestDate: daysAgo(0),
      locality: "Pune - Hinjewadi",
      isAvailable: true,
      isDeleted: false,
    },
    {
      // Paused example (hidden from public catalog, visible on farmer dashboard).
      farmerId: farmerByEmail["ramesh.demo@farmdirect.in"]._id,
      name: "Organic Okra (Bhindi)",
      description: "Temporarily paused until the next morning harvest batch.",
      category: "vegetables",
      pricePerUnit: 55,
      unit: "kg",
      quantityAvailable: 8,
      harvestDate: daysAgo(1),
      locality: "Pune - Hinjewadi",
      isAvailable: false,
      isDeleted: false,
    },
    {
      // Out-of-stock example (available, quantity 0).
      farmerId: farmerByEmail["ramesh.demo@farmdirect.in"]._id,
      name: "Fresh Sweet Corn",
      description: "Sweet golden corn cobs — current batch is sold out.",
      category: "vegetables",
      pricePerUnit: 20,
      unit: "piece",
      quantityAvailable: 0,
      harvestDate: daysAgo(1),
      locality: "Pune - Hinjewadi",
      isAvailable: true,
      isDeleted: false,
    },

    // --- Meera Devi (Pune - Mulshi) ---
    {
      farmerId: farmerByEmail["meera.demo@farmdirect.in"]._id,
      name: "Fresh Coriander (Kothimbir)",
      description: "Aromatic green coriander harvested at sunrise.",
      category: "herbs",
      pricePerUnit: 15,
      unit: "bundle",
      quantityAvailable: 35,
      harvestDate: daysAgo(0),
      locality: "Pune - Mulshi",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["meera.demo@farmdirect.in"]._id,
      name: "Fresh Mint Leaves (Pudina)",
      description: "Fragrant mint bundles ideal for chutneys and drinks.",
      category: "herbs",
      pricePerUnit: 18,
      unit: "bundle",
      quantityAvailable: 28,
      harvestDate: daysAgo(0),
      locality: "Pune - Mulshi",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["meera.demo@farmdirect.in"]._id,
      name: "Fresh A2 Cow Milk",
      description: "Pure unpasteurized farm milk delivered in chilled bottles.",
      category: "dairy",
      pricePerUnit: 75,
      unit: "litre",
      quantityAvailable: 16,
      harvestDate: daysAgo(0),
      locality: "Pune - Mulshi",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["meera.demo@farmdirect.in"]._id,
      name: "Fresh Farm Curd (Dahi)",
      description: "Thick homemade-style curd set from morning milk.",
      category: "dairy",
      pricePerUnit: 90,
      unit: "kg",
      quantityAvailable: 10,
      harvestDate: daysAgo(0),
      locality: "Pune - Mulshi",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["meera.demo@farmdirect.in"]._id,
      name: "Raw Forest Honey",
      description: "Unfiltered multifloral honey harvested from Sahyadri hives.",
      category: "other",
      pricePerUnit: 420,
      unit: "kg",
      quantityAvailable: 6,
      harvestDate: daysAgo(5),
      locality: "Pune - Mulshi",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["meera.demo@farmdirect.in"]._id,
      name: "Tender Coconut",
      description: "Fresh green coconuts packed with sweet hydrating water.",
      category: "other",
      pricePerUnit: 55,
      unit: "piece",
      quantityAvailable: 24,
      harvestDate: daysAgo(1),
      locality: "Pune - Mulshi",
      isAvailable: true,
      isDeleted: false,
    },

    // --- Suresh Jadhav (Nashik - Pimpalgaon) ---
    {
      farmerId: farmerByEmail["suresh.demo@farmdirect.in"]._id,
      name: "Nashik Red Onions",
      description: "Dry, well-cured red onions with long shelf life.",
      category: "vegetables",
      pricePerUnit: 35,
      unit: "kg",
      quantityAvailable: 60,
      harvestDate: daysAgo(4),
      locality: "Nashik - Pimpalgaon",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["suresh.demo@farmdirect.in"]._id,
      name: "Green Seedless Grapes",
      description: "Sweet and crunchy Thompson seedless grapes.",
      category: "fruits",
      pricePerUnit: 110,
      unit: "kg",
      quantityAvailable: 22,
      harvestDate: daysAgo(1),
      locality: "Nashik - Pimpalgaon",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["suresh.demo@farmdirect.in"]._id,
      name: "Jalgaon Robusta Bananas",
      description: "Naturally ripened sweet bananas sold by the dozen.",
      category: "fruits",
      pricePerUnit: 60,
      unit: "dozen",
      quantityAvailable: 18,
      harvestDate: daysAgo(1),
      locality: "Nashik - Pimpalgaon",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["suresh.demo@farmdirect.in"]._id,
      name: "Alphonso-style Ripe Mangoes",
      description: "Juicy, fragrant seasonal mangoes picked at peak ripeness.",
      category: "fruits",
      pricePerUnit: 450,
      unit: "dozen",
      quantityAvailable: 9,
      harvestDate: daysAgo(1),
      locality: "Nashik - Pimpalgaon",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["suresh.demo@farmdirect.in"]._id,
      name: "Lokwan Whole Wheat",
      description: "Cleaned, sun-dried whole wheat ready for chakki milling.",
      category: "grains",
      pricePerUnit: 48,
      unit: "kg",
      quantityAvailable: 50,
      harvestDate: daysAgo(7),
      locality: "Nashik - Pimpalgaon",
      isAvailable: true,
      isDeleted: false,
    },
    {
      farmerId: farmerByEmail["suresh.demo@farmdirect.in"]._id,
      name: "Indrayani Fragrant Rice",
      description: "Aromatic native Maharashtra rice harvested this season.",
      category: "grains",
      pricePerUnit: 85,
      unit: "kg",
      quantityAvailable: 40,
      harvestDate: daysAgo(10),
      locality: "Nashik - Pimpalgaon",
      isAvailable: true,
      isDeleted: false,
    },
  ];
}

// Helper to snapshot a listing into an order line item with exact server-calculated lineTotal.
function snapshotItem(listing, quantity) {
  return {
    produceId: listing._id,
    produceName: listing.name,
    unit: listing.unit,
    pricePerUnit: listing.pricePerUnit,
    quantity,
    lineTotal: Number((listing.pricePerUnit * quantity).toFixed(2)),
  };
}

function sumLineTotals(items) {
  return Number(
    items.reduce((acc, item) => acc + item.lineTotal, 0).toFixed(2)
  );
}

// Builds 6 sample orders (one per status) using DEMO buyers & DEMO farmers only.
async function buildDemoOrders(farmerByEmail, buyerByEmail, listingByKey) {
  const hoursAgo = (h) => new Date(Date.now() - h * 60 * 60 * 1000);
  const existsFn = (candidate) => Order.exists({ orderNumber: candidate });

  const ramesh = farmerByEmail["ramesh.demo@farmdirect.in"];
  const meera = farmerByEmail["meera.demo@farmdirect.in"];
  const suresh = farmerByEmail["suresh.demo@farmdirect.in"];

  const ananya = buyerByEmail["ananya.demo@farmdirect.in"];
  const vikram = buyerByEmail["vikram.demo@farmdirect.in"];
  const priya = buyerByEmail["priya.demo@farmdirect.in"];

  const specs = [
    {
      buyer: ananya,
      farmer: ramesh,
      items: [
        snapshotItem(listingByKey[`${ramesh._id}:Fresh Red Tomatoes`], 2),
        snapshotItem(listingByKey[`${ramesh._id}:Fresh Palak (Spinach)`], 1),
      ],
      notes: "Please call 10 mins before delivery.",
      status: "pending",
      rejectionReason: "",
      stockRestored: false,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(2), updatedBy: ananya._id },
      ],
      createdAt: hoursAgo(2),
    },
    {
      buyer: vikram,
      farmer: meera,
      items: [
        snapshotItem(listingByKey[`${meera._id}:Fresh Coriander (Kothimbir)`], 5),
        snapshotItem(listingByKey[`${meera._id}:Fresh Mint Leaves (Pudina)`], 4),
      ],
      notes: "Morning cafe delivery near side gate.",
      status: "accepted",
      rejectionReason: "",
      stockRestored: false,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(12), updatedBy: vikram._id },
        { status: "accepted", updatedAt: hoursAgo(10), updatedBy: meera._id },
      ],
      createdAt: hoursAgo(12),
    },
    {
      buyer: priya,
      farmer: suresh,
      items: [
        snapshotItem(listingByKey[`${suresh._id}:Green Seedless Grapes`], 2),
        snapshotItem(listingByKey[`${suresh._id}:Jalgaon Robusta Bananas`], 1),
      ],
      notes: "",
      status: "out_for_delivery",
      rejectionReason: "",
      stockRestored: false,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(26), updatedBy: priya._id },
        { status: "accepted", updatedAt: hoursAgo(24), updatedBy: suresh._id },
        {
          status: "out_for_delivery",
          updatedAt: hoursAgo(3),
          updatedBy: suresh._id,
        },
      ],
      createdAt: hoursAgo(26),
    },
    {
      buyer: ananya,
      farmer: meera,
      items: [
        snapshotItem(listingByKey[`${meera._id}:Fresh A2 Cow Milk`], 2),
        snapshotItem(listingByKey[`${meera._id}:Fresh Farm Curd (Dahi)`], 1),
      ],
      notes: "Leave with security if unanswered.",
      status: "delivered",
      rejectionReason: "",
      stockRestored: false,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(72), updatedBy: ananya._id },
        { status: "accepted", updatedAt: hoursAgo(70), updatedBy: meera._id },
        {
          status: "out_for_delivery",
          updatedAt: hoursAgo(50),
          updatedBy: meera._id,
        },
        { status: "delivered", updatedAt: hoursAgo(48), updatedBy: meera._id },
      ],
      createdAt: hoursAgo(72),
    },
    {
      buyer: vikram,
      farmer: ramesh,
      items: [
        snapshotItem(listingByKey[`${ramesh._id}:Green Capsicum`], 6),
      ],
      notes: "Need firm capsicum for weekend sandwiches.",
      status: "rejected",
      rejectionReason: "Today's morning harvest ran short.",
      stockRestored: true,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(40), updatedBy: vikram._id },
        { status: "rejected", updatedAt: hoursAgo(38), updatedBy: ramesh._id },
      ],
      createdAt: hoursAgo(40),
    },
    {
      buyer: priya,
      farmer: suresh,
      items: [
        snapshotItem(listingByKey[`${suresh._id}:Nashik Red Onions`], 5),
      ],
      notes: "Placed by mistake while adjusting quantity.",
      status: "cancelled",
      rejectionReason: "",
      stockRestored: true,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(20), updatedBy: priya._id },
        { status: "cancelled", updatedAt: hoursAgo(19), updatedBy: priya._id },
      ],
      createdAt: hoursAgo(20),
    },
    // --- Additional demo orders so EVERY demo buyer has out_for_delivery, rejected & cancelled ---
    {
      buyer: ananya,
      farmer: suresh,
      items: [
        snapshotItem(listingByKey[`${suresh._id}:Lokwan Whole Wheat`], 2),
      ],
      notes: "Ring doorbell on arrival.",
      status: "out_for_delivery",
      rejectionReason: "",
      stockRestored: false,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(18), updatedBy: ananya._id },
        { status: "accepted", updatedAt: hoursAgo(16), updatedBy: suresh._id },
        {
          status: "out_for_delivery",
          updatedAt: hoursAgo(2),
          updatedBy: suresh._id,
        },
      ],
      createdAt: hoursAgo(18),
    },
    {
      buyer: ananya,
      farmer: ramesh,
      items: [
        snapshotItem(listingByKey[`${ramesh._id}:Farm Potatoes`], 3),
      ],
      notes: "",
      status: "rejected",
      rejectionReason: "Unable to deliver to this slot today.",
      stockRestored: true,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(32), updatedBy: ananya._id },
        { status: "rejected", updatedAt: hoursAgo(30), updatedBy: ramesh._id },
      ],
      createdAt: hoursAgo(32),
    },
    {
      buyer: ananya,
      farmer: meera,
      items: [
        snapshotItem(listingByKey[`${meera._id}:Raw Forest Honey`], 1),
      ],
      notes: "Changed my mind for this week.",
      status: "cancelled",
      rejectionReason: "",
      stockRestored: true,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(44), updatedBy: ananya._id },
        { status: "cancelled", updatedAt: hoursAgo(43), updatedBy: ananya._id },
      ],
      createdAt: hoursAgo(44),
    },
    {
      buyer: vikram,
      farmer: suresh,
      items: [
        snapshotItem(listingByKey[`${suresh._id}:Alphonso-style Ripe Mangoes`], 1),
      ],
      notes: "Deliver before afternoon rush.",
      status: "out_for_delivery",
      rejectionReason: "",
      stockRestored: false,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(15), updatedBy: vikram._id },
        { status: "accepted", updatedAt: hoursAgo(13), updatedBy: suresh._id },
        {
          status: "out_for_delivery",
          updatedAt: hoursAgo(1),
          updatedBy: suresh._id,
        },
      ],
      createdAt: hoursAgo(15),
    },
    {
      buyer: vikram,
      farmer: meera,
      items: [
        snapshotItem(listingByKey[`${meera._id}:Tender Coconut`], 3),
      ],
      notes: "Cafe closed early — cancelled before acceptance.",
      status: "cancelled",
      rejectionReason: "",
      stockRestored: true,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(28), updatedBy: vikram._id },
        { status: "cancelled", updatedAt: hoursAgo(27), updatedBy: vikram._id },
      ],
      createdAt: hoursAgo(28),
    },
    {
      buyer: priya,
      farmer: ramesh,
      items: [
        snapshotItem(listingByKey[`${ramesh._id}:Fresh Red Tomatoes`], 4),
      ],
      notes: "Need ripe tomatoes for weekend cooking.",
      status: "rejected",
      rejectionReason: "Batch was reserved before confirmation.",
      stockRestored: true,
      isRated: false,
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(36), updatedBy: priya._id },
        { status: "rejected", updatedAt: hoursAgo(35), updatedBy: ramesh._id },
      ],
      createdAt: hoursAgo(36),
    },
    // --- Pre-rated delivered demo orders so the catalogue & farmer profiles show existing reviews ---
    // Note: Ananya -> Meera (above) stays delivered & unrated for live demo rating submissions.
    {
      buyer: vikram,
      farmer: ramesh,
      items: [
        snapshotItem(listingByKey[`${ramesh._id}:Fresh Red Tomatoes`], 3),
        snapshotItem(listingByKey[`${ramesh._id}:Fresh Palak (Spinach)`], 2),
      ],
      notes: "Delivered fresh to the cafe kitchen.",
      status: "delivered",
      rejectionReason: "",
      stockRestored: false,
      isRated: true,
      demoRating: {
        score: 5,
        comment: "Crisp, fresh vegetables delivered right on time!",
        createdAt: hoursAgo(60),
      },
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(96), updatedBy: vikram._id },
        { status: "accepted", updatedAt: hoursAgo(94), updatedBy: ramesh._id },
        {
          status: "out_for_delivery",
          updatedAt: hoursAgo(78),
          updatedBy: ramesh._id,
        },
        { status: "delivered", updatedAt: hoursAgo(76), updatedBy: ramesh._id },
      ],
      createdAt: hoursAgo(96),
    },
    {
      buyer: priya,
      farmer: suresh,
      items: [
        snapshotItem(listingByKey[`${suresh._id}:Green Seedless Grapes`], 2),
      ],
      notes: "Ring intercom 14 on arrival.",
      status: "delivered",
      rejectionReason: "",
      stockRestored: false,
      isRated: true,
      demoRating: {
        score: 4,
        comment: "Sweet grapes and neat packaging, smooth COD delivery.",
        createdAt: hoursAgo(42),
      },
      statusHistory: [
        { status: "pending", updatedAt: hoursAgo(84), updatedBy: priya._id },
        { status: "accepted", updatedAt: hoursAgo(82), updatedBy: suresh._id },
        {
          status: "out_for_delivery",
          updatedAt: hoursAgo(58),
          updatedBy: suresh._id,
        },
        { status: "delivered", updatedAt: hoursAgo(56), updatedBy: suresh._id },
      ],
      createdAt: hoursAgo(84),
    },
  ];

  const usedNumbers = new Set();
  const ordersToInsert = [];
  const demoRatingsSpec = [];

  for (const spec of specs) {
    const orderNumber = await generateUniqueOrderNumber(
      async (candidate) =>
        usedNumbers.has(candidate) || Boolean(await existsFn(candidate))
    );
    usedNumbers.add(orderNumber);

    ordersToInsert.push({
      orderNumber,
      buyerId: spec.buyer._id,
      farmerId: spec.farmer._id,
      items: spec.items,
      totalAmount: sumLineTotals(spec.items),
      paymentMethod: "COD",
      deliveryAddress: spec.buyer.defaultAddress,
      deliveryPinCode: spec.buyer.defaultPinCode,
      notes: spec.notes,
      status: spec.status,
      rejectionReason: spec.rejectionReason,
      stockRestored: spec.stockRestored,
      isRated: spec.isRated,
      statusHistory: spec.statusHistory,
      createdAt: spec.createdAt,
      updatedAt: spec.statusHistory[spec.statusHistory.length - 1].updatedAt,
    });

    if (spec.demoRating) {
      demoRatingsSpec.push({
        orderNumber,
        buyerId: spec.buyer._id,
        farmerId: spec.farmer._id,
        score: spec.demoRating.score,
        comment: spec.demoRating.comment,
        createdAt: spec.demoRating.createdAt,
      });
    }
  }

  return { ordersToInsert, demoRatingsSpec };
}

// Safely resets ONLY demo-owned data without creating duplicates or breaking mixed records:
// 1. Demo users are upserted in place by email so their _id never changes (preserving any mixed manual<->demo orders).
// 2. Demo-only orders (both buyerId AND farmerId in demo accounts) and demo-buyer carts are cleared.
// 3. Mixed orders (manual buyer + demo farmer, or demo buyer + manual farmer) and non-demo carts are NEVER deleted.
// 4. Demo produce IDs referenced by mixed orders or non-demo carts are preserved & updated in place instead of replaced.
export async function seedDatabase() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run seed script when NODE_ENV is production.");
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, SALT_ROUNDS);

  // 1. Upsert demo farmers and buyers in place so their ObjectIds stay stable across re-seeds.
  const farmerByEmail = {};
  for (const farmer of DEMO_FARMERS) {
    const doc = await User.findOneAndUpdate(
      { email: farmer.email },
      {
        $set: {
          name: farmer.name,
          phone: farmer.phone,
          locality: farmer.locality,
          farmName: farmer.farmName,
          bio: farmer.bio,
          passwordHash,
        },
        $setOnInsert: {
          email: farmer.email,
          role: "farmer",
          averageRating: 0,
          ratingCount: 0,
        },
      },
      { upsert: true, returnDocument: "after", runValidators: true }
    );
    farmerByEmail[doc.email] = doc;
  }

  const buyerByEmail = {};
  for (const buyer of DEMO_BUYERS) {
    const doc = await User.findOneAndUpdate(
      { email: buyer.email },
      {
        $set: {
          name: buyer.name,
          phone: buyer.phone,
          locality: buyer.locality,
          defaultAddress: buyer.defaultAddress,
          defaultPinCode: buyer.defaultPinCode,
          passwordHash,
        },
        $setOnInsert: {
          email: buyer.email,
          role: "buyer",
        },
      },
      { upsert: true, returnDocument: "after", runValidators: true }
    );
    buyerByEmail[doc.email] = doc;
  }

  const demoFarmerIds = Object.values(farmerByEmail).map((u) => u._id);
  const demoBuyerIds = Object.values(buyerByEmail).map((u) => u._id);
  const allDemoUserIds = [...demoFarmerIds, ...demoBuyerIds];

  // 2. Delete ONLY demo-only orders, ratings belonging to those demo-only orders, and demo-buyer carts.
  // Ratings on mixed (manual <-> demo) or manual-only orders are never deleted.
  const demoOnlyOrders = await Order.find({
    buyerId: { $in: demoBuyerIds },
    farmerId: { $in: demoFarmerIds },
  }).select("_id");
  const demoOnlyOrderIds = demoOnlyOrders.map((o) => o._id);

  if (demoOnlyOrderIds.length > 0) {
    await Rating.deleteMany({ orderId: { $in: demoOnlyOrderIds } });
    await Order.deleteMany({ _id: { $in: demoOnlyOrderIds } });
  }
  await Cart.deleteMany({ buyerId: { $in: demoBuyerIds } });

  // 3. Collect demo produce IDs still referenced by mixed orders or manual-buyer carts.
  const protectedProduceIdSet = new Set();

  const mixedOrders = await Order.find({
    $or: [
      { buyerId: { $nin: allDemoUserIds } },
      { farmerId: { $nin: allDemoUserIds } },
    ],
  }).select("items.produceId");

  for (const order of mixedOrders) {
    for (const item of order.items || []) {
      protectedProduceIdSet.add(item.produceId.toString());
    }
  }

  const manualCarts = await Cart.find({
    buyerId: { $nin: demoBuyerIds },
  }).select("items.produceId");

  for (const cart of manualCarts) {
    for (const item of cart.items || []) {
      protectedProduceIdSet.add(item.produceId.toString());
    }
  }

  const protectedProduceIds = Array.from(protectedProduceIdSet).map(
    (id) => new mongoose.Types.ObjectId(id)
  );

  // 4. Delete unreferenced demo produce only.
  await Produce.deleteMany({
    farmerId: { $in: demoFarmerIds },
    _id: { $nin: protectedProduceIds },
  });

  // 5. Recreate demo listings (updating protected ones in place by farmerId + name to avoid duplicates).
  const demoListingsSpec = buildDemoListings(farmerByEmail);
  const listingByKey = {};

  for (const spec of demoListingsSpec) {
    const existingProtected = await Produce.findOne({
      farmerId: spec.farmerId,
      name: spec.name,
      _id: { $in: protectedProduceIds },
    });

    let doc;
    if (existingProtected) {
      doc = await Produce.findByIdAndUpdate(
        existingProtected._id,
        { $set: spec },
        { returnDocument: "after", runValidators: true }
      );
    } else {
      doc = await Produce.create(spec);
    }

    listingByKey[`${doc.farmerId}:${doc.name}`] = doc;
  }

  // 6. Seed sample orders across all 6 statuses (plus pre-rated delivered examples),
  // using demo buyers and demo farmers only.
  const { ordersToInsert, demoRatingsSpec } = await buildDemoOrders(
    farmerByEmail,
    buyerByEmail,
    listingByKey
  );
  const createdOrders = await Order.insertMany(ordersToInsert);

  const orderIdByNumber = new Map(
    createdOrders.map((doc) => [doc.orderNumber, doc._id])
  );
  const ratingsToInsert = demoRatingsSpec.map((item) => ({
    orderId: orderIdByNumber.get(item.orderNumber),
    buyerId: item.buyerId,
    farmerId: item.farmerId,
    score: item.score,
    comment: item.comment,
    createdAt: item.createdAt,
  }));
  const createdRatings =
    ratingsToInsert.length > 0 ? await Rating.insertMany(ratingsToInsert) : [];

  // 7. Recompute averageRating and ratingCount for demo farmers so BOTH seeded demo reviews
  // and any surviving ratings from mixed manual <-> demo orders are accurately reflected.
  for (const farmerId of demoFarmerIds) {
    await recalculateFarmerRating(farmerId);
  }

  return {
    farmersCount: DEMO_FARMERS.length,
    buyersCount: DEMO_BUYERS.length,
    listingsCount: demoListingsSpec.length,
    ordersCount: createdOrders.length,
    ratingsCount: createdRatings.length,
  };
}

// Run as CLI script when invoked via `npm run seed`.
const isCliRun =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop());

if (isCliRun) {
  async function runCli() {
    try {
      if (process.env.NODE_ENV === "production") {
        throw new Error(
          "Refusing to run seed script when NODE_ENV is production."
        );
      }

      const mongoUri = process.env.MONGO_URI;
      if (!mongoUri) {
        throw new Error("MONGO_URI is missing. Check server/.env");
      }

      await mongoose.connect(mongoUri);
      console.log(`Connected to MongoDB: ${mongoose.connection.name}`);

      const result = await seedDatabase();
      console.log(
        `Seed complete: ${result.farmersCount} demo farmers, ${result.buyersCount} demo buyers, ${result.listingsCount} demo listings, ${result.ordersCount} demo orders, ${result.ratingsCount} demo ratings.`
      );
      console.log(`Sample password for all demo accounts: ${DEMO_PASSWORD}`);
    } catch (err) {
      console.error("Seed failed:", err.message);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  }

  runCli();
}
