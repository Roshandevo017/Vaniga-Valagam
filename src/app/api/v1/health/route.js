import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { fetchBusinessBySlug } from "@/lib/firebase/queries";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") || "test-retail-alpha";

  const result = await fetchBusinessBySlug(slug);
  const meta = {
    requestId: `req_${crypto.randomUUID().slice(0, 12)}`,
    timestamp: new Date().toISOString(),
  };

  if (!result.ok) {
    const status = result.error.code === "VALIDATION_ERROR" ? 422 : 503;
    return NextResponse.json(
      {
        success: false,
        error: result.error,
        meta,
      },
      { status }
    );
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        status: "healthy",
        dataconnect: "connected",
        business: result.data,
      },
      meta,
    },
    { status: 200 }
  );
}
