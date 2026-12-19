import { Router } from "express";
import { requireRole, verifyToken } from "../../middlewares/auth.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  featuredDoctors,
  getDoctor,
  doctorReviews,
  getMyProfile,
  searchDoctors,
  upsertMyProfile,
} from "./doctors.controller.js";

const router = Router();

router.get("/", asyncHandler(searchDoctors));
router.get("/featured", asyncHandler(featuredDoctors));
router.get("/me", verifyToken, requireRole("operator"), asyncHandler(getMyProfile));
router.put("/me", verifyToken, requireRole("operator"), asyncHandler(upsertMyProfile));
router.get("/:id/reviews", asyncHandler(doctorReviews));
router.get("/:id", asyncHandler(getDoctor));

export default router;
