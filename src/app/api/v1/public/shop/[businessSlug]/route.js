import { NextResponse } from "next/server";
import { getPublicShopBySlug } from "@/lib/shop/public-service";

export async function GET(_req, { params }) {
  try {
    const { businessSlug } = await params;
    const result = await getPublicShopBySlug(businessSlug);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, data: result.data });
  } catch (error) {
    console.error("GET /api/v1/public/shop/[businessSlug] error:", error);
    return NextResponse.json({ ok: false, error: "Failed to load online shop." }, { status: 500 });
  }
}
