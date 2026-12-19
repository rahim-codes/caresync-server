import { doctors, slots } from "../../config/collections.js";
import { ApiError } from "../../utils/apiError.js";
import { DATE_RE, TIME_RE, toObjectId, todayDhaka } from "../../utils/helpers.js";

const MODES = ["In-Person", "Online"];

async function requireApprovedDoctor(userId) {
  const doctor = await doctors().findOne({ userId });
  if (!doctor) {
    throw new ApiError(403, "Complete your professional profile before creating slots.");
  }
  if (doctor.verificationStatus !== "approved") {
    throw new ApiError(403, "Your profile is awaiting admin verification. Slots open after approval.");
  }
  if (doctor.isSuspended) throw new ApiError(403, "Your listing is suspended.");
  return doctor;
}

function validateSlot(body, doctor) {
  const { date, startTime, endTime, mode } = body || {};
  const fee = body?.fee === undefined || body?.fee === "" ? doctor.fee : Number(body.fee);

  if (!DATE_RE.test(date || "")) throw new ApiError(400, "Date must be in YYYY-MM-DD format");
  if (!TIME_RE.test(startTime || "") || !TIME_RE.test(endTime || ""))
    throw new ApiError(400, "Start and end time must be in HH:mm format");
  if (startTime >= endTime) throw new ApiError(400, "End time must be after start time");

  const minutes =
    (Number(endTime.slice(0, 2)) * 60 + Number(endTime.slice(3))) -
    (Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3)));
  if (minutes < 10 || minutes > 180)
    throw new ApiError(400, "A consultation slot must be between 10 and 180 minutes");

  if (date < todayDhaka()) throw new ApiError(400, "You cannot create a slot in the past");
  if (!MODES.includes(mode)) throw new ApiError(400, "Mode must be In-Person or Online");
  if (!doctor.consultationModes?.includes(mode))
    throw new ApiError(400, `${mode} consultations are not enabled on your profile`);
  if (!Number.isFinite(fee) || fee < 100 || fee > 20000)
    throw new ApiError(400, "Consultation fee must be between 100 and 20,000 BDT");

  return { date, startTime, endTime, mode, fee };
}

/**
 * Two slots overlap when one starts before the other ends and ends after the
 * other starts. HH:mm strings compare correctly as text.
 */
async function assertNoOverlap(doctorId, { date, startTime, endTime }, excludeId) {
  const clash = await slots().findOne({
    doctorId,
    date,
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  });
  if (clash) {
    throw new ApiError(
      409,
      `This time overlaps your existing slot ${clash.startTime}–${clash.endTime} on ${clash.date}`
    );
  }
}

// GET /api/slots — the operator's own slots (upcoming by default).
export async function listMySlots(req, res) {
  const doctor = await doctors().findOne({ userId: req.user.id });
  if (!doctor) return res.json({ success: true, data: [] });

  const filter = { doctorId: doctor._id };
  if (req.query.scope !== "all") filter.date = { $gte: todayDhaka() };
  const data = await slots().find(filter).sort({ date: 1, startTime: 1 }).limit(300).toArray();
  res.json({ success: true, data });
}

// POST /api/slots — doctor id, name and clinic come from the session token.
export async function createSlot(req, res) {
  const doctor = await requireApprovedDoctor(req.user.id);
  const input = validateSlot(req.body, doctor);
  await assertNoOverlap(doctor._id, input);

  const doc = {
    ...input,
    doctorId: doctor._id,
    doctorUserId: req.user.id,
    doctorName: doctor.name,
    clinic: doctor.clinic,
    department: doctor.department,
    isBooked: false,
    heldUntil: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const { insertedId } = await slots().insertOne(doc);
  res.status(201).json({ success: true, message: "Slot created", data: { ...doc, _id: insertedId } });
}

async function findOwnEditableSlot(req) {
  const doctor = await requireApprovedDoctor(req.user.id);
  const slot = await slots().findOne({ _id: toObjectId(req.params.id, "slot id"), doctorId: doctor._id });
  if (!slot) throw new ApiError(404, "Slot not found");
  if (slot.isBooked) throw new ApiError(409, "This slot is already booked by a patient and cannot be changed");
  if (slot.heldUntil && slot.heldUntil > new Date())
    throw new ApiError(409, "A patient is completing payment for this slot. Try again in a few minutes.");
  return { doctor, slot };
}

// PATCH /api/slots/:id
export async function updateSlot(req, res) {
  const { doctor, slot } = await findOwnEditableSlot(req);
  const input = validateSlot({ ...slot, ...req.body }, doctor);
  await assertNoOverlap(doctor._id, input, slot._id);

  const updated = await slots().findOneAndUpdate(
    { _id: slot._id, isBooked: false },
    { $set: { ...input, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!updated) throw new ApiError(409, "This slot was just booked and can no longer be changed");
  res.json({ success: true, message: "Slot updated", data: updated });
}

// DELETE /api/slots/:id
export async function deleteSlot(req, res) {
  const { slot } = await findOwnEditableSlot(req);
  const { deletedCount } = await slots().deleteOne({ _id: slot._id, isBooked: false });
  if (!deletedCount) throw new ApiError(409, "This slot was just booked and can no longer be removed");
  res.json({ success: true, message: "Slot removed" });
}
