import { Router } from "express";
import { requireRole, verifyToken } from "../../middlewares/auth.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { operatorAnalytics } from "./analytics.controller.js";

const router = Router();
router.get("/operator", verifyToken, requireRole("operator"), asyncHandler(operatorAnalytics));
export default router;
