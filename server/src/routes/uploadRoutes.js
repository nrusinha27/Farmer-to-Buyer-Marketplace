import { Router } from "express";
import multer from "multer";
import { uploadImage } from "../controllers/uploadController.js";
import { auth, requireRole } from "../middleware/auth.js";
import { AppError } from "../utils/AppError.js";
import { ALLOWED_IMAGE_MIMES, MAX_IMAGE_SIZE_BYTES } from "../utils/uploads.js";

const router = Router();

// Store in memory temporarily so we can verify actual magic bytes before saving to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIMES.includes(file.mimetype)) {
      return cb(
        new AppError(
          400,
          "INVALID_FILE_TYPE",
          "Only JPG, PNG, and WebP images are allowed.",
          [{ field: "image", message: "Unsupported image format" }]
        )
      );
    }
    return cb(null, true);
  },
});

// Farmer-only single image upload endpoint (field name: "image").
router.post(
  "/image",
  auth,
  requireRole("farmer"),
  upload.single("image"),
  uploadImage
);

export default router;
