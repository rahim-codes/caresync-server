import express, { Router } from "express";
import { requireRole, verifyToken } from "../../middlewares/auth.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  cancelPayment,
  confirmPayment,
  createCheckout,
  getReceipt,
  myPayments,
  stripeWebhook,
} from "./payments.controller.js";

// Mounted before express.json(): Stripe signs the raw request body.
export const webhookRouter = Router();
webhookRouter.post("/", express.raw({ type: "application/json" }), asyncHandler(stripeWebhook));

const router = Router();
router.use(verifyToken);
router.post("/checkout", requireRole("patient"), asyncHandler(createCheckout));
router.post("/confirm", requireRole("patient"), asyncHandler(confirmPayment));
router.post("/cancel", requireRole("patient"), asyncHandler(cancelPayment));
router.get("/my", requireRole("patient"), asyncHandler(myPayments));
router.get("/:transactionId", requireRole("patient", "admin"), asyncHandler(getReceipt));

export default router;
