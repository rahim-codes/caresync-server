// Keyword-based triage used when no Anthropic API key is configured or the
// model call fails. Conservative by design: red-flag symptoms always point to
// emergency care.

const EMERGENCY = [
  "chest pain", "crushing", "can't breathe", "cannot breathe", "difficulty breathing", "shortness of breath",
  "unconscious", "fainted", "seizure", "convulsion", "stroke", "face drooping", "slurred speech",
  "severe bleeding", "vomiting blood", "suicid", "poison", "overdose", "severe burn",
];

const RULES = [
  { department: "Cardiology", words: ["chest", "heart", "palpitation", "blood pressure", "hypertension", "bp ", "cholesterol", "ankle swelling"] },
  { department: "Neurology", words: ["headache", "migraine", "dizz", "numb", "tingling", "seizure", "memory", "tremor", "vertigo", "faint"] },
  { department: "Pediatrics", words: ["child", "baby", "infant", "toddler", "my son", "my daughter", "newborn", "vaccine", "kid"] },
  { department: "Dermatology", words: ["skin", "rash", "acne", "itch", "eczema", "pimple", "hair loss", "dandruff", "fungal", "psoriasis"] },
  { department: "Orthopedics", words: ["joint", "knee", "back pain", "bone", "fracture", "sprain", "shoulder", "neck pain", "arthritis", "ligament"] },
  { department: "General Medicine", words: ["fever", "cough", "cold", "flu", "diabetes", "sugar", "thyroid", "weakness", "stomach", "gastric", "vomit", "diarrh"] },
];

export function fallbackTriage(text, departments) {
  const lower = ` ${String(text).toLowerCase()} `;
  if (EMERGENCY.some((w) => lower.includes(w))) {
    return {
      reply:
        "Some of what you describe can be a sign of a medical emergency. Please call 999 (Bangladesh national emergency) or go to the nearest hospital emergency department now. Do not wait for an online appointment.\n\nOnce you are safe, a Cardiologist or Neurologist on CareSync can help with follow-up care.",
      department: lower.includes("chest") || lower.includes("breath") ? "Cardiology" : "Neurology",
      urgency: "emergency",
      followUpQuestions: [],
    };
  }

  const names = new Set(departments);
  const scored = RULES.filter((r) => names.has(r.department))
    .map((r) => ({ department: r.department, score: r.words.filter((w) => lower.includes(w)).length }))
    .sort((a, b) => b.score - a.score);
  const best = scored[0]?.score ? scored[0].department : "General Medicine";

  return {
    reply: `Based on what you have shared, consulting a specialist in **${best}** is a sensible first step. A General Medicine doctor can also assess you and refer you onward if needed.\n\nWhile you wait for your appointment: note when the symptoms started, what makes them better or worse, and any medicines you already take. Seek urgent care if symptoms suddenly get worse.`,
    department: best,
    urgency: scored[0]?.score ? "routine" : "informational",
    followUpQuestions: [
      "How long have you had these symptoms?",
      "Do you have any existing conditions such as diabetes or high blood pressure?",
      "Are you currently taking any medicines?",
    ],
  };
}
