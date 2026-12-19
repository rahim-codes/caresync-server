import { Router } from "express";
import { appointments, departments, doctors, users } from "../../config/collections.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

// GET /api/stats — public trust metrics for the home page.
router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const [consultations, doctorCount, patients, deptCount, rating] = await Promise.all([
      appointments().countDocuments({ status: { $in: ["Confirmed", "In-Progress", "Completed"] } }),
      doctors().countDocuments({ verificationStatus: "approved", isSuspended: { $ne: true } }),
      users().countDocuments({ role: "patient" }),
      departments().estimatedDocumentCount(),
      appointments()
        .aggregate([
          { $match: { "review.rating": { $exists: true } } },
          {
            $group: {
              _id: null,
              avg: { $avg: "$review.rating" },
              count: { $sum: 1 },
              happy: { $sum: { $cond: [{ $gte: ["$review.rating", 4] }, 1, 0] } },
            },
          },
        ])
        .toArray(),
    ]);
    const r = rating[0];
    res.json({
      success: true,
      data: {
        consultations,
        doctors: doctorCount,
        patients,
        departments: deptCount,
        averageRating: r ? Math.round(r.avg * 10) / 10 : 0,
        satisfaction: r ? Math.round((r.happy / r.count) * 1000) / 10 : 0,
        reviews: r?.count || 0,
      },
    });
  })
);

// GET /api/stats/testimonials — recent 4–5 star patient reviews.
router.get(
  "/testimonials",
  asyncHandler(async (_req, res) => {
    const data = await appointments()
      .find(
        { "review.rating": { $gte: 4 }, "review.comment": { $nin: ["", null] } },
        { projection: { patientName: 1, doctorName: 1, department: 1, review: 1 } }
      )
      .sort({ "review.createdAt": -1 })
      .limit(8)
      .toArray();
    res.json({ success: true, data });
  })
);

export default router;
