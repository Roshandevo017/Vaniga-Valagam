import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { readStoreManagement, writeStoreManagement } from "@/lib/shop/management";
import { readOnlineReturns, writeOnlineReturn } from "@/lib/shop/returns";

async function handle(request, context, write) {
  const session = await getServerSession();
  if (!session?.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const { section } = await context.params;
  try {
    const url = new URL(request.url);
    let body;
    if (write) { try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Invalid JSON.", 400); } }
    const data = section === "returns" ? (write ? await writeOnlineReturn(session, body) : await readOnlineReturns(session)) : write ? await writeStoreManagement(session, section, body) : await readStoreManagement(session, section, { from: url.searchParams.get("from"), to: url.searchParams.get("to") });
    return apiSuccess(data);
  } catch (error) {
    return apiError("STOREFRONT_ERROR", error.status ? error.message : "Storefront data unavailable. Check database schema and retry.", error.status || 503);
  }
}
export const GET = (request, context) => handle(request, context, false);
export const PATCH = (request, context) => handle(request, context, true);
