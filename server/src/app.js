import express from "express";
import cors from "cors";
import helmet from "helmet";
import { getDBStatus } from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { ensureUploadDir, getUploadDir } from "./utils/uploads.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import produceRoutes from "./routes/produceRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import ratingRoutes from "./routes/ratingRoutes.js";
import farmerRoutes from "./routes/farmerRoutes.js";

// Creates and configures the Express app (kept separate from server.js for easy testing).
// Optional registerRoutes hook allows tests to mount temporary routes before the 404 handler.
export function createApp({ registerRoutes } = {}) {
  const app = express();

  // Basic security headers.
  // Allow uploaded images from :5000/uploads to be displayed by the React app on :5173.
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  // Allow requests from the React dev server.
  app.use(
    cors({
      origin: process.env.CLIENT_URL || "http://localhost:5173",
    })
  );

  // Parse incoming JSON request bodies.
  app.use(express.json());

  // Automatically create and serve the uploads directory at /uploads (US-09).
  const uploadDir = ensureUploadDir(getUploadDir());
  app.use(
    "/uploads",
    express.static(uploadDir, {
      dotfiles: "ignore",
      index: false,
      setHeaders(res) {
        res.setHeader("X-Content-Type-Options", "nosniff");
      },
    })
  );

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

  // Produce listing routes (US-05..US-13).
  app.use("/api/produce", produceRoutes);

  // Image upload routes (US-09: POST /api/uploads/image).
  app.use("/api/uploads", uploadRoutes);

  // Shopping cart routes (US-16, US-17).
  app.use("/api/cart", cartRoutes);

  // Order routes (US-18a checkout).
  app.use("/api/orders", orderRoutes);

  // Rating routes (US-24 submit rating).
  app.use("/api/ratings", ratingRoutes);

  // Public farmer routes (US-25 ratings list; US-15 profile later).
  app.use("/api/farmers", farmerRoutes);

  // Mount feature routes (or temporary routes inside automated tests).
  if (typeof registerRoutes === "function") {
    registerRoutes(app);
  }

  // Handle unknown routes and all thrown/forwarded errors using the docs/api-design.md format.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
