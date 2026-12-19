import { Router } from "express";
import { requireRole, verifyToken } from "../../middlewares/auth.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createSlot, deleteSlot, listMySlots, updateSlot } from "./slots.controller.js";

const router = Router();

router.use(verifyToken, requireRole("operator"));
router.get("/", asyncHandler(listMySlots));
router.post("/", asyncHandler(createSlot));
router.patch("/:id", asyncHandler(updateSlot));
router.delete("/:id", asyncHandler(deleteSlot));

export default router;
