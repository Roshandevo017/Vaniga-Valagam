import { getBusinessBySlug } from "@dataconnect/generated";
import { getDataConnectClient } from "./dataconnect";

/**
 * Queries a business record by slug using the generated Data Connect SDK.
 * Never exposes internal stack traces or database connection details.
 */
export async function fetchBusinessBySlug(slug) {
  const normalizedSlug = String(slug || "").trim().toLowerCase();
  if (!normalizedSlug) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Business slug is required." },
    };
  }

  try {
    const dc = getDataConnectClient();
    const result = await getBusinessBySlug(dc, { slug: normalizedSlug });
    const business = result?.data?.businesses?.[0] || null;
    return { ok: true, data: business };
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Unable to query Firebase Data Connect.";
    return {
      ok: false,
      error: {
        code: "DATA_CONNECT_ERROR",
        message,
      },
    };
  }
}
