import cors from "cors";
import express from "express";
import { connectDB } from "./config/db.js";
import { ensureIndexes } from "./config/collections.js";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/error.middleware.js";
import analyticsRoutes from "./modules/analytics/analytics.routes.js";
import appointmentRoutes from "./modules/appointments/appointments.routes.js";
import { seedDefaultDepartments } from "./modules/departments/departments.controller.js";
import departmentRoutes from "./modules/departments/departments.routes.js";
import doctorRoutes from "./modules/doctors/doctors.routes.js";
import slotRoutes from "./modules/slots/slots.routes.js";

const app = express();

app.use(
  cors({
    origin(origin, cb) {
      // Allow server-to-server calls (no Origin) and the configured clients.
      if (!origin || env.clientUrls.includes(origin.replace(/\/$/, ""))) return cb(null, true);
      cb(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Connect lazily so the same app works under `node` and serverless hosts.
let ready = null;
app.use(async (_req, _res, next) => {
  try {
    ready ??= connectDB().then(async () => {
      await ensureIndexes();
      await seedDefaultDepartments();
    });
    await ready;
    next();
  } catch (err) {
    ready = null;
    next(err);
  }
});

app.get("/", (_req, res) => res.json({ success: true, message: "CareSync API is running" }));
app.get("/api/health", (_req, res) => res.json({ success: true, status: "ok", time: new Date() }));

app.use("/api/departments", departmentRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/slots", slotRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/analytics", analyticsRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
