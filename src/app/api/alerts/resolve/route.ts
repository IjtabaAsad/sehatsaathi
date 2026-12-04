import { NextResponse } from "next/server";
import { DEMO_PATIENT_ID, getSupabaseAdmin } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      alertId?: string;
      patientId?: string;
    };

    if (!body.alertId?.trim()) {
      return NextResponse.json(
        { ok: false, error: "alertId is required." },
        { status: 400 }
      );
    }

    const patientId = body.patientId?.trim() || DEMO_PATIENT_ID;
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("alerts")
      .update({ is_resolved: true })
      .eq("id", body.alertId.trim())
      .eq("patient_id", patientId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed resolving alert: ${error?.message ?? "not found"}`);
    }

    await supabase.from("agent_events").insert({
      patient_id: patientId,
      agent_name: "EscalationAgent",
      action_summary: "Caregiver acknowledged and resolved the active alert.",
      reasoning_json: {
        alert_id: data.id,
        resolved: true,
      },
    });

    return NextResponse.json({
      ok: true,
      alert: data,
    });
  } catch (error) {
    console.error("Resolve alert error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
