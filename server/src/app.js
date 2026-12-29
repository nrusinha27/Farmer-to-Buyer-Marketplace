import express from "express";
import cors from "cors";
import helmet from "helmet";
import { getDBStatus } from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import produceRoutes from "./routes/produceRoutes.js";

// Creates and configures the Express app (kept separate from server.js for easy testing).
// Optional registerRoutes hook allows tests to mount temporary routes before the 404 handler.
export function createApp({ registerRoutes } = {}) {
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

  // Auth routes (US-01 register, US-02 login, US-03 me).
  app.use("/api/auth", authRoutes);

  // User profile routes (US-04: GET/PATCH /api/users/me).
  app.use("/api/users", userRoutes);

  // Produce listing routes (US-05: POST /api/produce).
  app.use("/api/produce", produceRoutes);

  // Mount feature routes (or temporary routes inside automated tests).
  if (typeof registerRoutes === "function") {
    registerRoutes(app);
  }

  // Handle unknown routes and all thrown/forwarded errors using the docs/api-design.md format.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
