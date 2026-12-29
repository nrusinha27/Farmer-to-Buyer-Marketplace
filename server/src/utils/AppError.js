// Simple custom error class so controllers/middleware can throw structured API errors.
export class AppError extends Error {
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
