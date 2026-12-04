import { Type, type Schema } from "@google/genai";
import {
  computeClinicalStats,
  fetchPatientContext,
  type ClinicalStats,
} from "@/lib/clinical";
import { generateStructuredJson } from "@/lib/gemini";
import { DEMO_PATIENT_ID, getSupabaseAdmin } from "@/lib/supabase";
import type { Patient, RiskLevel } from "@/lib/types";
import { runEscalationAgent, type EscalationResult } from "./escalation";

interface TriageModelOutput {
  risk_level: RiskLevel;
  reason_en: string;
  reason_ur: string;
  reason_roman: string;
  clinical_patterns: string[];
  caregiver_guidance: string;
}

const TRIAGE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    risk_level: {
      type: Type.STRING,
      enum: ["green", "amber", "red"],
    },
    reason_en: {
      type: Type.STRING,
      description:
        "1-2 sentence clinical trend explanation in pure English (no Urdu/Roman words).",
    },
    reason_ur: {
      type: Type.STRING,
      description:
        "1-2 sentence clinical trend explanation in pure Urdu script (اردو).",
    },
    reason_roman: {
      type: Type.STRING,
      description:
        "1-2 sentence clinical trend explanation in conversational Roman Urdu.",
    },
    clinical_patterns: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2-4 concise observed trend bullet points.",
    },
    caregiver_guidance: {
      type: Type.STRING,
      description:
        "Safe next-step guidance for family caregiver (no diagnosis or prescribing).",
    },
  },
  required: [
    "risk_level",
    "reason_en",
    "reason_ur",
    "reason_roman",
    "clinical_patterns",
    "caregiver_guidance",
  ],
};

const CRITICAL_EMERGENCY_SYMPTOMS = [
  "chest pain",
  "seene mein dard",
  "shortness of breath",
  "trouble breathing",
  "saans",
  "fainting",
  "unconscious",
  "behoshi",
];

const RED_FLAG_SYMPTOMS = [
  ...CRITICAL_EMERGENCY_SYMPTOMS,
  "dizziness",
  "chakkar",
  "blurred vision",
  "confusion",
  "numbness",
];

function applyClinicalGuardrails(
  modelRisk: RiskLevel,
  stats: ClinicalStats,
  patient: Patient
): { riskLevel: RiskLevel; isEmergency: boolean; floorApplied: string | null } {
  const targetSys = patient.target_systolic ?? 140;
  const targetDia = patient.target_diastolic ?? 90;
  const targetSugarMax = patient.target_sugar_max ?? 180;

  const latestSys = stats.latestBp?.systolic ?? 0;
  const latestDia = stats.latestBp?.diastolic ?? 0;
  const latestSugar = stats.latestSugar?.sugar_mg_dl ?? null;
  const latestCheckin = stats.latestCheckin;
  const latestSymptoms = (latestCheckin?.symptoms ?? []).map((s) =>
    s.toLowerCase()
  );

  const hasCriticalEmergencySymptom = latestSymptoms.some((s) =>
    CRITICAL_EMERGENCY_SYMPTOMS.some((flag) => s.includes(flag))
  );
  const hasRedFlagSymptom = latestSymptoms.some((s) =>
    RED_FLAG_SYMPTOMS.some((flag) => s.includes(flag))
  );
  const missedLatestDose = latestCheckin ? !latestCheckin.meds_taken : false;

  // CRITICAL EMERGENCY 1122 RED-LINE GUARDRAIL
  if (latestSys >= 180 || latestDia >= 120) {
    return {
      riskLevel: "red",
      isEmergency: true,
      floorApplied: `Hypertensive crisis threshold reached (${latestSys}/${latestDia} mmHg >= 180/120). Call 1122 / visit ER immediately.`,
    };
  }

  if (hasCriticalEmergencySymptom) {
    return {
      riskLevel: "red",
      isEmergency: true,
      floorApplied:
        "Critical emergency symptom reported (chest pain / breathing difficulty / fainting). Call 1122 / visit ER immediately.",
    };
  }

  if (latestSugar !== null && (latestSugar >= 350 || latestSugar < 55)) {
    return {
      riskLevel: "red",
      isEmergency: true,
      floorApplied: `Critical blood sugar emergency (${latestSugar} mg/dL). Call 1122 / seek immediate ER care.`,
    };
  }

  // Standard RED escalation floors
  if (
    (latestSys >= Math.max(160, targetSys + 20) ||
      latestDia >= Math.max(95, targetDia + 5)) &&
    (hasRedFlagSymptom || missedLatestDose || latestCheckin?.severity === "high")
  ) {
    return {
      riskLevel: "red",
      isEmergency: false,
      floorApplied: `Elevated BP (${latestSys}/${latestDia} mmHg vs target ${targetSys}/${targetDia}) combined with ${hasRedFlagSymptom ? "red-flag symptoms" : "missed medication"}`,
    };
  }

  if (latestSugar !== null && (latestSugar >= 300 || latestSugar < 65)) {
    return {
      riskLevel: "red",
      isEmergency: false,
      floorApplied: `Severe blood sugar reading (${latestSugar} mg/dL)`,
    };
  }

  if (latestCheckin?.severity === "high" && hasRedFlagSymptom) {
    return {
      riskLevel: "red",
      isEmergency: false,
      floorApplied: "High-severity symptom reported in latest check-in",
    };
  }

  // Amber safety floors (using patient's personalized targets)
  if (modelRisk === "green") {
    if (latestSys > targetSys + 5 || latestDia > targetDia) {
      return {
        riskLevel: "amber",
        isEmergency: false,
        floorApplied: `BP (${latestSys}/${latestDia} mmHg) exceeded patient target (${targetSys}/${targetDia})`,
      };
    }
    if (latestSugar !== null && latestSugar > targetSugarMax + 20) {
      return {
        riskLevel: "amber",
        isEmergency: false,
        floorApplied: `Blood sugar (${latestSugar} mg/dL) exceeded patient target (${targetSugarMax} mg/dL)`,
      };
    }
    if (missedLatestDose || latestCheckin?.severity === "moderate") {
      return {
        riskLevel: "amber",
        isEmergency: false,
        floorApplied: missedLatestDose
          ? "Missed medication dose reported"
          : "Moderate symptom severity reported",
      };
    }
  }

  return { riskLevel: modelRisk, isEmergency: false, floorApplied: null };
}

export interface TriageResult {
  risk_level: RiskLevel;
  is_emergency: boolean;
  reason: string;
  reason_ur: string;
  reason_roman: string;
  clinical_patterns: string[];
  caregiver_guidance: string;
  guardrail_note: string | null;
  escalation: EscalationResult | null;
}

/**
 * Agent 3: Evaluates 14-day vitals, DB med logs, and check-in history against
 * personalized patient limits, enforces 1122 emergency guardrails, and chains to Agent 4.
 */
export async function runTriageAgent(params: {
  patientId?: string;
  triggerSource?: string;
}): Promise<TriageResult> {
  const patientId = params.patientId ?? DEMO_PATIENT_ID;
  const triggerSource = params.triggerSource ?? "manual";
  const supabase = getSupabaseAdmin();

  const context = await fetchPatientContext(patientId, 14);
  const stats = computeClinicalStats(
    context.vitals,
    context.checkins,
    context.todayMedLogs,
    context.patient.medications_json.length,
    14
  );

  const vitalsTimeline = context.vitals
    .map((v) =>
      v.type === "bp"
        ? `${v.created_at.slice(0, 16)} | BP: ${v.systolic}/${v.diastolic} mmHg`
        : `${v.created_at.slice(0, 16)} | Sugar: ${v.sugar_mg_dl} mg/dL`
    )
    .join("\n");

  const checkinsTimeline = context.checkins
    .map(
      (c) =>
        `${c.created_at.slice(0, 16)} | meds_taken=${c.meds_taken} | severity=${c.severity} | symptoms=[${c.symptoms.join(", ")}] | "${c.transcript_en || c.transcript_roman || c.transcript_urdu}"`
    )
    .join("\n");

  const prompt = `
Patient: ${context.patient.name}, Age ${context.patient.age}
Conditions: ${context.patient.conditions.join(", ")}
Personalized Targets: BP <= ${context.patient.target_systolic ?? 140}/${context.patient.target_diastolic ?? 90} mmHg, Sugar <= ${context.patient.target_sugar_max ?? 180} mg/dL
Trigger Source: ${triggerSource}

Computed 14-Day Stats:
- Latest BP: ${stats.latestBp ? `${stats.latestBp.systolic}/${stats.latestBp.diastolic}` : "N/A"} mmHg
- Avg BP: ${stats.avgSystolic ?? "N/A"}/${stats.avgDiastolic ?? "N/A"} mmHg
- Latest Sugar: ${stats.latestSugar ? stats.latestSugar.sugar_mg_dl : "N/A"} mg/dL
- Avg Sugar: ${stats.avgSugar ?? "N/A"} mg/dL
- Check-in Adherence: ${stats.adherencePct}% (${stats.missedMedsCount} missed check-ins)
- Today's Logged Medication Doses: ${stats.todayMedsTaken}/${stats.todayMedsTotal}

14-Day Vitals Log (oldest -> newest):
${vitalsTimeline || "None"}

14-Day Check-in Log (oldest -> newest):
${checkinsTimeline || "None"}
`.trim();

  const llmResult = await generateStructuredJson<TriageModelOutput>({
    systemInstruction: `You are Agent 3 (Clinical Trend & Triage Agent) for SehatSaathi.
Analyze multi-day trends rather than isolated numbers.
Triage criteria:
- "green": Readings within personalized targets, medications taken, no acute symptoms.
- "amber": Multi-day upward trend above targets, missed medication doses, or mild/moderate new symptoms.
- "red": High BP (>=160/95) especially with missed doses or dizziness/chest pain/breathlessness, critical sugar (>=300 or <65), or high-severity symptoms.
Return pure, natural explanations in all 3 fields: reason_en (English only), reason_ur (Urdu script only), and reason_roman (Roman Urdu only).
NEVER diagnose diseases or prescribe medicines.`,
    contents: prompt,
    responseSchema: TRIAGE_SCHEMA,
    temperature: 0.1,
  });

  const { riskLevel, isEmergency, floorApplied } = applyClinicalGuardrails(
    llmResult.risk_level,
    stats,
    context.patient
  );

  const finalReasonEn =
    floorApplied && (riskLevel !== llmResult.risk_level || isEmergency)
      ? `${llmResult.reason_en} [${floorApplied}]`
      : llmResult.reason_en;

  const { error: eventError } = await supabase.from("agent_events").insert({
    patient_id: patientId,
    agent_name: "TriageAgent",
    action_summary: isEmergency
      ? `EMERGENCY 1122 GUARDRAIL TRIGGERED (${triggerSource}): Immediate ER care advised.`
      : `Analyzed 14-day trend (triggered by ${triggerSource}): Risk assessed as ${riskLevel.toUpperCase()}.`,
    reasoning_json: {
      trigger_source: triggerSource,
      risk_level: riskLevel,
      is_emergency: isEmergency,
      llm_risk_level: llmResult.risk_level,
      guardrail_note: floorApplied,
      reason: finalReasonEn,
      reason_ur: llmResult.reason_ur,
      reason_roman: llmResult.reason_roman,
      clinical_patterns: llmResult.clinical_patterns,
      caregiver_guidance: llmResult.caregiver_guidance,
      stats: {
        latest_bp: stats.latestBp,
        avg_bp:
          stats.avgSystolic && stats.avgDiastolic
            ? `${stats.avgSystolic}/${stats.avgDiastolic}`
            : null,
        latest_sugar: stats.latestSugar,
        adherence_pct: stats.adherencePct,
      },
    },
  });

  if (eventError) {
    throw new Error(`Failed logging TriageAgent event: ${eventError.message}`);
  }

  let escalation: EscalationResult | null = null;
  if (riskLevel === "amber" || riskLevel === "red") {
    escalation = await runEscalationAgent({
      patientId,
      riskLevel,
      reason: finalReasonEn,
      isEmergency,
      triggerMode: "auto_triage",
    });
  }

  return {
    risk_level: riskLevel,
    is_emergency: isEmergency,
    reason: finalReasonEn,
    reason_ur: llmResult.reason_ur,
    reason_roman: llmResult.reason_roman,
    clinical_patterns: llmResult.clinical_patterns,
    caregiver_guidance: llmResult.caregiver_guidance,
    guardrail_note: floorApplied,
    escalation,
  };
}
