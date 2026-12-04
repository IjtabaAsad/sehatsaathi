import { DEMO_CAREGIVER_ID, DEMO_PATIENT_ID, getSupabaseAdmin } from "./supabase";
import type {
  AgentEvent,
  AlertRecord,
  Caregiver,
  CheckinLog,
  MedicationLog,
  Patient,
  PaymentRecord,
  SubscriptionRecord,
  VitalsLog,
} from "./types";

export interface PatientContext {
  caregiver: Caregiver | null;
  patient: Patient;
  patients: Patient[];
  subscription: SubscriptionRecord | null;
  payments: PaymentRecord[];
  latestPayment: PaymentRecord | null;
  todayMedLogs: MedicationLog[];
  vitals: VitalsLog[];
  checkins: CheckinLog[];
  events: AgentEvent[];
  alerts: AlertRecord[];
}

export interface ClinicalStats {
  daysWindow: number;
  bpCount: number;
  sugarCount: number;
  avgSystolic: number | null;
  avgDiastolic: number | null;
  peakSystolic: number | null;
  peakDiastolic: number | null;
  latestBp: { systolic: number; diastolic: number; created_at: string } | null;
  avgSugar: number | null;
  peakSugar: number | null;
  latestSugar: { sugar_mg_dl: number; created_at: string } | null;
  checkinCount: number;
  medsTakenCount: number;
  adherencePct: number;
  missedMedsCount: number;
  todayMedsTaken: number;
  todayMedsTotal: number;
  reportedSymptoms: string[];
  latestCheckin: CheckinLog | null;
}

/**
 * Resolves a patient by UUID or pairing_code. Returns null if an explicit pairing code doesn't match.
 */
export async function resolvePatientIdStrict(
  identifier?: string | null
): Promise<string | null> {
  const clean = identifier?.trim();
  if (!clean) return DEMO_PATIENT_ID;

  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      clean
    );
  if (isUuid) return clean;

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("patients")
    .select("id")
    .ilike("pairing_code", clean)
    .maybeSingle();

  return (data?.id as string | undefined) ?? null;
}

/**
 * Backward-compatible resolver defaulting to DEMO_PATIENT_ID for agent API calls.
 */
export async function resolvePatientId(
  identifier?: string | null
): Promise<string> {
  return (await resolvePatientIdStrict(identifier)) ?? DEMO_PATIENT_ID;
}

/**
 * Fetches patient profile, sibling patients (scoped to caregiver when available),
 * subscription + payment history, today's DB med logs, and 14-day clinical history.
 */
export async function fetchPatientContext(
  patientIdentifier?: string | null,
  days = 14,
  caregiverIdCookie?: string | null
): Promise<PatientContext> {
  const supabase = getSupabaseAdmin();

  // If no explicit patient identifier is given, pick the logged-in caregiver's first patient
  let resolvedId: string | null = null;
  if (patientIdentifier?.trim()) {
    resolvedId = await resolvePatientIdStrict(patientIdentifier);
    if (!resolvedId) {
      throw new Error(`Invalid family pairing code "${patientIdentifier}".`);
    }
  } else if (caregiverIdCookie?.trim()) {
    const { data: cgPatients } = await supabase
      .from("patients")
      .select("id")
      .eq("caregiver_id", caregiverIdCookie.trim())
      .order("created_at", { ascending: true })
      .limit(1);

    if (cgPatients && cgPatients.length > 0) {
      resolvedId = cgPatients[0].id as string;
    } else if (caregiverIdCookie.trim() !== DEMO_CAREGIVER_ID) {
      throw new Error("ONBOARDING_REQUIRED");
    } else {
      resolvedId = DEMO_PATIENT_ID;
    }
  } else {
    resolvedId = DEMO_PATIENT_ID;
  }

  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceIso = since.toISOString();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [patientRes, medLogsRes, vitalsRes, checkinsRes, eventsRes, alertsRes] =
    await Promise.all([
      supabase.from("patients").select("*").eq("id", resolvedId).single(),
      supabase
        .from("medication_logs")
        .select("*")
        .eq("patient_id", resolvedId)
        .eq("dose_date", todayStr),
      supabase
        .from("vitals_logs")
        .select("*")
        .eq("patient_id", resolvedId)
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: true }),
      supabase
        .from("checkin_logs")
        .select("*")
        .eq("patient_id", resolvedId)
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: true }),
      supabase
        .from("agent_events")
        .select("*")
        .eq("patient_id", resolvedId)
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("alerts")
        .select("*")
        .eq("patient_id", resolvedId)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  if (patientRes.error || !patientRes.data) {
    throw new Error(
      `Patient not found (${resolvedId}): ${patientRes.error?.message ?? "run /api/demo/reset first"}`
    );
  }
  if (vitalsRes.error) {
    throw new Error(`Failed loading vitals: ${vitalsRes.error.message}`);
  }
  if (checkinsRes.error) {
    throw new Error(`Failed loading check-ins: ${checkinsRes.error.message}`);
  }
  if (eventsRes.error) {
    throw new Error(`Failed loading agent events: ${eventsRes.error.message}`);
  }
  if (alertsRes.error) {
    throw new Error(`Failed loading alerts: ${alertsRes.error.message}`);
  }

  const patient = patientRes.data as Patient;
  const activeCaregiverId =
    caregiverIdCookie?.trim() || patient.caregiver_id || null;

  let caregiver: Caregiver | null = null;
  let patients: Patient[] = [patient];
  let subscription: SubscriptionRecord | null = null;
  let payments: PaymentRecord[] = [];

  if (activeCaregiverId) {
    const [cgRes, allPatientsRes, subRes, payRes] = await Promise.all([
      supabase
        .from("caregivers")
        .select("*")
        .eq("id", activeCaregiverId)
        .maybeSingle(),
      supabase
        .from("patients")
        .select("*")
        .eq("caregiver_id", activeCaregiverId)
        .order("created_at", { ascending: true }),
      supabase
        .from("subscriptions")
        .select("*")
        .eq("caregiver_id", activeCaregiverId)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("payments")
        .select("*")
        .eq("caregiver_id", activeCaregiverId)
        .order("paid_at", { ascending: false })
        .limit(10),
    ]);
    caregiver = (cgRes.data as Caregiver | null) ?? null;
    if (allPatientsRes.data && allPatientsRes.data.length > 0) {
      patients = allPatientsRes.data as Patient[];
    }
    subscription = (subRes.data as SubscriptionRecord | null) ?? null;
    payments = (payRes.data ?? []) as PaymentRecord[];
  }

  return {
    caregiver,
    patient,
    patients,
    subscription,
    payments,
    latestPayment: payments[0] ?? null,
    todayMedLogs: (medLogsRes.data ?? []) as MedicationLog[],
    vitals: (vitalsRes.data ?? []) as VitalsLog[],
    checkins: (checkinsRes.data ?? []) as CheckinLog[],
    events: (eventsRes.data ?? []) as AgentEvent[],
    alerts: (alertsRes.data ?? []) as AlertRecord[],
  };
}

/**
 * Computes exact deterministic averages, peaks, adherence, today's DB med count, and symptoms.
 */
export function computeClinicalStats(
  vitals: VitalsLog[],
  checkins: CheckinLog[],
  todayMedLogs: MedicationLog[] = [],
  totalScheduledMeds = 0,
  daysWindow = 14
): ClinicalStats {
  const bpReadings = vitals.filter(
    (v) => v.type === "bp" && v.systolic != null && v.diastolic != null
  );
  const sugarReadings = vitals.filter(
    (v) => v.type === "sugar" && v.sugar_mg_dl != null
  );

  const avgSystolic =
    bpReadings.length > 0
      ? Math.round(
          bpReadings.reduce((sum, r) => sum + (r.systolic ?? 0), 0) /
            bpReadings.length
        )
      : null;

  const avgDiastolic =
    bpReadings.length > 0
      ? Math.round(
          bpReadings.reduce((sum, r) => sum + (r.diastolic ?? 0), 0) /
            bpReadings.length
        )
      : null;

  let peakBp: VitalsLog | null = null;
  for (const r of bpReadings) {
    if (!peakBp || (r.systolic ?? 0) > (peakBp.systolic ?? 0)) {
      peakBp = r;
    }
  }

  const latestBpRow = bpReadings.at(-1) ?? null;

  const avgSugar =
    sugarReadings.length > 0
      ? Math.round(
          sugarReadings.reduce((sum, r) => sum + (r.sugar_mg_dl ?? 0), 0) /
            sugarReadings.length
        )
      : null;

  const peakSugar =
    sugarReadings.length > 0
      ? Math.max(...sugarReadings.map((r) => r.sugar_mg_dl ?? 0))
      : null;

  const latestSugarRow = sugarReadings.at(-1) ?? null;

  const medsTakenCount = checkins.filter((c) => c.meds_taken).length;
  const missedMedsCount = checkins.length - medsTakenCount;
  const todayMedsTaken = todayMedLogs.filter((m) => m.taken).length;

  const totalAdherenceEvents = checkins.length + todayMedLogs.length;
  const totalAdherenceDone = medsTakenCount + todayMedsTaken;
  const adherencePct =
    totalAdherenceEvents > 0
      ? Math.round((totalAdherenceDone / totalAdherenceEvents) * 100)
      : 100;

  const symptomSet = new Set<string>();
  for (const c of checkins) {
    for (const s of c.symptoms ?? []) {
      const normalized = s.trim().toLowerCase();
      if (normalized) {
        symptomSet.add(normalized);
      }
    }
  }

  return {
    daysWindow,
    bpCount: bpReadings.length,
    sugarCount: sugarReadings.length,
    avgSystolic,
    avgDiastolic,
    peakSystolic: peakBp?.systolic ?? null,
    peakDiastolic: peakBp?.diastolic ?? null,
    latestBp:
      latestBpRow && latestBpRow.systolic != null && latestBpRow.diastolic != null
        ? {
            systolic: latestBpRow.systolic,
            diastolic: latestBpRow.diastolic,
            created_at: latestBpRow.created_at,
          }
        : null,
    avgSugar,
    peakSugar,
    latestSugar:
      latestSugarRow && latestSugarRow.sugar_mg_dl != null
        ? {
            sugar_mg_dl: latestSugarRow.sugar_mg_dl,
            created_at: latestSugarRow.created_at,
          }
        : null,
    checkinCount: checkins.length,
    medsTakenCount,
    adherencePct,
    missedMedsCount,
    todayMedsTaken,
    todayMedsTotal: totalScheduledMeds,
    reportedSymptoms: Array.from(symptomSet),
    latestCheckin: checkins.at(-1) ?? null,
  };
}
