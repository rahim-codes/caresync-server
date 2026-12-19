import { Router } from "express";
import { requireRole, verifyToken } from "../../middlewares/auth.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  markAttendance,
  operatorQueue,
  patientHistory,
  updateStatus,
} from "./appointments.controller.js";

const router = Router();

router.use(verifyToken);
router.get("/operator", requireRole("operator"), asyncHandler(operatorQueue));
router.get("/patient-history/:patientId", requireRole("operator"), asyncHandler(patientHistory));
router.patch("/:id/status", requireRole("operator"), asyncHandler(updateStatus));
router.patch("/:id/attendance", requireRole("operator"), asyncHandler(markAttendance));

export default router;
