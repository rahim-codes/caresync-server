import { appointments, doctors, payments, slots } from "../../config/collections.js";
import { refund } from "../payments/booking.service.js";
import { ApiError } from "../../utils/apiError.js";
import { DATE_RE, toObjectId, todayDhaka } from "../../utils/helpers.js";

export const STATUSES = ["Pending", "Confirmed", "In-Progress", "Completed", "Cancelled"];

// Allowed progress moves an operator can make on an appointment.
const TRANSITIONS = {
  Pending: ["In-Progress"],
  Confirmed: ["In-Progress"],
  "In-Progress": ["Completed"],
  Completed: [],
  Cancelled: [],
};

// GET /api/appointments/operator — the doctor's patient queue.
export async function operatorQueue(req, res) {
  const filter = { doctorUserId: req.user.id };
  const { date, status, scope } = req.query;
  if (date && DATE_RE.test(date)) filter.date = date;
  if (status && STATUSES.includes(status)) filter.status = status;
  if (!status && scope !== "all") filter.status = { $ne: "Cancelled" };

  const data = await appointments()
    .find(filter)
    .sort({ date: 1, startTime: 1 })
    .limit(200)
    .toArray();
  res.json({ success: true, data });
}

// GET /api/appointments/patient-history/:patientId — symptom log for a patient
// the doctor is treating. Only visible when the doctor has an appointment with them.
export async function patientHistory(req, res) {
  const { patientId } = req.params;
  const linked = await appointments().findOne({ doctorUserId: req.user.id, patientId });
  if (!linked) throw new ApiError(403, "You can only view history for your own patients");

  const data = await appointments()
    .find(
      { patientId, status: { $ne: "Cancelled" } },
      {
        projection: {
          date: 1, startTime: 1, department: 1, doctorName: 1, symptoms: 1,
          status: 1, "prescription.diagnosis": 1, mode: 1,
        },
      }
    )
    .sort({ date: -1 })
    .limit(30)
    .toArray();
  res.json({ success: true, data });
}

async function ownAppointment(req) {
  const appt = await appointments().findOne({
    _id: toObjectId(req.params.id, "appointment id"),
    doctorUserId: req.user.id,
  });
  if (!appt) throw new ApiError(404, "Appointment not found");
  return appt;
}

// PATCH /api/appointments/:id/status — Pending/Confirmed -> In-Progress -> Completed
export async function updateStatus(req, res) {
  const appt = await ownAppointment(req);
  const next = req.body?.status;
  if (!TRANSITIONS[appt.status]?.includes(next)) {
    throw new ApiError(400, `Cannot move an appointment from ${appt.status} to ${next || "nothing"}`);
  }
  const set = { status: next, updatedAt: new Date() };
  if (next === "In-Progress") set.attended = true;
  if (next === "Completed") set.completedAt = new Date();

  const updated = await appointments().findOneAndUpdate(
    { _id: appt._id, status: appt.status },
    { $set: set },
    { returnDocument: "after" }
  );
  if (!updated) throw new ApiError(409, "Appointment was updated elsewhere. Refresh and try again.");
  res.json({ success: true, message: `Marked as ${next}`, data: updated });
}

// PATCH /api/appointments/:id/attendance
export async function markAttendance(req, res) {
  const appt = await ownAppointment(req);
  if (appt.status === "Cancelled") throw new ApiError(400, "Appointment is cancelled");
  const attended = Boolean(req.body?.attended);
  const updated = await appointments().findOneAndUpdate(
    { _id: appt._id },
    { $set: { attended, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  res.json({ success: true, message: attended ? "Marked present" : "Marked absent", data: updated });
}

// ---------------------------------------------------------------------------
// Patient + shared endpoints
// ---------------------------------------------------------------------------


// GET /api/appointments/my — the patient's appointments.
export async function myAppointments(req, res) {
  const filter = { patientId: req.user.id };
  if (req.query.status && STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const data = await appointments().find(filter).sort({ date: -1, startTime: -1 }).limit(200).toArray();
  res.json({ success: true, data });
}

// GET /api/appointments/:id — visible to its patient, its doctor, or an admin.
export async function getAppointment(req, res) {
  const appt = await appointments().findOne({ _id: toObjectId(req.params.id, "appointment id") });
  if (!appt) throw new ApiError(404, "Appointment not found");
  const allowed =
    req.user.role === "admin" || appt.patientId === req.user.id || appt.doctorUserId === req.user.id;
  if (!allowed) throw new ApiError(403, "You do not have access to this appointment");
  res.json({ success: true, data: appt });
}

// PATCH /api/appointments/:id/cancel — patient cancels an upcoming booking.
export async function cancelAppointment(req, res) {
  const appt = await appointments().findOne({
    _id: toObjectId(req.params.id, "appointment id"),
    patientId: req.user.id,
  });
  if (!appt) throw new ApiError(404, "Appointment not found");
  if (!["Pending", "Confirmed"].includes(appt.status)) {
    throw new ApiError(400, `A ${appt.status.toLowerCase()} appointment cannot be cancelled`);
  }
  if (appt.date < todayDhaka()) throw new ApiError(400, "Past appointments cannot be cancelled");

  const now = new Date();
  let paymentStatus = appt.paymentStatus;
  if (appt.paymentStatus === "Paid") {
    const payment = await payments().findOne({ appointmentId: appt._id, status: "Paid" });
    try {
      await refund(payment);
    } catch (err) {
      console.error("Refund failed:", err?.message);
      throw new ApiError(502, "We could not process the refund right now. Please try again shortly.");
    }
    if (payment) {
      await payments().updateOne({ _id: payment._id }, { $set: { status: "Refunded", refundedAt: now } });
    }
    paymentStatus = "Refunded";
  }

  const updated = await appointments().findOneAndUpdate(
    { _id: appt._id, status: appt.status },
    {
      $set: {
        status: "Cancelled",
        paymentStatus,
        cancelledAt: now,
        cancelReason: String(req.body?.reason || "Cancelled by patient").slice(0, 300),
        updatedAt: now,
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw new ApiError(409, "Appointment changed meanwhile. Refresh and try again.");

  // Re-open the slot for other patients.
  await slots().updateOne(
    { _id: appt.slotId },
    { $set: { isBooked: false, appointmentId: null, bookedBy: null, heldUntil: null, heldBy: null } }
  );

  res.json({
    success: true,
    message: paymentStatus === "Refunded" ? "Appointment cancelled and payment refunded" : "Appointment cancelled",
    data: updated,
  });
}

async function refreshDoctorRating(doctorId) {
  const [stats] = await appointments()
    .aggregate([
      { $match: { doctorId, "review.rating": { $exists: true } } },
      { $group: { _id: "$doctorId", rating: { $avg: "$review.rating" }, reviewCount: { $sum: 1 } } },
      { $project: { _id: 0, rating: { $round: ["$rating", 1] }, reviewCount: 1 } },
    ])
    .toArray();
  await doctors().updateOne({ _id: doctorId }, { $set: stats || { rating: 0, reviewCount: 0 } });
}

// POST /api/appointments/:id/review — rate a completed consultation.
export async function reviewAppointment(req, res) {
  const rating = Number(req.body?.rating);
  const comment = String(req.body?.comment || "").trim().slice(0, 600);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ApiError(400, "Rating must be a whole number from 1 to 5");
  }
  const appt = await appointments().findOne({
    _id: toObjectId(req.params.id, "appointment id"),
    patientId: req.user.id,
  });
  if (!appt) throw new ApiError(404, "Appointment not found");
  if (appt.status !== "Completed") throw new ApiError(400, "You can review a consultation after it is completed");
  if (appt.review) throw new ApiError(409, "You have already reviewed this consultation");

  const review = { rating, comment, createdAt: new Date() };
  await appointments().updateOne({ _id: appt._id }, { $set: { review } });
  await refreshDoctorRating(appt.doctorId);
  res.status(201).json({ success: true, message: "Thank you for your feedback", data: review });
}

// PUT /api/appointments/:id/prescription — doctor issues a digital prescription.
export async function writePrescription(req, res) {
  const appt = await ownAppointment(req);
  if (!["In-Progress", "Completed"].includes(appt.status)) {
    throw new ApiError(400, "Start the consultation before issuing a prescription");
  }
  const str = (v, max) => String(v || "").trim().slice(0, max);
  const medicines = (Array.isArray(req.body?.medicines) ? req.body.medicines : [])
    .map((m) => ({
      name: str(m?.name, 120),
      dosage: str(m?.dosage, 60),
      frequency: str(m?.frequency, 60),
      duration: str(m?.duration, 60),
    }))
    .filter((m) => m.name)
    .slice(0, 15);
  const diagnosis = str(req.body?.diagnosis, 300);
  if (!diagnosis) throw new ApiError(400, "Diagnosis is required");

  const followUp = str(req.body?.followUpDate, 10);
  const prescription = {
    diagnosis,
    medicines,
    tests: str(req.body?.tests, 500),
    advice: str(req.body?.advice, 1000),
    followUpDate: DATE_RE.test(followUp) ? followUp : "",
    issuedAt: new Date(),
  };
  const updated = await appointments().findOneAndUpdate(
    { _id: appt._id },
    { $set: { prescription, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  res.json({ success: true, message: "Prescription issued", data: updated });
}

// PUT /api/appointments/:id/notes — consultation notes with optional attachment.
export async function writeNotes(req, res) {
  const appt = await ownAppointment(req);
  if (appt.status === "Cancelled") throw new ApiError(400, "Appointment is cancelled");
  const text = String(req.body?.text || "").trim().slice(0, 4000);
  const attachmentUrl = String(req.body?.attachmentUrl || "").trim();
  if (!text) throw new ApiError(400, "Notes cannot be empty");
  if (attachmentUrl && !/^https?:\/\//.test(attachmentUrl)) throw new ApiError(400, "Attachment must be a valid URL");

  const updated = await appointments().findOneAndUpdate(
    { _id: appt._id },
    { $set: { notes: { text, attachmentUrl, updatedAt: new Date() }, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  res.json({ success: true, message: "Consultation notes saved", data: updated });
}
