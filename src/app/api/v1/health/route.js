import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { fetchBusinessBySlug } from "@/lib/firebase/queries";

export async function GET() {
  const result = await fetchBusinessBySlug("test-retail-alpha");
  const meta = {
    requestId: `req_${crypto.randomUUID().slice(0, 12)}`,
    timestamp: new Date().toISOString(),
  };

  if (!result.ok) {
    return NextResponse.json(
      {
        success: false,
        data: {
          status: "degraded",
          dataconnect: "unavailable",
        },
        meta,
      },
      { status: 503 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        status: "healthy",
        dataconnect: "connected",
      },
      meta,
    },
    { status: 200 }
  );
}
