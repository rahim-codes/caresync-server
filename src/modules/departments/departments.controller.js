import { departments, doctors } from "../../config/collections.js";
import { DEFAULT_DEPARTMENTS } from "./departments.data.js";

export async function seedDefaultDepartments() {
  if ((await departments().estimatedDocumentCount()) > 0) return;
  const now = new Date();
  await departments().insertMany(
    DEFAULT_DEPARTMENTS.map((d) => ({ ...d, createdAt: now, updatedAt: now }))
  );
  console.log("Seeded default departments");
}

// GET /api/departments — every department with its count of approved doctors.
export async function listDepartments(_req, res) {
  const [list, counts] = await Promise.all([
    departments().find().sort({ name: 1 }).toArray(),
    doctors()
      .aggregate([
        { $match: { verificationStatus: "approved", isSuspended: { $ne: true } } },
        { $group: { _id: "$department", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  res.json({
    success: true,
    data: list.map((d) => ({ ...d, doctorCount: countMap[d.name] || 0 })),
  });
}
