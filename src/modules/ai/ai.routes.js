import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { chat } from "./ai.controller.js";

// Simple in-memory rate limit: 20 messages per IP per 10 minutes.
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip;
  const recent = (hits.get(key) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= 20) {
    return res.status(429).json({ success: false, message: "Too many messages. Please wait a few minutes." });
  }
  recent.push(now);
  hits.set(key, recent);
  next();
}

const router = Router();
router.post("/chat", rateLimit, asyncHandler(chat));
export default router;
