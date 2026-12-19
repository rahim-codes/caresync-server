import { Router } from "express";
import { doctors, favorites } from "../../config/collections.js";
import { requireRole, verifyToken } from "../../middlewares/auth.middleware.js";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { toObjectId } from "../../utils/helpers.js";

const router = Router();
router.use(verifyToken, requireRole("patient"));

// GET /api/favorites — saved specialists with their profiles.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const data = await favorites()
      .aggregate([
        { $match: { patientId: req.user.id } },
        { $sort: { createdAt: -1 } },
        { $lookup: { from: "doctors", localField: "doctorId", foreignField: "_id", as: "doctor" } },
        { $unwind: "$doctor" },
        { $match: { "doctor.verificationStatus": "approved", "doctor.isSuspended": { $ne: true } } },
        { $replaceRoot: { newRoot: { $mergeObjects: ["$doctor", { savedAt: "$createdAt" }] } } },
        { $project: { licenseDocUrl: 0, email: 0 } },
      ])
      .toArray();
    res.json({ success: true, data });
  })
);

// GET /api/favorites/ids — lightweight list for heart toggles.
router.get(
  "/ids",
  asyncHandler(async (req, res) => {
    const list = await favorites().find({ patientId: req.user.id }, { projection: { doctorId: 1 } }).toArray();
    res.json({ success: true, data: list.map((f) => String(f.doctorId)) });
  })
);

// POST /api/favorites/:doctorId — toggle saved state.
router.post(
  "/:doctorId",
  asyncHandler(async (req, res) => {
    const doctorId = toObjectId(req.params.doctorId, "doctor id");
    if (!(await doctors().findOne({ _id: doctorId }))) throw new ApiError(404, "Doctor not found");
    const removed = await favorites().deleteOne({ patientId: req.user.id, doctorId });
    if (removed.deletedCount) return res.json({ success: true, message: "Removed from saved specialists", data: { saved: false } });
    await favorites().insertOne({ patientId: req.user.id, doctorId, createdAt: new Date() });
    res.status(201).json({ success: true, message: "Saved to your specialists", data: { saved: true } });
  })
);

export default router;
