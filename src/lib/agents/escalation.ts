import crypto from "node:crypto";
import { Type, type Schema } from "@google/genai";
import { computeClinicalStats, fetchPatientContext } from "@/lib/clinical";
import { generateStructuredJson } from "@/lib/gemini";
import { DEMO_PATIENT_ID, getSupabaseAdmin } from "@/lib/supabase";
import type { AlertRecord, RiskLevel } from "@/lib/types";

interface EscalationOutput {
  whatsapp_preview: string;
  doctor_brief_md: string;
}

const ESCALATION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    whatsapp_preview: {
      type: Type.STRING,
      description:
        "Concise urgent/attention WhatsApp or SMS message for the family caregiver (max 450 chars).",
    },
    doctor_brief_md: {
      type: Type.STRING,
      description:
        "1-page structured Markdown clinical brief for the physician (max 500 words).",
    },
  },
  required: ["whatsapp_preview", "doctor_brief_md"],
};

export interface RunEscalationParams {
  patientId?: string;
  riskLevel: RiskLevel;
  reason: string;
  isEmergency?: boolean;
  triggerMode?: "auto_triage" | "manual_brief";
}

export interface EscalationResult {
  alert: AlertRecord;
  whatsapp_preview: string;
  doctor_brief_md: string;
}

/**
 * Agent 4: Generates caregiver WhatsApp/SMS preview + 1-page Doctor Visit Brief
 * and persists the alert + share_token in Supabase.
 */
export async function runEscalationAgent(
  params: RunEscalationParams
): Promise<EscalationResult> {
  const patientId = params.patientId ?? DEMO_PATIENT_ID;
  const triggerMode = params.triggerMode ?? "auto_triage";
  const isEmergency = Boolean(params.isEmergency);
  const supabase = getSupabaseAdmin();

  const context = await fetchPatientContext(patientId, 14);
  const stats = computeClinicalStats(
    context.vitals,
    context.checkins,
    context.todayMedLogs,
    context.patient.medications_json.length,
    14
  );

  const recentVitalsList = context.vitals
    .slice(-14)
    .map((v) =>
      v.type === "bp"
        ? `- ${v.created_at.slice(0, 10)}: BP ${v.systolic}/${v.diastolic} mmHg (${v.source})`
        : `- ${v.created_at.slice(0, 10)}: Blood Sugar ${v.sugar_mg_dl} mg/dL (${v.source})`
    )
    .join("\n");

  const recentCheckinsList = context.checkins
    .slice(-10)
    .map(
      (c) =>
        `- ${c.created_at.slice(0, 10)}: meds_taken=${c.meds_taken}, severity=${c.severity}, symptoms=[${c.symptoms.join(", ")}], note="${c.transcript_en || c.transcript_roman || c.transcript_urdu}"`
    )
    .join("\n");

  const prompt = `
Patient: ${context.patient.name}, Age ${context.patient.age}
Conditions: ${context.patient.conditions.join(", ")}
Medications: ${context.patient.medications_json.map((m) => `${m.name} ${m.dosage} (${m.slot})`).join("; ")}
Caregiver: ${context.patient.caregiver_name} (${context.patient.caregiver_phone})
Current Risk Level: ${params.riskLevel.toUpperCase()} ${isEmergency ? "(CRITICAL EMERGENCY — CALL 1122 / VISIT ER)" : ""}
Triage Reason: ${params.reason}

Exact 14-Day Deterministic Summary (use these exact numbers):
- BP readings count: ${stats.bpCount}
- Average BP: ${stats.avgSystolic ?? "N/A"}/${stats.avgDiastolic ?? "N/A"} mmHg
- Peak BP: ${stats.peakSystolic ?? "N/A"}/${stats.peakDiastolic ?? "N/A"} mmHg
- Latest BP: ${stats.latestBp ? `${stats.latestBp.systolic}/${stats.latestBp.diastolic} mmHg` : "N/A"}
- Sugar readings count: ${stats.sugarCount}
- Average Sugar: ${stats.avgSugar ?? "N/A"} mg/dL
- Peak Sugar: ${stats.peakSugar ?? "N/A"} mg/dL
- Latest Sugar: ${stats.latestSugar ? `${stats.latestSugar.sugar_mg_dl} mg/dL` : "N/A"}
- Medication Adherence: ${stats.adherencePct}% (${stats.medsTakenCount}/${stats.checkinCount} check-ins, ${stats.missedMedsCount} missed)
- Today's Logged Doses: ${stats.todayMedsTaken}/${stats.todayMedsTotal}
- Reported Symptoms: ${stats.reportedSymptoms.length > 0 ? stats.reportedSymptoms.join(", ") : "None"}

Recent Vitals Timeline:
${recentVitalsList || "No recent vitals."}

Recent Check-ins:
${recentCheckinsList || "No recent check-ins."}
`.trim();

  const generated = await generateStructuredJson<EscalationOutput>({
    systemInstruction: `You are Agent 4 (Escalation & Doctor-Brief Agent) for SehatSaathi.
SAFETY RULES:
- NEVER diagnose a disease or prescribe/change medication doses.
- Use ONLY the exact numbers provided in the prompt; never invent readings.
- If isEmergency is true, explicitly urge calling Rescue 1122 or going to the nearest Emergency Room immediately in whatsapp_preview.
- For whatsapp_preview: Write a clear, actionable English/Roman-friendly message addressed to ${context.patient.caregiver_name} summarizing the risk level, key reading/symptom, and recommended safe next step.
- For doctor_brief_md: Format a crisp 1-page clinical Markdown brief in clear clinical English readable in 30 seconds with these exact sections:
  1. # Doctor Visit Brief — SehatSaathi
  2. ## Patient Profile & Active Conditions
  3. ## 14-Day Vitals Summary (Averages, Peaks & Latest)
  4. ## Medication Adherence & Check-in Patterns
  5. ## Reported Red-Flag Symptoms & Triage Assessment
  6. ## Suggested Questions for the Doctor (3-4 bullet points)
  7. > **Safety Disclaimer:** Monitoring & trend-triage support only. SehatSaathi does not provide medical diagnoses or prescribe treatments.`,
    contents: prompt,
    responseSchema: ESCALATION_SCHEMA,
    temperature: 0.2,
  });

  const shareToken = crypto.randomBytes(6).toString("hex");
  let alertRecord: AlertRecord;

  if (triggerMode === "manual_brief") {
    const latestUnresolved = context.alerts.find((a) => !a.is_resolved);
    if (latestUnresolved) {
      const { data, error } = await supabase
        .from("alerts")
        .update({
          doctor_brief_md: generated.doctor_brief_md,
          share_token: latestUnresolved.share_token || shareToken,
        })
        .eq("id", latestUnresolved.id)
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(`Failed updating alert brief: ${error?.message}`);
      }
      alertRecord = data as AlertRecord;
    } else {
      const { data, error } = await supabase
        .from("alerts")
        .insert({
          patient_id: patientId,
          risk_level: params.riskLevel,
          reason: params.reason,
          doctor_brief_md: generated.doctor_brief_md,
          is_resolved: params.riskLevel === "green",
          is_emergency: isEmergency,
          share_token: shareToken,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(`Failed saving doctor brief: ${error?.message}`);
      }
      alertRecord = data as AlertRecord;
    }
  } else {
    const { data, error } = await supabase
      .from("alerts")
      .insert({
        patient_id: patientId,
        risk_level: params.riskLevel,
        reason: params.reason,
        doctor_brief_md: generated.doctor_brief_md,
        is_resolved: false,
        is_emergency: isEmergency,
        share_token: shareToken,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed inserting caregiver alert: ${error?.message}`);
    }
    alertRecord = data as AlertRecord;
  }

  const { error: eventError } = await supabase.from("agent_events").insert({
    patient_id: patientId,
    agent_name: "EscalationAgent",
    action_summary:
      triggerMode === "manual_brief"
        ? `Generated 1-page Doctor Visit Brief (${params.riskLevel.toUpperCase()} status).`
        : isEmergency
          ? `CRITICAL 1122 EMERGENCY ESCALATION sent to ${context.patient.caregiver_name} & compiled Doctor Visit Brief.`
          : `Triggered ${params.riskLevel.toUpperCase()} caregiver alert for ${context.patient.caregiver_name} & compiled Doctor Visit Brief.`,
    reasoning_json: {
      alert_id: alertRecord.id,
      share_token: alertRecord.share_token,
      risk_level: params.riskLevel,
      is_emergency: isEmergency,
      trigger_mode: triggerMode,
      caregiver_name: context.patient.caregiver_name,
      caregiver_phone: context.patient.caregiver_phone,
      whatsapp_preview: generated.whatsapp_preview,
    },
  });

  if (eventError) {
    throw new Error(`Failed logging EscalationAgent event: ${eventError.message}`);
  }

  return {
    alert: alertRecord,
    whatsapp_preview: generated.whatsapp_preview,
    doctor_brief_md: generated.doctor_brief_md,
  };
}
