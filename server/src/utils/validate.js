import mongoose from "mongoose";
import { AppError } from "./AppError.js";

// Shared regex patterns matching docs/api-design.md and docs/database-design.md.
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;
export const PIN_CODE_REGEX = /^\d{6}$/;

// Checks whether a value is a valid MongoDB ObjectId string.
export function isValidObjectId(value) {
  return typeof value === "string" && mongoose.Types.ObjectId.isValid(value);
}

// Escapes special regex characters so user search text is treated literally (used in US-12).
export function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Reusable validation rules (each returns an error string or null when valid).
export const rules = {
  required(value, label) {
    if (value === undefined || value === null || String(value).trim() === "") {
      return `${label} is required`;
    }
    return null;
  },

  email(value, label = "email") {
    if (!EMAIL_REGEX.test(String(value).trim().toLowerCase())) {
      return `${label} must be a valid email address`;
    }
    return null;
  },

  indianPhone(value, label = "phone") {
    if (!INDIAN_PHONE_REGEX.test(String(value).trim())) {
      return `${label} must be a 10-digit Indian mobile number starting with 6-9`;
    }
    return null;
  },

  pinCode(value, label = "pinCode") {
    if (!PIN_CODE_REGEX.test(String(value).trim())) {
      return `${label} must be a 6-digit PIN code`;
    }
    return null;
  },

  minLength(value, min, label) {
    if (String(value).trim().length < min) {
      return `${label} must be at least ${min} characters`;
    }
    return null;
  },

  maxLength(value, max, label) {
    if (String(value).trim().length > max) {
      return `${label} must be at most ${max} characters`;
    }
    return null;
  },

  oneOf(value, allowed, label) {
    if (!allowed.includes(value)) {
      return `${label} must be one of: ${allowed.join(", ")}`;
    }
    return null;
  },

  wholeNumber(value, min, label) {
    const num = Number(value);
    if (!Number.isInteger(num) || num < min) {
      return `${label} must be a whole number >= ${min}`;
    }
    return null;
  },

  positiveNumber(value, label) {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) {
      return `${label} must be a number greater than 0`;
    }
    return null;
  },
};

// Runs a map of field validators against req.body and forwards 400 VALIDATION_ERROR on failure.
// Example: validateBody({ email: (v) => rules.required(v, "email") || rules.email(v) })
export function validateBody(schema) {
  return (req, _res, next) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const details = [];

    for (const [field, validator] of Object.entries(schema)) {
      const message = validator(body[field], body);
      if (message) {
        details.push({ field, message });
      }
    }

    if (details.length > 0) {
      return next(
        new AppError(400, "VALIDATION_ERROR", "Validation failed", details)
      );
    }

    return next();
  };
}
