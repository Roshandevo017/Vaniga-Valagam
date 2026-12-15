import { NextResponse } from "next/server";
import { quotePublicCartAndTax } from "@/lib/shop/public-service";

export async function POST(req, { params }) {
  try {
    const { businessSlug } = await params;
    const body = await req.json().catch(() => ({}));
    const result = await quotePublicCartAndTax(businessSlug, body);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, data: result.data });
  } catch (err) {
    console.error("POST cart-quote error:", err);
    return NextResponse.json({ ok: false, error: "Unable to quote cart." }, { status: 500 });
  }
}
