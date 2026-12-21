import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { isValidUuid } from "@/lib/branch/service";
import {
  getCustomerCreditSnapshot,
  getCustomerKhataEntries,
  getKhataPermissionsForSession,
  upsertCustomerCreditAccount,
} from "@/lib/khata/service";

export async function GET(_request, { params }) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getKhataPermissionsForSession(session);
  if (!perms.canView) return apiError("FORBIDDEN", "Not authorized to view customer credit.", 403);

  const { customerId } = await params;
  if (!isValidUuid(customerId)) return apiError("VALIDATION_ERROR", "Invalid customerId.", 422);

  try {
    const custData = await executeAdminGraphql(
      `query GetCustForKhataGet($id: UUID!) { customer(id: $id) { id businessId fullName phone email } }`,
      { id: customerId }
    );
    const customer = custData?.customer;
    if (!customer || customer.businessId !== session.business.id) {
      return apiError("NOT_FOUND", "Customer not found in this business.", 404);
    }

    const [account, entries] = await Promise.all([
      getCustomerCreditSnapshot(session.business.id, customerId),
      getCustomerKhataEntries(session.business.id, customerId),
    ]);
    return apiSuccess({
      customer,
      account,
      entries: [...entries].reverse(),
      permissions: perms,
    });
  } catch (err) {
    console.error("GET /api/v1/khata/accounts/[customerId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load customer Khata account.", 500);
  }
}

export async function PATCH(request, { params }) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getKhataPermissionsForSession(session);
  if (!perms.canManageLimits) {
    return apiError("FORBIDDEN", "Only Owner, Admin, or Branch Manager can manage credit limits.", 403);
  }

  const { customerId } = await params;
  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const res = await upsertCustomerCreditAccount(session, customerId, body);
    if (!res.ok) return apiError(res.code || "VALIDATION_ERROR", res.message, res.status || 422);
    return apiSuccess(res);
  } catch (err) {
    console.error("PATCH /api/v1/khata/accounts/[customerId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to update customer credit account.", 500);
  }
}
