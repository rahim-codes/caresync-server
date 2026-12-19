# CareSync API

Express and MongoDB backend for CareSync, a telehealth and specialist booking platform. It handles doctors, slots, appointments, Stripe payments, analytics, admin moderation and the AI symptom-triage assistant.

- **Client repository:** https://github.com/rahim-codes/caresync-client
- **Live API:** https://caresync-server-eight.vercel.app

## Tech stack

Node.js (ES modules), Express 5, the native MongoDB driver, jsonwebtoken, Stripe Checkout, Google Gemini (`@google/genai`) with JSON-schema structured output, deployed on Vercel serverless.

## Highlights

| Requirement | Where |
| --- | --- |
| **Aggregation:** `GET /api/analytics/operator` uses `$match` and `$facet` for totals, monthly revenue, status and mode breakdowns and recent reviews | `src/modules/analytics` |
| **Double-booking prevention:** a slot is held during checkout, the slot claim is atomic, and the server checks for any Confirmed or In-Progress booking of the patient at the same time. A collision after payment triggers an automatic refund | `src/modules/payments/booking.service.js` |
| **JWT role middleware:** `verifyToken` returns 401 for a missing or invalid token and 403 for a suspended account; `requireRole(...)` returns 403 for the wrong role | `src/middlewares/auth.middleware.js` |
| **Compound filtering with pagination:** `GET /api/doctors` combines `q`, `department`, `city`, `minFee`, `maxFee`, `mode` and `sort` with `skip`/`limit` and returns `meta` | `src/modules/doctors` |
| **Slot overlap check:** `startTime < newEnd && endTime > newStart` | `src/modules/slots` |

## API overview

| Area | Endpoints |
| --- | --- |
| Departments | `GET /api/departments` |
| Doctors | `GET /api/doctors`, `/featured`, `/:id`, `/:id/reviews`; operator `GET/PUT /me` |
| Slots | operator `GET/POST /api/slots`, `PATCH/DELETE /:id` |
| Appointments | patient `GET /my`, `PATCH /:id/cancel`, `POST /:id/review`; operator `GET /operator`, `GET /patient-history/:patientId`, `PATCH /:id/status`, `PATCH /:id/attendance`, `PUT /:id/prescription`, `PUT /:id/notes` |
| Payments | patient `POST /api/payments/checkout`, `POST /confirm`, `POST /cancel`, `GET /my`; `GET /:transactionId` (receipt); `POST /webhook` (Stripe) |
| Analytics | operator `GET /api/analytics/operator` |
| Admin | `GET /api/admin/analytics`, `/doctors`, `PATCH /doctors/:id/verification`, `/badge`, `/suspension`, `/users`, `PATCH /users/:id/role`, `/status`, `/appointments`, `/transactions`, department CRUD, `/tickets` |
| Other | `GET/POST /api/favorites`, `POST /api/contact`, `GET /api/stats`, `/api/stats/testimonials`, `POST /api/ai/chat` |

### Payment flow (Stripe)

1. `POST /api/payments/checkout` holds the slot for 30 minutes, creates a Pending appointment and an Unpaid payment record, and returns the Stripe Checkout URL.
2. Stripe redirects to `/payment/success?session_id=…`, `/payment/cancel` or `/payment/fail` on the client.
3. The success page calls `POST /api/payments/confirm`. The server retrieves the session from Stripe, claims the slot and marks the payment **Paid** with its transaction ID, booking reference and timestamp. The optional webhook does the same.
4. Cancelling a paid appointment refunds it through Stripe and reopens the slot.

## Getting started

```bash
git clone https://github.com/rahim-codes/caresync-server.git
cd caresync-server
npm install
cp .env.example .env   # fill in the values; JWT_SECRET must match the client
npm run dev            # http://localhost:5000
```

Without `STRIPE_SECRET_KEY`, checkout returns 503 and everything else keeps working. Without `GEMINI_API_KEY`, the assistant uses rule-based triage.

### Demo data

```bash
# with the client running on http://localhost:3000
npm run seed
```

The seed creates:
- the admin account
- 16 verified doctors with photos, plus 2 doctor applications (one pending, one rejected)
- 8 patients
- about 570 slots and 145 appointments with Stripe-style payment records
- prescriptions, reviews and support tickets

Re-running it replaces only the records it created earlier.

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@caresync.com | Admin@1234 |
| Doctor | doctor@caresync.com | Doctor@1234 |
| Patient | patient@caresync.com | Patient@1234 |
