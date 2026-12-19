import { appointments, doctors, slots } from "../../config/collections.js";
import { todayDhaka } from "../../utils/helpers.js";

/**
 * GET /api/analytics/operator
 * One aggregation pipeline ($match -> $facet of $group/$project stages) that
 * returns totals, revenue, monthly appointment volume and average rating.
 */
export async function operatorAnalytics(req, res) {
  const revenueExpr = { $cond: [{ $eq: ["$paymentStatus", "Paid"] }, "$fee", 0] };

  const [result] = await appointments()
    .aggregate([
      { $match: { doctorUserId: req.user.id } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalAppointments: { $sum: 1 },
                completed: { $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] } },
                cancelled: { $sum: { $cond: [{ $eq: ["$status", "Cancelled"] }, 1, 0] } },
                revenue: { $sum: revenueExpr },
                avgRating: { $avg: "$review.rating" },
                ratingCount: { $sum: { $cond: [{ $gt: ["$review.rating", null] }, 1, 0] } },
                patients: { $addToSet: "$patientId" },
              },
            },
            {
              $project: {
                _id: 0,
                totalAppointments: 1,
                completed: 1,
                cancelled: 1,
                revenue: 1,
                ratingCount: 1,
                avgRating: { $round: [{ $ifNull: ["$avgRating", 0] }, 2] },
                uniquePatients: { $size: "$patients" },
              },
            },
          ],
          monthly: [
            { $match: { status: { $ne: "Cancelled" } } },
            {
              $group: {
                _id: { $substrCP: ["$date", 0, 7] },
                appointments: { $sum: 1 },
                revenue: { $sum: revenueExpr },
              },
            },
            { $project: { _id: 0, month: "$_id", appointments: 1, revenue: 1 } },
            { $sort: { month: 1 } },
          ],
          byStatus: [
            { $group: { _id: "$status", count: { $sum: 1 } } },
            { $project: { _id: 0, status: "$_id", count: 1 } },
          ],
          byMode: [
            { $match: { status: { $ne: "Cancelled" } } },
            { $group: { _id: "$mode", count: { $sum: 1 } } },
            { $project: { _id: 0, mode: "$_id", count: 1 } },
          ],
          recentReviews: [
            { $match: { "review.rating": { $exists: true } } },
            { $sort: { "review.createdAt": -1 } },
            { $limit: 5 },
            { $project: { _id: 0, patientName: 1, date: 1, review: 1 } },
          ],
        },
      },
    ])
    .toArray();

  const doctor = await doctors().findOne(
    { userId: req.user.id },
    { projection: { _id: 1, verificationStatus: 1, isVerified: 1 } }
  );
  const today = todayDhaka();
  const [openSlots, todayQueue] = await Promise.all([
    doctor
      ? slots().countDocuments({ doctorId: doctor._id, isBooked: false, date: { $gte: today } })
      : 0,
    appointments().countDocuments({
      doctorUserId: req.user.id,
      date: today,
      status: { $in: ["Pending", "Confirmed", "In-Progress"] },
    }),
  ]);

  res.json({
    success: true,
    data: {
      totals: result.totals[0] || {
        totalAppointments: 0, completed: 0, cancelled: 0, revenue: 0,
        avgRating: 0, ratingCount: 0, uniquePatients: 0,
      },
      monthly: result.monthly.slice(-12),
      byStatus: result.byStatus,
      byMode: result.byMode,
      recentReviews: result.recentReviews,
      openSlots,
      todayQueue,
      profileStatus: doctor?.verificationStatus || "missing",
    },
  });
}
