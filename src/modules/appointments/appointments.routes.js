import { Router } from "express";
import { requireRole, verifyToken } from "../../middlewares/auth.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  cancelAppointment,
  getAppointment,
  markAttendance,
  myAppointments,
  operatorQueue,
  patientHistory,
  reviewAppointment,
  updateStatus,
  writeNotes,
  writePrescription,
} from "./appointments.controller.js";

const router = Router();

router.use(verifyToken);

// Patient
router.get("/my", requireRole("patient"), asyncHandler(myAppointments));
router.patch("/:id/cancel", requireRole("patient"), asyncHandler(cancelAppointment));
router.post("/:id/review", requireRole("patient"), asyncHandler(reviewAppointment));

// Operator
router.get("/operator", requireRole("operator"), asyncHandler(operatorQueue));
router.get("/patient-history/:patientId", requireRole("operator"), asyncHandler(patientHistory));
router.patch("/:id/status", requireRole("operator"), asyncHandler(updateStatus));
router.patch("/:id/attendance", requireRole("operator"), asyncHandler(markAttendance));
router.put("/:id/prescription", requireRole("operator"), asyncHandler(writePrescription));
router.put("/:id/notes", requireRole("operator"), asyncHandler(writeNotes));

// Shared (patient, doctor or admin of that appointment)
router.get("/:id", asyncHandler(getAppointment));

export default router;
