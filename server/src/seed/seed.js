import "dotenv/config";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Produce } from "../models/Produce.js";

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

// Safely resets ONLY the demo accounts (by DEMO_EMAILS) and their produce listings.
// Non-demo / manually created accounts and listings are NEVER modified or deleted.
export async function seedDatabase() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run seed script when NODE_ENV is production.");
  }

  const allDemoEmails = [
    ...DEMO_FARMERS.map((f) => f.email),
    ...DEMO_BUYERS.map((b) => b.email),
  ];

  // Remove only existing demo users and produce owned by those demo users.
  const existingDemoUsers = await User.find({
    email: { $in: allDemoEmails },
  }).select("_id");
  const existingDemoIds = existingDemoUsers.map((u) => u._id);

  if (existingDemoIds.length > 0) {
    await Produce.deleteMany({ farmerId: { $in: existingDemoIds } });
    await User.deleteMany({ _id: { $in: existingDemoIds } });
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, SALT_ROUNDS);

  const createdFarmers = await User.insertMany(
    DEMO_FARMERS.map((farmer) => ({
      ...farmer,
      passwordHash,
      averageRating: 0,
      ratingCount: 0,
    }))
  );

  const createdBuyers = await User.insertMany(
    DEMO_BUYERS.map((buyer) => ({
      ...buyer,
      passwordHash,
    }))
  );

  const farmerByEmail = {};
  for (const farmer of createdFarmers) {
    farmerByEmail[farmer.email] = farmer;
  }

  const createdListings = await Produce.insertMany(
    buildDemoListings(farmerByEmail)
  );

  return {
    farmersCount: createdFarmers.length,
    buyersCount: createdBuyers.length,
    listingsCount: createdListings.length,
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
        `Seed complete: ${result.farmersCount} demo farmers, ${result.buyersCount} demo buyers, ${result.listingsCount} demo listings.`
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
