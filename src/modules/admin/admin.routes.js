import { Router } from "express";
import { requireRole, verifyToken } from "../../middlewares/auth.middleware.js";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import * as c from "./admin.controller.js";

const router = Router();

// Every /api/admin/* route requires a valid token AND the admin role.
router.use(verifyToken, requireRole("admin"));

router.get("/analytics", h(c.globalAnalytics));

router.get("/doctors", h(c.listDoctors));
router.patch("/doctors/:id/verification", h(c.setVerification));
router.patch("/doctors/:id/badge", h(c.toggleBadge));
router.patch("/doctors/:id/suspension", h(c.setDoctorSuspension));

router.get("/users", h(c.listUsers));
router.patch("/users/:id/role", h(c.setUserRole));
router.patch("/users/:id/status", h(c.setUserStatus));

router.get("/appointments", h(c.listAppointments));
router.get("/transactions", h(c.listTransactions));

router.post("/departments", h(c.createDepartment));
router.patch("/departments/:id", h(c.updateDepartment));
router.delete("/departments/:id", h(c.deleteDepartment));

router.get("/tickets", h(c.listTickets));
router.patch("/tickets/:id", h(c.resolveTicket));

export default router;
