import crypto from "node:crypto";

const ORDER_NUMBER_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export const ORDER_NUMBER_REGEX = /^FD-\d{8}-[A-Z0-9]{4}$/;

// Returns YYYYMMDD formatted strictly in Asia/Kolkata timezone (India locale).
export function getKolkataDateStamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;

  return `${year}${month}${day}`;
}

// Generates a single candidate order number in format FD-YYYYMMDD-XXXX.
export function generateOrderNumberCandidate(date = new Date()) {
  const stamp = getKolkataDateStamp(date);
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += ORDER_NUMBER_CHARS[crypto.randomInt(0, ORDER_NUMBER_CHARS.length)];
  }
  return `FD-${stamp}-${suffix}`;
}

// Generates a unique FD-YYYYMMDD-XXXX order number, retrying on collision.
// existsFn should return a truthy value if the candidate order number is already taken.
export async function generateUniqueOrderNumber(
  existsFn,
  { date = new Date(), maxAttempts = 10, candidateFn = generateOrderNumberCandidate } = {}
) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const candidate = candidateFn(date);
    const taken = await existsFn(candidate);
    if (!taken) {
      return candidate;
    }
  }

  throw new Error(
    `Could not generate a unique order number after ${maxAttempts} attempts`
  );
}
