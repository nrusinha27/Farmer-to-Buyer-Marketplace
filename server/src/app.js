import express from "express";
import cors from "cors";
import helmet from "helmet";
import { getDBStatus } from "./config/db.js";

// Creates and configures the Express app (kept separate from server.js for easy testing in EN-02).
export function createApp() {
  const app = express();

  // Basic security headers.
  app.use(helmet());

  // Allow requests from the React dev server.
  app.use(
    cors({
      origin: process.env.CLIENT_URL || "http://localhost:5173",
    })
  );

  // Parse incoming JSON request bodies.
  app.use(express.json());

  // Health check endpoint to confirm the API and MongoDB are running.
  app.get("/api/health", (_req, res) => {
    const dbStatus = getDBStatus();
    const isConnected = dbStatus === "connected";

    res.status(isConnected ? 200 : 503).json({
      status: isConnected ? "ok" : "error",
      db: dbStatus,
    });
  });

  return app;
}
