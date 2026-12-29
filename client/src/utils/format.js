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

// Formats a numeric amount in INR (₹).
export function formatINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "₹0";
  return `₹${num.toLocaleString("en-IN")}`;
}

// Capitalizes the first letter of a simple label (e.g. "vegetables" -> "Vegetables").
export function capitalize(text) {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}
