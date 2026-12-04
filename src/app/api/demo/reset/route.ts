import { NextResponse } from "next/server";
import { resetDemoData } from "@/lib/seed";

async function handleReset() {
  try {
    const result = await resetDemoData();
    return NextResponse.json({
      ok: true,
      message: "Demo database reset to clean 6-day Green baseline.",
      ...result,
    });
  } catch (error) {
    console.error("Demo reset failed:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

export async function POST() {
  return handleReset();
}

export async function GET() {
  return handleReset();
}
