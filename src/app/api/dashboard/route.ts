import { cookies } from "next/headers";
import { NextResponse, connection } from "next/server";
import { computeClinicalStats, fetchPatientContext } from "@/lib/clinical";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { RiskLevel } from "@/lib/types";

export async function GET(request: Request) {
  await connection();

  const { searchParams } = new URL(request.url);
  const patientParam = searchParams.get("patientId")?.trim() || null;
  const cookieStore = await cookies();
  const caregiverIdCookie =
    cookieStore.get("sehat_caregiver_id")?.value?.trim() || null;

  try {
    const context = await fetchPatientContext(
      patientParam,
      14,
      caregiverIdCookie
    );

    const stats = computeClinicalStats(
      context.vitals,
      context.checkins,
      context.todayMedLogs,
      context.patient.medications_json.length,
      14
    );

    const activeAlerts = context.alerts.filter(
      (a) => !a.is_resolved && a.risk_level !== "green"
    );
    const latestActiveAlert = activeAlerts[0] ?? null;
    const latestTriageEvent = context.events.find(
      (e) => e.agent_name === "TriageAgent"
    );
    const latestEscalationEvent = context.events.find(
      (e) =>
        e.agent_name === "EscalationAgent" &&
        typeof e.reasoning_json?.whatsapp_preview === "string"
    );

    const currentRisk: RiskLevel =
      latestActiveAlert?.risk_level ??
      ((latestTriageEvent?.reasoning_json?.risk_level as RiskLevel | undefined) ??
        context.alerts[0]?.risk_level ??
        "green");

    const isEmergency = Boolean(
      latestActiveAlert?.is_emergency ||
        latestTriageEvent?.reasoning_json?.is_emergency
    );

    const latestTriageReason =
      latestActiveAlert?.reason ??
      (typeof latestTriageEvent?.reasoning_json?.reason === "string"
        ? latestTriageEvent.reasoning_json.reason
        : context.alerts[0]?.reason ??
          "6-day baseline stable. Monitoring active.");

    const latestTriageReasonUr =
      (latestTriageEvent?.reasoning_json?.reason_ur as string | undefined) ??
      null;
    const latestTriageReasonRoman =
      (latestTriageEvent?.reasoning_json?.reason_roman as string | undefined) ??
      null;

    const latestDoctorBriefAlert =
      context.alerts.find((a) => Boolean(a.doctor_brief_md)) ?? null;

    const latestWhatsappPreview =
      (latestEscalationEvent?.reasoning_json?.whatsapp_preview as
        | string
        | undefined) ?? null;

    return NextResponse.json({
      ok: true,
      caregiver: context.caregiver,
      patient: context.patient,
      patients: context.patients,
      subscription: context.subscription,
      payments: context.payments,
      latest_payment: context.latestPayment,
      today_med_logs: context.todayMedLogs,
      current_risk: currentRisk,
      is_emergency: isEmergency,
      latest_triage_reason: latestTriageReason,
      latest_triage_reason_ur: latestTriageReasonUr,
      latest_triage_reason_roman: latestTriageReasonRoman,
      latest_whatsapp_preview: latestWhatsappPreview,
      latest_doctor_brief_md: latestDoctorBriefAlert?.doctor_brief_md ?? null,
      share_token: latestDoctorBriefAlert?.share_token ?? null,
      stats,
      vitals: context.vitals,
      checkins: context.checkins,
      events: context.events,
      alerts: context.alerts,
      active_alerts: activeAlerts,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg === "ONBOARDING_REQUIRED") {
      let caregiver = null;
      let subscription = null;
      let payments: unknown[] = [];

      if (caregiverIdCookie) {
        const supabase = getSupabaseAdmin();
        const [cgRes, subRes, payRes] = await Promise.all([
          supabase
            .from("caregivers")
            .select("*")
            .eq("id", caregiverIdCookie)
            .maybeSingle(),
          supabase
            .from("subscriptions")
            .select("*")
            .eq("caregiver_id", caregiverIdCookie)
            .order("started_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from("payments")
            .select("*")
            .eq("caregiver_id", caregiverIdCookie)
            .order("paid_at", { ascending: false })
            .limit(10),
        ]);
        caregiver = cgRes.data ?? null;
        subscription = subRes.data ?? null;
        payments = payRes.data ?? [];
      }

      return NextResponse.json({
        ok: true,
        needs_onboarding: true,
        caregiver,
        patient: null,
        patients: [],
        subscription,
        payments,
        latest_payment: payments[0] ?? null,
        today_med_logs: [],
        current_risk: "green",
        is_emergency: false,
        latest_triage_reason: "",
        latest_triage_reason_ur: null,
        latest_triage_reason_roman: null,
        latest_whatsapp_preview: null,
        latest_doctor_brief_md: null,
        share_token: null,
        stats: null,
        vitals: [],
        checkins: [],
        events: [],
        alerts: [],
        active_alerts: [],
      });
    }
    console.error("Dashboard API error:", error);
    return NextResponse.json({ ok: false, error: msg }, { status: 400 });
  }
}
