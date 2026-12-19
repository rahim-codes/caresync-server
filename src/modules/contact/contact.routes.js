import { Router } from "express";
import { tickets } from "../../config/collections.js";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();
const CATEGORIES = ["General enquiry", "Booking issue", "Payment & refund", "Doctor verification", "Technical problem"];

// POST /api/contact — public contact form that opens a support ticket.
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const str = (v, max) => String(v || "").trim().slice(0, max);
    const data = {
      name: str(req.body?.name, 80),
      email: str(req.body?.email, 120).toLowerCase(),
      subject: str(req.body?.subject, 150),
      message: str(req.body?.message, 3000),
      category: CATEGORIES.includes(req.body?.category) ? req.body.category : "General enquiry",
    };
    if (data.name.length < 2) throw new ApiError(400, "Please enter your name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw new ApiError(400, "Please enter a valid email");
    if (data.subject.length < 3) throw new ApiError(400, "Please add a subject");
    if (data.message.length < 10) throw new ApiError(400, "Please describe your request in a little more detail");

    const now = new Date();
    const ticketNo = `CS-${now.toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
    await tickets().insertOne({ ...data, ticketNo, status: "Open", createdAt: now, updatedAt: now });
    res.status(201).json({ success: true, message: `Ticket ${ticketNo} created`, data: { ticketNo } });
  })
);

export default router;
