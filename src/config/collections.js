import { getDB } from "./db.js";

// BetterAuth (client side) owns the "user" collection; the API reads it to
// resolve roles and account status.
export const users = () => getDB().collection("user");
export const doctors = () => getDB().collection("doctors");
export const departments = () => getDB().collection("departments");
export const slots = () => getDB().collection("slots");
export const appointments = () => getDB().collection("appointments");
export const payments = () => getDB().collection("payments");
export const favorites = () => getDB().collection("favorites");
export const tickets = () => getDB().collection("tickets");

export async function ensureIndexes() {
  await Promise.all([
    doctors().createIndex({ userId: 1 }, { unique: true }),
    doctors().createIndex({ verificationStatus: 1, department: 1, fee: 1 }),
    departments().createIndex({ slug: 1 }, { unique: true }),
    slots().createIndex({ doctorId: 1, date: 1, startTime: 1 }),
    appointments().createIndex({ doctorId: 1, date: 1, startTime: 1, status: 1 }),
    appointments().createIndex({ doctorUserId: 1, date: 1 }),
    appointments().createIndex({ patientId: 1, createdAt: -1 }),
    payments().createIndex({ transactionId: 1 }, { unique: true }),
    payments().createIndex({ patientId: 1, createdAt: -1 }),
    favorites().createIndex({ patientId: 1, doctorId: 1 }, { unique: true }),
  ]);
}
