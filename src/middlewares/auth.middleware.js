import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { users } from "../config/collections.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { idQuery } from "../utils/helpers.js";

const ROLES = ["admin", "operator", "patient"];

/**
 * Verifies the Bearer JWT minted by the Next.js client (/api/token) and loads
 * the user fresh from the database, so role changes and suspensions apply
 * immediately rather than when the token expires.
 */
export const verifyToken = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    throw new ApiError(401, "Authentication required. Please sign in.");
  }

  let payload;
  try {
    payload = jwt.verify(header.slice(7), env.jwtSecret, {
      algorithms: ["HS256"],
      issuer: "caresync-client",
      audience: "caresync-api",
    });
  } catch {
    throw new ApiError(401, "Your session has expired. Please sign in again.");
  }

  const user = await users().findOne({ _id: idQuery(payload.sub) });
  if (!user) throw new ApiError(401, "Account not found.");
  if (user.status === "suspended") {
    throw new ApiError(403, "Your account is suspended. Contact CareSync support.");
  }

  req.user = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    image: user.image || "",
    phone: user.phone || "",
    role: ROLES.includes(user.role) ? user.role : "patient",
  };
  next();
});

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(new ApiError(401, "Authentication required."));
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, "You do not have permission to perform this action."));
    }
    next();
  };
