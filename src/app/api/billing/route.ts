import { NextResponse } from "next/server";
import { DEMO_CAREGIVER_ID, getSupabaseAdmin } from "@/lib/supabase";

const PLAN_CONFIG = {
  free: { name: "Starter Trial", monthly: 0, annual: 0 },
  family: { name: "Family Care Plan", monthly: 1499, annual: 1199 },
  clinic: { name: "Clinic Partner Plan", monthly: 7500, annual: 6000 },
} as const;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      caregiverId?: string;
      planCode: "free" | "family" | "clinic";
      billingCycle: "monthly" | "annual";
      paymentMethod: "jazzcash" | "easypaisa" | "card" | "trial";
      accountMasked?: string;
    };

    const supabase = getSupabaseAdmin();
    const caregiverId = body.caregiverId?.trim() || DEMO_CAREGIVER_ID;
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
      throw new Error(subError?.message ?? "Failed updating subscription");
    }

    const invoiceNumber = `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const method = body.planCode === "free" ? "trial" : body.paymentMethod;
    const masked =
      body.accountMasked?.trim() ||
      (method === "card" ? "**** **** **** 4242" : "0300-1234567");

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
      throw new Error(payError?.message ?? "Failed recording payment");
    }

    return NextResponse.json({
      ok: true,
      subscription,
      payment,
    });
  } catch (error) {
    console.error("Billing update error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
