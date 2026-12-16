import { NextResponse } from "next/server";
import { isValidCoordinates } from "@/lib/shop/location";
import { reverseGeocodeCoordinates } from "@/lib/shop/geocode";

export async function GET(request) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));

  if (!isValidCoordinates(lat, lng)) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_COORDINATES", message: "Valid lat and lng are required." },
      },
      { status: 400 }
    );
  }

  const result = await reverseGeocodeCoordinates(lat, lng);
  if (!result.ok) {
    // Return 200 with addressUnavailable: true for upstream rate-limits / timeouts
    // so client storefront UI never treats address lookup failure as a fatal error.
    return NextResponse.json(
      {
        success: true,
        data: {
          addressUnavailable: true,
          reason: result.code || "ADDRESS_UNAVAILABLE",
          retryAfterSeconds: result.retryAfterSeconds || null,
          address: null,
        },
      },
      { status: 200 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        addressUnavailable: false,
        provider: result.provider,
        cached: Boolean(result.cached),
        address: result.address,
      },
    },
    { status: 200 }
  );
}
