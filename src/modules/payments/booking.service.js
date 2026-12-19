import { appointments, payments, slots } from "../../config/collections.js";
import { getStripe, stripeEnabled } from "./stripe.js";

// Statuses that mean a time slot is taken for good.
export const OCCUPYING = ["Confirmed", "In-Progress", "Completed"];

export function releaseHold(slotId, patientId) {
  return slots().updateOne(
    { _id: slotId, isBooked: false, ...(patientId ? { heldBy: patientId } : {}) },
    { $set: { heldUntil: null, heldBy: null } }
  );
}

/**
 * Challenge 2 — before a booking is saved as Confirmed, make sure the same
 * doctor, date and start time is not already held by a Confirmed booking.
 */
export function findCollision({ doctorId, date, startTime, excludeId }) {
  return appointments().findOne({
    doctorId,
    date,
    startTime,
    status: { $in: OCCUPYING },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  });
}

async function refund(payment) {
  if (stripeEnabled() && payment?.paymentIntentId?.startsWith("pi_")) {
    await getStripe().refunds.create({ payment_intent: payment.paymentIntentId });
  }
}

/**
 * Marks a paid Stripe session as a confirmed booking. Idempotent: safe to run
 * from both the browser return and the webhook.
 * Returns { ok, appointment, reason }.
 */
export async function finalizePaidSession(session) {
  const payment = await payments().findOne({ transactionId: session.id });
  if (!payment) return { ok: false, reason: "Payment record not found" };
  const appt = await appointments().findOne({ _id: payment.appointmentId });
  if (!appt) return { ok: false, reason: "Appointment not found" };

  if (payment.status === "Paid") return { ok: true, appointment: appt };
  if (payment.status === "Refunded") {
    return { ok: false, appointment: appt, reason: "This slot was taken by another patient; your payment was refunded." };
  }

  const now = new Date();
  const paymentIntentId =
    typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;

  const collision = await findCollision({
    doctorId: appt.doctorId,
    date: appt.date,
    startTime: appt.startTime,
    excludeId: appt._id,
  });

  // Atomically claim the slot; fails if someone else already booked it.
  const claimed = collision
    ? { matchedCount: 0 }
    : await slots().updateOne(
        { _id: appt.slotId, $or: [{ isBooked: false }, { appointmentId: appt._id }] },
        { $set: { isBooked: true, appointmentId: appt._id, bookedBy: appt.patientId, heldUntil: null, heldBy: null } }
      );

  if (!claimed.matchedCount) {
    await refund({ paymentIntentId });
    await payments().updateOne(
      { _id: payment._id },
      { $set: { status: "Refunded", paymentIntentId, refundedAt: now, note: "Slot already booked" } }
    );
    await appointments().updateOne(
      { _id: appt._id },
      { $set: { status: "Cancelled", paymentStatus: "Refunded", cancelReason: "Slot already booked", updatedAt: now } }
    );
    return { ok: false, appointment: appt, reason: "This slot was just booked by another patient. Your payment has been refunded." };
  }

  const set = {
    status: "Confirmed",
    paymentStatus: "Paid",
    transactionId: session.id,
    paidAt: now,
    updatedAt: now,
  };
  if (appt.mode === "Online") set.meetingLink = `https://meet.jit.si/CareSync-${appt._id}`;
  await appointments().updateOne({ _id: appt._id }, { $set: set });
  await payments().updateOne(
    { _id: payment._id },
    {
      $set: {
        status: "Paid",
        paymentIntentId,
        paidAt: now,
        cardBrand: session.payment_method_types?.[0] || "card",
        amountReceived: (session.amount_total ?? payment.amount * 100) / 100,
      },
    }
  );
  return { ok: true, appointment: { ...appt, ...set } };
}

export { refund };
