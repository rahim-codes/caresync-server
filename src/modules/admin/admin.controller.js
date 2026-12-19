import {
  appointments,
  departments,
  doctors,
  payments,
  slots,
  tickets,
  users,
} from "../../config/collections.js";
import { ApiError } from "../../utils/apiError.js";
import { escapeRegex, idQuery, pagination, toObjectId } from "../../utils/helpers.js";
import { STATUSES } from "../appointments/appointments.controller.js";

const page = (total, p) => ({ ...p, total, totalPages: Math.max(1, Math.ceil(total / p.limit)) });

// ---- Doctor verification & management -------------------------------------

// GET /api/admin/doctors?status=pending|approved|rejected&q=
export async function listDoctors(req, res) {
  const p = pagination(req.query, 12, 100);
  const filter = {};
  if (["pending", "approved", "rejected"].includes(req.query.status)) filter.verificationStatus = req.query.status;
  if (req.query.q?.trim()) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), "i");
    filter.$or = [{ name: rx }, { email: rx }, { registrationNo: rx }, { clinic: rx }];
  }
  const [data, total, counts] = await Promise.all([
    doctors().find(filter).sort({ verificationStatus: -1, createdAt: -1 }).skip(p.skip).limit(p.limit).toArray(),
    doctors().countDocuments(filter),
    doctors().aggregate([{ $group: { _id: "$verificationStatus", count: { $sum: 1 } } }]).toArray(),
  ]);
  res.json({
    success: true,
    data,
    meta: { ...page(total, { page: p.page, limit: p.limit }), counts: Object.fromEntries(counts.map((c) => [c._id, c.count])) },
  });
}

async function findDoctor(id) {
  const doctor = await doctors().findOne({ _id: toObjectId(id, "doctor id") });
  if (!doctor) throw new ApiError(404, "Doctor not found");
  return doctor;
}

// PATCH /api/admin/doctors/:id/verification { status: approved|rejected, note }
export async function setVerification(req, res) {
  const doctor = await findDoctor(req.params.id);
  const { status } = req.body || {};
  if (!["approved", "rejected"].includes(status)) throw new ApiError(400, "Status must be approved or rejected");
  const note = String(req.body?.note || "").trim().slice(0, 500);
  if (status === "rejected" && !note) throw new ApiError(400, "Add a note explaining what the doctor must fix");

  const updated = await doctors().findOneAndUpdate(
    { _id: doctor._id },
    {
      $set: {
        verificationStatus: status,
        verificationNote: status === "rejected" ? note : "",
        isVerified: status === "approved",
        verifiedAt: status === "approved" ? new Date() : null,
        verifiedBy: req.user.id,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );
  res.json({ success: true, message: `${doctor.name} ${status}`, data: updated });
}

// PATCH /api/admin/doctors/:id/badge { isVerified }
export async function toggleBadge(req, res) {
  const doctor = await findDoctor(req.params.id);
  if (doctor.verificationStatus !== "approved") throw new ApiError(400, "Approve the doctor before granting a badge");
  const isVerified = Boolean(req.body?.isVerified);
  const updated = await doctors().findOneAndUpdate(
    { _id: doctor._id },
    { $set: { isVerified, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  res.json({ success: true, message: isVerified ? "Verification badge granted" : "Verification badge removed", data: updated });
}

// PATCH /api/admin/doctors/:id/suspension { isSuspended }
export async function setDoctorSuspension(req, res) {
  const doctor = await findDoctor(req.params.id);
  const isSuspended = Boolean(req.body?.isSuspended);
  const updated = await doctors().findOneAndUpdate(
    { _id: doctor._id },
    { $set: { isSuspended, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  await users().updateOne({ _id: idQuery(doctor.userId) }, { $set: { status: isSuspended ? "suspended" : "active" } });
  res.json({ success: true, message: isSuspended ? `${doctor.name} suspended` : `${doctor.name} reactivated`, data: updated });
}

// ---- Users & roles ---------------------------------------------------------

// GET /api/admin/users?role=&status=&q=
export async function listUsers(req, res) {
  const p = pagination(req.query, 15, 100);
  const filter = {};
  if (["admin", "operator", "patient"].includes(req.query.role)) filter.role = req.query.role;
  if (["active", "suspended"].includes(req.query.status)) {
    filter.status = req.query.status === "active" ? { $ne: "suspended" } : "suspended";
  }
  if (req.query.q?.trim()) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), "i");
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [data, total] = await Promise.all([
    users()
      .find(filter, { projection: { name: 1, email: 1, image: 1, role: 1, status: 1, phone: 1, createdAt: 1 } })
      .sort({ createdAt: -1 })
      .skip(p.skip)
      .limit(p.limit)
      .toArray(),
    users().countDocuments(filter),
  ]);
  res.json({ success: true, data, meta: page(total, { page: p.page, limit: p.limit }) });
}

async function findOtherUser(req) {
  if (req.params.id === req.user.id) throw new ApiError(400, "You cannot change your own account here");
  const user = await users().findOne({ _id: idQuery(req.params.id) });
  if (!user) throw new ApiError(404, "User not found");
  return user;
}

// PATCH /api/admin/users/:id/role { role }
export async function setUserRole(req, res) {
  const user = await findOtherUser(req);
  const { role } = req.body || {};
  if (!["admin", "operator", "patient"].includes(role)) throw new ApiError(400, "Invalid role");
  await users().updateOne({ _id: user._id }, { $set: { role, updatedAt: new Date() } });
  res.json({ success: true, message: `${user.name} is now ${role === "operator" ? "a Doctor/Operator" : `a${role === "admin" ? "n" : ""} ${role}`}` });
}

// PATCH /api/admin/users/:id/status { status: active|suspended }
export async function setUserStatus(req, res) {
  const user = await findOtherUser(req);
  const { status } = req.body || {};
  if (!["active", "suspended"].includes(status)) throw new ApiError(400, "Invalid status");
  await users().updateOne({ _id: user._id }, { $set: { status, updatedAt: new Date() } });
  await doctors().updateOne({ userId: String(user._id) }, { $set: { isSuspended: status === "suspended" } });
  res.json({ success: true, message: status === "suspended" ? `${user.name} suspended` : `${user.name} reactivated` });
}

// ---- Bookings & transactions -----------------------------------------------

// GET /api/admin/appointments?status=&q=
export async function listAppointments(req, res) {
  const p = pagination(req.query, 15, 100);
  const filter = {};
  if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
  if (req.query.q?.trim()) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), "i");
    filter.$or = [{ patientName: rx }, { doctorName: rx }, { department: rx }];
  }
  const [data, total] = await Promise.all([
    appointments().find(filter).sort({ date: -1, startTime: -1 }).skip(p.skip).limit(p.limit).toArray(),
    appointments().countDocuments(filter),
  ]);
  res.json({ success: true, data, meta: page(total, { page: p.page, limit: p.limit }) });
}

// GET /api/admin/transactions?status=&q=
export async function listTransactions(req, res) {
  const p = pagination(req.query, 15, 100);
  const filter = {};
  if (["Paid", "Unpaid", "Failed", "Cancelled", "Refunded"].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.q?.trim()) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), "i");
    filter.$or = [{ transactionId: rx }, { patientName: rx }, { doctorName: rx }, { patientEmail: rx }];
  }
  const [data, total, summary] = await Promise.all([
    payments().find(filter).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).toArray(),
    payments().countDocuments(filter),
    payments()
      .aggregate([
        { $group: { _id: "$status", count: { $sum: 1 }, amount: { $sum: "$amount" } } },
        { $project: { _id: 0, status: "$_id", count: 1, amount: 1 } },
      ])
      .toArray(),
  ]);
  res.json({ success: true, data, meta: { ...page(total, { page: p.page, limit: p.limit }), summary } });
}

// ---- Global analytics --------------------------------------------------------

// GET /api/admin/analytics
export async function globalAnalytics(_req, res) {
  const [revenue, usersByRole, apptStats, topSpecialties, topDoctors, pendingDoctors, openTickets] =
    await Promise.all([
      payments()
        .aggregate([
          { $match: { status: "Paid" } },
          {
            $facet: {
              total: [{ $group: { _id: null, amount: { $sum: "$amount" }, count: { $sum: 1 } } }],
              monthly: [
                { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } }, revenue: { $sum: "$amount" } } },
                { $project: { _id: 0, month: "$_id", revenue: 1 } },
                { $sort: { month: 1 } },
              ],
            },
          },
        ])
        .toArray(),
      users().aggregate([{ $group: { _id: { $ifNull: ["$role", "patient"] }, count: { $sum: 1 } } }]).toArray(),
      appointments()
        .aggregate([
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              active: { $sum: { $cond: [{ $in: ["$status", ["Confirmed", "In-Progress"]] }, 1, 0] } },
              completed: { $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] } },
            },
          },
        ])
        .toArray(),
      appointments()
        .aggregate([
          { $match: { status: { $ne: "Cancelled" } } },
          { $group: { _id: "$department", appointments: { $sum: 1 }, revenue: { $sum: { $cond: [{ $eq: ["$paymentStatus", "Paid"] }, "$fee", 0] } } } },
          { $project: { _id: 0, department: "$_id", appointments: 1, revenue: 1 } },
          { $sort: { appointments: -1 } },
          { $limit: 6 },
        ])
        .toArray(),
      doctors()
        .find({ verificationStatus: "approved" }, { projection: { name: 1, department: 1, rating: 1, reviewCount: 1, image: 1 } })
        .sort({ rating: -1, reviewCount: -1 })
        .limit(5)
        .toArray(),
      doctors().countDocuments({ verificationStatus: "pending" }),
      tickets().countDocuments({ status: "Open" }),
    ]);

  const roleMap = Object.fromEntries(usersByRole.map((r) => [r._id, r.count]));
  res.json({
    success: true,
    data: {
      totalRevenue: revenue[0]?.total[0]?.amount || 0,
      paidTransactions: revenue[0]?.total[0]?.count || 0,
      monthlyRevenue: (revenue[0]?.monthly || []).slice(-12),
      users: {
        total: usersByRole.reduce((s, r) => s + r.count, 0),
        patients: roleMap.patient || 0,
        operators: roleMap.operator || 0,
        admins: roleMap.admin || 0,
      },
      appointments: apptStats[0] || { total: 0, active: 0, completed: 0 },
      topSpecialties,
      topDoctors,
      pendingDoctors,
      openTickets,
    },
  });
}

// ---- Departments -------------------------------------------------------------

const ICONS = ["HeartPulse", "Brain", "Baby", "Sparkles", "Bone", "Stethoscope", "Ear", "Eye", "Smile", "Activity", "Pill", "Microscope"];

function departmentInput(body) {
  const name = String(body?.name || "").trim();
  const description = String(body?.description || "").trim();
  if (name.length < 3 || name.length > 40) throw new ApiError(400, "Name must be 3–40 characters");
  if (description.length < 10) throw new ApiError(400, "Add a short description");
  return {
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
    description: description.slice(0, 300),
    icon: ICONS.includes(body?.icon) ? body.icon : "Stethoscope",
    conditions: (Array.isArray(body?.conditions) ? body.conditions : String(body?.conditions || "").split(","))
      .map((c) => String(c).trim())
      .filter(Boolean)
      .slice(0, 10),
  };
}

export async function createDepartment(req, res) {
  const input = departmentInput(req.body);
  if (await departments().findOne({ slug: input.slug })) throw new ApiError(409, "A department with this name exists");
  const doc = { ...input, createdAt: new Date(), updatedAt: new Date() };
  const { insertedId } = await departments().insertOne(doc);
  res.status(201).json({ success: true, message: "Department created", data: { ...doc, _id: insertedId } });
}

export async function updateDepartment(req, res) {
  const id = toObjectId(req.params.id, "department id");
  const existing = await departments().findOne({ _id: id });
  if (!existing) throw new ApiError(404, "Department not found");
  const input = departmentInput(req.body);
  const clash = await departments().findOne({ slug: input.slug, _id: { $ne: id } });
  if (clash) throw new ApiError(409, "A department with this name exists");
  const updated = await departments().findOneAndUpdate(
    { _id: id },
    { $set: { ...input, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (existing.name !== input.name) {
    // Keep doctors, slots and appointments pointing at the renamed department.
    await Promise.all([
      doctors().updateMany({ department: existing.name }, { $set: { department: input.name } }),
      slots().updateMany({ department: existing.name }, { $set: { department: input.name } }),
      appointments().updateMany({ department: existing.name }, { $set: { department: input.name } }),
    ]);
  }
  res.json({ success: true, message: "Department updated", data: updated });
}

export async function deleteDepartment(req, res) {
  const id = toObjectId(req.params.id, "department id");
  const existing = await departments().findOne({ _id: id });
  if (!existing) throw new ApiError(404, "Department not found");
  const inUse = await doctors().countDocuments({ department: existing.name });
  if (inUse) throw new ApiError(409, `${inUse} doctor(s) are listed under ${existing.name}. Move them first.`);
  await departments().deleteOne({ _id: id });
  res.json({ success: true, message: "Department removed" });
}

// ---- Support tickets ---------------------------------------------------------

export async function listTickets(req, res) {
  const filter = ["Open", "Resolved"].includes(req.query.status) ? { status: req.query.status } : {};
  const data = await tickets().find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  res.json({ success: true, data });
}

export async function resolveTicket(req, res) {
  const status = req.body?.status === "Open" ? "Open" : "Resolved";
  const updated = await tickets().findOneAndUpdate(
    { _id: toObjectId(req.params.id, "ticket id") },
    { $set: { status, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!updated) throw new ApiError(404, "Ticket not found");
  res.json({ success: true, message: `Ticket ${updated.ticketNo} marked ${status.toLowerCase()}`, data: updated });
}
