/**
 * Seeds CareSync with realistic demo data.
 *
 *   1. Start the Next.js client (it hosts BetterAuth): cd ../caresync-client && npm run dev
 *   2. npm run seed
 *
 * Accounts are created through BetterAuth's real sign-up endpoint so passwords
 * are hashed exactly as in production. Re-running is safe: existing accounts
 * are reused and every record tagged `seed: true` is regenerated.
 */
import { closeDB, connectDB } from "../config/db.js";
import {
  appointments,
  doctors,
  ensureIndexes,
  favorites,
  payments,
  slots,
  tickets,
  users,
} from "../config/collections.js";
import { clientUrl } from "../config/env.js";
import { seedDefaultDepartments } from "../modules/departments/departments.controller.js";
import { todayDhaka } from "../utils/helpers.js";
import {
  ADMIN,
  DOCTOR_PASSWORD,
  DOCTORS,
  PATIENT_PASSWORD,
  PATIENTS,
  PENDING_DOCTORS,
  PRESCRIPTIONS,
  REVIEWS,
  SYMPTOMS,
  TICKETS,
} from "./seed.data.js";

// Deterministic PRNG so every run produces the same dataset.
let state = 20261219;
const rand = () => ((state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (list) => list[Math.floor(rand() * list.length)];
const chance = (p) => rand() < p;
const hex = (n) => Array.from({ length: n }, () => Math.floor(rand() * 16).toString(16)).join("");

const addDays = (date, n) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const at = (date, time) => new Date(`${date}T${time}:00+06:00`);
const plus20 = (t) => {
  const m = Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) + 20;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

const MORNING = ["10:00", "10:20", "10:40", "11:00", "11:20", "11:40"];
const EVENING = ["17:00", "17:20", "17:40", "18:00", "18:20", "18:40", "19:00", "19:20"];
const LICENCE = `${clientUrl}/docs/sample-licence.svg`;

async function ensureUser({ name, email, password, image, phone }, role) {
  let user = await users().findOne({ email });
  if (!user) {
    const res = await fetch(`${clientUrl}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: clientUrl },
      body: JSON.stringify({ name, email, password, image, role: role === "operator" ? "operator" : "patient" }),
    });
    if (!res.ok) throw new Error(`Sign-up failed for ${email}: ${res.status} ${await res.text()}`);
    user = await users().findOne({ email });
  }
  await users().updateOne(
    { _id: user._id },
    { $set: { name, image, role, status: "active", phone: phone || user.phone || "", emailVerified: true, seed: true } }
  );
  return { id: String(user._id), name, email, image, phone: phone || "", role };
}

async function main() {
  try {
    const ping = await fetch(`${clientUrl}/api/auth/ok`);
    if (!ping.ok) throw new Error(String(ping.status));
  } catch {
    console.error(`\nCannot reach BetterAuth at ${clientUrl}. Start the client first (npm run dev in caresync-client).\n`);
    process.exit(1);
  }

  await connectDB();
  await ensureIndexes();
  await seedDefaultDepartments();

  console.log("Creating accounts...");
  const admin = await ensureUser(ADMIN, "admin");
  const patients = [];
  for (const p of PATIENTS) patients.push(await ensureUser({ ...p, password: PATIENT_PASSWORD }, "patient"));

  // Clear previously seeded operational data.
  await Promise.all([
    slots().deleteMany({ seed: true }),
    appointments().deleteMany({ seed: true }),
    payments().deleteMany({ seed: true }),
    favorites().deleteMany({ seed: true }),
    tickets().deleteMany({ seed: true }),
  ]);

  const now = new Date();
  const doctorDocs = [];
  for (const d of [...DOCTORS, ...PENDING_DOCTORS]) {
    const user = await ensureUser({ ...d, password: DOCTOR_PASSWORD }, "operator");
    const { email, rating, verificationStatus = "approved", verificationNote = "", ...profile } = d;
    const doc = await doctors().findOneAndUpdate(
      { userId: user.id },
      {
        $set: {
          ...profile,
          email,
          userId: user.id,
          licenseDocUrl: LICENCE,
          verificationStatus,
          verificationNote,
          isVerified: verificationStatus === "approved",
          isSuspended: false,
          rating: rating || 0,
          reviewCount: 0,
          seed: true,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: new Date(now.getTime() - 200 * 86400000) },
      },
      { upsert: true, returnDocument: "after" }
    );
    if (verificationStatus === "approved") doctorDocs.push(doc);
  }
  console.log(`  ${doctorDocs.length} verified doctors, ${PENDING_DOCTORS.length} applications in review`);

  const today = todayDhaka();
  const used = new Set();
  const slotDocs = [];
  const apptDocs = [];
  const paymentDocs = [];

  const makeSlot = (doctor, date, startTime, mode) => {
    const key = `${doctor._id}|${date}|${startTime}`;
    if (used.has(key)) return null;
    used.add(key);
    const slot = {
      _id: undefined,
      doctorId: doctor._id,
      doctorUserId: doctor.userId,
      doctorName: doctor.name,
      clinic: doctor.clinic,
      department: doctor.department,
      date,
      startTime,
      endTime: plus20(startTime),
      fee: doctor.fee,
      mode: mode || pick(doctor.consultationModes),
      isBooked: false,
      heldUntil: null,
      heldBy: null,
      seed: true,
      createdAt: new Date(at(date, startTime).getTime() - 10 * 86400000),
      updatedAt: now,
    };
    slotDocs.push(slot);
    return slot;
  };

  const book = (doctor, slot, patient, status, { review, prescribe = true } = {}) => {
    const created = new Date(slot.createdAt.getTime() + 86400000);
    const paid = status !== "Pending";
    const appt = {
      patientId: patient.id,
      patientName: patient.name,
      patientEmail: patient.email,
      patientPhone: patient.phone,
      doctorId: doctor._id,
      doctorUserId: doctor.userId,
      doctorName: doctor.name,
      doctorImage: doctor.image,
      registrationNo: doctor.registrationNo,
      department: doctor.department,
      clinic: doctor.clinic,
      slotDoc: slot,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      mode: slot.mode,
      fee: slot.fee,
      symptoms: pick(SYMPTOMS[doctor.department] || SYMPTOMS["General Medicine"]),
      status,
      paymentStatus: status === "Cancelled" ? "Refunded" : paid ? "Paid" : "Unpaid",
      seed: true,
      createdAt: created,
      updatedAt: now,
    };
    if (paid) {
      appt.transactionId = `cs_test_seed_${hex(24)}`;
      appt.paidAt = new Date(created.getTime() + 5 * 60000);
      paymentDocs.push({
        transactionId: appt.transactionId,
        apptRef: appt,
        patientId: patient.id,
        patientName: patient.name,
        patientEmail: patient.email,
        doctorId: doctor._id,
        doctorUserId: doctor.userId,
        doctorName: doctor.name,
        registrationNo: doctor.registrationNo,
        department: doctor.department,
        amount: slot.fee,
        amountReceived: slot.fee,
        currency: "BDT",
        gateway: "Stripe",
        status: status === "Cancelled" ? "Refunded" : "Paid",
        // Not a real Stripe id, so cancellations never call the Stripe refund API.
        paymentIntentId: `seed_pi_${hex(20)}`,
        cardBrand: "card",
        seed: true,
        createdAt: created,
        paidAt: appt.paidAt,
        ...(status === "Cancelled" ? { refundedAt: new Date(created.getTime() + 2 * 86400000) } : {}),
      });
    }
    if (status !== "Cancelled" && status !== "Pending") slot.isBooked = true;
    if (status === "Pending") slot.heldUntil = null;
    if (status === "Cancelled") {
      appt.cancelledAt = new Date(created.getTime() + 2 * 86400000);
      appt.cancelReason = "Cancelled by patient";
    }
    if (slot.mode === "Online" && ["Confirmed", "In-Progress", "Completed"].includes(status)) appt.meetingLink = "pending";
    if (status === "Completed" || status === "In-Progress") appt.attended = true;
    if (status === "Completed") {
      appt.completedAt = at(slot.date, slot.endTime);
      if (prescribe) {
        const rx = PRESCRIPTIONS[doctor.department];
        appt.prescription = { ...rx, followUpDate: addDays(slot.date, 30), issuedAt: appt.completedAt };
        appt.notes = {
          text: `Patient seen for: ${appt.symptoms} Examination and history reviewed. Plan discussed and patient agreed.`,
          attachmentUrl: "",
          updatedAt: appt.completedAt,
        };
      }
      if (review) {
        appt.review = { rating: review[0], comment: review[1], createdAt: new Date(appt.completedAt.getTime() + 86400000) };
      }
    }
    apptDocs.push(appt);
    return appt;
  };

  // --- History: ~6 months of past consultations --------------------------------
  for (const doctor of doctorDocs) {
    const count = 6 + Math.floor(rand() * 7);
    for (let i = 0; i < count; i++) {
      const date = addDays(today, -(3 + Math.floor(rand() * 175)));
      const slot = makeSlot(doctor, date, pick(rand() < 0.5 ? MORNING : EVENING));
      if (!slot) continue;
      const status = chance(0.1) ? "Cancelled" : "Completed";
      book(doctor, slot, pick(patients), status, { review: chance(0.75) ? pick(REVIEWS) : null });
    }
  }

  // --- Upcoming open slots (next 14 days) -------------------------------------
  for (const doctor of doctorDocs) {
    const times = rand() < 0.5 ? MORNING : EVENING;
    for (let day = 0; day <= 14; day++) {
      if (day > 0 && !chance(0.45)) continue;
      const count = 3 + Math.floor(rand() * 3);
      for (const t of times.slice(0, count)) makeSlot(doctor, addDays(today, day), t);
    }
  }

  // --- Demo scenario: the main patient and the main doctor ----------------------
  const [rafiq, sumaiya, abdullah, nadia] = patients;
  const tahmina = doctorDocs.find((d) => d.email === "doctor@caresync.com");
  const habib = doctorDocs.find((d) => d.department === "General Medicine");
  const ayesha = doctorDocs.find((d) => d.department === "Dermatology");
  const nusrat = doctorDocs.find((d) => d.department === "Neurology");

  // Today's queue for the demo doctor.
  const todayQueue = [
    [sumaiya, "In-Progress", "17:00", "In-Person"],
    [abdullah, "Confirmed", "17:20", "Online"],
    [rafiq, "Confirmed", "17:40", "Online"],
    [nadia, "Confirmed", "18:00", "In-Person"],
  ];
  for (const [patient, status, time, mode] of todayQueue) {
    const slot = makeSlot(tahmina, today, time, mode) || slotDocs.find((s) => s.doctorId === tahmina._id && s.date === today && s.startTime === time);
    slot.mode = mode;
    book(tahmina, slot, patient, status);
  }

  // Demo patient: an upcoming paid visit, an unpaid booking, and history to review.
  const upcoming = makeSlot(ayesha, addDays(today, 3), "11:00", "Online");
  if (upcoming) book(ayesha, upcoming, rafiq, "Confirmed");
  const unpaid = makeSlot(habib, addDays(today, 5), "10:40", "Online");
  if (unpaid) book(habib, unpaid, rafiq, "Pending");
  for (const [doctor, back, review] of [
    [tahmina, 40, REVIEWS[1]],
    [nusrat, 75, REVIEWS[11]],
    [habib, 12, null], // completed and not yet reviewed: lets you try the review flow
  ]) {
    const slot = makeSlot(doctor, addDays(today, -back), "17:20", doctor.consultationModes[0]);
    if (slot) book(doctor, slot, rafiq, "Completed", { review });
  }

  // --- Write everything --------------------------------------------------------
  const slotResult = await slots().insertMany(slotDocs.map(({ _id, ...s }) => s));
  slotDocs.forEach((s, i) => (s._id = slotResult.insertedIds[i]));

  const apptResult = await appointments().insertMany(
    apptDocs.map(({ slotDoc, ...a }) => ({ ...a, slotId: slotDoc._id }))
  );
  apptDocs.forEach((a, i) => (a._id = apptResult.insertedIds[i]));

  // Back-link booked slots and generate meeting links now that ids exist.
  await Promise.all(
    apptDocs.flatMap((a) => {
      const ops = [];
      if (a.slotDoc.isBooked) {
        ops.push(slots().updateOne({ _id: a.slotDoc._id }, { $set: { appointmentId: a._id, bookedBy: a.patientId } }));
      }
      if (a.meetingLink) {
        ops.push(appointments().updateOne({ _id: a._id }, { $set: { meetingLink: `https://meet.jit.si/CareSync-${a._id}` } }));
      }
      return ops;
    })
  );

  if (paymentDocs.length) {
    await payments().insertMany(paymentDocs.map(({ apptRef, ...p }) => ({ ...p, appointmentId: apptRef._id })));
  }

  // Ratings from the seeded reviews.
  const ratings = await appointments()
    .aggregate([
      { $match: { "review.rating": { $exists: true } } },
      { $group: { _id: "$doctorId", rating: { $avg: "$review.rating" }, reviewCount: { $sum: 1 } } },
    ])
    .toArray();
  await Promise.all(
    ratings.map((r) =>
      doctors().updateOne({ _id: r._id }, { $set: { rating: Math.round(r.rating * 10) / 10, reviewCount: r.reviewCount } })
    )
  );

  await favorites().insertMany(
    [tahmina, ayesha, nusrat].map((d, i) => ({
      patientId: rafiq.id,
      doctorId: d._id,
      seed: true,
      createdAt: new Date(now.getTime() - i * 86400000),
    }))
  );

  await tickets().insertMany(
    TICKETS.map((t, i) => ({
      ...t,
      ticketNo: `CS-${today.slice(2).replace(/-/g, "")}-${1001 + i}`,
      seed: true,
      createdAt: new Date(now.getTime() - (i + 1) * 3600000 * 7),
      updatedAt: now,
    }))
  );

  console.log(
    `  ${slotDocs.length} slots, ${apptDocs.length} appointments, ${paymentDocs.length} payments, ${TICKETS.length} support tickets`
  );
  console.log(`
Seed complete. Test accounts:
  Admin            ${admin.email} / ${ADMIN.password}
  Doctor/Operator  doctor@caresync.com / ${DOCTOR_PASSWORD}   (all doctors share this password)
  Patient          patient@caresync.com / ${PATIENT_PASSWORD}  (all patients share this password)
`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(() => closeDB());
