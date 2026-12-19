import { appointments, doctors, payments, slots } from "../../config/collections.js";
import { clientUrl, stripeConfig } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import { pagination, toObjectId, todayDhaka } from "../../utils/helpers.js";
import { finalizePaidSession, findCollision, releaseHold } from "./booking.service.js";
import { getStripe } from "./stripe.js";

const HOLD_MINUTES = 30; // Stripe Checkout sessions must live at least 30 minutes.

/**
 * POST /api/payments/checkout  { slotId, symptoms } or { appointmentId }
 * Holds the slot, creates a Pending/Unpaid appointment and a Stripe Checkout
 * session, and returns the hosted payment URL.
 */
export async function createCheckout(req, res) {
  const stripe = getStripe();
  const patient = req.user;
  let appt = null;
  let slotId;

  if (req.body?.appointmentId) {
    appt = await appointments().findOne({ _id: toObjectId(req.body.appointmentId, "appointment id"), patientId: patient.id });
    if (!appt) throw new ApiError(404, "Appointment not found");
    if (appt.paymentStatus === "Paid") throw new ApiError(400, "This appointment is already paid");
    if (appt.status !== "Pending") throw new ApiError(400, `A ${appt.status.toLowerCase()} appointment cannot be paid`);
    slotId = appt.slotId;
  } else {
    slotId = toObjectId(req.body?.slotId, "slot id");
  }

  const symptoms = String(req.body?.symptoms ?? appt?.symptoms ?? "").trim().slice(0, 1000);

  const slot = await slots().findOne({ _id: slotId });
  if (!slot) throw new ApiError(404, "This slot no longer exists");
  if (slot.date < todayDhaka()) throw new ApiError(400, "This slot is in the past");
  if (slot.isBooked) throw new ApiError(409, "This slot has already been booked. Please choose another time.");

  const doctor = await doctors().findOne({ _id: slot.doctorId });
  if (!doctor || doctor.verificationStatus !== "approved" || doctor.isSuspended) {
    throw new ApiError(400, "This specialist is not accepting bookings right now");
  }
  if (doctor.userId === patient.id) throw new ApiError(400, "You cannot book your own slot");

  const collision = await findCollision({ doctorId: slot.doctorId, date: slot.date, startTime: slot.startTime });
  if (collision) throw new ApiError(409, "This time slot is already booked. Please choose another time.");

  const now = new Date();
  const heldUntil = new Date(now.getTime() + HOLD_MINUTES * 60 * 1000);
  const held = await slots().findOneAndUpdate(
    {
      _id: slotId,
      isBooked: false,
      $or: [{ heldUntil: null }, { heldUntil: { $exists: false } }, { heldUntil: { $lt: now } }, { heldBy: patient.id }],
    },
    { $set: { heldUntil, heldBy: patient.id } },
    { returnDocument: "after" }
  );
  if (!held) throw new ApiError(409, "Another patient is completing payment for this slot. Try another time.");

  try {
    if (!appt) {
      appt = await appointments().findOne({ slotId, patientId: patient.id, status: "Pending" });
    }
    if (!appt) {
      const doc = {
        patientId: patient.id,
        patientName: patient.name,
        patientEmail: patient.email,
        patientPhone: patient.phone,
        doctorId: doctor._id,
        doctorUserId: doctor.userId,
        doctorName: doctor.name,
        doctorImage: doctor.image || "",
        registrationNo: doctor.registrationNo,
        department: doctor.department,
        clinic: doctor.clinic,
        slotId,
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        mode: slot.mode,
        fee: slot.fee,
        symptoms,
        status: "Pending",
        paymentStatus: "Unpaid",
        createdAt: now,
        updatedAt: now,
      };
      const { insertedId } = await appointments().insertOne(doc);
      appt = { ...doc, _id: insertedId };
    } else if (symptoms && symptoms !== appt.symptoms) {
      await appointments().updateOne({ _id: appt._id }, { $set: { symptoms, updatedAt: now } });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: patient.email,
      client_reference_id: String(appt._id),
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: stripeConfig.currency,
            unit_amount: Math.round(slot.fee * 100),
            product_data: {
              name: `${slot.mode} consultation with ${doctor.name}`,
              description: `${doctor.department} · ${slot.date} at ${slot.startTime} · ${doctor.clinic}`,
            },
          },
        },
      ],
      metadata: { appointmentId: String(appt._id), patientId: patient.id, slotId: String(slotId) },
      expires_at: Math.floor(heldUntil.getTime() / 1000),
      success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/payment/cancel?session_id={CHECKOUT_SESSION_ID}`,
    });

    await payments().insertOne({
      transactionId: session.id,
      appointmentId: appt._id,
      patientId: patient.id,
      patientName: patient.name,
      patientEmail: patient.email,
      doctorId: doctor._id,
      doctorUserId: doctor.userId,
      doctorName: doctor.name,
      registrationNo: doctor.registrationNo,
      department: doctor.department,
      amount: slot.fee,
      currency: stripeConfig.currency.toUpperCase(),
      gateway: "Stripe",
      status: "Unpaid",
      createdAt: now,
    });
    await appointments().updateOne({ _id: appt._id }, { $set: { transactionId: session.id } });

    res.status(201).json({ success: true, data: { url: session.url, sessionId: session.id, appointmentId: appt._id } });
  } catch (err) {
    await releaseHold(slotId, patient.id);
    if (err instanceof ApiError) throw err;
    console.error("Stripe checkout error:", err?.message);
    throw new ApiError(502, err?.raw?.message || "Could not start the payment. Please try again.");
  }
}

async function loadOwnSession(req) {
  const sessionId = String(req.body?.sessionId || "");
  if (!sessionId.startsWith("cs_")) throw new ApiError(400, "Invalid payment session");
  const payment = await payments().findOne({ transactionId: sessionId, patientId: req.user.id });
  if (!payment) throw new ApiError(404, "Payment not found");
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  return { session, payment };
}

// POST /api/payments/confirm { sessionId } — called by the /payment/success page.
export async function confirmPayment(req, res) {
  const { session } = await loadOwnSession(req);
  if (session.payment_status !== "paid") {
    throw new ApiError(402, "Payment has not been completed yet");
  }
  const result = await finalizePaidSession(session);
  if (!result.ok) throw new ApiError(409, result.reason);
  const payment = await payments().findOne({ transactionId: session.id });
  res.json({ success: true, message: "Payment confirmed", data: { appointment: result.appointment, payment } });
}

// POST /api/payments/cancel { sessionId } — patient left Stripe Checkout.
export async function cancelPayment(req, res) {
  const { session, payment } = await loadOwnSession(req);
  if (payment.status === "Paid") return res.json({ success: true, message: "Payment was already completed" });
  if (session.status === "open") {
    await getStripe().checkout.sessions.expire(session.id).catch(() => null);
  }
  const status = req.body?.reason === "failed" ? "Failed" : "Cancelled";
  await payments().updateOne({ _id: payment._id }, { $set: { status, closedAt: new Date() } });
  const appt = await appointments().findOne({ _id: payment.appointmentId });
  if (appt) await releaseHold(appt.slotId, req.user.id);
  res.json({ success: true, message: `Payment ${status.toLowerCase()}`, data: { appointmentId: payment.appointmentId } });
}

// POST /api/payments/webhook — Stripe server-to-server events (raw body).
export async function stripeWebhook(req, res) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return res.status(400).send("Webhook secret not configured");
  let event;
  try {
    event = getStripe().webhooks.constructEvent(req.body, req.headers["stripe-signature"], secret);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed" && event.data.object.payment_status === "paid") {
    await finalizePaidSession(event.data.object);
  }
  if (event.type === "checkout.session.expired") {
    const payment = await payments().findOneAndUpdate(
      { transactionId: event.data.object.id, status: "Unpaid" },
      { $set: { status: "Cancelled", closedAt: new Date() } }
    );
    const appt = payment && (await appointments().findOne({ _id: payment.appointmentId }));
    if (appt) await releaseHold(appt.slotId);
  }
  res.json({ received: true });
}

// GET /api/payments/my — the patient's transaction history.
export async function myPayments(req, res) {
  const { page, limit, skip } = pagination(req.query, 20, 100);
  const filter = { patientId: req.user.id };
  const [data, total] = await Promise.all([
    payments().find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    payments().countDocuments(filter),
  ]);
  res.json({ success: true, data, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
}

// GET /api/payments/:transactionId — receipt data (owner or admin).
export async function getReceipt(req, res) {
  const payment = await payments().findOne({ transactionId: req.params.transactionId });
  if (!payment) throw new ApiError(404, "Receipt not found");
  if (req.user.role !== "admin" && payment.patientId !== req.user.id) {
    throw new ApiError(403, "You can only view your own receipts");
  }
  const appointment = await appointments().findOne({ _id: payment.appointmentId });
  res.json({ success: true, data: { payment, appointment } });
}
