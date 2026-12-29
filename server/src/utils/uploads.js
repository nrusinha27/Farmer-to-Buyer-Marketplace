import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ROOT = path.resolve(__dirname, "../..");

export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"];

// Resolves UPLOAD_DIR safely (supports both relative names like "uploads" and absolute temp dirs in tests).
export function getUploadDir() {
  const configured = process.env.UPLOAD_DIR || "uploads";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(SERVER_ROOT, configured);
}

// Ensures the upload directory exists before reading or writing files.
export function ensureUploadDir(dir = getUploadDir()) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// Inspects the actual file header (magic bytes) to verify JPG, PNG, or WebP content.
// Returns { ext, mime } when valid, or null when the bytes do not match a supported image.
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG starts with FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }

  // PNG starts with 89 50 4E 47 0D 0A 1A 0A
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (pngSig.every((byte, idx) => buffer[idx] === byte)) {
    return { ext: "png", mime: "image/png" };
  }

  // WebP starts with "RIFF" (bytes 0-3) and "WEBP" (bytes 8-11)
  const isRiff = buffer.subarray(0, 4).toString("ascii") === "RIFF";
  const isWebp = buffer.subarray(8, 12).toString("ascii") === "WEBP";
  if (isRiff && isWebp) {
    return { ext: "webp", mime: "image/webp" };
  }

  return null;
}
