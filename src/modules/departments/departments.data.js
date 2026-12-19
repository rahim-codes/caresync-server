// Default departments seeded on first start so dropdowns are never empty.
export const DEFAULT_DEPARTMENTS = [
  {
    name: "Cardiology",
    slug: "cardiology",
    icon: "HeartPulse",
    description: "Diagnosis and treatment of heart and blood vessel conditions.",
    conditions: ["Chest pain", "Hypertension", "Palpitations", "Heart failure", "High cholesterol"],
  },
  {
    name: "Neurology",
    slug: "neurology",
    icon: "Brain",
    description: "Care for disorders of the brain, spinal cord and nerves.",
    conditions: ["Migraine", "Epilepsy", "Stroke", "Parkinson's disease", "Neuropathy"],
  },
  {
    name: "Pediatrics",
    slug: "pediatrics",
    icon: "Baby",
    description: "Medical care for infants, children and adolescents.",
    conditions: ["Childhood fever", "Vaccination", "Growth concerns", "Asthma in children", "Neonatal jaundice"],
  },
  {
    name: "Dermatology",
    slug: "dermatology",
    icon: "Sparkles",
    description: "Treatment of skin, hair and nail conditions.",
    conditions: ["Acne", "Eczema", "Psoriasis", "Fungal infection", "Hair loss"],
  },
  {
    name: "Orthopedics",
    slug: "orthopedics",
    icon: "Bone",
    description: "Care for bones, joints, ligaments and muscles.",
    conditions: ["Back pain", "Arthritis", "Fractures", "Sports injuries", "Frozen shoulder"],
  },
  {
    name: "General Medicine",
    slug: "general-medicine",
    icon: "Stethoscope",
    description: "First-line care for common illnesses and chronic disease management.",
    conditions: ["Fever", "Diabetes", "Thyroid disorders", "Gastritis", "Seasonal flu"],
  },
];
