// Demo data for CareSync. Names, clinics and phone numbers are fictional.
// Doctor portraits come from randomuser.me's free placeholder portraits.

const photo = (gender, n) => `https://randomuser.me/api/portraits/${gender}/${n}.jpg`;

export const ADMIN = {
  name: "CareSync Admin",
  email: "admin@caresync.com",
  password: "Admin@1234",
  image: photo("men", 3),
};

export const DOCTOR_PASSWORD = "Doctor@1234";
export const PATIENT_PASSWORD = "Patient@1234";

export const DOCTORS = [
  {
    name: "Dr. Tahmina Rahman", email: "doctor@caresync.com", image: photo("women", 44),
    department: "Cardiology", specialization: "Interventional Cardiologist",
    qualifications: "MBBS (DMC), FCPS (Medicine), MD (Cardiology)", registrationNo: "A-38214",
    experienceYears: 14, fee: 1500, clinic: "Dhanmondi Specialist Clinic", city: "Dhaka",
    address: "House 21, Road 8A, Dhanmondi, Dhaka 1209", languages: ["Bangla", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.8,
    bio: "Performs coronary angiograms and stenting, and runs a dedicated clinic for women with heart disease. Special interest in preventive cardiology and managing high blood pressure after pregnancy.",
  },
  {
    name: "Dr. Mahbub Alam", email: "mahbub.alam@caresync.com", image: photo("men", 32),
    department: "Cardiology", specialization: "Clinical Cardiologist & Hypertension Specialist",
    qualifications: "MBBS, MD (Cardiology), FACC", registrationNo: "A-22907",
    experienceYears: 19, fee: 2000, clinic: "Gulshan Heart & Vascular Centre", city: "Dhaka",
    address: "Plot 14, Gulshan Avenue, Gulshan-1, Dhaka 1212", languages: ["Bangla", "English", "Hindi"],
    consultationModes: ["In-Person", "Online"], rating: 4.9,
    bio: "Senior cardiologist focused on resistant hypertension, heart failure and lipid disorders. Reviews ECGs, echocardiograms and Holter reports during online follow-ups.",
  },
  {
    name: "Dr. Arif Chowdhury", email: "arif.chowdhury@caresync.com", image: photo("men", 46),
    department: "Cardiology", specialization: "Consultant Cardiologist",
    qualifications: "MBBS (CMC), D-Card, MD (Cardiology)", registrationNo: "A-51366",
    experienceYears: 10, fee: 1000, clinic: "Agrabad Medical Centre", city: "Chattogram",
    address: "1052 Sheikh Mujib Road, Agrabad, Chattogram 4100", languages: ["Bangla", "English"],
    consultationModes: ["In-Person"], rating: 4.6,
    bio: "Treats chest pain, palpitations and rheumatic heart disease. Runs a weekly cardiac rehabilitation clinic for patients recovering after a heart attack.",
  },
  {
    name: "Dr. Nusrat Jahan", email: "nusrat.jahan@caresync.com", image: photo("women", 65),
    department: "Neurology", specialization: "Neurologist (Headache & Epilepsy)",
    qualifications: "MBBS, FCPS (Medicine), MD (Neurology)", registrationNo: "A-44120",
    experienceYears: 11, fee: 1400, clinic: "Uttara Neuro Care", city: "Dhaka",
    address: "House 7, Road 13, Sector 4, Uttara, Dhaka 1230", languages: ["Bangla", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.7,
    bio: "Helps patients with chronic migraine, epilepsy and nerve pain. Builds individual headache plans and adjusts anti-seizure medicine with EEG findings.",
  },
  {
    name: "Dr. Kamrul Hasan", email: "kamrul.hasan@caresync.com", image: photo("men", 52),
    department: "Neurology", specialization: "Stroke & Movement Disorder Specialist",
    qualifications: "MBBS, MD (Neurology), Fellowship in Stroke Medicine (Singapore)", registrationNo: "A-30458",
    experienceYears: 16, fee: 1800, clinic: "Mirpur Brain & Spine Clinic", city: "Dhaka",
    address: "Plot 3, Section 2, Mirpur, Dhaka 1216", languages: ["Bangla", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.8,
    bio: "Leads post-stroke recovery programmes and treats Parkinson's disease and tremor. Works closely with physiotherapists on rehabilitation goals.",
  },
  {
    name: "Dr. Shafiqul Islam", email: "shafiqul.islam@caresync.com", image: photo("men", 75),
    department: "Neurology", specialization: "Consultant Neurologist",
    qualifications: "MBBS, MD (Neurology)", registrationNo: "A-58731",
    experienceYears: 8, fee: 900, clinic: "Zindabazar Health Point", city: "Sylhet",
    address: "Zindabazar Main Road, Sylhet 3100", languages: ["Bangla", "Sylheti", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.5,
    bio: "Sees patients with dizziness, vertigo, numbness and sleep problems. Offers online follow-ups for patients travelling from outside Sylhet city.",
  },
  {
    name: "Dr. Farzana Haque", email: "farzana.haque@caresync.com", image: photo("women", 26),
    department: "Pediatrics", specialization: "Pediatrician & Neonatologist",
    qualifications: "MBBS, DCH, FCPS (Paediatrics)", registrationNo: "A-41785",
    experienceYears: 12, fee: 1000, clinic: "Banani Child Care Centre", city: "Dhaka",
    address: "House 45, Road 11, Banani, Dhaka 1213", languages: ["Bangla", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.9,
    bio: "Cares for newborns and children up to 16 years, including vaccination schedules, growth monitoring, neonatal jaundice and childhood asthma.",
  },
  {
    name: "Dr. Rezaul Karim", email: "rezaul.karim@caresync.com", image: photo("men", 22),
    department: "Pediatrics", specialization: "Child Specialist",
    qualifications: "MBBS, MD (Paediatrics)", registrationNo: "A-55902",
    experienceYears: 9, fee: 800, clinic: "Shaheb Bazar Shishu Clinic", city: "Rajshahi",
    address: "Shaheb Bazar, Ghoramara, Rajshahi 6100", languages: ["Bangla", "English"],
    consultationModes: ["In-Person"], rating: 4.6,
    bio: "Treats fever, diarrhoea, pneumonia and nutrition problems in children. Runs a Saturday clinic for school health check-ups.",
  },
  {
    name: "Dr. Sabrina Akter", email: "sabrina.akter@caresync.com", image: photo("women", 57),
    department: "Pediatrics", specialization: "Pediatric Pulmonologist",
    qualifications: "MBBS, FCPS (Paediatrics), Fellowship in Paediatric Pulmonology", registrationNo: "A-60318",
    experienceYears: 7, fee: 1200, clinic: "Khulna Family Clinic", city: "Khulna",
    address: "KDA Avenue, Khulna 9100", languages: ["Bangla", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.7,
    bio: "Specialises in childhood asthma, recurrent chest infections and allergy. Teaches parents correct inhaler and nebuliser technique.",
  },
  {
    name: "Dr. Ayesha Siddiqua", email: "ayesha.siddiqua@caresync.com", image: photo("women", 33),
    department: "Dermatology", specialization: "Dermatologist & Cosmetologist",
    qualifications: "MBBS, DDV, FCPS (Dermatology)", registrationNo: "A-47263",
    experienceYears: 10, fee: 1200, clinic: "Gulshan Skin & Laser Clinic", city: "Dhaka",
    address: "Road 90, Gulshan-2, Dhaka 1212", languages: ["Bangla", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.8,
    bio: "Treats acne, pigmentation, eczema and hair loss. Offers online consultations where patients can share photos of skin conditions.",
  },
  {
    name: "Dr. Imran Hossain", email: "imran.hossain@caresync.com", image: photo("men", 41),
    department: "Dermatology", specialization: "Consultant Dermatologist & Venereologist",
    qualifications: "MBBS, DDV, MD (Dermatology)", registrationNo: "A-39540",
    experienceYears: 13, fee: 1000, clinic: "Kandirpar Skin Care", city: "Cumilla",
    address: "Kandirpar Circle, Cumilla 3500", languages: ["Bangla", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.5,
    bio: "Manages psoriasis, fungal infections and chronic urticaria. Known for clear explanations of long-term skin care routines.",
  },
  {
    name: "Dr. Tanvir Ahmed", email: "tanvir.ahmed@caresync.com", image: photo("men", 11),
    department: "Orthopedics", specialization: "Orthopedic & Spine Surgeon",
    qualifications: "MBBS, MS (Orthopaedics), AO Trauma Fellow", registrationNo: "A-33816",
    experienceYears: 15, fee: 1500, clinic: "Mohakhali Bone & Joint Hospital", city: "Dhaka",
    address: "Mohakhali C/A, Dhaka 1212", languages: ["Bangla", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.7,
    bio: "Treats back and neck pain, slipped discs and fractures. Recommends surgery only after a full trial of physiotherapy and medicine.",
  },
  {
    name: "Dr. Rumana Parvin", email: "rumana.parvin@caresync.com", image: photo("women", 12),
    department: "Orthopedics", specialization: "Sports Medicine & Arthroscopy",
    qualifications: "MBBS, MS (Orthopaedics), Fellowship in Arthroscopy (India)", registrationNo: "A-52179",
    experienceYears: 9, fee: 1300, clinic: "GEC Ortho Care", city: "Chattogram",
    address: "GEC Circle, O.R. Nizam Road, Chattogram 4000", languages: ["Bangla", "English"],
    consultationModes: ["In-Person"], rating: 4.6,
    bio: "Treats knee ligament injuries, frozen shoulder and sports injuries, with keyhole (arthroscopic) surgery when needed.",
  },
  {
    name: "Dr. Habibur Rahman", email: "habibur.rahman@caresync.com", image: photo("men", 67),
    department: "General Medicine", specialization: "Internal Medicine & Diabetes Specialist",
    qualifications: "MBBS, FCPS (Medicine), CCD (BIRDEM)", registrationNo: "A-21450",
    experienceYears: 18, fee: 800, clinic: "Motijheel Family Health Centre", city: "Dhaka",
    address: "Dilkusha C/A, Motijheel, Dhaka 1000", languages: ["Bangla", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.8,
    bio: "Long-term care for diabetes, thyroid disease and high blood pressure. Reviews blood sugar logs and HbA1c reports during online follow-ups.",
  },
  {
    name: "Dr. Sharmin Sultana", email: "sharmin.sultana@caresync.com", image: photo("women", 90),
    department: "General Medicine", specialization: "General Physician (Telehealth)",
    qualifications: "MBBS, MRCP (UK)", registrationNo: "A-63094",
    experienceYears: 7, fee: 600, clinic: "CareSync Telehealth Desk", city: "Dhaka",
    address: "Online consultations across Bangladesh", languages: ["Bangla", "English"],
    consultationModes: ["Online"], rating: 4.7,
    bio: "First point of contact for fever, cough, stomach upset and seasonal flu. Refers patients to the right specialist when needed.",
  },
  {
    name: "Dr. Mizanur Rahman", email: "mizanur.rahman@caresync.com", image: photo("men", 85),
    department: "General Medicine", specialization: "Medicine Specialist",
    qualifications: "MBBS, MD (Internal Medicine)", registrationNo: "A-46681",
    experienceYears: 12, fee: 700, clinic: "Zindabazar Health Point", city: "Sylhet",
    address: "Zindabazar Main Road, Sylhet 3100", languages: ["Bangla", "Sylheti", "English"],
    consultationModes: ["In-Person", "Online"], rating: 4.5,
    bio: "Treats infections, gastric problems, anaemia and chronic kidney disease in its early stages.",
  },
];

// Applications waiting in the admin verification queue.
export const PENDING_DOCTORS = [
  {
    name: "Dr. Jannatul Ferdous", email: "jannatul.ferdous@caresync.com", image: photo("women", 79),
    department: "Dermatology", specialization: "Pediatric Dermatologist",
    qualifications: "MBBS, DDV", registrationNo: "A-67412", experienceYears: 5, fee: 900,
    clinic: "Mohammadpur Skin Clinic", city: "Dhaka", address: "Iqbal Road, Mohammadpur, Dhaka 1207",
    languages: ["Bangla", "English"], consultationModes: ["In-Person", "Online"],
    bio: "Treats eczema, birthmarks and skin infections in children.",
    verificationStatus: "pending",
  },
  {
    name: "Dr. Asif Mahmud", email: "asif.mahmud@caresync.com", image: photo("men", 60),
    department: "Orthopedics", specialization: "Orthopedic Surgeon",
    qualifications: "MBBS, D-Ortho", registrationNo: "A-68835", experienceYears: 6, fee: 1000,
    clinic: "Savar Ortho Point", city: "Savar", address: "Bazar Road, Savar, Dhaka 1340",
    languages: ["Bangla"], consultationModes: ["In-Person"],
    bio: "Treats fractures and joint pain.",
    verificationStatus: "rejected",
    verificationNote: "The uploaded certificate is unreadable. Please upload a clear scan of your BMDC registration certificate.",
  },
];

export const PATIENTS = [
  { name: "Rafiq Uddin", email: "patient@caresync.com", phone: "01711-245678", image: photo("men", 15) },
  { name: "Sumaiya Islam", email: "sumaiya.islam@caresync.com", phone: "01819-332145", image: photo("women", 21) },
  { name: "Abdullah Al Mamun", email: "abdullah.mamun@caresync.com", phone: "01912-448023", image: photo("men", 28) },
  { name: "Nadia Chowdhury", email: "nadia.chowdhury@caresync.com", phone: "01611-905372", image: photo("women", 47) },
  { name: "Shakil Ahmed", email: "shakil.ahmed@caresync.com", phone: "01556-217809", image: photo("men", 36) },
  { name: "Lamia Khan", email: "lamia.khan@caresync.com", phone: "01733-680914", image: photo("women", 62) },
  { name: "Tanjim Hasan", email: "tanjim.hasan@caresync.com", phone: "01847-113560", image: photo("men", 54) },
  { name: "Farhana Yasmin", email: "farhana.yasmin@caresync.com", phone: "01922-764301", image: photo("women", 8) },
];

export const SYMPTOMS = {
  Cardiology: [
    "Chest tightness when climbing stairs for the past two weeks, settles with rest.",
    "Blood pressure readings around 160/100 at home despite taking amlodipine.",
    "Occasional racing heartbeat at night, lasting a few minutes.",
    "Swelling in both ankles by evening and breathless when lying flat.",
  ],
  Neurology: [
    "Throbbing headache on one side three to four times a week, with nausea and light sensitivity.",
    "Tingling and numbness in both feet, worse at night.",
    "Brief spells of dizziness when turning my head in bed.",
    "Right hand tremor noticed over the last six months.",
  ],
  Pediatrics: [
    "My 3-year-old son has had fever of 102°F for two days with a runny nose.",
    "Daughter (7) coughs at night and wheezes after playing outside.",
    "Baby is 2 months old, due for vaccination and has mild skin yellowing.",
    "Child has loose motions four times since yesterday and is eating less.",
  ],
  Dermatology: [
    "Painful acne on cheeks and jaw for six months, leaving dark marks.",
    "Itchy dry patches on both elbows that crack in winter.",
    "Hair fall has increased a lot over the last three months.",
    "Ring-shaped itchy rash on the waist that keeps spreading.",
  ],
  Orthopedics: [
    "Lower back pain radiating to the left leg after lifting a heavy bag.",
    "Right knee pain and swelling after a football match last week.",
    "Stiff and painful left shoulder, cannot raise the arm fully.",
    "Neck pain and stiffness from long hours at the computer.",
  ],
  "General Medicine": [
    "Fasting blood sugar 9.2 mmol/L in a recent test, feeling thirsty and tired.",
    "Fever with body ache and sore throat for three days.",
    "Burning upper stomach pain after meals and sour belching.",
    "Feeling very tired with weight gain; thyroid test advised by a colleague.",
  ],
};

export const PRESCRIPTIONS = {
  Cardiology: {
    diagnosis: "Stage 2 hypertension with stable angina",
    medicines: [
      { name: "Amlodipine 5 mg", dosage: "1 tablet", frequency: "Once daily (morning)", duration: "3 months" },
      { name: "Atorvastatin 20 mg", dosage: "1 tablet", frequency: "Once daily (night)", duration: "3 months" },
      { name: "Aspirin 75 mg", dosage: "1 tablet", frequency: "Once daily after lunch", duration: "Continue" },
    ],
    tests: "Lipid profile, ECG, echocardiogram",
    advice: "Reduce salt, walk 30 minutes daily, record blood pressure every morning and bring the log to the next visit.",
  },
  Neurology: {
    diagnosis: "Migraine without aura",
    medicines: [
      { name: "Propranolol 20 mg", dosage: "1 tablet", frequency: "Twice daily", duration: "2 months" },
      { name: "Naproxen 500 mg", dosage: "1 tablet", frequency: "At headache onset, max 2/day", duration: "As needed" },
    ],
    tests: "",
    advice: "Keep a headache diary, sleep 7–8 hours at regular times, limit screen time and avoid skipping meals.",
  },
  Pediatrics: {
    diagnosis: "Viral upper respiratory tract infection",
    medicines: [
      { name: "Paracetamol syrup 120 mg/5 ml", dosage: "7.5 ml", frequency: "Every 6 hours if fever", duration: "3 days" },
      { name: "Normal saline nasal drops", dosage: "2 drops each nostril", frequency: "Three times daily", duration: "5 days" },
    ],
    tests: "",
    advice: "Plenty of fluids and breast milk/feeds. Return if breathing becomes fast, fever lasts more than 3 days or the child is unusually drowsy.",
  },
  Dermatology: {
    diagnosis: "Acne vulgaris (moderate) with post-inflammatory hyperpigmentation",
    medicines: [
      { name: "Adapalene 0.1% gel", dosage: "Pea-sized amount", frequency: "At night", duration: "3 months" },
      { name: "Doxycycline 100 mg", dosage: "1 capsule", frequency: "Once daily after food", duration: "6 weeks" },
      { name: "Sunscreen SPF 50", dosage: "Apply generously", frequency: "Every morning", duration: "Continue" },
    ],
    tests: "",
    advice: "Use a gentle cleanser twice daily and do not squeeze pimples. Results usually show after 6–8 weeks.",
  },
  Orthopedics: {
    diagnosis: "Mechanical low back pain with left L5 radiculopathy",
    medicines: [
      { name: "Etoricoxib 90 mg", dosage: "1 tablet", frequency: "Once daily after food", duration: "7 days" },
      { name: "Tolperisone 150 mg", dosage: "1 tablet", frequency: "Twice daily", duration: "10 days" },
    ],
    tests: "MRI of the lumbar spine if pain persists after 4 weeks",
    advice: "Start physiotherapy (core strengthening). Avoid lifting heavy objects and use a firm mattress.",
  },
  "General Medicine": {
    diagnosis: "Type 2 diabetes mellitus (newly diagnosed)",
    medicines: [
      { name: "Metformin 500 mg", dosage: "1 tablet", frequency: "Twice daily with meals", duration: "3 months" },
    ],
    tests: "HbA1c, fasting lipid profile, serum creatinine, urine for microalbumin",
    advice: "Diabetic diet chart provided. Walk 30–45 minutes daily and check fasting sugar twice a week.",
  },
};

export const REVIEWS = [
  [5, "Very patient and explained everything in simple words. The online consultation started exactly on time."],
  [5, "Doctor listened carefully and did not rush. My blood pressure is finally under control."],
  [5, "Booking the slot and paying took two minutes. The prescription PDF was very clear."],
  [4, "Good consultation and helpful advice. The chamber was a little crowded but my slot was respected."],
  [5, "My son was comfortable with the doctor. She explained the inhaler technique step by step."],
  [4, "Clear diagnosis and the medicines worked within a week. Would visit again."],
  [5, "The video call quality was good and I did not have to travel from Narayanganj."],
  [5, "Excellent follow-up. The doctor reviewed my previous reports and adjusted the dose."],
  [4, "Helpful and kind. Waiting time was under 10 minutes thanks to the fixed slot."],
  [5, "Finally a dermatologist who explained why my acne kept coming back. Skin is much better."],
  [3, "Consultation was fine but felt a bit short. Advice was useful."],
  [5, "The AI assistant pointed me to Neurology and this doctor was exactly the right choice."],
];

export const TICKETS = [
  {
    name: "Sumaiya Islam", email: "sumaiya.islam@caresync.com", category: "Payment & refund",
    subject: "Refund status for cancelled appointment",
    message: "I cancelled my dermatology appointment two days before the date. Could you confirm when the refund will reach my card?",
    status: "Open",
  },
  {
    name: "Mohammad Selim", email: "selim.reza@example.com", category: "Doctor verification",
    subject: "How long does doctor verification take?",
    message: "I registered as a doctor yesterday and uploaded my BMDC certificate. How long does the verification usually take?",
    status: "Open",
  },
  {
    name: "Tanjim Hasan", email: "tanjim.hasan@caresync.com", category: "Technical problem",
    subject: "Video link did not open on my phone",
    message: "The join video button opened a blank page on my Android phone. It worked from my laptop. Please check.",
    status: "Resolved",
  },
];
