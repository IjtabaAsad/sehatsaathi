import {
  DEMO_CAREGIVER_ID,
  DEMO_PATIENT_2_ID,
  DEMO_PATIENT_ID,
  getSupabaseAdmin,
} from "./supabase";
import type { MedicationItem } from "./types";

const ABBA_MEDICATIONS: MedicationItem[] = [
  {
    id: "med-subah-1",
    name: "Metformin 500mg",
    dosage: "1 tablet",
    slot: "subah",
    time_label: "8:30 AM (After Breakfast)",
    purpose: "Blood Sugar control",
  },
  {
    id: "med-subah-2",
    name: "Amlodipine 5mg",
    dosage: "1 tablet",
    slot: "subah",
    time_label: "8:30 AM",
    purpose: "Blood Pressure control",
  },
  {
    id: "med-dopahar-1",
    name: "Metformin 500mg",
    dosage: "1 tablet",
    slot: "dopahar",
    time_label: "2:00 PM (After Lunch)",
    purpose: "Blood Sugar control",
  },
  {
    id: "med-raat-1",
    name: "Losartan 50mg",
    dosage: "1 tablet",
    slot: "raat",
    time_label: "9:30 PM (Before Sleep)",
    purpose: "Evening Blood Pressure control",
  },
];

const AMMI_MEDICATIONS: MedicationItem[] = [
  {
    id: "ammi-subah-1",
    name: "Valsartan 80mg",
    dosage: "1 tablet",
    slot: "subah",
    time_label: "8:00 AM",
    purpose: "Blood Pressure control",
  },
  {
    id: "ammi-raat-1",
    name: "Calcium + Vitamin D3",
    dosage: "1 tablet",
    slot: "raat",
    time_label: "9:00 PM",
    purpose: "Bone & joint support",
  },
];

function daysAgoIso(daysAgo: number, hourLocal = 9, minute = 0): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hourLocal, minute, 0, 0);
  return date.toISOString();
}

const ABBA_BASELINE_VITALS = [
  { daysAgo: 6, bp: [126, 80], sugar: 118 },
  { daysAgo: 5, bp: [128, 82], sugar: 124 },
  { daysAgo: 4, bp: [130, 82], sugar: 121 },
  { daysAgo: 3, bp: [129, 80], sugar: 128 },
  { daysAgo: 2, bp: [132, 84], sugar: 125 },
  { daysAgo: 1, bp: [134, 84], sugar: 130 },
] as const;

const AMMI_BASELINE_VITALS = [
  { daysAgo: 6, bp: [120, 78], sugar: 104 },
  { daysAgo: 5, bp: [122, 80], sugar: 108 },
  { daysAgo: 4, bp: [124, 78], sugar: 102 },
  { daysAgo: 3, bp: [121, 78], sugar: 106 },
  { daysAgo: 2, bp: [124, 80], sugar: 109 },
  { daysAgo: 1, bp: [126, 80], sugar: 105 },
] as const;

const ABBA_CHECKINS = [
  {
    daysAgo: 6,
    transcript_urdu: "صبح اور رات کی دوائی وقت پر لے لی، طبیعت بالکل ٹھیک ہے۔",
    transcript_roman: "Subah aur raat ki dawai waqt par le li, tabiyat bilkul theek hai.",
    transcript_en: "Took both morning and night medicines on time; feeling completely fine.",
    agent_reply_urdu: "شاباش ابا جان! آپ نے وقت پر دوائی لی، یہ بہت اچھی بات ہے۔ اپنا خیال رکھیں۔",
    agent_reply_roman: "Shabash Abba Jan! Aap ne waqt par dawai li, yeh bohot achi baat hai. Apna khayal rakhein.",
    agent_reply_en: "Well done! Taking your medicines on time keeps your readings steady.",
  },
  {
    daysAgo: 5,
    transcript_urdu: "آج ناشتہ ہلکا کیا اور دوائی بھی کھا لی، کوئی مسئلہ نہیں۔",
    transcript_roman: "Aaj nashta halka kiya aur dawai bhi kha li, koi masla nahi.",
    transcript_en: "Had a light breakfast and took my medicine without any issue.",
    agent_reply_urdu: "بہت خوب! شوگر اور بلڈ پریشر دونوں کنٹرول میں ہیں۔ پانی پیتے رہیں۔",
    agent_reply_roman: "Bohot khoob! Sugar aur BP dono control mein hain. Paani barabar peete rahein.",
    agent_reply_en: "Great job! Both blood sugar and blood pressure remain well controlled.",
  },
  {
    daysAgo: 4,
    transcript_urdu: "صبح چہل قدمی کی اور ساری گولیاں وقت پر کھائی ہیں۔",
    transcript_roman: "Subah walk ki aur saari goliyan time se li hain.",
    transcript_en: "Went for a morning walk and took all scheduled tablets on time.",
    agent_reply_urdu: "ماشاءاللہ، روزانہ ہلکی چہل قدمی اور وقت پر دوائی آپ کی صحت کے لیے بہترین ہے۔",
    agent_reply_roman: "MashAllah, rozana ki halki walk aur waqt par dawai aapki sehat ke liye behtareen hai.",
    agent_reply_en: "Daily light walking combined with timely medication is excellent for your health.",
  },
  {
    daysAgo: 3,
    transcript_urdu: "دوائی پوری لی ہے، رات کو نیند بھی اچھی آئی۔",
    transcript_roman: "Dawai poori li hai, neend bhi achi aayi raat ko.",
    transcript_en: "Took all medicines and slept well last night.",
    agent_reply_urdu: "الحمدللہ! اچھی نیند اور باقاعدہ دوائی سے بلڈ پریشر مستحکم رہتا ہے۔",
    agent_reply_roman: "Alhamdulillah! Achi neend aur baqaida dawai se BP stable rehta hai.",
    agent_reply_en: "Restful sleep and consistent dosing help maintain stable blood pressure.",
  },
  {
    daysAgo: 2,
    transcript_urdu: "صبح دوپہر رات تینوں وقت کی دوائی لی، شام کو ہلکی تھکان تھی۔",
    transcript_roman: "Subah dopahar raat teeno waqt ki dawai li, halka thakan thi shaam ko.",
    transcript_en: "Took morning, afternoon, and night doses; felt mild fatigue in the evening.",
    agent_reply_urdu: "بتانے کا شکریہ۔ تھوڑا آرام کریں اور کل صبح دوبارہ بلڈ پریشر چیک کریں۔",
    agent_reply_roman: "Shukriya batane ka Abba Jan. Aaram karein aur kal subah dobara BP zaroor check karein.",
    agent_reply_en: "Thank you for sharing. Please rest and recheck your blood pressure tomorrow morning.",
  },
  {
    daysAgo: 1,
    transcript_urdu: "ساری دوائیاں لے لی ہیں، ابھی طبیعت بالکل ٹھیک محسوس ہو رہی ہے۔",
    transcript_roman: "Saari dawaiyan le li hain, abhi tabiyat theek mehsoos ho rahi hai.",
    transcript_en: "Took all medicines; feeling well right now.",
    agent_reply_urdu: "بہت اچھا! پچھلے چھ دن کا ریکارڈ مستحکم ہے۔ کل صبح پھر بات ہو گی۔",
    agent_reply_roman: "Bohot acha! Pichle 6 din ka record stable hai. Kal subah phir baat hogi.",
    agent_reply_en: "Excellent! Your 6-day record looks stable. We will check in again tomorrow.",
  },
] as const;

export interface SeedResult {
  caregiver_id: string;
  patient_id: string;
  patient_name: string;
  patients_seeded: number;
  vitals_inserted: number;
  checkins_inserted: number;
  events_inserted: number;
  alerts_inserted: number;
}

/**
 * Clears existing demo records and restores the clean 2-patient 6-day Green baseline
 * plus pre-seeded Caregiver & Family Care Plan subscription.
 */
export async function resetDemoData(): Promise<SeedResult> {
  const supabase = getSupabaseAdmin();
  const nilUuid = "00000000-0000-0000-0000-000000000000";

  const clearOrder = [
    "medication_logs",
    "alerts",
    "agent_events",
    "checkin_logs",
    "vitals_logs",
    "payments",
    "subscriptions",
    "patients",
    "caregivers",
  ] as const;

  for (const table of clearOrder) {
    const { error } = await supabase.from(table).delete().neq("id", nilUuid);
    if (error) {
      throw new Error(`Failed clearing table "${table}": ${error.message}`);
    }
  }

  // 1. Insert Demo Caregiver
  const { error: cgError } = await supabase.from("caregivers").insert({
    id: DEMO_CAREGIVER_ID,
    full_name: "Bilal Tariq",
    email: "demo@sehatsaathi.pk",
    phone: "+92 300 1234567",
    preferred_lang: "en",
  });
  if (cgError) {
    throw new Error(`Failed inserting demo caregiver: ${cgError.message}`);
  }

  // 2. Insert Active Family Care Plan + Paid PKR Invoice
  const renewsAt = new Date();
  renewsAt.setDate(renewsAt.getDate() + 30);

  const { data: subRow, error: subError } = await supabase
    .from("subscriptions")
    .insert({
      caregiver_id: DEMO_CAREGIVER_ID,
      plan_code: "family",
      plan_name: "Family Care Plan",
      price_pkr: 1499,
      billing_cycle: "monthly",
      status: "active",
      renews_at: renewsAt.toISOString(),
    })
    .select("*")
    .single();
  if (subError || !subRow) {
    throw new Error(`Failed inserting demo subscription: ${subError?.message}`);
  }

  const { error: payError } = await supabase.from("payments").insert({
    caregiver_id: DEMO_CAREGIVER_ID,
    subscription_id: subRow.id,
    amount_pkr: 1499,
    payment_method: "jazzcash",
    account_masked: "0300-***4567",
    invoice_number: "INV-2026-1001",
    status: "paid",
  });
  if (payError) {
    throw new Error(`Failed inserting demo payment: ${payError.message}`);
  }

  // 3. Insert 2 Seeded Patients (Abba Jan + Ammi Jan)
  const { error: patientError } = await supabase.from("patients").insert([
    {
      id: DEMO_PATIENT_ID,
      caregiver_id: DEMO_CAREGIVER_ID,
      name: "Tariq Mehmood (Abba Jan)",
      age: 64,
      conditions: ["Type 2 Diabetes", "Hypertension"],
      medications_json: ABBA_MEDICATIONS,
      caregiver_name: "Bilal Tariq",
      caregiver_phone: "+92 300 1234567",
      pairing_code: "ABBA-640",
      preferred_lang: "ur",
      voice_persona: "Kore",
      target_systolic: 140,
      target_diastolic: 90,
      target_sugar_max: 180,
      allergies: ["Sulfa drugs"],
      doctor_name: "Dr. Kamran Siddiqui",
      doctor_phone: "+92 321 9876543",
    },
    {
      id: DEMO_PATIENT_2_ID,
      caregiver_id: DEMO_CAREGIVER_ID,
      name: "Zainab Bibi (Ammi Jan)",
      age: 59,
      conditions: ["Hypertension", "Osteoarthritis"],
      medications_json: AMMI_MEDICATIONS,
      caregiver_name: "Bilal Tariq",
      caregiver_phone: "+92 300 1234567",
      pairing_code: "AMMI-590",
      preferred_lang: "ur",
      voice_persona: "Charon",
      target_systolic: 135,
      target_diastolic: 85,
      target_sugar_max: 160,
      allergies: [],
      doctor_name: "Dr. Kamran Siddiqui",
      doctor_phone: "+92 321 9876543",
    },
  ]);

  if (patientError) {
    throw new Error(`Failed inserting demo patients: ${patientError.message}`);
  }

  // 4. Insert 6 days of BP & Sugar readings for both parents
  const abbaVitals = ABBA_BASELINE_VITALS.flatMap((entry) => [
    {
      patient_id: DEMO_PATIENT_ID,
      type: "bp" as const,
      systolic: entry.bp[0],
      diastolic: entry.bp[1],
      sugar_mg_dl: null,
      source: "vision" as const,
      image_url: null,
      created_at: daysAgoIso(entry.daysAgo, 9, 15),
    },
    {
      patient_id: DEMO_PATIENT_ID,
      type: "sugar" as const,
      systolic: null,
      diastolic: null,
      sugar_mg_dl: entry.sugar,
      source: "vision" as const,
      image_url: null,
      created_at: daysAgoIso(entry.daysAgo, 9, 30),
    },
  ]);

  const ammiVitals = AMMI_BASELINE_VITALS.flatMap((entry) => [
    {
      patient_id: DEMO_PATIENT_2_ID,
      type: "bp" as const,
      systolic: entry.bp[0],
      diastolic: entry.bp[1],
      sugar_mg_dl: null,
      source: "vision" as const,
      image_url: null,
      created_at: daysAgoIso(entry.daysAgo, 10, 0),
    },
    {
      patient_id: DEMO_PATIENT_2_ID,
      type: "sugar" as const,
      systolic: null,
      diastolic: null,
      sugar_mg_dl: entry.sugar,
      source: "vision" as const,
      image_url: null,
      created_at: daysAgoIso(entry.daysAgo, 10, 15),
    },
  ]);

  const allVitals = [...abbaVitals, ...ammiVitals];
  const { error: vitalsError } = await supabase.from("vitals_logs").insert(allVitals);
  if (vitalsError) {
    throw new Error(`Failed inserting baseline vitals: ${vitalsError.message}`);
  }

  // 5. Insert 6 days of trilingual check-ins for Abba Jan + 2 for Ammi Jan
  const abbaCheckins = ABBA_CHECKINS.map((entry) => ({
    patient_id: DEMO_PATIENT_ID,
    transcript_urdu: entry.transcript_urdu,
    transcript_roman: entry.transcript_roman,
    transcript_en: entry.transcript_en,
    meds_taken: true,
    symptoms: [] as string[],
    severity: "low" as const,
    agent_reply_urdu: entry.agent_reply_urdu,
    agent_reply_roman: entry.agent_reply_roman,
    agent_reply_en: entry.agent_reply_en,
    created_at: daysAgoIso(entry.daysAgo, 20, 0),
  }));

  const ammiCheckins = [
    {
      patient_id: DEMO_PATIENT_2_ID,
      transcript_urdu: "صبح کی دوائی کھا لی ہے، گھٹنوں میں آج ہلکا آرام ہے۔",
      transcript_roman: "Subah ki dawai kha li hai, ghutno mein aaj halka aaram hai.",
      transcript_en: "Took morning medicine; knee discomfort feels lighter today.",
      meds_taken: true,
      symptoms: [] as string[],
      severity: "low" as const,
      agent_reply_urdu: "الحمدللہ امی جان، آرام کریں اور دوائی وقت پر جاری رکھیں۔",
      agent_reply_roman: "Alhamdulillah Ammi Jan, aaram karein aur dawai waqt par jaari rakhein.",
      agent_reply_en: "Glad to hear that. Continue resting and taking your scheduled doses.",
      created_at: daysAgoIso(1, 19, 30),
    },
  ];

  const { error: checkinError } = await supabase
    .from("checkin_logs")
    .insert([...abbaCheckins, ...ammiCheckins]);
  if (checkinError) {
    throw new Error(`Failed inserting baseline check-ins: ${checkinError.message}`);
  }

  // 6. Seed today's Morning medication logs (Subah taken, Dopahar/Raat pending)
  const todayStr = new Date().toISOString().slice(0, 10);
  await supabase.from("medication_logs").insert([
    {
      patient_id: DEMO_PATIENT_ID,
      med_id: "med-subah-1",
      med_name: "Metformin 500mg",
      slot: "subah",
      dose_date: todayStr,
      taken: true,
    },
    {
      patient_id: DEMO_PATIENT_ID,
      med_id: "med-subah-2",
      med_name: "Amlodipine 5mg",
      slot: "subah",
      dose_date: todayStr,
      taken: true,
    },
  ]);

  // 7. Insert baseline agent trace events
  const eventRows = [
    {
      patient_id: DEMO_PATIENT_ID,
      agent_name: "VisionAgent",
      action_summary: "Logged Day 6 home BP (134/84 mmHg) & Sugar (130 mg/dL) from device photos.",
      reasoning_json: {
        bp: { systolic: 134, diastolic: 84 },
        sugar_mg_dl: 130,
        clarity: "clear",
      },
      created_at: daysAgoIso(1, 9, 32),
    },
    {
      patient_id: DEMO_PATIENT_ID,
      agent_name: "VoiceAgent",
      action_summary: "Completed Urdu evening check-in: 100% medications taken, no red-flag symptoms.",
      reasoning_json: {
        meds_taken: true,
        symptoms: [],
        severity: "low",
      },
      created_at: daysAgoIso(1, 20, 1),
    },
    {
      patient_id: DEMO_PATIENT_ID,
      agent_name: "TriageAgent",
      action_summary: "Evaluated 6-day baseline trend: Status GREEN (Stable). Continue routine monitoring.",
      reasoning_json: {
        risk_level: "green",
        is_emergency: false,
        reason:
          "6-day baseline stable: BP 126-134/80-84 mmHg, Sugar 118-130 mg/dL, 100% adherence.",
        reason_ur:
          "پچھلے چھ دن کی ریڈنگز محفوظ حد میں ہیں اور دوائیاں وقت پر لی گئی ہیں۔",
        reason_roman:
          "Pichle 6 din ki readings safe limit mein hain aur dawaiyan waqt par li gayi hain.",
        adherence_rate_pct: 100,
      },
      created_at: daysAgoIso(1, 20, 2),
    },
    {
      patient_id: DEMO_PATIENT_2_ID,
      agent_name: "TriageAgent",
      action_summary: "Evaluated 6-day baseline trend for Ammi Jan: Status GREEN (Stable).",
      reasoning_json: {
        risk_level: "green",
        is_emergency: false,
        reason: "6-day BP stable (120-126/78-80 mmHg) and Sugar 102-109 mg/dL.",
        reason_ur: "چھ دن سے بلڈ پریشر اور شوگر بالکل مستحکم ہیں۔",
        reason_roman: "6 din se BP aur Sugar bilkul stable hain.",
      },
      created_at: daysAgoIso(1, 19, 35),
    },
  ];

  const { error: eventsError } = await supabase.from("agent_events").insert(eventRows);
  if (eventsError) {
    throw new Error(`Failed inserting baseline agent events: ${eventsError.message}`);
  }

  // 8. Insert baseline Green status alerts
  const { error: alertsError } = await supabase.from("alerts").insert([
    {
      patient_id: DEMO_PATIENT_ID,
      risk_level: "green",
      reason:
        "6-day baseline stable: BP 126-134/80-84 mmHg, Sugar 118-130 mg/dL, 100% medication adherence, and no acute symptoms.",
      doctor_brief_md: null,
      is_resolved: true,
      is_emergency: false,
      created_at: daysAgoIso(1, 20, 2),
    },
    {
      patient_id: DEMO_PATIENT_2_ID,
      risk_level: "green",
      reason:
        "6-day baseline stable: BP 120-126/78-80 mmHg, Sugar 102-109 mg/dL, routine monitoring active.",
      doctor_brief_md: null,
      is_resolved: true,
      is_emergency: false,
      created_at: daysAgoIso(1, 19, 35),
    },
  ]);

  if (alertsError) {
    throw new Error(`Failed inserting baseline alert status: ${alertsError.message}`);
  }

  return {
    caregiver_id: DEMO_CAREGIVER_ID,
    patient_id: DEMO_PATIENT_ID,
    patient_name: "Tariq Mehmood (Abba Jan)",
    patients_seeded: 2,
    vitals_inserted: allVitals.length,
    checkins_inserted: abbaCheckins.length + ammiCheckins.length,
    events_inserted: eventRows.length,
    alerts_inserted: 2,
  };
}
