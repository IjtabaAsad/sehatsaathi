import { NextResponse, connection } from "next/server";
import { computeClinicalStats, fetchPatientContext } from "@/lib/clinical";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  await connection();

  try {
    const { token } = await params;
    const supabase = getSupabaseAdmin();

    const { data: alert, error } = await supabase
      .from("alerts")
      .select("*")
      .eq("share_token", token)
      .maybeSingle();

    if (error || !alert) {
      return NextResponse.json(
        { ok: false, error: "Shared Doctor Brief not found." },
        { status: 404 }
      );
    }

    const context = await fetchPatientContext(alert.patient_id, 14);
    const stats = computeClinicalStats(
      context.vitals,
      context.checkins,
      context.todayMedLogs,
      context.patient.medications_json.length,
      14
    );

    return NextResponse.json({
      ok: true,
      alert,
      patient: context.patient,
      stats,
    });
  } catch (error) {
    console.error("Share brief error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
