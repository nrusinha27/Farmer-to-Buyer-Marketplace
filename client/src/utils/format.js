// Formats dates strictly as DD/MM/YYYY in Asia/Kolkata timezone (India locale).
export function formatDateIN(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

// Formats a stored date as YYYY-MM-DD in Asia/Kolkata for <input type="date">.
export function toDateInputIN(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

// Formats a numeric amount in INR (₹).
export function formatINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "₹0";
  return `₹${num.toLocaleString("en-IN")}`;
}

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Strips trailing "/api" so relative /uploads/... paths resolve against the backend origin.
const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

// Resolves relative /uploads/... paths against the backend URL; keeps full http(s) URLs as-is.
export function resolveImageUrl(imageUrl) {
  if (!imageUrl) return "";
  const trimmed = String(imageUrl).trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/uploads/")) {
    return `${BACKEND_ORIGIN}${trimmed}`;
  }
  return trimmed;
}

// Capitalizes the first letter of a simple label (e.g. "vegetables" -> "Vegetables").
export function capitalize(text) {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}
