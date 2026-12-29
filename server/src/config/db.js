import mongoose from "mongoose";

// Connects Mongoose to MongoDB using the URI provided in environment variables.
export async function connectDB(mongoUri) {
  if (!mongoUri) {
    throw new Error("MONGO_URI is missing. Check server/.env");
  }

  await mongoose.connect(mongoUri);
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

// Returns a simple connection label for the /api/health endpoint.
export function getDBStatus() {
  return mongoose.connection.readyState === 1 ? "connected" : "disconnected";
}
