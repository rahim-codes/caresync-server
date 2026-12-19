import { ObjectId } from "mongodb";
import { ApiError } from "./apiError.js";

export function toObjectId(id, label = "id") {
  if (!id || !ObjectId.isValid(String(id))) {
    throw new ApiError(400, `Invalid ${label}`);
  }
  return new ObjectId(String(id));
}

// Look up a document whose _id may be an ObjectId (default) or a plain string.
export function idQuery(id) {
  return ObjectId.isValid(String(id))
    ? { $in: [new ObjectId(String(id)), String(id)] }
    : String(id);
}

export function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function pagination(query, defaultLimit = 9, maxLimit = 50) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Today's date (YYYY-MM-DD) in Bangladesh time, where the clinics operate.
export function todayDhaka() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
}
