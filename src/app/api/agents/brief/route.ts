import { NextResponse } from "next/server";
import { runEscalationAgent } from "@/lib/agents/escalation";
import { fetchPatientContext } from "@/lib/clinical";
import { formatAiErrorMessage } from "@/lib/gemini";
import { DEMO_PATIENT_ID } from "@/lib/supabase";
import type { RiskLevel } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    let patientId = DEMO_PATIENT_ID;
    let overrideRisk: RiskLevel | undefined;
    let overrideReason: string | undefined;

    try {
      const body = (await request.json()) as {
        patientId?: string;
        riskLevel?: RiskLevel;
        reason?: string;
      };
      if (body.patientId?.trim()) {
        patientId = body.patientId.trim();
      }
      if (
        body.riskLevel === "green" ||
        body.riskLevel === "amber" ||
        body.riskLevel === "red"
      ) {
        overrideRisk = body.riskLevel;
      }
      if (body.reason?.trim()) {
        overrideReason = body.reason.trim();
      }
    } catch {
      // Allow empty POST body
    }

    const context = await fetchPatientContext(patientId, 14);
    const latestTriageEvent = context.events.find(
      (e) => e.agent_name === "TriageAgent"
    );
    const activeAlert = context.alerts.find((a) => !a.is_resolved);

    const riskLevel: RiskLevel =
      overrideRisk ??
      activeAlert?.risk_level ??
      ((latestTriageEvent?.reasoning_json?.risk_level as RiskLevel | undefined) ??
        "green");

    const reason =
      overrideReason ??
      activeAlert?.reason ??
      (typeof latestTriageEvent?.reasoning_json?.reason === "string"
        ? latestTriageEvent.reasoning_json.reason
        : "Routine 14-day clinical Doctor Visit Brief generated on caregiver request.");

    const result = await runEscalationAgent({
      patientId,
      riskLevel,
      reason,
      isEmergency: Boolean(
        activeAlert?.is_emergency ||
          latestTriageEvent?.reasoning_json?.is_emergency
      ),
      triggerMode: "manual_brief",
    });

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    console.error("EscalationAgent brief error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: formatAiErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
