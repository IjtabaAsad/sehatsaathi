import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { MedicationItem } from "@/lib/types";

const PLAN_CONFIG = {
  free: { name: "Starter Trial", monthly: 0, annual: 0 },
  family: { name: "Family Care Plan", monthly: 1499, annual: 1199 },
  clinic: { name: "Clinic Partner Plan", monthly: 7500, annual: 6000 },
} as const;

function makePairingCode(name: string): string {
  const prefix =
    name
      .replace(/[^a-zA-Z]/g, "")
      .toUpperCase()
      .slice(0, 4) || "CARE";
  const digits = Math.floor(100 + Math.random() * 900);
  return `${prefix}-${digits}`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      caregiverId?: string;
      caregiverName?: string;
      caregiverPhone?: string;
      patientName: string;
      age: number;
      conditions: string[];
      targetSystolic?: number;
      targetDiastolic?: number;
      targetSugarMax?: number;
      preferredLang?: "en" | "ur" | "roman";
      voicePersona?: "Kore" | "Charon";
      medications: MedicationItem[];
      planCode: "free" | "family" | "clinic";
      billingCycle: "monthly" | "annual";
      paymentMethod: "jazzcash" | "easypaisa" | "card" | "trial";
      accountMasked?: string;
    };

    if (!body.patientName?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Patient name is required." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const cookieStore = await cookies();
    const cookieCaregiverId = cookieStore.get("sehat_caregiver_id")?.value?.trim();
    const caregiverId = body.caregiverId?.trim() || cookieCaregiverId;

    if (!caregiverId) {
      return NextResponse.json(
        { ok: false, error: "Please sign in to your caregiver account first." },
        { status: 401 }
      );
    }

    const { data: existingCg } = await supabase
      .from("caregivers")
      .select("*")
      .eq("id", caregiverId)
      .maybeSingle();

    if (!existingCg) {
      return NextResponse.json(
        { ok: false, error: "Caregiver profile not found. Please sign in again." },
        { status: 401 }
      );
    }

    const caregiverName = body.caregiverName?.trim() || existingCg.full_name;
    const caregiverPhone = body.caregiverPhone?.trim() || existingCg.phone;

    const pairingCode = makePairingCode(body.patientName);

    const { data: patient, error: patientError } = await supabase
      .from("patients")
      .insert({
        caregiver_id: caregiverId,
        name: body.patientName.trim(),
        age: Number(body.age) || 64,
        conditions:
          body.conditions && body.conditions.length > 0
            ? body.conditions
            : ["Hypertension"],
        medications_json: body.medications ?? [],
        caregiver_name: caregiverName,
        caregiver_phone: caregiverPhone,
        pairing_code: pairingCode,
        preferred_lang: body.preferredLang ?? "ur",
        voice_persona: body.voicePersona === "Charon" ? "Charon" : "Kore",
        target_systolic: Number(body.targetSystolic) || 140,
        target_diastolic: Number(body.targetDiastolic) || 90,
        target_sugar_max: Number(body.targetSugarMax) || 180,
      })
      .select("*")
      .single();

    if (patientError || !patient) {
      throw new Error(`Failed creating patient: ${patientError?.message}`);
    }

    const plan = PLAN_CONFIG[body.planCode ?? "family"];
    const pricePkr =
      body.billingCycle === "annual" ? plan.annual * 12 : plan.monthly;
    const renewsAt = new Date();
    renewsAt.setDate(
      renewsAt.getDate() + (body.billingCycle === "annual" ? 365 : 30)
    );

    const { data: subscription, error: subError } = await supabase
      .from("subscriptions")
      .insert({
        caregiver_id: caregiverId,
        plan_code: body.planCode ?? "family",
        plan_name: plan.name,
        price_pkr: pricePkr,
        billing_cycle: body.billingCycle ?? "monthly",
        status: body.planCode === "free" ? "trial" : "active",
        renews_at: renewsAt.toISOString(),
      })
      .select("*")
      .single();

    if (subError || !subscription) {
      throw new Error(`Failed creating subscription: ${subError?.message}`);
    }

    const invoiceNumber = `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const method = body.planCode === "free" ? "trial" : body.paymentMethod;
    const masked =
      body.accountMasked?.trim() ||
      (method === "card" ? "**** **** **** 4242" : "0300-***4567");

    const { data: payment, error: payError } = await supabase
      .from("payments")
      .insert({
        caregiver_id: caregiverId,
        subscription_id: subscription.id,
        amount_pkr: pricePkr,
        payment_method: method,
        account_masked: masked,
        invoice_number: invoiceNumber,
        status: "paid",
      })
      .select("*")
      .single();

    if (payError || !payment) {
      throw new Error(`Failed recording payment: ${payError?.message}`);
    }

    await supabase.from("agent_events").insert({
      patient_id: patient.id,
      agent_name: "TriageAgent",
      action_summary: `Onboarded ${patient.name} with personalized targets (${patient.target_systolic}/${patient.target_diastolic} mmHg, Sugar <= ${patient.target_sugar_max} mg/dL). Status GREEN.`,
      reasoning_json: {
        risk_level: "green",
        is_emergency: false,
        reason: "Patient profile initialized. Routine daily monitoring active.",
        reason_ur: "والدین کا پروفائل فعال ہو گیا ہے۔ روزانہ کی نگرانی شروع ہے۔",
        reason_roman: "Waldain ka profile active ho gaya hai. Rozana ki nigehdasht shuru hai.",
        pairing_code: pairingCode,
      },
    });

    await supabase.from("alerts").insert({
      patient_id: patient.id,
      risk_level: "green",
      reason: "Patient onboarded cleanly. Routine daily monitoring active.",
      is_resolved: true,
      is_emergency: false,
    });

    return NextResponse.json({
      ok: true,
      patient,
      subscription,
      payment,
      pairing_url: `/p/${pairingCode}`,
    });
  } catch (error) {
    console.error("Onboarding error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
