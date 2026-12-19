import { appointments } from "../../config/collections.js";
import { ApiError } from "../../utils/apiError.js";
import { DATE_RE, toObjectId } from "../../utils/helpers.js";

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
