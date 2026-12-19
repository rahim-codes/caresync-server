import { appointments, departments, doctors, slots } from "../../config/collections.js";
import { ApiError } from "../../utils/apiError.js";
import { escapeRegex, pagination, toObjectId, todayDhaka } from "../../utils/helpers.js";

const PUBLIC_FILTER = { verificationStatus: "approved", isSuspended: { $ne: true } };

const SORTS = {
  rating: { rating: -1, reviewCount: -1 },
  fee_asc: { fee: 1 },
  fee_desc: { fee: -1 },
  experience: { experienceYears: -1 },
  newest: { createdAt: -1 },
};

/**
 * GET /api/doctors — compound filtering (search, department, fee range,
 * location, mode) with sorting and server-side skip/limit pagination.
 */
export async function searchDoctors(req, res) {
  const { q, department, city, minFee, maxFee, mode, sort = "rating" } = req.query;
  const { page, limit, skip } = pagination(req.query, 9);

  const filter = { ...PUBLIC_FILTER };
  if (q?.trim()) {
    const rx = new RegExp(escapeRegex(q.trim()), "i");
    filter.$or = [{ name: rx }, { specialization: rx }, { clinic: rx }, { department: rx }];
  }
  if (department?.trim()) {
    filter.department = new RegExp(`^${escapeRegex(department.trim())}$`, "i");
  }
  if (city?.trim()) {
    const rx = new RegExp(escapeRegex(city.trim()), "i");
    filter.$and = [{ $or: [{ city: rx }, { address: rx }] }];
  }
  const fee = {};
  if (minFee !== undefined && minFee !== "" && !Number.isNaN(Number(minFee))) fee.$gte = Number(minFee);
  if (maxFee !== undefined && maxFee !== "" && !Number.isNaN(Number(maxFee))) fee.$lte = Number(maxFee);
  if (Object.keys(fee).length) filter.fee = fee;
  if (mode === "Online" || mode === "In-Person") filter.consultationModes = mode;

  const [items, total] = await Promise.all([
    doctors()
      .find(filter, { projection: { licenseDocUrl: 0, email: 0 } })
      .sort({ ...(SORTS[sort] || SORTS.rating), _id: 1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    doctors().countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

// GET /api/doctors/featured — top-rated verified specialists.
export async function featuredDoctors(_req, res) {
  const items = await doctors()
    .find({ ...PUBLIC_FILTER, isVerified: true }, { projection: { licenseDocUrl: 0, email: 0 } })
    .sort({ rating: -1, reviewCount: -1 })
    .limit(8)
    .toArray();
  res.json({ success: true, data: items });
}

// GET /api/doctors/:id — public profile plus upcoming open slots.
export async function getDoctor(req, res) {
  const doctor = await doctors().findOne(
    { _id: toObjectId(req.params.id, "doctor id"), ...PUBLIC_FILTER },
    { projection: { licenseDocUrl: 0 } }
  );
  if (!doctor) throw new ApiError(404, "Doctor not found");

  const now = new Date();
  const upcoming = await slots()
    .find({
      doctorId: doctor._id,
      date: { $gte: todayDhaka() },
      isBooked: false,
      $or: [{ heldUntil: null }, { heldUntil: { $exists: false } }, { heldUntil: { $lt: now } }],
    })
    .sort({ date: 1, startTime: 1 })
    .limit(60)
    .toArray();

  res.json({ success: true, data: { ...doctor, slots: upcoming } });
}

// GET /api/doctors/me — the signed-in operator's professional profile.
export async function getMyProfile(req, res) {
  const doctor = await doctors().findOne({ userId: req.user.id });
  res.json({ success: true, data: doctor });
}

const MODES = ["In-Person", "Online"];

function validateProfile(body, validDepartments) {
  const errors = [];
  const str = (v) => (typeof v === "string" ? v.trim() : "");
  const data = {
    department: str(body.department),
    specialization: str(body.specialization),
    qualifications: str(body.qualifications),
    registrationNo: str(body.registrationNo).toUpperCase(),
    clinic: str(body.clinic),
    city: str(body.city),
    address: str(body.address),
    bio: str(body.bio),
    licenseDocUrl: str(body.licenseDocUrl),
    experienceYears: Number(body.experienceYears),
    fee: Number(body.fee),
    languages: Array.isArray(body.languages)
      ? body.languages.map(str).filter(Boolean).slice(0, 6)
      : str(body.languages).split(",").map((l) => l.trim()).filter(Boolean).slice(0, 6),
    consultationModes: Array.isArray(body.consultationModes)
      ? body.consultationModes.filter((m) => MODES.includes(m))
      : [],
  };

  if (!validDepartments.includes(data.department)) errors.push("Select a valid department");
  if (data.specialization.length < 3) errors.push("Specialization is required");
  if (data.qualifications.length < 3) errors.push("Qualifications are required");
  if (!/^[A-Z]-?\d{4,7}$/.test(data.registrationNo))
    errors.push("BMDC registration number must look like A-12345");
  if (data.clinic.length < 3) errors.push("Clinic / hospital affiliation is required");
  if (data.city.length < 2) errors.push("City is required");
  if (!Number.isFinite(data.experienceYears) || data.experienceYears < 0 || data.experienceYears > 60)
    errors.push("Experience must be between 0 and 60 years");
  if (!Number.isFinite(data.fee) || data.fee < 100 || data.fee > 20000)
    errors.push("Consultation fee must be between 100 and 20,000 BDT");
  if (!data.consultationModes.length) errors.push("Choose at least one consultation mode");
  if (data.licenseDocUrl && !/^https?:\/\//.test(data.licenseDocUrl))
    errors.push("License document must be a valid URL");
  if (data.bio.length > 1200) errors.push("Bio must be under 1200 characters");

  return { data, errors };
}

/**
 * PUT /api/doctors/me — create or update the operator's profile. Identity
 * fields come from the verified token, never from the request body. Changing
 * credentials sends the profile back to the admin verification queue.
 */
export async function upsertMyProfile(req, res) {
  const deptNames = (await departments().find({}, { projection: { name: 1 } }).toArray()).map((d) => d.name);
  const { data, errors } = validateProfile(req.body || {}, deptNames);
  if (errors.length) throw new ApiError(400, errors[0]);

  const existing = await doctors().findOne({ userId: req.user.id });
  const now = new Date();

  const credentialsChanged =
    !existing ||
    existing.registrationNo !== data.registrationNo ||
    existing.licenseDocUrl !== data.licenseDocUrl ||
    existing.qualifications !== data.qualifications;

  const identity = { name: req.user.name, email: req.user.email, image: req.user.image };

  if (!existing) {
    const doc = {
      userId: req.user.id,
      ...identity,
      ...data,
      verificationStatus: "pending",
      isVerified: false,
      isSuspended: false,
      rating: 0,
      reviewCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    const { insertedId } = await doctors().insertOne(doc);
    return res.status(201).json({
      success: true,
      message: "Profile submitted for verification",
      data: { ...doc, _id: insertedId },
    });
  }

  const update = { ...identity, ...data, updatedAt: now };
  if (credentialsChanged && existing.verificationStatus !== "pending") {
    update.verificationStatus = "pending";
    update.isVerified = false;
  }
  const updated = await doctors().findOneAndUpdate(
    { _id: existing._id },
    { $set: update },
    { returnDocument: "after" }
  );

  // Keep denormalised names on future slots in sync.
  await slots().updateMany(
    { doctorId: existing._id, isBooked: false },
    { $set: { doctorName: req.user.name, clinic: data.clinic, department: data.department } }
  );

  res.json({
    success: true,
    message:
      update.verificationStatus === "pending" && existing.verificationStatus !== "pending"
        ? "Credentials changed — profile sent for re-verification"
        : "Profile updated",
    data: updated,
  });
}

// GET /api/doctors/:id/reviews — latest patient reviews (first names only shown publicly).
export async function doctorReviews(req, res) {
  const doctorId = toObjectId(req.params.id, "doctor id");
  const list = await appointments()
    .find(
      { doctorId, "review.rating": { $exists: true } },
      { projection: { patientName: 1, date: 1, review: 1 } }
    )
    .sort({ "review.createdAt": -1 })
    .limit(10)
    .toArray();
  const data = list.map((r) => {
    const [first, last] = String(r.patientName || "Patient").split(" ");
    return { ...r, patientName: last ? `${first} ${last[0]}.` : first };
  });
  res.json({ success: true, data });
}
