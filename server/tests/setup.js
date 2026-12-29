import "dotenv/config";
import mongoose from "mongoose";

// Extracts the database name from a MongoDB URI.
export function getDatabaseName(mongoUri) {
  const parsed = new URL(mongoUri);
  return parsed.pathname.replace(/^\/+/, "").split("/")[0];
}

// Safety guard: automated tests must ONLY run against a database ending in "_test".
export function assertTestDatabase(mongoUri) {
  if (!mongoUri || typeof mongoUri !== "string") {
    throw new Error(
      "MONGO_URI_TEST is missing. Set MONGO_URI_TEST in server/.env (must end in _test)."
    );
  }

  let dbName = "";
  try {
    dbName = getDatabaseName(mongoUri);
  } catch {
    throw new Error(`Invalid MongoDB URI for tests: ${mongoUri}`);
  }

  if (!dbName || !dbName.endsWith("_test")) {
    throw new Error(
      `Refusing to run tests against database "${dbName || "(empty)"}". Test database name must end in "_test".`
    );
  }

  return dbName;
}

// Connects Mongoose strictly to MONGO_URI_TEST after verifying the "_test" safety check.
export async function connectTestDB() {
  const testUri = process.env.MONGO_URI_TEST;
  assertTestDatabase(testUri);

  if (mongoose.connection.readyState === 1) {
    assertTestDatabase(mongoose.connection.client.s.url);
    return;
  }

  await mongoose.connect(testUri);
}

// Closes the Mongoose connection after tests complete.
export async function disconnectTestDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
