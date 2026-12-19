import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { departments, doctors } from "../../config/collections.js";
import { ApiError } from "../../utils/apiError.js";
import { fallbackTriage } from "./triage.fallback.js";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const DISCLAIMER =
  "CareSync AI gives general guidance only and does not replace a diagnosis from a qualified doctor. In an emergency call 999.";

let client = null;
const aiEnabled = () => Boolean(process.env.GEMINI_API_KEY);
const getClient = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));

function systemPrompt(deptNames) {
  return `You are the CareSync AI Health Assistant, a triage helper on a Bangladeshi telehealth booking platform.

Your job:
1. Understand the patient's symptoms or health question. Ask at most a few short clarifying questions when needed.
2. Give brief, practical initial guidance (self-care, what to monitor, when to seek care). Never give a definitive diagnosis and never prescribe prescription-only medicines or doses.
3. Recommend exactly one department from this list that the patient should consult: ${deptNames.join(", ")}. Phrase it like "Based on your symptoms, consulting a Cardiologist is recommended."
4. If there are red-flag signs (chest pain with sweating or breathlessness, stroke signs, severe bleeding, loss of consciousness, seizures, suicidal thoughts, severe allergic reaction, a very sick infant), set urgency to "emergency" and tell them to call 999 or go to the nearest emergency department immediately.
5. If the message is not a health question, politely steer back to health topics and set department to "None".

Style: warm, plain English (reply in Bangla if the patient writes in Bangla), under 170 words, short paragraphs or a short list. Do not add your own disclaimer; the app shows one.`;
}

const Triage = z.object({
  reply: z.string(),
  department: z.string(),
  urgency: z.enum(["emergency", "urgent", "routine", "informational"]),
  followUpQuestions: z.array(z.string()),
});
// Gemini takes plain JSON Schema; drop the draft marker it does not need.
const { $schema: _draft, ...TRIAGE_SCHEMA } = z.toJSONSchema(Triage);

/**
 * POST /api/ai/chat { messages: [{ role: "user"|"assistant", content }] }
 * Returns a triage reply, a recommended department and matching specialists.
 */
export async function chat(req, res) {
  const raw = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const messages = raw
    .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 2000) }));

  if (!messages.length || messages[messages.length - 1].role !== "user") {
    throw new ApiError(400, "Send at least one message describing your symptoms");
  }
  // Gemini expects the conversation to start with a user turn.
  while (messages[0]?.role !== "user") messages.shift();

  const deptNames = (await departments().find({}, { projection: { name: 1 } }).toArray()).map((d) => d.name);
  let triage = null;
  let source = "fallback";

  if (aiEnabled()) {
    try {
      const response = await getClient().models.generateContent({
        model: MODEL,
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        config: {
          systemInstruction: systemPrompt(deptNames),
          temperature: 0.4,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
          responseJsonSchema: TRIAGE_SCHEMA,
        },
      });
      const parsed = Triage.safeParse(JSON.parse(response.text || "null"));
      if (parsed.success) {
        triage = parsed.data;
        source = "gemini";
      } else {
        console.error("AI assistant: Gemini returned an unexpected shape", response.candidates?.[0]?.finishReason);
      }
    } catch (err) {
      console.error("AI assistant error:", err?.status || "", err?.message);
    }
  }

  triage ??= fallbackTriage(messages.filter((m) => m.role === "user").map((m) => m.content).join(" "), deptNames);
  const department = deptNames.find((d) => d.toLowerCase() === String(triage.department).toLowerCase()) || null;

  const specialists = department
    ? await doctors()
        .find(
          { department, verificationStatus: "approved", isSuspended: { $ne: true } },
          { projection: { name: 1, image: 1, specialization: 1, department: 1, fee: 1, rating: 1, reviewCount: 1, clinic: 1, city: 1, isVerified: 1 } }
        )
        .sort({ rating: -1, reviewCount: -1 })
        .limit(3)
        .toArray()
    : [];

  res.json({
    success: true,
    data: {
      reply: triage.reply,
      department,
      urgency: triage.urgency,
      followUpQuestions: (triage.followUpQuestions || []).slice(0, 3),
      specialists,
      disclaimer: DISCLAIMER,
      source,
    },
  });
}
