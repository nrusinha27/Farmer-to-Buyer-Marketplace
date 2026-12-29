import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { AppError } from "../utils/AppError.js";
import {
  detectImageType,
  ensureUploadDir,
  getUploadDir,
} from "../utils/uploads.js";

// POST /api/uploads/image — farmer-only image upload (US-09).
// Verifies actual magic bytes BEFORE writing to disk and always generates a safe server filename.
export async function uploadImage(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      return next(
        new AppError(400, "VALIDATION_ERROR", "Please select an image file to upload", [
          { field: "image", message: "Image file is required" },
        ])
      );
    }

    const detected = detectImageType(req.file.buffer);
    if (!detected) {
      return next(
        new AppError(
          400,
          "INVALID_FILE_TYPE",
          "Invalid image file. Only genuine JPG, PNG, and WebP images are allowed.",
          [{ field: "image", message: "File content is not a valid JPG, PNG, or WebP image" }]
        )
      );
    }

    // Never trust the user's original filename or extension.
    const filename = `${Date.now()}-${crypto.randomUUID()}.${detected.ext}`;
    const uploadDir = ensureUploadDir(getUploadDir());
    const targetPath = path.join(uploadDir, filename);

    await fs.writeFile(targetPath, req.file.buffer);

    return res.status(201).json({
      imageUrl: `/uploads/${filename}`,
    });
  } catch (err) {
    return next(err);
  }
}
