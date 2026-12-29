import { AppError } from "../utils/AppError.js";

// Sends all error responses in the single format documented in docs/api-design.md.
function sendError(res, statusCode, code, message, details = []) {
  const payload = {
    error: {
      code,
      message,
      details,
    },
  };
  res.status(statusCode).json(payload);
}

// Catches requests that do not match any defined route.
export function notFoundHandler(req, _res, next) {
  next(
    new AppError(
      404,
      "NOT_FOUND",
      `Route not found: ${req.method} ${req.originalUrl}`
    )
  );
}

// Central Express error-handling middleware (must have 4 arguments: err, req, res, next).
export function errorHandler(err, _req, res, _next) {
  // 1. Expected application errors thrown via AppError.
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  // 2. Malformed JSON sent in request body (thrown by express.json()).
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return sendError(res, 400, "INVALID_JSON", "Invalid JSON in request body");
  }

  // 2b. Multer file upload errors (e.g. file exceeds 2 MB or wrong field name).
  if (err.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Image file must be 2 MB or smaller"
        : err.code === "LIMIT_FILE_COUNT"
          ? "Only one image file can be uploaded at a time"
          : `Upload error: ${err.message}`;
    return sendError(res, 400, "UPLOAD_ERROR", message, [
      { field: "image", message },
    ]);
  }

  // 3. Mongoose schema validation errors.
  if (err.name === "ValidationError") {
    const details = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return sendError(res, 400, "VALIDATION_ERROR", "Validation failed", details);
  }

  // 4. Mongoose CastError (for example, a malformed MongoDB ObjectId in :id).
  if (err.name === "CastError") {
    return sendError(
      res,
      400,
      "INVALID_ID",
      `Invalid value for ${err.path}: ${err.value}`
    );
  }

  // 5. MongoDB duplicate key error (e.g., unique email already registered).
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    const details = fields.map((field) => ({
      field,
      message: `${field} is already in use`,
    }));
    return sendError(
      res,
      409,
      "DUPLICATE_KEY",
      fields.length > 0
        ? `Duplicate value for: ${fields.join(", ")}`
        : "Duplicate value violates a unique constraint",
      details
    );
  }

  // 6. Fallback for unexpected errors (hide internal details outside development).
  const isDev = process.env.NODE_ENV === "development";
  if (isDev) {
    console.error("Unhandled error:", err);
  }

  return sendError(
    res,
    500,
    "INTERNAL_ERROR",
    isDev && err.message ? err.message : "An unexpected server error occurred"
  );
}
