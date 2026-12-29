import { NextResponse } from "next/server";
import { getPublicPlansPayload } from "@/lib/subscription/planCatalogStore";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const landingOnly = searchParams.get("scope") === "landing";
    const payload = await getPublicPlansPayload({ landingOnly });
    return NextResponse.json(
      { success: true, data: payload },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("GET /api/v1/public/plans failed:", err);
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Unable to load subscription plans." },
      },
      { status: 500 }
    );
  }
}
